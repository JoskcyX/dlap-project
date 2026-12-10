import Link from 'next/link';
import { SectionsForm } from '@/components/Admin';
import { requireAdmin } from '@/lib/auth';
import { getSections, listItems } from '@/lib/data';
import { SECTION_DEFAULTS } from '@/lib/types';
export default async function Page() {
  await requireAdmin();
  const names: Record<string, string> = Object.fromEntries(Object.entries(SECTION_DEFAULTS).map(([k, v]) => [k, v.name]));
  for (const c of await listItems('section')) names['custom:' + c.id] = c.title;
  return <><h1>Homepage layout</h1><p>The hero always comes first. <Link href="/admin/content/section/new">Add a custom section</Link>.</p><SectionsForm sections={await getSections()} names={names} /></>;
}
