import bcrypt from 'bcryptjs';

export async function bootstrapInitialAdmin(store, env = process.env) {
  if (env.ADMIN_BOOTSTRAP_ON_START !== 'true') {
    throw new Error('Admin bootstrap is disabled.');
  }

  const existingAdmins = await store.findAll('admins');
  if (existingAdmins.length > 0) return { created: false };

  if (env.NODE_ENV !== 'production') {
    throw new Error('Initial admin bootstrap is only available in production.');
  }

  const email = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(env.ADMIN_PASSWORD || '');
  const name = String(env.ADMIN_NAME || 'Hospital Administrator').trim();
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Set a valid ADMIN_EMAIL before bootstrapping.');
  }
  if (password.length < 16 || password.length > 200) {
    throw new Error('Set an ADMIN_PASSWORD between 16 and 200 characters before bootstrapping.');
  }
  if (!name || name.length > 100) {
    throw new Error('Set an ADMIN_NAME of 1 to 100 characters before bootstrapping.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await store.insert('admins', {
    name,
    email,
    passwordHash,
    role: 'superadmin',
    isActive: true,
  });
  return { created: true };
}
