import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/seo/metadata';
import Link from 'next/link';
import { Container } from '@/components/shared/container';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = createPageMetadata({
  title: 'About',
  description: 'Learn what you can explore and compare in the Himalayan Crest trekking preview.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="About Himalayan Crest"
        description="A trekking website in development for travelers exploring Nepal."
      />
      <Container className="py-10">
        <section className="max-w-2xl">
          <SectionHeading title="Compare routes before planning a trip" />
          <p className="text-muted-foreground">
            Explore sample routes by region, compare their trail profiles, and see how a shorter
            ridge walk differs from a high-altitude circuit.
          </p>
          <Button asChild className="mt-5">
            <Link href="/destinations">Explore destinations</Link>
          </Button>
        </section>
      </Container>
    </>
  );
}
