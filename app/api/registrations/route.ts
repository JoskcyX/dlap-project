import { isAdmin } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET() {
  if (!(await isAdmin())) return new Response('Please sign in', { status: 401 });
  const sql = await db();
  const rows = await sql`select i.title as event, r.name, r.email, r.phone, r.organisation, r.needs as access_needs, r.created_at
    from registrations r join items i on i.id = r.event_id order by i.date desc, r.created_at`;
  const cell = (v: unknown) => {
    let s = v instanceof Date ? v.toISOString() : String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stops spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  const head = ['event', 'name', 'email', 'phone', 'organisation', 'access_needs', 'created_at'];
  const csv = [head.join(','), ...rows.map((r) => head.map((h) => cell(r[h])).join(','))].join('\r\n');
  return new Response('﻿' + csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="registrations.csv"' } });
}
