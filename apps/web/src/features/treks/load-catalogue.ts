import 'server-only';

import { samplePackages } from '@/data/mock/featured-trek-media';
import { listDestinations, listTreks } from '@/lib/api/content';
import type { CatalogueItem } from './catalogue-query';

export async function loadCatalogue(): Promise<CatalogueItem[]> {
  const [treks, destinations] = await Promise.all([listTreks(), listDestinations()]);
  const bySlug = new Map(treks.map((trek) => [trek.slug, trek]));

  return samplePackages(treks, destinations).map((pkg) => {
    const trek = bySlug.get(pkg.slug)!;
    // Sample prices aren't public quotes. Only index seasons explicitly listed
    // in the sample data. No live departures are inferred from these tags.
    return {
      ...pkg,
      destination: { name: pkg.destination.name },
      startingPrice: null,
      currency: undefined,
      region: trek.destinationSlug,
      description: trek.description,
      seasons: trek.sampleAvailability === 'Spring and autumn departures' ? ['spring', 'autumn'] : [],
    };
  });
}
