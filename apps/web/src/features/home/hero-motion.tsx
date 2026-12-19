'use client';

import { useEffect } from 'react';
import { motionAllowed } from './cinematic-motion';
import styles from './hero.module.css';

export function HeroMotion() {
  useEffect(() => {
    const hero = document.getElementById('home-hero');
    if (!hero || !motionAllowed()) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;

    async function start() {
      const { gsap } = await import('gsap');
      if (disposed || !hero) return;
      const desktopMotion = window.matchMedia('(min-width: 1024px)').matches;
      if (desktopMotion) {
        const { ScrollTrigger } = await import('gsap/ScrollTrigger');
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger);
      }

      const context = gsap.context(() => {
        const entrance = gsap.timeline({ defaults: { ease: 'power2.out' } });
        entrance
          .fromTo(`.${styles.trekker}`, { opacity: 0.78, x: 12 }, { opacity: 1, x: 0, duration: 0.9 }, 0.05)
          .fromTo(`.${styles.eyebrow}`, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.55 }, 0.12)
          .fromTo(`.${styles.titleLine}`, { yPercent: 105 }, { yPercent: 0, duration: 0.8, stagger: 0.09 }, 0.2)
          .fromTo(`.${styles.description}`, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.62 }, 0.48)
          .fromTo(`.${styles.cta}`, { opacity: 0.65, y: 8 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.07 }, 0.55);

        if (desktopMotion) {
          entrance.fromTo(`.${styles.topography}`, { opacity: 0 }, { opacity: 1, duration: 1.1 }, 0.65);
          const scroll = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
          gsap.to(`.${styles.landscape}`, { y: 14, scale: 1.045, transformOrigin: '50% 48%', ease: 'none', scrollTrigger: scroll });
          gsap.to(`.${styles.skyShade}`, { y: 5, ease: 'none', scrollTrigger: scroll });
          gsap.to(`.${styles.foreground}`, { y: -10, ease: 'none', scrollTrigger: scroll });
          gsap.to(`.${styles.trekker}`, { y: -32, ease: 'none', scrollTrigger: scroll });
          gsap.to(`.${styles.copy}`, {
            y: -64,
            opacity: 0,
            ease: 'none',
            scrollTrigger: { trigger: hero, start: 'top top', end: 'top+=430 top', scrub: true },
          });
        }
      }, hero);
      cleanup = () => context.revert();
    }

    void start();
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return null;
}
