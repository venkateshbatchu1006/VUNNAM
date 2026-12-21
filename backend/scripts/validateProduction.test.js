import assert from 'node:assert/strict';
import test from 'node:test';
import { browserApiOrigin, isWithinCookieDomain, validateDirectoryPayload } from './validateProduction.js';

test('accepts public directory collections without exposing their records', () => {
  assert.equal(validateDirectoryPayload({
    doctors: [{ name: 'Synthetic Doctor', department: 'Synthetic Department', qualification: 'Test' }],
  }, 'doctors'), 1);
});

test('rejects malformed or empty directory shapes', () => {
  assert.throws(() => validateDirectoryPayload({ doctors: {} }, 'doctors'), /must contain an array/);
  assert.equal(validateDirectoryPayload({ departments: [] }, 'departments'), 0);
});

test('rejects private fields in public directory responses', () => {
  assert.throws(() => validateDirectoryPayload({
    departments: [{ name: 'Synthetic Department', nested: { patientPhone: 'redacted' } }],
  }, 'departments'), /unexpected or private-data field/);
  assert.throws(() => validateDirectoryPayload({
    doctors: [{ name: 'Synthetic Doctor', email: 'redacted' }],
  }, 'doctors'), /unexpected or private-data field/);
});

test('matches cookie hosts only within the configured domain boundary', () => {
  assert.equal(isWithinCookieDomain('api.vunnamhospital.com', 'vunnamhospital.com'), true);
  assert.equal(isWithinCookieDomain('vunnamhospital.com', 'vunnamhospital.com'), true);
  assert.equal(isWithinCookieDomain('vunnamhospital.com.evil.example', 'vunnamhospital.com'), false);
  assert.equal(isWithinCookieDomain('api.onrender.com', 'vunnamhospital.com'), false);
});

test('accepts same-origin proxy paths and absolute API origins without accepting arbitrary paths', () => {
  const siteUrl = new URL('https://vunnam-hospital-piduguralla.vercel.app');
  assert.equal(browserApiOrigin('/api', siteUrl), siteUrl.origin);
  assert.equal(browserApiOrigin('https://api.example.invalid', siteUrl), 'https://api.example.invalid');
  assert.throws(() => browserApiOrigin('https://api.example.invalid/private', siteUrl), /must be an HTTPS API origin/);
});
