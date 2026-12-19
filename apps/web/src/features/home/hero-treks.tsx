'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import type { Trek } from '@/types/content';
import styles from './hero.module.css';

type HeroTrek = Pick<Trek, 'slug' | 'title' | 'days'> & { src: string };

const durations = [
  { label: 'All treks', matches: () => true },
  { label: 'Under 2 weeks', matches: (days: number) => days < 14 },
  { label: '2 weeks+', matches: (days: number) => days >= 14 },
];

export function HeroTreks({ treks }: { treks: HeroTrek[] }) {
  const [active, setActive] = useState(durations[0]);
  if (!treks.length) return null;

  return (
    <div className={styles.introduction}>
      <div role="group" aria-label="Filter treks by duration" className={styles.filters}>
        {durations.map(duration => (
          <button key={duration.label} type="button" aria-pressed={active === duration}
            onClick={() => setActive(duration)}>
            {duration.label}
          </button>
        ))}
      </div>
      <nav key={active.label} aria-label="Explore treks" className={styles.adventures}>
        {treks.filter(trek => active.matches(trek.days)).map(({ slug, title, days, src }) => (
          <Link key={slug} href={`/treks/${slug}`} className={styles.adventure}>
            <Image src={src} alt="" fill sizes="(max-width: 639px) 41vw, (max-width: 1023px) 21vw, 13vw" />
            <strong>{title}</strong>
            <small>{days} days</small>
          </Link>
        ))}
      </nav>
    </div>
  );
}
