'use client';

import { useEffect } from 'react';
import { motionAllowed, revealImageMask } from './cinematic-motion';
import styles from './featured-treks.module.css';

export function FeaturedTreksMotion() {
  useEffect(() => {
    const section = document.getElementById('featured-treks');
    if (!section || !motionAllowed()) return;

    const media = Array.from(section.querySelectorAll<HTMLElement>(`.${styles.media}`));
    let disposed = false;
    const cleanups: Array<() => void> = [];
    const observer = new IntersectionObserver(async (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .map((entry) => entry.target as HTMLElement)
        .sort((a, b) => media.indexOf(a) - media.indexOf(b));
      if (!visible.length) return;
      visible.forEach((element) => observer.unobserve(element));
      const { gsap } = await import('gsap');
      if (disposed) return;
      const context = gsap.context(() => {
        revealImageMask(gsap, visible, { duration: 0.85, stagger: 0.13, clear: false });
      }, section);
      cleanups.push(() => context.revert());
    }, { rootMargin: '0px 0px 80px 0px', threshold: 0.06 });
    media.forEach((element) => observer.observe(element));
    return () => {
      disposed = true;
      observer.disconnect();
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return null;
}
