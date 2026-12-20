import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { dataStore } from '../storage/excelStore.js';

try {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!email || password.length < 12) {
    throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in backend/.env.');
  }

  await dataStore.initialize();
  let admin = await dataStore.findOne('admins', (item) => item.email === email);
  if (!admin) {
    const activeAdmins = await dataStore.findAll('admins', { filter: (item) => item.isActive });
    if (activeAdmins.length !== 1) {
      throw new Error('No account matches ADMIN_EMAIL, and the active admin account cannot be selected safely. Set ADMIN_EMAIL to an existing account or resolve admin accounts first.');
    }
    [admin] = activeAdmins;
  }
  if (!admin.isActive) throw new Error('The configured admin account is inactive and cannot sign in.');

  const passwordHash = await bcrypt.hash(password, 12);
  const updatedAdmin = await dataStore.update('admins', admin._id, { email, passwordHash });
  if (!updatedAdmin) throw new Error('The configured admin account could not be updated.');

  console.log('Admin password reset successfully. Sign in with the configured ADMIN_EMAIL and new ADMIN_PASSWORD.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
