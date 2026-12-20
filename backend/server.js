import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { constants as fsConstants } from 'node:fs';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataStore } from './storage/index.js';
import authRoutes from './routes/auth.js';
import appointmentRoutes from './routes/appointments.js';
import doctorRoutes from './routes/doctors.js';
import departmentRoutes from './routes/departments.js';
import contactRoutes from './routes/contact.js';
import { bootstrapInitialAdmin } from './scripts/adminBootstrap.js';
import { seedDefaultContent } from './scripts/defaultContent.js';

const app = express();
app.disable('x-powered-by');
if (process.env.VERCEL) app.set('trust proxy', 1);
app.use(helmet());
const isProduction = process.env.NODE_ENV === 'production';
const configuredClientUrl = process.env.CLIENT_URL || (isProduction
  ? 'https://vunnam-hospital-piduguralla.vercel.app'
  : 'http://localhost:5173');
const clientUrl = new URL(configuredClientUrl);
if (isProduction && clientUrl.protocol !== 'https:') {
  throw new Error('CLIENT_URL must use HTTPS in production.');
}
if (isProduction && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
}
const allowedClientOrigins = new Set([clientUrl.origin]);
if (process.env.NODE_ENV !== 'production') {
  allowedClientOrigins.add('http://localhost:5173');
  allowedClientOrigins.add('http://127.0.0.1:5173');
}
app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedClientOrigins.has(origin)), credentials: true }));
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());
const uploadDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'uploads');
app.use('/uploads', (_req, res, next) => { res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); next(); }, express.static(uploadDirectory, { maxAge: '1d', immutable: true }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));
// Prepare the data store once per process (also on every serverless cold start).
let readyPromise;
function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await dataStore.initialize();
      const tolerant = Boolean(process.env.VERCEL); // never take the public site down because of a setup mistake
      if (process.env.ADMIN_BOOTSTRAP_ON_START === 'true') {
        try {
          const result = await bootstrapInitialAdmin(dataStore);
          console.log(result.created ? 'Initial admin account created.' : 'Admin bootstrap skipped: an admin account already exists.');
        } catch (error) { if (!tolerant) throw error; console.error('Admin bootstrap failed:', error.message); }
      }
      if (process.env.SEED_DEFAULT_CONTENT === 'true') {
        try {
          await seedDefaultContent(dataStore);
          console.log('Default departments and doctor profiles are in place.');
        } catch (error) { if (!tolerant) throw error; console.error('Default content seeding failed:', error.message); }
      }
    })().catch((error) => { readyPromise = null; throw error; });
  }
  return readyPromise;
}

app.get('/api/health', async (_req, res) => {
  try {
    if (dataStore.supportsFiles) {
      await ensureReady();
      return res.json({ status: 'ok', storage: 'mongodb' });
    }
    await access(dataStore.filePath, fsConstants.R_OK | fsConstants.W_OK);
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'error', message: 'Persistent data store unavailable.' });
  }
});
app.use('/api', (_req, _res, next) => ensureReady().then(() => next(), next));

// Doctor photos kept in the database (cloud mode)
app.get('/api/uploads/:id', async (req, res, next) => {
  try {
    if (!dataStore.supportsFiles || !/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(404).json({ message: 'Route not found.' });
    const file = await dataStore.getFile(req.params.id);
    if (!file) return res.status(404).json({ message: 'Route not found.' });
    res.set({ 'Content-Type': file.contentType, 'Cache-Control': 'public, max-age=86400, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin' });
    res.send(Buffer.from(file.data));
  } catch (error) { next(error); }
});

app.use('/api/auth', authRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/contact', contactRoutes);
app.use((_req, res) => res.status(404).json({ message: 'Route not found.' }));
app.use((error, _req, res, _next) => {
  console.error('API request failed', {
    name: typeof error.name === 'string' ? error.name : 'Error',
    code: typeof error.code === 'string' ? error.code : undefined,
    status: Number.isInteger(error.status) ? error.status : 500,
  });
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'Doctor photos must be 2 MB or smaller.' });
  if (Number.isInteger(error.status) && error.status < 500) {
    return res.status(error.status).json({ message: 'The request could not be processed.' });
  }
  if (error.code === 11000) return res.status(409).json({ message: 'A record with that value already exists.' });
  if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Please check the submitted information.' });
  res.status(500).json({ message: 'The server could not complete the request.' });
});

export default app;

// `npm start` (local / Render). On Vercel the exported app is run by api/index.js instead.
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || 4000;
  ensureReady().then(() => {
    app.listen(port, '0.0.0.0', () => console.log(`Vunnam API listening on ${port}`));
  }).catch((error) => {
    console.error('Unable to start API.', {
      name: typeof error.name === 'string' ? error.name : 'Error',
      code: typeof error.code === 'string' ? error.code : undefined,
    });
    process.exit(1);
  });
}
