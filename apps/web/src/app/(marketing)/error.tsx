'use client';

import { Container } from '@/components/shared/container';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Container className="py-12">
      <h1 className="font-semibold tracking-tight text-4xl">This page could not load</h1>
      <Button type="button" className="mt-5" onClick={reset}>
        Try again
      </Button>
    </Container>
  );
}
