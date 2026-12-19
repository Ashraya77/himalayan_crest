'use client';

import { useEffect } from 'react';
import styles from './top-destinations.module.css';

export function TopDestinationsMotion() {
  useEffect(() => {
    const section = document.getElementById('top-destinations');
    if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const { gsap } = await import('gsap');
      if (disposed) return;
      const context = gsap.context(() => {
        gsap.fromTo(`.${styles.item}`,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.55, stagger: 0.07, ease: 'power2.out', clearProps: 'opacity,transform' },
        );
      }, section);
      cleanup = () => context.revert();
    }, { rootMargin: '0px 0px 80px 0px', threshold: 0.08 });
    observer.observe(section);
    return () => {
      disposed = true;
      observer.disconnect();
      cleanup?.();
    };
  }, []);

  return null;
}
