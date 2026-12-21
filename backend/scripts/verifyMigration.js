import 'dotenv/config';
import { PostgresStore } from '../storage/postgresStore.js';

const store = new PostgresStore();
const tables = ['messages', 'appointments', 'departments', 'doctors', 'admins'];
try {
  await store.initialize();
  for (const table of tables) {
    const rows = await store.findAll(table);
    console.log(`${table}: ${rows.length} records`);
  }
  const doctors = await store.findAll('doctors');
  const sample = doctors[0];
  if (sample) console.log('sample doctor keys:', Object.keys(sample).join(','));
  await store.close();
} catch (error) {
  console.log('FAILED:', error.message);
  process.exit(1);
}
