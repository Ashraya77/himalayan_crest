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
    <header className="border-b border-border bg-muted py-14 sm:py-20 lg:py-24">
      <Container>
        <h1 className="text-heading-1 max-w-4xl">{title}</h1>
        <p className="text-body-lg mt-5 max-w-2xl text-muted-foreground">{description}</p>
        {children}
      </Container>
    </header>
  );
}
