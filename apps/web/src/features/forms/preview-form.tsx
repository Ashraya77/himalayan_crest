'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowUpRight, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type TrekOption = { slug: string; title: string };
type PreviewFormProps =
  { kind: 'contact' } | { kind: 'booking'; treks: TrekOption[]; selectedTrek: string };

const emailField = {
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
};

const bookingDetails = {
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Use 100 characters or fewer.'),
  ...emailField,
};

const formSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('contact'),
    firstName: z
      .string()
      .trim()
      .min(1, 'Enter your first name.')
      .max(100, 'Use 100 characters or fewer.'),
    lastName: z
      .string()
      .trim()
      .min(1, 'Enter your last name.')
      .max(100, 'Use 100 characters or fewer.'),
    ...emailField,
    phone: z
      .string()
      .trim()
      .min(1, 'Enter your phone number.')
      .max(30, 'Use 30 characters or fewer.'),
    message: z
      .string()
      .trim()
      .min(10, 'Enter at least 10 characters.')
      .max(1000, 'Use 1,000 characters or fewer.'),
    privacyAccepted: z
      .boolean()
      .refine((accepted) => accepted, 'Please agree to the privacy policy.'),
  }),
  z.object({
    kind: z.literal('booking'),
    ...bookingDetails,
    trek: z.string().min(1, 'Choose a trek.'),
    travelers: z.string().regex(/^(?:[1-9]|1[0-2])$/, 'Enter a whole number from 1 to 12.'),
  }),
]);

const fieldClass =
  'min-h-11 w-full rounded-md border border-input bg-card px-3 py-2 aria-invalid:border-destructive';
const contactInputClass =
  'h-12 rounded-lg border-border/80 bg-muted/20 shadow-none transition-colors duration-200 focus-visible:border-primary/40 focus-visible:bg-background focus-visible:ring-4 focus-visible:ring-primary/10';
const contactTextareaClass =
  'min-h-36 resize-y rounded-lg border-border/80 bg-muted/20 shadow-none transition-colors duration-200 focus-visible:border-primary/40 focus-visible:bg-background focus-visible:ring-4 focus-visible:ring-primary/10';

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
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-semibold tracking-wide">
        {label}
      </label>
      {children}
      {error && (
        <p
          id={`${id}-error`}
          className="text-xs font-medium leading-5 text-destructive"
          role="alert"
        >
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
    formState: { errors, isSubmitSuccessful, isSubmitting },
  } = useForm<z.input<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues:
      props.kind === 'booking'
        ? { kind: 'booking', name: '', email: '', trek: props.selectedTrek, travelers: '1' }
        : {
            kind: 'contact',
            firstName: '',
            lastName: '',
            email: '',
            phone: '',
            message: '',
            privacyAccepted: false,
          },
  });
  const firstNameError = 'firstName' in errors ? errors.firstName?.message : undefined;
  const lastNameError = 'lastName' in errors ? errors.lastName?.message : undefined;
  const phoneError = 'phone' in errors ? errors.phone?.message : undefined;
  const privacyError = 'privacyAccepted' in errors ? errors.privacyAccepted?.message : undefined;
  const bookingNameError = 'name' in errors ? errors.name?.message : undefined;
  const messageError = 'message' in errors ? errors.message?.message : undefined;
  const trekError = 'trek' in errors ? errors.trek?.message : undefined;
  const travelerError = 'travelers' in errors ? errors.travelers?.message : undefined;

  return (
    <form
      noValidate
      onSubmit={handleSubmit(() => {})}
      className="min-w-0 space-y-5"
      aria-describedby="preview-note"
      aria-busy={isSubmitting}
    >
      <fieldset disabled={!ready} className={booking ? 'min-w-0 space-y-4' : 'min-w-0 space-y-5'}>
        {booking ? (
          <>
            <FormField id="preview-name" label="Full name" error={bookingNameError}>
              <Input
                id="preview-name"
                autoComplete="name"
                required
                maxLength={100}
                aria-invalid={!!bookingNameError}
                aria-describedby={bookingNameError ? 'preview-name-error' : undefined}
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
          <>
            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <FormField id="preview-first-name" label="First name" error={firstNameError}>
                <Input
                  id="preview-first-name"
                  autoComplete="given-name"
                  required
                  maxLength={100}
                  className={contactInputClass}
                  aria-invalid={!!firstNameError}
                  aria-describedby={firstNameError ? 'preview-first-name-error' : undefined}
                  {...register('firstName')}
                />
              </FormField>
              <FormField id="preview-last-name" label="Last name" error={lastNameError}>
                <Input
                  id="preview-last-name"
                  autoComplete="family-name"
                  required
                  maxLength={100}
                  className={contactInputClass}
                  aria-invalid={!!lastNameError}
                  aria-describedby={lastNameError ? 'preview-last-name-error' : undefined}
                  {...register('lastName')}
                />
              </FormField>
              <FormField id="preview-email" label="Email address" error={errors.email?.message}>
                <Input
                  id="preview-email"
                  type="email"
                  autoComplete="email"
                  required
                  className={contactInputClass}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'preview-email-error' : undefined}
                  {...register('email')}
                />
              </FormField>
              <FormField id="preview-phone" label="Phone number" error={phoneError}>
                <Input
                  id="preview-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  maxLength={30}
                  className={contactInputClass}
                  aria-invalid={!!phoneError}
                  aria-describedby={phoneError ? 'preview-phone-error' : undefined}
                  {...register('phone')}
                />
              </FormField>
            </div>
            <FormField id="preview-message" label="Your message" error={messageError}>
              <Textarea
                id="preview-message"
                className={contactTextareaClass}
                required
                rows={5}
                maxLength={1000}
                aria-invalid={!!messageError}
                aria-describedby={messageError ? 'preview-message-error' : undefined}
                {...register('message')}
              />
            </FormField>
            <div>
              <label
                htmlFor="preview-privacy"
                className="flex cursor-pointer items-start gap-3 text-sm leading-6"
              >
                <input
                  id="preview-privacy"
                  type="checkbox"
                  className="mt-1 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  required
                  aria-invalid={!!privacyError}
                  aria-describedby={privacyError ? 'preview-privacy-error' : undefined}
                  {...register('privacyAccepted')}
                />
                <span>I agree to the privacy policy.</span>
              </label>
              {privacyError && (
                <p
                  id="preview-privacy-error"
                  className="mt-1 text-sm text-destructive"
                  role="alert"
                >
                  {privacyError}
                </p>
              )}
            </div>
          </>
        )}
        <Button
          type="submit"
          disabled={!booking && isSubmitting}
          className={
            booking
              ? undefined
              : 'group h-12 w-full rounded-lg tracking-wide shadow-sm transition-[transform,box-shadow,background-color] duration-300 motion-safe:hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-4 focus-visible:ring-primary/20'
          }
        >
          {booking ? (
            'Check reservation details'
          ) : isSubmitting ? (
            <>
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin motion-reduce:animate-none"
              />
              Validating enquiry…
            </>
          ) : (
            <>
              Submit enquiry
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
              />
            </>
          )}
        </Button>
      </fieldset>
      <noscript>
        <p>Enable JavaScript to try local validation.</p>
      </noscript>
      <p role="status" className="text-sm text-muted-foreground">
        {isSubmitSuccessful &&
          (booking
            ? 'Details validated locally. No reservation was made.'
            : 'Enquiry validated locally. No message was sent.')}
      </p>
    </form>
  );
}
