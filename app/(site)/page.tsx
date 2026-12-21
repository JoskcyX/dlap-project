import Link from 'next/link';
import Hero from '@/components/Hero';
import { hrefOf, Listing, Prose, Updates } from '@/components/Cards';
import { Newsletter } from '@/components/Forms';
import { getSections, getSettings, listItems, today } from '@/lib/data';
import { Item, SECTION_DEFAULTS, TYPES } from '@/lib/types';
import { isAdmin } from '@/lib/auth';

const LIMIT: Record<string, number> = { focus: 8, story: 6, programme: 3, publication: 3, news: 5, event: 2, partner: 12, stat: 4, member: 8 };
const VIEW_ALL: Record<string, string> = { focus: 'All focus areas', story: 'All stories', programme: 'All programmes', publication: 'Open resource hub', news: 'All news', event: 'All events', partner: 'All partners', member: 'Meet the whole team' };

const Head = ({ title, intro, href, link }: { title: string; intro?: string; href?: string; link?: string }) => (
  <div className="head"><div><h2>{title}</h2>{intro && <p>{intro}</p>}</div>{href && <Link href={href}>{link} →</Link>}</div>
);

export default async function Home() {
  const [s, sections, slides, custom, news, admin] = await Promise.all([getSettings(), getSections(), listItems('slide'), listItems('section'), listItems('news'), isAdmin()]);
  const empty: string[] = [];
  // Sections with nothing published are left out, so visitors never see blank blocks
  const built = await Promise.all(sections.filter((x) => x.visible).map(async (sec) => {
    if (sec.key.startsWith('custom:')) {
      const c = custom.find((i) => 'custom:' + i.id === sec.key);
      return c && { key: sec.key, tone: '', node: (
        <div className={c.image ? 'wrap split' : 'wrap narrow'}>
          {c.image && <img className="feature" src={c.image} alt={c.image_alt} />}
          <div><h2>{c.title}</h2><Prose text={c.body} />{c.link && <p><a className="btn" href={c.link}>{c.category || 'Learn more'}</a></p>}</div>
        </div>
      ) };
    }
    const d = SECTION_DEFAULTS[sec.key];
    const heading = sec.heading || d.heading, intro = sec.intro ?? d.intro;
    if (sec.key === 'about') {
      const about = (await listItems('page')).find((p) => p.slug === 'about');
      return { key: sec.key, tone: '', node: (
        <div className="wrap split">
          {about?.image ? <img className="feature" src={about.image} alt={about.image_alt} /> : <div className="emblem"><img src="/logo.webp" alt="" /></div>}
          <div><p className="kicker">Who we are</p><h2>{heading}</h2><p className="lead">{intro}</p>
            <p className="btns"><Link className="btn" href="/pages/about">About DLAP</Link><Link className="btn alt" href="/get-involved">Work with us</Link></p></div>
        </div>
      ) };
    }
    if (sec.key === 'newsletter') return { key: sec.key, tone: 'soft', node: <div className="wrap split even"><div><h2>{heading}</h2><p>{intro}</p></div><Newsletter /></div> };
    if (sec.key === 'involved') return { key: sec.key, tone: 'band', node: (
      <div className="wrap centre"><h2>{heading}</h2><p className="lead">{intro}</p><p><Link className="btn light" href="/get-involved">Partner with us</Link></p></div>
    ) };
    let items: Item[] = sec.key === 'news' ? news : await listItems(sec.key);
    if (sec.key === 'event') items = items.filter((i) => !i.date || i.date >= today());
    if (['programme', 'story', 'partner', 'member'].includes(sec.key) && items.some((i) => i.featured)) items = items.filter((i) => i.featured);
    items = items.slice(0, LIMIT[sec.key]);
    if (!items.length) { empty.push(d.name); return null; }
    if (sec.key === 'stat') return { key: sec.key, tone: 'band', node: (
      <div className="wrap"><h2>{heading}</h2>
        <dl className="stats">{items.map((i) => <div key={i.id}><dt>{i.title}</dt><dd>{i.value}</dd><dd className="src">{i.summary}</dd></div>)}</dl></div>
    ) };
    return { key: sec.key, tone: '', node: (
      <div className="wrap">
        <Head title={heading} intro={intro} href={`/${TYPES[sec.key].path}`} link={VIEW_ALL[sec.key]} />
        {sec.key === 'news' ? <Updates items={items} /> : <Listing type={sec.key} items={items} />}
      </div>
    ) };
  }));
  const videos = slides.filter((x) => x.video || x.image);
  let plain = 0;
  return (
    <>
      {admin && (empty.length > 0 || !videos.length) && (
        <p className="notice">Only you can see this note.{!videos.length && <> No hero videos or images yet. <Link href="/admin/content/slide/new">Add one</Link>.</>}
          {empty.length > 0 && <> Hidden until you publish content: {empty.join(', ')}. <Link href="/admin">Add content</Link>.</>}</p>
      )}
      <Hero slides={videos} title={s.hero_title} text={s.hero_text}
        buttons={[{ label: s.hero_button, href: s.hero_button_link }, { label: s.hero_button2, href: s.hero_button2_link }]}
        news={news.slice(0, 4).map((i) => ({ id: i.id, href: hrefOf(i), title: i.title, image: i.image }))} />
      {built.map((b) => b && (
        // Plain sections alternate white and tint, whatever order they are in
        <section key={b.key} className={'section ' + (b.tone || (plain++ % 2 ? 'tint' : ''))}>{b.node}</section>
      ))}
    </>
  );
}
