import type { BlogArticle } from '@/types/content';

export const articles: BlogArticle[] = [
  {
    slug: 'choosing-a-trek-in-nepal',
    title: 'Choosing your first trek in Nepal',
    description: 'Compare time on trail, terrain, and elevation when putting together a shortlist.',
    sections: [
      {
        heading: 'Start with time on trail',
        text: 'Count travel days separately from walking days. A short ridge trek and a longer circuit can offer very different experiences even within the same region.',
      },
      {
        heading: 'Look closely at the route profile',
        text: 'Check the highest point, overnight elevations, and rest days. Distance alone tells you little about how a day on a steep trail will feel.',
      },
    ],
  },
  {
    slug: 'packing-for-a-teahouse-trek',
    title: 'Packing for a teahouse trek',
    description:
      'A starting point for thinking about layers, daily essentials, and shared accommodation.',
    sections: [
      {
        heading: 'Build around layers',
        text: 'A breathable walking layer, a warm layer, and a shell help you adapt as conditions change between shaded forest and exposed ridges.',
      },
      {
        heading: 'Keep essentials within reach',
        text: 'Pack water, a headlamp, and a spare layer where you can find them easily. Check what your accommodation and itinerary provide before finalizing your kit.',
      },
    ],
  },
];
