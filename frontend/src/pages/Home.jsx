import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, BadgeCheck, CalendarDays, Clock3, Download, HeartHandshake, MapPin, Phone, Printer, Share2, ShieldCheck, Star, Stethoscope, UserRound, X } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { request } from '../api.js';
import Seo from '../components/Seo.jsx';
import { contact, demoDoctors, departments as fallbackDepartments } from '../data.js';
import '../patient-stories.css';
import '../op-slip.css';

const heroImage = "url('/hospital-building.jpg'), url('https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=2000&q=85')";
const patientStories = [
  {
    name: 'Ch.Venkatesh',
    role: 'Parent',
    quote: 'The services were awesome. Housekeeping staffs were awesome, specially services from Heena was awesome and felt homely',
  },
  {
    name: 'M.Sanjay',
    role: 'Parent',
    quote: 'I would like to express my heartfelt thanks to the entire hospital team for the excellent care provided during my son’s treatment. The doctors were very professional, knowledgeable, and explained his condition and treatment clearly. Their guidance and support gave us great confidence during a difficult time. The nursing staff were extremely caring, attentive, and always available whenever we needed assistance. The maintenance and housekeeping staff also did a wonderful job. Overall, we are very satisfied with the services provided. Thank you to everyone for your dedication and compassionate care.',
  },
  {
    name: 'Bommu Gopi',
    role: 'Parent',
    quote: 'We r really happy.. suggested hospital to everyone. thank you so much for your love and care.. thank you',
  },
];
const galleryImages = [
  ['Hospital services', '/hospital-services-poster.png', false],
  ['Hospital intensive care ', '/hospital-intensive-care.png', false],
  ['Care team in a hospital ward', '/hospital-care-team.png', false],
];

function AppointmentDialog({ open, onClose, departments, doctors }) {
  const [form, setForm] = useState({ name: '', age: '', gender: '', phone: '', email: '', department: '', doctor: '', date: '', time: '', message: '' });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const today = new Date().toISOString().slice(0, 10);
  const availableDoctors = doctors.filter((doctor) => !form.department || doctor.department === form.department);
  useEffect(() => { if (!open) { setResult(null); setError(null); } }, [open]);
  if (!open) return null;
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(null);
    try { setResult(await request('/api/appointments', { method: 'POST', body: JSON.stringify(form) })); }
    catch (err) { setError({ message: err.message, isNetworkError: err.isNetworkError }); }
    finally { setBusy(false); }
  }
  return <div className={`modal-backdrop${result ? ' modal-backdrop-print' : ''}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={`booking-modal${result ? ' booking-modal-slip' : ''}`} role="dialog" aria-modal="true" aria-labelledby="booking-title">
      {!result && <button className="icon-button modal-close" aria-label="Close appointment form" onClick={onClose}><X /></button>}
      {result ? <DigitalOPSlip appointment={result.appointment} onClose={onClose} /> : <>
        <p className="eyebrow">We’re here to help</p><h2 id="booking-title">Request an appointment</h2><p className="modal-intro">Sending this form does not confirm a booking. Our team will contact you to confirm availability.</p>
        <form className="booking-form" onSubmit={submit}>
          <label>Patient name<input required minLength="2" maxLength="80" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Age<input required type="number" min="0" max="120" step="1" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} /></label>
          <label>Gender<select required value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="">Choose gender</option>{['Female', 'Male', 'Other', 'Prefer not to say'].map((gender) => <option key={gender}>{gender}</option>)}</select></label>
          <label>Mobile number<input required inputMode="tel" pattern="\+?[0-9]{10,15}" title="Enter 10–15 digits, with an optional leading + country code." autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^\d+]/g, '').replace(/(?!^)[+]/g, '') })} /></label>
          <label>Email <span>(optional)</span><input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Department<select required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value, doctor: '' })}><option value="">Choose a department</option>{departments.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
          <label>Doctor <span>(optional)</span><select value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })}><option value="">No preference</option>{availableDoctors.map((item) => <option key={item._id} value={item.name}>{item.name}{item.isPlaceholder ? ' (profile pending)' : ''}</option>)}</select></label>
          <label>Preferred date<input type="date" required min={today} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          <label>Preferred time<select required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })}><option value="">Select a time</option>{['Morning', 'Afternoon', 'Evening'].map((time) => <option key={time}>{time}</option>)}</select></label>
          <label className="field-wide">Short message <span>(optional)</span><textarea rows="3" maxLength="500" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></label>
          {error && <div className="form-error field-wide" role="alert"><span>{error.message}</span>{error.isNetworkError && contact.phone && <a href={`tel:${contact.phone}`}>Call the hospital: {contact.phone}</a>}</div>}
          <button className="button field-wide" disabled={busy}>{busy ? 'Sending request…' : 'Send appointment request'} <ArrowRight size={17} /></button>
        </form>
      </>}
    </section>
  </div>;
}

function DigitalOPSlip({ appointment, onClose }) {
  const slipRef = useRef(null);
  const [downloadError, setDownloadError] = useState('');
  const [downloadStatus, setDownloadStatus] = useState('');
  const appointmentDate = new Date(`${appointment.date}T00:00:00`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const qrValue = JSON.stringify({ tokenNumber: appointment.tokenNumber, patientName: appointment.patientName });
  const shareText = [
    `OP Token: ${appointment.tokenNumber}`,
    `Patient: ${appointment.patientName} (${appointment.age} / ${appointment.gender})`,
    `Patient ID: ${appointment.patientId}`,
    `Department: ${appointment.department}`,
    `Doctor: ${appointment.doctor || 'No preference'}`,
    `Appointment: ${appointmentDate}, ${appointment.time}`,
    `Room: ${appointment.roomNumber}`,
    'Status: Pending hospital confirmation',
  ].join('\n');

  async function downloadSlip() {
    setDownloadError('');
    setDownloadStatus('');
    try {
      const qrCanvas = slipRef.current?.querySelector('.op-slip-qr canvas');
      if (!qrCanvas) throw new Error('The token QR code is not available.');
      const canvas = document.createElement('canvas');
      canvas.width = 1400;
      canvas.height = 1060;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas rendering is unavailable.');
      context.scale(2, 2);
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, 700, 530);
      context.strokeStyle = '#dce7e5';
      context.lineWidth = 1;
      context.strokeRect(12, 12, 676, 506);
      context.fillStyle = '#1555b8';
      context.font = '700 11px Arial, sans-serif';
      context.fillText('VUNNAM HOSPITALS', 36, 40);
      context.fillStyle = '#15336f';
      context.font = '700 24px Arial, sans-serif';
      context.fillText('Digital OP Token Slip', 36, 72);
      context.fillStyle = '#946d24';
      context.font = '700 10px Arial, sans-serif';
      context.fillText('REQUEST PENDING', 550, 42);
      context.fillStyle = '#f2f7ff';
      context.fillRect(30, 95, 640, 78);
      context.fillStyle = '#71809a';
      context.font = '700 9px Arial, sans-serif';
      context.fillText('OP TOKEN NUMBER', 46, 116);
      context.fillStyle = '#15336f';
      context.font = '700 22px Arial, sans-serif';
      context.fillText(appointment.tokenNumber, 46, 144);
      context.fillStyle = '#71809a';
      context.font = '10px Arial, sans-serif';
      context.fillText('Present this token at the hospital after confirmation.', 46, 162);

      const drawField = (label, value, x, y, width = 215) => {
        context.fillStyle = '#71809a';
        context.font = '10px Arial, sans-serif';
        context.fillText(label, x, y);
        context.fillStyle = '#173b40';
        context.font = '700 13px Arial, sans-serif';
        const words = String(value).split(/\s+/);
        let line = '';
        let lineY = y + 20;
        for (const word of words) {
          const nextLine = line ? `${line} ${word}` : word;
          if (context.measureText(nextLine).width > width && line) {
            context.fillText(line, x, lineY);
            line = word;
            lineY += 16;
          } else {
            line = nextLine;
          }
        }
        if (line) context.fillText(line, x, lineY);
      };
      drawField('Patient Name', appointment.patientName, 40, 210);
      drawField('Age / Gender', `${appointment.age} years / ${appointment.gender}`, 275, 210);
      drawField('Patient ID', appointment.patientId, 40, 278);
      drawField('Department', appointment.department, 275, 278);
      drawField('Doctor', appointment.doctor || 'No preference', 40, 346);
      drawField('Appointment Date & Time', `${appointmentDate} · ${appointment.time}`, 275, 346);
      drawField('Room Number', appointment.roomNumber, 40, 414);
      context.drawImage(qrCanvas, 530, 224, 120, 120);
      context.fillStyle = '#71809a';
      context.font = '9px Arial, sans-serif';
      context.textAlign = 'center';
      context.fillText('Scan to verify token', 590, 358);
      context.textAlign = 'left';
      context.strokeStyle = '#e8edf4';
      context.beginPath();
      context.moveTo(36, 475);
      context.lineTo(664, 475);
      context.stroke();
      context.fillStyle = '#71809a';
      context.font = '10px Arial, sans-serif';
      context.fillText('Appointment request only; hospital staff will contact you to confirm availability.', 36, 496);
      const image = await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('The slip image could not be created.')), 'image/png');
      });
      const imageUrl = URL.createObjectURL(image);
      const link = document.createElement('a');
      link.download = `${appointment.tokenNumber}.png`;
      link.href = imageUrl;
      link.click();
      setTimeout(() => URL.revokeObjectURL(imageUrl), 1000);
      setDownloadStatus('OP slip image downloaded.');
    } catch {
      setDownloadError('The slip image could not be downloaded. Please use Print OP Slip instead.');
    }
  }

  return <div className="op-slip-content">
    <article className="op-token-slip" ref={slipRef}>
      <header className="op-slip-header">
        <div><p className="eyebrow">Vunnam Hospitals</p><h2 id="booking-title">Digital OP Token Slip</h2></div>
        <span className="op-slip-status">Request pending</span>
      </header>
      <div className="op-slip-token">
        <span>OP TOKEN NUMBER</span>
        <strong>{appointment.tokenNumber}</strong>
        <small>Present this token at the hospital after confirmation.</small>
      </div>
      <div className="op-slip-main">
        <div className="op-slip-details">
          <div className="op-slip-patient-id"><span>Patient ID</span><strong>{appointment.patientId}</strong></div>
          <dl>
            <div><dt>Patient Name</dt><dd>{appointment.patientName}</dd></div>
            <div><dt>Age / Gender</dt><dd>{appointment.age} years / {appointment.gender}</dd></div>
            <div><dt>Department</dt><dd>{appointment.department}</dd></div>
            <div><dt>Doctor</dt><dd>{appointment.doctor || 'No preference'}</dd></div>
            <div><dt>Appointment Date &amp; Time</dt><dd>{appointmentDate} · {appointment.time}</dd></div>
            <div><dt>Room Number</dt><dd>{appointment.roomNumber}</dd></div>
          </dl>
        </div>
        <div className="op-slip-qr"><QRCodeCanvas value={qrValue} size={140} level="M" includeMargin /><span>Scan to verify token</span></div>
      </div>
      <footer className="op-slip-footer">This is an appointment request, not a confirmed booking. Hospital staff will contact you to confirm availability.</footer>
    </article>
    <div className="op-slip-actions">
      <button className="button" type="button" onClick={() => window.print()}><Printer size={16} /> Print OP Slip</button>
      <button className="button button-outline" type="button" onClick={downloadSlip}><Download size={16} /> Download as PDF/Image</button>
      <a className="button op-slip-share" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer"><Share2 size={16} /> Share via WhatsApp</a>
    </div>
    {downloadStatus && <p className="op-slip-download-status" role="status">{downloadStatus}</p>}
    {downloadError && <p className="op-slip-error" role="alert">{downloadError}</p>}
    <button className="op-slip-done" type="button" onClick={onClose}>Done</button>
  </div>;
}

export default function Home({ bookingOpen, setBookingOpen }) {
  const [departments, setDepartments] = useState(fallbackDepartments.map(({ name, text }) => ({ name, description: text })));
  const [doctors, setDoctors] = useState(demoDoctors);
  const [filter, setFilter] = useState('All departments');
  const [contactStatus, setContactStatus] = useState('');
  const [directoryError, setDirectoryError] = useState('');
  const [hospitalPhotoAvailable, setHospitalPhotoAvailable] = useState(false);
  useEffect(() => {
    const image = new Image();
    image.onload = () => setHospitalPhotoAvailable(true);
    image.src = '/hospital-building.jpg';
    return () => { image.onload = null; };
  }, []);
  useEffect(() => {
    Promise.all([request('/api/departments'), request('/api/doctors')]).then(([deptData, doctorData]) => {
      if (deptData.departments?.length) setDepartments(deptData.departments);
      if (doctorData.doctors?.length) setDoctors(doctorData.doctors);
    }).catch(() => setDirectoryError('Live department and doctor details could not be loaded. Showing the available directory information.'));
  }, []);
  const filteredDoctors = doctors.filter((doctor) => filter === 'All departments' || doctor.department === filter);
  async function sendContact(event) {
    event.preventDefault(); setContactStatus('Sending…');
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    try { await request('/api/contact', { method: 'POST', body: JSON.stringify(Object.fromEntries(formData)) }); formElement.reset(); setContactStatus('Message sent. The hospital team will be in touch.'); }
    catch (err) { setContactStatus(err.message); }
  }
  return <main>
    <Seo title="VUNNAM HOSPITAL – PIDUGURALLA" description="Vunnam Hospital in Piduguralla, Andhra Pradesh. Explore hospital departments, doctor information, directions, and request an appointment." />
    <section className="hero" style={{ '--hero-image': heroImage }}>
      <div className="hero-shade" />
      <motion.div className="hero-content" initial={false} animate={{ opacity: 1, y: 0 }}>
        <p className="hero-kicker"><span /> CARE, CLOSER TO HOME</p>
        <h1>Your health,<br /><em>our priority.</em></h1>
        <p className="hero-copy">Compassionate care. Thoughtful attention. A healthier tomorrow for every family.</p>
        <div className="hero-actions"><button className="button button-light" onClick={() => setBookingOpen(true)}>Request an appointment <ArrowRight size={18} /></button>{contact.phone && <a className="hero-call" href={`tel:${contact.phone}`}><span><Phone size={17} /></span> Emergency call <b>{contact.phone}</b></a>}</div>
      </motion.div>
      <div className="hero-caption"><MapPin size={15} /> Piduguralla, Andhra Pradesh <span>{hospitalPhotoAvailable ? 'Vunnam Hospitals' : 'Representative image'}</span><span>01 — 04</span></div>
      <a className="hero-scroll" href="#about" aria-label="Scroll to about section"><ArrowDown size={18} /></a>
    </section>

    <section className="quick-strip" aria-label="Hospital information">
      <div><span className="quick-icon"><Phone /></span><span><small>Call our team</small><b>{contact.phone || 'Contact number to be confirmed'}</b></span></div>
      <div><span className="quick-icon"><MapPin /></span><span><small>Find us</small><b>Piduguralla, Andhra Pradesh</b></span></div>
      <div><span className="quick-icon"><CalendarDays /></span><span><small>Appointments</small><b>Request online, pending confirmation</b></span></div>
      {contact.map && <a className="quick-directions" href={contact.map}>Directions <ArrowUpRight size={16} /></a>}
    </section>

    <section className="intro-section section-wrap">
      <div className="intro-label"><span className="section-index">01</span><span>ABOUT VUNNAM</span></div>
      <div className="intro-copy" id="about"><p className="eyebrow">Healthcare with a human touch</p><h2>Care that begins<br />with <em>listening.</em></h2><p>Vunnam Hospitals serves Piduguralla and nearby communities. We are building a place where patients and families can find attentive support and clear guidance through their care journey.</p><p className="draft-note"><ShieldCheck size={15} /> Draft introduction — hospital management review required.</p><a className="text-link" href="#contact">Get in touch <ArrowRight size={16} /></a></div>
      <div className="intro-photo"><img src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=80" alt="Healthcare professionals in a consultation" loading="lazy" /><div className="photo-note"><HeartHandshake /><span>Care shaped around<br />people and families</span></div></div>
    </section>

    <section className="departments-section"><div className="section-wrap"><div className="section-heading" id="departments"><div><p className="eyebrow">A broad range of care</p><h2>Explore our <em>departments.</em></h2></div><span className="section-index">02 / SERVICES</span></div><p className="section-disclaimer">Department availability and services should be confirmed with hospital management.</p><div className="department-grid">{departments.map((department, index) => { const Icon = fallbackDepartments.find((item) => item.name === department.name)?.Icon || Stethoscope; return <motion.article className="department-card" key={department._id || department.name} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }} transition={{ delay: index * .035 }}><span className="department-icon"><Icon size={22} /></span><span className="department-number">0{index + 1}</span><h3>{department.name}</h3><p>{department.description}</p><button aria-label={`Request appointment in ${department.name}`} onClick={() => setBookingOpen(true)}><ArrowUpRight size={18} /></button></motion.article>; })}</div></div></section>

    <section className="doctors-section section-wrap"><div className="section-heading" id="doctors"><div><p className="eyebrow">Meet your care team</p><h2>People behind<br />the <em>care.</em></h2></div><label className="filter-label">Filter by department<select value={filter} onChange={(e) => setFilter(e.target.value)}><option>All departments</option>{departments.map((d) => <option key={d.name}>{d.name}</option>)}</select></label></div><p className="section-disclaimer">Consultation timings should be confirmed with hospital management.</p>{directoryError && <p className="section-disclaimer" role="status">{directoryError}</p>}<div className="doctor-grid">{filteredDoctors.map((doctor) => <article className="doctor-card" key={doctor._id}><div className="doctor-image">{doctor.photoUrl && !doctor.isPlaceholder ? <img src={doctor.photoUrl} alt={doctor.name} loading="lazy" /> : <div className="doctor-silhouette"><Stethoscope size={46} strokeWidth={1.3} /></div>}{doctor.isPlaceholder && <span className="placeholder-tag">Profile placeholder</span>}</div><div className="doctor-info"><span className="doctor-specialty">{doctor.department}</span><h3>{doctor.name}</h3><p>{doctor.qualification || 'Qualification to be confirmed'}</p><div className="doctor-timing"><Clock3 size={15} /> {doctor.timings || 'Schedule to be confirmed'}</div><button className="text-link" onClick={() => setBookingOpen(true)}>Request appointment <ArrowRight size={15} /></button></div></article>)}</div></section>

    <section className="care-band"><div className="care-band-image" style={{ backgroundImage: "linear-gradient(90deg, #062f39a1, #062f3966), url('/care-journey.png')" }} /><div className="care-band-copy"><p className="eyebrow" id="facilities">Thoughtful care, every step</p><h2>Here for the<br /><em>whole journey.</em></h2><p>From a first conversation to ongoing care, we believe every patient deserves to feel heard, respected, and supported.</p><p className="draft-note"><ShieldCheck size={15} /> Care statement for management review. Specific facilities are not listed until verified.</p></div><div className="care-band-stats"><div><BadgeCheck /><span>Patient-first<br />approach</span></div><div><HeartHandshake /><span>Care for<br />every family</span></div></div></section>

    <section className="gallery-section section-wrap"><div className="section-heading"><div><p className="eyebrow">A look around</p><h2>Our place, <em>our people.</em></h2></div></div><div className="gallery-grid">{galleryImages.map(([label, image, contain], index) => <figure className={`gallery-item gallery-${index + 1}`} key={label}><img src={image} alt={label} loading="lazy" style={contain ? { objectFit: 'contain', backgroundColor: '#fff' } : undefined} /><figcaption>{label}</figcaption></figure>)}</div></section>

    <section className="patient-stories-section"><div className="section-wrap"><div className="patient-stories-heading" id="patient-stories"><p className="eyebrow">Testimonials</p><h2>What Families <em>Say About Us</em></h2></div><div className="patient-stories-grid">{patientStories.map((story) => <article className="patient-story-card" key={story.name}><div className="patient-story-stars" role="img" aria-label="5 out of 5 stars">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={19} fill="currentColor" aria-hidden="true" />)}</div><blockquote className="patient-story-quote">{story.quote}</blockquote><div className="patient-story-author"><span className="patient-story-avatar"><UserRound size={22} aria-hidden="true" /></span><span><b>{story.name}</b><small>{story.role}</small></span></div></article>)}</div></div></section>

    <section className="contact-section section-wrap"><div className="contact-intro" id="contact"><p className="eyebrow">We’re ready to listen</p><h2>Start with a<br /><em>conversation.</em></h2><p>Reach out for general enquiries or request an appointment. Appointment requests are not confirmed until the hospital team contacts you.</p><div className="contact-lines">{contact.phone && <a href={`tel:${contact.phone}`}><Phone /> <span><small>PHONE</small>{contact.phone}</span></a>}{contact.email && <a href={`mailto:${contact.email}`}><ArrowUpRight /> <span><small>EMAIL</small>{contact.email}</span></a>}<div><MapPin /><span><small>LOCATION</small>Piduguralla, Andhra Pradesh</span></div></div>{contact.map && <a className="button button-outline" href={contact.map}>Open directions <ArrowUpRight size={17} /></a>}</div>
      <div className="contact-form-wrap"><form className="contact-form" onSubmit={sendContact}><p className="eyebrow">Send a message</p><label>Your name<input name="name" required minLength="2" maxLength="80" autoComplete="name" /></label><label>Phone or email<input name="contact" required maxLength="120" /></label><label>How can we help?<textarea name="message" required minLength="5" maxLength="1000" rows="4" /></label><button className="button" type="submit">Send enquiry <ArrowRight size={17} /></button>{contactStatus && <p className="form-status" role="status">{contactStatus}</p>}</form></div>
    </section>
    {contact.whatsapp && <a className="whatsapp-float" href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" aria-label="Message Vunnam Hospitals on WhatsApp">WhatsApp <ArrowUpRight size={16} /></a>}
    <AppointmentDialog open={bookingOpen} onClose={() => setBookingOpen(false)} departments={departments} doctors={doctors} />
  </main>;
}