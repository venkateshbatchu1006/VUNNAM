import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { requireAdmin } from '../middleware/auth.js';
import { isValidAge, isValidAppointmentDate, isValidEmail, isValidGender, isValidPhone } from '../utils/appointmentValidation.js';
import { dataStore } from '../storage/excelStore.js';

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    const input = Object.fromEntries(['name', 'phone', 'email', 'department', 'doctor', 'date', 'time', 'message', 'gender'].map((key) => [key, typeof req.body[key] === 'string' ? req.body[key].trim() : '']));
    const age = typeof req.body.age === 'number'
      ? req.body.age
      : typeof req.body.age === 'string' && /^\d+$/.test(req.body.age)
        ? Number(req.body.age)
        : NaN;
    if (input.name.length < 2 || input.name.length > 80) return res.status(400).json({ message: 'Enter a patient name between 2 and 80 characters.' });
    if (!isValidAge(age)) return res.status(400).json({ message: 'Enter a valid age between 0 and 120.' });
    if (!isValidGender(input.gender)) return res.status(400).json({ message: 'Choose a valid gender.' });
    if (!isValidPhone(input.phone)) return res.status(400).json({ message: 'Enter a valid mobile number.' });
    if (input.email && !isValidEmail(input.email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (!isValidAppointmentDate(input.date)) return res.status(400).json({ message: 'Choose a valid date within the next 90 days.' });
    if (!['Morning', 'Afternoon', 'Evening'].includes(input.time)) return res.status(400).json({ message: 'Choose a preferred time.' });
    if (input.message.length > 500) return res.status(400).json({ message: 'Message must be 500 characters or fewer.' });
    const department = await dataStore.findOne('departments', (item) => item.name === input.department && item.isActive);
    if (!department) return res.status(400).json({ message: 'Choose an available department.' });
    const reference = `VH-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const year = new Date().getFullYear();
    const patientId = `PT-${year}-${randomBytes(5).toString('hex').toUpperCase()}`;
    const tokenNumber = `OP-${year}-${randomBytes(4).readUInt32BE(0).toString().padStart(10, '0')}`;
    const appointment = await dataStore.insert('appointments', { reference, patientId, tokenNumber, patientName: input.name, age, gender: input.gender, phone: input.phone, email: input.email, department: department.name, doctor: input.doctor.slice(0, 100), date: input.date, time: input.time, message: input.message, status: 'pending' });
    res.status(201).json({
      message: 'Request received. It is pending staff confirmation.',
      appointment: {
        reference: appointment.reference,
        patientId: appointment.patientId,
        tokenNumber: appointment.tokenNumber,
        patientName: appointment.patientName,
        age: appointment.age,
        gender: appointment.gender,
        department: appointment.department,
        doctor: appointment.doctor,
        date: appointment.date,
        time: appointment.time,
        roomNumber: 'Assigned upon confirmation',
        status: appointment.status,
      },
    });
  } catch (error) { next(error); }
});

router.use(requireAdmin);
router.get('/', async (req, res, next) => {
  try {
    const status = ['pending', 'confirmed', 'cancelled'].includes(req.query.status) ? req.query.status : '';
    const department = req.query.department ? String(req.query.department).slice(0, 80) : '';
    const date = req.query.date && isValidAppointmentDate(String(req.query.date)) ? req.query.date : '';
    const appointments = await dataStore.findAll('appointments', {
      filter: (item) => (!status || item.status === status) && (!department || item.department === department) && (!date || item.date === date),
      sort: (a, b) => b.createdAt.localeCompare(a.createdAt),
      limit: 500,
    });
    res.json({ appointments });
  } catch (error) { next(error); }
});
router.get('/:id', async (req, res, next) => {
  try { const appointment = await dataStore.findOne('appointments', (item) => item._id === req.params.id); if (!appointment) return res.status(404).json({ message: 'Appointment not found.' }); res.json({ appointment }); }
  catch (error) { next(error); }
});
router.patch('/:id/status', async (req, res, next) => {
  try {
    if (!['confirmed', 'cancelled', 'pending'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid appointment status.' });
    const appointment = await dataStore.update('appointments', req.params.id, { status: req.body.status });
    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });
    res.json({ appointment });
  } catch (error) { next(error); }
});
router.delete('/:id', async (req, res, next) => {
  try { const appointment = await dataStore.delete('appointments', req.params.id); if (!appointment) return res.status(404).json({ message: 'Appointment not found.' }); res.json({ message: 'Appointment deleted.' }); }
  catch (error) { next(error); }
});

export default router;