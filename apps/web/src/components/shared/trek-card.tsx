import Link from 'next/link';
import type { Trek } from '@/types/content';

export function TrekCard({ trek }: { trek: Trek }) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">
        {trek.days} days · {trek.difficulty}
      </p>
      <h3 className="mt-2 font-semibold tracking-tight text-2xl">
        <Link
          href={`/treks/${trek.slug}`}
          className="underline decoration-border underline-offset-4 hover:decoration-primary"
        >
          {trek.title}
        </Link>
      </h3>
      <p className="mt-2 grow text-muted-foreground">{trek.description}</p>
      {trek.samplePriceUsd != null && (
        <p className="mt-5 text-sm font-semibold">
          Sample price · ${trek.samplePriceUsd.toLocaleString('en-US')} USD per person
        </p>
      )}
    </article>
  );
}
