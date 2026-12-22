'use client';
import { useActionState } from 'react';
import { confirmTwoStep, disableTwoStep, newCodes, type State } from '@/app/actions';

const Msg = ({ s }: { s: State }) => <p role="status" className={s.error ? 'error' : 'ok'}>{s.error || s.ok}</p>;

function Codes({ codes }: { codes?: string[] }) {
  if (!codes) return null;
  return (
    <div className="codes">
      <ul>{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
      <button type="button" className="btn alt" onClick={() => navigator.clipboard?.writeText(codes.join('\n')).catch(() => {})}>Copy codes</button>
      <p className="muted">Each code works once. Keep them somewhere safe, away from this computer.</p>
    </div>
  );
}

export function ConfirmTwoStep() {
  const [s, action, busy] = useActionState(confirmTwoStep, {});
  return (
    <form action={action} className="form">
      <label>6-digit code from the app<input name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} /></label>
      <button className="btn" disabled={busy}>{busy ? 'Checking…' : 'Turn on two-step verification'}</button>
      <Msg s={s} /><Codes codes={s.codes} />
    </form>
  );
}
export function DisableTwoStep() {
  const [s, action, busy] = useActionState(disableTwoStep, {});
  return (
    <form action={action} className="form">
      <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
      <button className="btn alt" disabled={busy}>Turn off two-step verification</button>
      <Msg s={s} />
    </form>
  );
}
export function NewCodes() {
  const [s, action, busy] = useActionState(newCodes, {});
  return (
    <form action={action} className="form">
      <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
      <button className="btn alt" disabled={busy}>Create new recovery codes</button>
      <Msg s={s} /><Codes codes={s.codes} />
    </form>
  );
}
