import { Injectable } from '@nestjs/common';
import { google, gmail_v1 } from 'googleapis';
import { AuthService } from '../auth/auth.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GmailService {
  private gmail: gmail_v1.Gmail;

  constructor(private auth: AuthService) {
    this.gmail = google.gmail({ version: 'v1', auth: this.auth.getClient() });
  }

  private async getOrCreateLabel(name: string): Promise<string> {
    const labels = await this.gmail.users.labels.list({ userId: 'me' });
    const found = labels.data.labels?.find((l) => l.name === name);
    if (found?.id) return found.id;
    const created = await this.gmail.users.labels.create({
      userId: 'me',
      requestBody: {
        name,
        labelListVisibility: 'labelShow',
        messageListVisibility: 'show',
      },
    });
    return created.data.id!;
  }

  async searchInvoiceMessages(): Promise<string[]> {
    // Idempotency: avoid already-processed items by excluding the label

    const query = 'newer_than:365d -label:ProcessedInvoices';
    const resp = await this.gmail.users.messages.list({
      userId: 'me',
      q: query,
      maxResults: 50,
    });
    return (resp.data.messages || []).map((m) => m.id!);
  }

  async getMessage(id: string) {
    return this.gmail.users.messages.get({ userId: 'me', id, format: 'full' });
  }

  async getAttachment(messageId: string, attachmentId: string) {
    return this.gmail.users.messages.attachments.get({
      userId: 'me',
      messageId,
      id: attachmentId,
    });
  }

  async applyLabel(messageId: string, labelName: string) {
    const id = await this.getOrCreateLabel(labelName);
    await this.gmail.users.messages.modify({
      userId: 'me',
      id: messageId,
      requestBody: { addLabelIds: [id] },
    });
  }
  async labelAsProcessed(messageId: string) {
    const labelId = await this.getOrCreateLabel('ProcessedInvoices');
    await this.gmail.users.messages.modify({
      userId: 'me',
      id: messageId,
      requestBody: { addLabelIds: [labelId] },
    });
  }
}
