export function getSiteUrl(): URL | undefined {
  const raw = process.env.SITE_URL;
  if (!raw) return undefined;

  try {
    const url = new URL(raw);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/'
    ) {
      return undefined;
    }
    return url;
  } catch {
    return undefined;
  }
}

export function isPublicProduction(): boolean {
  return (
    process.env.NODE_ENV === 'production' &&
    process.env.SITE_ENV === 'production' &&
    (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production') &&
    getSiteUrl() !== undefined
  );
}

export function absoluteUrl(path: string): string | undefined {
  const base = getSiteUrl();
  if (!base || !path.startsWith('/') || path.startsWith('//')) return undefined;
  return new URL(path, base).toString();
}
