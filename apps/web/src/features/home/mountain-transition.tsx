import styles from './mountain-transition.module.css';

export function MountainTransition({ tone }: { tone: 'ink' | 'glacier' }) {
  return (
    <div className={`${styles.transition} ${tone === 'ink' ? styles.toInk : styles.toGlacier}`} aria-hidden="true">
      <svg viewBox="0 0 1440 96" preserveAspectRatio="none" focusable="false">
        <path d="M0 57 C86 52 145 65 224 48 C316 27 374 44 457 38 C536 33 588 13 662 29 C748 48 802 24 887 37 C977 51 1028 18 1110 28 C1191 39 1272 24 1362 46 C1394 53 1416 50 1440 44 L1440 96 L0 96 Z" />
      </svg>
    </div>
  );
}
