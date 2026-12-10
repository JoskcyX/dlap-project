import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ItemForm } from '@/components/Admin';
import { requireAdmin } from '@/lib/auth';
import { getItemById } from '@/lib/data';
import { TYPES } from '@/lib/types';

export default async function Edit({ params, searchParams }: { params: Promise<{ type: string; id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { type, id } = await params, def = TYPES[type];
  if (!def) notFound();
  const item = id === 'new' ? undefined : await getItemById(Number(id));
  if (id !== 'new' && item?.type !== type) notFound();
  return (
    <>
      <p><Link href={`/admin/content/${type}`}>← {def.label}</Link></p>
      <h1>{item ? 'Edit' : 'Add'} {def.one}</h1>
      <p>{def.intro}</p>
      {item && def.path && <p><a href={`/${def.path}/${item.slug}`} target="_blank">{item.published ? 'View on website' : 'Preview draft'} ↗</a></p>}
      <ItemForm key={id} type={type} item={item} blob={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} saved={Boolean((await searchParams).saved)} />
    </>
  );
}
