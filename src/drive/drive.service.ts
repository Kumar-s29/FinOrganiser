import { Injectable } from '@nestjs/common';
import { google, drive_v3 } from 'googleapis';
import { AuthService } from '../auth/auth.service';
import { ConfigService } from '@nestjs/config';
import { Readable } from 'stream';

@Injectable()
export class DriveService {
  private drive: drive_v3.Drive;
  private rootName: string;

  constructor(
    private auth: AuthService,
    private config: ConfigService,
  ) {
    this.drive = google.drive({ version: 'v3', auth: this.auth.getClient() });
    this.rootName =
      this.config.get<string>('DRIVE_ROOT_FOLDER_NAME') || 'Invoices';
  }

  private async ensureFolder(name: string, parentId?: string): Promise<string> {
    const q = `'${parentId || 'root'}' in parents and name='${name.replace(
      /'/g,
      "\\'",
    )}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const found = await this.drive.files.list({ q, fields: 'files(id,name)' });
    if (found.data.files?.[0]?.id) return found.data.files[0].id;

    const created = await this.drive.files.create({
      requestBody: {
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: parentId ? [parentId] : undefined,
      },
      fields: 'id',
    });
    return created.data.id!;
  }

  async ensurePath(year: string, month: string): Promise<string> {
    const root = await this.ensureFolder(this.rootName);
    const y = await this.ensureFolder(year, root);
    const m = await this.ensureFolder(month, y);
    return m;
  }

  async uploadBuffer(
    name: string,
    mimeType: string,
    buffer: Buffer,
    parentId: string,
  ): Promise<string> {
    // ✅ Convert buffer into a readable stream
    const stream = Readable.from(buffer);

    const resp = await this.drive.files.create({
      requestBody: { name, parents: [parentId] },
      media: { mimeType, body: stream },
      fields: 'id',
    });

    return resp.data.id!;
  }
}
