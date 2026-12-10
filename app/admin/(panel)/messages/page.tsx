import { DeleteButton } from '@/components/Admin';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
export default async function Page() {
  await requireAdmin();
  const sql = await db();
  const rows = await sql`select * from messages order by created_at desc limit 300`;
  return (
    <>
      <h1>Messages</h1>
      {rows.length === 0 && <p className="empty">No messages yet.</p>}
      {rows.map((m) => (
        <div className="msg" key={m.id}>
          <p><strong>{m.subject}</strong> from {m.name} ({m.email}), {m.created_at.toLocaleDateString('en-GB')}</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{m.message}</p>
          <DeleteButton id={m.id} table="messages" />
        </div>
      ))}
    </>
  );
}
