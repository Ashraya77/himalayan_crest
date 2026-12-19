export interface ArchivePhoto {
  src: string;
  alt: string;
  caption?: string;
  position?: string;
  credit?: {
    name: string;
    sourceUrl: string;
    license: string;
    licenseUrl: string;
  };
}

interface ArchiveFeature {
  title: string;
  region: string;
  summary: string;
  cover: ArchivePhoto;
  gallery: ArchivePhoto[];
  videoUrl?: string;
}

export interface ExpeditionStory extends ArchiveFeature {
  kind: 'expedition';
  slug: string;
  detailHref?: string;
  completedOn?: string;
  maxAltitudeMeters?: number;
  associatedTrekSlug?: string;
}

export interface ArchivePreview extends ArchiveFeature {
  kind: 'preview';
}

// Only verified, published company records belong here. Packages are separate.
export const completedExpeditions: ExpeditionStory[] = [];

function commons(name: string, file: string) {
  return {
    name,
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}`,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  };
}

export const archivePreview: ArchivePreview = {
  kind: 'preview',
  title: 'First light on Manaslu',
  region: 'Gorkha, Nepal',
  summary: 'The valley is still in shadow when the first light catches the summit. For a few minutes, the snow turns gold.',
  cover: {
    src: '/images/archive/manaslu.jpg',
    alt: 'Sunrise lights the twin peaks of Manaslu gold against a dark blue sky.',
    position: '54% 36%',
    credit: {
      ...commons('Ben Tubby', 'Sunrise,_Manaslu.jpg'),
      license: 'CC BY 2.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    },
  },
  gallery: [
    {
      src: '/images/archive/khumbu.webp',
      alt: 'A line of trekkers in bright jackets crossing a rocky slope below a clear blue sky.',
      caption: 'On the trail to Everest Base Camp, Khumbu',
      position: '60% 58%',
      credit: commons('Goutam1962', 'Trekkers_on_the_way_to_Everest_Base_Camp.jpg'),
    },
    {
      src: '/images/archive/phortse.webp',
      alt: 'Two walkers pause beside a stone teahouse beneath strings of prayer flags.',
      caption: 'A pause beneath the prayer flags, Phortse Tenga',
      position: '42% 50%',
      credit: commons('Vyacheslav Argenberg', 'Phortse_Tenga,_Hikers,_Trekkers,_Nepal.jpg'),
    },
    {
      src: '/images/archive/mustang.webp',
      alt: 'Flat roofs and narrow lanes of Lo Manthang surrounded by the ochre hills of Upper Mustang.',
      caption: 'Inside the walls of Lo Manthang, Upper Mustang',
      credit: commons('Megaurab09', 'The_Walled_City_of_Lo_Manthang.jpg'),
    },
    {
      src: '/images/archive/langtang.webp',
      alt: 'Stars trace arcs above snow-covered peaks and the lights of the Langtang valley.',
      caption: 'The turning sky, Langtang National Park',
      credit: commons('Q-lieb-in', 'Starry_night_in_Langtang_National_Park.jpg'),
    },
  ],
};
