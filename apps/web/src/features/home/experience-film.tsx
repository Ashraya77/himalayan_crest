'use client';

import { Pause, Play, X } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { ExperienceContent, VideoSource } from './himalayan-experience-data';
import styles from './himalayan-experience.module.css';

interface ControlsProps {
  root: RefObject<HTMLElement | null>;
  content: ExperienceContent;
}

function playable(video: HTMLVideoElement, sources: VideoSource[]) {
  return sources.find(({ src, type }) => src.trim() && video.canPlayType(type))?.src;
}

export function FilmControls({ root, content }: ControlsProps) {
  const { film, teaser } = content;
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [requested, setRequested] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (trigger.current && player.current && film) {
      trigger.current.hidden = !playable(player.current, film.sources);
    }
  }, [film]);

  useEffect(() => {
    const section = root.current;
    const video = section?.querySelector<HTMLVideoElement>(`.${styles.teaser}`);
    if (!section || !video || !teaser || !('IntersectionObserver' in window)) return;

    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    const reduced = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce)');
    const mobile = matchMedia('(max-width: 767px)');
    const modal = dialog.current;
    let near = false;
    let visible = false;
    let rejected = false;

    const fallback = () => {
      rejected = true;
      video.pause();
      delete video.dataset.visible;
    };

    const sync = () => {
      if (reduced.matches || connection?.saveData || rejected) {
        video.pause();
        delete video.dataset.visible;
        if (video.hasAttribute('src')) {
          video.removeAttribute('src');
          video.load();
        }
        return;
      }
      if (!visible || document.hidden || modal?.open || paused) video.pause();
      if (!near || document.hidden || modal?.open || paused) return;

      const source = (mobile.matches && teaser.mobileSources && playable(video, teaser.mobileSources))
        || playable(video, teaser.sources);
      if (!source) return;
      if (video.getAttribute('src') !== source) {
        delete video.dataset.visible;
        video.muted = true;
        video.src = source;
        video.preload = 'auto';
      }
      if (visible && video.paused) {
        video.play().catch((error: DOMException) => {
          if (error.name !== 'AbortError') fallback();
        });
      }
    };

    const started = () => { video.dataset.visible = ''; };
    const proximity = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      sync();
    }, { rootMargin: '300px 0px' });
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    proximity.observe(section);
    viewport.observe(section);
    video.addEventListener('playing', started);
    video.addEventListener('error', fallback);
    modal?.addEventListener('close', sync);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    connection?.addEventListener('change', sync);
    mobile.addEventListener('change', sync);

    return () => {
      proximity.disconnect();
      viewport.disconnect();
      video.removeEventListener('playing', started);
      video.removeEventListener('error', fallback);
      modal?.removeEventListener('close', sync);
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
      connection?.removeEventListener('change', sync);
      mobile.removeEventListener('change', sync);
      video.pause();
    };
  }, [root, teaser, paused]);

  function open() {
    const video = player.current;
    const modal = dialog.current;
    if (!video || !modal || !film) return;
    const src = playable(video, film.sources);
    if (!src) return;
    root.current?.querySelector<HTMLVideoElement>(`.${styles.teaser}`)?.pause();
    setRequested(true);
    modal.showModal();
    video.muted = true;
    video.src = src;
    video.focus();
    // If autoplay is restricted the native controls remain available.
    void video.play().catch(() => {});
  }

  function close() {
    const video = player.current;
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    setRequested(false);
    if (trigger.current?.hidden) root.current?.focus({ preventScroll: true });
    else trigger.current?.focus({ preventScroll: true });
  }

  return (
    <>
      {teaser && (
        <button className={styles.toggle} type="button" onClick={() => setPaused(!paused)}
          aria-label={paused ? 'Resume background video' : 'Pause background video'}>
          {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
        </button>
      )}
      {film && (
        <>
          <button type="button" className={styles.watch} ref={trigger} onClick={open} hidden aria-haspopup="dialog">
            <span><Play size={20} fill="currentColor" aria-hidden="true" /></span>
            {content.playLabel}
          </button>
          <dialog ref={dialog} className={styles.dialog} aria-label={film.title} onClose={close}>
            <video
              ref={player}
              controls
              muted
              playsInline
              preload="none"
              tabIndex={0}
              aria-label={film.title}
              aria-description={film.description}
              onKeyDown={(event) => {
                if (event.ctrlKey || event.altKey || event.metaKey) return;
                const video = event.currentTarget;
                if (event.key.toLowerCase() === 'm') {
                  event.preventDefault();
                  video.muted = !video.muted;
                }
              }}
              onError={() => {
                dialog.current?.close();
                if (trigger.current) trigger.current.hidden = true;
                setFailed(true);
              }}
            >
              {requested && film.tracks?.map((track) => (
                <track key={track.src} kind={track.kind} src={track.src} srcLang={track.language}
                  label={track.label} default={track.default} />
              ))}
            </video>
            <button type="button" className={styles.close} aria-label="Close film" onClick={() => dialog.current?.close()}>
              <X aria-hidden="true" />
            </button>
          </dialog>
          {failed && <p className={styles.failure} role="status">The film is currently unavailable.</p>}
        </>
      )}
    </>
  );
}
