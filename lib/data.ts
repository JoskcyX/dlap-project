import { cache } from 'react';
import { db } from './db';
import { Item, Section, SECTION_DEFAULTS, SETTING_DEFAULTS, Settings, TYPES } from './types';

const COLS = `id, type, slug, title, summary, body, image, image_alt, video, link, category, status, period,
  to_char(date,'YYYY-MM-DD') as date, location, value, featured, published, registration, position, form_fields`;

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());
export const niceDate = (d: string | null) => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';

export async function listItems(type: string, includeDrafts = false): Promise<Item[]> {
  const sql = await db();
  const order = type === 'news' || type === 'story' || type === 'publication' || type === 'article' ? 'position, date desc nulls last, id desc'
    : type === 'winner' ? 'category desc, position, id' : type === 'event' ? 'date asc nulls last, position, id' : 'position, id';
  return sql<Item[]>`select ${sql.unsafe(COLS)} from items where type = ${type} and (published or ${includeDrafts}) order by ${sql.unsafe(order)}`;
}
export async function getItem(type: string, slug: string, includeDrafts = false) {
  const sql = await db();
  const [row] = await sql<Item[]>`select ${sql.unsafe(COLS)} from items where type = ${type} and slug = ${slug} and (published or ${includeDrafts})`;
  return row;
}
export async function getItemById(id: number) {
  if (!Number.isSafeInteger(id)) return undefined;
  const sql = await db();
  const [row] = await sql<Item[]>`select ${sql.unsafe(COLS)} from items where id = ${id}`;
  return row;
}
export async function search(q: string) {
  const sql = await db();
  const like = '%' + q.replace(/[\\%_]/g, '\\$&') + '%';
  const types = Object.keys(TYPES).filter((t) => TYPES[t].path);
  return sql<Item[]>`select ${sql.unsafe(COLS)} from items where published and type in ${sql(types)}
    and (title ilike ${like} or summary ilike ${like} or body ilike ${like}) order by updated_at desc limit 40`;
}

export const getSettings = cache(async (): Promise<Settings> => {
  const sql = await db();
  const [row] = await sql`select value from settings where key = 'site'`;
  return { ...SETTING_DEFAULTS, ...(row?.value ?? {}) };
});

export async function getSections(): Promise<Section[]> {
  const sql = await db();
  const [row] = await sql`select value from settings where key = 'sections'`;
  const custom = (await listItems('section')).map((i) => 'custom:' + i.id);
  const saved: Section[] = row?.value ?? [];
  const keys = [...Object.keys(SECTION_DEFAULTS), ...custom];
  const out = saved.filter((s) => keys.includes(s.key));
  for (const key of keys) if (!out.some((s) => s.key === key)) {
    // A newly available section slots in before Partners rather than at the very bottom
    const at = key === 'member' ? out.findIndex((s) => s.key === 'partner') : -1;
    if (at >= 0) out.splice(at, 0, { key, visible: true }); else out.push({ key, visible: true });
  }
  return out;
}
export const menuPages = cache(async () => (await listItems('page')).filter((p) => p.featured));
