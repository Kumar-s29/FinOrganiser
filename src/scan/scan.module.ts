import { Module } from '@nestjs/common';
import { ScanController } from './scan.controller';
import { GmailModule } from '../gmail/gmail.module';
import { DriveModule } from '../drive/drive.module';
import { SheetsModule } from '../sheets/sheets.module';

@Module({
  imports: [GmailModule, DriveModule, SheetsModule],
  controllers: [ScanController],
})
export class ScanModule {}
