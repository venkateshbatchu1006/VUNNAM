import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidAppointmentDate, isValidEmail, isValidPhone } from './appointmentValidation.js';

const today = new Date('2026-12-06T12:00:00.000Z');

test('appointment date accepts today and dates up to 90 days ahead', () => {
  assert.equal(isValidAppointmentDate('2026-12-06', today), true);
  assert.equal(isValidAppointmentDate('2027-03-06', today), true);
});

test('appointment date rejects past, impossible, and over-limit dates', () => {
  assert.equal(isValidAppointmentDate('2026-12-05', today), false);
  assert.equal(isValidAppointmentDate('2026-02-30', today), false);
  assert.equal(isValidAppointmentDate('2027-03-07', today), false);
});

test('phone and email validators reject malformed contact details', () => {
  assert.equal(isValidPhone('97046 66745'), true);
  assert.equal(isValidPhone('123'), false);
  assert.equal(isValidEmail('patient@example.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);
});