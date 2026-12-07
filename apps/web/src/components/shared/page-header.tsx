import type { ReactNode } from 'react';
import { Container } from '@/components/shared/container';

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="border-b border-border bg-secondary py-10 sm:py-14">
      <Container>
        <h1 className="max-w-4xl font-serif text-4xl leading-tight sm:text-5xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{description}</p>
        {children}
      </Container>
    </header>
  );
}
