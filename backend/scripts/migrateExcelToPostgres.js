import 'dotenv/config';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ExcelStore } from '../storage/excelStore.js';
import { PostgresStore } from '../storage/postgresStore.js';

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tables = ['messages', 'appointments', 'departments', 'doctors', 'admins'];

export async function migrateExcelToPostgres({ source, target }) {
  const records = {};
  for (const table of tables) records[table] = await source.findAll(table);
  await target.importRecords(records);
  return Object.values(records).reduce((total, rows) => total + rows.length, 0);
}

async function main() {
  if (process.env.MIGRATE_EXCEL_TO_POSTGRES !== 'true' || !process.argv.includes('--confirm-empty-target')) {
    throw new Error('Set MIGRATE_EXCEL_TO_POSTGRES=true and pass --confirm-empty-target after creating a protected backup and applying the SQL migration.');
  }
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must point to the intended Supabase PostgreSQL database.');

  const sourceDirectory = process.env.DATA_DIRECTORY
    ? path.resolve(process.env.DATA_DIRECTORY)
    : path.resolve(backendDirectory, 'data');
  const source = new ExcelStore(sourceDirectory);
  await access(source.filePath);

  const target = new PostgresStore();
  try {
    await target.initialize();
    const count = await migrateExcelToPostgres({ source, target });
    console.log(`Imported ${count} records from the existing workbook. The source workbook was not modified.`);
  } finally {
    await target.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    const safeMessage = error.message === 'Set MIGRATE_EXCEL_TO_POSTGRES=true and pass --confirm-empty-target after creating a protected backup and applying the SQL migration.'
      || error.message === 'DATABASE_URL must point to the intended Supabase PostgreSQL database.'
      || /^The PostgreSQL [a-z]+ table is not empty; migration stopped without importing records\.$/.test(error.message || '');
    const code = typeof error.code === 'string' ? ` (error code ${error.code})` : '';
    console.error(safeMessage
      ? `Excel-to-PostgreSQL migration stopped: ${error.message}`
      : `Excel-to-PostgreSQL migration stopped${code}; no record data or credential details were logged.`);
    process.exitCode = 1;
  });
}
