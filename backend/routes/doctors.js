import { Router } from 'express';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAdmin } from '../middleware/auth.js';
import { photoUpload } from '../middleware/photoUpload.js';
import { dataStore } from '../storage/index.js';

const router = Router();
router.get('/', async (req, res, next) => { try { const department = req.query.department ? String(req.query.department).slice(0, 80) : ''; res.json({ doctors: await dataStore.findAll('doctors', { filter: (item) => item.isActive && (!department || item.department === department), sort: (a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name) }) }); } catch (error) { next(error); } });
router.get('/admin/all', requireAdmin, async (_req, res, next) => { try { res.json({ doctors: await dataStore.findAll('doctors', { sort: (a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name) }) }); } catch (error) { next(error); } });
router.post('/upload', requireAdmin, photoUpload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Choose a doctor photo to upload.' });
    if (dataStore.supportsFiles) {
      // Cloud mode (Vercel): keep the photo in the database and serve it from /api/uploads/:id
      const id = await dataStore.saveFile(req.file.buffer, req.file.mimetype);
      return res.status(201).json({ photoUrl: `/api/uploads/${id}` });
    }
    // Local / Render mode: write to backend/uploads as before
    const directory = nodePath.resolve(nodePath.dirname(fileURLToPath(import.meta.url)), '../uploads');
    await mkdir(directory, { recursive: true });
    const filename = `${randomUUID()}${nodePath.extname(req.file.originalname).toLowerCase()}`;
    await writeFile(nodePath.join(directory, filename), req.file.buffer);
    const apiOrigin = process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`;
    res.status(201).json({ photoUrl: new URL(`/uploads/${filename}`, apiOrigin).toString() });
  } catch (error) { next(error); }
});
router.use(requireAdmin);
router.post('/', async (req, res, next) => {
  try {
    const fields = { name: 100, qualification: 150, department: 80, timings: 150 };
    for (const [field, max] of Object.entries(fields)) {
      if (typeof req.body[field] !== 'string' || !req.body[field].trim() || req.body[field].trim().length > max) return res.status(400).json({ message: `Enter a valid ${field}.` });
    }
    if (req.body.photoUrl !== undefined && typeof req.body.photoUrl !== 'string') return res.status(400).json({ message: 'Enter a valid photo URL.' });
    const doctor = await dataStore.insert('doctors', { ...Object.fromEntries(Object.keys(fields).map((field) => [field, req.body[field].trim()])), photoUrl: (req.body.photoUrl || '').trim(), isPlaceholder: false, isActive: true });
    res.status(201).json({ doctor });
  } catch (error) { next(error); }
});
router.put('/:id', async (req, res, next) => {
  try {
    const limits = { name: 100, qualification: 150, department: 80, timings: 150 };
    const fields = Object.keys(limits).concat(['photoUrl', 'isActive']);
    const update = {};
    for (const field of fields) {
      if (req.body[field] === undefined) continue;
      if (limits[field] && (typeof req.body[field] !== 'string' || !req.body[field].trim() || req.body[field].trim().length > limits[field])) return res.status(400).json({ message: `Enter a valid ${field}.` });
      if (field === 'photoUrl' && typeof req.body[field] !== 'string') return res.status(400).json({ message: 'Enter a valid photo URL.' });
      if (field === 'isActive' && typeof req.body[field] !== 'boolean') return res.status(400).json({ message: 'Choose a valid active status.' });
      update[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
    }
    const doctor = await dataStore.update('doctors', req.params.id, update);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found.' });
    res.json({ doctor });
  } catch (error) { next(error); }
});
router.delete('/:id', async (req, res, next) => { try { const doctor = await dataStore.update('doctors', req.params.id, { isActive: false }); if (!doctor) return res.status(404).json({ message: 'Doctor not found.' }); res.json({ message: 'Doctor deactivated.' }); } catch (error) { next(error); } });
export default router;