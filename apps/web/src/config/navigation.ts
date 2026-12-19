export type NavigationDestination = {
  label: string;
  href: string | null;
};

export type NavigationItem =
  | { label: string; href: string; children?: never }
  | { label: string; href?: never; children: readonly NavigationDestination[] };

// Product categories are provisional. Unbuilt routes stay visible as plain text.
export const navigationItems: readonly NavigationItem[] = [
  {
    label: 'Explore',
    children: [
      { label: 'All Treks', href: '/treks' },
      { label: 'Trekking', href: '/treks' },
      { label: 'Peak Climbing', href: null },
      { label: 'Cultural Tours', href: null },
    ],
  },
  {
    label: 'Destinations',
    children: [
      { label: 'Annapurna Region', href: '/destinations/annapurna-region' },
      { label: 'Everest Region', href: '/destinations/everest-region' },
      { label: 'Langtang Region', href: null },
      { label: 'Manaslu Region', href: null },
      { label: 'All Destinations', href: '/destinations' },
    ],
  },
  { label: 'Our Story', href: '/about' },
  { label: 'Journal', href: '/blog' },
];

export const planTripLink = { label: 'Plan a Trip', href: '/booking' } as const;

export function isCurrentSection(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function isActiveItem(path: string, item: NavigationItem) {
  return item.children
    ? item.children.some(child => child.href && isCurrentSection(path, child.href))
    : isCurrentSection(path, item.href);
}
