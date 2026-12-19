import type { TrekPackage } from '@/types/content';
import { readCatalogFilters } from './catalog-filters';

export interface CatalogueItem extends TrekPackage {
  region: string;
  description: string;
  seasons: string[];
}

export const facets = ['destination', 'difficulty', 'season'] as const;
export type Facet = typeof facets[number];
export type Options = Record<Facet, Map<string, string>>;

export function catalogueOptions(items: CatalogueItem[]): Options {
  const options: Options = { destination: new Map(), difficulty: new Map(), season: new Map() };
  for (const item of items) {
    options.destination.set(item.region, item.destination.name);
    const level = item.difficulty;
    options.difficulty.set(level.toUpperCase(), level[0] + level.slice(1).toLowerCase());
    for (const season of item.seasons) options.season.set(season, season[0].toUpperCase() + season.slice(1));
  }
  return options;
}

export function readQuery(params: URLSearchParams, options: Options) {
  const values = Object.fromEntries(params);
  const filters = readCatalogFilters({ ...values, q: values.q || values.search });
  // Retain valid deep links even when the current snapshot has no matching packages.
  function selected(key: Facet) {
    const values = params.getAll(key).flatMap(value => {
      if (key === 'season') return options.season.has(value) ? [value] : [];
      const parsed = readCatalogFilters({ [key]: value });
      return parsed.destinationSlug ?? parsed.difficulty ?? [];
    });
    return [...new Set(values)];
  }
  return {
    q: filters.query ?? '',
    minDurationDays: filters.minDurationDays?.toString() ?? '',
    maxDurationDays: filters.maxDurationDays?.toString() ?? '',
    destination: selected('destination'),
    difficulty: selected('difficulty'),
    season: selected('season'),
    sort: values.sortBy === 'durationDays' ? (values.direction === 'desc' ? 'desc' : 'asc') : '',
    limit: ['2', '4', '8'].includes(values.limit) ? Number(values.limit) : 4,
    page: /^[1-9]\d{0,5}$/.test(values.page) ? Number(values.page) : 1,
  };
}

export type Query = ReturnType<typeof readQuery>;

export function catalogueUrl(query: Query) {
  const params = new URLSearchParams();
  if (query.q.trim()) params.set('q', query.q.trim());
  for (const key of facets) for (const value of query[key]) params.append(key, value);
  if (query.minDurationDays) params.set('minDurationDays', query.minDurationDays);
  if (query.maxDurationDays) params.set('maxDurationDays', query.maxDurationDays);
  if (query.sort) {
    params.set('sortBy', 'durationDays');
    params.set('direction', query.sort);
  }
  if (query.limit !== 4) params.set('limit', String(query.limit));
  if (query.page > 1) params.set('page', String(query.page));
  return params.size ? `/treks?${params}` : '/treks';
}

export function matchingItems(items: CatalogueItem[], query: Query) {
  const { destination, difficulty, season, sort } = query;
  const search = query.q.trim().toLowerCase();
  const matches = items.filter(item =>
    (!destination.length || destination.includes(item.region)) &&
    (!difficulty.length || difficulty.includes(item.difficulty.toUpperCase())) &&
    (!season.length || season.some(value => item.seasons.includes(value))) &&
    (!query.minDurationDays || item.durationDays >= Number(query.minDurationDays)) &&
    (!query.maxDurationDays || item.durationDays <= Number(query.maxDurationDays)) &&
    [item.title, item.description, item.destination.name, item.slug].some(text => text.toLowerCase().includes(search)),
  );
  return matches.sort((a, b) => sort
    ? (a.durationDays - b.durationDays) * (sort === 'asc' ? 1 : -1)
    : Number(b.isFeatured) - Number(a.isFeatured));
}
