import type { MetadataRoute } from 'next';
import { absoluteUrl, isPublicProduction } from '@/lib/seo/site-url';

export default function sitemap(): MetadataRoute.Sitemap {
  if (!isPublicProduction()) return [];
  return ['/', '/treks', '/destinations', '/about', '/blog', '/contact']
    .map((path) => absoluteUrl(path))
    .filter((url): url is string => Boolean(url))
    .map((url) => ({ url }));
}
