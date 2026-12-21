import { randomUUID } from 'node:crypto';
import { constants as fsConstants, readFileSync } from 'node:fs';
import { access, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import * as XLSX from '@e965/xlsx';

const schemas = {
  messages: {
    sheetName: 'Enquiries',
    fields: ['_id', 'name', 'contact', 'message', 'isRead', 'createdAt', 'updatedAt'],
    booleans: ['isRead'],
    unique: [],
  },
  appointments: {
    sheetName: 'Appointments',
    fields: ['_id', 'reference', 'patientId', 'tokenNumber', 'patientName', 'age', 'gender', 'phone', 'email', 'department', 'doctor', 'date', 'time', 'message', 'status', 'createdAt', 'updatedAt'],
    booleans: [],
    numbers: ['age'],
    optionalFields: ['patientId', 'tokenNumber', 'age', 'gender'],
    unique: ['reference', 'patientId', 'tokenNumber'],
  },
  departments: {
    sheetName: 'Departments',
    fields: ['_id', 'name', 'description', 'isActive', 'createdAt', 'updatedAt'],
    booleans: ['isActive'],
    unique: ['name'],
  },
  doctors: {
    sheetName: 'Doctors',
    fields: ['_id', 'name', 'qualification', 'department', 'timings', 'photoUrl', 'isPlaceholder', 'isActive', 'createdAt', 'updatedAt'],
    booleans: ['isPlaceholder', 'isActive'],
    unique: [],
  },
  admins: {
    sheetName: 'Admin Accounts',
    fields: ['_id', 'name', 'email', 'passwordHash', 'role', 'isActive', 'createdAt', 'updatedAt'],
    booleans: ['isActive'],
    unique: ['email'],
  },
};

const defaultDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
const dataDirectory = process.env.DATA_DIRECTORY ? path.resolve(process.env.DATA_DIRECTORY) : defaultDirectory;

function restoreLegacyValue(value) {
  if (typeof value !== 'string') return value;
  if (value.startsWith("''")) return value.slice(1);
  if (/^'[\s]*[=+\-@\t\r]/.test(value)) return value.slice(1);
  return value;
}

function fromCell(schema, field, value) {
  if (schema.booleans.includes(field)) return value === true || value === 1 || ['true', '1'].includes(String(value).toLowerCase());
  if ((schema.numbers || []).includes(field)) return value === undefined || value === null || value === '' ? '' : Number(value);
  if (value instanceof Date) return value.toISOString();
  return value === undefined || value === null ? '' : String(value);
}

export class ExcelStore {
  constructor(directory = dataDirectory) {
    this.directory = directory;
    this.filePath = path.join(directory, 'hospital-data.xlsx');
    this.pending = Promise.resolve();
  }

  enqueue(operation) {
    const result = this.pending.then(operation);
    this.pending = result.catch(() => {});
    return result;
  }

  schemaFor(table) {
    if (!Object.prototype.hasOwnProperty.call(schemas, table)) throw new Error(`Unknown data table: ${table}`);
    return schemas[table];
  }

  async initialize() {
    await mkdir(this.directory, { recursive: true });
    await this.enqueue(async () => {
      try {
        await access(this.filePath);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        const workbook = XLSX.utils.book_new();
        for (const table of Object.keys(schemas)) {
          const legacyRows = await this.readLegacyCsv(table);
          XLSX.utils.book_append_sheet(workbook, this.createWorksheet(table, legacyRows), this.schemaFor(table).sheetName);
        }
        await this.writeWorkbook(workbook);
        return;
      }

      const workbook = this.loadWorkbook();
      let changed = false;
      for (const table of Object.keys(schemas)) {
        const { sheetName } = this.schemaFor(table);
        if (!workbook.Sheets[sheetName]) {
          XLSX.utils.book_append_sheet(workbook, this.createWorksheet(table, []), sheetName);
          changed = true;
        } else {
          const worksheet = workbook.Sheets[sheetName];
          const headers = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '', raw: true })[0] || [];
          const rows = this.readRows(workbook, table);
          const fields = this.schemaFor(table).fields;
          if (headers.length !== fields.length || fields.some((field, index) => headers[index] !== field)) {
            this.replaceWorksheet(workbook, table, rows);
            changed = true;
          }
        }
      }
      if (changed) await this.writeWorkbook(workbook);
    });
  }

  async health() {
    await access(this.filePath, fsConstants.R_OK | fsConstants.W_OK);
  }

  async readLegacyCsv(table) {
    const schema = this.schemaFor(table);
    let contents;
    try {
      contents = await readFile(path.join(this.directory, `${table}.csv`), 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    if (!contents) return [];

    let headers;
    const rows = parse(contents, {
      bom: true,
      skip_empty_lines: true,
      columns: (columns) => {
        headers = columns;
        return columns;
      },
    });
    const requiredFields = schema.fields.filter((field) => !(schema.optionalFields || []).includes(field));
    if (!headers || requiredFields.some((field) => !headers.includes(field))) {
      throw new Error(`The legacy ${table}.csv header is invalid; it was not imported.`);
    }
    return rows.map((row) => {
      const record = {};
      for (const field of schema.fields) {
        const value = restoreLegacyValue(row[field] ?? '');
        if (schema.booleans.includes(field)) record[field] = ['true', '1'].includes(String(value).toLowerCase());
        else if ((schema.numbers || []).includes(field)) record[field] = value === '' ? '' : Number(value);
        else record[field] = value;
      }
      return record;
    });
  }

  createWorksheet(table, rows) {
    const schema = this.schemaFor(table);
    const values = [schema.fields, ...rows.map((row) => schema.fields.map((field) => row[field] ?? ''))];
    const worksheet = XLSX.utils.aoa_to_sheet(values);
    worksheet['!cols'] = schema.fields.map((field) => ({ wch: Math.min(Math.max(field.length + 3, 14), 36) }));
    worksheet['!autofilter'] = { ref: `A1:${XLSX.utils.encode_col(schema.fields.length - 1)}${Math.max(values.length, 1)}` };
    return worksheet;
  }

  replaceWorksheet(workbook, table, rows) {
    const { sheetName } = this.schemaFor(table);
    const worksheet = this.createWorksheet(table, rows);
    if (workbook.Sheets[sheetName]) workbook.Sheets[sheetName] = worksheet;
    else XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  }

  readRows(workbook, table) {
    const schema = this.schemaFor(table);
    const worksheet = workbook.Sheets[schema.sheetName];
    if (!worksheet) throw new Error(`The workbook is missing the ${schema.sheetName} worksheet.`);
    const values = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '', raw: true });
    const headers = values.shift();
    const requiredFields = schema.fields.filter((field) => !(schema.optionalFields || []).includes(field));
    if (!headers || requiredFields.some((field) => !headers.includes(field))) {
      throw new Error(`The ${schema.sheetName} worksheet has invalid column headers.`);
    }
    return values.map((row) => {
      const record = {};
      for (const field of schema.fields) {
        const value = row[headers.indexOf(field)];
        record[field] = fromCell(schema, field, value);
      }
      return record;
    }).filter((record) => record._id);
  }

  async writeWorkbook(workbook) {
    const temporaryFile = `${this.filePath}.${process.pid}.${randomUUID()}.tmp.xlsx`;
    try {
      const contents = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer', compression: true });
      await writeFile(temporaryFile, contents);
      await rename(temporaryFile, this.filePath);
    } catch (error) {
      try {
        await unlink(temporaryFile);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') error.cleanupError = cleanupError;
      }
      throw error;
    }
  }

  loadWorkbook() {
    return XLSX.read(readFileSync(this.filePath), { type: 'buffer', cellDates: true });
  }

  async findAll(table, { filter = () => true, sort, limit, where = {}, orderBy = [] } = {}) {
    return this.enqueue(async () => {
      const rows = this.readRows(this.loadWorkbook(), table);
      const results = rows.filter((row) => Object.entries(where).every(([field, value]) => row[field] === value) && filter(row));
      if (sort) results.sort(sort);
      else if (orderBy.length) {
        results.sort((left, right) => {
          for (const [field, direction] of orderBy) {
            const result = String(left[field] ?? '').localeCompare(String(right[field] ?? ''));
            if (result !== 0) return direction.toLowerCase() === 'desc' ? -result : result;
          }
          return 0;
        });
      }
      return Number.isInteger(limit) ? results.slice(0, limit) : results;
    });
  }

  async findOneBy(table, where) {
    const rows = await this.findAll(table, { where, limit: 1 });
    return rows[0] || null;
  }

  async findOne(table, filter) {
    const rows = await this.findAll(table, { filter, limit: 1 });
    return rows[0] || null;
  }

  async insert(table, input) {
    return this.enqueue(async () => {
      const workbook = this.loadWorkbook();
      const rows = this.readRows(workbook, table);
      const now = new Date().toISOString();
      const record = { ...input, _id: input._id || randomUUID(), createdAt: input.createdAt || now, updatedAt: now };
      this.assertUnique(table, rows, record);
      rows.push(record);
      this.replaceWorksheet(workbook, table, rows);
      await this.writeWorkbook(workbook);
      return record;
    });
  }

  async update(table, id, changes) {
    return this.enqueue(async () => {
      const workbook = this.loadWorkbook();
      const rows = this.readRows(workbook, table);
      const index = rows.findIndex((row) => row._id === id);
      if (index < 0) return null;
      const schema = this.schemaFor(table);
      const allowedChanges = Object.fromEntries(
        Object.entries(changes).filter(([field]) => schema.fields.includes(field) && !['_id', 'createdAt', 'updatedAt'].includes(field)),
      );
      const record = { ...rows[index], ...allowedChanges, updatedAt: new Date().toISOString() };
      this.assertUnique(table, rows, record, id);
      rows[index] = record;
      this.replaceWorksheet(workbook, table, rows);
      await this.writeWorkbook(workbook);
      return record;
    });
  }

  async delete(table, id) {
    return this.enqueue(async () => {
      const workbook = this.loadWorkbook();
      const rows = this.readRows(workbook, table);
      const index = rows.findIndex((row) => row._id === id);
      if (index < 0) return null;
      const [record] = rows.splice(index, 1);
      this.replaceWorksheet(workbook, table, rows);
      await this.writeWorkbook(workbook);
      return record;
    });
  }

  assertUnique(table, rows, record, ignoreId) {
    const schema = this.schemaFor(table);
    for (const field of schema.unique) {
      if (rows.some((row) => row._id !== ignoreId && row[field] === record[field])) {
        const error = new Error(`Duplicate value for ${field}.`);
        error.code = 11000;
        throw error;
      }
    }
  }
}

export const dataStore = new ExcelStore();
