'use client';
import { useActionState, useState } from 'react';
import { upload } from '@vercel/blob/client';
import { itemAction, deleteRecord, login, verifyCode, saveItem, saveSections, saveSettings, type State } from '@/app/actions';
import { DEFAULT_QUESTIONS, FIELD_TYPES, Field, FormField, Item, Section, SECTION_DEFAULTS, Settings, TYPES } from '@/lib/types';

const Msg = ({ s }: { s: State }) => <p role="status" className={s.error ? 'error' : 'ok'}>{s.error || s.ok}</p>;

const MIME: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };

function Media({ field, initial, blob, busy }: { field: Field; initial: string; blob: boolean; busy: (n: number) => void }) {
  const [url, setUrl] = useState(initial);
  const [note, setNote] = useState('');
  const accept = field.kind === 'video' ? 'video/mp4,video/webm' : field.kind === 'file' ? 'application/pdf' : 'image/jpeg,image/png,image/webp';
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    // Windows and some phones report no type, so fall back to the file extension
    const ext = picked.name.split('.').pop()?.toLowerCase() ?? '';
    const type = accept.split(',').includes(picked.type) ? picked.type : MIME[ext];
    if (!type || !accept.split(',').includes(type)) {
      const allowed = field.kind === 'video' ? 'an MP4 or WebM video' : field.kind === 'file' ? 'a PDF' : 'a JPG, PNG or WebP image';
      setNote(`“${picked.name}” is not a supported format. Choose ${allowed}. Renaming the file does not convert it.`);
      e.target.value = '';
      return;
    }
    const file = new File([picked], picked.name, { type });
    busy(1); setNote('Uploading… keep this page open.');
    try {
      if (blob) {
        const r = await upload(file.name, file, { access: 'public', handleUploadUrl: '/api/upload', contentType: type, multipart: file.size > 20e6,
          onUploadProgress: (p) => setNote(`Uploading… ${Math.round(p.percentage)}%`) });
        setUrl(r.url);
      } else {
        const body = new FormData(); body.set('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        setUrl(json.url);
      }
      setNote('Uploaded. Press Save to keep it.');
    } catch (err) { setNote('Upload failed: ' + (err as Error).message); }
    busy(-1); e.target.value = '';
  }
  return (
    <fieldset>
      <legend>{field.label}{field.required && ' *'}</legend>
      {url && field.kind === 'video' && <video src={url} controls muted playsInline className="preview" />}
      {url && field.kind === 'image' && <img src={url} alt="Current selection" className="preview" />}
      {url && field.kind === 'file' && <a href={url} target="_blank" rel="noopener noreferrer">Open current document</a>}
      <label>Upload a file<input type="file" accept={accept} onChange={pick} /></label>
      <label>Or paste a link<input name={field.name} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></label>
      {url && <button type="button" className="link" onClick={() => setUrl('')}>Remove</button>}
      {field.help && <small>{field.help}</small>}
      <p role="status" className="ok">{note}</p>
    </fieldset>
  );
}

function Questions({ initial }: { initial: FormField[] }) {
  const [rows, setRows] = useState<FormField[]>(initial);
  const set = (i: number, p: Partial<FormField>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const move = (i: number, d: number) => { const n = [...rows], j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; setRows(n); };
  return (
    <fieldset>
      <legend>Registration form questions</legend>
      <small>Name, email and consent are always asked. Add whatever else this event needs. Each event has its own list.</small>
      <input type="hidden" name="form_fields" value={JSON.stringify(rows)} />
      {rows.map((r, i) => (
        <fieldset key={r.id}>
          <legend>Question {i + 1}</legend>
          <label>Wording<input value={r.label} onChange={(e) => set(i, { label: e.target.value })} /></label>
          <label>Answer type<select value={r.type} onChange={(e) => set(i, { type: e.target.value as FormField['type'] })}>
            {Object.entries(FIELD_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          {r.type === 'choice' && <label>Options (one per line)<textarea rows={3} value={r.options.join('\n')} onChange={(e) => set(i, { options: e.target.value.split('\n') })} /></label>}
          <div className="inline">
            <label className="check"><input type="checkbox" checked={r.required} onChange={(e) => set(i, { required: e.target.checked })} /> Required</label>
            <button type="button" className="link" disabled={i === 0} onClick={() => move(i, -1)}>Move up</button>
            <button type="button" className="link" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>Move down</button>
            <button type="button" className="link danger" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
          </div>
        </fieldset>
      ))}
      <div className="inline">
        <button type="button" className="btn alt" disabled={rows.length >= 15} onClick={() => setRows([...rows, { id: 'q' + Date.now().toString(36), label: '', type: 'text', required: false, options: [] }])}>Add a question</button>
        {rows.length > 0 && <button type="button" className="link" onClick={() => setRows([])}>Ask only name and email</button>}
      </div>
    </fieldset>
  );
}

export function ItemForm({ type, item, blob, saved }: { type: string; item?: Item; blob: boolean; saved?: boolean }) {
  const [s, action, pending] = useActionState(saveItem.bind(null, type, item?.id ?? null), saved ? { ok: 'Saved.' } : {});
  const [uploads, setUploads] = useState(0);
  const [v, setV] = useState<Record<string, string | boolean>>(() => {
    const init: Record<string, string | boolean> = { published: item?.published ?? false, position: String(item?.position ?? 0) };
    for (const f of TYPES[type].fields) {
      if (f.kind === 'formfields') continue;
      const cur = item?.[f.name as keyof Item];
      init[f.name] = f.kind === 'check' ? Boolean(cur) : String(cur ?? (f.name === 'status' ? 'current' : ''));
    }
    return init;
  });
  // Controlled inputs, so a validation error never wipes what was typed
  const text = (name: string) => ({ name, value: String(v[name] ?? ''), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [name]: e.target.value }) });
  const check = (name: string) => ({ name, type: 'checkbox', checked: Boolean(v[name]), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [name]: e.target.checked }) });
  return (
    <form action={action} className="form wide">
      {TYPES[type].fields.map((f) => {
        if (f.kind === 'image' || f.kind === 'video' || f.kind === 'file')
          return <Media key={f.name} field={f} initial={String(v[f.name])} blob={blob} busy={(n) => setUploads((u) => u + n)} />;
        if (f.kind === 'formfields') return <Questions key={f.name} initial={item ? item.form_fields : DEFAULT_QUESTIONS} />;
        if (f.kind === 'check') return <label key={f.name} className="check"><input {...check(f.name)} /> {f.label}</label>;
        return (
          <label key={f.name}>{f.label}{f.required && ' *'}
            {f.kind === 'area' ? <textarea {...text(f.name)} rows={f.name === 'body' ? 12 : 3} />
              : f.kind === 'select' ? <select {...text(f.name)}><option value="">Choose…</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
              : <input {...text(f.name)} type={f.kind === 'date' ? 'date' : 'text'} />}
            {f.help && <small>{f.help}</small>}
          </label>
        );
      })}
      <label>Display order<input {...text('position')} type="number" /></label>
      <label className="check"><input {...check('published')} /> Published (visible on the website)</label>
      <button className="btn" disabled={pending || uploads > 0}>{uploads ? 'Waiting for upload…' : pending ? 'Saving…' : 'Save'}</button>
      <Msg s={s} />
    </form>
  );
}

export function DeleteButton({ id, table }: { id: number; table?: 'messages' | 'registrations' | 'subscribers' }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <button type="button" className="link danger" onClick={() => setSure(true)}>Delete</button>;
  return (
    <form action={table ? deleteRecord : itemAction} className="inline">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name={table ? 'table' : 'op'} value={table ?? 'delete'} />
      <button className="link danger">Yes, delete</button>
      <button type="button" className="link" onClick={() => setSure(false)}>Cancel</button>
    </form>
  );
}

export function LoginForm() {
  const [s, action, busy] = useActionState(login, {});
  const [c, codeAction, checking] = useActionState(verifyCode, {});
  const showCode = s.step === 'code' && !(c.error && c.step === undefined); // the code step is dropped if it times out
  if (showCode)
    return (
      <form action={codeAction} className="form">
        <p>Open your authenticator app and enter the 6-digit code for DLAP Admin. You can also use one of your recovery codes.</p>
        <label>Authentication code<input name="code" inputMode="text" autoComplete="one-time-code" autoFocus required maxLength={30} /></label>
        <button className="btn" disabled={checking}>{checking ? 'Checking…' : 'Verify and sign in'}</button>
        <Msg s={c} />
      </form>
    );
  return (
    <form action={action} className="form">
      <label>Email<input name="email" type="email" required autoComplete="username" /></label>
      <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
      <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <Msg s={s.step ? c : s} />
    </form>
  );
}

const LABELS: Record<keyof Settings, string> = {
  hero_title: 'Hero headline (used when there is no video)', hero_text: 'Hero description (used when there is no video)', hero_button: 'First button text', hero_button_link: 'First button link',
  hero_button2: 'Second button text', hero_button2_link: 'Second button link', report_button: 'Report button text (leave empty to hide it)', contact_email: 'Contact email', contact_phone: 'Contact phone',
  contact_address: 'Address', facebook: 'Facebook link', x: 'X (Twitter) link', instagram: 'Instagram link', linkedin: 'LinkedIn link', youtube: 'YouTube link', footer_text: 'Footer text',
};
export function SettingsForm({ settings }: { settings: Settings }) {
  const [s, action, busy] = useActionState(saveSettings, {});
  const [v, setV] = useState(settings);
  return (
    <form action={action} className="form wide">
      {(Object.keys(LABELS) as (keyof Settings)[]).map((k) => (
        <label key={k}>{LABELS[k]}
          {k === 'hero_text' || k === 'footer_text'
            ? <textarea name={k} rows={3} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
            : <input name={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
        </label>
      ))}
      <button className="btn" disabled={busy}>Save</button>
      <Msg s={s} />
    </form>
  );
}

export function SectionsForm({ sections, names }: { sections: Section[]; names: Record<string, string> }) {
  const [s, action, busy] = useActionState(saveSections, {});
  const [rows, setRows] = useState(() => sections.map((x) => ({ ...x, heading: x.heading || SECTION_DEFAULTS[x.key]?.heading || '', intro: x.intro ?? SECTION_DEFAULTS[x.key]?.intro ?? '' })));
  const set = (i: number, p: Partial<Section>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } as (typeof rows)[number] : r)));
  const move = (i: number, d: number) => {
    const n = [...rows], j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]]; setRows(n);
  };
  return (
    <form action={action} className="form wide">
      {rows.map((r, i) => (
        <fieldset key={r.key}>
          <legend>{i + 1}. {names[r.key]}</legend>
          <input type="hidden" name={`o_${r.key}`} value={i + 1} />
          <div className="inline">
            <label className="check"><input type="checkbox" name={`v_${r.key}`} checked={r.visible} onChange={(e) => set(i, { visible: e.target.checked })} /> Show on homepage</label>
            <button type="button" className="link" onClick={() => move(i, -1)} disabled={i === 0}>Move up</button>
            <button type="button" className="link" onClick={() => move(i, 1)} disabled={i === rows.length - 1}>Move down</button>
          </div>
          {!r.key.startsWith('custom:') && <>
            <label>Heading<input name={`h_${r.key}`} value={r.heading} onChange={(e) => set(i, { heading: e.target.value })} /></label>
            {r.key !== 'stat' && <label>Introduction<textarea name={`i_${r.key}`} rows={2} value={r.intro} onChange={(e) => set(i, { intro: e.target.value })} /></label>}
          </>}
        </fieldset>
      ))}
      <button className="btn" disabled={busy}>Save layout</button>
      <Msg s={s} />
    </form>
  );
}
