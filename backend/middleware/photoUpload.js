import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

const uploadDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads');
mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = new Map([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['image/webp', ['.webp']],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => callback(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
});

function fileFilter(_req, file, callback) {
  const extensions = allowedTypes.get(file.mimetype);
  const extension = path.extname(file.originalname).toLowerCase();
  if (!extensions?.includes(extension)) return callback(Object.assign(new Error('Upload a JPG, PNG, or WebP image.'), { status: 400 }));
  callback(null, true);
}

export const photoUpload = multer({ storage, fileFilter, limits: { fileSize: 2 * 1024 * 1024, files: 1 } });