import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/shared/container';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { Button } from '@/components/ui/button';
import { TrekItinerary } from '@/features/treks/trek-itinerary';
import { getTrek, listTreks } from '@/lib/api/content';
import { createPageMetadata } from '@/lib/seo/metadata';

export async function generateStaticParams() {
  const treks = await listTreks();
  return treks.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/treks/[slug]'>): Promise<Metadata> {
  const trek = await getTrek((await params).slug);
  if (!trek) notFound();

  return createPageMetadata({ title: trek.title, description: trek.description, path: `/treks/${trek.slug}` });
}

export default async function TrekPage({ params }: PageProps<'/treks/[slug]'>) {
  const trek = await getTrek((await params).slug);
  if (!trek) notFound();

  return (
    <>
      <PageHeader title={trek.title} description={trek.description}>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          <div>
            <dt className="text-sm text-muted-foreground">Duration</dt>
            <dd>{trek.days} days</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Difficulty</dt>
            <dd>{trek.difficulty}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Highest point</dt>
            <dd>{trek.maxAltitudeMeters.toLocaleString('en-US')} m</dd>
          </div>
        </dl>
      </PageHeader>
      <Container className="grid items-start gap-10 py-10 md:grid-cols-[2fr_1fr]">
        <div className="space-y-9">
          <section>
            <SectionHeading title="Overview" />
            <p className="text-muted-foreground">{trek.overview}</p>
          </section>
          <section>
            <SectionHeading title="Trip highlights" />
            <ul className="list-disc space-y-2 pl-5">
              {trek.highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          </section>
          <section>
            <SectionHeading title="Sample itinerary" />
            <TrekItinerary itinerary={trek.itinerary} />
          </section>
          <section>
            <SectionHeading title="Inclusions and exclusions" />
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <h3 className="mb-2 font-semibold">Included</h3>
                <ul className="list-disc space-y-2 pl-5">
                  {trek.inclusions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 font-semibold">Excluded</h3>
                <ul className="list-disc space-y-2 pl-5">
                  {trek.exclusions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>
        <aside className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold tracking-tight text-2xl">
            {trek.samplePriceUsd != null || trek.sampleAvailability ? 'Pricing and availability' : 'Plan your trek'}
          </h2>
          {trek.samplePriceUsd != null && (
            <p className="mt-3 font-semibold">
              Sample price · ${trek.samplePriceUsd.toLocaleString('en-US')} USD per person
            </p>
          )}
          {trek.sampleAvailability && (
            <p className="mt-2 text-sm text-muted-foreground">
              Sample availability · {trek.sampleAvailability}
            </p>
          )}
          <Button asChild className="mt-5">
            <Link href={{ pathname: '/booking', query: { trek: trek.slug } }}>
              Open reservation form
            </Link>
          </Button>
        </aside>
      </Container>
    </>
  );
}
