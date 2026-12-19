import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import trekkers from '@/assets/langtang-trekkers.jpg';
import { Container } from '@/components/shared/container';
import { AboutMotion } from './about-motion';
import styles from './about-himalayan-crest.module.css';

export interface AboutContent {
  eyebrow: string;
  heading: string;
  paragraphs: readonly string[];
  linkLabel: string;
  photo: {
    src: StaticImageData | string;
    alt: string;
    caption: string;
    credit?: { author: string; source: string; license: string; licenseUrl: string };
  };
}

const introduction: AboutContent = {
  eyebrow: 'Rooted in Nepal',
  heading: 'The mountains are our home.',
  paragraphs: [
    'We believe the best way to experience Nepal is through its people, its landscapes, and the trails that connect them.',
    'From your first steps to your highest summit, we help you discover the Himalayas beyond the ordinary.',
  ],
  linkLabel: 'Our story',
  photo: {
    src: trekkers,
    alt: 'Three trekkers with backpacks and walking poles on a rocky ridge above snow-covered peaks.',
    caption: 'Langtang Valley, Nepal',
    credit: {
      author: 'Prabeshsdev',
      source: 'https://commons.wikimedia.org/wiki/File:Trekkers_On_Himalayas!!.jpg',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
  },
};

export function AboutHimalayanCrest({ content = introduction }: { content?: AboutContent }) {
  const { photo } = content;
  const { credit } = photo;

  return (
    <section className={styles.section} aria-labelledby="about-crest-title">
      <Container>
        <AboutMotion>
          <figure>
            <div className={styles.frame}>
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                loading="lazy"
                sizes="(min-width: 1920px) 920px, (min-width: 1024px) 49vw, (min-width: 768px) 75vw, 92vw"
              />
            </div>
            <figcaption className={styles.caption}>
              {photo.caption}
              {credit && (
                <span>
                  Photo by <a href={credit.source}>{credit.author}</a> ·{' '}
                  <a href={credit.licenseUrl} rel="license">{credit.license}</a> · cropped
                </span>
              )}
            </figcaption>
          </figure>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>{content.eyebrow}</p>
            <h2 id="about-crest-title" className={styles.heading}>{content.heading}</h2>
            {content.paragraphs.map((paragraph) => (
              <p key={paragraph} className={styles.paragraph}>{paragraph}</p>
            ))}
            <Link href="/about" className={`home-link ${styles.story}`}>
              {content.linkLabel} <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </AboutMotion>
      </Container>
    </section>
  );
}
