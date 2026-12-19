import type { FeaturedTrekPhoto } from '@/types/content';

interface Waypoint {
  title: string;
  description: string;
  photo: FeaturedTrekPhoto;
}

export interface WhyContent {
  eyebrow: string;
  heading: string;
  intro: string;
  entries: readonly [Waypoint, ...Waypoint[]];
}

function credit(name: string, file: string) {
  return {
    name,
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}`,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  };
}

export const whyContent: WhyContent = {
  eyebrow: 'The Himalayan Crest difference',
  heading: 'Every step matters.',
  intro: 'Because who you travel with matters as much as where you go.',
  entries: [
    {
      title: 'Born in the Himalayas',
      description: 'A local guide can tell you the story behind a village or a pass. Before you book, ask who will lead your trek, what qualifications they hold and how often they walk that route.',
      photo: {
        src: '/images/archive/phortse.webp',
        alt: 'Walkers beside a stone teahouse beneath prayer flags at Phortse Tenga.',
        position: '42% center',
        credit: credit('Vyacheslav Argenberg', 'Phortse_Tenga,_Hikers,_Trekkers,_Nepal.jpg'),
      },
    },
    {
      title: 'Prepared for every step',
      description: 'Our trek profiles put difficulty, duration and maximum altitude side by side. Use them to compare routes, then check where the itinerary allows time to acclimatize.',
      photo: {
        src: '/images/archive/khumbu.webp',
        alt: 'Trekkers making their way up a rocky slope in the Khumbu.',
        position: '60% 58%',
        credit: credit('Goutam1962', 'Trekkers_on_the_way_to_Everest_Base_Camp.jpg'),
      },
    },
    {
      title: 'Your journey, your pace',
      description: 'Use our trek finder to match a route to your time and fitness. Prefer shorter days or an extra night in a village? Ask which stages can change before you book.',
      photo: {
        src: '/images/featured-annapurna.webp',
        alt: 'A suspension bridge leads across turquoise water near Manang on the Annapurna Circuit.',
        credit: credit('Anil Bhatta', 'Manang,_Annapurna_Circuit_-_Annapurna_Conservation_Area,_Nepal.jpg'),
      },
    },
    {
      title: 'Respect for the mountains',
      description: 'In Lo Manthang, the trail is also someone’s street. Ask before taking portraits, follow local guidance at monasteries and carry your litter out with you.',
      photo: {
        src: '/images/archive/mustang.webp',
        alt: 'The narrow streets and flat rooftops of Lo Manthang surrounded by the hills of Upper Mustang.',
        credit: credit('Megaurab09', 'The_Walled_City_of_Lo_Manthang.jpg'),
      },
    },
  ],
};
