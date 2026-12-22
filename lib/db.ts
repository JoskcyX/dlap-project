import postgres from 'postgres';

const g = globalThis as unknown as { sql?: ReturnType<typeof postgres>; ready?: Promise<void> };

function client() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  // Neon adds channel_binding, which this driver would wrongly forward to the server
  const clean = new URL(url);
  clean.searchParams.delete('channel_binding');
  // prepare:false keeps this compatible with pooled connections (Neon, PgBouncer)
  return (g.sql ??= postgres(clean.toString(), { max: 3, prepare: false, onnotice: () => {} }));
}

/** Creates tables and starter content the first time the app runs. */
async function setup() {
  const sql = client();
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(727001)`;
    await tx`create table if not exists items (
      id serial primary key, type text not null, slug text not null, title text not null,
      summary text not null default '', body text not null default '', image text not null default '', image_alt text not null default '',
      video text not null default '', link text not null default '', category text not null default '', status text not null default '',
      period text not null default '', date date, location text not null default '', value text not null default '',
      featured boolean not null default false, published boolean not null default false, registration boolean not null default false,
      position int not null default 0, updated_at timestamptz not null default now(), unique (type, slug))`;
    await tx`create table if not exists settings (key text primary key, value jsonb not null)`;
    await tx`create table if not exists registrations (
      id serial primary key, event_id int not null references items(id) on delete cascade, name text not null, email text not null,
      phone text not null default '', organisation text not null default '', needs text not null default '',
      created_at timestamptz not null default now(), unique (event_id, email))`;
    await tx`create table if not exists messages (
      id serial primary key, name text not null, email text not null, subject text not null default '', message text not null,
      created_at timestamptz not null default now())`;
    await tx`create table if not exists subscribers (
      id serial primary key, email text not null unique, created_at timestamptz not null default now())`;
    await tx`create table if not exists visits (
      id bigserial primary key, created_at timestamptz not null default now(), day date not null default current_date,
      path text not null, visitor text not null, referrer text not null default '', country text not null default '', device text not null default '')`;
    await tx`create index if not exists visits_day_idx on visits (day)`;
    await tx`create table if not exists rate_hits (key text not null, at timestamptz not null default now())`;
    await tx`create index if not exists rate_hits_idx on rate_hits (key, at)`;
    await tx`create table if not exists audit_log (
      id bigserial primary key, at timestamptz not null default now(), event text not null, detail text not null default '', ip text not null default '', ua text not null default '')`;
    await tx`create index if not exists audit_log_idx on audit_log (event, at)`;
    await tx`create table if not exists admin_sessions (
      id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), last_seen timestamptz not null default now(),
      expires_at timestamptz not null, ip text not null default '', ua text not null default '', stamp text not null default '', revoked boolean not null default false)`;
    await tx`create index if not exists visits_visitor_idx on visits (day, visitor)`;
    await tx`alter table items add column if not exists form_fields jsonb not null default '[]'::jsonb`;
    await tx`alter table registrations add column if not exists answers jsonb not null default '[]'::jsonb`;
    const seeded = await tx`insert into settings (key, value) values ('seeded', 'true') on conflict do nothing returning key`;
    if (!seeded.length) return;
    const add = (type: string, slug: string, title: string, summary: string, position: number, body = '', featured = false) =>
      tx`insert into items (type, slug, title, summary, body, position, published, featured)
         values (${type}, ${slug}, ${title}, ${summary}, ${body}, ${position}, true, ${featured})`;
    await add('focus', 'access-to-justice', 'Access to justice', 'Helping persons with disabilities know their rights and use the legal system to enforce them.', 1);
    await add('focus', 'law-and-policy-reform', 'Law and policy reform', 'Pressing for inclusive laws and policies, and for their implementation.', 2);
    await add('focus', 'education-and-work', 'Inclusive education and work', 'Removing barriers to study, employment and professional life.', 3);
    await add('focus', 'research-and-awareness', 'Research and public awareness', 'Producing evidence and challenging the attitudes that exclude people.', 4);
    await add('page', 'about', 'About DLAP', 'Who we are and why our work matters.', 1,
      'The Disability Law Advocacy Project (DLAP) uses law and advocacy to advance the dignity, equality and inclusion of persons with disabilities.\n\nNigeria’s Discrimination Against Persons with Disabilities (Prohibition) Act, 2018 sets out legal protections. Making those protections real in schools, workplaces, courts and public buildings takes sustained work.', true);
  });
}

export async function db() {
  g.ready ??= setup().catch((e) => { g.ready = undefined; throw e; });
  await g.ready;
  return client();
}
