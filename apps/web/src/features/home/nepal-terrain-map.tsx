'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { terrainDestinations as places, project, tilt } from './terrain-destinations';
import styles from './nepal-terrain-map.module.css';

const TerrainScene = lazy(() => import('./terrain-scene'));

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function NepalTerrainMap() {
  const root = useRef<HTMLElement>(null);
  const origin = useRef<HTMLButtonElement | null>(null);
  const land = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const selected = index === null ? null : places[index];
  const [cx, cy] = selected ? project(selected.point, !ready) : [50, 50];

  useEffect(() => {
    const section = root.current!;
    const observer = new IntersectionObserver(([entry]) => {
      setActive(entry.isIntersecting);
      if (entry.isIntersecting && window.WebGL2RenderingContext) setLoaded(true);
    });
    observer.observe(section);
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;
    let disposed = false;
    if (!media.matches) {
      void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger);
        const mm = gsap.matchMedia();
        mm.add('(prefers-reduced-motion: no-preference)', () => {
          const small = window.innerWidth < 900;
          const timeline = gsap.timeline({
            scrollTrigger: { trigger: section, start: 'top 95%', end: 'top 12%', scrub: true },
          });
          if (!small) timeline.from(land.current, {
            rotationX: 23, transformPerspective: 1400, duration: 0.55,
          }, 0);
          timeline.from(section.querySelector('.' + styles.stage), {
            scale: small ? 0.95 : 0.8, yPercent: small ? 4 : 13, opacity: 0.12, duration: 1,
          }, 0).from(section.querySelectorAll('[data-anchor]'), {
            opacity: 0, duration: 0.24, stagger: 0.04,
          }, 0.55);
        });
        cleanup = () => mm.revert();
      });
    }
    return () => { disposed = true; observer.disconnect(); cleanup?.(); };
  }, []);

  function close() {
    setIndex(null);
    origin.current?.focus({ preventScroll: true });
  }

  return (
    <section ref={root} id="nepal-terrain-map" className={styles.section}
      aria-labelledby="terrain-title" onKeyDown={event => { if (event.key === 'Escape' && selected) close(); }}>
      <header className={styles.heading}>
        <p>Explore the Himalayas</p>
        <h2 id="terrain-title">Nepal</h2>
      </header>
      <div className={styles.stage}>
        <div className={styles.camera} style={{ transformOrigin: cx + '% ' + cy + '%', transform: selected ? 'scale(var(--focus-scale, 1.06))' : undefined }}>
          <div ref={land} className={styles.land} aria-hidden="true">
            {!ready && <div className={styles.poster} style={{ transform: 'scaleY(' + Math.cos(tilt) + ')' }} />}
            {loaded && <SceneBoundary onError={() => setReady(false)}>
              <Suspense fallback={null}><TerrainScene active={active} onReady={setReady} /></Suspense>
            </SceneBoundary>}
          </div>
          {places.map(({ name, point, label: [lx, ly] }, i) => {
            const [x, y] = project(point, !ready);
            return (
              <div key={name} data-anchor className={styles.anchor} data-selected={i === index}>
                <svg viewBox="0 0 1000 600" aria-hidden="true">
                  <line x1={x * 10} y1={y * 6} x2={lx * 10} y2={ly * 6} />
                </svg>
                <button type="button" tabIndex={-1} className={styles.dot} aria-label={name} aria-pressed={i === index}
                  onClick={event => { origin.current = event.currentTarget; setIndex(i === index ? null : i); }}
                  style={{ left: x + '%', top: y + '%' }} />
                <button className={styles.label} type="button" aria-pressed={i === index} style={{ left: lx + '%', top: ly + '%' }}
                  onClick={event => { origin.current = event.currentTarget; setIndex(i === index ? null : i); }}>
                  {name}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <ul className={styles.list} aria-label="Trekking destinations">
        {places.map(({ name }, i) => <li key={name}>
          <button type="button" aria-pressed={i === index} onClick={event => {
            origin.current = event.currentTarget;
            setIndex(i === index ? null : i);
          }}>{name}</button>
        </li>)}
      </ul>
      {selected && <aside className={styles.preview} aria-live="polite">
        <Image src={'/images/' + selected.photo + '.webp'} alt="" width={80} height={76} />
        <div><strong>{selected.name}</strong>
          <Link href={selected.href}>{selected.href === '/booking' ? 'Plan a trip' : 'Explore'} <ArrowUpRight size={15} /></Link>
        </div>
        <button type="button" onClick={close} aria-label="Return to complete Nepal view"><X size={18} /></button>
      </aside>}
      <footer className={styles.credits}>
        <a href="https://cloudless.eox.at/">EOxCloudless by EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017)
        {' · '}<a href="https://mapterhorn.com/attribution/">Mapterhorn</a>
        {' · '}<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
        {' · '}<a href="/terrain-credits.txt">Sources &amp; licenses</a>
      </footer>
    </section>
  );
}
