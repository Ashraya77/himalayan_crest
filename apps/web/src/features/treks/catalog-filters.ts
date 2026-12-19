import type { Trek } from '@/types/content';

// The web catalogue currently uses sample treks. Keep its filters aligned with
// the public package query names so the source can change without changing URLs.
export type CatalogDifficulty = 'EASY' | 'MODERATE' | 'CHALLENGING' | 'DIFFICULT';

export interface CatalogFilters {
  query?: string;
  destinationSlug?: string;
  difficulty?: CatalogDifficulty;
  minDurationDays?: number;
  maxDurationDays?: number;
}

type SearchValues = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return typeof value === 'string' ? value : (value?.[0] ?? '');
}

function positiveDays(value: string) {
  if (!/^\d+$/.test(value)) return undefined;
  const days = Number(value);
  return Number.isSafeInteger(days) && days > 0 && days <= 2147483647 ? days : undefined;
}

export function readCatalogFilters(values: SearchValues): CatalogFilters {
  const difficulty = first(values.difficulty);
  const destination = first(values.destination).trim().toLowerCase();
  return {
    query: first(values.q).slice(0, 100).trim() || undefined,
    destinationSlug: destination.length <= 180 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(destination)
      ? destination
      : undefined,
    difficulty: ['EASY', 'MODERATE', 'CHALLENGING', 'DIFFICULT'].includes(difficulty)
      ? (difficulty as CatalogDifficulty)
      : undefined,
    minDurationDays: positiveDays(first(values.minDurationDays)),
    maxDurationDays: positiveDays(first(values.maxDurationDays)),
  };
}

export function matchesCatalogFilters(trek: Trek, filters: CatalogFilters) {
  return (
    (!filters.destinationSlug || trek.destinationSlug === filters.destinationSlug) &&
    (!filters.difficulty || trek.difficulty.toUpperCase() === filters.difficulty) &&
    (!filters.minDurationDays || trek.days >= filters.minDurationDays) &&
    (!filters.maxDurationDays || trek.days <= filters.maxDurationDays)
  );
}
