import Link from 'next/link';
import { db } from '@/lib/db';
import { TYPES } from '@/lib/types';

const RANGES = [7, 30, 90];
const n = (v: number) => v.toLocaleString('en');

function change(now: number, before: number) {
  if (!before) return now ? 'New' : '–';
  const p = Math.round(((now - before) / before) * 100);
  return (p > 0 ? '+' : '') + p + '% vs previous period';
}

function Rank({ title, rows, empty }: { title: string; rows: { label: string; value: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="rank"><h2>{title}</h2>
      {rows.length ? <ol>{rows.map((r) => (
        <li key={r.label}><span className="bar" style={{ width: `${(r.value / max) * 100}%` }} aria-hidden="true" /><span className="lab">{r.label}</span><b>{n(r.value)}</b></li>
      ))}</ol> : <p className="muted">{empty}</p>}
    </section>
  );
}

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const q = Number((await searchParams).days);
  const days = RANGES.includes(q) ? q : 30;
  const sql = await db();
  const [t] = await sql`
    select count(*) filter (where day > current_date - ${days}::int)::int as views,
      count(*) filter (where day <= current_date - ${days}::int and day > current_date - ${days * 2}::int)::int as prev_views,
      count(*) filter (where day = current_date)::int as today
    from visits`;
  const [v] = await sql`select count(*)::int as c from (select distinct day, visitor from visits where day > current_date - ${days}::int) x`;
  const [pv] = await sql`select count(*)::int as c from (select distinct day, visitor from visits where day <= current_date - ${days}::int and day > current_date - ${days * 2}::int) x`;
  const daily = await sql`
    select to_char(d, 'YYYY-MM-DD') as day, coalesce(c.views, 0)::int as views, coalesce(c.visitors, 0)::int as visitors
    from generate_series(current_date - ${days - 1}::int, current_date, interval '1 day') d
    left join (select day, count(*) as views, count(distinct visitor) as visitors from visits group by day) c on c.day = d::date
    order by d`;
  const pages = await sql`select path as label, count(*)::int as value from visits where day > current_date - ${days}::int group by path order by value desc limit 10`;
  const refs = await sql`select referrer as label, count(*)::int as value from visits where day > current_date - ${days}::int and referrer <> '' group by referrer order by value desc limit 8`;
  const [dir] = await sql`select count(*)::int as c from visits where day > current_date - ${days}::int and referrer = ''`;
  const countries = await sql`select country as label, count(*)::int as value from visits where day > current_date - ${days}::int and country <> '' group by country order by value desc limit 8`;
  const devices = await sql`select device as label, count(*)::int as value from visits where day > current_date - ${days}::int group by device order by value desc`;

  const [x] = await sql`select
    (select count(*)::int from registrations) as regs,
    (select count(*)::int from registrations where created_at > now() - ${days + ' days'}::interval) as regs_new,
    (select count(*)::int from messages) as msgs,
    (select count(*)::int from messages where created_at > now() - ${days + ' days'}::interval) as msgs_new,
    (select count(*)::int from subscribers) as subs,
    (select count(*)::int from subscribers where created_at > now() - ${days + ' days'}::interval) as subs_new`;
  const counts = await sql`select type, count(*) filter (where published)::int as live, count(*) filter (where not published)::int as draft from items group by type`;
  const events = await sql`select i.title as label, count(r.id)::int as value from items i left join registrations r on r.event_id = i.id where i.type = 'event' group by i.id order by value desc, i.title limit 8`;

  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  const country = (c: string) => { try { return names.of(c) ?? c; } catch { return c; } };
  const maxV = Math.max(1, ...daily.map((d) => d.views));
  const top = Math.ceil(maxV / (maxV < 10 ? 2 : 10)) * (maxV < 10 ? 2 : 10);
  const W = 720, H = 220, L = 34, B = 24, bw = (W - L) / daily.length;
  const every = Math.ceil(daily.length / 6);
  const cards: [string, string, string][] = [
    ['Page views', n(t.views), change(t.views, t.prev_views)],
    ['Visitors', n(v.c), change(v.c, pv.c)],
    ['Views today', n(t.today), ''],
    ['Views per visitor', v.c ? (t.views / v.c).toFixed(1) : '–', ''],
  ];
  const stats: [string, number, number][] = [
    ['Event registrations', x.regs, x.regs_new], ['Messages received', x.msgs, x.msgs_new], ['Newsletter subscribers', x.subs, x.subs_new],
  ];
  const total = devices.reduce((s, d) => s + d.value, 0);

  return (
    <>
      <h1>Visits and statistics</h1>
      <p className="range" role="group" aria-label="Time range">
        {RANGES.map((r) => <Link key={r} href={`/admin/analytics?days=${r}`} className={r === days ? 'on' : ''} aria-current={r === days ? 'true' : undefined}>Last {r} days</Link>)}
      </p>

      <dl className="kpis">{cards.map(([k, val, sub]) => <div key={k}><dt>{k}</dt><dd>{val}</dd><dd className="sub">{sub || '\u00a0'}</dd></div>)}</dl>

      <section className="chart"><h2>Page views per day</h2>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Page views per day over the last ${days} days. Highest day: ${maxV}.`}>
          {[0, 0.5, 1].map((f) => { const y = H - B - f * (H - B - 8); return (
            <g key={f}><line x1={L} x2={W} y1={y} y2={y} className="grid" /><text x={L - 6} y={y + 4} textAnchor="end">{Math.round(top * f)}</text></g>
          ); })}
          {daily.map((d, i) => {
            const h = (d.views / top) * (H - B - 8);
            return (
              <g key={d.day}>
                <rect x={L + i * bw + bw * 0.15} y={H - B - h} width={Math.max(1, bw * 0.7)} height={Math.max(h, d.views ? 1 : 0)} rx="2" className="col"><title>{`${d.day}: ${d.views} views, ${d.visitors} visitors`}</title></rect>
                {i % every === 0 && <text x={L + i * bw + bw / 2} y={H - 6} textAnchor="middle">{d.day.slice(5).replace('-', '/')}</text>}
              </g>
            );
          })}
        </svg>
        {t.views === 0 && <p className="muted">No visits recorded in this period yet. Visits by you while signed in to Admin are not counted.</p>}
      </section>

      <div className="two">
        <Rank title="Most visited pages" rows={pages as never} empty="No visits yet." />
        <Rank title="Where visitors come from" rows={[...(dir.c ? [{ label: 'Direct or unknown', value: dir.c }] : []), ...(refs as never as { label: string; value: number }[])].sort((a, b) => b.value - a.value)} empty="No visits yet." />
        <Rank title="Countries" rows={(countries as never as { label: string; value: number }[]).map((c) => ({ ...c, label: country(c.label) }))} empty="Country is recorded when the site runs on Vercel." />
        <Rank title="Devices" rows={(devices as never as { label: string; value: number }[]).map((d) => ({ ...d, label: `${d.label} (${Math.round((d.value / total) * 100)}%)` }))} empty="No visits yet." />
      </div>

      <h2 className="sub-h">Platform statistics</h2>
      <dl className="kpis small">{stats.map(([k, all, recent]) => <div key={k}><dt>{k}</dt><dd>{n(all)}</dd><dd className="sub">+{n(recent)} in the last {days} days</dd></div>)}</dl>

      <div className="two">
        <section className="rank"><h2>Content on the website</h2>
          <table><thead><tr><th>Type</th><th>Published</th><th>Drafts</th></tr></thead><tbody>
            {Object.entries(TYPES).map(([k, ty]) => { const c = counts.find((r) => r.type === k); return <tr key={k}><td><Link href={`/admin/content/${k}`}>{ty.label}</Link></td><td>{c?.live ?? 0}</td><td>{c?.draft ?? 0}</td></tr>; })}
          </tbody></table></section>
        <Rank title="Registrations by event" rows={events as never} empty="No events yet." />
      </div>

      <p className="muted note">Visits are counted without cookies. Visitors are told apart by a daily code that cannot be traced back to a person, so someone who returns on another day counts as a visitor again. Search-engine crawlers are left out.</p>
    </>
  );
}
