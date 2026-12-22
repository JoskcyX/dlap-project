import { isAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { audit } from '@/lib/security';

export async function GET() {
  if (!(await isAdmin())) return new Response('Please sign in', { status: 401 });
  await audit('export', 'Registrations downloaded');
  const sql = await db();
  const rows = await sql`select i.title as event, r.name, r.email, r.phone, r.organisation, r.needs, r.answers, r.created_at
    from registrations r join items i on i.id = r.event_id order by i.date desc, r.created_at`;
  const cell = (v: unknown) => {
    let s = v instanceof Date ? v.toISOString() : String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stops spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  // One column per question asked across all events; blank where an event did not ask it
  const labels = [...new Set(rows.flatMap((r) => (r.answers ?? []).map((a: { label: string }) => a.label)))] as string[];
  const legacy = ['phone', 'organisation', 'needs'].filter((k) => rows.some((r) => r[k]));
  const head = ['Event', 'Name', 'Email', ...legacy, ...labels, 'Registered'];
  const lines = rows.map((r) => {
    const by = new Map<string, string>((r.answers ?? []).map((a: { label: string; value: string }) => [a.label, a.value]));
    return [r.event, r.name, r.email, ...legacy.map((k) => r[k]), ...labels.map((l) => by.get(l) ?? ''), r.created_at].map(cell).join(',');
  });
  return new Response('\uFEFF' + [head.map(cell).join(','), ...lines].join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="registrations.csv"', 'Cache-Control': 'no-store' } });
}
