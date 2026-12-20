import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Seo from '../components/Seo.jsx';

export default function NotFound() {
  return <><Seo title="Page not found | VUNNAM HOSPITAL – PIDUGURALLA" description="The requested page could not be found." noIndex /><main className="not-found"><span>404</span><p className="eyebrow">PAGE NOT FOUND</p><h1>This page isn’t<br />part of the care plan.</h1><Link className="button" to="/"><ArrowLeft size={17} /> Back to home</Link></main></>;
}