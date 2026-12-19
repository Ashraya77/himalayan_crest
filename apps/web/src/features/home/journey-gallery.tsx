'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import styles from './journey-gallery.module.css';

export function JourneyGallery({ children }: { children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const list = track.current!;
    const nav = controls.current!;
    let frame = 0;

    function update() {
      frame = 0;
      const limit = list.scrollWidth - list.clientWidth;
      nav.hidden = limit < 2;
      if (nav.hidden) return;
      const left = Math.max(0, Math.min(limit, list.scrollLeft));
      previous.current!.disabled = left < 2;
      next.current!.disabled = limit - left < 2;
      const step = list.children.length > 1
        ? (list.children[1] as HTMLElement).offsetLeft - (list.children[0] as HTMLElement).offsetLeft
        : list.clientWidth;
      const count = list.children.length;
      const visible = Math.max(1, Math.round(list.clientWidth / step));
      const first = Math.min(count - visible, Math.round(left / step));
      const label = `${first + 1}${visible > 1 ? '–' + (first + visible) : ''} of ${count}`;
      if (status.current!.textContent !== label) status.current!.textContent = label;
      nav.style.setProperty('--progress', String((visible + left / limit * (count - visible)) / count));
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const resize = new ResizeObserver(schedule);
    resize.observe(list);
    if (list.firstElementChild) resize.observe(list.firstElementChild);
    list.addEventListener('scroll', schedule, { passive: true });
    update();

    const visibility = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.toggleAttribute('data-preview', entry.intersectionRatio < 0.5);
      }
    }, { root: list, threshold: 0.5 });
    for (const item of list.children) visibility.observe(item);

    const section = list.closest('section')!;
    const entrance = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      section.dataset.entered = '';
      entrance.disconnect();
    });
    entrance.observe(section);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      entrance.disconnect();
      list.removeEventListener('scroll', schedule);
    };
  }, [children]);

  function move(direction: number) {
    const list = track.current!;
    const [first, second] = list.querySelectorAll('li');
    if (second) list.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft) });
  }

  return (
    <>
      <ul ref={track} id="signature-list" className={styles.track} aria-label="Signature treks">
        {children}
      </ul>
      <div ref={controls} className={styles.controls} hidden>
        <div className={styles.progress} aria-hidden="true" />
        <span ref={status} role="status" />
        <button ref={previous} type="button" aria-controls="signature-list" aria-label="Previous trek" onClick={() => move(-1)}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <button ref={next} type="button" aria-controls="signature-list" aria-label="Next trek" onClick={() => move(1)}>
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
