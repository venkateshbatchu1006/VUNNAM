import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import test from 'node:test';
import { bootstrapInitialAdmin } from './adminBootstrap.js';

function createStore(existingAdmins = []) {
  const admins = [...existingAdmins];
  return {
    admins,
    async findAll(table) {
      assert.equal(table, 'admins');
      return admins;
    },
    async insert(table, admin) {
      assert.equal(table, 'admins');
      admins.push(admin);
      return admin;
    },
  };
}

test('creates only a hashed initial admin when explicitly enabled in production', async () => {
  const store = createStore();
  const password = 'Synthetic-Test-Password-Only';
  const result = await bootstrapInitialAdmin(store, {
    ADMIN_BOOTSTRAP_ON_START: 'true',
    NODE_ENV: 'production',
    ADMIN_EMAIL: '  Admin@Example.invalid ',
    ADMIN_PASSWORD: password,
    ADMIN_NAME: 'Synthetic Administrator',
  });

  assert.deepEqual(result, { created: true });
  assert.equal(store.admins.length, 1);
  assert.equal(store.admins[0].email, 'admin@example.invalid');
  assert.notEqual(store.admins[0].passwordHash, password);
  assert.equal(await bcrypt.compare(password, store.admins[0].passwordHash), true);
});

test('skips bootstrap when any admin already exists', async () => {
  const store = createStore([{ _id: 'existing-admin', isActive: true }]);
  const result = await bootstrapInitialAdmin(store, {
    ADMIN_BOOTSTRAP_ON_START: 'true',
    NODE_ENV: 'production',
  });

  assert.deepEqual(result, { created: false });
  assert.equal(store.admins.length, 1);
});

test('rejects weak credentials without inserting an admin', async () => {
  const store = createStore();
  await assert.rejects(bootstrapInitialAdmin(store, {
    ADMIN_BOOTSTRAP_ON_START: 'true',
    NODE_ENV: 'production',
    ADMIN_EMAIL: 'admin@example.invalid',
    ADMIN_PASSWORD: 'too-short',
  }), /between 16 and 200 characters/);
  assert.equal(store.admins.length, 0);
});

test('refuses bootstrap unless explicitly enabled', async () => {
  await assert.rejects(bootstrapInitialAdmin(createStore(), {
    NODE_ENV: 'production',
    ADMIN_EMAIL: 'admin@example.invalid',
    ADMIN_PASSWORD: 'Synthetic-Test-Password-Only',
  }), /disabled/);
});
