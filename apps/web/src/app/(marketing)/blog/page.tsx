import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/seo/metadata';
import { BlogCard } from '@/components/shared/blog-card';
import { Container } from '@/components/shared/container';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { listArticles } from '@/lib/api/content';

export const metadata: Metadata = createPageMetadata({
  title: 'Trekking Journal',
  description: 'Read sample guides on choosing a trek and packing for Nepal’s teahouse trails.',
  path: '/blog',
});

export default async function BlogPage() {
  const articles = await listArticles();

  return (
    <>
      <PageHeader
        title="Trekking journal"
        description="Read about choosing a route and getting ready for days on the trail."
      />
      <Container className="py-10">
        <SectionHeading title="Planning guides" />
        <ul className="grid gap-4 sm:grid-cols-2">
          {articles.map((article) => (
            <li key={article.slug}>
              <BlogCard article={article} />
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
