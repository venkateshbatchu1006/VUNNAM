import { ExcelStore } from './excelStore.js';
import { PostgresStore } from './postgresStore.js';

if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must be configured in production.');
}

export const dataStore = process.env.DATABASE_URL
  ? new PostgresStore()
  : new ExcelStore();
