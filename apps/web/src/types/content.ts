import type { CatalogDifficulty } from '@/features/treks/catalog-filters';

export interface Trek {
  slug: string;
  isFeatured?: boolean;
  title: string;
  destinationSlug: string;
  description: string;
  overview: string;
  days: number;
  difficulty: 'Moderate' | 'Challenging';
  maxAltitudeMeters: number;
  samplePriceUsd?: number;
  sampleAvailability?: string;
  highlights: string[];
  itinerary: { title: string; description: string }[];
  inclusions: string[];
  exclusions: string[];
}

export interface Destination {
  slug: string;
  name: string;
  description: string;
  overview: string;
}

export interface BlogArticle {
  slug: string;
  title: string;
  description: string;
  sections: { heading: string; text: string }[];
}

export interface FeaturedTrekPhoto {
  src: string;
  alt: string;
  position?: string;
  credit?: {
    name: string;
    sourceUrl: string;
    license: string;
    licenseUrl: string;
  };
}

export interface TrekPackage extends Pick<Trek, 'slug' | 'title' | 'maxAltitudeMeters'>,
  Pick<FeaturedTrekPhoto, 'alt' | 'position' | 'credit'> {
  isFeatured: boolean;
  destination: Pick<Destination, 'name'>;
  durationDays: number;
  difficulty: Trek['difficulty'] | CatalogDifficulty;
  coverImageUrl: string;
  startingPrice?: number | string | null;
  currency?: string;
}
