import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { failure } from "./api";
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
function Feedback({ error, success }: { error: unknown; success: boolean }) {
  return error ? (
    <p role="alert">{failure(error)}</p>
  ) : success ? (
    <small role="status">Changes saved.</small>
  ) : null;
}
function Travelers({ booking }: { booking: Booking }) {
  const result = useQuery(queries.travelers(booking.id));
  const mutation = useTraveler(booking.id);
  const [edit, setEdit] = useState<Traveler>();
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
                onClick={() => {
                  mutation.reset();
                  setEdit(person);
                }}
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
                      { onSuccess: () => setEdit(undefined) },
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
          key={edit?.id ?? "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fullName = String(new FormData(form).get("fullName")).trim();
            if (!fullName || mutation.isPending) return;
            mutation.mutate(
              { id: edit?.id, fullName },
              {
                onSuccess: () => {
                  form.reset();
                  setEdit(undefined);
                },
              },
            );
          }}
        >
          <label>
            Traveler name
            <input
              name="fullName"
              maxLength={200}
              required
              pattern=".*\S.*"
              defaultValue={edit?.fullName}
            />
          </label>
          <div className="relatedRow">
            <button className="primary" disabled={mutation.isPending}>
              {edit ? "Save name" : "Add traveler"}
            </button>
            {edit && (
              <button
                type="button"
                disabled={mutation.isPending}
                onClick={() => {
                  mutation.reset();
                  setEdit(undefined);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
      <Feedback error={mutation.error} success={mutation.isSuccess} />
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
  const [start, setStart] = useState("");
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
                mutation.mutate({ remove: period.id });
            }}
          >
            Remove
          </button>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (mutation.isPending) return;
          const form = e.currentTarget;
          const fields = new FormData(form);
          mutation.mutate(
            {
              startDate: start,
              endDate: String(fields.get("end")),
              reason: String(fields.get("reason")).trim() || null,
            },
            {
              onSuccess: () => {
                form.reset();
                setStart("");
              },
            },
          );
        }}
      >
        <div className="pair">
          <label>
            Unavailable from
            <input
              required
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            Through
            <input required type="date" name="end" min={start} />
          </label>
        </div>
        <label>
          Reason (optional)
          <input name="reason" maxLength={500} />
        </label>
        <button className="primary" disabled={mutation.isPending}>
          Add unavailable dates
        </button>
      </form>
      <Feedback error={mutation.error} success={mutation.isSuccess} />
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
