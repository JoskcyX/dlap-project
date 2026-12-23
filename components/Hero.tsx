'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

type Slide = { id: number; title: string; summary: string; video: string; image: string };
type Card = { id: number; href: string; title: string; image: string };
type Props = { slides: Slide[]; title: string; text: string; buttons: { label: string; href: string }[]; news: Card[] };

const IMAGE_SECONDS = 8; // how long each picture stays before the next one dissolves in
const FADE = 1.8; // seconds; keep in step with the CSS transitions

const Arrow = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
);

export default function Hero({ slides, title, text, buttons, news }: Props) {
  const [{ cur, prev }, setShow] = useState({ cur: 0, prev: -1 });
  const [playing, setPlaying] = useState(true); // false for visitors who prefer reduced motion
  const [card, setCard] = useState(0);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const target = useRef(0);
  const count = slides.length;

  // Switch only once the next clip can actually play, so there is never a blank frame
  const go = useCallback((i: number) => {
    if (i === target.current) return;
    target.current = i;
    const v = videos.current[i];
    const swap = () => { if (target.current === i) setShow((s) => ({ cur: i, prev: s.cur })); };
    if (!v) return swap();
    v.currentTime = 0;
    if (v.readyState >= 3) return swap();
    v.preload = 'auto';
    v.addEventListener('canplay', swap, { once: true });
    v.load();
  }, []);

  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false); }, []);

  useEffect(() => {
    const run = (v: HTMLVideoElement | null | undefined) => { if (!v) return; v.muted = true; if (playing) v.play().catch(() => {}); else v.pause(); };
    run(videos.current[cur]);
    run(videos.current[prev]); // the outgoing clip keeps moving while it dissolves
    const stop = setTimeout(() => videos.current.forEach((v, i) => { if (i !== cur) v?.pause(); }), FADE * 1000);
    return () => clearTimeout(stop);
  }, [cur, prev, playing]);

  // Picture slides have no end, so they move on after a set time
  useEffect(() => {
    if (!playing || count < 2 || slides[cur]?.video) return;
    const t = setTimeout(() => go((cur + 1) % count), IMAGE_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [cur, playing, count, slides, go]);

  useEffect(() => {
    if (!playing || news.length < 2) return;
    const t = setInterval(() => setCard((c) => (c + 1) % news.length), 6000);
    return () => clearInterval(t);
  }, [playing, news.length]);

  const texts = count ? slides.map((s) => ({ id: s.id, title: s.title || title, text: s.summary || text })) : [{ id: 0, title, text }];
  const active = news[card] ?? news[0];

  return (
    <div className="hero-frame">
      <section className="hero" aria-roledescription="carousel" aria-label="Persons with disabilities in action">
        {slides.map((s, i) => (
          <div className={'slide' + (i === cur ? ' on' : i === prev ? ' prev' : '')} key={s.id} aria-hidden="true">
            {s.video ? (
              <video ref={(el) => { videos.current[i] = el; }} src={s.video} poster={i === 0 && s.image ? s.image : undefined} muted playsInline loop
                preload={i === cur || i === (cur + 1) % count ? 'auto' : 'metadata'}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  if (count > 1 && i === cur && target.current === cur && v.duration - v.currentTime <= FADE) go((i + 1) % count);
                }} />
            ) : <img src={s.image} alt="" decoding="async" />}
          </div>
        ))}
        <div className="shade" />
        <div className="hero-body">
          <div className="hero-main">
            <div className="stack">
              {texts.map((t, i) => (
                <div className={'words' + (i === cur % texts.length ? ' on' : '')} key={t.id}>
                  <h1>{t.title}</h1>
                  <p>{t.text}</p>
                </div>
              ))}
            </div>
            <div className="pills">
              {buttons.filter((b) => b.label && b.href).map((b, i) => (
                <Link key={i} className={'pill' + (i ? ' glass' : '')} href={b.href}>{b.label}<span><Arrow /></span></Link>
              ))}
            </div>
          </div>
          {active && (
            <aside className="newsbox" aria-label="Latest news and updates">
              <p className="newsbox-title">Latest news & updates</p>
              <div className="newsbox-card" key={active.id}>
                <div>
                  <h2>{active.title}</h2>
                  <Link href={active.href}>Read more</Link>
                </div>
                {active.image ? <img src={active.image} alt="" /> : <div className="noimg" aria-hidden="true">DLAP</div>}
              </div>
              {news.length > 1 && (
                <div className="dots">{news.map((n, i) => <button key={n.id} aria-label={`Show news ${i + 1}`} aria-current={i === card} onClick={() => setCard(i)} />)}</div>
              )}
            </aside>
          )}
        </div>
        <div className="marks">
          {(count > 0 || news.length > 1) && <button type="button" className="pause" style={{ width: 'auto', height: 'auto', padding: '4px 14px', background: 'rgba(255,255,255,.12)', border: '1px solid rgba(255,255,255,.45)' }} onClick={() => setPlaying(!playing)}>{playing ? 'Pause motion' : 'Play motion'}</button>}
          {count > 1 && slides.map((s, i) => <button key={s.id} aria-label={`Show: ${s.title}`} aria-current={i === cur} onClick={() => go(i)} />)}
        </div>
      </section>
    </div>
  );
}
