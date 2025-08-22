import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { GmailModule } from './gmail/gmail.module';
import { DriveModule } from './drive/drive.module';
import { SheetsModule } from './sheets/sheets.module';
import { ScanModule } from './scan/scan.module';
import { Email } from './db/entities/email.entity';
import { ProcessedEmail } from './db/entities/processed-email.entity';
import { GoogleDriveFile } from './db/entities/drive-file.entity';
import { GoogleSheetsRecord } from './db/entities/sheets-record.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        host: cfg.get('DB_HOST'),
        port: Number(cfg.get('DB_PORT')),
        username: cfg.get('DB_USER'),
        password: cfg.get('DB_PASS'),
        database: cfg.get('DB_NAME'),
        entities: [Email, ProcessedEmail, GoogleDriveFile, GoogleSheetsRecord],
        synchronize: false, // use migrations!
        logging: false,
      }),
    }),
    TypeOrmModule.forFeature([
      Email,
      ProcessedEmail,
      GoogleDriveFile,
      GoogleSheetsRecord,
    ]),

    AuthModule,
    GmailModule,
    DriveModule,
    SheetsModule,
    ScanModule,
  ],
})
export class AppModule {}
