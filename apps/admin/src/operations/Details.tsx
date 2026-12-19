import { useResource } from "./api";
import { date, label, type Panel, type Booking, type Departure } from "./model";
import { Badge, Info, State } from "./ui";
import { BookingRow } from "./Directory";
import type { Open } from "./Overview";

function Trip({ id, open }: { id: string; open: Open }) {
  const path = "admin/trips/" + id;
  const result = useResource<{
    trip: Departure & { capacity: number };
    totalBookedTravelers: number;
    assignedStaffCount: number;
  }>(path);
  const linked = useResource<{ bookings: Booking[] }>(path + "/bookings");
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
export default function Details({
  panel,
  open,
}: {
  panel: Exclude<Panel, { kind: "Menu" | "Inquiry" }>;
  open: Open;
}) {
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
            ["Phone", m.phone],
            ["Email", m.email],
            ["Languages", m.languages.join(", ") || "—"],
            ["Years of experience", m.yearsOfExperience],
          ]}
        />
      </>
    );
  }
  const b = panel.item;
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
          className="link exit"
          onClick={() => open({ kind: "Departure", id: b.tripId! })}
        >
          View departure
        </button>
      ) : (
        <p className="exit">No departure assigned.</p>
      )}
    </>
  );
}
