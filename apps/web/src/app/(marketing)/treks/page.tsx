import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Container } from '@/components/shared/container';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { TrekCard } from '@/components/shared/trek-card';
import { TrekSearch } from '@/features/treks/trek-search';
import { listTreks } from '@/lib/api/content';

export const metadata: Metadata = {
  title: 'Treks',
  description:
    'Compare sample itineraries for Everest Base Camp, Annapurna Circuit, and Mardi Himal.',
};

export default function TreksPage({ searchParams }: PageProps<'/treks'>) {
  return (
    <>
      <PageHeader
        title="Treks in Nepal"
        description="Find a sample route by trek name or region."
      />
      <Container className="py-10">
        <Suspense fallback={<p role="status">Loading treks…</p>}>
          <TrekResults searchParams={searchParams} />
        </Suspense>
      </Container>
    </>
  );
}

async function TrekResults({ searchParams }: Pick<PageProps<'/treks'>, 'searchParams'>) {
  const { q } = await searchParams;
  const query = (typeof q === 'string' ? q : (q?.[0] ?? '')).slice(0, 100).trim();
  const treks = await listTreks({ query });

  return (
    <>
      <TrekSearch query={query} />
      <section className="mt-8">
        <SectionHeading title={query ? 'Search results' : 'All treks'} />
        {treks.length ? (
          <ul className="grid gap-4 md:grid-cols-3">
            {treks.map((trek) => (
              <li key={trek.slug}>
                <TrekCard trek={trek} />
              </li>
            ))}
          </ul>
        ) : (
          <p>
            No treks matched “{query}”.{' '}
            <Link href="/treks" className="underline">
              View all treks
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
