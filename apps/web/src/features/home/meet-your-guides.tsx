import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Container } from '@/components/shared/container';
import { studies } from '@/data/mock/guide-studies';
import { publishedGuides, type GuidePhoto } from './guide-profiles';
import { GuideShowcase } from './guide-showcase';
import styles from './meet-your-guides.module.css';

function Credit({ photo, caption }: { photo: GuidePhoto; caption: string }) {
  const { credit } = photo;
  if (!credit) return null;

  return (
    <span>
      {caption} · <a href={credit.source}>{credit.author}</a> ·{' '}
      <a href={credit.licenseUrl} rel="license">{credit.license}</a>
    </span>
  );
}

export function MeetYourGuides() {
  if (publishedGuides.length) return <GuideShowcase profiles={publishedGuides} />;

  const [{ portrait }, { portrait: trail }] = studies;

  return (
    <section id="local-people" aria-labelledby="people-title">
      <Container className={styles.spread}>
        <h2 id="people-title" className={`home-title ${styles.title}`}>
          The people behind<br /> the journey.
        </h2>
        <figure className={styles.photos}>
          <Image
            className={styles.portrait}
            src={portrait.src}
            alt={portrait.alt}
            sizes="(min-width: 1728px) 700px, (min-width: 1024px) 41vw, (min-width: 768px) 46vw, 80vw"
          />
          <Image
            className={styles.trail}
            src={trail.src}
            alt={trail.alt}
            sizes="(min-width: 1728px) 456px, (min-width: 1024px) 27vw, (min-width: 768px) 30vw, 58vw"
          />
          <figcaption className={styles.credits}>
            <Credit photo={portrait} caption="Island Peak (crop)" />
            <Credit photo={trail} caption="Near Yak Kharka" />
          </figcaption>
        </figure>
        <div className={styles.story}>
          <p>
            You meet on a bend in the trail. Hours later, you’re sharing a bench
            in a teahouse, trading stories over a second cup of tea.
          </p>
          <Link className={`home-link ${styles.link}`} href="/about">
            Discover our story <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
