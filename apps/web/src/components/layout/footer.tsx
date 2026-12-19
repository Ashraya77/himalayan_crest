import Link from 'next/link';
import { Container } from '@/components/shared/container';
import { siteConfig } from '@/config/site';

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface py-8">
      <Container className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">{siteConfig.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{siteConfig.sampleNotice}</p>
        </div>
        <nav aria-label="Footer navigation">
          <ul className="flex gap-6 text-sm font-semibold text-primary">
            <li>
              <Link href="/about" className="hover:underline">
                About
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:underline">
                Contact
              </Link>
            </li>
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
