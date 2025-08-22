import { Body, Controller, Post, Logger } from '@nestjs/common';
import { GmailService } from '../gmail/gmail.service';
import { DriveService } from '../drive/drive.service';
import { SheetsService } from '../sheets/sheets.service';
import { GeminiService } from '../gemini/gemini.service';
import dayjs from 'dayjs';
import { extractInvoiceNumber, sanitizeFilename } from '../common/utils';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DeepPartial } from 'typeorm';
import { Email } from '../db/entities/email.entity';
import { ProcessedEmail } from '../db/entities/processed-email.entity';
import { GoogleDriveFile } from '../db/entities/drive-file.entity';
import { GoogleSheetsRecord } from '../db/entities/sheets-record.entity';
import { ConfigService } from '@nestjs/config';

type ScanBody = { limit?: number };

@Controller()
export class ScanController {
  private readonly logger = new Logger(ScanController.name);

  constructor(
    private gmail: GmailService,
    private drive: DriveService,
    private sheets: SheetsService,
    private gemini: GeminiService,
    private cfg: ConfigService,
    @InjectRepository(Email) private emailsRepo: Repository<Email>,
    @InjectRepository(ProcessedEmail)
    private processedRepo: Repository<ProcessedEmail>,
    @InjectRepository(GoogleDriveFile)
    private filesRepo: Repository<GoogleDriveFile>,
    @InjectRepository(GoogleSheetsRecord)
    private recordsRepo: Repository<GoogleSheetsRecord>,
  ) {}

  @Post('scan')
  async scan(@Body() body: ScanBody) {
    const ids = await this.gmail.searchInvoiceMessages();

    if (!ids || ids.length === 0) {
      this.logger.warn('No emails found to scan.');
      return {
        processedEmails: 0,
        filesUploaded: 0,
        rowsAppended: 0,
        message: 'No emails found',
      };
    }

    const limit = body?.limit && body.limit > 0 ? body.limit : ids.length;

    let processedEmails = 0,
      filesUploaded = 0,
      rowsAppended = 0;

    const LABEL_PROCESSED =
      this.cfg.get('LABEL_PROCESSED') || 'ProcessedInvoices';
    const LABEL_FINANCIAL = this.cfg.get('LABEL_FINANCIAL') || 'Financial';
    const LABEL_NON_FINANCIAL =
      this.cfg.get('LABEL_NON_FINANCIAL') || 'Non-Financial';

    for (const id of ids.slice(0, limit)) {
      try {
        // 1) Fetch message
        const msg = await this.gmail.getMessage(id);

        if (!msg?.data) {
          this.logger.warn(`Message not found for id: ${id}`);
          continue;
        }

        const payload = msg.data.payload;
        const headers = payload?.headers || [];
        const subject =
          headers.find((h) => h.name?.toLowerCase() === 'subject')?.value || '';
        const from =
          headers.find((h) => h.name?.toLowerCase() === 'from')?.value || '';
        const snippet = msg.data.snippet || '';
        const dateMs = Number(msg.data.internalDate || Date.now());
        const sentAt = new Date(dateMs);
        const year = dayjs(sentAt).format('YYYY');
        const month = dayjs(sentAt).format('MM');

        // 2) Upsert Email row
        let email = await this.emailsRepo.findOne({
          where: { gmail_message_id: id },
        });
        if (!email) {
          email = this.emailsRepo.create({
            gmail_message_id: id,
            sender: from,
            subject,
            body_snippet: snippet,
            date_received: sentAt,
            is_processed: false,
          });
          await this.emailsRepo.save(email);
        }

        // 3) Collect & upload attachments
        const attachments: {
          filename: string;
          mimeType: string;
          data: Buffer;
        }[] = [];
        const stack = [payload];
        while (stack.length) {
          const part: any = stack.pop();
          if (!part) continue;
          if (part.parts?.length) stack.push(...part.parts);
          const filename = part.filename;
          const body = part.body;
          const mime = part.mimeType;
          if (filename && body?.attachmentId) {
            const att = await this.gmail.getAttachment(id, body.attachmentId);
            const data = Buffer.from(att.data.data!, 'base64');
            attachments.push({
              filename,
              mimeType: mime || 'application/octet-stream',
              data,
            });
          }
        }

        const uploadedFiles: GoogleDriveFile[] = [];
        if (attachments.length) {
          const folderId = await this.drive.ensurePath(year, month);
          const invoiceNo =
            extractInvoiceNumber(subject) || extractInvoiceNumber(from) || '';
          for (const a of attachments) {
            const base = sanitizeFilename(a.filename);
            const name = sanitizeFilename(
              `${(from || 'Sender').replace(/["'<>\s]/g, ' ').trim()}_${invoiceNo || 'NA'}_${dayjs(sentAt).format('YYYY-MM-DD')}_${base}`,
            );
            const fileId = await this.drive.uploadBuffer(
              name,
              a.mimeType,
              a.data,
              folderId,
            );
            const fileUrl = `https://drive.google.com/file/d/${fileId}/view`;
            filesUploaded++;

            const fileRow = this.filesRepo.create({
              email,
              file_id: fileId,
              file_name: name,
              file_url: fileUrl,
              folder_id: folderId,
            });
            await this.filesRepo.save(fileRow);
            uploadedFiles.push(fileRow);
          }
        }

        // 4) Gemini classification
        const { isFinancial, confidence } = await this.gemini.classifyEmail(
          subject,
          snippet,
        );

        await this.processedRepo.save(
          this.processedRepo.create({
            email,
            is_financial: isFinancial,
            gemini_confidence_score: confidence,
          }),
        );

        // 5) Apply Gmail labels
        await this.gmail.applyLabel(
          id,
          isFinancial ? LABEL_FINANCIAL : LABEL_NON_FINANCIAL,
        );
        await this.gmail.applyLabel(id, LABEL_PROCESSED);

        // 6) If financial → log to Google Sheets & persist record refs
        if (isFinancial) {
          const invoiceNo =
            extractInvoiceNumber(subject) || extractInvoiceNumber(from) || '';
          for (const f of uploadedFiles.length ? uploadedFiles : [null]) {
            await this.sheets.appendRow([
              dayjs(sentAt).format('YYYY-MM-DD HH:mm'),
              from,
              subject,
              invoiceNo || '—',
              f ? f.file_name : '(no attachment)',
              f ? f.file_url : '(n/a)',
              f ? f.file_id : '(n/a)',
              `AI:${isFinancial ? 'Financial' : 'Non-Financial'} (${confidence.toFixed(2)})`,
            ]);
            rowsAppended++;

            await this.recordsRepo.save(
              this.recordsRepo.create({
                email,
                file: f || null,
                sheet_row_id: null,
              } as unknown as DeepPartial<GoogleSheetsRecord>),
            );
          }
        }

        // 7) Mark Email as processed in DB
        email.is_processed = true;
        email.google_label = isFinancial
          ? LABEL_FINANCIAL
          : LABEL_NON_FINANCIAL;
        await this.emailsRepo.save(email);

        processedEmails++;
      } catch (err) {
        this.logger.error(`Failed to process email id=${id}`, err.stack || err);
        continue;
      }
    }

    return {
      processedEmails,
      filesUploaded,
      rowsAppended,
      message: 'Advanced scan complete',
    };
  }
}
