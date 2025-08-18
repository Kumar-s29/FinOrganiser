import { Module } from '@nestjs/common';
import { SheetsService } from './sheets.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  providers: [SheetsService],
  exports: [SheetsService],
})
export class SheetsModule {}
