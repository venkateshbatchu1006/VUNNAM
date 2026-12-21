import { randomUUID } from 'node:crypto';
import pg from 'pg';

const { Pool } = pg;
const schemaName = 'vunnam_private';
const schemas = {
  messages: {
    tableName: 'messages',
    fields: ['_id', 'name', 'contact', 'message', 'isRead', 'createdAt', 'updatedAt'],
    columns: { _id: 'id', name: 'name', contact: 'contact', message: 'message', isRead: 'is_read', createdAt: 'created_at', updatedAt: 'updated_at' },
    booleans: ['isRead'],
    nullable: [],
  },
  appointments: {
    tableName: 'appointments',
    fields: ['_id', 'reference', 'patientId', 'tokenNumber', 'patientName', 'age', 'gender', 'phone', 'email', 'department', 'doctor', 'date', 'time', 'message', 'status', 'createdAt', 'updatedAt'],
    columns: { _id: 'id', reference: 'reference', patientId: 'patient_id', tokenNumber: 'token_number', patientName: 'patient_name', age: 'age', gender: 'gender', phone: 'phone', email: 'email', department: 'department', doctor: 'doctor', date: 'appointment_date', time: 'time', message: 'message', status: 'status', createdAt: 'created_at', updatedAt: 'updated_at' },
    booleans: [],
    nullable: ['patientId', 'tokenNumber', 'age'],
  },
  departments: {
    tableName: 'departments',
    fields: ['_id', 'name', 'description', 'isActive', 'createdAt', 'updatedAt'],
    columns: { _id: 'id', name: 'name', description: 'description', isActive: 'is_active', createdAt: 'created_at', updatedAt: 'updated_at' },
    booleans: ['isActive'],
    nullable: [],
  },
  doctors: {
    tableName: 'doctors',
    fields: ['_id', 'name', 'qualification', 'department', 'timings', 'photoUrl', 'isPlaceholder', 'isActive', 'createdAt', 'updatedAt'],
    columns: { _id: 'id', name: 'name', qualification: 'qualification', department: 'department', timings: 'timings', photoUrl: 'photo_url', isPlaceholder: 'is_placeholder', isActive: 'is_active', createdAt: 'created_at', updatedAt: 'updated_at' },
    booleans: ['isPlaceholder', 'isActive'],
    nullable: [],
  },
  admins: {
    tableName: 'admins',
    fields: ['_id', 'name', 'email', 'passwordHash', 'role', 'isActive', 'createdAt', 'updatedAt'],
    columns: { _id: 'id', name: 'name', email: 'email', passwordHash: 'password_hash', role: 'role', isActive: 'is_active', createdAt: 'created_at', updatedAt: 'updated_at' },
    booleans: ['isActive'],
    nullable: [],
  },
};

function tableFor(table) {
  if (!Object.prototype.hasOwnProperty.call(schemas, table)) {
    throw new Error(`Unknown data table: ${table}`);
  }
  return schemas[table];
}

function databaseValue(schema, field, value) {
  if (value === undefined || value === null || (schema.nullable.includes(field) && value === '')) return null;
  return value;
}

function fromDatabase(schema, row) {
  const record = {};
  for (const field of schema.fields) {
    const value = row[schema.columns[field]];
    if (schema.booleans.includes(field)) record[field] = Boolean(value);
    else if (schema.nullable.includes(field)) record[field] = value ?? '';
    else if ((field === 'createdAt' || field === 'updatedAt') && value instanceof Date) record[field] = value.toISOString();
    else record[field] = value ?? '';
  }
  return record;
}

function insertStatement(table, input) {
  const schema = tableFor(table);
  const now = new Date().toISOString();
  const record = {
    ...input,
    _id: input._id || randomUUID(),
    createdAt: input.createdAt || now,
    updatedAt: input.updatedAt || now,
  };
  const fields = schema.fields.filter((field) => record[field] !== undefined);
  const columns = fields.map((field) => schema.columns[field]);
  const values = fields.map((field) => databaseValue(schema, field, record[field]));
  const placeholders = values.map((_, index) => `$${index + 1}`);
  const sql = `INSERT INTO ${schemaName}.${schema.tableName} (${columns.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`;
  return { sql, values, schema };
}

export class PostgresStore {
  constructor({ pool } = {}) {
    if (pool) {
      this.pool = pool;
      this.ownsPool = false;
    } else {
      if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for PostgreSQL storage.');
      let databaseUrl;
      try {
        databaseUrl = new URL(process.env.DATABASE_URL);
      } catch {
        throw new Error('DATABASE_URL must be a valid PostgreSQL connection string.');
      }
      if (!['postgres:', 'postgresql:'].includes(databaseUrl.protocol)) {
        throw new Error('DATABASE_URL must use the PostgreSQL protocol.');
      }
      const sslmode = databaseUrl.searchParams.get('sslmode');
      if (process.env.NODE_ENV === 'production'
        && !['require', 'verify-ca', 'verify-full'].includes(sslmode)) {
        throw new Error('Production DATABASE_URL must require TLS with sslmode=require or stricter.');
      }
      // pg v8 aliases sslmode=require to verify-full, which fails against
      // Supabase's pooler CA. Treat 'require' as libpq does: encrypt without
      // CA verification. Stricter modes keep their URL-driven behavior.
      const poolConfig = {
        max: 5,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 30000,
      };
      if (sslmode === 'require') {
        databaseUrl.searchParams.delete('sslmode');
        poolConfig.connectionString = databaseUrl.toString();
        poolConfig.ssl = { rejectUnauthorized: false };
      } else {
        poolConfig.connectionString = process.env.DATABASE_URL;
      }
      this.pool = new Pool(poolConfig);
      this.ownsPool = true;
    }
  }

  async initialize() {
    await this.pool.query('SELECT 1');
    for (const schema of Object.values(schemas)) {
      await this.pool.query(`SELECT id FROM ${schemaName}.${schema.tableName} LIMIT 0`);
    }
  }

  async health() {
    await this.pool.query('SELECT 1');
  }

  async findAll(table, { filter, sort, limit, where = {}, orderBy = [] } = {}) {
    const schema = tableFor(table);
    const values = [];
    const conditions = [];
    for (const [field, value] of Object.entries(where)) {
      if (!schema.fields.includes(field)) throw new Error(`Unknown ${table} query field: ${field}`);
      const normalized = databaseValue(schema, field, value);
      if (normalized === null) conditions.push(`${schema.columns[field]} IS NULL`);
      else {
        values.push(normalized);
        conditions.push(`${schema.columns[field]} = $${values.length}`);
      }
    }

    let sql = `SELECT * FROM ${schemaName}.${schema.tableName}`;
    if (conditions.length) sql += ` WHERE ${conditions.join(' AND ')}`;
    if (!sort && orderBy.length) {
      const ordering = orderBy.map(([field, direction]) => {
        if (!schema.fields.includes(field) || !['asc', 'desc'].includes(String(direction).toLowerCase())) {
          throw new Error(`Invalid ${table} sort field.`);
        }
        return `${schema.columns[field]} ${String(direction).toUpperCase()}`;
      });
      sql += ` ORDER BY ${ordering.join(', ')}`;
    }
    const limitInDatabase = Number.isInteger(limit) && limit >= 0 && !filter && !sort;
    if (limitInDatabase) {
      values.push(limit);
      sql += ` LIMIT $${values.length}`;
    }

    const result = await this.pool.query(sql, values);
    let records = result.rows.map((row) => fromDatabase(schema, row));
    if (filter) records = records.filter(filter);
    if (sort) records.sort(sort);
    if (Number.isInteger(limit) && !limitInDatabase) records = records.slice(0, limit);
    return records;
  }

  async findOne(table, filter) {
    const records = await this.findAll(table, { filter, limit: 1 });
    return records[0] || null;
  }

  async findOneBy(table, where) {
    const records = await this.findAll(table, { where, limit: 1 });
    return records[0] || null;
  }

  async insert(table, input) {
    const { sql, values, schema } = insertStatement(table, input);
    const result = await this.pool.query(sql, values);
    return fromDatabase(schema, result.rows[0]);
  }

  async update(table, id, changes) {
    const schema = tableFor(table);
    const fields = Object.keys(changes).filter((field) => schema.fields.includes(field)
      && !['_id', 'createdAt', 'updatedAt'].includes(field));
    const values = fields.map((field) => databaseValue(schema, field, changes[field]));
    fields.push('updatedAt');
    values.push(new Date().toISOString(), id);
    const assignments = fields.map((field, index) => `${schema.columns[field]} = $${index + 1}`);
    const result = await this.pool.query(
      `UPDATE ${schemaName}.${schema.tableName} SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    return result.rows[0] ? fromDatabase(schema, result.rows[0]) : null;
  }

  async delete(table, id) {
    const schema = tableFor(table);
    const result = await this.pool.query(`DELETE FROM ${schemaName}.${schema.tableName} WHERE id = $1 RETURNING *`, [id]);
    return result.rows[0] ? fromDatabase(schema, result.rows[0]) : null;
  }

  async importRecords(recordsByTable) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      for (const [table, schema] of Object.entries(schemas)) {
        const existing = await client.query(`SELECT id FROM ${schemaName}.${schema.tableName} LIMIT 1`);
        if (existing.rows.length) throw new Error(`The PostgreSQL ${table} table is not empty; migration stopped without importing records.`);
      }

      for (const [table, records] of Object.entries(recordsByTable)) {
        for (const record of records) {
          const { sql, values } = insertStatement(table, record);
          await client.query(sql, values);
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close() {
    if (this.ownsPool) await this.pool.end();
  }
}
