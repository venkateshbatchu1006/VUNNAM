import { useEffect, useState } from 'react';
import { Activity, CalendarDays, Check, ClipboardList, LogOut, Mail, Search, Stethoscope, Trash2, X } from 'lucide-react';
import { request } from '../api.js';
import Seo from '../components/Seo.jsx';
import '../admin.css';

const emptyDoctor = { name: '', department: '', qualification: '', timings: '', photoUrl: '' };
const emptyDepartment = { name: '', description: '' };
const tabs = [
  ['appointments', 'Appointments', CalendarDays],
  ['doctors', 'Doctors', Stethoscope],
  ['departments', 'Departments', ClipboardList],
  ['messages', 'Messages', Mail],
];

export default function Admin() {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [tab, setTab] = useState('appointments');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [doctorForm, setDoctorForm] = useState(emptyDoctor);
  const [photoFile, setPhotoFile] = useState(null);
  const [editingDoctor, setEditingDoctor] = useState('');
  const [departmentForm, setDepartmentForm] = useState(emptyDepartment);
  const [editingDepartment, setEditingDepartment] = useState('');

  async function load() {
    try { const profile = await request('/api/auth/profile'); setAdmin(profile.admin); }
    catch (err) {
      setAdmin(null);
      if (err.status !== 401) setError(err.message);
    }
    finally { setLoading(false); }
  }

  async function loadData() {
    try {
      const [appointmentData, doctorData, departmentData, messageData] = await Promise.all([
        request('/api/appointments'), request('/api/doctors/admin/all'),
        request('/api/departments/admin/all'), request('/api/contact'),
      ]);
      setAppointments(appointmentData.appointments || []);
      setDoctors(doctorData.doctors || []);
      setDepartments(departmentData.departments || []);
      setMessages(messageData.messages || []);
      setError('');
    } catch (err) { setError(err.message); }
  }

  useEffect(() => { load(); }, []);
  useEffect(() => { if (admin) loadData(); }, [admin]);
  useEffect(() => {
    if (!admin) return undefined;
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (!active || refreshing || document.visibilityState !== 'visible') return;
      refreshing = true;
      try {
        const appointmentData = await request('/api/appointments');
        if (active) setAppointments(appointmentData.appointments || []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        refreshing = false;
      }
    };
    const interval = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [admin]);

  if (loading) return <><Seo title="Staff sign in | VUNNAM HOSPITAL – PIDUGURALLA" description="Vunnam Hospital staff sign-in." noIndex /><main className="admin-page"><p className="loading-state">Loading admin portal…</p></main></>;
  if (!admin) return <><Seo title="Staff sign in | VUNNAM HOSPITAL – PIDUGURALLA" description="Vunnam Hospital staff sign-in." noIndex /><main className="admin-page"><section className="login-panel"><p className="eyebrow">STAFF ACCESS</p><h1>Admin sign in</h1><p>Use credentials configured by your system administrator.</p><form onSubmit={async (event) => { event.preventDefault(); setError(''); try { const response = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); setAdmin(response.admin); } catch (err) { setError(err.message); } }}><label>Email<input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button">Sign in</button></form></section></main></>;

  const visibleAppointments = appointments.filter((item) => {
    const matchesText = `${item.patientName} ${item.reference} ${item.patientId || ''} ${item.tokenNumber || ''} ${item.department} ${item.phone}`.toLowerCase().includes(search.toLowerCase());
    return matchesText
      && (!dateFilter || item.date === dateFilter)
      && (!departmentFilter || item.department === departmentFilter)
      && (!statusFilter || item.status === statusFilter);
  });
  const updateStatus = async (id, status) => {
    try { await request(`/api/appointments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); await loadData(); }
    catch (err) { setError(err.message); }
  };
  const deleteAppointment = async (id) => {
    if (!window.confirm('Delete this appointment request permanently?')) return;
    try { await request(`/api/appointments/${id}`, { method: 'DELETE' }); await loadData(); }
    catch (err) { setError(err.message); }
  };
  const saveDoctor = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    try {
      const payload = { ...doctorForm };
      if (photoFile) {
        const upload = new FormData();
        upload.append('photo', photoFile);
        const uploaded = await request('/api/doctors/upload', { method: 'POST', body: upload });
        payload.photoUrl = uploaded.photoUrl;
      }
      await request(editingDoctor ? `/api/doctors/${editingDoctor}` : '/api/doctors', { method: editingDoctor ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      setDoctorForm(emptyDoctor); setPhotoFile(null); setEditingDoctor(''); formElement.reset(); await loadData();
    } catch (err) { setError(err.message); }
  };
  const saveDepartment = async (event) => {
    event.preventDefault();
    try {
      await request(editingDepartment ? `/api/departments/${editingDepartment}` : '/api/departments', { method: editingDepartment ? 'PUT' : 'POST', body: JSON.stringify(departmentForm) });
      setDepartmentForm(emptyDepartment); setEditingDepartment(''); await loadData();
    } catch (err) { setError(err.message); }
  };
  const currentTitle = tabs.find(([key]) => key === tab)?.[1] || 'Administration';

  return <><Seo title="Staff administration | VUNNAM HOSPITAL – PIDUGURALLA" description="Private Vunnam Hospital staff administration." noIndex /><main className="admin-page"><div className="admin-shell">
    <aside className="admin-sidebar"><div><span className="eyebrow">VUNNAM HOSPITAL</span><h2>Care desk</h2></div>
      {tabs.map(([key, label, Icon]) => <button key={key} className={tab === key ? 'admin-tab active' : 'admin-tab'} onClick={() => setTab(key)}><Icon /> {label}</button>)}
      <div className="admin-user"><span>{admin.email}</span><button aria-label="Sign out" onClick={async () => { try { await request('/api/auth/logout', { method: 'POST' }); setAdmin(null); setError(''); } catch (err) { setError(err.message); } }}><LogOut size={17} /></button></div>
    </aside>
    <section className="admin-content">
      <div className="admin-heading"><div><p className="eyebrow">ADMINISTRATION</p><h1>{tab === 'appointments' ? 'Appointment requests' : currentTitle}</h1></div><span className="status-note"><Activity size={15} /> Staff confirmation required</span></div>
      {error && <p className="form-error" role="alert">{error}</p>}

      {tab === 'appointments' && <>
        <div className="admin-stats"><div><small>TOTAL REQUESTS</small><strong>{appointments.length}</strong></div><div><small>PENDING</small><strong>{appointments.filter((item) => item.status === 'pending').length}</strong></div><div><small>CONFIRMED</small><strong>{appointments.filter((item) => item.status === 'confirmed').length}</strong></div><div><small>CANCELLED</small><strong>{appointments.filter((item) => item.status === 'cancelled').length}</strong></div></div>
        <div className="table-tools"><label><Search size={16} /><input aria-label="Search appointments" placeholder="Search patient, OP token, Patient ID, phone" value={search} onChange={(event) => setSearch(event.target.value)} /></label><input aria-label="Filter by date" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} /><select aria-label="Filter by department" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="">All departments</option>{departments.filter((item) => item.isActive).map((item) => <option key={item._id}>{item.name}</option>)}</select><select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option>{['pending', 'confirmed', 'cancelled'].map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select><button className="icon-button" aria-label="Refresh appointments" onClick={loadData}><Activity size={17} /></button></div>
        <div className="table-scroll"><table className="appointment-table"><thead><tr><th>Patient details</th><th>OP token / Patient ID</th><th>Department</th><th>Preferred date &amp; time</th><th>Status</th><th>Actions</th></tr></thead><tbody>{visibleAppointments.map((item) => <tr key={item._id}><td><b>{item.patientName}</b><small>{[item.age !== '' && item.age !== null && item.age !== undefined ? `${item.age} years` : '', item.gender, item.phone].filter(Boolean).join(' · ')}</small><details className="appointment-detail"><summary>Request details</summary><span>{item.reference}{item.doctor ? ` · ${item.doctor}` : ''}{item.email ? ` · ${item.email}` : ''}</span>{item.message && <span>{item.message}</span>}</details></td><td><b>{item.tokenNumber || '—'}</b><small>Patient ID: {item.patientId || '—'}</small></td><td>{item.department}</td><td>{new Date(`${item.date}T00:00:00`).toLocaleDateString()}<small>{item.time}</small></td><td><span className={`status-pill status-${item.status}`}>{item.status}</span></td><td className="row-actions"><button aria-label="Confirm appointment" title="Confirm" disabled={item.status === 'confirmed'} onClick={() => updateStatus(item._id, 'confirmed')}><Check size={17} /></button><button aria-label="Cancel appointment" title="Cancel" disabled={item.status === 'cancelled'} onClick={() => updateStatus(item._id, 'cancelled')}><X size={17} /></button><button aria-label="Delete appointment" title="Delete" onClick={() => deleteAppointment(item._id)}><Trash2 size={16} /></button></td></tr>)}</tbody></table>{visibleAppointments.length === 0 && <p className="empty-state">No appointment requests found.</p>}</div>
      </>}

      {tab === 'doctors' && <>
        <div className="doctor-admin-form"><h2>{editingDoctor ? 'Edit doctor profile' : 'Add a doctor profile'}</h2><p>Only enter management-verified details. Profiles are public while active.</p><form onSubmit={saveDoctor}><input aria-label="Doctor name" placeholder="Name" required maxLength="100" value={doctorForm.name} onChange={(event) => setDoctorForm({ ...doctorForm, name: event.target.value })} /><input aria-label="Department" placeholder="Department" required maxLength="80" value={doctorForm.department} onChange={(event) => setDoctorForm({ ...doctorForm, department: event.target.value })} /><input aria-label="Qualification" placeholder="Qualification" required maxLength="150" value={doctorForm.qualification} onChange={(event) => setDoctorForm({ ...doctorForm, qualification: event.target.value })} /><input aria-label="Consultation timings" placeholder="Consultation timings" required maxLength="150" value={doctorForm.timings} onChange={(event) => setDoctorForm({ ...doctorForm, timings: event.target.value })} /><input aria-label="Doctor photo URL" type="url" placeholder="Approved photo URL (optional)" value={doctorForm.photoUrl} onChange={(event) => setDoctorForm({ ...doctorForm, photoUrl: event.target.value })} /><button className="button">{editingDoctor ? 'Save changes' : 'Add profile'}</button>{editingDoctor && <button type="button" className="button button-outline" onClick={() => { setEditingDoctor(''); setDoctorForm(emptyDoctor); }}>Cancel edit</button>}</form></div>
        <label className="photo-upload-field">Upload or replace profile photo<input aria-label="Upload doctor photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPhotoFile(event.target.files?.[0] || null)} /><small>JPG, PNG, or WebP · up to 2 MB</small></label>
        <div className="doctor-admin-list">{doctors.map((doctor) => <div key={doctor._id}><span><b>{doctor.name}{doctor.isPlaceholder ? ' · Placeholder' : ''}</b><small>{doctor.department} · {doctor.qualification}{doctor.isActive ? '' : ' · Inactive'}</small></span><span className="admin-item-actions"><button className="delete-button" onClick={() => { setEditingDoctor(doctor._id); setPhotoFile(null); setDoctorForm({ name: doctor.name, department: doctor.department, qualification: doctor.qualification, timings: doctor.timings, photoUrl: doctor.photoUrl || '' }); }}>Edit</button><button className="delete-button" onClick={async () => { try { await request(`/api/doctors/${doctor._id}`, { method: 'PUT', body: JSON.stringify({ isActive: !doctor.isActive }) }); await loadData(); } catch (err) { setError(err.message); } }}>{doctor.isActive ? 'Deactivate' : 'Activate'}</button></span></div>)}</div>
      </>}

      {tab === 'departments' && <>
        <div className="doctor-admin-form"><h2>{editingDepartment ? 'Edit department' : 'Add a department'}</h2><form onSubmit={saveDepartment}><input aria-label="Department name" placeholder="Department name" required maxLength="80" value={departmentForm.name} onChange={(event) => setDepartmentForm({ ...departmentForm, name: event.target.value })} /><input aria-label="Department description" placeholder="Description" maxLength="500" value={departmentForm.description} onChange={(event) => setDepartmentForm({ ...departmentForm, description: event.target.value })} /><button className="button">{editingDepartment ? 'Save changes' : 'Add department'}</button>{editingDepartment && <button type="button" className="button button-outline" onClick={() => { setEditingDepartment(''); setDepartmentForm(emptyDepartment); }}>Cancel edit</button>}</form></div>
        <div className="doctor-admin-list">{departments.map((department) => <div key={department._id}><span><b>{department.name}</b><small>{department.description || 'No description'}{department.isActive ? '' : ' · Inactive'}</small></span><span className="admin-item-actions"><button className="delete-button" onClick={() => { setEditingDepartment(department._id); setDepartmentForm({ name: department.name, description: department.description || '' }); }}>Edit</button><button className="delete-button" onClick={async () => { try { await request(`/api/departments/${department._id}`, { method: 'PUT', body: JSON.stringify({ isActive: !department.isActive }) }); await loadData(); } catch (err) { setError(err.message); } }}>{department.isActive ? 'Deactivate' : 'Activate'}</button></span></div>)}</div>
      </>}

      {tab === 'messages' && <div className="message-list">{messages.map((message) => <article key={message._id}><div><b>{message.name}</b><small>{message.contact} · {new Date(message.createdAt).toLocaleString()}</small></div><p>{message.message}</p></article>)}{messages.length === 0 && <p className="empty-state">No enquiries received.</p>}</div>}
    </section>
  </div></main></>;
}