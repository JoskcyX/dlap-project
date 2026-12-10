import Link from 'next/link';
import { sampleContent } from '@/app/actions';
import { db } from '@/lib/db';
import { TYPES } from '@/lib/types';

export default async function Dashboard() {
  const sql = await db();
  const counts = await sql`select type, count(*) filter (where published)::int as live, count(*) filter (where not published)::int as draft from items group by type`;
  const [x] = await sql`select (select count(*)::int from registrations) as r, (select count(*)::int from messages) as m`;
  return (
    <>
      <h1>Dashboard</h1>
      <p><Link className="btn" href="/admin/content/slide/new">Upload a hero video</Link></p>
      <fieldset className="samples">
        <legend>Preview the layout</legend>
        <p>Add clearly labelled sample entries to see every section filled. Visitors can see them while they are there, so remove them before launch.</p>
        <form action={sampleContent} className="inline">
          <button className="btn" name="op" value="add">Add sample content</button>
          <button className="btn alt" name="op" value="remove">Remove sample content</button>
        </form>
      </fieldset>
      <table>
        <thead><tr><th>Content</th><th>Published</th><th>Drafts</th></tr></thead>
        <tbody>
          {Object.entries(TYPES).map(([k, t]) => {
            const c = counts.find((r) => r.type === k);
            return <tr key={k}><td><Link href={`/admin/content/${k}`}>{t.label}</Link></td><td>{c?.live ?? 0}</td><td>{c?.draft ?? 0}</td></tr>;
          })}
          <tr><td><Link href="/admin/registrations">Event registrations</Link></td><td colSpan={2}>{x.r}</td></tr>
          <tr><td><Link href="/admin/messages">Messages</Link></td><td colSpan={2}>{x.m}</td></tr>
        </tbody>
      </table>
    </>
  );
}
