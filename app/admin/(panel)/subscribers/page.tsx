import { DeleteButton } from '@/components/Admin';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
export default async function Page() {
  await requireAdmin();
  const sql = await db();
  const rows = await sql`select * from subscribers order by created_at desc limit 2000`;
  return (
    <>
      <h1>Newsletter subscribers</h1>
      <p>The website collects addresses only. Copy them into your email tool to send a newsletter.</p>
      {rows.length === 0 ? <p className="empty">No subscribers yet.</p> : (
        <div className="scroll"><table>
          <thead><tr><th>Email</th><th>Joined</th><th></th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{r.email}</td><td>{r.created_at.toLocaleDateString('en-GB')}</td><td><DeleteButton id={r.id} table="subscribers" /></td></tr>)}</tbody>
        </table></div>
      )}
    </>
  );
}
