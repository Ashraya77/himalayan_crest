import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { Container } from '@/components/shared/container';
import { heroMedia } from '@/config/hero-media';
import { TrekCatalogue } from '@/features/treks/trek-catalogue';
import { loadCatalogue } from '@/features/treks/load-catalogue';
import styles from '@/features/treks/catalogue.module.css';
import { createPageMetadata } from '@/lib/seo/metadata';

export const metadata = createPageMetadata({
  title: 'All Treks in Nepal',
  description: 'Explore Everest and Annapurna trekking itineraries by region, duration, altitude, season and difficulty.',
  path: '/treks',
});

async function Results() {
  // Render the initial search on the server, then refine the small public list locally.
  await connection();
  const items = await loadCatalogue();
  return <TrekCatalogue items={items} />;
}

export default function TreksPage() {
  return (
    <div className={styles.page}>
      <div className={styles.banner} data-navbar="dark">
        <Image src={heroMedia.landscape.src} alt="" fill preload sizes="100vw" />
        <Container>
          <nav aria-label="Breadcrumb">
            <Link href="/">Home</Link><ChevronRight size={15} aria-hidden="true" />
            <span aria-current="page">All treks</span>
          </nav>
          <h1>Explore the <em>Himalayas.</em></h1>
          <p>Find the adventure that feels right for you.</p>
        </Container>
      </div>
      <Container className={styles.body}>
        <Suspense fallback={<p role="status" className={styles.loading}>Loading treks…</p>}>
          <Results />
        </Suspense>
      </Container>
      <section className={styles.custom}>
        <Container>
          <div>
            <h2>Plan a custom trek</h2>
            <p>Start with a route and tell us how many people are traveling.</p>
          </div>
          <Link className={styles.primary} href="/booking">Plan your trip <ArrowUpRight size={19} aria-hidden="true" /></Link>
        </Container>
      </section>
    </div>
  );
}
