import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/shared/container';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { PreviewForm } from '@/features/forms/preview-form';
import { listTreks } from '@/lib/api/content';

export const metadata: Metadata = {
  title: 'Plan a Trip',
  description: 'Try the sample reservation form for a trekking route in Nepal.',
  robots: { index: false, follow: false },
};

export default function BookingPage({ searchParams }: PageProps<'/booking'>) {
  return (
    <>
      <PageHeader
        title="Plan a trip"
        description="Choose a trek and enter sample traveler details."
      />
      <Container className="py-10">
        <section className="max-w-xl">
          <SectionHeading title="Reservation preview" />
          <p id="preview-note" className="text-sm text-muted-foreground">
            This preview uses local validation. The reservation form is not connected to a backend.
          </p>
          <Suspense
            fallback={
              <p role="status" className="mt-4">
                Loading trek options…
              </p>
            }
          >
            <BookingForm searchParams={searchParams} />
          </Suspense>
        </section>
      </Container>
    </>
  );
}

async function BookingForm({ searchParams }: Pick<PageProps<'/booking'>, 'searchParams'>) {
  const [{ trek }, allTreks] = await Promise.all([searchParams, listTreks()]);
  const treks = allTreks.map(({ slug, title }) => ({ slug, title }));
  const selectedTrek = treks.find(({ slug }) => slug === trek)?.slug ?? '';

  return (
    <PreviewForm key={selectedTrek} kind="booking" treks={treks} selectedTrek={selectedTrek} />
  );
}
