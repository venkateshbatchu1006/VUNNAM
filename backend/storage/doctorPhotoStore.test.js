import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { saveDoctorPhoto } from './doctorPhotoStore.js';

const file = {
  originalname: 'doctor.png',
  mimetype: 'image/png',
  buffer: Buffer.from('synthetic image data'),
};

test('stores development uploads locally and returns the existing public URL shape', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'vunnam-photo-store-'));
  try {
    const url = await saveDoctorPhoto(file, {
      env: { NODE_ENV: 'development', PUBLIC_API_URL: 'http://localhost:4000' },
      uploadDirectory: directory,
    });
    const name = new URL(url).pathname.split('/').pop();

    assert.match(name, /^[0-9a-f-]+\.png$/);
    assert.deepEqual(await readFile(path.join(directory, name)), file.buffer);
    assert.equal(url.startsWith('http://localhost:4000/uploads/'), true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('requires Supabase storage in production instead of silently using ephemeral disk', async () => {
  await assert.rejects(
    saveDoctorPhoto(file, { env: { NODE_ENV: 'production' } }),
    { code: 'PHOTO_STORAGE_NOT_CONFIGURED' },
  );
});

test('uploads to Supabase Storage with server-only credentials and returns a public object URL', async () => {
  let request;
  const url = await saveDoctorPhoto(file, {
    env: {
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://project.example.invalid',
      SUPABASE_SERVICE_ROLE_KEY: 'synthetic-server-only-key',
      SUPABASE_STORAGE_BUCKET: 'doctor-photos',
    },
    fetchImpl: async (target, options) => {
      request = { target: String(target), options };
      return new Response('', { status: 200 });
    },
  });

  assert.match(request.target, /^https:\/\/project\.example\.invalid\/storage\/v1\/object\/doctor-photos\//);
  assert.equal(request.options.headers.authorization, 'Bearer synthetic-server-only-key');
  assert.equal(request.options.headers.apikey, 'synthetic-server-only-key');
  assert.equal(request.options.headers['x-upsert'], 'false');
  assert.equal(request.options.body.toString(), file.buffer.toString());
  assert.match(url, /^https:\/\/project\.example\.invalid\/storage\/v1\/object\/public\/doctor-photos\//);
});
