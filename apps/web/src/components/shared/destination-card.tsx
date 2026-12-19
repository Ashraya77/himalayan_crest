import Link from 'next/link';
import { MapPin } from 'lucide-react';
import type { Destination } from '@/types/content';

export function DestinationCard({ destination }: { destination: Destination }) {
  return (
    <article className="rounded-xl border border-border bg-card p-5">
      <MapPin aria-hidden="true" className="mb-3 size-5 text-primary" />
      <h3 className="font-semibold tracking-tight text-2xl">
        <Link
          href={`/destinations/${destination.slug}`}
          className="underline decoration-border underline-offset-4 hover:decoration-primary"
        >
          {destination.name}
        </Link>
      </h3>
      <p className="mt-2 text-muted-foreground">{destination.description}</p>
    </article>
  );
}
