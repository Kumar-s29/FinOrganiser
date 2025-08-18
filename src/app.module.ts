import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { GmailModule } from './gmail/gmail.module';
import { DriveModule } from './drive/drive.module';
import { SheetsModule } from './sheets/sheets.module';
import { ScanModule } from './scan/scan.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    GmailModule,
    DriveModule,
    SheetsModule,
    ScanModule,
  ],
})
export class AppModule {}
