'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { Container } from '@/components/shared/container';
import { scenes, type ExperienceContent } from './himalayan-experience-data';
import { FilmControls } from './experience-film';
import styles from './himalayan-experience.module.css';

function FilmExperience({ content }: { content: ExperienceContent }) {
  const root = useRef<HTMLElement>(null);
  const { poster, teaser, film } = content;
  const { credit } = poster;

  return (
    <section ref={root} tabIndex={-1} id="himalayan-experience" aria-labelledby="experience-heading" className={styles.scene}>
      <div className={styles.landscape}>
        <Image
          src={poster.src}
          alt={poster.alt}
          fill
          sizes="max(100vw, 150vh)"
          loading="lazy"
          className={styles.poster}
        />
        {teaser && <video className={styles.teaser} muted playsInline loop preload="none" aria-hidden="true" />}
      </div>
      <Container className={styles.overlay}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>{content.eyebrow}</p>
          <h2 id="experience-heading" className={styles.heading}>
            <span className={styles.mask}><span className={styles.line}>{content.heading}</span></span>{' '}
            <span className={styles.mask}><em className={styles.line}>{content.emphasis}</em></span>
          </h2>
          {(teaser || film) && <FilmControls root={root} content={content} />}
        </div>
        {credit && (
          <small className={styles.credit}>
            Photo by <a href={credit.source}>{credit.author}</a> ·{' '}
            <a href={credit.licenseUrl} rel="license">{credit.license}</a> · cropped
          </small>
        )}
      </Container>
    </section>
  );
}

export function HimalayanExperience({ content }: { content?: ExperienceContent }) {
  const opening = useRef<HTMLImageElement>(null);

  // Sticky layers approach the viewport together. Give the opening image a head start.
  useEffect(() => {
    const image = opening.current;
    if (!image || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        image.loading = 'eager';
        observer.disconnect();
      }
    }, { rootMargin: '0px 0px 1900px' });
    observer.observe(image);
    return () => observer.disconnect();
  }, [content]);

  if (content) return <FilmExperience content={content} />;

  return (
    <section id="himalayan-experience" aria-label="Moments in the Himalayas" className={styles.journey}>
      <div className={styles.stage}>
        <div className={styles.tools}>
          <a href="/experience-credits.txt">Photo credits</a>
          <a href="#trip-planning">Skip to planning ↓</a>
        </div>
        {scenes.map(({ location, caption, src, alt }, index) => (
          <figure key={location} className={styles.frame}>
            <Image
              src={src}
              alt={alt}
              fill
              loading="lazy"
              ref={index === 0 ? opening : undefined}
              placeholder={index === 0 ? 'blur' : 'empty'}
              sizes="(max-width: 899px) max(100vw, 82svh), 100vw"
              onLoad={event => { event.currentTarget.dataset.ready = ''; }}
              onError={event => { event.currentTarget.closest('figure')?.setAttribute('hidden', ''); }}
            />
            <figcaption>
              <div className="site-container">
                <span>{location}</span>
                {caption}
              </div>
            </figcaption>
            <span className={styles.count} aria-hidden="true">
              0{index + 1} / 0{scenes.length}
            </span>
          </figure>
        ))}
        <div aria-hidden="true" className={styles.track} />
      </div>
    </section>
  );
}
