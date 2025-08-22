import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScanController } from './scan.controller';
import { GmailModule } from '../gmail/gmail.module';
import { DriveModule } from '../drive/drive.module';
import { SheetsModule } from '../sheets/sheets.module';
import { GeminiModule } from '../gemini/gemini.module';
import { Email } from '../db/entities/email.entity';
import { ProcessedEmail } from '../db/entities/processed-email.entity';
import { GoogleDriveFile } from '../db/entities/drive-file.entity';
import { GoogleSheetsRecord } from '../db/entities/sheets-record.entity';

@Module({
  imports: [
    GmailModule,
    DriveModule,
    SheetsModule,
    GeminiModule, // <-- important so GeminiService is available
    TypeOrmModule.forFeature([
      Email,
      ProcessedEmail,
      GoogleDriveFile,
      GoogleSheetsRecord,
    ]),
  ],
  controllers: [ScanController],
})
export class ScanModule {}
