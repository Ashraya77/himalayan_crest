import Link from 'next/link';
import { Container } from '@/components/shared/container';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <Container className="py-16" role="main">
      <h1 className="font-semibold tracking-tight text-4xl">Page not found</h1>
      <p className="mt-3 text-muted-foreground">
        The trail, destination, or article you requested could not be found.
      </p>
      <Button asChild className="mt-6">
        <Link href="/treks">Explore treks</Link>
      </Button>
    </Container>
  );
}
