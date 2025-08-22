import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Email } from './email.entity';
import { GoogleDriveFile } from './drive-file.entity';

@Entity('google_sheets_records')
export class GoogleSheetsRecord {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ nullable: true }) sheet_row_id: string;

  @ManyToOne(() => Email, (e) => e.records, { onDelete: 'CASCADE' })
  email: Email;

  @ManyToOne(() => GoogleDriveFile, { onDelete: 'SET NULL', nullable: true })
  file: GoogleDriveFile;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  record_date: Date;

  @CreateDateColumn() created_at: Date;
}
