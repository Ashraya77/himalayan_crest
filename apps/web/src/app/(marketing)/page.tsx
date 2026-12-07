import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/shared/container';
import { DestinationCard } from '@/components/shared/destination-card';
import { SectionHeading } from '@/components/shared/section-heading';
import { TrekCard } from '@/components/shared/trek-card';
import { Button } from '@/components/ui/button';
import { Hero } from '@/features/home/hero';
import { TrekSearch } from '@/features/treks/trek-search';
import { listDestinations, listTreks } from '@/lib/api/content';

export const metadata: Metadata = {
  title: 'Trekking in Nepal',
  description:
    'Start planning a trek in Nepal with sample trips in the Everest and Annapurna regions.',
};

export default async function HomePage() {
  const [treks, destinations] = await Promise.all([listTreks(), listDestinations()]);

  return (
    <>
      <Hero />
      <Container className="space-y-12 py-12 sm:space-y-16 sm:py-16">
        <section>
          <SectionHeading title="Find a trek" />
          <TrekSearch />
        </section>
        <section>
          <SectionHeading title="Featured trekking packages" />
          <ul className="grid gap-4 md:grid-cols-3">
            {treks.map((trek) => (
              <li key={trek.slug}>
                <TrekCard trek={trek} />
              </li>
            ))}
          </ul>
        </section>
        <section>
          <SectionHeading title="Popular destinations" />
          <ul className="grid gap-4 sm:grid-cols-2">
            {destinations.map((destination) => (
              <li key={destination.slug}>
                <DestinationCard destination={destination} />
              </li>
            ))}
          </ul>
        </section>
        <section>
          <SectionHeading title="Why Himalayan Crest" />
          <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Compare trip lengths, trail difficulty, and elevation in one place.</li>
            <li>See where sample itineraries make room for acclimatization.</li>
            <li>Read what each sample package includes before comparing prices.</li>
          </ul>
        </section>
        <section className="rounded-xl bg-secondary p-6 sm:p-8">
          <SectionHeading
            title="Start planning your trek"
            description="Choose a route and try the sample trip planning form."
          />
          <Button asChild>
            <Link href="/booking">Plan a trip</Link>
          </Button>
        </section>
      </Container>
    </>
  );
}
