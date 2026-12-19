import { useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { availabilitySchema, travelerSchema } from "./forms/schemas";
import { Field, applyFieldErrors } from "./forms/Field";
import { useQuery } from "@tanstack/react-query";
import { failedInDialog, savedInDialog } from "./notifications";
import { date, label, type Booking } from "./model";
import { queries } from "./query/options";
import { useTraveler, usePeriod } from "./query/mutations";
import type { Traveler } from "./query/services";
import { Info, State } from "./ui";

function Disclosure({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(false);
  return (
    <details
      className="related"
      onToggle={(e) => {
        if (e.currentTarget.open) setOpened(true);
      }}
    >
      <summary>{title}</summary>
      {opened && children}
    </details>
  );
}

function Customer({ id }: { id: string }) {
  const result = useQuery(queries.customer(id));
  if (!result.data) return <State {...result} />;
  const { customer } = result.data;
  return (
    <Info
      rows={[
        ["Name", customer.fullName],
        ["Email", customer.email],
        ["Phone", customer.phone],
      ]}
    />
  );
}
function Finance({ id }: { id: string }) {
  const result = useQuery(queries.finance(id));
  if (!result.data) return <State {...result} />;
  const balance = result.data;
  return (
    <Info
      rows={[
        ["Payment status", label(balance.paymentStatus)],
        ["Net received", balance.currency + " " + balance.netReceived],
        ["Outstanding", balance.currency + " " + balance.outstandingBalance],
      ]}
    />
  );
}
function Travelers({ booking }: { booking: Booking }) {
  const result = useQuery(queries.travelers(booking.id));
  const mutation = useTraveler(booking.id);
  const [edit, setEdit] = useState<Traveler>();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(travelerSchema),
    defaultValues: { fullName: "" },
  });
  function editTraveler(person?: Traveler) {
    mutation.reset();
    reset({ fullName: person?.fullName ?? "" });
    setEdit(person);
  }
  if (!result.data) return <State {...result} />;
  const people = result.data.travelers;
  const editable = ["PENDING", "CONFIRMED"].includes(booking.status);
  return (
    <>
      {!people.length && <small>No travelers added.</small>}
      {people.map((person) => (
        <div className="relatedRow" key={person.id}>
          <span className="grow">{person.fullName}</span>
          {editable && (
            <>
              <button
                className="link"
                disabled={mutation.isPending}
                onClick={() => editTraveler(person)}
              >
                Edit
              </button>
              <button
                className="link"
                disabled={mutation.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      "Remove " + person.fullName + " from this booking?",
                    )
                  )
                    mutation.mutate(
                      { id: person.id, remove: true },
                      {
                        onSuccess: () => {
                          editTraveler();
                          savedInDialog("Traveler removed.");
                        },
                        onError: failedInDialog,
                      },
                    );
                }}
              >
                Remove
              </button>
            </>
          )}
        </div>
      ))}
      {editable && (edit || people.length < booking.groupSize) && (
        <form
          noValidate
          onSubmit={handleSubmit(({ fullName }) => {
            if (mutation.isPending) return;
            mutation.mutate(
              { id: edit?.id, fullName },
              {
                onSuccess: () => {
                  reset({ fullName: "" });
                  setEdit(undefined);
                  savedInDialog(edit ? "Traveler updated." : "Traveler added.");
                },
                onError: (error) => {
                  if (!applyFieldErrors(error, ["fullName"], setError))
                    failedInDialog(error);
                },
              },
            );
          })}
        >
          <Field label="Traveler name" error={errors.fullName?.message}>
            {(a11y) => (
              <input maxLength={200} {...register("fullName")} {...a11y} />
            )}
          </Field>
          <div className="relatedRow">
            <button className="primary" disabled={mutation.isPending}>
              {edit ? "Save name" : "Add traveler"}
            </button>
            {edit && (
              <button
                type="button"
                disabled={mutation.isPending}
                onClick={() => editTraveler()}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </>
  );
}
export function BookingSections({ booking }: { booking: Booking }) {
  return (
    <>
      <Disclosure title="Customer">
        <Customer id={booking.customerId} />
      </Disclosure>
      <Disclosure title="Travelers">
        <Travelers booking={booking} />
      </Disclosure>
      <Disclosure title="Payment summary">
        <Finance id={booking.id} />
      </Disclosure>
    </>
  );
}

function Periods({ id }: { id: string }) {
  const result = useQuery(queries.availability(id));
  const mutation = usePeriod(id);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(availabilitySchema),
    defaultValues: { startDate: "", endDate: "", reason: "" },
  });
  const start = useWatch({ control, name: "startDate" });
  if (!result.data) return <State {...result} />;
  return (
    <>
      {!result.data.availability.length && (
        <small>No unavailable dates recorded.</small>
      )}
      {result.data.availability.map((period) => (
        <div className="relatedRow" key={period.id}>
          <span className="grow">
            {date(period.startDate, true)} – {date(period.endDate, true)}
            <small>{period.reason}</small>
          </span>
          <button
            className="link"
            disabled={mutation.isPending}
            onClick={() => {
              if (window.confirm("Remove this unavailable period?"))
                mutation.mutate(
                  { remove: period.id },
                  {
                    onSuccess: () =>
                      savedInDialog("Unavailable dates removed."),
                    onError: failedInDialog,
                  },
                );
            }}
          >
            Remove
          </button>
        </div>
      ))}
      <form
        noValidate
        onSubmit={handleSubmit(({ startDate, endDate, reason }) => {
          if (mutation.isPending) return;
          mutation.mutate(
            { startDate, endDate, reason: reason || null },
            {
              onSuccess: () => {
                reset();
                savedInDialog("Unavailable dates added.");
              },
              onError: (error) => {
                if (
                  !applyFieldErrors(
                    error,
                    ["startDate", "endDate", "reason"],
                    setError,
                  )
                )
                  failedInDialog(error);
              },
            },
          );
        })}
      >
        <div className="pair">
          <Field label="Unavailable from" error={errors.startDate?.message}>
            {(a11y) => (
              <input type="date" {...register("startDate")} {...a11y} />
            )}
          </Field>
          <Field label="Through" error={errors.endDate?.message}>
            {(a11y) => (
              <input
                type="date"
                min={start}
                {...register("endDate")}
                {...a11y}
              />
            )}
          </Field>
        </div>
        <Field label="Reason (optional)" error={errors.reason?.message}>
          {(a11y) => (
            <input maxLength={500} {...register("reason")} {...a11y} />
          )}
        </Field>
        <button className="primary" disabled={mutation.isPending}>
          Add unavailable dates
        </button>
      </form>
    </>
  );
}
export function Availability({ id }: { id: string }) {
  return (
    <Disclosure title="Availability">
      <Periods id={id} />
    </Disclosure>
  );
}
