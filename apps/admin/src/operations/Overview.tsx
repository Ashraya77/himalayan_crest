import { useResource } from "./api";
import {
  label,
  date,
  localInput,
  type Page,
  type Panel,
  type Sales,
  type Operations,
  type List,
  type Inquiry,
} from "./model";
import { Icon, Avatar, Badge, State } from "./ui";
import Peaks from "./Peaks";
export type Open = (value: Panel) => void;
export type Go = (value: Page, filter?: string) => void;

export function Leads({ items, open }: { items: Inquiry[]; open: Open }) {
  if (!items.length) return <div className="empty">No matching inquiries.</div>;
  return (
    <div>
      <div className="leadRow captions">
        <span>Customer</span>
        <span>Contact</span>
        <span>Source</span>
        <span>Status</span>
        <span>Follow-up</span>
      </div>
      {items.map((l) => (
        <button
          className="leadRow"
          key={l.id}
          onClick={() => open({ kind: "Inquiry", id: l.id })}
        >
          <span className="person">
            <Avatar name={l.fullName} />
            <b>{l.fullName}</b>
          </span>
          <span>{l.email || l.phone}</span>
          <span>{label(l.source)}</span>
          <Badge status={l.status} />
          <span>{l.nextFollowUpAt ? date(l.nextFollowUpAt) : "—"}</span>
          <Icon name="next" />
        </button>
      ))}
    </div>
  );
}
function FollowUp({
  lead,
  open,
}: {
  lead: Sales["upcomingFollowUps"][number];
  open: Open;
}) {
  const result = useResource<{ inquiry: Inquiry }>(
    "admin/inquiries/" + lead.id,
  );
  const name = result.data?.inquiry.fullName;
  return (
    <button
      className="task"
      onClick={() => open({ kind: "Inquiry", id: lead.id })}
    >
      <Avatar name={name || "Inquiry"} />
      <span className="grow">
        <b>{name ?? (result.error ? "Open inquiry" : "Loading…")}</b>
        <small>{label(lead.status)}</small>
      </span>
      <span className="when">
        <Icon name="clock" />
        {lead.nextFollowUpAt && date(lead.nextFollowUpAt)} ·{" "}
        {localInput(lead.nextFollowUpAt).slice(-5)}
      </span>
    </button>
  );
}
export default function Overview({ open, go }: { open: Open; go: Go }) {
  const sales = useResource<Sales>("admin/reports/sales?limit=4");
  const ops = useResource<Operations>("admin/reports/operations?limit=1");
  const recent = useResource<List<{ inquiries: Inquiry[] }>>(
    "admin/inquiries?limit=5",
  );
  const pending = useResource<{ total: number }>(
    "admin/bookings?status=PENDING&limit=1",
  );
  const trip = ops.data?.departures[0];
  const readiness = ops.data?.readiness.find((r) => r.tripId === trip?.id);
  const stats = [
    [
      "Open inquiries",
      sales.data?.pendingInquiries,
      "All channels",
      "inbox",
      "Inquiries",
      "",
    ],
    [
      "Pending bookings",
      pending.data?.total,
      "Awaiting confirmation",
      "book",
      "Bookings",
      "PENDING",
    ],
    [
      "Active trips",
      ops.data?.activeTrips,
      "On the trail",
      "map",
      "Departures",
      "IN_PROGRESS",
    ],
    [
      "Upcoming trips",
      ops.data?.departureTotal,
      "Next 30 days",
      "clock",
      "Departures",
      "upcoming",
    ],
  ] as const;
  return (
    <>
      <div className="stats">
        {stats.map(([name, n, note, icon, page, filter], i) => (
          <button key={name} onClick={() => go(page, filter)}>
            <span className={"tile tone" + i}>
              <Icon name={icon} />
            </span>
            {name}
            <strong>{n ?? "—"}</strong>
            <small>{note}</small>
          </button>
        ))}
      </div>
      {pending.error && <State {...pending} />}
      <div className="split">
        {trip ? (
          <button
            className="hero"
            onClick={() => open({ kind: "Departure", id: trip.id })}
          >
            <Peaks />
            <div className="scene">
              <span className="eyebrow">
                <Icon name="flag" />
                Next departure
              </span>
              <span className="launch">
                <Icon name="arrow" />
              </span>
              <div className="summit">
                <span>
                  {date(trip.startDate)} – {date(trip.endDate)} ·{" "}
                  {label(trip.status)}
                </span>
                <h2>{trip.title}</h2>
              </div>
              <div className="tripFacts">
                <span>
                  <Icon name="map" />
                  {trip.reference}
                </span>
                {readiness && (
                  <span>
                    <Icon name="book" />
                    {readiness.ready ? "Ready for departure" : "Needs review"}
                  </span>
                )}
              </div>
            </div>
          </button>
        ) : (
          <section className="card">
            {ops.data ? (
              <div className="empty">
                No departures scheduled in the next 30 days.
              </div>
            ) : (
              <State {...ops} />
            )}
          </section>
        )}
        <section className="card due">
          <header>
            <h2>Follow-ups</h2>
            <small>
              {sales.data?.upcomingFollowUps.length === 4 ? "First 4 · " : ""}7
              days · NPT
            </small>
          </header>
          {sales.data ? (
            sales.data.upcomingFollowUps.length ? (
              sales.data.upcomingFollowUps.map((lead) => (
                <FollowUp key={lead.id} lead={lead} open={open} />
              ))
            ) : (
              <div className="empty">No upcoming follow-ups.</div>
            )
          ) : (
            <State {...sales} />
          )}
        </section>
      </div>
      <section className="card">
        <header>
          <h2>Recent inquiries</h2>
          <button className="link" onClick={() => go("Inquiries")}>
            All inquiries
            <Icon name="arrow" />
          </button>
        </header>
        {recent.data ? (
          <Leads items={recent.data.inquiries} open={open} />
        ) : (
          <State {...recent} />
        )}
      </section>
    </>
  );
}
