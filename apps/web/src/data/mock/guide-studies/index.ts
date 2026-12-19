import type { PublicGuideProfile } from '@/features/home/guide-profiles';
import guide from './guide.webp';
import headwall from './headwall.webp';
import trail from './trail.webp';
import annapurna from './annapurna.webp';
import pass from './pass.webp';

function credit(author: string, file: string, license = 'by/2.0') {
  return {
    author,
    source: `https://commons.wikimedia.org/wiki/File:${file}.jpg`,
    license: `CC ${license.replace('/', ' ').toUpperCase()}`,
    licenseUrl: `https://creativecommons.org/licenses/${license}/`,
  };
}

// Documentary captions only. Unnamed subjects use place titles instead of identities.
export const studies: readonly PublicGuideProfile[] = [
  {
    fullName: 'Ang Kami Sherpa',
    role: 'Mountain guide · Island Peak',
    biography: 'In April 2007, photographer McKay Savage followed Ang Kami Sherpa up Island Peak. On the steep wall below the summit, the two climbed together on a red rope.',
    portrait: {
      src: guide,
      alt: 'Ang Kami Sherpa in a blue jacket and headlamp in front of a wall of glacial ice.',
      credit: credit('McKay Savage', 'Sherpa_guide'),
    },
    supporting: [{
      src: headwall,
      alt: 'Ang Kami Sherpa and McKay Savage climbing the snowy summit wall of Island Peak.',
      credit: credit('McKay Savage', 'Nepal_-_Island_Peak_-_009_-_Climbing_the_sumnmit_headwall'),
    }],
  },
  {
    fullName: 'Yak Kharka',
    role: 'Porters · Annapurna Circuit',
    biography: 'Near Yak Kharka, two porters pause at the edge of the trail. A few steps ahead, the path bends out of sight between the steep sides of the valley.',
    portrait: {
      src: trail,
      alt: 'Porters carrying packs past two people resting on the trail near Yak Kharka.',
      position: '58% center',
      credit: credit('Dmitry A. Mottl', 'Nepali_porters', 'by-sa/3.0'),
    },
    supporting: [{
      src: annapurna,
      alt: 'Porters crossing golden grassland beneath Gandharwa Chuli on the Annapurna Base Camp route.',
      position: 'center 91%',
      credit: credit('Mithunkunwar9', 'Mountain_and_porter', 'by-sa/4.0'),
    }],
  },
  {
    fullName: 'Larke La',
    role: 'Trekker · Manaslu Circuit',
    biography: 'On the approach to Larke La, a red jacket stands out against the snow. From across the ridge, the lone walker gives a sense of the scale of the pass.',
    portrait: {
      src: pass,
      alt: 'A trekker in red on a snow-covered ridge on the way to Larke La.',
      position: '56% center',
      credit: credit('Gaurav Bhandari', 'Standing_Tall_Amidst_the_Majestic_Himalayas', 'by-sa/4.0'),
    },
    supporting: [{
      src: '/images/archive/manaslu.jpg',
      alt: 'The first light of sunrise catches the summit of Manaslu.',
      credit: credit('Ben Tubby', 'Sunrise,_Manaslu'),
    }],
  },
];
