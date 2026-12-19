import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/shared/container';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeading } from '@/components/shared/section-heading';
import { getArticle, listArticles } from '@/lib/api/content';
import { createPageMetadata } from '@/lib/seo/metadata';

export async function generateStaticParams() {
  const articles = await listArticles();
  return articles.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/blog/[slug]'>): Promise<Metadata> {
  const article = await getArticle((await params).slug);
  if (!article) notFound();

  return createPageMetadata({ title: article.title, description: article.description, path: `/blog/${article.slug}`, type: 'article' });
}

export default async function ArticlePage({ params }: PageProps<'/blog/[slug]'>) {
  const article = await getArticle((await params).slug);
  if (!article) notFound();

  return (
    <article>
      <PageHeader title={article.title} description={article.description} />
      <Container className="py-10">
        <div className="max-w-2xl space-y-8">
          {article.sections.map(({ heading, text }) => (
            <section key={heading}>
              <SectionHeading title={heading} />
              <p className="text-muted-foreground">{text}</p>
            </section>
          ))}
          <Link href="/blog" className="inline-block font-semibold underline">
            Back to the journal
          </Link>
        </div>
      </Container>
    </article>
  );
}
