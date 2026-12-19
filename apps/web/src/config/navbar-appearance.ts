export type NavbarAppearance = 'transparent' | 'light' | 'dark';

interface NavbarRoute {
  top: NavbarAppearance;
  base: NavbarAppearance;
  sections?: Record<string, NavbarAppearance>;
}

// A transparent top overlays the page. Keep text-only detail headers light.
// Sections can override these defaults with data-navbar="light|dark|transparent".
const routes: Record<string, NavbarRoute> = {
  '/': {
    top: 'transparent',
    base: 'light',
    sections: {
      'expedition-archive': 'dark',
      'himalayan-experience': 'dark',
    },
  },
  '/treks': { top: 'dark', base: 'light' },
};

const fallback: NavbarRoute = { top: 'light', base: 'light' };

export function navbarRoute(pathname: string): NavbarRoute {
  return routes[pathname] ?? fallback;
}

export function sectionAppearance(section: HTMLElement, route: NavbarRoute) {
  const value = section.dataset.navbar;
  if (value === 'transparent' || value === 'light' || value === 'dark') return value;
  return route.sections?.[section.id];
}
