// Public, non-private starter content: departments and doctor profiles shown on the website.
// Only inserts what is missing, so it is safe to run more than once.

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

export async function seedDefaultContent(store) {
  for (const [name, description] of departmentData) {
    const existingDepartment = await store.findOne('departments', (item) => item.name === name);
    if (!existingDepartment) await store.insert('departments', { name, description, isActive: true });
    const departmentDoctors = featuredDoctors[name];
    if (departmentDoctors) {
      for (const featuredDoctor of departmentDoctors) {
        const existingDoctor = await store.findOne('doctors', (item) => item.name === featuredDoctor.name);
        if (!existingDoctor) await store.insert('doctors', { ...featuredDoctor, department: name, timings: 'To be confirmed', isPlaceholder: false, isActive: true });
      }
      const placeholder = await store.findOne('doctors', (item) => item.name === `Doctor profile pending · ${name}`);
      if (placeholder) await store.delete('doctors', placeholder._id);
      continue;
    }
    const placeholderName = `Doctor profile pending · ${name}`;
    const placeholder = await store.findOne('doctors', (item) => item.name === placeholderName);
    if (!placeholder) await store.insert('doctors', { name: placeholderName, qualification: 'To be confirmed by hospital management', department: name, timings: 'To be confirmed', isPlaceholder: true, isActive: true });
  }
}
