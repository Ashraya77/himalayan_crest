'use client';

import { Container } from '@/components/shared/container';
import styles from '@/features/treks/catalogue.module.css';

export default function CatalogueError({ retry }: { retry: () => void }) {
  return (
    <Container className={styles.page}>
      <div className={styles.empty} role="alert">
        <h1>Treks couldn’t load</h1>
        <p>Please try again. Your filters are saved in the address bar.</p>
        <button className={styles.primary} onClick={retry}>Try again</button>
      </div>
    </Container>
  );
}
