'use client';

import { useLayoutEffect, useRef } from 'react';
import { navbarRoute, sectionAppearance } from '@/config/navbar-appearance';

function observeSections(main: HTMLElement, selector: string, change: (section?: HTMLElement) => void) {
  let observer: IntersectionObserver;
  // A narrow band at the center of the compact bar. Nested declarations
  // override their parent, even when the inner section arrives via streaming.
  function observe() {
    observer?.disconnect();
    const sections = Array.from(main.querySelectorAll<HTMLElement>(selector));
    const line = 32;
    const intersecting = new Set<HTMLElement>();
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const section = entry.target as HTMLElement;
        if (entry.isIntersecting) intersecting.add(section);
        else intersecting.delete(section);
      }
      change(sections.findLast(section => intersecting.has(section)));
    }, { rootMargin: `-${line}px 0px -${Math.max(0, innerHeight - line - 1)}px 0px` });
    change(sections.findLast(section => {
      const rect = section.getBoundingClientRect();
      return rect.top <= line && rect.bottom > line;
    }));
    sections.forEach(section => observer.observe(section));
  }

  const mutations = new MutationObserver(records => {
    if (records.some(record => record.type === 'attributes' ||
      [...record.addedNodes, ...record.removedNodes].some(node =>
        node instanceof HTMLElement && (node.matches(selector) || node.querySelector(selector))))) observe();
  });
  mutations.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-navbar'] });
  observe();
  window.addEventListener('resize', observe);
  return () => {
    observer.disconnect();
    mutations.disconnect();
    window.removeEventListener('resize', observe);
  };
}

export function useNavbarScroll(pathname: string) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const bar = ref.current;
    const main = document.getElementById('main-content');
    if (!bar || !main) return;

    const route = navbarRoute(pathname);
    const selector = ['[data-navbar]', ...Object.keys(route.sections ?? {}).map(id => `#${id}`)].join(',');
    let current: HTMLElement | undefined;
    let compact = false;
    let hidden = false;
    let pivot = Math.max(0, window.scrollY);
    let frame = 0;

    const paint = () => {
      // At the top, an opaque header starts just below the reserved navbar
      // space and has not reached the observer band yet.
      const section = current ?? (!compact && main.querySelector<HTMLElement>(':scope > [data-navbar]:first-child'));
      const appearance = section ? sectionAppearance(section, route) : undefined;
      const mode = appearance ?? (compact ? route.base : route.top);
      if (bar.dataset.appearance !== mode) bar.dataset.appearance = mode;
      bar.toggleAttribute('data-compact', compact);
      bar.toggleAttribute('data-hidden', hidden);
    };

    // Measure travel from the last reversal rather than reacting to wheel
    // ticks. Different thresholds let a short upward gesture reveal the bar.
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const wasCompact = compact;
      const wasHidden = hidden;
      compact = y > (compact ? 16 : 52);
      if (y < 64 || bar.contains(document.activeElement) || bar.querySelector('[aria-expanded="true"]')) {
        hidden = false;
        pivot = y;
      } else if (hidden) {
        pivot = Math.max(pivot, y);
        if (pivot - y >= 12) {
          hidden = false;
          pivot = y;
        }
      } else {
        pivot = Math.min(pivot, y);
        if (y > 120 && y - pivot >= 32) {
          hidden = true;
          pivot = y;
        }
      }
      if (wasCompact !== compact || wasHidden !== hidden) paint();
    };

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const disconnect = observeSections(main, selector, section => {
      current = section;
      paint();
    });
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    bar.addEventListener('focusin', schedule);
    return () => {
      cancelAnimationFrame(frame);
      disconnect();
      window.removeEventListener('scroll', schedule);
      bar.removeEventListener('focusin', schedule);
    };
  }, [pathname]);

  return ref;
}
