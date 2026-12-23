'use client';
import { useEffect, useState } from 'react';

const SIZES = [100, 115, 130, 150];

export default function Access() {
  const [size, setSize] = useState(0);
  const [high, setHigh] = useState(false);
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
    <div className="access" role="group" aria-label="Display options">
      <button onClick={() => resize(Math.max(0, size - 1))} disabled={size === 0} aria-label="Decrease text size">A−</button>
      <button onClick={() => resize(Math.min(SIZES.length - 1, size + 1))} disabled={size === SIZES.length - 1} aria-label="Increase text size">A+</button>
      <button aria-pressed={high} onClick={() => { setHigh(!high); save('a11y-contrast', high ? '' : 'high'); }}>High contrast</button>
      <span className="sr" role="status">Text size {SIZES[size]}%</span>
    </div>
  );
}
