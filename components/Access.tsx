'use client';
import { useEffect, useState } from 'react';

const SIZES = [100, 115, 130, 150];

export default function Access() {
  const [size, setSize] = useState(0);
  const [high, setHigh] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest('.access')) setOpen(false);
    };
    document.addEventListener('click', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', close); };
  }, []);
  useEffect(() => {
    try {
      const s = Number(localStorage.getItem('a11y-size'));
      if (SIZES[s]) setSize(s);
      setHigh(localStorage.getItem('a11y-contrast') === 'high');
    } catch {}
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = size ? SIZES[size] + '%' : '';
    root.toggleAttribute('data-contrast', high);
  }, [size, high]);
  const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
  const resize = (n: number) => { setSize(n); save('a11y-size', String(n)); };
  return (
    <div className="access">
      <button className="access-toggle" aria-expanded={open} aria-controls="access-panel" aria-label="Accessibility options" title="Accessibility options" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="4.5" r="1.8" /><path d="M4 8.5l8 1.5 8-1.5M12 10v4.5M8.5 21l3.5-6.5 3.5 6.5" /></svg>
      </button>
      <div id="access-panel" className="access-panel" hidden={!open}>
        <p>Text size: <span role="status">{SIZES[size]}%</span></p>
        <div className="access-row">
          <button onClick={() => resize(Math.max(0, size - 1))} disabled={size === 0} aria-label="Decrease text size">A−</button>
          <button onClick={() => resize(Math.min(SIZES.length - 1, size + 1))} disabled={size === SIZES.length - 1} aria-label="Increase text size">A+</button>
        </div>
        <button aria-pressed={high} onClick={() => { setHigh(!high); save('a11y-contrast', high ? '' : 'high'); }}>High contrast</button>
      </div>
    </div>
  );
}
