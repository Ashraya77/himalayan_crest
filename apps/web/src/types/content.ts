export interface Trek {
  slug: string;
  title: string;
  destinationSlug: string;
  description: string;
  overview: string;
  days: number;
  difficulty: 'Moderate' | 'Challenging';
  maxAltitudeMeters: number;
  samplePriceUsd: number;
  sampleAvailability: string;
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
