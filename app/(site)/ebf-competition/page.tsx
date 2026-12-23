import Link from 'next/link';
import { listItems, today } from '@/lib/data';

export const metadata = { title: 'EBF Moot Competition' };
export const dynamic = 'force-dynamic';

export default async function Ebf() {
  const events = (await listItems('event')).filter((e) => /\bEBF\b|moot/i.test(e.title) && (!e.date || e.date >= today()));
  return (
    <section>
      <div className="wrap">
        <h1>EBF National Disability Moot Court Competition</h1>
        <p>The Wahab Egbewole SAN National Disability Rights Moot Court Competition is anchored by the Egbewole Banjo Foundation (EBF). Law students argue cases on the rights of persons with disabilities.</p>
        <h2>Registration</h2>
        {events.length ? <ul>{events.map((e) => <li key={e.id}><Link href={`/events/${e.slug}`}>{e.title}</Link></li>)}</ul>
          : <p>Registration is not open yet. <Link href="/get-involved">Contact us</Link> for updates.</p>}
        <h2>Past results</h2>
        <ul>
          <li>2026: Caleb University (winner), University of Port Harcourt (second), University of Ilorin (third)</li>
          <li>2025: University of Ilorin (winner), Lead City University (runner-up)</li>
          <li>Earlier first edition, sponsored by OSIWA: Imo State University (winner), Ebonyi State University (first runner-up)</li>
        </ul>
        <p><Link href="/hall-of-fame">Visit the Hall of Fame</Link></p>
      </div>
    </section>
  );
}
