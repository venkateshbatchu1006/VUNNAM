import { useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { Header, Footer } from './components/SiteChrome.jsx';
import Home from './pages/Home.jsx';
import Admin from './pages/Admin.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const navigate = useNavigate();
  const openBooking = () => {
    if (location.pathname !== '/') navigate('/#book');
    else document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' });
    setBookingOpen(true);
  };
  return <>
    <Header onBook={openBooking} />
    <Routes>
      <Route path="/" element={<Home bookingOpen={bookingOpen} setBookingOpen={setBookingOpen} />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    <Footer />
  </>;
}