import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { Container } from '@/components/shared/container';
import type { ArchivePreview, ExpeditionStory } from './expedition-archive-data';
import { ExpeditionArchiveShowcase } from './expedition-archive-showcase';
import styles from './expedition-archive.module.css';

interface ArchiveProps {
  expeditions: readonly ExpeditionStory[];
  preview: ArchivePreview;
  archiveHref?: string;
}

export function ExpeditionArchive({ expeditions, preview, archiveHref }: ArchiveProps) {
  const feature = expeditions.at(0) ?? preview;
  const story = feature.kind === 'expedition' ? feature : undefined;
  const { cover, title, region, summary, videoUrl } = feature;
  const moments = feature.gallery.slice(0, 5);
  const images = [cover, ...moments];
  const detail = story?.detailHref ?? (story && archiveHref);

  return (
    <section id="expedition-archive" aria-labelledby="expedition-archive-title" className={styles.archive}>
      <ExpeditionArchiveShowcase>
        <Container className={styles.intro}>
          <p className={styles.label}>The Himalayan Crest Archive</p>
          <div className={styles.masthead}>
            <h2 id="expedition-archive-title" className={styles.title}>
              <span>Beyond</span>{' '}<span><em>The</em> Trail.</span>
            </h2>
            <p className={styles.dek}>Real journeys. Real people.<br />Extraordinary places.</p>
          </div>
        </Container>

        <div className={styles.scene}>
          <div className={styles.window}>
            <Image src={cover.src} alt={cover.alt} fill loading="lazy" sizes="(max-width: 1023px) max(100vw, 120vh), 100vw"
              className={styles.cover} style={{ objectPosition: cover.position }} />
          </div>
          <Container className={styles.overlay}>
            <p className={styles.label}>
              {region}
              {story?.completedOn && (
                <time dateTime={story.completedOn}>
                  {' · '}{new Intl.DateTimeFormat('en-GB', {
                    month: 'long', year: 'numeric', timeZone: 'UTC',
                  }).format(new Date(story.completedOn))}
                </time>
              )}
            </p>
            <h3>{title}</h3>
            <p className={styles.summary}>{summary}</p>
            <div className={styles.links}>
              {detail ? (
                <Link href={detail}>
                  {story?.detailHref ? 'Explore expedition' : 'Explore the archive'}
                  <ArrowUpRight aria-hidden="true" size={18} />
                </Link>
              ) : moments.length > 0 && (
                <a href="#mountain-moments">
                  Explore the photo essay <ArrowDown aria-hidden="true" size={18} />
                </a>
              )}
              {videoUrl && (
                <a href={videoUrl}>Watch the film <ArrowUpRight aria-hidden="true" size={18} /></a>
              )}
            </div>
          </Container>
        </div>

        <div className={styles.paper} data-navbar="light">
          <Container>
            {moments.length > 0 && (
              <section id="mountain-moments" aria-labelledby="moments-title" className={styles.moments}>
                <h3 id="moments-title">Moments from <em>the mountains</em></h3>
                <div className={styles.spread}>
                  {moments.map((photo, index) => (
                    <figure key={photo.src}>
                      <div className={styles.frame}>
                        <Image src={photo.src} alt={photo.alt} fill loading="lazy"
                          sizes={index === 1 || index === 2
                            ? '(min-width: 1728px) 560px, (min-width: 768px) 38vw, 85vw'
                            : '(min-width: 1728px) 910px, (min-width: 768px) 55vw, 100vw'}
                          style={{ objectPosition: photo.position }} />
                      </div>
                      {photo.caption && (
                        <figcaption>
                          <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                          {photo.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </section>
            )}
            {images.some((image) => image.credit) && (
              <details className={styles.credits}>
                <summary>Photography credits</summary>
                <ul>
                  {images.map(({ src, caption, credit }) => credit && (
                    <li key={src}>
                      {caption ?? title} · <a href={credit.sourceUrl}>{credit.name}</a> ·{' '}
                      <a href={credit.licenseUrl} rel="license">{credit.license}</a> · cropped
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Container>
        </div>
      </ExpeditionArchiveShowcase>
    </section>
  );
}
