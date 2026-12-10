import './globals.css';
import type { Metadata, Viewport } from 'next';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: { default: 'DLAP | Disability Law Advocacy Project', template: '%s | DLAP' },
  description: 'Advancing the rights, dignity and inclusion of persons with disabilities through law and advocacy.',
};
export const viewport: Viewport = { themeColor: '#00378a' };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700;800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
