'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { Menu } from 'lucide-react';
import { siteConfig } from '@/config/site';

export function MobileNavigation() {
  const menu = useRef<HTMLDetailsElement>(null);

  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }

  return (
    <details ref={menu} className="lg:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md border border-input px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <Menu aria-hidden="true" className="size-4" /> Menu
      </summary>
      <nav
        aria-label="Mobile navigation"
        className="absolute inset-x-0 top-full z-10 border-b border-border bg-background p-4 shadow-sm"
      >
        <ul className="mx-auto grid max-w-6xl gap-1">
          {siteConfig.navigation.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                onNavigate={closeMenu}
                className="block rounded-md px-3 py-2 hover:bg-accent"
              >
                {label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/booking"
              onNavigate={closeMenu}
              className="block rounded-md px-3 py-2 font-semibold hover:bg-accent"
            >
              Plan a trip
            </Link>
          </li>
        </ul>
      </nav>
    </details>
  );
}
