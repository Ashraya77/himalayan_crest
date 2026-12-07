import Link from 'next/link';
import { Container } from '@/components/shared/container';
import { siteConfig } from '@/config/site';

export function Footer() {
  return (
    <footer className="border-t border-border bg-secondary py-8">
      <Container className="flex flex-col gap-4 sm:flex-row sm:justify-between">
        <div>
          <p className="font-semibold">{siteConfig.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{siteConfig.sampleNotice}</p>
        </div>
        <nav aria-label="Footer navigation">
          <ul className="flex flex-wrap gap-4 text-sm">
            <li>
              <Link href="/about" className="underline underline-offset-4">
                About
              </Link>
            </li>
            <li>
              <Link href="/contact" className="underline underline-offset-4">
                Contact
              </Link>
            </li>
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
