import type { Metadata } from 'next';
import Image from 'next/image';
import { Compass, Leaf, Mail, MapPin, Mountain, Phone, Share2 } from 'lucide-react';
import { Container } from '@/components/shared/container';
import { MotionGroup, MotionItem, SlowZoom } from '@/features/contact/contact-motion';
import { PreviewForm } from '@/features/forms/preview-form';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with Himalayan Crest to start planning your Nepal trek.',
};

const contactMethods = [
  {
    label: 'Phone',
    detail: 'Share your preferred number and a good time to call.',
    icon: Phone,
  },
  {
    label: 'Email',
    detail: 'Leave your email in the enquiry form for a follow-up.',
    icon: Mail,
  },
  {
    label: 'Social',
    detail: 'Our social channels are coming soon.',
    icon: Share2,
  },
];

const features = [
  {
    number: '01',
    title: 'Local expertise',
    description: 'Thoughtful insight shaped by a deep connection to Nepal.',
    icon: Mountain,
  },
  {
    number: '02',
    title: 'Personalised journeys',
    description: 'A route and rhythm that feel right for you.',
    icon: Compass,
  },
  {
    number: '03',
    title: 'Responsible trekking',
    description: 'Travel with care for the mountain communities you meet.',
    icon: Leaf,
  },
];

export default function ContactPage() {
  return (
    <>
      <section
        aria-labelledby="contact-heading"
        className="relative isolate overflow-hidden bg-background"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[570px] overflow-hidden bg-neutral-900 min-[390px]:h-[610px] sm:h-[610px] lg:h-[750px]"
        >
          <SlowZoom>
            <Image
              src="/images/Contact.jpeg"
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover object-[56%_44%] sm:object-[58%_42%] lg:object-[center_42%]"
            />
          </SlowZoom>
          <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/80 via-neutral-950/40 to-neutral-950/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/55 via-neutral-950/5 to-neutral-950/20" />
        </div>

        <Container className="relative grid min-w-0 grid-cols-1 gap-8 pt-14 pb-12 sm:gap-10 sm:pt-20 lg:min-h-[750px] lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16 lg:pt-16 lg:pb-16">
          <MotionGroup className="min-w-0 max-w-xl text-white" delay={0.04} stagger={0.12}>
            <MotionItem>
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.24em] text-white/75">
                <MapPin aria-hidden="true" className="size-3.5" />
                NEPAL <span className="text-white/45">·</span> THE HIMALAYAS
              </p>
            </MotionItem>
            <MotionItem>
              <h1
                id="contact-heading"
                className="mt-6 max-w-lg font-serif text-[2.75rem] leading-[0.98] tracking-[-0.035em] min-[390px]:text-5xl lg:mt-7 lg:text-[clamp(3.75rem,5.5vw,5rem)]"
              >
                Let&apos;s take you
                <span className="block">higher.</span>
              </h1>
            </MotionItem>
            <MotionItem>
              <p className="mt-5 max-w-md text-[15px] leading-7 text-white/85 sm:mt-6 sm:text-lg sm:leading-8 lg:mt-7">
                The mountains have a way of calling us back to what matters. Tell us what
                you&apos;re dreaming of, and let&apos;s find the trail that feels like yours.
              </p>
            </MotionItem>

            <MotionGroup
              className="mt-7 grid max-w-md gap-2.5 sm:mt-9 sm:gap-3"
              delay={0.02}
              stagger={0.08}
            >
              {contactMethods.map(({ label, detail, icon: Icon }) => (
                <MotionItem key={label}>
                  <article className="group flex gap-3 rounded-lg border border-white/15 bg-neutral-950/25 p-3 transition-[transform,border-color,background-color] duration-300 motion-safe:hover:-translate-y-0.5 hover:border-white/30 hover:bg-neutral-950/35 sm:p-3.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/90 transition-colors duration-300 group-hover:bg-white/20 sm:size-9">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold tracking-wide">{label}</h2>
                      <p className="mt-1 text-xs leading-5 text-white/70">{detail}</p>
                    </div>
                  </article>
                </MotionItem>
              ))}
            </MotionGroup>
          </MotionGroup>

          <div className="relative z-20 min-w-0 w-full lg:translate-y-16">
            <div className="min-w-0 w-full rounded-2xl border border-white/80 bg-background p-5 text-foreground shadow-[0_28px_80px_-24px_rgba(0,0,0,0.42)] ring-1 ring-black/[0.03] min-[390px]:p-6 sm:p-8 lg:p-9">
              <div className="mb-7 border-b border-border pb-5">
                <p className="text-[10px] font-semibold tracking-[0.22em] text-muted-foreground">
                  YOUR NEXT CHAPTER STARTS HERE
                </p>
                <h2 className="mt-2 font-serif text-3xl leading-tight sm:text-4xl">
                  Start a conversation
                </h2>
                <p id="preview-note" className="mt-3 text-sm leading-6 text-muted-foreground">
                  Preview only: your details are validated in this browser. Enquiries are not yet
                  sent to a backend.
                </p>
              </div>
              <PreviewForm kind="contact" />
            </div>
          </div>
        </Container>
      </section>

      <section className="bg-stone-50 pt-12 pb-10 sm:pt-14 sm:pb-12 md:pt-16 md:pb-14">
        <Container>
          <MotionGroup
            className="relative isolate aspect-[16/10] overflow-hidden rounded-xl bg-muted sm:aspect-[16/9] md:aspect-[2/1] md:rounded-2xl"
            trigger="view"
          >
            <MotionItem className="absolute inset-0">
              <Image
                src="/images/khumbu-editorial.jpeg"
                alt="Snow-covered Himalayan peaks rise above a turquoise glacial lake in the Khumbu"
                fill
                sizes="(max-width: 72rem) 100vw, 72rem"
                className="object-cover object-[52%_center]"
              />
            </MotionItem>
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/65 via-neutral-950/10 to-neutral-950/5" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-10 md:p-14">
              <MotionGroup trigger="view" delay={0.08} stagger={0.14}>
                <MotionItem>
                  <p className="text-[10px] font-semibold tracking-[0.24em] text-white/80 sm:text-xs">
                    KHUMBU VALLEY <span className="px-1 text-white/55">·</span> NEPAL
                  </p>
                </MotionItem>
                <MotionItem>
                  <h2 className="mt-3 max-w-3xl font-serif text-3xl leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
                    More than a place. A perspective.
                  </h2>
                </MotionItem>
              </MotionGroup>
            </div>
          </MotionGroup>

          <MotionGroup
            className="mt-10 grid gap-4 border-b border-border pb-10 lg:mt-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12 lg:pb-12"
            trigger="view"
            stagger={0.12}
          >
            <MotionItem>
              <p className="text-[10px] font-semibold tracking-[0.24em] text-muted-foreground sm:text-xs">
                A DIFFERENT WAY TO TRAVEL
              </p>
            </MotionItem>
            <MotionItem>
              <p className="max-w-2xl font-serif text-xl leading-relaxed text-foreground sm:text-2xl">
                Himalayan Crest pairs local knowledge with personal attention to shape thoughtful
                trekking experiences around your pace, interests and sense of adventure.
              </p>
            </MotionItem>
          </MotionGroup>

          <MotionGroup
            className="mt-8 grid divide-y divide-border/60 lg:mt-10 lg:grid-cols-3 lg:divide-y-0 lg:divide-x"
            trigger="view"
            stagger={0.12}
          >
            {features.map(({ number, title, description, icon: Icon }) => (
              <MotionItem key={title} className="py-5 sm:px-6 sm:py-3 lg:first:pl-0 lg:last:pr-0">
                <article className="group">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground/75">
                      {number}
                    </p>
                    <Icon
                      aria-hidden="true"
                      className="size-5 text-muted-foreground/60 transition-transform duration-300 motion-safe:group-hover:-translate-y-0.5"
                    />
                  </div>
                  <h3 className="mt-4 font-serif text-2xl transition-colors duration-300 group-hover:text-primary sm:text-3xl">
                    {title}
                  </h3>
                  <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
                    {description}
                  </p>
                </article>
              </MotionItem>
            ))}
          </MotionGroup>
        </Container>
      </section>
    </>
  );
}
