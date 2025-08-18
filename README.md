# Automated Financial Document Organizer (NestJS)

Organizes your financial emails by:

- Scanning Gmail for invoices/receipts
- Uploading attachments to Google Drive (structured folders)
- Logging metadata to Google Sheets

## Tech

NestJS, TypeScript, googleapis, OAuth2

## Setup

1. `npm i`
2. Create `.env` (see .env.example in this README block)
3. Google Cloud:
   - Enable Gmail, Drive, Sheets APIs
   - Create OAuth2 (Web) → set redirect: `http://localhost:3000/auth/google/callback`
   - Put `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` in `.env`
4. Put your `SHEET_ID` and (optional) `SHEET_RANGE` in `.env`

## Run

npm run start:dev

## Authorize

- GET `http://localhost:3000/auth/google/url` → open URL → approve
- POST `http://localhost:3000/scan`

## Output

- Drive: `Invoices/YYYY/MM/...`
- Sheets row: DateTime | From | Subject | InvoiceNo | FileName | FileLink | FileId
- Gmail label: `ProcessedInvoices`

## Env

PORT=3000
SCOPES=https://www.googleapis.com/auth/gmail.readonly,https://www.googleapis.com/auth/gmail.modify,https://www.googleapis.com/auth/drive.file,https://www.googleapis.com/auth/spreadsheets
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback
SHEET_ID=...
SHEET_RANGE=Sheet1!A1
DRIVE_ROOT_FOLDER_NAME=Invoices

## Notes

- Idempotent via Gmail label (`ProcessedInvoices`)
- Edit search query in `GmailService.searchInvoiceMessages`
- Regex for invoice number: update in `common/utils.ts`
