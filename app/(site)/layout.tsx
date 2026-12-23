import Link from 'next/link';
import Access from '@/components/Access';
import Header from '@/components/Header';
import { Newsletter } from '@/components/Forms';
import Track from '@/components/Track';
import { isAdmin } from '@/lib/auth';
import { getSettings, menuPages } from '@/lib/data';

export default async function Site({ children }: { children: React.ReactNode }) {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL)
    return <main className="wrap section"><h1>Almost there</h1><p>Connect a Postgres database and set DATABASE_URL, then redeploy. The README has the steps.</p></main>;
  const [s, pages, admin] = await Promise.all([getSettings(), menuPages(), isAdmin()]);
  const report = '/get-involved?subject=Report%20a%20violation';
  const menu = [
    { label: 'Home', href: '/' },
    { label: 'About us', items: [...pages.map((p) => ({ label: p.title, href: `/pages/${p.slug}` })), { label: 'Leadership and Team', href: '/team' }, { label: 'Partners', href: '/partners' }, { label: 'Gallery', href: '/gallery' }, { label: 'Contact us', href: '/get-involved' }] },
    { label: 'What we do', items: [{ label: 'Focus areas', href: '/focus-areas' }, { label: 'Programmes', href: '/programmes' }, { label: 'Impact stories', href: '/stories' }, { label: 'Hall of Fame', href: '/hall-of-fame' }, { label: 'EBF Moot Competition', href: '/ebf-competition' }] },
    { label: 'Resource hub', href: '/publications' },
    { label: 'News', href: '/news' },
    { label: 'Articles', href: '/articles' },
    { label: 'Events', href: '/events' },
    { label: 'Take action', items: [{ label: 'Partner or volunteer', href: '/get-involved' }, ...(s.report_button ? [{ label: s.report_button, href: report }] : [])] },
    { label: 'Search', href: '/search' },
  ];
  const socials = ([['Facebook', s.facebook], ['X', s.x], ['Instagram', s.instagram], ['LinkedIn', s.linkedin], ['YouTube', s.youtube]] as const).filter(([, u]) => u);
  return (
    <>
      {!admin && <Track />}
      <a className="skip" href="#main">Skip to content</a>
      <Access />
      <Header menu={menu} />
      <main id="main">{children}</main>
      <footer>
        <div className="wrap cols">
          <div>
            <p className="fname">Disability Law Advocacy Project</p><p>{s.footer_text}</p>
            {s.contact_address && <p className="pre">{s.contact_address}</p>}
            {s.contact_email && <p><a href={`mailto:${s.contact_email}`}>{s.contact_email}</a></p>}
            {s.contact_phone && <p>{s.contact_phone}</p>}
            {socials.length > 0 && <p>{socials.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noopener noreferrer" className="social">{n}</a>)}</p>}
          </div>
          <div><p className="fname">About us</p><ul>
            <li><Link href="/pages/about">About DLAP</Link></li><li><Link href="/focus-areas">What we do</Link></li><li><Link href="/team">Leadership and Team</Link></li><li><Link href="/partners">Partners</Link></li><li><Link href="/get-involved">Contact us</Link></li>
          </ul></div>
          <div><p className="fname">Quick links</p><ul>
            <li><Link href="/publications">Resource hub</Link></li><li><Link href="/news">News</Link></li><li><Link href="/events">Events</Link></li><li><Link href="/stories">Impact stories</Link></li>
          </ul></div>
          <div><p className="fname">Stay informed</p><Newsletter />
            {s.report_button && <p><Link className="btn ghost" href={report}>{s.report_button}</Link></p>}</div>
        </div>
        <p className="wrap legal">© {new Date().getFullYear()} DLAP. All rights reserved.</p>
      </footer>
    </>
  );
}
