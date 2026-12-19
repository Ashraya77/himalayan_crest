import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { Container } from './container';

export function Section({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cn('py-16 sm:py-20 lg:py-28', className)} {...props} />;
}

export function FullBleedSection({ className, ...props }: ComponentProps<'section'>) {
  return <Section className={cn('w-full', className)} {...props} />;
}

export function ContainedSection({ className, children, ...props }: ComponentProps<'section'>) {
  return (
    <Section className={className} {...props}>
      <Container>{children}</Container>
    </Section>
  );
}
