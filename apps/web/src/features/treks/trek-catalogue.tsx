'use client';

import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, SlidersHorizontal, X } from 'lucide-react';
import { TrekPackageCard } from '@/features/home/trek-package-card';
import { TrekSearch } from './trek-search';
import {
  catalogueOptions, catalogueUrl, facets, matchingItems, readQuery, type CatalogueItem, type Query,
} from './catalogue-query';
import styles from './catalogue.module.css';

export function TrekCatalogue({ items }: { items: CatalogueItem[] }) {
  const params = useSearchParams().toString();
  const options = useMemo(() => catalogueOptions(items), [items]);
  const query = useMemo(() => readQuery(new URLSearchParams(params), options), [params, options]);
  const reset = { ...readQuery(new URLSearchParams(), options), sort: query.sort, limit: query.limit };
  const matches = matchingItems(items, query);
  const pages = Math.max(1, Math.ceil(matches.length / query.limit));
  const page = Math.min(query.page, pages);
  const start = (page - 1) * query.limit;
  const visible = matches.slice(start, start + query.limit);
  const dialog = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  function apply(next: Query, targetPage = 1) {
    const url = catalogueUrl({ ...next, page: targetPage });
    if (url !== location.pathname + location.search) history.pushState(null, '', url);
    dialog.current?.close();
  }

  function navigate(target: number) {
    apply(query, target);
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: 'start' });
  }

  const chips = facets.flatMap(key => query[key].map(value => ({
    label: options[key].get(value) ?? value.replaceAll('-', ' ').toLowerCase(),
    remove: { ...query, [key]: query[key].filter(item => item !== value) },
  })));
  if (query.q) chips.unshift({ label: `“${query.q}”`, remove: { ...query, q: '' } });
  if (query.minDurationDays) chips.push({ label: `From ${query.minDurationDays} days`, remove: { ...query, minDurationDays: '' } });
  if (query.maxDurationDays) chips.push({ label: `Up to ${query.maxDurationDays} days`, remove: { ...query, maxDurationDays: '' } });

  const filterProps = { query, options, apply, reset };
  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar} aria-label="Trek filters">
        <TrekSearch {...filterProps} />
      </aside>
      <section className={styles.results} ref={results} tabIndex={-1} aria-labelledby="trek-count">
        <div className={styles.toolbar}>
          <h2 id="trek-count">
            <span role="status">{matches.length} {matches.length === 1 ? 'trek' : 'treks'}</span>
          </h2>
          <button className={styles.mobileButton} type="button" aria-haspopup="dialog" onClick={() => {
            setOpen(true);
            dialog.current?.showModal();
          }}>
            <SlidersHorizontal size={17} aria-hidden="true" /> Filters ({chips.length})
          </button>
          <label className={styles.sort}>
            <span>Sort by</span>
            <select value={query.sort} aria-label="Sort treks" onChange={event => apply({ ...query, sort: event.target.value })}>
              <option value="">Recommended</option>
              <option value="asc">Shortest first</option>
              <option value="desc">Longest first</option>
            </select>
          </label>
        </div>
        <dialog ref={dialog} className={styles.sheet} aria-label="Filter treks" onClose={() => setOpen(false)}>
          {open && <TrekSearch {...filterProps} close={() => dialog.current?.close()} />}
        </dialog>
        {!!chips.length && (
          <div className={styles.chips}>
            {chips.map(({ label, remove }) => (
              <button type="button" key={label} aria-label={`Remove ${label}`} onClick={() => apply(remove)}>
                {label} <X size={15} aria-hidden="true" />
              </button>
            ))}
            <button type="button" onClick={() => apply(reset)}>Clear all</button>
          </div>
        )}
        {visible.length ? (
          <>
            <div className={styles.grid}>
              {visible.map(item => (
                <TrekPackageCard key={item.slug} trek={item} className={styles.card} description={item.description}
                  sizes="(min-width: 1728px) 590px, (min-width: 1024px) calc(44vw - 164px), (min-width: 720px) 46vw, 94vw" />
              ))}
            </div>
            <nav className={styles.pagination} aria-label="Catalogue pages">
              <label>Per page
                <select aria-label="Treks per page" value={query.limit}
                  onChange={event => apply({ ...query, limit: Number(event.target.value) })}>
                  {[2, 4, 8].map(size => <option key={size}>{size}</option>)}
                </select>
              </label>
              <span>{start + 1}–{start + visible.length} of {matches.length}</span>
              {pages > 1 && (
                <div>
                  <button type="button" disabled={page === 1} aria-label="Previous page" onClick={() => navigate(page - 1)}><ArrowLeft size={18} /></button>
                  <span aria-current="page">{page} / {pages}</span>
                  <button type="button" disabled={page === pages} aria-label="Next page" onClick={() => navigate(page + 1)}><ArrowRight size={18} /></button>
                </div>
              )}
            </nav>
            <div className={styles.notes}>
              <p>Sample itineraries for trip planning.</p>
              <details>
                <summary>Photo credits</summary>
                {visible.map(({ slug, title, credit }) => credit && (
                  <p key={slug}>{title} · <a href={credit.sourceUrl}>{credit.name}</a> ·{' '}
                    <a href={credit.licenseUrl} rel="license">{credit.license}</a> · cropped</p>
                ))}
              </details>
            </div>
          </>
        ) : (
          <div className={styles.empty}>
            <h3>{chips.length ? 'No treks match these filters.' : 'No treks are listed yet.'}</h3>
            {chips.length > 0 && <>
              <p>Try a wider range of days or explore another region.</p>
              <button type="button" className={styles.primary} onClick={() => apply(reset)}>View all treks</button>
            </>}
          </div>
        )}
      </section>
    </div>
  );
}
