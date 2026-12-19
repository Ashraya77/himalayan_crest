'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { type Facet, type Options, type Query } from './catalogue-query';
import styles from './catalogue.module.css';

interface FilterProps {
  query: Query;
  options: Options;
  apply: (query: Query) => void;
  reset: Query;
  close?: () => void;
}

export function TrekSearch({ query, options, apply, reset, close }: FilterProps) {
  const [draft, setDraft] = useState(query);
  const [previous, setPrevious] = useState(query);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Restore all fields on history navigation without remounting the focused input.
  if (previous !== query) {
    setPrevious(query);
    setDraft(query);
  }
  useEffect(() => () => clearTimeout(timer.current), [query]);

  const reversed = Boolean(draft.maxDurationDays && Number(draft.minDurationDays) > Number(draft.maxDurationDays));
  function update(next: Query, instant = false) {
    clearTimeout(timer.current);
    setDraft(next);
    if (close || (next.maxDurationDays && Number(next.minDurationDays) > Number(next.maxDurationDays))) return;
    if (instant) apply(next);
    else timer.current = setTimeout(() => apply(next), 400);
  }

  function choices(key: Facet, title: string) {
    if (!options[key].size) return null;
    return (
      <fieldset>
        <legend>{title}</legend>
        {[...options[key]].map(([value, label]) => (
          <label key={value} className={styles.choice}>
            <input type="checkbox" name={key} value={value} checked={draft[key].includes(value)}
              onChange={event => update({
                ...draft,
                [key]: event.target.checked ? [...draft[key], value] : draft[key].filter(item => item !== value),
              }, true)} />
            {label}
          </label>
        ))}
        {key === 'season' && <p className={styles.hint}>Based on listed sample seasons.</p>}
      </fieldset>
    );
  }

  return (
    <form className={styles.filters} aria-label="Filter treks" onSubmit={event => {
      event.preventDefault();
      clearTimeout(timer.current);
      if (!reversed) apply(draft);
    }}>
      <div className={styles.filterHead}>
        <h2>Filters</h2>
        {close
          ? <button type="button" onClick={close} aria-label="Close filters"><X size={22} /></button>
          : <button type="button" onClick={() => update(reset, true)}>Clear all filters</button>}
      </div>
      <div className={styles.fields}>
        <label className={styles.search}>
          <Search size={19} aria-hidden="true" />
          <input type="search" name="q" maxLength={100} aria-label="Search treks"
            placeholder="Search treks" value={draft.q} onChange={event => update({ ...draft, q: event.target.value })} />
        </label>
        {choices('destination', 'Trekking region')}
        <fieldset>
          <legend>Duration in days</legend>
          <div className={styles.range}>
            {(['minDurationDays', 'maxDurationDays'] as const).map((key, i) => (
              <label key={key}>
                <span>{i ? 'Max' : 'Min'}</span>
                <input name={key} type="number" min="1" max="2147483647" inputMode="numeric"
                  aria-label={i ? 'Maximum days' : 'Minimum days'} placeholder="Any" value={draft[key]}
                  onChange={event => {
                    if (event.target.validity.valid) update({ ...draft, [key]: event.target.value });
                  }} />
              </label>
            ))}
          </div>
          {reversed && <p role="alert">Minimum days must not exceed maximum days.</p>}
        </fieldset>
        {choices('difficulty', 'Difficulty')}
        {choices('season', 'Best trekking season')}
      </div>
      {close ? (
        <div className={styles.sheetActions}>
          <button type="button" onClick={() => update(reset)}>Reset</button>
          <button type="submit" disabled={reversed} className={styles.primary}>Show results</button>
        </div>
      ) : <button type="submit" hidden>Apply filters</button>}
    </form>
  );
}
