import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { logout } from '@/app/actions';
import { TYPES } from '@/lib/types';

export default async function Panel({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="admin">
      <aside>
        <Link href="/admin" className="brand">DLAP Admin</Link>
        <nav aria-label="Admin">
          <Link href="/admin/analytics">Visits & statistics</Link>
          <Link href="/admin/sections">Homepage layout</Link>
          <Link href="/admin/settings">Hero text & site details</Link>
          {Object.entries(TYPES).map(([k, t]) => <Link key={k} href={`/admin/content/${k}`}>{t.label}</Link>)}
          <Link href="/admin/registrations">Event registrations</Link>
          <Link href="/admin/messages">Messages</Link>
          <Link href="/admin/subscribers">Newsletter subscribers</Link>
          <Link href="/admin/security">Account security</Link>
          <a href="/" target="_blank">View website ↗</a>
        </nav>
        <form action={logout}><button className="link">Sign out</button></form>
      </aside>
      <main>{children}</main>
    </div>
  );
}
