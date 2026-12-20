import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import * as XLSX from '@e965/xlsx';
import { createWorkbookBackup, restoreWorkbook } from './dataMaintenance.js';

const sheetNames = ['Enquiries', 'Appointments', 'Departments', 'Doctors', 'Admin Accounts'];

async function createWorkbook(directory, marker) {
  const workbook = XLSX.utils.book_new();
  for (const sheetName of sheetNames) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['marker'], [marker]]), sheetName);
  }
  const filePath = path.join(directory, 'hospital-data.xlsx');
  await writeFile(filePath, XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' }));
  return filePath;
}

test('backs up a valid workbook outside the repository and verifies its copy', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'vunnam-backup-test-'));
  try {
    const repository = path.join(directory, 'repository');
    const dataDirectory = path.join(directory, 'data');
    const backupDirectory = path.join(directory, 'private-backups');
    await Promise.all([mkdir(repository), mkdir(dataDirectory)]);
    const source = await createWorkbook(dataDirectory, 'active');
    const backup = await createWorkbookBackup(source, backupDirectory, repository);
    assert.ok(backup.startsWith(backupDirectory));
    assert.deepEqual(await readFile(source), await readFile(backup));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('refuses backups inside the repository', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'vunnam-backup-path-test-'));
  try {
    const repository = path.join(directory, 'repository');
    const dataDirectory = path.join(directory, 'data');
    await Promise.all([mkdir(repository), mkdir(dataDirectory)]);
    const source = await createWorkbook(dataDirectory, 'active');
    await assert.rejects(
      createWorkbookBackup(source, path.join(repository, 'backups'), repository),
      /outside the repository/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('requires explicit restore confirmation and preserves the active workbook before replacement', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'vunnam-restore-test-'));
  try {
    const repository = path.join(directory, 'repository');
    const dataDirectory = path.join(directory, 'data');
    const backupDirectory = path.join(directory, 'private-backups');
    const sourceDirectory = path.join(directory, 'restore-source');
    await Promise.all([mkdir(repository), mkdir(dataDirectory), mkdir(sourceDirectory)]);
    const active = await createWorkbook(dataDirectory, 'active');
    const activeContents = await readFile(active);
    const backup = await createWorkbook(sourceDirectory, 'replacement');
    await assert.rejects(
      restoreWorkbook({ backupPath: backup, dataDirectory, backupDirectory, rootDirectory: repository }),
      /--confirm-overwrite/,
    );
    const restored = await restoreWorkbook({
      backupPath: backup,
      dataDirectory,
      backupDirectory,
      rootDirectory: repository,
      confirmed: true,
    });
    const restoredWorkbook = XLSX.read(await readFile(restored), { type: 'buffer' });
    const restoredRows = XLSX.utils.sheet_to_json(restoredWorkbook.Sheets.Departments, { header: 1 });
    assert.equal(restoredRows[1][0], 'replacement');

    const backupFiles = await readdir(backupDirectory);
    assert.equal(backupFiles.length, 1);
    assert.deepEqual(await readFile(path.join(backupDirectory, backupFiles[0])), activeContents);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
