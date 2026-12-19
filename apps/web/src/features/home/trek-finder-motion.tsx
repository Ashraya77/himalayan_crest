'use client';

import { useEffect } from 'react';
import { motionAllowed, observeOnce } from './cinematic-motion';
import styles from './trek-finder.module.css';

export function TrekFinderMotion() {
  useEffect(() => {
    const section = document.getElementById('trek-finder');
    if (!section || !motionAllowed()) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;
    const disconnect = observeOnce(section, async () => {
      const { gsap } = await import('gsap');
      if (disposed) return;
      const context = gsap.context(() => {
        gsap.fromTo(
          [`.${styles.intro}`, `.${styles.routes}`],
          { opacity: 0.55, y: 13 },
          { opacity: 1, y: 0, duration: 0.65, stagger: 0.08, ease: 'power2.out' },
        );
      }, section);
      cleanup = () => context.revert();
    }, { threshold: 0.12 });
    return () => {
      disposed = true;
      disconnect();
      cleanup?.();
    };
  }, []);

  return null;
}
