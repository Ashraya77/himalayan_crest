import type { Metadata } from 'next';
import { siteConfig } from '@/config/site';
import { absoluteUrl, getSiteUrl, isPublicProduction } from './site-url';

export function createRootMetadata(): Metadata {
  const indexable = isPublicProduction();
  return {
    metadataBase: getSiteUrl(),
    title: { default: siteConfig.name, template: `%s | ${siteConfig.name}` },
    description: siteConfig.description,
    applicationName: siteConfig.name,
    robots: { index: indexable, follow: indexable },
    openGraph: {
      type: 'website',
      siteName: siteConfig.name,
      title: siteConfig.name,
      description: siteConfig.description,
      locale: 'en_US',
      ...(indexable ? { url: absoluteUrl('/') } : {}),
    },
    twitter: { card: 'summary', title: siteConfig.name, description: siteConfig.description },
  };
}

export function createPageMetadata({
  title,
  description,
  path,
  type = 'website',
}: {
  title: string;
  description: string;
  path: string;
  type?: 'website' | 'article';
}): Metadata {
  const url = isPublicProduction() ? absoluteUrl(path) : undefined;
  return {
    title,
    description,
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: { type, title, description, siteName: siteConfig.name, ...(url ? { url } : {}) },
    twitter: { card: 'summary', title, description },
  };
}
