import { Activity, Baby, Bone, Ear, HeartPulse, Scissors, ShieldPlus, Stethoscope } from 'lucide-react';

export const departments = [
  { name: 'Orthopedics', Icon: Bone, text: 'Assessment and care for bones, joints and movement.' },
  { name: 'Pediatrics', Icon: Baby, text: 'A welcoming care experience for children and families.' },
  { name: 'Gynaecology', Icon: HeartPulse, text: 'Support for women’s health at every stage of life.' },
  { name: 'Urology', Icon: Activity, text: 'Consultation for urinary and related health concerns.' },
  { name: 'ENT', Icon: Ear, text: 'Care for ear, nose and throat concerns.' },
  { name: 'General Medicine', Icon: Stethoscope, text: 'First-line evaluation for everyday health needs.' },
  { name: 'General Surgery', Icon: Scissors, text: 'Surgical consultations and care planning.' },
  { name: 'Critical Care', Icon: ShieldPlus, text: 'Department information to be confirmed by management.' },
];

const doctorDepartments = ['Orthopedics', 'Gynaecology', 'Orthopedics', 'Pediatrics'];

export const demoDoctors = doctorDepartments.map((department, index) => ({
  _id: `placeholder-${index}`,
  name: index === 0
    ? 'Dr. Vunnam Mallikarjun Rao'
    : index === 1
      ? 'Dr. Vunnam Deepika'
      : index === 2
        ? 'Dr. Lokesh Babu'
        : index === 3
          ? 'Dr. J. Pavan Kumar'
      : `Doctor profile ${String(index + 1).padStart(2, '0')}`,
  department,
  qualification: index === 0
    ? 'M.S. Orthopedics'
    : index === 1
      ? 'M.D. Obstetrics & Gynaecology'
      : index === 2
        ? 'M.S. Orthopedics'
        : index === 3
          ? 'M.D. Paediatrics'
      : 'Details to be confirmed',
  timings: 'Schedule to be confirmed',
  photoUrl: index === 0
    ? '/doctor-mallikarjun-rao.png'
    : index === 1
      ? '/doctor-deepika.png'
      : index === 2
        ? '/doctor-lokesh-babu.png'
        : index === 3
          ? '/doctor-pavan-kumar.png'
        : '',
  isPlaceholder: index > 3,
}));

export const contact = {
  phone: import.meta.env.VITE_HOSPITAL_PHONE || '',
  email: import.meta.env.VITE_HOSPITAL_EMAIL || '',
  whatsapp: import.meta.env.VITE_WHATSAPP_NUMBER || '',
  map: import.meta.env.VITE_MAP_URL || '',
};