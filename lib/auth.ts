import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SignJWT, jwtVerify } from 'jose';
import { createHash, timingSafeEqual } from 'crypto';

const COOKIE = 'dlap_admin';
function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be set to at least 32 characters');
  return new TextEncoder().encode(s);
}
// Changing the password signs everyone out
const stamp = () => createHash('sha256').update(process.env.ADMIN_PASSWORD || '').digest('hex').slice(0, 16);

export function checkLogin(email: string, password: string) {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return false;
  const h = (v: string) => createHash('sha256').update(v).digest();
  const a = timingSafeEqual(h(email.trim().toLowerCase()), h(ADMIN_EMAIL.trim().toLowerCase()));
  const b = timingSafeEqual(h(password), h(ADMIN_PASSWORD));
  return a && b;
}
export async function startSession() {
  const token = await new SignJWT({ v: stamp() }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('8h').sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 8 * 3600 });
}
export async function endSession() { (await cookies()).delete(COOKIE); }
export async function isAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  try { const { payload } = await jwtVerify(token, secret()); return payload.v === stamp(); } catch { return false; }
}
export async function requireAdmin() { if (!(await isAdmin())) redirect('/admin/login'); }
