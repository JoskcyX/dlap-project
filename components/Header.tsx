'use client';
import Access from './Access';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type Menu = { label: string; href?: string; items?: { label: string; href: string }[] }[];

export default function Header({ menu }: { menu: Menu }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [drop, setDrop] = useState('');
  useEffect(() => { setOpen(false); setDrop(''); }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest('.drop')) setDrop('');
    };
    document.addEventListener('click', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', close); };
  }, []);
  return (
    <header className="top">
      <div className="wrap bar">
        <Link href="/" className="logo"><img src="/logo.webp" alt="DLAP home" /></Link>
        <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
        <nav id="nav" aria-label="Main" className={open ? 'open' : ''}>
          <ul>
            {menu.map((m) => m.items ? (
              <li className="drop" key={m.label}>
                <button aria-expanded={drop === m.label} onClick={() => setDrop(drop === m.label ? '' : m.label)}>{m.label}<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
                {drop === m.label && <ul>{m.items.map((i) => <li key={i.href}><Link href={i.href} onClick={() => { setDrop(''); setOpen(false); }}>{i.label}</Link></li>)}</ul>}
              </li>
            ) : <li key={m.label}><Link href={m.href!} aria-current={path === m.href ? 'page' : undefined} onClick={() => setOpen(false)}>{m.label}</Link></li>)}
          </ul>
        </nav>
        <Access />
      </div>
    </header>
  );
}
