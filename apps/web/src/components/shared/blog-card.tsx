import Link from 'next/link';
import type { BlogArticle } from '@/types/content';

export function BlogCard({ article }: { article: BlogArticle }) {
  return (
    <article className="rounded-xl border border-border bg-card p-5">
      <h3 className="font-semibold tracking-tight text-2xl">
        <Link
          href={`/blog/${article.slug}`}
          className="underline decoration-border underline-offset-4 hover:decoration-primary"
        >
          {article.title}
        </Link>
      </h3>
      <p className="mt-2 text-muted-foreground">{article.description}</p>
    </article>
  );
}
