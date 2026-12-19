'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type TouchEvent } from 'react';
import { Container } from '@/components/shared/container';
import { cinematicMotion } from './cinematic-motion';
import type { GuidePhoto, PublicGuideProfile } from './guide-profiles';
import styles from './guide-showcase.module.css';

function Photograph({ photo, main, pending }: { photo: GuidePhoto; main?: boolean; pending: boolean }) {
  const { credit } = photo;
  return (
    <figure className={main ? styles.portrait : styles.action}>
      <div className={styles.frame}>
        <Image fill src={photo.src} alt={photo.alt} draggable={false}
          sizes={main ? '(min-width: 1728px) 745px, (min-width: 960px) 46vw, 95vw' : '(min-width: 960px) 28vw, 90vw'}
          loading={pending ? 'eager' : 'lazy'} style={{ objectPosition: photo.position }} />
      </div>
      {credit && (
        <figcaption>
          <a href={credit.source}>{credit.author}</a> · <a href={credit.licenseUrl} rel="license">{credit.license}</a> · cropped
        </figcaption>
      )}
    </figure>
  );
}

function Profile({ profile, pending }: { profile: PublicGuideProfile; pending: boolean }) {
  const details = [
    ['Regions', profile.regions?.join(', ')],
    ['Languages', profile.languages?.join(', ')],
    ['Specialties', profile.specializations?.join(', ')],
    ['Experience', profile.verifiedExperience],
    ['Qualifications', profile.verifiedQualifications?.join(', ')],
  ].filter(([, value]) => value);

  return (
    <article className={styles.profile} inert={pending} aria-hidden={pending}>
      <Photograph main photo={profile.portrait} pending={pending} />
      <div className={styles.copy}>
        <h3>{profile.fullName}</h3>
        <p className={styles.role}>{profile.role}</p>
        {profile.biography && <p className={styles.bio}>{profile.biography}</p>}
        {!!details.length && (
          <dl>{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        )}
        {profile.quote && <blockquote>“{profile.quote}”</blockquote>}
        {profile.profileHref && (
          <Link className="home-link" href={profile.profileHref}>View profile <ArrowUpRight aria-hidden="true" /></Link>
        )}
      </div>
      {!!profile.supporting?.length && (
        <div className={styles.support}>
          {profile.supporting.slice(0, 2).map((photo) => (
            <Photograph key={photo.alt} photo={photo} pending={pending} />
          ))}
        </div>
      )}
    </article>
  );
}

const number = (value: number) => String(value).padStart(2, '0');
const disclosure = 'Development preview · Documentary photographs of people outside Himalayan Crest.';

export function GuideShowcase({ profiles, preview = false }: {
  profiles: readonly PublicGuideProfile[];
  preview?: boolean;
}) {
  const id = useId();
  const stage = useRef<HTMLDivElement>(null);
  const index = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [shown, setShown] = useState(0);
  const [{ target, direction }, select] = useState({ target: 0, direction: 1 });
  const count = profiles.length;

  function move(step: number) {
    select(({ target }) => ({ target: (target + step + count) % count, direction: step }));
  }

  function swipe(event: TouchEvent) {
    const origin = start.current;
    start.current = null;
    if (!origin || event.touches.length) return;
    const { clientX, clientY } = event.changedTouches[0];
    const dx = clientX - origin.x;
    if (Math.abs(dx) > Math.max(44, Math.abs(clientY - origin.y) * 1.5)) move(dx < 0 ? 1 : -1);
  }

  useEffect(() => {
    const incoming = stage.current?.querySelector<HTMLElement>('article[inert]');
    if (!incoming || shown === target) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let cancelled = false;
    let context: gsap.Context | undefined;
    const finish = () => { if (!cancelled) setShown(target); };
    async function reveal(next: HTMLElement) {
      const images = Array.from(next.querySelectorAll('img'));
      await Promise.all(images.map((image) => image.decode()));
      if (cancelled) return;
      if (reduced.matches) return finish();
      const { gsap } = await import('gsap');
      if (cancelled) return;
      if (reduced.matches) return finish();
      reduced.addEventListener('change', finish);
      context = gsap.context(() => {
        const mask = direction > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
        gsap.timeline({ defaults: { ease: cinematicMotion.ease }, onComplete: finish })
          .set(next, { visibility: 'visible' })
          .fromTo('figure', { clipPath: mask }, { clipPath: 'inset(0 0% 0 0%)', duration: 0.52, stagger: 0.06 })
          .fromTo(`.${styles.copy} > *`, { opacity: 0, y: 10 * direction },
            { opacity: 1, y: 0, duration: 0.34, stagger: 0.035 }, 0.05);
      }, next);
    }
    void reveal(incoming).catch(finish);
    return () => {
      cancelled = true;
      reduced.removeEventListener('change', finish);
      context?.revert();
    };
  }, [shown, target, direction]);

  if (!count) return null;
  return (
    <section className={styles.section} aria-labelledby={id} aria-roledescription="carousel"
      onKeyDown={(event) => {
        if (index.current?.open || event.altKey || event.metaKey || event.ctrlKey) return;
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          move(event.key === 'ArrowRight' ? 1 : -1);
        }
      }}>
      <Container>
        <div className={styles.header}>
          <div>
            <p className={styles.eyebrow}>The people behind your journey</p>
            <h2 id={id}>Not just guides. <em>Mountain people.</em></h2>
            <p className="home-description">Meet the people who will walk beside you.</p>
          </div>
          <button className="home-link" type="button" aria-haspopup="dialog" onClick={() => index.current?.showModal()}>
            Meet our team <ArrowUpRight aria-hidden="true" />
          </button>
        </div>
        {preview && <p className={styles.note}>{disclosure}</p>}
        <div className={styles.stage} ref={stage} tabIndex={-1} aria-label="Guide profiles" role="group"
          onTouchStart={({ touches }) => {
            start.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
          }}
          onTouchCancel={() => { start.current = null; }}
          onTouchEnd={swipe}>
          <Profile key={shown} profile={profiles[shown]} pending={false} />
          {shown !== target && <Profile key={target} profile={profiles[target]} pending />}
          {count > 1 && (
            <div className={styles.controls}>
              <button type="button" aria-label="Previous guide" onClick={() => move(-1)}><ArrowLeft /></button>
              <div className={styles.progress} aria-hidden="true">
                {number(target + 1)}
                <span><i style={{ transform: `scaleX(${(target + 1) / count})` }} /></span>
                {number(count)}
              </div>
              <button type="button" aria-label="Next guide" onClick={() => move(1)}><ArrowRight /></button>
            </div>
          )}
        </div>
        <p className="sr-only" role="status" aria-atomic="true">
          {shown + 1} of {count}. {profiles[shown].fullName}, {profiles[shown].role}
        </p>
        <dialog className={styles.directory} ref={index} aria-labelledby={`${id}-index`}>
          <button className={styles.close} type="button" aria-label="Close team index" onClick={() => index.current?.close()}><X /></button>
          <h3 id={`${id}-index`}>Meet our team</h3>
          {preview && <p className={styles.note}>{disclosure}</p>}
          {profiles.map((profile, i) => (
            <button key={profile.fullName} type="button" aria-current={shown === i} onClick={() => {
              index.current?.close();
              select({ target: i, direction: i > shown ? 1 : -1 });
              stage.current?.focus({ preventScroll: true });
              stage.current?.scrollIntoView({ block: 'start' });
            }}>
              {profile.fullName} <ArrowRight aria-hidden="true" />
            </button>
          ))}
        </dialog>
      </Container>
    </section>
  );
}
