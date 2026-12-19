import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, Mountain } from 'lucide-react';
import type { TrekPackage } from '@/types/content';
import styles from './featured-treks.module.css';

export function TrekPackageCard({ trek, sample, description, sizes, className = '' }: {
  trek: TrekPackage;
  sample?: boolean;
  description?: string;
  sizes?: string;
  className?: string;
}) {
  const { durationDays, maxAltitudeMeters, difficulty, startingPrice, currency } = trek;
  const price = startingPrice == null || startingPrice === '' ? null : Number(startingPrice);
  const facts = [
    [CalendarDays, 'Duration', `${durationDays} ${durationDays === 1 ? 'day' : 'days'}`],
    [Mountain, 'Maximum altitude', `${maxAltitudeMeters.toLocaleString('en-US')} m`],
    [ChartNoAxesColumnIncreasing, 'Difficulty', difficulty[0] + difficulty.slice(1).toLowerCase()],
  ] as const;

  return (
    <Link href={`/treks/${trek.slug}`} className={className ? `${styles.card} ${className}` : styles.card}>
      <div className={styles.media}>
        <Image
          src={trek.coverImageUrl}
          fill
          alt={trek.alt}
          loading="lazy"
          sizes={sizes ?? '(min-width: 1920px) 422px, (min-width: 1280px) 23vw, (min-width: 720px) 46vw, 92vw'}
          style={{ objectPosition: trek.position }}
        />
      </div>
      <div className={styles.heading}>
        <p>{trek.destination.name}</p>
        <h3>{trek.title}</h3>
        {description && <div>{description}</div>}
      </div>
      <dl className={styles.facts}>
        {facts.map(([Icon, label, value]) => (
          <div key={label}>
            <dt>
              <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
              <span className="sr-only">{label}</span>
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.actions}>
        {price != null && Number.isFinite(price) && currency && (
          <span className={styles.price}>
            {sample ? 'Sample price' : 'From'} <strong>{currency} {price.toLocaleString('en-US', { maximumFractionDigits: 4 })}</strong>
          </span>
        )}
        <span className={styles.cta}>
          Explore itinerary <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
