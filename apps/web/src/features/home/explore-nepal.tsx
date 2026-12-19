import type { ExploreRegion } from './explore-nepal-data';
import { ExploreNepalMap } from './explore-nepal-map';
import styles from './explore-nepal.module.css';

export function ExploreNepal({ regions }: { regions: ExploreRegion[] }) {
  if (!regions.length) return null;

  return (
    <section id="explore-nepal" aria-labelledby="explore-nepal-title" className={styles.section}>
      <div className={`site-container ${styles.inner}`}>
        <ExploreNepalMap regions={regions} />
      </div>
    </section>
  );
}
