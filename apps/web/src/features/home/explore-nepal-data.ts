import type { Destination, Trek } from '@/types/content';
import { terrainDestinations } from './terrain-destinations';

export interface ExploreRegion {
  slug: string;
  name: string;
  description: string;
  anchor: string;
  marker: { left: string; top: string };
  image: { src: string; alt: string; position: string; credit: { name: string; url: string; license: string; licenseUrl: string } };
  journeys: Pick<Trek, 'title' | 'slug' | 'days' | 'description'>[];
}

// Local reference imagery and representative coordinates for supported catalogue
// destinations. Replace the imagery with approved CMS media when available.
const regionMedia: Record<string, {
  anchor: string;
  image: ExploreRegion['image'];
}> = {
  'annapurna-region': {
    anchor: 'Annapurna Base Camp',
    image: {
      src: '/images/destination-tilicho.webp',
      alt: 'Tilicho Lake beneath the peaks of the Annapurna range in Manang.',
      position: 'center 15%',
      credit: {
        name: 'Krishna Pokhrel',
        url: 'https://commons.wikimedia.org/wiki/File:View_of_Telicho_Lake,.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    },
  },
  'everest-region': {
    anchor: 'Everest Base Camp',
    image: {
      src: '/images/archive/phortse.webp',
      alt: 'Two walkers beside a stone teahouse beneath strings of prayer flags at Phortse Tenga.',
      position: 'center 55%',
      credit: {
        name: 'Vyacheslav Argenberg',
        url: 'https://commons.wikimedia.org/wiki/File:Phortse_Tenga,_Hikers,_Trekkers,_Nepal.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    },
  },
};

export function getExploreRegions(destinations: Destination[], treks: Trek[]): ExploreRegion[] {
  return destinations.flatMap((destination) => {
    const media = regionMedia[destination.slug];
    const location = terrainDestinations.find(({ name }) => name === media?.anchor);
    if (!media || !location) return [];

    const journeys = treks
      .filter((trek) => trek.destinationSlug === destination.slug)
      .map(({ slug, title, days, description }) => ({ slug, title, days, description }))
      .sort((a, b) => a.days - b.days);
    if (!journeys.length) return [];

    // North-up relief.webp grid, without the 3D model's tilt (docs/nepal-terrain-map.md).
    const [lon, lat] = location.point;
    return [{
      slug: destination.slug,
      name: destination.name.replace(/ Region$/, ''),
      description: destination.description,
      ...media,
      marker: { left: `${100 * (lon - 79.95) / 8.4}%`, top: `${100 * (30.59 - lat) / 4.44}%` },
      journeys,
    }];
  }).sort((a, b) => b.journeys.length - a.journeys.length);
}
