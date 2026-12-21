import Link from 'next/link';
import { niceDate, today } from '@/lib/data';
import { Item, TYPES } from '@/lib/types';

export const hrefOf = (i: Item) => `/${TYPES[i.type].path}/${i.slug}`;

/** Each content type gets its own editorial layout */
export function Listing({ type, items }: { type: string; items: Item[] }) {
  if (type === 'partner') return (
    <ul className="partners">
      {items.map((p) => {
        const inner = <>{p.image ? <img src={p.image} alt={p.title} loading="lazy" /> : <strong>{p.title}</strong>}</>;
        return (
          <li key={p.id}>
            <div className="plogo">{p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer" aria-label={`${p.title} website`}>{inner}</a> : inner}</div>
            <h3>{p.title}</h3>
            <p className="meta">{[p.category, p.status === 'past' ? 'Past partner' : 'Current partner', p.period].filter(Boolean).join(' · ')}</p>
            {p.summary && <p>{p.summary}</p>}
          </li>
        );
      })}
    </ul>
  );
  if (type === 'member') return (
    <ul className="people">
      {items.map((m) => {
        const face = m.image ? <img src={m.image} alt={m.image_alt || m.title} loading="lazy" /> : <span className="initials" aria-hidden="true">{m.title.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>;
        return (
          <li key={m.id}>
            <div className="avatar">{face}</div>
            <h3>{m.body ? <Link href={hrefOf(m)}>{m.title}</Link> : m.title}</h3>
            <p>{m.summary}</p>
          </li>
        );
      })}
    </ul>
  );
  if (type === 'gallery') return (
    <div className="gallery">
      {items.map((g) => <figure key={g.id}><a href={g.image} target="_blank" rel="noopener noreferrer"><img src={g.image} alt={g.image_alt} loading="lazy" /></a><figcaption>{g.title}</figcaption></figure>)}
    </div>
  );
  if (type === 'focus') return (
    <div className="grid four">
      {items.map((i, n) => (
        <Link className="service" href={hrefOf(i)} key={i.id}>
          <span className="num" aria-hidden="true">{String(n + 1).padStart(2, '0')}</span>
          <h3>{i.title}</h3><p>{i.summary}</p><span className="more">Read more →</span>
        </Link>
      ))}
    </div>
  );
  if (type === 'event') return (
    <div className="events">
      {items.map((i) => (
        <article className="event" key={i.id}>
          <Thumb item={i} />
          <div>
            <h3><Link href={hrefOf(i)}>{i.title}</Link></h3>
            <dl>
              {i.date && <div><dt>Date</dt><dd>{niceDate(i.date)}</dd></div>}
              {i.period && <div><dt>Time</dt><dd>{i.period}</dd></div>}
              {i.location && <div><dt>Venue</dt><dd>{i.location}</dd></div>}
            </dl>
            <Link className="btn" href={hrefOf(i)}>{i.registration && i.date && i.date >= today() ? 'Register' : 'Event details'}</Link>
          </div>
        </article>
      ))}
    </div>
  );
  return (
    <div className="grid three">
      {items.map((i) => (
        <article className="card" key={i.id}>
          <Thumb item={i} />
          <div>
            <p className="meta">{[i.category, niceDate(i.date)].filter(Boolean).join(' · ')}</p>
            <h3><Link href={hrefOf(i)}>{i.title}</Link></h3>
            <p className="clamp">{i.summary}</p>
            <Link className="more" href={hrefOf(i)} aria-label={`Read more: ${i.title}`}>Read more →</Link>
          </div>
        </article>
      ))}
    </div>
  );
}
/** Every card keeps the same shape, with or without a photograph */
export const Thumb = ({ item }: { item: Item }) => item.image
  ? <img className="thumb" src={item.image} alt="" loading="lazy" />
  : <div className="thumb blank" aria-hidden="true">DLAP</div>;

/** Dated list used for the latest updates */
export const Updates = ({ items }: { items: Item[] }) => (
  <ul className="updates">
    {items.map((i) => (
      <li key={i.id}>
        <p className="when">{niceDate(i.date)}</p>
        <div><h3><Link href={hrefOf(i)}>{i.title}</Link></h3><p className="clamp">{i.summary}</p></div>
        <Link className="more" href={hrefOf(i)} aria-label={`Read story: ${i.title}`}>Read story →</Link>
      </li>
    ))}
  </ul>
);
export const Prose = ({ text }: { text: string }) => <div className="prose">{text.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div>;
