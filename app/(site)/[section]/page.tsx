import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Listing, Updates } from '@/components/Cards';
import { listItems, today } from '@/lib/data';
import { PARTNER_CATEGORIES, TYPES } from '@/lib/types';

const typeFor = (path: string) => Object.keys(TYPES).find((t) => TYPES[t].path === path && t !== 'page');
type P = { params: Promise<{ section: string }>; searchParams: Promise<{ filter?: string }> };

export async function generateMetadata({ params }: P) {
  const t = typeFor((await params).section);
  return { title: t ? TYPES[t].label : 'Not found' };
}

export default async function List({ params, searchParams }: P) {
  const type = typeFor((await params).section);
  if (!type) notFound();
  const def = TYPES[type], { filter = '' } = await searchParams;
  const all = await listItems(type);
  let filters: string[] = [], items = all;
  if (type === 'partner') {
    filters = [...PARTNER_CATEGORIES, 'Current', 'Past'];
    if (filter) items = all.filter((i) => i.category === filter || i.status === filter.toLowerCase() || (filter === 'Past Partners' && i.status === 'past'));
  } else if (type === 'event') {
    filters = ['Past events'];
    items = filter ? all.filter((i) => i.date && i.date < today()).reverse() : all.filter((i) => !i.date || i.date >= today());
  } else if (type === 'news' || type === 'publication' || type === 'article') {
    filters = [...new Set(all.map((i) => i.category).filter(Boolean))];
    if (filter) items = all.filter((i) => i.category === filter);
  }
  const path = `/${def.path}`;
  return (
    <>
      <div className="pagehead"><div className="wrap"><h1>{def.label}</h1>
        {type === 'partner' && <p>Institutions and organisations that have worked with or supported DLAP.</p>}
        {type === 'member' && <p>The people who lead and carry out DLAP’s work.</p>}</div></div>
      <div className="wrap section">
        {filters.length > 0 && (
          <nav className="filters" aria-label="Filter">
            {['', ...filters].map((f) => <Link key={f} href={f ? `${path}?filter=${encodeURIComponent(f)}` : path} aria-current={f === filter ? 'true' : undefined}>{f || (type === 'event' ? 'Upcoming' : 'All')}</Link>)}
          </nav>
        )}
        {(type === 'member' || type === 'winner') && items.length ? [...new Set(items.map((i) => i.category || 'Our people'))].map((g) => (
          <section key={g} className="group"><h2>{g}</h2><Listing type={type} items={items.filter((i) => (i.category || 'Our people') === g)} /></section>
        )) : items.length ? (type === 'news' ? <Updates items={items} /> : <Listing type={type} items={items} />) : <p className="empty">Nothing has been published here yet.</p>}
      </div>
    </>
  );
}
