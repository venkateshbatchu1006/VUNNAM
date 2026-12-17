import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { dataStore } from '../storage/excelStore.js';

const router = Router();
router.get('/', async (_req, res, next) => { try { res.json({ departments: await dataStore.findAll('departments', { filter: (item) => item.isActive, sort: (a, b) => a.name.localeCompare(b.name) }) }); } catch (error) { next(error); } });
router.get('/admin/all', requireAdmin, async (_req, res, next) => { try { res.json({ departments: await dataStore.findAll('departments', { sort: (a, b) => a.name.localeCompare(b.name) }) }); } catch (error) { next(error); } });
router.use(requireAdmin);
router.post('/', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    if (!name || name.length > 80) return res.status(400).json({ message: 'Enter a department name up to 80 characters.' });
    if (description.length > 500) return res.status(400).json({ message: 'Description must be 500 characters or fewer.' });
    const department = await dataStore.insert('departments', { name, description, isActive: true });
    res.status(201).json({ department });
  } catch (error) { next(error); }
});
router.put('/:id', async (req, res, next) => {
  try {
    const update = {};
    for (const field of ['name', 'description']) {
      if (req.body[field] === undefined) continue;
      if (typeof req.body[field] !== 'string') return res.status(400).json({ message: `Enter a valid ${field}.` });
      update[field] = req.body[field].trim();
      if ((field === 'name' && (!update[field] || update[field].length > 80)) || (field === 'description' && update[field].length > 500)) return res.status(400).json({ message: `Enter a valid ${field}.` });
    }
    if (req.body.isActive !== undefined) {
      if (typeof req.body.isActive !== 'boolean') return res.status(400).json({ message: 'Choose a valid active status.' });
      update.isActive = req.body.isActive;
    }
    const department = await dataStore.update('departments', req.params.id, update);
    if (!department) return res.status(404).json({ message: 'Department not found.' });
    res.json({ department });
  } catch (error) { next(error); }
});
router.delete('/:id', async (req, res, next) => { try { const department = await dataStore.update('departments', req.params.id, { isActive: false }); if (!department) return res.status(404).json({ message: 'Department not found.' }); res.json({ message: 'Department deactivated.' }); } catch (error) { next(error); } });
export default router;