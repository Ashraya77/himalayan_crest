'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { TopDestination } from './top-destinations-data';
import styles from './top-destinations.module.css';

export function DestinationCard({ destination }: { destination: TopDestination }) {
  return (
    <Link
      href={destination.href}
      className={styles.card}
      aria-label={destination.linkLabel}
      onFocus={({ currentTarget }) => {
        if (currentTarget.matches(':focus-visible')) {
          currentTarget.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'instant' });
        }
      }}
    >
      <Image
        src={destination.image}
        alt={destination.imageAlt}
        fill
        // Landscape originals need enough pixels to cover the height of a portrait crop.
        sizes="(min-width: 1920px) 630px, (min-width: 1200px) 33vw, (min-width: 640px) min(72vw, 660px), min(147vw, 660px)"
        loading="lazy"
        className={styles.image}
        style={{ objectPosition: destination.imagePosition }}
      />
      <span className={styles.shade} aria-hidden="true" />
      <div className={styles.copy}>
        <h3 className={styles.name}>{destination.name}</h3>
        <span className={styles.location}>{destination.location}</span>
      </div>
      <span className={styles.arrow} aria-hidden="true"><ArrowUpRight size={18} strokeWidth={1.8} /></span>
    </Link>
  );
}
