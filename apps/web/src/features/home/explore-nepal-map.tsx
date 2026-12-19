'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import type { ExploreRegion } from './explore-nepal-data';
import styles from './explore-nepal.module.css';

export function ExploreNepalMap({ regions }: { regions: ExploreRegion[] }) {
  const [selected, setSelected] = useState(regions[0].slug);
  const region = regions.find(item => item.slug === selected) ?? regions[0];
  const { credit } = region.image;

  return (
    <>
      <h2 id="explore-nepal-title" className={`home-title ${styles.title}`}>Explore Nepal</h2>
      <div className={styles.map} role="group" aria-label="Select a trekking region on the map">
        <Image fill src="/images/relief.webp" className={styles.relief}
          sizes="(min-width: 1730px) 1200px, (min-width: 960px) 70vw, 100vw"
          alt="North-up relief of Nepal. Markers indicate base camps." />
        {regions.map(item => (
          <button key={item.slug} type="button" className={styles.marker} style={item.marker}
            aria-label={`Select ${item.name} Region`} title={item.anchor}
            aria-pressed={item === region} onClick={() => setSelected(item.slug)}>
            <span className={styles.label}>{item.name}</span>
          </button>
        ))}
      </div>
      <div className={styles.selector} role="group" aria-label="Choose a trekking region">
        {regions.map(item => (
          <button key={item.slug} type="button" aria-pressed={item === region}
            onClick={() => setSelected(item.slug)}>{item.name}</button>
        ))}
      </div>
      <div className={styles.details}>
        <figure>
          <div className={styles.photo}>
            {regions.map(item => (
              <Image key={item.slug} src={item.image.src} fill
                sizes="(min-width: 1730px) 530px, (min-width: 960px) 31vw, (min-width: 640px) 43vw, 100vw"
                alt={item.image.alt} aria-hidden={item !== region}
                style={{ objectPosition: item.image.position }} />
            ))}
          </div>
          <figcaption>Photo by <a href={credit.url}>{credit.name}</a> · <a href={credit.licenseUrl}>{credit.license}</a>, cropped</figcaption>
        </figure>
        <div className={styles.intro} aria-live="polite" aria-atomic="true">
          <h3><Link href={`/destinations/${region.slug}`}>{region.name}<ArrowUpRight aria-hidden /></Link></h3>
          <div className={styles.stack}>
            {regions.map(item => (
              <p key={item.slug} aria-hidden={item !== region}>{item.description}</p>
            ))}
          </div>
        </div>
        <div className={`${styles.journeys} ${styles.stack}`}>
          {regions.map(item => (
            <ul key={item.slug} aria-hidden={item !== region} inert={item !== region} aria-label={`${item.name} treks`}>
              {item.journeys.map(trek => (
                <li key={trek.slug}>
                  <Link href={`/treks/${trek.slug}`}>
                    {trek.title}<span>{trek.days} days</span><ArrowUpRight size={17} aria-hidden />
                  </Link>
                  {item.journeys.length === 1 && <p>{trek.description}</p>}
                </li>
              ))}
            </ul>
          ))}
        </div>
        <Link className={`home-link ${styles.cta}`} href={`/treks?destination=${region.slug}`}>
          Explore {region.name} treks <ArrowRight aria-hidden />
        </Link>
      </div>
      <small className={styles.sources}>Relief © EOX · Mapterhorn · <a href="/terrain-credits.txt">Map sources</a></small>
    </>
  );
}
