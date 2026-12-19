'use client';

import Image from 'next/image';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Container } from '@/components/shared/container';
import { cinematicMotion, motionAllowed } from './cinematic-motion';
import { whyContent, type WhyContent } from './why-himalayan-crest-data';
import styles from './why-himalayan-crest.module.css';

function TrailPhoto({ entries, active }: { entries: WhyContent['entries']; active: number }) {
  const [shown, setShown] = useState(active);
  const incoming = useRef<HTMLImageElement>(null);
  const { credit } = entries[shown].photo;

  // Keep the last complete frame underneath until the next photograph is ready.
  useEffect(() => {
    const image = incoming.current;
    if (!image || active === shown) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let cancelled = false;
    let reveal: gsap.core.Tween | undefined;
    const finish = () => {
      if (!cancelled) setShown(active);
    };
    async function transition(image: HTMLImageElement) {
      await image.decode();
      if (cancelled) return;
      if (!motionAllowed()) return finish();
      media.addEventListener('change', finish);
      const { gsap } = await import('gsap');
      if (cancelled) return;
      if (!motionAllowed()) return finish();
      reveal = gsap.fromTo(image,
        { clipPath: active > shown ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)' },
        { clipPath: 'inset(0% 0 0% 0)', duration: 0.48, ease: cinematicMotion.ease, onComplete: finish },
      );
    }
    void transition(image).catch(() => {
      if (image.naturalWidth) finish();
    });
    return () => {
      cancelled = true;
      reveal?.kill();
      media.removeEventListener('change', finish);
    };
  }, [active, shown]);

  return (
    <figure className={styles.photo}>
      <div className={styles.frame}>
        {(shown === active ? [shown] : [shown, active]).map((index) => {
          const photo = entries[index].photo;
          const pending = index !== shown;
          return (
            <Image
              key={index}
              ref={pending ? incoming : undefined}
              src={photo.src}
              alt={pending ? '' : photo.alt}
              fill
              sizes="(min-width: 1728px) 800px, (min-width: 960px) 47vw, 94vw"
              loading={pending ? 'eager' : 'lazy'}
              style={{ objectPosition: photo.position, clipPath: pending ? 'inset(100% 0 0 0)' : undefined }}
            />
          );
        })}
      </div>
      {credit && (
        <figcaption>
          Photo by <a href={credit.sourceUrl}>{credit.name}</a> ·{' '}
          <a href={credit.licenseUrl} rel="license">{credit.license}</a> · cropped
        </figcaption>
      )}
    </figure>
  );
}

export function WhyHimalayanCrest({ content = whyContent }: { content?: WhyContent }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const { entries } = content;

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = entries.length;
    const targets: Record<string, number> = {
      ArrowDown: (index + 1) % count,
      ArrowUp: (index + count - 1) % count,
      Home: 0,
      End: count - 1,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    buttons.current[next]?.focus();
  }

  return (
    <section className={styles.section} aria-labelledby={id}>
      <Container className={styles.layout}>
        <header className={styles.intro}>
          <p className={styles.eyebrow}>{content.eyebrow}</p>
          <h2 id={id}>{content.heading}</h2>
          <p className="home-description">{content.intro}</p>
        </header>
        <TrailPhoto entries={entries} active={active} />
        <ol className={styles.trail}>
          {entries.map((entry, index) => {
            const open = index === active;
            const key = `${id}-${index}`;
            return (
              <li key={key} data-passed={index < active}>
                <h3>
                  <button
                    id={key}
                    ref={(node) => { buttons.current[index] = node; }}
                    type="button"
                    aria-expanded={open}
                    aria-disabled={open}
                    aria-controls={`${key}-panel`}
                    onClick={() => setActive(index)}
                    onKeyDown={(event) => navigate(event, index)}
                  >
                    <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    {entry.title}
                  </button>
                </h3>
                <div role="region" aria-labelledby={key} id={`${key}-panel`} aria-hidden={!open} className={styles.panel}>
                  <div><p>{entry.description}</p></div>
                </div>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
