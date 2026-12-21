import assert from 'node:assert/strict';
import test from 'node:test';
import { PostgresStore } from './postgresStore.js';

function fakePool(query) {
  const calls = [];
  return {
    calls,
    pool: {
      query: async (sql, values = []) => {
        calls.push({ sql, values });
        return query(sql, values);
      },
    },
  };
}

test('requires a TLS PostgreSQL connection string in production', () => {
  const previousEnvironment = {
    databaseUrl: process.env.DATABASE_URL,
    nodeEnv: process.env.NODE_ENV,
  };
  try {
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL = 'postgresql://test@database.example.invalid/postgres?sslmode=disable';
    assert.throws(() => new PostgresStore(), /must require TLS/);
  } finally {
    if (previousEnvironment.databaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousEnvironment.databaseUrl;
    if (previousEnvironment.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment.nodeEnv;
  }
});

test('parameterizes inserted values and maps PostgreSQL rows to the existing record shape', async () => {
  const pool = fakePool((sql, values) => ({
    rows: [{
      id: 'message-id',
      name: values[1],
      contact: values[2],
      message: values[3],
      is_read: false,
      created_at: new Date('2026-12-20T10:00:00.000Z'),
      updated_at: new Date('2026-12-20T10:00:00.000Z'),
    }],
  }));
  const store = new PostgresStore({ pool: pool.pool });
  const value = "x'); DROP TABLE admins; --";

  const record = await store.insert('messages', { name: 'Test', contact: value, message: 'Test message', isRead: false });

  assert.match(pool.calls[0].sql, /VALUES \(\$1, \$2, \$3, \$4, \$5, \$6, \$7\)/);
  assert.equal(pool.calls[0].sql.includes(value), false);
  assert.ok(pool.calls[0].values.includes(value));
  assert.equal(record._id, 'message-id');
  assert.equal(record.contact, value);
  assert.equal(record.isRead, false);
  assert.equal(record.createdAt, '2026-12-20T10:00:00.000Z');
});

test('filters and sorts existing record shapes after reading PostgreSQL rows', async () => {
  const pool = fakePool(() => ({
    rows: [
      { id: '1', name: 'Neurology', description: '', is_active: true, created_at: '2026-12-19T00:00:00.000Z', updated_at: '2026-12-19T00:00:00.000Z' },
      { id: '2', name: 'Cardiology', description: '', is_active: false, created_at: '2026-12-20T00:00:00.000Z', updated_at: '2026-12-20T00:00:00.000Z' },
      { id: '3', name: 'Dermatology', description: '', is_active: true, created_at: '2026-12-21T00:00:00.000Z', updated_at: '2026-12-21T00:00:00.000Z' },
    ],
  }));
  const store = new PostgresStore({ pool: pool.pool });

  const records = await store.findAll('departments', {
    filter: (record) => record.isActive,
    sort: (left, right) => left.name.localeCompare(right.name),
    limit: 1,
  });

  assert.equal(records.length, 1);
  assert.equal(records[0].name, 'Dermatology');
  assert.equal(records[0]._id, '3');
});

test('updates only known fields using placeholders and returns null for missing records', async () => {
  const pool = fakePool((sql) => ({ rows: [] }));
  const store = new PostgresStore({ pool: pool.pool });

  const updated = await store.update('appointments', 'record-id', {
    status: 'confirmed',
    'status = TRUE; DROP TABLE admins; --': true,
    _id: 'replacement-id',
  });

  assert.equal(updated, null);
  assert.match(pool.calls[0].sql, /UPDATE vunnam_private\.appointments SET status = \$1, updated_at = \$2 WHERE id = \$3 RETURNING \*/);
  assert.deepEqual(pool.calls[0].values.slice(0, 1), ['confirmed']);
  assert.equal(pool.calls[0].values.at(-1), 'record-id');
  assert.equal(pool.calls[0].sql.includes('DROP TABLE'), false);
});

test('parameterizes indexed filters and sorts/limits in PostgreSQL', async () => {
  const department = "Cardiology' OR TRUE --";
  const pool = fakePool(() => ({ rows: [] }));
  const store = new PostgresStore({ pool: pool.pool });

  await store.findAll('appointments', {
    where: { status: 'pending', department, date: '2026-12-25' },
    orderBy: [['createdAt', 'desc']],
    limit: 25,
  });

  assert.match(pool.calls[0].sql, /WHERE status = \$1 AND department = \$2 AND appointment_date = \$3 ORDER BY created_at DESC LIMIT \$4/);
  assert.deepEqual(pool.calls[0].values, ['pending', department, '2026-12-25', 25]);
  assert.equal(pool.calls[0].sql.includes(department), false);
});

test('rolls back a migration when any target table already contains records', async () => {
  const statements = [];
  const client = {
    query: async (sql) => {
      statements.push(sql);
      return sql.includes('SELECT id FROM vunnam_private.departments')
        ? { rows: [{ id: 'existing' }] }
        : { rows: [] };
    },
    release: () => statements.push('RELEASE'),
  };
  const store = new PostgresStore({ pool: { connect: async () => client } });

  await assert.rejects(store.importRecords({ departments: [] }), /departments table is not empty/);
  assert.ok(statements.includes('ROLLBACK'));
  assert.ok(statements.includes('RELEASE'));
  assert.equal(statements.includes('COMMIT'), false);
});
