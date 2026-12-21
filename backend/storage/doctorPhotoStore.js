import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const localUploadDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads');

function supabaseOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('SUPABASE_URL must be an HTTPS origin without a path or credentials.');
  }
  return url;
}

export async function saveDoctorPhoto(file, {
  env = process.env,
  fetchImpl = fetch,
  uploadDirectory = localUploadDirectory,
  requestOrigin,
} = {}) {
  if (!Buffer.isBuffer(file.buffer)) throw new Error('Doctor photo upload did not provide a file buffer.');
  const extension = path.extname(file.originalname).toLowerCase();
  const fileName = `${randomUUID()}${extension}`;
  const bucket = env.SUPABASE_STORAGE_BUCKET || 'doctor-photos';
  const supabaseConfigured = Boolean(env.SUPABASE_URL || env.SUPABASE_SERVICE_ROLE_KEY);

  if (supabaseConfigured) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw Object.assign(new Error('Supabase photo storage requires both server-side settings.'), { code: 'PHOTO_STORAGE_NOT_CONFIGURED' });
    }
    if (!/^[A-Za-z0-9._-]{1,100}$/.test(bucket)) {
      throw Object.assign(new Error('The photo storage bucket name is invalid.'), { code: 'PHOTO_STORAGE_NOT_CONFIGURED' });
    }

    const origin = supabaseOrigin(env.SUPABASE_URL);
    const response = await fetchImpl(new URL(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURIComponent(fileName)}`, origin), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        'content-type': file.mimetype,
        'x-upsert': 'false',
      },
      body: file.buffer,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      throw Object.assign(new Error('Supabase photo storage rejected the upload.'), { code: 'PHOTO_STORAGE_UPLOAD_FAILED' });
    }
    return new URL(`/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodeURIComponent(fileName)}`, origin).toString();
  }

  if (env.NODE_ENV === 'production') {
    throw Object.assign(new Error('Supabase photo storage is required in production.'), { code: 'PHOTO_STORAGE_NOT_CONFIGURED' });
  }
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(path.join(uploadDirectory, fileName), file.buffer, { flag: 'wx' });
  const origin = env.PUBLIC_API_URL || requestOrigin;
  if (!origin) throw new Error('A public API origin is required for local doctor-photo URLs.');
  return new URL(`/uploads/${fileName}`, origin).toString();
}
