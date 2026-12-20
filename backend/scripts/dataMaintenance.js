import 'dotenv/config';
import { createHash, randomUUID } from 'node:crypto';
import { constants as fsConstants, readFileSync } from 'node:fs';
import { access, chmod, copyFile, mkdir, readFile, realpath, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as XLSX from '@e965/xlsx';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(scriptDirectory, '..');
const repositoryRoot = path.resolve(backendDirectory, '..');
const defaultDataDirectory = path.join(backendDirectory, 'data');
const requiredSheets = ['Enquiries', 'Appointments', 'Departments', 'Doctors', 'Admin Accounts'];

function isWithinDirectory(directory, candidate) {
  const relativePath = path.relative(directory, candidate);
  return relativePath === '' || (relativePath !== '..' && !relativePath.startsWith(`..${path.sep}`) && !path.isAbsolute(relativePath));
}

async function exists(filePath) {
  try {
    await access(filePath, fsConstants.F_OK);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

export function validateWorkbook(filePath) {
  const workbook = XLSX.read(readFileSync(filePath), { type: 'buffer', cellDates: true });
  const missingSheets = requiredSheets.filter((sheet) => !workbook.SheetNames.includes(sheet));
  if (missingSheets.length) {
    throw new Error(`Workbook is missing required worksheets: ${missingSheets.join(', ')}.`);
  }
}

async function resolveBackupDirectory(backupDirectory, rootDirectory) {
  if (!backupDirectory) {
    throw new Error('Set BACKUP_DIRECTORY to a protected location outside the repository.');
  }

  const target = path.resolve(backupDirectory);
  const repository = await realpath(rootDirectory);
  if (isWithinDirectory(repository, target)) {
    throw new Error('BACKUP_DIRECTORY must be outside the repository.');
  }

  await mkdir(target, { recursive: true, mode: 0o700 });
  const resolvedTarget = await realpath(target);
  if (isWithinDirectory(repository, resolvedTarget)) {
    throw new Error('BACKUP_DIRECTORY must resolve outside the repository.');
  }
  return resolvedTarget;
}

async function sha256(filePath) {
  const contents = await readFile(filePath);
  return createHash('sha256').update(contents).digest('hex');
}

async function copyAndValidate(source, destination) {
  const temporaryPath = `${destination}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await copyFile(source, temporaryPath, fsConstants.COPYFILE_EXCL);
    await chmod(temporaryPath, 0o600);
    validateWorkbook(temporaryPath);
    if (await sha256(source) !== await sha256(temporaryPath)) {
      throw new Error('Workbook copy failed its integrity check.');
    }
    return temporaryPath;
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

export async function createWorkbookBackup(sourcePath, backupDirectory, rootDirectory = repositoryRoot) {
  const source = await realpath(sourcePath);
  validateWorkbook(source);
  const backupRoot = await resolveBackupDirectory(backupDirectory, rootDirectory);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const destination = path.join(backupRoot, `hospital-data-${timestamp}-${randomUUID()}.xlsx`);
  const temporaryPath = await copyAndValidate(source, destination);
  try {
    await rename(temporaryPath, destination);
    return destination;
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

export async function backupData({
  dataDirectory = process.env.DATA_DIRECTORY || defaultDataDirectory,
  backupDirectory = process.env.BACKUP_DIRECTORY,
  rootDirectory = repositoryRoot,
} = {}) {
  return createWorkbookBackup(path.join(path.resolve(dataDirectory), 'hospital-data.xlsx'), backupDirectory, rootDirectory);
}

export async function restoreWorkbook({
  backupPath,
  dataDirectory = process.env.DATA_DIRECTORY || defaultDataDirectory,
  backupDirectory = process.env.BACKUP_DIRECTORY,
  rootDirectory = repositoryRoot,
  confirmed = false,
}) {
  if (!confirmed) {
    throw new Error('Restore overwrites the active workbook. Re-run with --confirm-overwrite after stopping the API.');
  }
  if (!backupPath) throw new Error('Provide the backup workbook path to restore.');

  const backup = await realpath(path.resolve(backupPath));
  const repository = await realpath(rootDirectory);
  if (isWithinDirectory(repository, backup)) {
    throw new Error('The restore source must be a protected backup outside the repository.');
  }
  validateWorkbook(backup);

  const dataRoot = path.resolve(dataDirectory);
  const target = path.join(dataRoot, 'hospital-data.xlsx');
  if (backup === target) throw new Error('The backup source and active workbook are the same file.');

  const backupRoot = await resolveBackupDirectory(backupDirectory, repository);
  const targetExists = await exists(target);
  if (targetExists) await createWorkbookBackup(target, backupRoot, repository);

  await mkdir(dataRoot, { recursive: true });
  const temporaryPath = `${target}.${process.pid}.${randomUUID()}.restore`;
  const previousPath = `${target}.${process.pid}.${randomUUID()}.previous`;
  let previousMoved = false;

  try {
    const preparedPath = await copyAndValidate(backup, temporaryPath);
    if (targetExists) {
      await rename(target, previousPath);
      previousMoved = true;
    }
    await rename(preparedPath, target);
    validateWorkbook(target);
    if (previousMoved) await rm(previousPath, { force: true });
    return target;
  } catch (error) {
    if (previousMoved) {
      if (await exists(target)) await rm(target, { force: true });
      await rename(previousPath, target);
    }
    throw error;
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

async function main(args) {
  if (args[0] === 'backup') {
    const backupPath = await backupData();
    console.log(`Workbook backup created: ${path.basename(backupPath)}`);
    return;
  }

  if (args[0] === 'restore') {
    const target = await restoreWorkbook({
      backupPath: args[1],
      confirmed: args.includes('--confirm-overwrite'),
    });
    console.log(`Workbook restored: ${path.basename(target)}`);
    return;
  }

  throw new Error('Usage: node scripts/dataMaintenance.js backup | restore <backup-file> --confirm-overwrite');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
