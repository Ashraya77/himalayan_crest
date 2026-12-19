import type { Destination, FeaturedTrekPhoto, Trek, TrekPackage } from '@/types/content';

// Reference photography for sample trek packages. These are route images, not
// records of Himalayan Crest expeditions. Replace with CMS cover media as it arrives.
export const featuredTrekMedia: Record<string, FeaturedTrekPhoto> = {
  'everest-base-camp': {
    src: '/images/ama-dablam.webp',
    alt: 'Ama Dablam above the rocky Khumbu valley on the Everest Base Camp route',
    position: 'center 47%',
    credit: {
      name: 'Vyacheslav Argenberg',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ama_Dablam_and_the_Himalayas,_Mountains_of_Nepal.jpg',
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
  },
  'annapurna-circuit': {
    src: '/images/featured-annapurna.webp',
    alt: 'Suspension bridge across a turquoise river on the Annapurna Circuit near Manang',
    position: 'center 58%',
    credit: {
      name: 'Anil Bhatta',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Manang,_Annapurna_Circuit_-_Annapurna_Conservation_Area,_Nepal.jpg',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
  },
  'mardi-himal': {
    src: '/images/featured-mardi.webp',
    alt: 'A trekker silhouetted near Machhapuchhre on the Mardi Himal trail at dawn',
    position: 'center 45%',
    credit: {
      name: 'Nir Bahadur Gurung',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Mardi_himal_trek.jpg',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
  },
  'annapurna-sanctuary': {
    src: '/images/destination-abc.webp',
    alt: 'Snow-covered Annapurna peaks above the sanctuary at Annapurna Base Camp',
    credit: {
      name: 'Rosan Harmens',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Annapurna_Base_Camp,_Ghandruk,_Nepal.jpg',
      license: 'CC0',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    },
  },
};

// Keep the sample catalogue conversion outside the presentation components.
export function samplePackages(treks: readonly Trek[], destinations: readonly Destination[]): TrekPackage[] {
  const packages: TrekPackage[] = [];
  for (const trek of treks) {
    const destination = destinations.find(({ slug }) => slug === trek.destinationSlug);
    const photo = featuredTrekMedia[trek.slug];
    if (!destination || !photo) continue;
    packages.push({
      slug: trek.slug,
      isFeatured: trek.isFeatured ?? false,
      title: trek.title,
      destination,
      durationDays: trek.days,
      maxAltitudeMeters: trek.maxAltitudeMeters,
      difficulty: trek.difficulty,
      coverImageUrl: photo.src,
      alt: photo.alt,
      position: photo.position,
      credit: photo.credit,
      startingPrice: trek.samplePriceUsd,
      currency: trek.samplePriceUsd != null ? 'USD' : undefined,
    });
  }
  return packages;
}
