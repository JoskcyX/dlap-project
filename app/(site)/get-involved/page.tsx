import { ContactForm } from '@/components/Forms';

export const metadata = { title: 'Take action' };
export default async function Involved({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const subject = (await searchParams).subject;
  const report = subject === 'Report a violation';
  return (
    <>
      <div className="pagehead"><div className="wrap"><h1>{report ? 'Report a violation' : 'Take action'}</h1>
        <p>{report ? 'Tell us what happened. Share only what you are comfortable sharing. If you are in immediate danger, contact the emergency services first.' : 'Partner with us, support our programmes, volunteer or ask a question.'}</p></div></div>
      <div className="wrap section article"><ContactForm key={subject} subject={subject} /></div>
    </>
  );
}
