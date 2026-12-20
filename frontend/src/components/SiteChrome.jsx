import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, LockKeyhole, Menu, X } from 'lucide-react';
import { contact } from '../data.js';

const links = [
  ['About', '/#about'],
  ['Departments', '/#departments'],
  ['Doctors', '/#doctors'],
  ['Facilities', '/#facilities'],
  ['Patient Stories', '/#patient-stories'],
  ['Contact', '/#contact'],
];

export function Header({ onBook }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="VUNNAM HOSPITAL – PIDUGURALLA home" onClick={() => setOpen(false)}>
        <span className="brand-mark"><img src="/vunnam-hospitals-logo.svg" alt="Vunnam Hospital logo" /></span>
        <span><b>VUNNAM HOSPITAL</b><small>PIDUGURALLA</small></span>
      </Link>

      <button className="menu-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="main-navigation" onClick={() => setOpen(!open)}>
        {open ? <X /> : <Menu />}
      </button>

      <nav id="main-navigation" className={open ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
        {links.map(([label, href]) => (
          <a key={label} href={href} onClick={() => setOpen(false)}>{label}</a>
        ))}
        <Link className="button button-small button-outline staff-login-button" to="/admin" onClick={() => setOpen(false)}>
          <LockKeyhole size={15} /> Staff login
        </Link>
        <button className="button button-small" onClick={() => { setOpen(false); onBook(); }}>
          Request an appointment <ArrowUpRight size={16} />
        </button>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div>
          <Link className="brand brand-inverse" to="/">
            <span className="brand-mark"><img src="/vunnam-hospitals-logo.svg" alt="Vunnam Hospital logo" /></span>
            <span><b>VUNNAM HOSPITAL</b><small>PIDUGURALLA</small></span>
          </Link>
          <p>Thoughtful healthcare for Piduguralla and surrounding communities.</p>
        </div>
        <div>
          <h3>Explore</h3>
          <a href="/#about">About us</a>
          <a href="/#departments">Departments</a>
          <a href="/#doctors">Doctors</a>
          <a href="/#patient-stories">Patient Stories</a>
        </div>
        <div>
          <h3>Contact</h3>
          <span>Piduguralla, Andhra Pradesh</span>
          {contact.phone && <a href={`tel:${contact.phone}`}>{contact.phone}</a>}
          {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} VUNNAM HOSPITAL – PIDUGURALLA</span>
        <Link to="/admin">Staff login</Link>
        <span>Information is subject to verification by hospital management.</span>
      </div>
    </footer>
  );
}
