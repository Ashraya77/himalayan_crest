import 'server-only';

import { articles } from '@/data/mock/articles';
import { destinations } from '@/data/mock/destinations';
import { treks } from '@/data/mock/treks';

export async function listTreks({
  query = '',
  destinationSlug,
}: {
  query?: string;
  destinationSlug?: string;
} = {}) {
  const search = query.trim().toLowerCase();

  return treks.filter((trek) => {
    const destination = destinations.find((item) => item.slug === trek.destinationSlug);
    const searchableText = `${trek.title} ${trek.description} ${destination?.name ?? ''}`;
    return (
      (!destinationSlug || trek.destinationSlug === destinationSlug) &&
      searchableText.toLowerCase().includes(search)
    );
  });
}

export async function getTrek(slug: string) {
  return treks.find((trek) => trek.slug === slug);
}

export async function listDestinations() {
  return destinations;
}

export async function getDestination(slug: string) {
  return destinations.find((destination) => destination.slug === slug);
}

export async function listArticles() {
  return articles;
}

export async function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}
