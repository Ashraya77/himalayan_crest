'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import { isActiveItem, navigationItems, planTripLink } from '@/config/navigation';
import { BrandWordmark } from './brand-wordmark';
import styles from './navbar.module.css';

export function MobileNavigation({ path }: { path: string }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  function dismiss() {
    dialog.current?.close();
  }

  useEffect(() => {
    if (!open) return;
    const desktop = matchMedia('(min-width: 1024px)');
    desktop.addEventListener('change', dismiss);
    return () => desktop.removeEventListener('change', dismiss);
  }, [open]);

  return (
    <>
      <button ref={trigger} type="button" aria-label="Open navigation menu"
        aria-expanded={open} aria-controls="mobile-navigation-overlay" aria-haspopup="dialog"
        className={styles.toggle} onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
          close.current?.focus({ preventScroll: true });
        }}>
        <Menu size={24} aria-hidden="true" />
      </button>
      <dialog id="mobile-navigation-overlay" ref={dialog} aria-label="Navigation menu"
        className={styles.sheet}
        onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
        onClose={() => {
          setOpen(false);
          setExpanded(null);
          trigger.current?.focus({ preventScroll: true });
        }}>
        <div className={styles.panel}>
          <div className={styles.mobileHead}>
            <BrandWordmark className={styles.brand} current={path === '/'} onNavigate={dismiss} />
            <button ref={close} type="button" aria-label="Close navigation menu" onClick={dismiss}><X aria-hidden="true" /></button>
          </div>
          <nav aria-label="Mobile primary navigation">
            <ul>
              {navigationItems.map(item => {
                const active = isActiveItem(path, item);
                const showing = expanded === item.label;
                const menuId = `mobile-${item.label.toLowerCase()}`;
                const current = item.children?.find(child => child.href === path);
                return (
                  <li key={item.label}>
                    {item.children ? (
                      <>
                        <button type="button" data-active={active} aria-expanded={showing} aria-controls={menuId}
                          onClick={() => setExpanded(showing ? null : item.label)}>
                          {item.label}<ChevronDown aria-hidden="true" size={19} />
                        </button>
                        <ul hidden={!showing} id={menuId}>
                          {item.children.map(child => (
                            <li key={child.label}>
                              {child.href ? (
                                <Link href={child.href} onNavigate={dismiss}
                                  aria-current={current === child ? 'page' : undefined}>{child.label}</Link>
                              ) : <span>{child.label}<small>Soon</small></span>}
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <Link href={item.href} data-active={active} aria-current={path === item.href ? 'page' : undefined}
                        onNavigate={dismiss}>{item.label}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <Link href={planTripLink.href} className={styles.mobileCta} onNavigate={dismiss}
            aria-current={path === planTripLink.href ? 'page' : undefined}>
            Plan Your Trip <ArrowUpRight aria-hidden="true" size={18} />
          </Link>
        </div>
      </dialog>
    </>
  );
}
