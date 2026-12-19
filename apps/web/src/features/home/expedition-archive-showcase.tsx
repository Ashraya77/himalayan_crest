'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cinematicMotion, motionAllowed } from './cinematic-motion';
import styles from './expedition-archive.module.css';

export function ExpeditionArchiveShowcase({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element || !motionAllowed()) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;

    async function start(scope: HTMLElement) {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      cleanup = () => media.revert();
      const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
      const limited = nav.hardwareConcurrency <= 4 || (nav.deviceMemory ?? 8) <= 4 || nav.connection?.saveData;

      media.add({
        motion: '(prefers-reduced-motion: no-preference)',
        desktop: '(min-width: 1024px) and (min-height: 600px) and (hover: hover)',
      }, (context) => {
        if (!context.conditions?.motion) return;
        const desktop = context.conditions.desktop && !limited;
        const scene = scope.querySelector<HTMLElement>(`.${styles.scene}`)!;
        const intro = scope.querySelector<HTMLElement>(`.${styles.intro}`)!;
        const overlay = scope.querySelector<HTMLElement>(`.${styles.overlay}`)!;

        if (desktop) {
          // Reveal the same photograph throughout, measuring the real content gutters on refresh.
          const sequence = gsap.timeline({
            defaults: { ease: 'none', duration: 1 },
            scrollTrigger: {
              trigger: scene, start: 'top 64%', end: 'top 8%', scrub: 0.32,
              invalidateOnRefresh: true,
            },
          });
          sequence
            .fromTo(`.${styles.window}`, {
              clipPath: () => `inset(0px ${intro.offsetLeft}px ${scene.offsetHeight * 0.29}px ${intro.offsetLeft}px)`,
            }, { clipPath: 'inset(0px 0px 0px 0px)' }, 0)
            .fromTo(`.${styles.cover}`, { scale: 1, yPercent: 0 }, { scale: 1.08, yPercent: -3.5 }, 0)
            .to(`.${styles.masthead}`, { yPercent: -24 }, 0)
            .to(`.${styles.title} span:last-child`, { xPercent: -5 }, 0)
            .fromTo(overlay, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.43 }, 0.57);
        } else {
          gsap.from(`.${styles.window}`, {
            clipPath: 'inset(0 4% 0 4%)', duration: cinematicMotion.imageMask,
            ease: cinematicMotion.ease, clearProps: 'clipPath',
            scrollTrigger: { trigger: scene, start: 'top 92%', once: true },
          });
        }

        scope.querySelectorAll<HTMLElement>(`.${styles.frame}`).forEach((frame) => {
          gsap.fromTo(frame, { clipPath: `inset(0 0 ${desktop ? 32 : 8}% 0)` }, {
            clipPath: 'inset(0 0 0% 0)', duration: cinematicMotion.imageMask,
            ease: cinematicMotion.ease, clearProps: 'clipPath',
            scrollTrigger: { trigger: frame, start: 'top 94%', once: true },
          });
        });
      }, scope);
    }

    void start(element);
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return <div ref={root}>{children}</div>;
}
