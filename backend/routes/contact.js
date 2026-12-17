import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { dataStore } from '../storage/excelStore.js';

const router = Router();
router.post('/', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const contact = typeof req.body.contact === 'string' ? req.body.contact.trim() : '';
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Enter a name between 2 and 80 characters.' });
    if (!contact || contact.length > 120) return res.status(400).json({ message: 'Enter a phone number or email address.' });
    if (message.length < 5 || message.length > 1000) return res.status(400).json({ message: 'Enter a message between 5 and 1000 characters.' });
    await dataStore.insert('messages', { name, contact, message, isRead: false });
    res.status(201).json({ message: 'Enquiry received.' });
  } catch (error) { next(error); }
});
router.get('/', requireAdmin, async (_req, res, next) => { try { res.json({ messages: await dataStore.findAll('messages', { sort: (a, b) => b.createdAt.localeCompare(a.createdAt), limit: 300 }) }); } catch (error) { next(error); } });
export default router;