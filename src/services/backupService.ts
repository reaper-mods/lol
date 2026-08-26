import fs from 'fs';
import path from 'path';
import { prisma } from '../config/database';
import { exec } from 'child_process';
import { promisify } from 'util';
import cron from 'node-cron';

const execPromise = promisify(exec);

export class BackupService {
  private backupPath: string;
  
  constructor() {
    this.backupPath = process.env.BACKUP_PATH || './backups';
    if (!fs.existsSync(this.backupPath)) {
      fs.mkdirSync(this.backupPath, { recursive: true });
    }
  }
  
  // Create database backup
  async createBackup(): Promise<string> {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `backup-${timestamp}.sql`;
      const filePath = path.join(this.backupPath, fileName);
      
      // Use pg_dump for PostgreSQL backup
      const dbUrl = process.env.DATABASE_URL || '';
      const command = `pg_dump "${dbUrl}" > "${filePath}"`;
      
      await execPromise(command);
      
      // Save backup record
      const stats = fs.statSync(filePath);
      await prisma.backup.create({
        data: {
          fileName,
          size: stats.size,
          type: 'database',
          status: 'completed'
        }
      });
      
      // Clean old backups (keep last 10)
      await this.cleanOldBackups();
      
      return filePath;
    } catch (error) {
      console.error('Backup failed:', error);
      throw error;
    }
  }
  
  // Get all backups
  async getBackups() {
    return await prisma.backup.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }
  
  // Download backup
  async downloadBackup(fileName: string): Promise<string> {
    const filePath = path.join(this.backupPath, fileName);
    if (!fs.existsSync(filePath)) {
      throw new Error('Backup file not found');
    }
    return filePath;
  }
  
  // Restore backup
  async restoreBackup(fileName: string): Promise<void> {
    const filePath = path.join(this.backupPath, fileName);
    if (!fs.existsSync(filePath)) {
      throw new Error('Backup file not found');
    }
    
    const dbUrl = process.env.DATABASE_URL || '';
    const command = `psql "${dbUrl}" < "${filePath}"`;
    
    await execPromise(command);
  }
  
  // Clean old backups
  private async cleanOldBackups() {
    const files = fs.readdirSync(this.backupPath)
      .filter(f => f.startsWith('backup-') && f.endsWith('.sql'))
      .sort();
    
    // Keep only last 10 backups
    const toDelete = files.slice(0, -10);
    
    for (const file of toDelete) {
      const filePath = path.join(this.backupPath, file);
      fs.unlinkSync(filePath);
      
      await prisma.backup.deleteMany({
        where: { fileName: file }
      });
    }
  }
  
  // Schedule automatic backups (weekly)
  startScheduledBackups() {
    // Run every Sunday at 2 AM
    cron.schedule('0 2 * * 0', async () => {
      console.log('Starting scheduled backup...');
      try {
        await this.createBackup();
        console.log('Scheduled backup completed');
      } catch (error) {
        console.error('Scheduled backup failed:', error);
      }
    });
  }
}

export const backupService = new BackupService();