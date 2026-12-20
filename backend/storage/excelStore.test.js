import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';
import * as XLSX from '@e965/xlsx';
import { ExcelStore } from './excelStore.js';

let directory;
let store;

beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), 'vunnam-excel-store-'));
  store = new ExcelStore(directory);
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

test('migrates existing CSV enquiries into a separate Excel worksheet', async () => {
  const legacyMessage = 'Existing enquiry, with "quoted" text';
  const csv = [
    '_id,name,contact,message,isRead,createdAt,updatedAt',
    `legacy-id,Patient,patient@example.invalid,"${legacyMessage.replaceAll('"', '""')}",0,2026-12-08T10:00:00.000Z,2026-12-08T10:00:00.000Z`,
    '',
  ].join('\n');
  await writeFile(path.join(directory, 'messages.csv'), csv, 'utf8');

  await store.initialize();
  const migrated = await store.findOne('messages', (item) => item._id === 'legacy-id');
  const workbook = XLSX.read(await readFile(store.filePath), { type: 'buffer' });
  const enquirySheet = XLSX.utils.sheet_to_json(workbook.Sheets.Enquiries, { defval: '', raw: true });

  assert.equal(migrated.message, legacyMessage);
  assert.equal(migrated.isRead, false);
  assert.ok(workbook.SheetNames.includes('Appointments'));
  assert.ok(workbook.SheetNames.includes('Departments'));
  assert.equal(enquirySheet.length, 1);
  assert.equal(enquirySheet[0].name, 'Patient');
});

test('persists new records across worksheets and preserves formula-like text as text', async () => {
  await store.initialize();
  const contact = '=HYPERLINK("https://example.invalid")';
  const inserted = await store.insert('messages', { name: 'Patient', contact, message: 'Please call me.', isRead: false });
  const department = await store.insert('departments', { name: 'Cardiology', description: '', isActive: true });
  const reloaded = new ExcelStore(directory);
  const workbook = XLSX.read(await readFile(store.filePath), { type: 'buffer' });
  const enquirySheet = workbook.Sheets.Enquiries;
  const contactCell = enquirySheet[XLSX.utils.encode_cell({ r: 1, c: 2 })];

  assert.deepEqual(await reloaded.findOne('messages', (item) => item._id === inserted._id), inserted);
  assert.equal((await reloaded.findOne('departments', (item) => item._id === department._id)).isActive, true);
  assert.equal(contactCell.v, contact);
  assert.equal(contactCell.f, undefined);
  assert.ok(workbook.SheetNames.includes('Departments'));
});

test('upgrades existing appointment worksheets and preserves their records', async () => {
  await store.initialize();
  const workbook = XLSX.read(await readFile(store.filePath), { type: 'buffer' });
  const legacyFields = ['_id', 'reference', 'patientName', 'phone', 'email', 'department', 'doctor', 'date', 'time', 'message', 'status', 'createdAt', 'updatedAt'];
  const legacyRecord = {
    _id: 'legacy-appointment',
    reference: 'VH-20261220-ABC123',
    patientName: 'Patient Name',
    phone: '9876543210',
    email: '',
    department: 'Cardiology',
    doctor: '',
    date: '2026-12-25',
    time: 'Morning',
    message: '',
    status: 'pending',
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
  };
  workbook.Sheets.Appointments = XLSX.utils.aoa_to_sheet([legacyFields, legacyFields.map((field) => legacyRecord[field])]);
  await writeFile(store.filePath, XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' }));

  await store.initialize();
  const migrated = await store.findOne('appointments', (item) => item._id === legacyRecord._id);
  const upgradedWorkbook = XLSX.read(await readFile(store.filePath), { type: 'buffer' });
  const headers = XLSX.utils.sheet_to_json(upgradedWorkbook.Sheets.Appointments, { header: 1 })[0];

  assert.equal(migrated.patientName, legacyRecord.patientName);
  assert.equal(migrated.age, '');
  assert.equal(migrated.patientId, '');
  assert.ok(headers.includes('tokenNumber'));
  assert.ok(headers.includes('gender'));
});

test('serializes writes, enforces unique values, and supports updates and deletes', async () => {
  await store.initialize();
  const [first, second] = await Promise.all([
    store.insert('departments', { name: 'Cardiology', description: '', isActive: true }),
    store.insert('departments', { name: 'Neurology', description: '', isActive: true }),
  ]);

  assert.equal((await store.findAll('departments')).length, 2);
  await assert.rejects(store.insert('departments', { name: 'Cardiology', description: '', isActive: true }), { code: 11000 });

  const updated = await store.update('departments', first._id, { isActive: false });
  assert.equal(updated.isActive, false);
  assert.equal(await store.delete('departments', second._id).then((item) => item.name), 'Neurology');
  assert.equal((await store.findAll('departments')).length, 1);
});
