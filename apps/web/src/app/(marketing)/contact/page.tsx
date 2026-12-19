import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/seo/metadata';
import { Container } from '@/components/shared/container';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { PreviewForm } from '@/features/forms/preview-form';

export const metadata: Metadata = createPageMetadata({
  title: 'Contact',
  description: 'Preview the contact form for questions about trekking routes and trip planning.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="Contact"
        description="Try the inquiry form for questions about routes and trip planning."
      />
      <Container className="py-10">
        <section className="max-w-xl">
          <SectionHeading title="Trip inquiry" />
          <p id="preview-note" className="text-sm text-muted-foreground">
            This preview uses local validation. The contact form is not connected to a backend.
          </p>
          <PreviewForm kind="contact" />
        </section>
      </Container>
    </>
  );
}
