import { headers } from 'next/headers';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { db } from '@/lib/db';

/* ---------- Who is calling ---------- */
export async function clientIp() {
  const h = await headers();
  // On Vercel these are set by the platform and cannot be forged by the visitor
  return (h.get('x-real-ip') || h.get('x-vercel-forwarded-for') || (h.get('x-forwarded-for') ?? '').split(',')[0] || 'unknown').trim().slice(0, 64);
}
export async function userAgent() { return ((await headers()).get('user-agent') ?? '').slice(0, 300); }

/* ---------- Rate limiting (stored in the database, so it works across serverless instances) ---------- */
export async function rateLimit(key: string, max: number, seconds: number) {
  const sql = await db();
  const [{ n }] = await sql`select count(*)::int as n from rate_hits where key = ${key} and at > now() - ${seconds + ' seconds'}::interval`;
  if (n >= max) return false;
  await sql`insert into rate_hits (key) values (${key})`;
  if (Math.random() < 0.02) await sql`delete from rate_hits where at < now() - interval '1 day'`;
  return true;
}

/* ---------- Security log ---------- */
export async function audit(event: string, detail = '') {
  try {
    const sql = await db();
    await sql`insert into audit_log (event, detail, ip, ua) values (${event}, ${detail.slice(0, 300)}, ${await clientIp()}, ${await userAgent()})`;
    if (Math.random() < 0.02) await sql`delete from audit_log where at < now() - interval '180 days'`;
  } catch { /* logging must not break the action */ }
}
export async function recentFailures(ip: string) {
  const sql = await db();
  const [r] = await sql`select count(*) filter (where ip = ${ip})::int as mine, count(*)::int as everyone
    from audit_log where event = 'login_failed' and at > now() - interval '15 minutes'`;
  return r as { mine: number; everyone: number };
}
/** 5 wrong attempts from one address, or 30 from anywhere, pause sign-in for 15 minutes */
export async function loginLocked(ip: string) {
  const f = await recentFailures(ip);
  return f.mine >= 5 || f.everyone >= 30;
}

/* ---------- Passwords ---------- */
const eq = (a: string, b: string) => { const h = (v: string) => createHash('sha256').update(v).digest(); return timingSafeEqual(h(a), h(b)); };
export function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')}`;
}
function verifyHash(password: string, stored: string) {
  const [kind, salt, hash] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const got = scryptSync(password, Buffer.from(salt, 'hex'), 64, { N: 16384, r: 8, p: 1 });
  const want = Buffer.from(hash, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}
export const passwordIsHashed = () => Boolean(process.env.ADMIN_PASSWORD_HASH);
export function checkPassword(password: string) {
  const { ADMIN_PASSWORD_HASH, ADMIN_PASSWORD } = process.env;
  if (ADMIN_PASSWORD_HASH) return verifyHash(password, ADMIN_PASSWORD_HASH.trim());
  return Boolean(ADMIN_PASSWORD) && eq(password, ADMIN_PASSWORD as string);
}
export function checkLogin(email: string, password: string) {
  const { ADMIN_EMAIL } = process.env;
  if (!ADMIN_EMAIL) return false;
  const a = eq(email.trim().toLowerCase(), ADMIN_EMAIL.trim().toLowerCase());
  const b = checkPassword(password); // always runs, so timing does not reveal which part was wrong
  return a && b;
}
/** Changing the password signs every session out */
export const passwordStamp = () => createHash('sha256').update(process.env.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD || '').digest('hex').slice(0, 16);

/* ---------- Encrypting the two-factor secret at rest ---------- */
const key = () => createHash('sha256').update('dlap-2fa|' + (process.env.SESSION_SECRET ?? '')).digest();
export function seal(text: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function unseal(blob: string) {
  const [iv, tag, enc] = blob.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

/* ---------- Two-factor codes (RFC 6238, works with Google Authenticator, Microsoft Authenticator, Authy, 1Password) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => { let bits = '', out = ''; for (const b of randomBytes(20)) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]; return out; };
function b32decode(s: string) { let bits = ''; for (const ch of s.replace(/=+$/, '')) bits += B32.indexOf(ch).toString(2).padStart(5, '0'); const out: number[] = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); }
function hotp(secret: string, counter: number) {
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', b32decode(secret)).update(buf).digest();
  const o = h[h.length - 1] & 15;
  return String(((h[o] & 0x7f) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1_000_000).padStart(6, '0');
}
/** Returns the time step that matched (so a code cannot be used twice), or null */
export function verifyTotp(secret: string, code: string, lastStep = 0) {
  const clean = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(clean)) return null;
  const now = Math.floor(Date.now() / 30000);
  for (const step of [now - 1, now, now + 1]) if (step > lastStep && eq(hotp(secret, step), clean)) return step;
  return null;
}
export const otpUri = (secret: string, account: string) =>
  `otpauth://totp/${encodeURIComponent('DLAP Admin')}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent('DLAP Admin')}&algorithm=SHA1&digits=6&period=30`;

export function newRecoveryCodes() {
  const codes = Array.from({ length: 8 }, () => { const r = randomBytes(5).toString('hex'); return `${r.slice(0, 5)}-${r.slice(5)}`; });
  return { codes, hashes: codes.map(hashCode) };
}
export const hashCode = (c: string) => createHash('sha256').update(c.toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex');

export type Totp = { secret: string; enabled: boolean; recovery: string[]; last: number };
export async function getTotp(): Promise<Totp | null> {
  const sql = await db();
  const [r] = await sql`select value from settings where key = 'totp'`;
  return r?.value ?? null;
}
export async function saveTotp(v: Totp | null) {
  const sql = await db();
  if (!v) await sql`delete from settings where key = 'totp'`;
  else await sql`insert into settings (key, value) values ('totp', ${sql.json(v)}) on conflict (key) do update set value = excluded.value`;
}
