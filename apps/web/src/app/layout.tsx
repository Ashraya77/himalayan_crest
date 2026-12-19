import type { Metadata } from 'next';
import './globals.css';
import localFont from 'next/font/local';
import { createRootMetadata } from '@/lib/seo/metadata';
import { JsonLd, organizationSchema } from '@/lib/seo/structured-data';

const manrope = localFont({
  src: '../assets/fonts/manrope-latin.woff2',
  weight: '200 800',
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = createRootMetadata();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={manrope.variable}>
      <body>
        <JsonLd data={organizationSchema()} />
        {children}
      </body>
    </html>
  );
}
