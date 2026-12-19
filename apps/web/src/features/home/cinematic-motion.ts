// Shared motion vocabulary for the homepage. Keep interaction and navigation
// available before these optional animations run.
type Gsap = typeof import('gsap').gsap;

export const cinematicMotion = {
  ease: 'power2.out',
  entrance: 0.65,
  imageMask: 0.78,
  stagger: 0.1,
} as const;

export function motionAllowed() {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isInViewport(element: Element) {
  const bounds = element.getBoundingClientRect();
  return bounds.bottom > 0 && bounds.top < window.innerHeight && !document.hidden;
}

export function observeOnce(element: Element, callback: () => void, options?: IntersectionObserverInit) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    callback();
  }, options);
  observer.observe(element);
  return () => observer.disconnect();
}

export function revealImageMask(
  gsap: Gsap,
  targets: gsap.TweenTarget,
  { duration = cinematicMotion.imageMask, stagger = 0, clear = true }: {
    duration?: number;
    stagger?: number;
    clear?: boolean;
  } = {},
) {
  return gsap.fromTo(targets,
    { clipPath: 'inset(0 0 100% 0)' },
    {
      clipPath: 'inset(0 0 0% 0)',
      duration,
      stagger,
      ease: cinematicMotion.ease,
      ...(clear ? { clearProps: 'clipPath' } : {}),
    },
  );
}

export function addLayeredParallax(
  gsap: Gsap,
  trigger: Element,
  layers: ReadonlyArray<{ target: gsap.TweenTarget; travelY: number }>,
) {
  return layers.map(({ target, travelY }) => gsap.to(target, {
    y: travelY,
    ease: 'none',
    scrollTrigger: { trigger, start: 'top top', end: 'bottom top', scrub: true },
  }));
}
