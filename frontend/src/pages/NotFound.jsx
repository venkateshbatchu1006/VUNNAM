import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return <main className="not-found"><span>404</span><p className="eyebrow">PAGE NOT FOUND</p><h1>This page isn’t<br />part of the care plan.</h1><Link className="button" to="/"><ArrowLeft size={17} /> Back to home</Link></main>;
}