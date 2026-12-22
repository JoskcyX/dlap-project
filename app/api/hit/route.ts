import { createHash } from 'crypto';
import { db } from '@/lib/db';

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|monitor|uptime|curl|wget|python|axios|node-fetch/i;

export async function POST(req: Request) {
  try {
    const ua = req.headers.get('user-agent') ?? '';
    if (!ua || BOT.test(ua)) return new Response(null, { status: 204 });
    const { path, ref } = await req.json();
    if (typeof path !== 'string' || !path.startsWith('/') || path.length > 200 || path.startsWith('/admin') || path.startsWith('/api')) return new Response(null, { status: 204 });
    const clean = path.split(/[?#]/)[0].replace(/(.)\/+$/, '$1');
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
    // The fingerprint changes every day and cannot be reversed, so nobody can be followed across days
    const day = new Date().toISOString().slice(0, 10);
    const visitor = createHash('sha256').update(`${process.env.SESSION_SECRET ?? ''}|${day}|${ip}|${ua}`).digest('hex').slice(0, 20);
    let referrer = '';
    try {
      const u = new URL(String(ref ?? ''));
      const own = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').toLowerCase();
      if (u.host.toLowerCase() !== own) referrer = u.hostname.replace(/^www\./, '').slice(0, 100);
    } catch { /* direct visit */ }
    const country = (req.headers.get('x-vercel-ip-country') ?? '').slice(0, 2).toUpperCase();
    const device = /ipad|tablet/i.test(ua) ? 'Tablet' : /mobi|android|iphone/i.test(ua) ? 'Mobile' : 'Desktop';
    const sql = await db();
    const [{ n }] = await sql`select count(*)::int as n from visits where day = current_date and visitor = ${visitor} and created_at > now() - interval '1 minute'`;
    if (n >= 30) return new Response(null, { status: 204 });
    await sql`insert into visits (path, visitor, referrer, country, device) values (${clean}, ${visitor}, ${referrer}, ${country}, ${device})`;
  } catch { /* tracking must never break anything */ }
  return new Response(null, { status: 204 });
}
