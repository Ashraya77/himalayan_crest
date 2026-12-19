import { BookingSections, Availability } from "./Related";
import { useState } from "react";
import { failure } from "./api";
import { useQuery } from "@tanstack/react-query";
import { queries } from "./query/options";
import { useConfirmBooking } from "./query/mutations";
import { date, label, type Panel } from "./model";
import { Badge, Info, State } from "./ui";
import BookingRow from "./BookingRow";
import type { Open } from "./Overview";

function Trip({ id, open }: { id: string; open: Open }) {
  const result = useQuery(queries.trip(id));
  const linked = useQuery(queries.linked(id));
  if (!result.data) return <State {...result} />;
  const { trip, totalBookedTravelers, assignedStaffCount } = result.data;
  return (
    <>
      <h3>{trip.title}</h3>
      <Info
        rows={[
          ["Reference", trip.reference],
          ["Status", <Badge key="state" status={trip.status} />],
          ["Start", date(trip.startDate, true)],
          ["End", date(trip.endDate, true)],
          ["Travelers", totalBookedTravelers + " of " + trip.capacity],
          ["Assigned staff", assignedStaffCount],
        ]}
      />
      <h3>Bookings</h3>
      {!linked.data ? (
        <State {...linked} />
      ) : linked.data.bookings.length ? (
        linked.data.bookings.map((item) => (
          <BookingRow key={item.id} item={item} open={open} />
        ))
      ) : (
        <small>No linked bookings.</small>
      )}
    </>
  );
}
type Actions = {
  done: (message: string) => void;
  busy: boolean;
};
export default function Details(
  props: Actions & {
    panel: Exclude<Panel, { kind: "Menu" | "Inquiry" | "Commands" }>;
    open: Open;
  },
) {
  const { panel, open } = props;

  if (panel.kind === "Departure") return <Trip id={panel.id} open={open} />;
  if (panel.kind === "Staff") {
    const m = panel.item;
    return (
      <>
        <h3>{m.fullName}</h3>
        <Info
          rows={[
            ["Role", label(m.type)],
            ["Employment", label(m.employmentType)],
            [
              "Phone",
              m.phone && (
                <a key="phone" href={"tel:" + m.phone}>
                  {m.phone}
                </a>
              ),
            ],
            [
              "Email",
              m.email && (
                <a key="email" href={"mailto:" + m.email}>
                  {m.email}
                </a>
              ),
            ],
            ["Languages", m.languages.join(", ") || "—"],
            ["Years of experience", m.yearsOfExperience],
          ]}
        />
        <Availability id={m.id} />
      </>
    );
  }
  return <Reservation key={panel.item.id} {...props} id={panel.item.id} />;
}

function Reservation({
  id,
  open,
  busy,
  done,
}: Actions & { id: string; open: Open }) {
  const result = useQuery(queries.booking(id));
  const [review, setReview] = useState<string>();
  const confirm = useConfirmBooking();
  if (!result.data) return <State {...result} />;
  const b = result.data.booking;
  function confirmBooking() {
    if (busy || confirm.isPending) return;
    confirm.mutate(b, {
      onSuccess: () => done("Booking " + b.bookingReference + " confirmed"),
      onError: () => setReview(undefined),
    });
  }
  return (
    <>
      <h3>{b.packageTitleSnapshot}</h3>
      <Info
        rows={[
          ["Reference", b.bookingReference],
          ["Status", <Badge key="state" status={b.status} />],
          ["Travelers", b.groupSize],
          ["Start", date(b.startDate, true)],
          ["End", date(b.endDate, true)],
          ["Agreed amount", b.currency + " " + b.totalAmount],
        ]}
      />
      {b.tripId ? (
        <button
          disabled={busy}
          className="link exit"
          onClick={() => open({ kind: "Departure", id: b.tripId! })}
        >
          View departure
        </button>
      ) : (
        <p className="exit">No departure assigned.</p>
      )}
      <BookingSections booking={b} />
      {b.status === "PENDING" && (
        <div className="decision">
          {confirm.error ? (
            <>
              <p role="alert">{failure(confirm.error)}</p>
              <button
                className="link"
                onClick={() => {
                  confirm.reset();
                  void result.refetch();
                }}
              >
                Reload booking
              </button>
            </>
          ) : review && review === b.updatedAt ? (
            <>
              <p>
                Confirm {b.bookingReference}? This locks the travel dates, group
                size and price.
              </p>
              <button
                disabled={busy}
                className="primary"
                onClick={confirmBooking}
              >
                {busy ? "Confirming…" : "Confirm booking"}
              </button>
              <button disabled={busy} onClick={() => setReview(undefined)}>
                Go back
              </button>
            </>
          ) : (
            <button
              className="primary"
              disabled={busy || result.isFetching}
              onClick={() => setReview(b.updatedAt)}
            >
              Review confirmation
            </button>
          )}
        </div>
      )}
    </>
  );
}
