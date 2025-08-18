import { Body, Controller, Post } from '@nestjs/common';
import { GmailService } from '../gmail/gmail.service';
import { DriveService } from '../drive/drive.service';
import { SheetsService } from '../sheets/sheets.service';
import dayjs from 'dayjs';
import { extractInvoiceNumber, sanitizeFilename } from '../common/utils';

type ScanBody = { query?: string };

@Controller()
export class ScanController {
  constructor(
    private gmail: GmailService,
    private drive: DriveService,
    private sheets: SheetsService,
  ) {}

  @Post('scan')
  async scan(@Body() body: ScanBody) {
    const ids = await this.gmail.searchInvoiceMessages();
    let filesUploaded = 0;
    let rowsAppended = 0;

    for (const id of ids) {
      const msg = await this.gmail.getMessage(id);
      const payload = msg.data.payload;
      const headers = payload?.headers || [];
      const subject =
        headers.find((h) => h.name?.toLowerCase() === 'subject')?.value || '';
      const from =
        headers.find((h) => h.name?.toLowerCase() === 'from')?.value || '';
      const dateMs = Number(msg.data.internalDate || Date.now());
      const sentAt = dayjs(dateMs);
      const year = sentAt.format('YYYY');
      const month = sentAt.format('MM');

      // Find attachments
      const attachments: {
        filename: string;
        mimeType: string;
        data: Buffer;
      }[] = [];
      const stack = [payload];

      while (stack.length) {
        const part = stack.pop();
        if (!part) continue;

        if (part.parts?.length) stack.push(...part.parts);

        const filename = part.filename;
        const body = part.body as any;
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

      // Upload to Drive & log each attachment
      if (attachments.length) {
        const folderId = await this.drive.ensurePath(year, month);
        const invoiceNo =
          extractInvoiceNumber(subject) || extractInvoiceNumber(from) || '';

        for (const a of attachments) {
          const base = sanitizeFilename(a.filename);
          const name = sanitizeFilename(
            `${(from || 'Sender').replace(/["'<>\s]/g, ' ').trim()}_${invoiceNo || 'NA'}_${sentAt.format('YYYY-MM-DD')}_${base}`,
          );

          const fileId = await this.drive.uploadBuffer(
            name,
            a.mimeType,
            a.data,
            folderId,
          );
          filesUploaded++;

          await this.sheets.appendRow([
            sentAt.format('YYYY-MM-DD HH:mm'),
            from,
            subject,
            invoiceNo || '—',
            name,
            `https://drive.google.com/file/d/${fileId}/view`,
            fileId,
          ]);
          rowsAppended++;
        }
      }

      // Mark email as processed to avoid duplicates next run
      await this.gmail.labelAsProcessed(id);
    }

    return {
      processedEmails: ids.length,
      filesUploaded,
      rowsAppended,
      message: 'Scan complete',
    };
  }
}
