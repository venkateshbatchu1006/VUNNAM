import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { dataStore } from '../storage/excelStore.js';

const departmentData = [
  ['Orthopedics', 'Assessment and care for bones, joints and movement.'],
  ['Pediatrics', 'A welcoming care experience for children and families.'],
  ['Gynaecology', 'Support for women’s health at every stage of life.'],
  ['Urology', 'Consultation for urinary and related health concerns.'],
  ['ENT', 'Care for ear, nose and throat concerns.'],
  ['General Medicine', 'First-line evaluation for everyday health needs.'],
  ['General Surgery', 'Surgical consultations and care planning.'],
  ['Critical Care', 'Department information to be confirmed by management.'],
];

const featuredDoctors = {
  Orthopedics: [
    { name: 'Dr. Vunnam Mallikarjun Rao', qualification: 'M.S. Orthopedics', photoUrl: '/doctor-mallikarjun-rao.png' },
    { name: 'Dr. Lokesh Babu', qualification: 'M.S. Orthopedics', photoUrl: '/doctor-lokesh-babu.png' },
  ],
  Gynaecology: [
    { name: 'Dr. Vunnam Deepika', qualification: 'M.D. Obstetrics & Gynaecology', photoUrl: '/doctor-deepika.png' },
  ],
  Pediatrics: [
    { name: 'Dr. J. Pavan Kumar', qualification: 'M.D. Paediatrics', photoUrl: '/doctor-pavan-kumar.png' },
  ],
};

try {
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in backend/.env');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('Set a JWT_SECRET of at least 32 characters in backend/.env');
  await dataStore.initialize();
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  const existingAdmin = await dataStore.findOne('admins', (item) => item.email === email);
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    await dataStore.insert('admins', { name: process.env.ADMIN_NAME || 'Hospital Administrator', email, passwordHash, role: 'superadmin', isActive: true });
  }
  for (const [name, description] of departmentData) {
    const existingDepartment = await dataStore.findOne('departments', (item) => item.name === name);
    if (!existingDepartment) await dataStore.insert('departments', { name, description, isActive: true });
    const departmentDoctors = featuredDoctors[name];
    if (departmentDoctors) {
      for (const featuredDoctor of departmentDoctors) {
        const existingDoctor = await dataStore.findOne('doctors', (item) => item.name === featuredDoctor.name);
        if (!existingDoctor) await dataStore.insert('doctors', { ...featuredDoctor, department: name, timings: 'To be confirmed', isPlaceholder: false, isActive: true });
      }
      const placeholder = await dataStore.findOne('doctors', (item) => item.name === `Doctor profile pending · ${name}`);
      if (placeholder) await dataStore.delete('doctors', placeholder._id);
      continue;
    }
    const placeholderName = `Doctor profile pending · ${name}`;
    const placeholder = await dataStore.findOne('doctors', (item) => item.name === placeholderName);
    if (!placeholder) await dataStore.insert('doctors', { name: placeholderName, qualification: 'To be confirmed by hospital management', department: name, timings: 'To be confirmed', isPlaceholder: true, isActive: true });
  }
  console.log('Seed complete: admin, departments and doctor profiles are ready.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}