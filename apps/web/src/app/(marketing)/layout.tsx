import type { ReactNode } from 'react';
import { Footer } from '@/components/layout/footer';
import { Navbar } from '@/components/layout/navbar';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only z-70 rounded-sm bg-surface p-3 font-semibold text-primary focus:fixed focus:top-2 focus:left-2 focus:not-sr-only"
      >
        Skip to main content
      </a>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="grow">
        {children}
      </main>
      <Footer />
    </div>
  );
}
