'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Container } from '@/components/shared/container';
import { email, fullName, groupSize, phone } from '@/lib/api/inquiry';
import type { Trek } from '@/types/content';
import styles from './home.module.css';

type Route = Pick<Trek, 'slug' | 'title' | 'days'>;
type Fields = {
  journey: string;
  month: string;
  flexible: boolean;
  travellers: string;
  duration: string;
  fullName: string;
  email: string;
  phone: string;
  notes: string;
};
const questions = ['Where would you like to go?', 'When would you like to travel?', 'How can we reach you?'];
const steps = ['Journey', 'Preferences', 'Contact'];
const other = [
  { slug: 'undecided', title: 'Help me decide' },
  { slug: 'custom', title: 'A custom journey' },
];

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function failure(status: number) {
  if (status === 429) return 'Too many inquiries. Please wait ten minutes before trying again.';
  if (status === 400) return 'Check your contact details and travel preferences, then try again.';
  if (status === 413) return 'Your message is too long. Shorten it and try again.';
  if (status === 403 || status === 503)
    return 'Inquiries are unavailable here right now. Please try again later.';
  if (status === 504)
    return 'The request timed out. We couldn’t confirm delivery. Please wait before retrying.';
  return 'We couldn’t confirm delivery. Check your connection and try again in a moment.';
}

export function TripPlanner({
  treks,
  selected,
  available,
}: {
  treks: Route[];
  selected?: string;
  available: boolean;
}) {
  const [step, setStep] = useState(0);
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    reset,
    formState: { errors },
  } = useForm<Fields>({
    defaultValues: {
      journey: selected ?? '',
      flexible: false,
      month: '',
      travellers: '',
      duration: '',
      fullName: '',
      email: '',
      phone: '',
      notes: '',
    },
    reValidateMode: 'onSubmit',
  });
  const [journey, month, flexible, travellers, duration] = useWatch({
    control,
    name: ['journey', 'month', 'flexible', 'travellers', 'duration'],
  });
  const trek = treks.find((item) => item.slug === journey);
  const choices: (Pick<Route, 'title' | 'slug'> & { days?: number })[] = [...treks, ...other];
  const title = choices.find((item) => item.slug === journey)?.title;
  const length = trek ? `${trek.days} days` : duration;
  const travel =
    step !== 2
      ? ''
      : flexible
        ? 'Flexible dates'
        : month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
          ? new Date(month + '-01T12:00:00Z').toLocaleDateString('en-GB', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            })
          : '';
  const summary = [length, travel, travellers && `${travellers} traveller${travellers === '1' ? '' : 's'}`]
    .filter(Boolean)
    .join(' · ');

  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [step]);

  useEffect(() => {
    if (problem) feedback.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [problem]);

  function go(next: number) {
    moved.current = true;
    setProblem('');
    setStep(next);
  }

  function field(name: keyof Fields) {
    return {
      'aria-invalid': Boolean(errors[name]),
      'aria-describedby': errors[name] ? `error-${name}` : undefined,
    };
  }

  function error(name: keyof Fields) {
    return (
      errors[name] && (
        <span className={styles.error} role="alert" id={`error-${name}`}>
          {errors[name]?.message}
        </span>
      )
    );
  }

  async function submit(data: Fields) {
    if (sending.current) return;
    if (step < 2) return go(step + 1);
    if (!available || !title) return;
    const message = [`Journey: ${title}${trek ? ` (${trek.slug})` : ''}`, summary, data.notes.trim()]
      .filter(Boolean)
      .join('\n');
    const body = JSON.stringify({
      fullName: data.fullName.trim(),
      email: data.email.trim() || undefined,
      phone: data.phone.trim() || undefined,
      groupSize: travellers ? Number(travellers) : undefined,
      message,
    });
    if (new TextEncoder().encode(body).length > 8192) return setProblem(failure(413));
    sending.current = true;
    setPending(true);
    setProblem('');
    const signal = AbortSignal.timeout(16000);
    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal,
        redirect: 'error',
      });
      if (response.status !== 201 || (await response.json()).received !== true) {
        setProblem(failure(response.status));
        return;
      }
      reset();
      go(3);
    } catch {
      setProblem(failure(signal.aborted ? 504 : 0));
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  const review = step > 0 && step < 3 && (
    <div className={styles.review}>
      <div>
        <strong>{title}</strong>
        <span>{step === 1 ? trek && length : summary}</span>
      </div>
      <button type="button" disabled={pending} onClick={() => go(0)}>
        Change journey
      </button>
    </div>
  );

  return (
    <section id="trip-planning" aria-labelledby="planning-title" className={styles.planning}>
      <Container className={styles.plan}>
        <div className={styles.intro}>
          <h2 id="planning-title" className="home-title">
            Let’s plan your Himalayan adventure.
          </h2>
          {step < 3 && <p>Tell us what you have in mind. It’s fine if you’re still deciding.</p>}
          {review}
          <noscript>
            <a href="/booking">Open the reservation preview</a>
          </noscript>
        </div>
        {step === 3 ? (
          <div className={styles.success} role="status">
            <h3 tabIndex={-1} ref={heading}>
              Thank you for getting in touch.
            </h3>
            <p>We’ve received your inquiry. This doesn’t reserve a place or confirm a booking.</p>
            <Link className={styles.primary} href="/treks">
              Explore more treks <ArrowUpRight />
            </Link>
          </div>
        ) : (
          <form
            className={styles.form}
            method="post"
            noValidate
            onSubmit={(event) => handleSubmit(submit)(event)}
          >
            <div className={styles.progress} aria-live="polite">
              <span>Step {step + 1} of 3</span>
              <span>{steps[step]}</span>
              <i style={{ transform: `scaleX(${(step + 1) / 3})` }} />
            </div>
            <fieldset key={step} disabled={pending} aria-labelledby="trip-question" className={styles.panel}>
              <h3 id="trip-question" ref={heading} tabIndex={-1}>
                {questions[step]}
              </h3>
              {step === 0 && (
                <>
                  <div className={styles.options}>
                    {choices.map((item) => (
                      <label key={item.slug}>
                        <input
                          type="radio"
                          value={item.slug}
                          {...field('journey')}
                          {...register('journey', { required: 'Choose a journey or select Help me decide.' })}
                        />
                        {item.title}
                        {item.days && <small>{item.days} days</small>}
                      </label>
                    ))}
                  </div>
                  {error('journey')}
                </>
              )}
              {review}
              {step === 1 && (
                <>
                  <div className={styles.fields}>
                    <label>
                      Travel month (optional)
                      <input
                        type="month"
                        placeholder="YYYY-MM"
                        readOnly={flexible}
                        onFocus={(event) => {
                          event.currentTarget.min = currentMonth();
                        }}
                        {...field('month')}
                        {...register('month', {
                          validate: (value) => {
                            if (!value || getValues('flexible')) return true;
                            return (
                              (/^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value >= currentMonth()) ||
                              'Choose this month or a later month (YYYY-MM).'
                            );
                          },
                        })}
                      />
                      {error('month')}
                    </label>
                    <label>
                      Travellers (optional)
                      <input
                        inputMode="numeric"
                        placeholder="Not sure yet"
                        {...field('travellers')}
                        {...register('travellers', {
                          validate: (value) =>
                            !value ||
                            (/^[1-9]\d*$/.test(value) && groupSize.safeParse(Number(value)).success) ||
                            'Enter a whole number of at least 1.',
                        })}
                      />
                      {error('travellers')}
                    </label>
                    {!trek && (
                      <label>
                        Time available (optional)
                        <select {...register('duration')}>
                          <option value="">Not sure yet</option>
                          {['Up to 7 days', '8–14 days', '15–21 days', 'Over 21 days'].map((option) => (
                            <option key={option}>{option}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  <label className={styles.flexible}>
                    <input
                      type="checkbox"
                      {...register('flexible', {
                        onChange: (e) => {
                          if (e.target.checked) setValue('month', '', { shouldValidate: true });
                        },
                      })}
                    />{' '}
                    My dates are flexible
                  </label>
                </>
              )}
              {step === 2 && (
                <>
                  <p className={styles.hint}>
                    Enter your name and either an email address or a phone number.
                  </p>
                  <div className={styles.fields}>
                    <label className={styles.wide}>
                      Full name
                      <input
                        autoComplete="name"
                        maxLength={200}
                        {...field('fullName')}
                        {...register('fullName', {
                          validate: (value) => fullName.safeParse(value).success || 'Please enter your name.',
                        })}
                      />
                      {error('fullName')}
                    </label>
                    <label>
                      Email address
                      <input
                        type="email"
                        autoComplete="email"
                        maxLength={254}
                        {...field('email')}
                        {...register('email', {
                          validate: (value, values) =>
                            value.trim()
                              ? email.safeParse(value).success || 'Enter a valid email address.'
                              : Boolean(values.phone.trim()) || 'Enter an email or phone number.',
                        })}
                      />
                      {error('email')}
                    </label>
                    <label>
                      WhatsApp or phone
                      <input
                        type="tel"
                        autoComplete="tel"
                        maxLength={32}
                        {...field('phone')}
                        {...register('phone', {
                          validate: (value) =>
                            !value.trim() ||
                            phone.safeParse(value).success ||
                            'Use 7–15 digits, including your country code.',
                        })}
                      />
                      {error('phone')}
                    </label>
                    <label className={styles.wide}>
                      Message (optional)
                      <textarea rows={3} maxLength={1500} {...register('notes')} />
                    </label>
                  </div>
                </>
              )}
            </fieldset>
            {problem && (
              <p role="alert" ref={feedback} className={styles.error}>
                {problem}
              </p>
            )}
            {!available && (
              <p className={styles.hint}>Preview only. Online inquiries are currently unavailable.</p>
            )}
            <div className={styles.actions}>
              {step > 0 ? (
                <button type="button" disabled={pending} onClick={() => go(step - 1)}>
                  <ArrowLeft /> Back
                </button>
              ) : (
                trek && <Link href={`/booking?trek=${trek.slug}`}>Reservation preview</Link>
              )}
              <button
                type="submit"
                className={styles.primary}
                disabled={pending || (step === 2 && !available)}
              >
                {step < 2 ? (
                  <>
                    Continue <ArrowRight />
                  </>
                ) : pending ? (
                  'Sending…'
                ) : (
                  <>
                    {problem ? 'Try again' : 'Send my inquiry'} <ArrowUpRight />
                  </>
                )}
              </button>
            </div>
            <span role="status" className="sr-only">
              {pending ? 'Sending your inquiry' : ''}
            </span>
          </form>
        )}
      </Container>
    </section>
  );
}
