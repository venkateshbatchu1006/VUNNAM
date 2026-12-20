export const schemas = {
  messages: {
    sheetName: 'Enquiries',
    fields: ['_id', 'name', 'contact', 'message', 'isRead', 'createdAt', 'updatedAt'],
    booleans: ['isRead'],
    unique: [],
  },
  appointments: {
    sheetName: 'Appointments',
    fields: ['_id', 'reference', 'patientId', 'tokenNumber', 'patientName', 'age', 'gender', 'phone', 'email', 'department', 'doctor', 'date', 'time', 'message', 'status', 'createdAt', 'updatedAt'],
    booleans: [],
    numbers: ['age'],
    optionalFields: ['patientId', 'tokenNumber', 'age', 'gender'],
    unique: ['reference', 'patientId', 'tokenNumber'],
  },
  departments: {
    sheetName: 'Departments',
    fields: ['_id', 'name', 'description', 'isActive', 'createdAt', 'updatedAt'],
    booleans: ['isActive'],
    unique: ['name'],
  },
  doctors: {
    sheetName: 'Doctors',
    fields: ['_id', 'name', 'qualification', 'department', 'timings', 'photoUrl', 'isPlaceholder', 'isActive', 'createdAt', 'updatedAt'],
    booleans: ['isPlaceholder', 'isActive'],
    unique: [],
  },
  admins: {
    sheetName: 'Admin Accounts',
    fields: ['_id', 'name', 'email', 'passwordHash', 'role', 'isActive', 'createdAt', 'updatedAt'],
    booleans: ['isActive'],
    unique: ['email'],
  },
};
