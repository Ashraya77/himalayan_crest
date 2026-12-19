'use client';

import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import styles from './trek-finder.module.css';

interface Journey {
  title: string;
  description: string;
  duration: string;
  action: string;
  href: string;
  photo: StaticImageData;
  alt: string;
  position: string;
  caption: string;
}

const number = (index: number) => String(index + 1).padStart(2, '0');

export function JourneySelector({ journeys }: { journeys: Journey[] }) {
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);
  const [visited, setVisited] = useState([0]);
  const timer = useRef<number | undefined>(undefined);
  const active = preview ?? selected;

  function select(index: number) {
    cancelPreview();
    show(index);
    setSelected(index);
    setPreview(null);
  }

  function cancelPreview() {
    window.clearTimeout(timer.current);
  }

  useEffect(() => cancelPreview, []);

  function show(index: number) {
    setVisited(previous => previous.includes(index) ? previous : [...previous, index]);
  }

  return (
    <div
      className={styles.options}
      onPointerLeave={() => {
        cancelPreview();
        setPreview(null);
      }}
      onKeyDown={event => {
        cancelPreview();
        if (event.key === 'Escape') setPreview(null);
      }}
    >
      {journeys.map((item, index) => {
        const open = index === active;
        const id = `journey-${index}`;
        return (
          <div className={styles.option} key={item.href} data-active={open}>
            <h3>
              <button
                id={id}
                type="button"
                aria-expanded={open}
                aria-controls={`${id}-panel`}
                onPointerMove={event => {
                  if (event.pointerType !== 'mouse' || !matchMedia('(min-width: 960px) and (hover: hover)').matches) return;
                  if (event.currentTarget.closest('section')?.querySelector('a:focus-visible')) return;
                  if (open || event.buttons) return;
                  cancelPreview();
                  timer.current = window.setTimeout(() => {
                    show(index);
                    setPreview(index);
                  }, 220);
                }}
                onPointerLeave={cancelPreview}
                onClick={() => select(index)}
              >
                <span aria-hidden="true">{number(index)}</span>
                {item.title}
                <ArrowUpRight size={21} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </h3>
            <div id={`${id}-panel`} role="region" aria-labelledby={id} inert={!open} className={styles.panel}>
              <div className={styles.body}>
                {visited.includes(index) && (
                  <figure className={styles.figure}>
                    <div className={styles.frame}>
                      <Image src={item.photo} alt={item.alt} fill sizes="(min-width: 1728px) 850px, (min-width: 960px) 49vw, 100vw"
                        placeholder="blur" style={{ objectPosition: item.position }} />
                    </div>
                    <figcaption>
                      <span>{item.caption}</span>
                      <span>{number(index)} / {number(journeys.length - 1)}</span>
                    </figcaption>
                  </figure>
                )}
                <div className={styles.copy}>
                  <p>{item.description}</p>
                  <Link href={item.href} onFocus={() => select(index)}>{item.action} <ArrowRight size={18} aria-hidden="true" /></Link>
                  <span>{item.duration}</span>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
