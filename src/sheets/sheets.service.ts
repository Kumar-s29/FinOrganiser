import { Injectable } from '@nestjs/common';
import { google, sheets_v4 } from 'googleapis';
import { AuthService } from '../auth/auth.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SheetsService {
  private sheets: sheets_v4.Sheets;
  private sheetId: string;
  private sheetRange: string;

  constructor(
    private auth: AuthService,
    private config: ConfigService,
  ) {
    this.sheets = google.sheets({ version: 'v4', auth: this.auth.getClient() });
    this.sheetId = this.config.get<string>('SHEET_ID')!;
    this.sheetRange = this.config.get<string>('SHEET_RANGE') || 'Sheet1!A1';
  }

  async appendRow(values: any[]) {
    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.sheetId,
      range: this.sheetRange,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [values] },
    });
  }
}
