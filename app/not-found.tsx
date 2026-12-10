import Link from 'next/link';
export default function NotFound() {
  return <main className="wrap section"><h1>Page not found</h1><p>The page may have moved or is no longer published.</p><p><Link className="btn" href="/">Go to the homepage</Link></p></main>;
}
