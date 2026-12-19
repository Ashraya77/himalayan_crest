import Link, { type LinkProps } from 'next/link';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function AccessibleLink({
  className,
  ...props
}: LinkProps & Omit<ComponentProps<'a'>, keyof LinkProps>) {
  return (
    <Link
      className={cn(
        'font-medium text-primary underline decoration-primary/50 underline-offset-4 hover:decoration-primary focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring',
        className,
      )}
      {...props}
    />
  );
}
