import Link from 'next/link';
import { hrefOf } from '@/components/Cards';
import { search } from '@/lib/data';
import { TYPES } from '@/lib/types';

export const metadata = { title: 'Search' };
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = String((await searchParams).q ?? '').trim().slice(0, 100);
  const results = q ? await search(q) : [];
  return (
    <>
      <div className="pagehead"><div className="wrap"><h1>Search</h1></div></div>
      <div className="wrap section article">
        <form action="/search" className="searchbar" role="search">
          <input name="q" defaultValue={q} aria-label="Search the website" placeholder="Search programmes, news, publications…" required />
          <button className="btn">Search</button>
        </form>
        {q && <p role="status">{results.length} result{results.length === 1 ? '' : 's'} for “{q}”</p>}
        <div className="results">{results.map((r) => <Link key={r.id} href={hrefOf(r)}><h3>{r.title}</h3><p>{r.summary}</p><span className="meta">{TYPES[r.type].label}</span></Link>)}</div>
      </div>
    </>
  );
}
