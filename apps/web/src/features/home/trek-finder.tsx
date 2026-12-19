import { Container } from '@/components/shared/container';
import { Button } from '@/components/ui/button';
import { ArrowUpRight, CalendarDays, ChevronDown, MapPin, Mountain } from 'lucide-react';
import type { Destination, Trek } from '@/types/content';
import Link from 'next/link';
import { samplePackages } from '@/data/mock/featured-trek-media';
import { catalogueOptions, matchingItems, readQuery } from '@/features/treks/catalogue-query';
import { JourneySelector } from './journey-selector';
import annapurna from '@/data/mock/guide-studies/annapurna.webp';
import pass from '@/data/mock/guide-studies/trail.webp';
import khumai from '../../../public/images/destination-khumai.webp';
import styles from './trek-finder.module.css';

const journeys = [
  {
    title: 'Base camp trails',
    description: 'Walk through Sherpa villages below Everest or into the heart of the Annapurna Sanctuary.',
    action: 'Explore base camp treks',
    query: 'q=base+camp',
    photo: annapurna,
    position: '50% 93%',
    alt: 'Porters crossing golden grassland below Gandharwa Chuli.',
    caption: 'Annapurna Base Camp trail',
    author: 'Mithunkunwar9',
    file: 'Mountain_and_porter.jpg',
    license: '4.0',
  },
  {
    title: 'Short escapes',
    description: 'Follow the forest trail to Mardi Himal’s open ridge beneath Machhapuchhre.',
    action: 'Explore short treks',
    query: 'maxDurationDays=7',
    photo: khumai,
    position: '50% 58%',
    alt: 'Snow peaks above the wooded foothills of Khumai Danda.',
    caption: 'Annapurna from Khumai Danda',
    author: 'SPRASAPRADIP',
    file: 'Annapurna_mountain_from_khumai_dada.jpg',
    license: '4.0',
  },
  {
    title: 'High mountain passes',
    description: 'Walk up the valley to Manang, then cross Thorong La towards Muktinath.',
    action: 'Explore high passes',
    query: 'q=Thorong+La',
    photo: pass,
    position: '50% 50%',
    alt: 'Porters and walkers on the rocky trail near Yak Kharka.',
    caption: 'Yak Kharka, Annapurna Circuit',
    author: 'Dmitry A. Mottl',
    file: 'Nepali_porters.jpg',
    license: '3.0',
  },
];

export function TrekFinder({ destinations, treks }: { destinations: Destination[]; treks: Trek[] }) {
  const availableDifficulties = new Set(treks.map(trek => trek.difficulty));

  const bySlug = new Map(treks.map(trek => [trek.slug, trek]));
  const items = samplePackages(treks, destinations).map(pkg => {
    const trek = bySlug.get(pkg.slug)!;
    return { ...pkg, region: trek.destinationSlug, description: trek.description, seasons: [] };
  });
  const options = catalogueOptions(items);
  const available = journeys.flatMap(({ query, ...journey }) => {
    const matches = matchingItems(items, readQuery(new URLSearchParams(query), options));
    if (!matches.length) return [];
    const days = matches.map(item => item.durationDays);
    const min = Math.min(...days);
    const max = Math.max(...days);
    return [{ ...journey, href: `/treks?${query}`, duration: min === max ? `${min} days` : `${min}–${max} days` }];
  });

  return (
    <section id="trek-finder" aria-labelledby="trek-finder-title" className={styles.section}>
      <Container className={styles.inner}>
        <div className={styles.choices}>
          <h2 id="trek-finder-title" className={styles.heading}>What kind of trek<br />calls to you?</h2>
          {available.length > 0 && <JourneySelector journeys={available} />}
        </div>
        <div className={styles.tools}>
          <Link href="/treks" className="home-link">View all treks <ArrowUpRight aria-hidden="true" /></Link>
          <details className={styles.filters}>
            <summary>All filters <ChevronDown size={16} aria-hidden="true" /></summary>
            <form action="/treks" method="get" role="search" aria-label="Find a trek" className={styles.form}>
              <div className={styles.field}>
                <MapPin aria-hidden="true" className={styles.fieldIcon} size={21} strokeWidth={1.6} />
                <div className={styles.fieldBody}>
                  <label htmlFor="finder-destination">Destination</label>
                  <select id="finder-destination" name="destination" defaultValue="">
                    <option value="">Any region</option>
                    {destinations.map((destination) => (
                      <option key={destination.slug} value={destination.slug}>{destination.name}</option>
                    ))}
                  </select>
                </div>
                <ChevronDown aria-hidden="true" className={styles.chevron} size={17} />
              </div>

              <div className={styles.field}>
                <CalendarDays aria-hidden="true" className={styles.fieldIcon} size={21} strokeWidth={1.6} />
                <div className={styles.fieldBody}>
                  <label htmlFor="finder-duration">Duration</label>
                  <select id="finder-duration" name="maxDurationDays" defaultValue="">
                    <option value="">Any length</option>
                    <option value="7">Up to 7 days</option>
                    <option value="14">Up to 14 days</option>
                    <option value="21">Up to 21 days</option>
                  </select>
                </div>
                <ChevronDown aria-hidden="true" className={styles.chevron} size={17} />
              </div>

              <div className={styles.field}>
                <Mountain aria-hidden="true" className={styles.fieldIcon} size={21} strokeWidth={1.6} />
                <div className={styles.fieldBody}>
                  <label htmlFor="finder-difficulty">Difficulty</label>
                  <select id="finder-difficulty" name="difficulty" defaultValue="">
                    <option value="">Any level</option>
                    {availableDifficulties.has('Moderate') && <option value="MODERATE">Moderate</option>}
                    {availableDifficulties.has('Challenging') && <option value="CHALLENGING">Challenging</option>}
                  </select>
                </div>
                <ChevronDown aria-hidden="true" className={styles.chevron} size={17} />
              </div>

              <Button className={`home-action ${styles.submit}`} type="submit">
                Search treks <ArrowUpRight aria-hidden="true" size={19} strokeWidth={1.8} />
              </Button>
            </form>
          </details>
        </div>
        <details className={styles.credits}>
          <summary>Photo credits</summary>
          {available.map(item => (
            <p key={item.href}>{item.caption} · <a href={`https://commons.wikimedia.org/wiki/File:${item.file}`}>{item.author}</a> ·{' '}
              <a href={`https://creativecommons.org/licenses/by-sa/${item.license}/`} rel="license">CC BY-SA {item.license}</a> · cropped</p>
          ))}
        </details>
      </Container>
    </section>
  );
}
