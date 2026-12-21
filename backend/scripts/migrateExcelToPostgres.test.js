import assert from 'node:assert/strict';
import test from 'node:test';
import { migrateExcelToPostgres } from './migrateExcelToPostgres.js';

test('passes all existing record collections to the guarded PostgreSQL importer', async () => {
  const tables = ['messages', 'appointments', 'departments', 'doctors', 'admins'];
  const imported = [];
  const source = { findAll: async (table) => [{ _id: `${table}-id` }] };
  const target = { importRecords: async (records) => imported.push(records) };

  const count = await migrateExcelToPostgres({ source, target });

  assert.equal(count, tables.length);
  assert.deepEqual(Object.keys(imported[0]), tables);
  assert.deepEqual(imported[0].appointments, [{ _id: 'appointments-id' }]);
});
