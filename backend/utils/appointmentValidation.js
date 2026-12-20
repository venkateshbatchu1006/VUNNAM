export function isValidAppointmentDate(value, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return false;
  const current = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const daysAhead = (parsed.getTime() - current.getTime()) / 86400000;
  return daysAhead >= 0 && daysAhead <= 90;
}

export const isValidPhone = (value) => /^[0-9+() -]{10,18}$/.test(value);
export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
export const isValidAge = (value) => Number.isInteger(value) && value >= 0 && value <= 120;
export const isValidGender = (value) => ['Female', 'Male', 'Other', 'Prefer not to say'].includes(value);