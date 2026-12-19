import type { Trek } from '@/types/content';

const inclusions = ['Trekking guide on trail days', 'Shared teahouse accommodation'];
const exclusions = ['International flights', 'Personal travel insurance', 'Equipment rental'];

export const treks: Trek[] = [
  {
    slug: 'everest-base-camp',
    isFeatured: true,
    title: 'Everest Base Camp',
    destinationSlug: 'everest-region',
    description: 'Follow the Khumbu valley through Sherpa villages toward the foot of Everest.',
    overview:
      'This sample route follows the Dudh Koshi to Namche Bazaar, visits Tengboche, and makes its final approach to base camp from Gorak Shep.',
    days: 14,
    difficulty: 'Challenging',
    maxAltitudeMeters: 5364,
    samplePriceUsd: 1550,
    sampleAvailability: 'Spring and autumn departures',
    highlights: [
      'Namche Bazaar and the upper Khumbu',
      'Tengboche monastery',
      'The moraine trail to Everest Base Camp',
    ],
    itinerary: [
      {
        title: 'Days 1–3 · Kathmandu to Namche',
        description:
          'Prepare in Kathmandu, continue to Lukla, and walk via Phakding to Namche Bazaar.',
      },
      {
        title: 'Days 4–8 · Namche to Lobuche',
        description:
          'Allow for acclimatization in Namche and Dingboche while moving up the valley.',
      },
      {
        title: 'Days 9–14 · Base camp and return',
        description:
          'Visit base camp from Gorak Shep, then descend through the Khumbu and return to Kathmandu.',
      },
    ],
    inclusions,
    exclusions,
  },
  {
    slug: 'annapurna-circuit',
    isFeatured: true,
    title: 'Annapurna Circuit',
    destinationSlug: 'annapurna-region',
    description:
      'Trace the Marsyangdi Valley from forested foothills to the high trail of Thorong La.',
    overview:
      'This sample itinerary crosses contrasting landscapes, with time in Manang before the high pass and a descent into the Kali Gandaki valley.',
    days: 15,
    difficulty: 'Challenging',
    maxAltitudeMeters: 5416,
    samplePriceUsd: 1380,
    sampleAvailability: 'Spring and autumn departures',
    highlights: ['Manang village', 'Thorong La pass', 'Muktinath and the Kali Gandaki valley'],
    itinerary: [
      {
        title: 'Days 1–6 · Foothills to Manang',
        description: 'Follow the valley through Chame and Pisang toward Manang.',
      },
      {
        title: 'Days 7–11 · Manang and Thorong La',
        description:
          'Plan time to acclimatize before the approach to Thorong La and the descent to Muktinath.',
      },
      {
        title: 'Days 12–15 · Kali Gandaki and return',
        description: 'Visit valley settlements and return via Pokhara.',
      },
    ],
    inclusions,
    exclusions,
  },
  {
    slug: 'mardi-himal',
    isFeatured: true,
    title: 'Mardi Himal',
    destinationSlug: 'annapurna-region',
    description: 'Walk from rhododendron forest to an open ridge below Machhapuchhre.',
    overview:
      'This sample route starts near Pokhara and follows a series of forest camps toward sunrise viewpoints on the Mardi Himal ridge.',
    days: 6,
    difficulty: 'Moderate',
    maxAltitudeMeters: 4500,
    samplePriceUsd: 640,
    sampleAvailability: 'Spring and autumn departures',
    highlights: [
      'Rhododendron forest',
      'Machhapuchhre views',
      'Open ridge walking above High Camp',
    ],
    itinerary: [
      {
        title: 'Days 1–2 · Pokhara to Forest Camp',
        description: 'Leave Pokhara for the trailhead and climb through forest toward the ridge.',
      },
      {
        title: 'Days 3–4 · High Camp and viewpoint',
        description:
          'Follow the open ridge toward High Camp and walk to a viewpoint when conditions allow.',
      },
      {
        title: 'Days 5–6 · Return to Pokhara',
        description: 'Descend toward the lower villages and travel back to Pokhara.',
      },
    ],
    inclusions,
    exclusions,
  },
  {
    slug: 'annapurna-sanctuary',
    isFeatured: true,
    title: 'Annapurna Sanctuary',
    destinationSlug: 'annapurna-region',
    description: 'Follow the Modi Khola through bamboo forest to the amphitheatre of Annapurna Base Camp.',
    overview:
      'This sample itinerary starts and ends in Pokhara. Above Chhomrong, the trail follows the river into a basin framed by the peaks of the Annapurna range.',
    days: 10,
    difficulty: 'Challenging',
    maxAltitudeMeters: 4130,
    highlights: ['Chhomrong village', 'Modi Khola valley', 'Annapurna Base Camp'],
    itinerary: [
      {
        title: 'Days 1–3 · Pokhara to Chhomrong',
        description: 'Travel to the foothills and walk through terraced villages to Chhomrong.',
      },
      {
        title: 'Days 4–7 · Into the sanctuary',
        description: 'Follow the valley through Bamboo and Deurali, then pass Machhapuchhre Base Camp on the way to Annapurna Base Camp.',
      },
      {
        title: 'Days 8–10 · Return to Pokhara',
        description: 'Retrace the river trail through the forest and return to Pokhara from the foothills.',
      },
    ],
    inclusions,
    exclusions,
  },
];
