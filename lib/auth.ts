import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SignJWT, jwtVerify } from 'jose';
import { db } from '@/lib/db';
import { clientIp, passwordStamp, userAgent } from '@/lib/security';

// In production the browser only accepts this cookie name if it is secure, host-only and sent to the whole site
const PROD = process.env.NODE_ENV === 'production';
const COOKIE = PROD ? '__Host-dlap_admin' : 'dlap_admin';
const PENDING = PROD ? '__Host-dlap_2fa' : 'dlap_2fa';
const HOURS = 8;          // longest a sign-in can last
const IDLE_MINUTES = 60;  // signed out after this long without activity

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be set to at least 32 characters');
  return new TextEncoder().encode(s);
}
const cookieOpts = (maxAge: number) => ({ httpOnly: true, sameSite: 'strict' as const, secure: PROD, path: '/', maxAge });

/* A sign-in lives in the database, so it can be ended from the server at any time */
export async function startSession() {
  const sql = await db();
  const [s] = await sql`insert into admin_sessions (expires_at, ip, ua, stamp)
    values (now() + ${HOURS + ' hours'}::interval, ${await clientIp()}, ${await userAgent()}, ${passwordStamp()}) returning id`;
  const token = await new SignJWT({ sid: s.id }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime(`${HOURS}h`).sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, cookieOpts(HOURS * 3600));
  jar.delete(PENDING);
}
export async function currentSessionId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try { const { payload } = await jwtVerify(token, secret()); return typeof payload.sid === 'string' ? payload.sid : null; } catch { return null; }
}
export async function endSession() {
  const sid = await currentSessionId();
  if (sid) { const sql = await db(); await sql`update admin_sessions set revoked = true where id = ${sid}`; }
  (await cookies()).delete(COOKIE);
}
export async function isAdmin() {
  const sid = await currentSessionId();
  if (!sid) return false;
  try {
    const sql = await db();
    const [s] = await sql`select stamp, last_seen < now() - interval '1 minute' as stale from admin_sessions
      where id = ${sid} and not revoked and expires_at > now() and last_seen > now() - ${IDLE_MINUTES + ' minutes'}::interval`;
    if (!s || s.stamp !== passwordStamp()) return false;
    if (s.stale) await sql`update admin_sessions set last_seen = now() where id = ${sid}`;
    return true;
  } catch { return false; }
}
export async function requireAdmin() { if (!(await isAdmin())) redirect('/admin/login'); }

/* Between the password and the authentication code, a short-lived marker proves the password step was passed */
export async function startPending() {
  const token = await new SignJWT({ mfa: true }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('5m').sign(secret());
  (await cookies()).set(PENDING, token, cookieOpts(300));
}
export async function hasPending() {
  const token = (await cookies()).get(PENDING)?.value;
  if (!token) return false;
  try { const { payload } = await jwtVerify(token, secret()); return payload.mfa === true; } catch { return false; }
}
export async function clearPending() { (await cookies()).delete(PENDING); }
