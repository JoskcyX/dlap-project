'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Counts one page view per page opened. No cookies and no personal data are stored.
export default function Track() {
  const path = usePathname();
  useEffect(() => {
    try {
      const body = JSON.stringify({ path, ref: document.referrer });
      if (!(navigator.sendBeacon && navigator.sendBeacon('/api/hit', new Blob([body], { type: 'application/json' }))))
        fetch('/api/hit', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
    } catch { /* never get in the way of the page */ }
  }, [path]);
  return null;
}
