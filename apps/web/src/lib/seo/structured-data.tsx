import { siteConfig } from '@/config/site';
import { absoluteUrl, isPublicProduction } from './site-url';

type JsonLdValue = Record<string, unknown>;

export function organizationSchema(): JsonLdValue | undefined {
  const url = absoluteUrl('/');
  if (!isPublicProduction() || !url) return undefined;
  return { '@context': 'https://schema.org', '@type': 'Organization', name: siteConfig.name, url };
}

export function breadcrumbSchema(items: { name: string; path: string }[]): JsonLdValue | undefined {
  if (!isPublicProduction() || items.length === 0) return undefined;
  const list = items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path),
  }));
  if (list.some((item) => !item.item)) return undefined;
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list };
}

export function articleSchema(input: {
  headline: string;
  description: string;
  path: string;
  datePublished?: string;
  dateModified?: string;
  authorName?: string;
}): JsonLdValue | undefined {
  const url = absoluteUrl(input.path);
  if (!isPublicProduction() || !url) return undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    description: input.description,
    mainEntityOfPage: url,
    ...(input.datePublished ? { datePublished: input.datePublished } : {}),
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
    ...(input.authorName ? { author: { '@type': 'Person', name: input.authorName } } : {}),
  };
}

export function touristTripSchema(input: {
  name: string;
  description: string;
  path: string;
  touristType?: string;
}): JsonLdValue | undefined {
  const url = absoluteUrl(input.path);
  if (!isPublicProduction() || !url) return undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: input.name,
    description: input.description,
    url,
    ...(input.touristType ? { touristType: input.touristType } : {}),
  };
}

export function JsonLd({ data }: { data: JsonLdValue | undefined }) {
  if (!data) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
