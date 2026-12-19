'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type TrekOption = { slug: string; title: string };
type PreviewFormProps =
  { kind: 'contact' } | { kind: 'booking'; treks: TrekOption[]; selectedTrek: string };

const contactDetails = {
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Use 100 characters or fewer.'),
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
};

const formSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('contact'),
    ...contactDetails,
    message: z
      .string()
      .trim()
      .min(10, 'Enter at least 10 characters.')
      .max(1000, 'Use 1,000 characters or fewer.'),
  }),
  z.object({
    kind: z.literal('booking'),
    ...contactDetails,
    trek: z.string().min(1, 'Choose a trek.'),
    travelers: z.string().regex(/^(?:[1-9]|1[0-2])$/, 'Enter a whole number from 1 to 12.'),
  }),
]);

const fieldClass =
  'min-h-11 w-full rounded-md border border-input bg-card px-3 py-2 aria-invalid:border-destructive';

function subscribe() {
  return () => {};
}

function FormField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function PreviewForm(props: PreviewFormProps) {
  // Keep the form inert in server HTML until its local submit handler is available.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const booking = props.kind === 'booking';
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitSuccessful },
  } = useForm<z.input<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues:
      props.kind === 'booking'
        ? { kind: 'booking', name: '', email: '', trek: props.selectedTrek, travelers: '1' }
        : { kind: 'contact', name: '', email: '', message: '' },
  });
  const trek = useWatch({ control, name: 'trek' });
  const messageError = 'message' in errors ? errors.message?.message : undefined;
  const trekError = 'trek' in errors ? errors.trek?.message : undefined;
  const travelerError = 'travelers' in errors ? errors.travelers?.message : undefined;

  return (
    <form
      noValidate
      onSubmit={handleSubmit(() => {})}
      className="mt-6 space-y-3"
      aria-describedby="preview-note"
    >
      {booking && (
        <Link
          className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
          href={trek ? `/?trek=${encodeURIComponent(trek)}#trip-planning` : '/#trip-planning'}
        >
          {trek ? 'Inquire about this trek' : 'Start a trip inquiry'}
        </Link>
      )}
      <fieldset disabled={!ready} className="space-y-4">
        <FormField id="preview-name" label="Full name" error={errors.name?.message}>
          <Input
            id="preview-name"
            autoComplete="name"
            required
            maxLength={100}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'preview-name-error' : undefined}
            {...register('name')}
          />
        </FormField>
        <FormField id="preview-email" label="Email address" error={errors.email?.message}>
          <Input
            id="preview-email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'preview-email-error' : undefined}
            {...register('email')}
          />
        </FormField>
        {booking ? (
          <>
            <FormField id="preview-trek" label="Trek" error={trekError}>
              <Controller
                name="trek"
                control={control}
                render={({ field }) => (
                  <select
                    id="preview-trek"
                    className={fieldClass}
                    required
                    aria-invalid={!!trekError}
                    aria-describedby={trekError ? 'preview-trek-error' : undefined}
                    {...field}
                  >
                    <option value="">Choose a trek</option>
                    {props.treks.map(({ slug, title }) => (
                      <option key={slug} value={slug}>
                        {title}
                      </option>
                    ))}
                  </select>
                )}
              />
            </FormField>
            <FormField id="preview-travelers" label="Travelers" error={travelerError}>
              <Input
                id="preview-travelers"
                type="number"
                required
                min={1}
                max={12}
                step={1}
                aria-invalid={!!travelerError}
                aria-describedby={travelerError ? 'preview-travelers-error' : undefined}
                {...register('travelers')}
              />
            </FormField>
          </>
        ) : (
          <FormField id="preview-message" label="What would you like to ask?" error={messageError}>
            <textarea
              id="preview-message"
              className={fieldClass}
              required
              rows={5}
              maxLength={1000}
              aria-invalid={!!messageError}
              aria-describedby={messageError ? 'preview-message-error' : undefined}
              {...register('message')}
            />
          </FormField>
        )}
        <Button type="submit">{booking ? 'Check reservation details' : 'Check message'}</Button>
      </fieldset>
      <noscript>
        <p>Enable JavaScript to try local validation.</p>
      </noscript>
      <p role="status" className="text-sm text-muted-foreground">
        {isSubmitSuccessful &&
          (booking
            ? 'Details validated locally. No reservation was made.'
            : 'Message validated locally. No message was sent.')}
      </p>
    </form>
  );
}
