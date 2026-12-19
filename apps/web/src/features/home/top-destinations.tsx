import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Container } from '@/components/shared/container';
import { DestinationCard } from './destination-card';
import { getTopDestinations, type TopDestination } from './top-destinations-data';
import styles from './top-destinations.module.css';

export async function TopDestinations({ destinations }: { destinations?: readonly TopDestination[] }) {
  const cards = destinations ?? await getTopDestinations();
  if (!cards.length) return null;

  return (
    <section id="top-destinations" className={styles.section} aria-labelledby="top-destinations-title">
      <Container>
        <div className={`home-header ${styles.header}`}>
          <div>
            <h2 id="top-destinations-title" className="home-title">Top Destinations</h2>
            <p className="home-description">Explore Nepal&apos;s most iconic trekking destinations.</p>
          </div>
          <Link href="/destinations" className={`home-link ${styles.viewAll}`}>
            View All Destinations <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        <ul className={styles.track} aria-labelledby="top-destinations-title">
          {cards.map((destination) => (
            <li key={destination.id} className={styles.item}>
              <DestinationCard destination={destination} />
            </li>
          ))}
        </ul>
        <details className={styles.credits}>
          <summary>Photo credits</summary>
          <ul>
            {cards.map(({ id, name, credit }) => (
              <li key={id}>
                {name} · <a href={credit.sourceUrl}>{credit.name}</a> ·{' '}
                <a href={credit.license === 'CC0'
                  ? 'https://creativecommons.org/publicdomain/zero/1.0/'
                  : 'https://creativecommons.org/licenses/by-sa/4.0/'} rel="license">
                  {credit.license}
                </a> · cropped
              </li>
            ))}
          </ul>
        </details>
      </Container>
    </section>
  );
}
