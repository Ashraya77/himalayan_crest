import Link from 'next/link';
import { Mountain } from 'lucide-react';
import { MobileNavigation } from '@/components/layout/mobile-navigation';
import { Container } from '@/components/shared/container';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';

export function Navbar() {
  return (
    <header className="relative border-b border-border bg-background">
      <Container className="flex min-h-16 items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold">
          <Mountain aria-hidden="true" className="size-6 text-primary" />
          {siteConfig.name}
        </Link>
        <nav aria-label="Main navigation" className="hidden lg:block">
          <ul className="flex items-center gap-5 text-sm font-medium">
            {siteConfig.navigation.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className="hover:underline">
                  {label}
                </Link>
              </li>
            ))}
            <li>
              <Button asChild>
                <Link href="/booking">Plan a trip</Link>
              </Button>
            </li>
          </ul>
        </nav>
        <MobileNavigation />
      </Container>
    </header>
  );
}
