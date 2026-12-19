import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, Mountain, ChartNoAxesColumnIncreasing } from 'lucide-react';
import { Container } from '@/components/shared/container';
import type { FeaturedTrekPhoto, TrekPackage } from '@/types/content';
import { JourneyGallery } from './journey-gallery';
import styles from './journey-gallery.module.css';

function commons(name: string, file: string) {
  return {
    name,
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}`,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  };
}

const photos: Record<string, FeaturedTrekPhoto & { lowSubject?: boolean }> = {
  'everest-base-camp': {
    src: '/images/archive/khumbu.webp',
    alt: 'A line of trekkers on the rocky trail to Everest Base Camp in the Khumbu.',
    position: '68% center',
    credit: commons('Goutam1962', 'Trekkers_on_the_way_to_Everest_Base_Camp.jpg'),
  },
  'mardi-himal': {
    src: '/images/signature/mardi.jpg',
    alt: 'A lone walker faces the snowy ridgeline on the Mardi Himal trek.',
    position: '3% center',
    lowSubject: true,
    credit: commons('Tsephu', 'Mardi_Himal.jpg'),
  },
  'annapurna-sanctuary': {
    src: '/images/signature/sanctuary.jpg',
    alt: 'Sunrise behind the peaks and prayer flags at Annapurna Base Camp.',
    position: '63% center',
    credit: commons('Rajan Karki', 'Sunrise_at_Annapurna_Base_Camp.jpg'),
  },
  'annapurna-circuit': {
    src: '/images/signature/thorong-la.jpg',
    alt: 'Trekkers descending the rocky slopes of Thorong La towards Mustang.',
    position: '55% center',
    lowSubject: true,
    credit: commons('Prakash Budha', 'Trekkers_in_Thorong_La,_Nepal.jpg'),
  },
};

export function PopularTreks({ packages, sample }: { packages: TrekPackage[]; sample?: boolean }) {
  const journeys = packages.filter(trek => trek.isFeatured)
    .sort((a, b) => a.durationDays - b.durationDays)
    .map(trek => ({
      trek,
      photo: photos[trek.slug] ?? { ...trek, src: trek.coverImageUrl, lowSubject: false },
    }));
  if (!journeys.length) return null;

  return (
    <section id="featured-treks" aria-labelledby="featured-treks-title" className={styles.section}>
      <Container className={styles.inner}>
        <div className={styles.header}>
          <h2 id="featured-treks-title" className="home-title">Signature journeys</h2>
          <Link className="home-link" href="/treks">View all treks <ArrowUpRight aria-hidden="true" /></Link>
        </div>
        <JourneyGallery>
          {journeys.map(({ trek, photo }) => (
            <li key={trek.slug}>
              <Link href={`/treks/${trek.slug}`} className={styles.journey}>
                <div className={styles.frame}>
                  <div className={styles.photo} data-low={photo.lowSubject}>
                    <Image src={photo.src} alt={photo.alt} fill
                      sizes="(min-width: 1728px) 490px, (min-width: 1024px) 29vw, (min-width: 640px) 46vw, 86vw"
                      style={{ objectPosition: photo.position }} />
                  </div>
                  <h3>{trek.title}</h3>
                  <ArrowUpRight aria-hidden="true" strokeWidth={1.6} />
                </div>
                <dl className={styles.facts}>
                  <div>
                    <dt><CalendarDays aria-hidden="true" /><span className="sr-only">Duration</span></dt>
                    <dd>{trek.durationDays} {trek.durationDays === 1 ? 'day' : 'days'}</dd>
                  </div>
                  {trek.maxAltitudeMeters > 0 && (
                    <div>
                      <dt><Mountain aria-hidden="true" /><span className="sr-only">Maximum altitude</span></dt>
                      <dd>{trek.maxAltitudeMeters.toLocaleString('en-US')} m</dd>
                    </div>
                  )}
                  <div>
                    <dt><ChartNoAxesColumnIncreasing aria-hidden="true" /><span className="sr-only">Difficulty</span></dt>
                    <dd>{trek.difficulty}</dd>
                  </div>
                </dl>
              </Link>
            </li>
          ))}
        </JourneyGallery>
        <details className={styles.credits}>
          <summary>{sample ? 'Sample itineraries · ' : ''}Photo credits</summary>
          {journeys.map(({ trek, photo: { credit } }) => credit && (
            <p key={trek.slug}>{trek.title} · <a href={credit.sourceUrl}>{credit.name}</a> ·{' '}
              <a href={credit.licenseUrl} rel="license">{credit.license}</a> · cropped</p>
          ))}
        </details>
      </Container>
    </section>
  );
}
