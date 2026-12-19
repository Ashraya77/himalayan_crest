import rooftops from '../../../public/images/archive/mustang.webp';
import trekkers from '@/assets/langtang-trekkers.jpg';
import ridge from '@/data/mock/guide-studies/pass.webp';

export interface VideoSource {
  src: string;
  type: 'video/webm' | 'video/mp4';
}

export interface ExperienceContent {
  eyebrow: string;
  heading: string;
  emphasis: string;
  playLabel: string;
  poster: {
    src: string;
    alt: string;
    credit?: { author: string; source: string; license: string; licenseUrl: string };
  };
  // Supply short, audio-free encodes. The mobile cut is optional.
  teaser?: { sources: VideoSource[]; mobileSources?: VideoSource[] };
  // Only publish verified playable assets. Never probe the full file on page load.
  film?: {
    title: string;
    description?: string;
    sources: VideoSource[];
    tracks?: {
      src: string;
      kind: 'captions' | 'subtitles';
      language: string;
      label: string;
      default?: boolean;
    }[];
  };
}

export const experienceContent: ExperienceContent = {
  eyebrow: 'Langtang National Park',
  heading: 'Last light',
  emphasis: 'over Langtang.',
  playLabel: 'Watch the film',
  poster: {
    src: '/images/experience-langtang.webp',
    alt: 'Sunlight breaks through clouds over layers of blue ridges in Langtang National Park, Nepal.',
    credit: {
      author: 'Sergey Pesterev',
      source: 'https://commons.wikimedia.org/wiki/File:Sunset_in_the_Himalayas.jpg',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
  },
};

// Independent moments across Nepal. Keep public/experience-credits.txt in this order.
export const scenes = [
  {
    location: 'Lo Manthang, Upper Mustang',
    caption: 'Beyond the rooftops.',
    src: rooftops,
    alt: 'Flat rooftops and red monasteries beneath the ochre hills of Lo Manthang.',
  },
  {
    location: 'Langtang Valley',
    caption: 'One step at a time.',
    src: trekkers,
    alt: 'Three trekkers pause on a rocky trail opposite snow-covered peaks.',
  },
  {
    location: 'Approach to Larke La',
    caption: 'The air grows quiet.',
    src: ridge,
    alt: 'A lone trekker in red on a snow ridge beneath clouds on the Manaslu Circuit.',
  },
  {
    location: experienceContent.eyebrow,
    caption: 'The last light.',
    src: experienceContent.poster.src,
    alt: experienceContent.poster.alt,
  },
];
