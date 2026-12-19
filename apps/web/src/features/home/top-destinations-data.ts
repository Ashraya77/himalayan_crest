import type { StaticImageData } from 'next/image';
import tilicho from '../../../public/images/destination-tilicho.webp';
import panchakunda from '../../../public/images/destination-north-abc.webp';
import khumai from '../../../public/images/destination-khumai.webp';
import annapurna from '../../../public/images/destination-abc.webp';
import mardi from '../../../public/images/featured-mardi.webp';
import { listDestinations, listTreks } from '@/lib/api/content';

export interface TopDestination {
  id: string;
  name: string;
  location: string;
  image: string | StaticImageData;
  imageAlt: string;
  imagePosition?: string;
  href: string;
  linkLabel?: string;
  credit: {
    name: string;
    sourceUrl: string;
    license: 'CC0' | 'CC BY-SA 4.0';
  };
}

// Editorial selections and licensed media stay separate from catalogue records.
const selections = [
  {
    id: 'mardi-himal',
    name: 'Mardi Himal',
    location: 'Annapurna Region',
    image: mardi,
    imageAlt: 'Trekker on the Mardi Himal ridge at dawn',
    imagePosition: '25% center',
    credit: { name: 'Nir Bahadur Gurung', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Mardi_himal_trek.jpg', license: 'CC BY-SA 4.0' },
  },
  {
    id: 'annapurna-base-camp',
    name: 'Annapurna Base Camp',
    location: 'Annapurna Sanctuary',
    image: annapurna,
    imageAlt: 'Snow-covered Annapurna peaks seen from base camp',
    imagePosition: '66% center',
    credit: { name: 'Rosan Harmens', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Annapurna_Base_Camp,_Ghandruk,_Nepal.jpg', license: 'CC0' },
  },
  {
    id: 'khumai-korchan',
    name: 'Khumai Danda & Korchan',
    location: 'Kaski · Nepal',
    image: khumai,
    imageAlt: 'Annapurna peaks above the hills of Khumai Danda',
    imagePosition: '38% center',
    credit: { name: 'SPRASAPRADIP', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Annapurna_mountain_from_khumai_dada.jpg', license: 'CC BY-SA 4.0' },
  },
  {
    id: 'north-abc-panchakunda',
    name: 'North ABC & Panchakunda',
    location: 'Myagdi · Nepal',
    image: panchakunda,
    imageAlt: 'Turquoise Panchakunda Lake seen from above near North Annapurna Base Camp',
    imagePosition: '64% center',
    credit: { name: 'Megaurab09', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Frozen_Veins_of_the_Himalayas_-_Panchakunda_from_Above.jpg', license: 'CC BY-SA 4.0' },
  },
  {
    id: 'tilicho-lake',
    name: 'Tilicho Lake',
    location: 'Manang · Nepal',
    image: tilicho,
    imageAlt: 'Blue waters of Tilicho Lake beneath the surrounding mountains',
    imagePosition: '34% center',
    credit: { name: 'Krishna Pokhrel', sourceUrl: 'https://commons.wikimedia.org/wiki/File:View_of_Telicho_Lake,.jpg', license: 'CC BY-SA 4.0' },
  },
] satisfies readonly Omit<TopDestination, 'href'>[];

export async function getTopDestinations(): Promise<TopDestination[]> {
  const [regions, treks] = await Promise.all([listDestinations(), listTreks()]);
  const fallback = regions.some(({ slug }) => slug === 'annapurna-region')
    ? '/destinations/annapurna-region'
    : '/destinations';

  return selections.map((selection) => {
    const region = regions.find(({ slug }) => slug === selection.id);
    const trek = treks.find(({ slug }) => slug === selection.id);
    if (region) return { ...selection, name: region.name, href: `/destinations/${region.slug}` };
    if (trek) return { ...selection, name: trek.title, href: `/treks/${trek.slug}` };
    const overview = fallback === '/destinations' ? 'All destinations' : 'Annapurna Region overview';
    return { ...selection, href: fallback, linkLabel: `${selection.name} — ${overview}` };
  });
}
