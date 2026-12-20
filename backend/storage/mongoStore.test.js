import assert from 'node:assert/strict';
import test from 'node:test';
import { MongoStore } from './mongoStore.js';

function fakeDb() {
  const data = {};
  const matches = (row, query) => Object.entries(query).every(([key, value]) => (value && typeof value === 'object' && '$ne' in value ? row[key] !== value.$ne : row[key] === value));
  const collection = (name) => ({
    find: () => ({ toArray: async () => [...(data[name] ??= [])] }),
    findOne: async (query) => (data[name] ??= []).find((row) => matches(row, query)) || null,
    insertOne: async (doc) => { (data[name] ??= []).push(doc); },
    replaceOne: async (query, doc) => { const rows = data[name]; rows[rows.findIndex((row) => row._id === query._id)] = doc; },
    deleteOne: async (query) => { data[name] = data[name].filter((row) => row._id !== query._id); },
  });
  return { collection };
}

function createStore() {
  const store = new MongoStore('mongodb://unused');
  const db = fakeDb();
  store.db = async () => db;
  return store;
}

test('insert, find, update and delete mirror the Excel store behaviour', async () => {
  const store = createStore();
  const created = await store.insert('appointments', { reference: 'R1', patientName: 'A', status: 'pending' });
  assert.ok(created._id && created.createdAt);
  assert.equal((await store.findOne('appointments', (item) => item.reference === 'R1'))._id, created._id);
  const updated = await store.update('appointments', created._id, { status: 'confirmed', _id: 'hacked', bogus: 'x' });
  assert.equal(updated.status, 'confirmed');
  assert.equal(updated._id, created._id);
  assert.equal('bogus' in updated, false);
  assert.ok(await store.delete('appointments', created._id));
  assert.equal((await store.findAll('appointments')).length, 0);
});

test('unique fields are enforced with the same 11000 error code', async () => {
  const store = createStore();
  await store.insert('appointments', { reference: 'R1' });
  await assert.rejects(() => store.insert('appointments', { reference: 'R1' }), { code: 11000 });
});

test('unknown tables are rejected', async () => {
  await assert.rejects(() => createStore().findAll('nope'), /Unknown data table/);
});
