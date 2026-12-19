import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/seo/metadata';
import { Suspense } from 'react';
import { TripPlanner } from '@/features/home/trip-planner';
import { samplePackages } from '@/data/mock/featured-trek-media';
import { ExploreNepal } from '@/features/home/explore-nepal';
import { getExploreRegions } from '@/features/home/explore-nepal-data';
import { PopularTreks } from '@/features/home/featured-treks';
import { Hero } from '@/features/home/hero';
import { HimalayanExperience } from '@/features/home/himalayan-experience';
import { MeetYourGuides } from '@/features/home/meet-your-guides';
import { TrekFinder } from '@/features/home/trek-finder';
import { listDestinations, listTreks } from '@/lib/api/content';

export const metadata: Metadata = createPageMetadata({
  title: 'Trekking in Nepal',
  description:
    'Compare trekking routes in Nepal’s Everest and Annapurna regions by duration, difficulty and altitude.',
  path: '/',
});

async function HomeSections({ searchParams }: PageProps<'/'>) {
  const [treks, destinations, { trek }] = await Promise.all([listTreks(), listDestinations(), searchParams]);
  const selected = treks.find(item => item.slug === trek)?.slug;

  return (
    <>
      <TrekFinder destinations={destinations} treks={treks} />
      <PopularTreks packages={samplePackages(treks, destinations)} sample />
      <ExploreNepal regions={getExploreRegions(destinations, treks)} />
      <MeetYourGuides />
      <HimalayanExperience />
      <TripPlanner
        key={selected ?? 'undecided'}
        treks={treks.map(({ slug, title, days }) => ({ slug, title, days }))}
        selected={selected}
        available={Boolean(process.env.API_BASE_URL)}
      />
    </>
  );
}

export default function HomePage(props: PageProps<'/'>) {
  return (
    <>
      <Hero />
      <Suspense fallback={null}>
        <HomeSections {...props} />
      </Suspense>
    </>
  );
}
