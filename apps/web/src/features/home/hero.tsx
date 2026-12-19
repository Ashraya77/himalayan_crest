import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { heroMedia } from '@/config/hero-media';
import { listTreks } from '@/lib/api/content';
import { featuredTrekMedia } from '@/data/mock/featured-trek-media';
import { HeroTreks } from './hero-treks';
import { HeroMotion } from './hero-motion';
import styles from './hero.module.css';

export async function Hero() {
  const treks = await listTreks();
  return (
    <section id="home-hero" aria-labelledby="home-hero-title" className={styles.hero}>
      <div className={styles.scene}>
        <div className={styles.landscape} aria-hidden="true">
          <Image src={heroMedia.landscape.src} alt="" fill preload sizes="100vw" className={styles.landscapeImage} />
        </div>
        <div className={styles.skyShade} aria-hidden="true" />
        <div className={styles.foreground} aria-hidden="true">
          <svg className={styles.topography} viewBox="0 0 800 420" fill="none">
            <defs>
              <path id="hero-contour" d="M-100 410C70 405 75 270 190 262S350 300 378 190 462 22 570 70 706 186 930 5" />
            </defs>
            {Array.from({ length: 17 }, (_, i) => (
              <use key={i} href="#hero-contour" transform={`translate(${i * 8} ${i * 13})`} />
            ))}
          </svg>
        </div>
        <div className={`site-container ${styles.content}`}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>Nepal · The Himalayas</p>
            <h1 id="home-hero-title" className={styles.title}>
              <span className={styles.titleMask}><span className={styles.titleLine}>Adventure begins</span></span>
              <span className={styles.titleMask}><span className={styles.titleLine}>beyond the ordinary.</span></span>
            </h1>
            <p className={styles.description}>
              Discover Nepal&apos;s legendary trails, hidden valleys, and breathtaking peaks with experienced local guides.
            </p>
            <div className={styles.actions}>
              <Link href="/treks" className={`${styles.cta} ${styles.primaryCta}`}>
                Find your trek <ArrowUpRight aria-hidden="true" className={styles.ctaIcon} size={19} strokeWidth={1.8} />
              </Link>
              <Link href="/booking" className={`${styles.cta} ${styles.secondaryCta}`}>
                Plan a custom journey <ArrowUpRight aria-hidden="true" className={styles.ctaIcon} size={18} strokeWidth={1.8} />
              </Link>
            </div>
          </div>
        </div>
        <div className={styles.trekker} aria-hidden="true">
          <Image src={heroMedia.trekker.src} alt="" fill loading="eager" sizes="(max-width: 639px) 68vw, (max-width: 1023px) 47vw, 39vw" className={styles.trekkerImage} />
        </div>
      </div>

      <div className={`site-container ${styles.content}`}>
        <HeroTreks treks={treks.flatMap(({ slug, title, days }) => {
          const photo = featuredTrekMedia[slug];
          return photo ? [{ slug, title, days, src: photo.src }] : [];
        })} />
      </div>
      <HeroMotion />
    </section>
  );
}
