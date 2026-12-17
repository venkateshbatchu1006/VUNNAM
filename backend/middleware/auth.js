import jwt from 'jsonwebtoken';
import { dataStore } from '../storage/excelStore.js';

export async function requireAdmin(req, res, next) {
  let payload;
  try {
    const token = req.cookies?.vh_token || req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ message: 'Authentication required.' });
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Invalid or expired authentication.' });
  }
  try {
    const admin = await dataStore.findOne('admins', (item) => item._id === payload.sub && item.isActive);
    if (!admin) return res.status(401).json({ message: 'Admin account is inactive.' });
    req.admin = { id: admin._id, name: admin.name, email: admin.email, role: admin.role, isActive: admin.isActive };
    next();
  } catch (error) {
    next(error);
  }
}

export function allowRoles(...roles) {
  return (req, res, next) => roles.includes(req.admin?.role) ? next() : res.status(403).json({ message: 'Insufficient permissions.' });
}