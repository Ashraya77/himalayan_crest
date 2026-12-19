'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cinematicMotion, motionAllowed, observeOnce } from './cinematic-motion';
import styles from './about-himalayan-crest.module.css';

export function AboutMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element || !motionAllowed() || !('IntersectionObserver' in window)) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;
    const disconnect = observeOnce(element, async () => {
      const { gsap } = await import('gsap');
      if (disposed || !motionAllowed()) return;
      const media = gsap.matchMedia();
      media.add('(prefers-reduced-motion: no-preference)', () => {
        // Keep both the scene and the copy visible throughout the entrance.
        gsap.from(`.${styles.frame} img`, {
          clipPath: 'inset(0 5% 0 0)',
          duration: cinematicMotion.imageMask,
          ease: cinematicMotion.ease,
          clearProps: 'clipPath',
        });
        gsap.from(`.${styles.copy}`, {
          opacity: 0.7,
          y: 10,
          duration: cinematicMotion.entrance,
          ease: cinematicMotion.ease,
          clearProps: 'opacity,transform',
        });
      }, element);
      cleanup = () => media.revert();
    }, { threshold: 0.08 });

    return () => {
      disposed = true;
      disconnect();
      cleanup?.();
    };
  }, []);

  return <div ref={root} className={styles.layout}>{children}</div>;
}
