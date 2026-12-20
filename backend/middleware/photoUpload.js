import path from 'node:path';
import multer from 'multer';

const allowedTypes = new Map([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['image/webp', ['.webp']],
]);

function fileFilter(_req, file, callback) {
  const extensions = allowedTypes.get(file.mimetype);
  const extension = path.extname(file.originalname).toLowerCase();
  if (!extensions?.includes(extension)) return callback(Object.assign(new Error('Upload a JPG, PNG, or WebP image.'), { status: 400 }));
  callback(null, true);
}

export const photoUpload = multer({ storage: multer.memoryStorage(), fileFilter, limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
