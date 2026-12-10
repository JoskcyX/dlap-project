import Link from 'next/link';
import { notFound } from 'next/navigation';
import { itemAction } from '@/app/actions';
import { DeleteButton } from '@/components/Admin';
import { requireAdmin } from '@/lib/auth';
import { listItems } from '@/lib/data';
import { TYPES } from '@/lib/types';

export default async function Manage({ params }: { params: Promise<{ type: string }> }) {
  await requireAdmin();
  const { type } = await params, def = TYPES[type];
  if (!def) notFound();
  const items = await listItems(type, true);
  const sorted = [...items].sort((a, b) => a.position - b.position || a.id - b.id);
  const Op = ({ id, op, label }: { id: number; op: string; label: string }) => (
    <form action={itemAction} className="inline"><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /><button className="link">{label}</button></form>
  );
  return (
    <>
      <h1>{def.label}</h1>
      <p>{def.intro}</p>
      <p><Link className="btn" href={`/admin/content/${type}/new`}>Add {def.one}</Link></p>
      {items.length === 0 ? <p className="empty">Nothing here yet.</p> : (
        <div className="scroll"><table>
          <thead><tr><th>Name</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {sorted.map((i) => (
              <tr key={i.id}>
                <td><Link href={`/admin/content/${type}/${i.id}`}>{i.title}</Link></td>
                <td>{i.published ? 'Published' : 'Draft'}{i.featured ? ', featured' : ''}</td>
                <td className="actions">
                  <Link href={`/admin/content/${type}/${i.id}`}>Edit</Link>
                  {def.path && <a href={`/${def.path}/${i.slug}`} target="_blank">{i.published ? 'View' : 'Preview'}</a>}
                  <Op id={i.id} op="toggle" label={i.published ? 'Hide' : 'Publish'} />
                  <Op id={i.id} op="up" label="Up" /><Op id={i.id} op="down" label="Down" />
                  <DeleteButton id={i.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </>
  );
}
