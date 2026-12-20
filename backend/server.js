import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataStore } from './storage/excelStore.js';
import authRoutes from './routes/auth.js';
import appointmentRoutes from './routes/appointments.js';
import doctorRoutes from './routes/doctors.js';
import departmentRoutes from './routes/departments.js';
import contactRoutes from './routes/contact.js';

const app = express();
app.disable('x-powered-by');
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
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/contact', contactRoutes);
app.use((_req, res) => res.status(404).json({ message: 'Route not found.' }));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'Doctor photos must be 2 MB or smaller.' });
  if (error.status) return res.status(error.status).json({ message: error.message });
  if (error.code === 11000) return res.status(409).json({ message: 'A record with that value already exists.' });
  if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Please check the submitted information.' });
  res.status(500).json({ message: 'The server could not complete the request.' });
});

const port = Number(process.env.PORT) || 4000;
dataStore.initialize().then(() => app.listen(port, '0.0.0.0', () => console.log(`Vunnam API listening on ${port}`))).catch((error) => { console.error('Unable to start API:', error.message); process.exit(1); });