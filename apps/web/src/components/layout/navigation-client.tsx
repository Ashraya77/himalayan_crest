'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { Container } from '@/components/shared/container';
import { isActiveItem, navigationItems, planTripLink } from '@/config/navigation';
import { navbarRoute } from '@/config/navbar-appearance';
import { BrandWordmark } from './brand-wordmark';
import { MobileNavigation } from './mobile-navigation';
import { useNavbarScroll } from './use-navbar-scroll';
import styles from './navbar.module.css';

function navigateLinks(event: KeyboardEvent<HTMLUListElement>) {
  const links = Array.from(event.currentTarget.querySelectorAll('a'));
  const current = links.indexOf(document.activeElement as HTMLAnchorElement);
  const positions: Record<string, number> = {
    Home: 0,
    End: links.length - 1,
    ArrowDown: (current + 1) % links.length,
    ArrowUp: (current - 1 + links.length) % links.length,
  };
  if (!Object.hasOwn(positions, event.key)) return;
  event.preventDefault();
  links[positions[event.key]]?.focus();
}

function DesktopNavigation({ path }: { path: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const hovered = useRef(false);

  useEffect(() => {
    if (!open) return;
    const mobile = matchMedia('(max-width: 1023px)');
    function close() { setOpen(null); }
    function outside(event: PointerEvent) {
      if (!nav.current?.contains(event.target as Node)) close();
    }
    function escape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (nav.current?.contains(document.activeElement)) {
        nav.current.querySelector<HTMLButtonElement>('button[aria-expanded=true]')?.focus();
      }
      close();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    mobile.addEventListener('change', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      mobile.removeEventListener('change', close);
    };
  }, [open]);

  return (
    <nav ref={nav} aria-label="Primary navigation" className={styles.desktop}>
      <ul>
        {navigationItems.map(item => {
          const active = isActiveItem(path, item);
          if (!item.children) {
            return (
              <li key={item.label}>
                <Link href={item.href} aria-current={path === item.href ? 'page' : undefined}
                  data-active={active}>{item.label}</Link>
              </li>
            );
          }
          const expanded = open === item.label;
          const menuId = `nav-${item.label.toLowerCase()}`;
          const current = item.children.find(child => child.href === path);
          return (
            <li key={item.label}
              onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null);
              }}
              onPointerEnter={event => {
                if (event.pointerType !== 'mouse' || nav.current?.matches(':has(:focus-visible)')) return;
                hovered.current = true;
                setOpen(item.label);
              }}
              onPointerLeave={event => {
                if (event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement)) setOpen(null);
              }}>
              <button type="button" aria-expanded={expanded} aria-controls={menuId} data-active={active}
                onClick={event => {
                  setOpen(expanded && !(hovered.current && event.detail) ? null : item.label);
                  hovered.current = false;
                }}
                onKeyDown={event => {
                  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
                  event.preventDefault();
                  hovered.current = false;
                  setOpen(item.label);
                  requestAnimationFrame(() => {
                    const links = document.getElementById(menuId)?.querySelectorAll('a');
                    if (links) links[event.key === 'ArrowUp' ? links.length - 1 : 0]?.focus();
                  });
                }}>
                {item.label} <ChevronDown size={16} aria-hidden="true" />
              </button>
              <ul hidden={!expanded} id={menuId} className={styles.dropdown} onKeyDown={navigateLinks}>
                {item.children.map(child => (
                  <li key={child.label}>
                    {child.href ? (
                      <Link href={child.href} aria-current={child === current ? 'page' : undefined}
                        onNavigate={() => setOpen(null)}>{child.label}</Link>
                    ) : <span>{child.label}<small>Soon</small></span>}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function NavigationBar({ path }: { path: string }) {
  const ref = useNavbarScroll(path);
  const { top } = navbarRoute(path);
  return (
    <div className={styles.slot} data-overlay={top === 'transparent'}>
      <header ref={ref} data-appearance={top} className={styles.bar}>
        <Container className={styles.inner}>
          <BrandWordmark className={styles.brand} current={path === '/'} />
          <DesktopNavigation path={path} />
          <Link href={planTripLink.href} className={styles.cta}
            aria-current={path === planTripLink.href ? 'page' : undefined}>
            {planTripLink.label}
          </Link>
          <MobileNavigation path={path} />
        </Container>
      </header>
    </div>
  );
}

export function NavigationClient() {
  const path = usePathname();
  return <NavigationBar key={path} path={path} />;
}
