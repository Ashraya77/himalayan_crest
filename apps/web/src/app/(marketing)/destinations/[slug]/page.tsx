import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/shared/container';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { TrekCard } from '@/components/shared/trek-card';
import { getDestination, listDestinations, listTreks } from '@/lib/api/content';
import { createPageMetadata } from '@/lib/seo/metadata';

export async function generateStaticParams() {
  const destinations = await listDestinations();
  return destinations.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/destinations/[slug]'>): Promise<Metadata> {
  const destination = await getDestination((await params).slug);
  if (!destination) notFound();

  return createPageMetadata({ title: destination.name, description: destination.description, path: `/destinations/${destination.slug}` });
}

export default async function DestinationPage({ params }: PageProps<'/destinations/[slug]'>) {
  const { slug } = await params;
  const destination = await getDestination(slug);
  if (!destination) notFound();

  const treks = await listTreks({ destinationSlug: slug });

  return (
    <>
      <PageHeader title={destination.name} description={destination.description} />
      <Container className="space-y-8 py-10">
        <section>
          <SectionHeading title="About the region" />
          <p className="max-w-2xl text-muted-foreground">{destination.overview}</p>
        </section>
        <section>
          <SectionHeading title="Treks in this region" />
          <ul className="grid gap-4 md:grid-cols-3">
            {treks.map((trek) => (
              <li key={trek.slug}>
                <TrekCard trek={trek} />
              </li>
            ))}
          </ul>
        </section>
      </Container>
    </>
  );
}
