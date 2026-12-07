import Image from 'next/image';
import Link from 'next/link';
import { Container } from '@/components/shared/container';
import { Button } from '@/components/ui/button';

export function Hero() {
  return (
    <section className="bg-secondary py-10 sm:py-16">
      <Container className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <h1 className="max-w-xl font-serif text-5xl leading-tight sm:text-6xl">
            Find your trail in the Nepal Himalayas
          </h1>
          <p className="mt-4 max-w-md text-lg text-muted-foreground">
            Compare classic base camp routes, high mountain passes, and shorter walks near Pokhara.
          </p>
          <Button asChild className="mt-6">
            <Link href="/treks">Browse treks</Link>
          </Button>
        </div>
        <figure>
          <div className="relative aspect-3/2 overflow-hidden rounded-xl bg-muted">
            <Image
              src="/images/ama-dablam.webp"
              alt="Ama Dablam and the surrounding Himalayan peaks above Chola Valley"
              fill
              sizes="(max-width: 767px) 100vw, (max-width: 1152px) 50vw, 560px"
              className="object-cover"
            />
          </div>
          <figcaption className="mt-2 text-xs text-muted-foreground">
            Photo by{' '}
            <a
              className="underline"
              href="https://commons.wikimedia.org/wiki/File:Ama_Dablam_and_the_Himalayas,_Mountains_of_Nepal.jpg"
            >
              Vyacheslav Argenberg
            </a>{' '}
            ·{' '}
            <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0
            </a>{' '}
            · Resized
          </figcaption>
        </figure>
      </Container>
    </section>
  );
}
