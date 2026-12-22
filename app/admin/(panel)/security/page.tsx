import QRCode from 'qrcode';
import { requireAdmin, currentSessionId } from '@/lib/auth';
import { db } from '@/lib/db';
import { endOtherSessions, startTwoStep } from '@/app/actions';
import { ConfirmTwoStep, DisableTwoStep, NewCodes } from '@/components/Security';
import { getTotp, otpUri, passwordIsHashed, unseal } from '@/lib/security';

const when = (d: Date) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(d);
const device = (ua: string) => `${/Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser'} on ${/iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown device'}`;
const LABEL: Record<string, string> = {
  login_ok: 'Signed in', login_failed: 'Failed sign-in', login_blocked: 'Sign-in blocked (too many attempts)', logout: 'Signed out', '2fa_enabled': 'Two-step verification turned on',
  '2fa_disabled': 'Two-step verification turned off', '2fa_codes': 'New recovery codes', sessions_ended: 'Other devices signed out', reauth_failed: 'Wrong password on a security change',
  content_created: 'Content added', content_edited: 'Content edited', content_deleted: 'Content deleted', settings_saved: 'Site details saved', layout_saved: 'Homepage layout saved',
  record_deleted: 'Record deleted', samples: 'Sample content', export: 'Registrations downloaded',
};
const BAD = new Set(['login_failed', 'login_blocked', 'reauth_failed', '2fa_disabled']);

export default async function Security() {
  await requireAdmin();
  const sql = await db();
  const [totp, here] = await Promise.all([getTotp(), currentSessionId()]);
  const sessions = await sql`select id, created_at, last_seen, ip, ua from admin_sessions where not revoked and expires_at > now() and last_seen > now() - interval '60 minutes' order by last_seen desc`;
  const log = await sql`select at, event, detail, ip, ua from audit_log order by at desc limit 60`;
  const [fails] = await sql`select count(*)::int as n from audit_log where event in ('login_failed','login_blocked') and at > now() - interval '7 days'`;
  let qr = '', secret = '';
  if (totp && !totp.enabled) {
    secret = unseal(totp.secret);
    qr = await QRCode.toDataURL(otpUri(secret, process.env.ADMIN_EMAIL ?? 'admin'), { margin: 1, width: 220 });
  }
  const secretOk = (process.env.SESSION_SECRET ?? '').length >= 32;
  const strong = passwordIsHashed() || (process.env.ADMIN_PASSWORD ?? '').length >= 12;
  const checks: [boolean, string, string][] = [
    [Boolean(totp?.enabled), 'Two-step verification', totp?.enabled ? 'On. A code from your phone is needed at every sign-in.' : 'Off. Turn it on below. It is the single biggest protection for the admin area.'],
    [strong, 'Password strength', passwordIsHashed() ? 'Stored as a hash, never as plain text.' : strong ? 'At least 12 characters. For more protection use ADMIN_PASSWORD_HASH (see README).' : 'Shorter than 12 characters. Choose a longer password.'],
    [secretOk, 'Session secret', secretOk ? 'Set and long enough.' : 'SESSION_SECRET must be at least 32 characters.'],
    [fails.n === 0, 'Failed sign-ins this week', fails.n === 0 ? 'None.' : `${fails.n}. Check the log below.`],
  ];

  return (
    <>
      <h1>Account security</h1>
      <ul className="checks">{checks.map(([ok, k, v]) => <li key={k} className={ok ? 'good' : 'warn'}><b>{ok ? '✓' : '!'} {k}</b><span>{v}</span></li>)}</ul>

      <section className="rank"><h2>Two-step verification</h2>
        {totp?.enabled ? (
          <>
            <p>On. {totp.recovery.length} recovery code{totp.recovery.length === 1 ? '' : 's'} left.</p>
            <div className="two"><div><h3>Recovery codes</h3><NewCodes /></div><div><h3>Turn off</h3><DisableTwoStep /></div></div>
          </>
        ) : totp ? (
          <>
            <ol className="steps">
              <li>Install an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Authy or 1Password).</li>
              <li>Scan this picture, or type the key by hand.</li>
              <li>Enter the 6-digit code the app shows.</li>
            </ol>
            <div className="qr"><img src={qr} alt="QR code for the authenticator app" width="220" height="220" /><p>Key: <code>{secret}</code></p></div>
            <ConfirmTwoStep />
          </>
        ) : (
          <>
            <p>Adds a 6-digit code from your phone to the password. Even if someone learns the password, they cannot sign in.</p>
            <form action={startTwoStep}><button className="btn">Set up two-step verification</button></form>
          </>
        )}
      </section>

      <section className="rank"><h2>Devices signed in</h2>
        <table><thead><tr><th>Device</th><th>Address</th><th>Signed in</th><th>Last active</th></tr></thead><tbody>
          {sessions.map((s) => <tr key={s.id}><td>{device(s.ua)}{s.id === here && <> <em>(this one)</em></>}</td><td>{s.ip}</td><td>{when(s.created_at)}</td><td>{when(s.last_seen)}</td></tr>)}
        </tbody></table>
        {sessions.length > 1 && <form action={endOtherSessions}><button className="btn alt">Sign out all other devices</button></form>}
        <p className="muted">You are signed out automatically after 60 minutes without activity, and after 8 hours in any case.</p>
      </section>

      <section className="rank"><h2>Recent activity</h2>
        <table><thead><tr><th>When</th><th>What</th><th>Details</th><th>Address</th></tr></thead><tbody>
          {log.map((l, i) => <tr key={i} className={BAD.has(l.event) ? 'bad' : ''}><td>{when(l.at)}</td><td>{LABEL[l.event] ?? l.event}</td><td>{l.detail}</td><td>{l.ip}</td></tr>)}
        </tbody></table>
        <p className="muted">The log keeps 180 days. If you see activity you do not recognise, turn on two-step verification, change the password, and use “Sign out all other devices”.</p>
      </section>
    </>
  );
}
