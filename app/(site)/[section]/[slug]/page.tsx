import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Listing, Prose } from '@/components/Cards';
import { RegisterForm } from '@/components/Forms';
import { getItem, niceDate, today } from '@/lib/data';
import { TYPES } from '@/lib/types';
import { isAdmin } from '@/lib/auth';

type P = { params: Promise<{ section: string; slug: string }> };
async function load(params: P['params']) {
  const { section, slug } = await params;
  const type = Object.keys(TYPES).find((t) => TYPES[t].path === section);
  if (!type) return null;
  const admin = await isAdmin(); // signed-in admins can preview drafts
  const item = await getItem(type, slug, admin);
  return item ? { type, item } : null;
}
export async function generateMetadata({ params }: P) {
  const d = await load(params);
  return d ? { title: d.item.title, description: d.item.summary || undefined } : { title: 'Not found' };
}

export default async function Detail({ params }: P) {
  const d = await load(params);
  if (!d) notFound();
  const { type, item: i } = d;
  const open = type === 'event' && i.registration && (!i.date || i.date >= today());
  return (
    <>
      {!i.published && <p className="notice">Draft preview. Only signed-in administrators can see this.</p>}
      <div className="pagehead"><div className="wrap">
        {type !== 'page' && <Link href={`/${TYPES[type].path}`}>← {TYPES[type].label}</Link>}
        <h1>{i.title}</h1>
        <p>{type === 'event' ? [niceDate(i.date), i.period, i.location].filter(Boolean).join(' · ') : [type === 'article' && i.period ? 'By ' + i.period : '', i.category, niceDate(i.date)].filter(Boolean).join(' · ')}</p>
      </div></div>
      <article className="wrap section article">
        {type === 'partner' ? <Listing type="partner" items={[i]} /> : <>
          {i.summary && <p className="lead">{i.summary}</p>}
          {i.video && <video src={i.video} poster={i.image || undefined} controls playsInline className="feature" />}
          {i.image && !i.video && <img src={i.image} alt={i.image_alt} className={type === 'member' ? 'portrait' : 'feature'} />}
          <Prose text={i.body} />
          {i.link && <p><a className="btn" href={i.link} target="_blank" rel="noopener noreferrer">{type === 'publication' ? 'Open the document' : 'Visit website'}</a></p>}
        </>}
        {type === 'event' && <p><strong>{[niceDate(i.date), i.period, i.location].filter(Boolean).join(' · ')}</strong></p>}
        {open && <RegisterForm eventId={i.id} fields={i.form_fields ?? []} />}
      </article>
    </>
  );
}
