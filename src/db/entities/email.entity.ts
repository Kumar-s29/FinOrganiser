import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ProcessedEmail } from './processed-email.entity';
import { GoogleDriveFile } from './drive-file.entity';
import { GoogleSheetsRecord } from './sheets-record.entity';

@Entity('emails')
export class Email {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Index({ unique: true })
  @Column()
  gmail_message_id: string;

  @Column({ nullable: true }) sender: string;
  @Column({ nullable: true }) subject: string;
  @Column({ type: 'text', nullable: true }) body_snippet: string;

  @Column({ type: 'timestamptz', nullable: true }) date_received: Date;

  @Column({ default: false }) is_processed: boolean;

  @Column({ nullable: true }) google_label: string;

  @CreateDateColumn() created_at: Date;
  @UpdateDateColumn() updated_at: Date;

  @OneToMany(() => ProcessedEmail, (p) => p.email) processed: ProcessedEmail[];
  @OneToMany(() => GoogleDriveFile, (f) => f.email) files: GoogleDriveFile[];
  @OneToMany(() => GoogleSheetsRecord, (r) => r.email)
  records: GoogleSheetsRecord[];
}
