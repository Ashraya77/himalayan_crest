import type { MetadataRoute } from 'next';
import { absoluteUrl, isPublicProduction } from '@/lib/seo/site-url';

export default function robots(): MetadataRoute.Robots {
  if (!isPublicProduction()) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
