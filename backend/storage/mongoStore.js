import { randomUUID } from 'node:crypto';
import { MongoClient, Binary } from 'mongodb';
import { schemas } from './schemas.js';

// Same interface as ExcelStore (findAll / findOne / insert / update / delete),
// but data lives in MongoDB so it survives on Vercel's serverless platform.
// Hospital-sized collections are small, so filter/sort run in JS exactly as before.
export class MongoStore {
  constructor(uri = process.env.MONGODB_URI, dbName = process.env.MONGODB_DB) {
    this.uri = uri;
    this.dbName = dbName;
    this.clientPromise = null;
    this.supportsFiles = true;
  }

  schemaFor(table) {
    if (!Object.prototype.hasOwnProperty.call(schemas, table)) throw new Error(`Unknown data table: ${table}`);
    return schemas[table];
  }

  async db() {
    if (!this.clientPromise) {
      this.clientPromise = new MongoClient(this.uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 }).connect()
        .catch((error) => { this.clientPromise = null; throw error; });
    }
    const client = await this.clientPromise;
    return client.db(this.dbName || undefined);
  }

  async collection(table) {
    this.schemaFor(table);
    return (await this.db()).collection(table);
  }

  async initialize() {
    const db = await this.db();
    await db.command({ ping: 1 });
    for (const [table, schema] of Object.entries(schemas)) {
      for (const field of schema.unique) {
        try { await db.collection(table).createIndex({ [field]: 1 }, { unique: true }); }
        catch (error) { console.warn(`Could not create unique index on ${table}.${field}: ${error.message}`); }
      }
    }
  }

  async findAll(table, { filter = () => true, sort, limit } = {}) {
    const rows = await (await this.collection(table)).find({}).toArray();
    const results = rows.filter(filter);
    if (sort) results.sort(sort);
    return Number.isInteger(limit) ? results.slice(0, limit) : results;
  }

  async findOne(table, filter) {
    return (await this.findAll(table, { filter, limit: 1 }))[0] || null;
  }

  async insert(table, input) {
    const now = new Date().toISOString();
    const record = { ...input, _id: input._id || randomUUID(), createdAt: input.createdAt || now, updatedAt: now };
    await this.assertUnique(table, record);
    await (await this.collection(table)).insertOne(record);
    return record;
  }

  async update(table, id, changes) {
    const collection = await this.collection(table);
    const existing = await collection.findOne({ _id: id });
    if (!existing) return null;
    const schema = this.schemaFor(table);
    const allowed = Object.fromEntries(Object.entries(changes).filter(([field]) => schema.fields.includes(field) && !['_id', 'createdAt', 'updatedAt'].includes(field)));
    const record = { ...existing, ...allowed, updatedAt: new Date().toISOString() };
    await this.assertUnique(table, record, id);
    await collection.replaceOne({ _id: id }, record);
    return record;
  }

  async delete(table, id) {
    const collection = await this.collection(table);
    const existing = await collection.findOne({ _id: id });
    if (!existing) return null;
    await collection.deleteOne({ _id: id });
    return existing;
  }

  async assertUnique(table, record, ignoreId) {
    const collection = await this.collection(table);
    for (const field of this.schemaFor(table).unique) {
      const clash = await collection.findOne({ [field]: record[field], _id: { $ne: ignoreId ?? record._id } });
      if (clash) throw Object.assign(new Error(`Duplicate value for ${field}.`), { code: 11000 });
    }
  }

  async saveFile(buffer, contentType) {
    const id = randomUUID();
    await (await this.db()).collection('uploads').insertOne({ _id: id, contentType, data: new Binary(buffer), createdAt: new Date().toISOString() });
    return id;
  }

  async getFile(id) {
    const doc = await (await this.db()).collection('uploads').findOne({ _id: id });
    return doc ? { contentType: doc.contentType, data: doc.data.buffer } : null;
  }
}
