'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { startSession, endSession, requireAdmin, startPending, hasPending, clearPending, currentSessionId } from '@/lib/auth';
import { audit, checkLogin, checkPassword, clientIp, getTotp, hashCode, loginLocked, newRecoveryCodes, newSecret, rateLimit, saveTotp, seal, unseal, verifyTotp } from '@/lib/security';
import { getItemById, getSections, today } from '@/lib/data';
import { FIELD_TYPES, FormField, SETTING_DEFAULTS, TYPES } from '@/lib/types';

export type State = { ok?: string; error?: string; step?: 'code'; codes?: string[] };
const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
const safeUrl = (u: string) => (u === '' || /^https?:\/\//i.test(u) || /^\/(?!\/)/.test(u) ? u : '');
const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const LOCKED = 'Too many attempts. Sign-in is paused for 15 minutes.';
const wrong = () => new Promise((r) => setTimeout(r, 1200));

export async function login(_: State, f: FormData): Promise<State> {
  if (!process.env.ADMIN_EMAIL || !(process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD_HASH)) return { error: 'Admin sign-in is not set up. Add ADMIN_EMAIL and ADMIN_PASSWORD in your hosting settings.' };
  const ip = await clientIp();
  if (await loginLocked(ip)) { await audit('login_blocked', 'Locked out'); return { error: LOCKED }; }
  const email = str(f, 'email', 200);
  if (!checkLogin(email, String(f.get('password') ?? '').slice(0, 500))) {
    await audit('login_failed', 'Wrong email or password');
    await wrong();
    return { error: 'That email and password do not match.' };
  }
  const totp = await getTotp();
  if (totp?.enabled) { await startPending(); return { step: 'code' }; }
  await startSession();
  await audit('login_ok', 'Signed in');
  redirect('/admin');
}

export async function verifyCode(_: State, f: FormData): Promise<State> {
  const ip = await clientIp();
  if (await loginLocked(ip)) { await audit('login_blocked', 'Locked out at code step'); return { error: LOCKED }; }
  if (!(await hasPending())) return { error: 'That took too long. Enter your password again.', step: undefined };
  const totp = await getTotp();
  if (!totp?.enabled) return { error: 'Enter your password again.' };
  const code = str(f, 'code', 30);
  const step = verifyTotp(unseal(totp.secret), code, totp.last);
  let used = false;
  if (step) await saveTotp({ ...totp, last: step });
  else {
    const h = hashCode(code);
    if (code.replace(/[^a-z0-9]/gi, '').length >= 8 && totp.recovery.includes(h)) {
      await saveTotp({ ...totp, recovery: totp.recovery.filter((x) => x !== h) });
      used = true;
    } else {
      await audit('login_failed', 'Wrong authentication code');
      await wrong();
      return { error: 'That code is not right. Codes change every 30 seconds.', step: 'code' };
    }
  }
  await clearPending();
  await startSession();
  await audit('login_ok', used ? 'Signed in with a recovery code' : 'Signed in with two-step verification');
  redirect('/admin');
}

export async function logout() { await audit('logout'); await endSession(); redirect('/admin/login'); }

/* ----- Account security ----- */
export async function startTwoStep(): Promise<void> {
  await requireAdmin();
  const cur = await getTotp();
  if (cur?.enabled) return;
  await saveTotp({ secret: seal(newSecret()), enabled: false, recovery: [], last: 0 });
  revalidatePath('/admin/security');
}
export async function confirmTwoStep(_: State, f: FormData): Promise<State> {
  await requireAdmin();
  const cur = await getTotp();
  if (!cur || cur.enabled) return { error: 'Start the setup again.' };
  const step = verifyTotp(unseal(cur.secret), str(f, 'code', 20), 0);
  if (!step) return { error: 'That code is not right. Check that your phone’s clock is correct and try the next code.' };
  const { codes, hashes } = newRecoveryCodes();
  await saveTotp({ ...cur, enabled: true, recovery: hashes, last: step });
  await audit('2fa_enabled', 'Two-step verification turned on');
  return { ok: 'Two-step verification is on. Save these recovery codes now. They are shown only once.', codes };
}
export async function disableTwoStep(_: State, f: FormData): Promise<State> {
  await requireAdmin();
  if (!(await rateLimit('reauth:' + (await clientIp()), 5, 900))) return { error: LOCKED };
  if (!checkPassword(String(f.get('password') ?? '').slice(0, 500))) { await audit('reauth_failed', 'Wrong password when turning off two-step'); await wrong(); return { error: 'Wrong password.' }; }
  await saveTotp(null);
  await audit('2fa_disabled', 'Two-step verification turned off');
  revalidatePath('/admin/security');
  return { ok: 'Two-step verification is off.' };
}
export async function newCodes(_: State, f: FormData): Promise<State> {
  await requireAdmin();
  const cur = await getTotp();
  if (!cur?.enabled) return { error: 'Turn on two-step verification first.' };
  if (!(await rateLimit('reauth:' + (await clientIp()), 5, 900))) return { error: LOCKED };
  if (!checkPassword(String(f.get('password') ?? '').slice(0, 500))) { await wrong(); return { error: 'Wrong password.' }; }
  const { codes, hashes } = newRecoveryCodes();
  await saveTotp({ ...cur, recovery: hashes });
  await audit('2fa_codes', 'New recovery codes created');
  return { ok: 'New recovery codes. The old ones no longer work.', codes };
}
export async function endOtherSessions(): Promise<void> {
  await requireAdmin();
  const sid = await currentSessionId();
  const sql = await db();
  await sql`update admin_sessions set revoked = true where not revoked and id <> ${sid}`;
  await audit('sessions_ended', 'Signed out all other devices');
  revalidatePath('/admin/security');
}

export async function saveItem(type: string, id: number | null, _: State, f: FormData): Promise<State> {
  await requireAdmin();
  const def = TYPES[type];
  if (!def) return { error: 'Unknown content type.' };
  const row: Record<string, unknown> = {};
  let questions: FormField[] | null = null;
  for (const field of def.fields) {
    const k = field.name;
    if (field.kind === 'formfields') {
      try {
        const raw = JSON.parse(String(f.get(k) ?? '[]'));
        if (!Array.isArray(raw) || raw.length > 15) return { error: 'A registration form can have up to 15 questions.' };
        questions = raw.map((q: Partial<FormField>, n: number) => {
          const label = String(q.label ?? '').trim().slice(0, 200);
          const type = (q.type && q.type in FIELD_TYPES ? q.type : 'text') as FormField['type'];
          const options = type === 'choice' ? [...new Set((q.options ?? []).map((o) => String(o).trim().slice(0, 100)).filter(Boolean))].slice(0, 20) : [];
          if (!label) throw new Error(`Question ${n + 1} needs wording.`);
          if (type === 'choice' && options.length < 2) throw new Error(`“${label}” needs at least two options.`);
          return { id: /^[a-z0-9]{1,24}$/.test(String(q.id)) ? String(q.id) : 'q' + n + Math.random().toString(36).slice(2, 6), label, type, required: Boolean(q.required), options };
        });
      } catch (e) { return { error: e instanceof Error && e.message !== 'Unexpected end of JSON input' && !e.message.includes('JSON') ? e.message : 'The question list could not be read. Reload the page and try again.' }; }
      continue;
    }
    if (field.kind === 'check') { row[k] = f.get(k) === 'on'; continue; }
    let v = str(f, k, k === 'body' ? 40000 : 2000);
    if (field.required && !v) return { error: `“${field.label}” is required.` };
    if (['image', 'video', 'file'].includes(field.kind ?? '') || k === 'link') {
      if (v && !safeUrl(v)) return { error: `“${field.label}” must start with https://` };
    }
    if (field.options && v && !field.options.includes(v)) return { error: `Choose a valid ${field.label.toLowerCase()}.` };
    row[k] = k === 'date' ? v || null : v;
  }
  row.published = f.get('published') === 'on';
  row.position = Number.parseInt(str(f, 'position'), 10) || 0;
  if (type === 'slide' && row.published && !row.video && !row.image) return { error: 'Upload a video or an image before publishing, or untick “Published” to keep a draft.' };
  const sql = await db();
  if (id) {
    await sql`update items set ${sql(row)}, updated_at = now() where id = ${id} and type = ${type}`;
    if (questions) await sql`update items set form_fields = ${sql.json(questions)} where id = ${id}`;
    await audit('content_edited', `${type}: ${String(row.title).slice(0, 80)}`);
  } else {
    const base = String(row.title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || type;
    let slug = base;
    for (let n = 2; (await sql`select 1 from items where type = ${type} and slug = ${slug}`).length; n++) slug = `${base}-${n}`;
    const [created] = await sql`insert into items ${sql({ ...row, type, slug })} returning id`;
    if (questions) await sql`update items set form_fields = ${sql.json(questions)} where id = ${created.id}`;
    await audit('content_created', `${type}: ${String(row.title).slice(0, 80)}`);
    revalidatePath('/', 'layout');
    redirect(`/admin/content/${type}/${created.id}?saved=1`);
  }
  revalidatePath('/', 'layout');
  return { ok: row.published ? 'Saved and live on the website.' : 'Saved as a draft. Visitors cannot see it.' };
}

export async function itemAction(f: FormData) {
  await requireAdmin();
  const item = await getItemById(Number(f.get('id')));
  if (!item) return;
  const sql = await db();
  const op = f.get('op');
  if (op === 'delete') { await sql`delete from items where id = ${item.id}`; await audit('content_deleted', `${item.type}: ${item.title.slice(0, 80)}`); }
  if (op === 'toggle') {
    if (item.type === 'slide' && !item.published && !item.video && !item.image) redirect(`/admin/content/slide/${item.id}`);
    await sql`update items set published = ${!item.published} where id = ${item.id}`;
  }
  if (op === 'up' || op === 'down') {
    const rows = await sql<{ id: number }[]>`select id from items where type = ${item.type} order by position, id`;
    const ids = rows.map((r) => r.id), i = ids.indexOf(item.id), j = op === 'up' ? i - 1 : i + 1;
    if (j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
    await sql.begin(async (tx) => { for (const [n, id] of ids.entries()) await tx`update items set position = ${n + 1} where id = ${id}`; });
  }
  revalidatePath('/', 'layout');
  if (op === 'delete') redirect(`/admin/content/${item.type}`);
}

export async function saveSettings(_: State, f: FormData): Promise<State> {
  await requireAdmin();
  const value: Record<string, string> = {};
  for (const k of Object.keys(SETTING_DEFAULTS)) {
    let v = str(f, k, 1000);
    if (/_link$|^(facebook|x|instagram|linkedin|youtube)$/.test(k)) {
      if (v && !safeUrl(v)) return { error: `Links must start with https:// or /. Check “${k}”.` };
    }
    value[k] = v;
  }
  const sql = await db();
  await sql`insert into settings (key, value) values ('site', ${sql.json(value)}) on conflict (key) do update set value = excluded.value`;
  await audit('settings_saved', 'Site details changed');
  revalidatePath('/', 'layout');
  return { ok: 'Saved. The website is updated.' };
}

export async function saveSections(_: State, f: FormData): Promise<State> {
  await requireAdmin();
  const current = await getSections();
  const value = current.map((s, i) => ({
    s: { key: s.key, visible: f.get(`v_${s.key}`) === 'on', heading: str(f, `h_${s.key}`), intro: str(f, `i_${s.key}`, 1000) },
    order: Number.parseInt(str(f, `o_${s.key}`), 10) || i + 1,
  })).sort((a, b) => a.order - b.order).map((x) => x.s);
  const sql = await db();
  await sql`insert into settings (key, value) values ('sections', ${sql.json(value)}) on conflict (key) do update set value = excluded.value`;
  await audit('layout_saved', 'Homepage layout changed');
  revalidatePath('/', 'layout');
  return { ok: 'Homepage layout saved.' };
}

export async function register(eventId: number, _: State, f: FormData): Promise<State> {
  if (f.get('company')) return { ok: 'Thank you.' }; // spam trap
  if (!(await rateLimit('register:' + (await clientIp()), 10, 3600))) return { error: 'Too many registrations from this connection. Please try again later.' };
  const name = str(f, 'name', 120), email = str(f, 'email', 160).toLowerCase();
  if (!name || !isEmail(email)) return { error: 'Enter your name and a valid email address.' };
  if (f.get('consent') !== 'on') return { error: 'Tick the consent box so we can keep your details for this event.' };
  const ev = await getItemById(eventId);
  if (!ev || ev.type !== 'event' || !ev.published || !ev.registration || (ev.date && ev.date < today())) return { error: 'Registration for this event is closed.' };
  const answers: { label: string; value: string }[] = [];
  for (const q of ev.form_fields ?? []) {
    const key = 'f_' + q.id;
    const value = q.type === 'checkbox' ? (f.get(key) === 'on' ? 'Yes' : '') : str(f, key, q.type === 'long' ? 2000 : 300);
    if (q.required && !value) return { error: `“${q.label}” is required.` };
    if (q.type === 'choice' && value && !q.options.includes(value)) return { error: `Choose one of the options for “${q.label}”.` };
    if (value) answers.push({ label: q.label, value });
  }
  const sql = await db();
  await sql`insert into registrations (event_id, name, email, answers)
    values (${eventId}, ${name}, ${email}, ${sql.json(answers)})
    on conflict (event_id, email) do nothing`;
  return { ok: `Your registration for “${ev.title}” has been received.` };
}

export async function sendMessage(_: State, f: FormData): Promise<State> {
  if (f.get('company')) return { ok: 'Thank you.' };
  if (!(await rateLimit('message:' + (await clientIp()), 5, 3600))) return { error: 'You have sent several messages already. Please try again later.' };
  const name = str(f, 'name', 120), email = str(f, 'email', 160), message = str(f, 'message', 4000);
  if (!name || !isEmail(email) || !message) return { error: 'Enter your name, a valid email address and a message.' };
  const sql = await db();
  const [{ n }] = await sql`select count(*)::int as n from messages where created_at > now() - interval '1 hour'`;
  if (n > 100) return { error: 'We are receiving too many messages. Please try again later.' };
  await sql`insert into messages (name, email, subject, message) values (${name}, ${email}, ${str(f, 'subject', 160)}, ${message})`;
  return { ok: 'Your message has been received.' };
}

export async function subscribe(_: State, f: FormData): Promise<State> {
  if (f.get('company')) return { ok: 'Thank you.' };
  if (!(await rateLimit('subscribe:' + (await clientIp()), 8, 3600))) return { error: 'Too many attempts. Please try again later.' };
  const email = str(f, 'email', 160).toLowerCase();
  if (!isEmail(email)) return { error: 'Enter a valid email address.' };
  if (f.get('consent') !== 'on') return { error: 'Tick the box to agree to receive emails.' };
  const sql = await db();
  await sql`insert into subscribers (email) values (${email}) on conflict (email) do nothing`;
  return { ok: 'Thank you. Your email address has been added.' };
}

// Placeholder entries so the layout can be reviewed before real content exists
export async function sampleContent(f: FormData) {
  await requireAdmin();
  await audit('samples', f.get('op') === 'remove' ? 'Removed sample content' : 'Added sample content');
  const sql = await db();
  if (f.get('op') === 'remove') {
    await sql`delete from items where slug like 'sample-%'`;
  } else {
    const text = 'This is sample text to show the layout. Replace it with real DLAP content or remove all samples from the dashboard.';
    const sets: [string, string, number, Record<string, string | boolean>?][] = [
      ['news', 'Sample news headline', 5, { category: 'Update' }], ['story', 'Sample impact story', 3], ['publication', 'Sample policy brief', 4, { category: 'Policy brief' }],
      ['programme', 'Sample programme', 3], ['event', 'Sample event', 1, { location: 'Venue to be confirmed', period: '10:00 – 13:00 WAT', registration: true }],
      ['member', 'Sample person', 6, { category: 'Management', summary: 'Position title' }],
      ['partner', 'Sample partner', 5, { category: 'Civil Society Organisations', status: 'current' }],
    ];
    for (const [type, title, count, extra] of sets)
      for (let n = 1; n <= count; n++)
        await sql`insert into items ${sql({ type, slug: `sample-${n}`, title: `${title} ${n}`, summary: type === 'partner' ? 'Sample entry, not a real partnership.' : text,
          body: text, published: true, position: 100 + n, date: type === 'event' ? '2027-03-18' : type === 'partner' || type === 'member' ? null : today(), ...extra })} on conflict (type, slug) do nothing`;
  }
  revalidatePath('/', 'layout');
}

export async function deleteRecord(f: FormData) {
  await requireAdmin();
  const sql = await db();
  const id = Number(f.get('id'));
  if (!Number.isSafeInteger(id)) return;
  if (f.get('table') === 'subscribers') await sql`delete from subscribers where id = ${id}`;
  else if (f.get('table') === 'messages') await sql`delete from messages where id = ${id}`;
  else await sql`delete from registrations where id = ${id}`;
  await audit('record_deleted', `${f.get('table') === 'subscribers' || f.get('table') === 'messages' ? f.get('table') : 'registrations'} #${id}`);
  revalidatePath('/admin', 'layout');
}
