import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { requireAdmin } from '../middleware/auth.js';
import { dataStore } from '../storage/excelStore.js';

const router = Router();
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/' };

router.post('/login', loginLimit, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password || email.length > 120 || password.length > 200) return res.status(400).json({ message: 'Email and password are required.' });
    const admin = await dataStore.findOne('admins', (item) => item.email === email && item.isActive);
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) return res.status(401).json({ message: 'Invalid email or password.' });
    const token = jwt.sign({ sub: admin._id, role: admin.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });
    res.cookie('vh_token', token, { ...cookieOptions, maxAge: 24 * 60 * 60 * 1000 });
    res.json({ admin: { id: admin._id, name: admin.name, email: admin.email, role: admin.role } });
  } catch (error) { next(error); }
});

router.post('/logout', (_req, res) => { res.clearCookie('vh_token', cookieOptions); res.json({ message: 'Signed out.' }); });
router.get('/profile', requireAdmin, (req, res) => res.json({ admin: req.admin }));

export default router;