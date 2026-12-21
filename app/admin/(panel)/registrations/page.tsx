import { DeleteButton } from '@/components/Admin';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
export default async function Page() {
  await requireAdmin();
  const sql = await db();
  const rows = await sql`select r.*, i.title as event from registrations r join items i on i.id = r.event_id order by r.created_at desc limit 500`;
  return (
    <>
      <h1>Event registrations</h1>
      {rows.length === 0 ? <p className="empty">No registrations yet.</p> : <>
        <p><a className="btn" href="/api/registrations">Download all (CSV)</a></p>
        <div className="scroll"><table>
          <thead><tr><th>Event</th><th>Name</th><th>Contact</th><th>Answers</th><th></th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{r.event}</td><td>{r.name}<br /><small>{r.organisation}</small></td><td>{r.email}<br />{r.phone}</td><td>{[r.phone && ['Phone', r.phone], r.organisation && ['Organisation', r.organisation], r.needs && ['Needs', r.needs], ...(r.answers ?? []).map((a: { label: string; value: string }) => [a.label, a.value])].filter(Boolean).map((a, n) => <div key={n}><small>{(a as string[])[0]}</small> {(a as string[])[1]}</div>)}</td><td><DeleteButton id={r.id} table="registrations" /></td></tr>)}</tbody>
        </table></div>
      </>}
    </>
  );
}
