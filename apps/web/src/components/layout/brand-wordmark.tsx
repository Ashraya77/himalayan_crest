import Link from 'next/link';
import { siteConfig } from '@/config/site';
import { cn } from '@/lib/utils';

export function BrandWordmark({
  className,
  onNavigate,
  current,
}: {
  className?: string;
  onNavigate?: () => void;
  current?: boolean;
}) {
  return (
    <Link
      href="/"
      aria-current={current ? 'page' : undefined}
      aria-label={`${siteConfig.name}, home`}
      onNavigate={onNavigate}
      className={cn(
        'inline-flex min-h-11 shrink-0 flex-col justify-center text-[0.72rem] leading-[1.15] font-semibold tracking-[0.22em] uppercase outline-none focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current xl:text-[0.78rem]',
        className,
      )}
    >
      <span>Himalayan</span>
      <span>Crest</span>
    </Link>
  );
}
