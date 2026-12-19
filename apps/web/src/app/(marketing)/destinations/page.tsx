import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/seo/metadata';
import { Container } from '@/components/shared/container';
import { DestinationCard } from '@/components/shared/destination-card';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { listDestinations } from '@/lib/api/content';

export const metadata: Metadata = createPageMetadata({
  title: 'Destinations',
  description: 'Explore the Everest and Annapurna trekking regions of Nepal.',
  path: '/destinations',
});

export default async function DestinationsPage() {
  const destinations = await listDestinations();

  return (
    <>
      <PageHeader
        title="Destinations"
        description="Explore Nepal’s trekking regions, from the Khumbu to the hills above Pokhara."
      />
      <Container className="py-10">
        <SectionHeading title="Trekking regions" />
        <ul className="grid gap-4 sm:grid-cols-2">
          {destinations.map((destination) => (
            <li key={destination.slug}>
              <DestinationCard destination={destination} />
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
