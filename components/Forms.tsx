'use client';
import { useActionState } from 'react';
import type { FormField } from '@/lib/types';
import { register, sendMessage, subscribe, type State } from '@/app/actions';

const Msg = ({ s }: { s: State }) => <p role="status" className={s.error ? 'error' : 'ok'}>{s.error || s.ok}</p>;
const Trap = () => <input name="company" tabIndex={-1} autoComplete="off" className="trap" aria-hidden="true" />;

export function RegisterForm({ eventId, fields }: { eventId: number; fields: FormField[] }) {
  const [s, action, busy] = useActionState(register.bind(null, eventId), {});
  if (s.ok) return <Msg s={s} />;
  return (
    <form action={action} className="form">
      <h2>Register for this event</h2>
      <label>Full name<input name="name" required autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      {fields.map((q) => {
        const name = 'f_' + q.id, label = q.label + (q.required ? '' : ' (optional)');
        if (q.type === 'long') return <label key={q.id}>{label}<textarea name={name} rows={3} required={q.required} /></label>;
        if (q.type === 'choice') return <label key={q.id}>{label}<select name={name} required={q.required} defaultValue=""><option value="">Choose…</option>{q.options.map((o) => <option key={o}>{o}</option>)}</select></label>;
        if (q.type === 'checkbox') return <label key={q.id} className="check"><input type="checkbox" name={name} required={q.required} /> {q.label}</label>;
        return <label key={q.id}>{label}<input name={name} required={q.required} /></label>;
      })}
      <label className="check"><input type="checkbox" name="consent" required /> DLAP may keep these details to organise this event.</label>
      <Trap />
      <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Register'}</button>
      <Msg s={s} />
    </form>
  );
}
export function ContactForm({ subject }: { subject?: string }) {
  const [s, action, busy] = useActionState(sendMessage, {});
  if (s.ok) return <Msg s={s} />;
  return (
    <form action={action} className="form">
      <label>Full name<input name="name" required autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Subject<select name="subject" defaultValue={subject}><option>Partnership</option><option>Report a violation</option><option>Support our work</option><option>Volunteer</option><option>Media enquiry</option><option>Other</option></select></label>
      <label>Message<textarea name="message" rows={6} required /></label>
      <Trap />
      <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
      <Msg s={s} />
    </form>
  );
}
export function Newsletter() {
  const [s, action, busy] = useActionState(subscribe, {});
  if (s.ok) return <Msg s={s} />;
  return (
    <form action={action} className="news-form">
      <div><input name="email" type="email" required autoComplete="email" aria-label="Email address" placeholder="Your email address" /><button className="btn" disabled={busy}>Subscribe</button></div>
      <label className="check"><input type="checkbox" name="consent" required /> I agree to receive emails from DLAP.</label>
      <Trap />
      {s.error && <Msg s={s} />}
    </form>
  );
}
