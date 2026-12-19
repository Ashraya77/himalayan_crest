import { useState } from "react";
import dynamic from "next/dynamic";

const SalesChart = dynamic(() => import("./SalesChart"), {
  ssr: false,
  loading: () => (
    <p className="empty" role="status">
      Loading sales trends…
    </p>
  ),
});
import { useQuery } from "@tanstack/react-query";
import { listOptions, queries } from "./query/options";
import {
  label,
  date,
  localInput,
  type Page,
  type Panel,
  type Inquiry,
} from "./model";
import { Icon, Avatar, Badge, State } from "./ui";

export type Open = (value: Panel) => void;
export type Go = (
  value: Page,
  filter?: string,
  mode?: "list" | "calendar",
) => void;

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
          <span className="followDate">
            {l.nextFollowUpAt ? (
              <time dateTime={l.nextFollowUpAt}>
                {date(l.nextFollowUpAt)}{" "}
                <small>{localInput(l.nextFollowUpAt).slice(-5)} NPT</small>
              </time>
            ) : (
              "—"
            )}
          </span>
          <Icon name="next" />
        </button>
      ))}
    </div>
  );
}
function FollowUps({ open, go }: { open: Open; go: Go }) {
  const [queue, select] = useState("scheduled");
  const scheduled = useQuery(
    listOptions("Inquiries", { filter: "scheduled", limit: 4 }),
  );
  const overdue = useQuery(
    listOptions("Inquiries", { filter: "overdue", limit: 4 }),
  );
  const result = queue === "scheduled" ? scheduled : overdue;
  return (
    <section className="card due">
      <header>
        <h2>Follow-ups</h2>
        <button className="link" onClick={() => go("Inquiries", queue)}>
          View all <Icon name="arrow" />
        </button>
      </header>
      <div className="tabs">
        <button
          aria-pressed={queue === "scheduled"}
          onClick={() => select("scheduled")}
        >
          Next 7 days · {scheduled.data?.total ?? "—"}
        </button>
        <button
          className="late"
          aria-pressed={queue === "overdue"}
          onClick={() => select("overdue")}
        >
          Overdue · {overdue.data?.total ?? "—"}
        </button>
      </div>
      {!result.data ? (
        <State {...result} />
      ) : !result.data.total ? (
        <div className="empty">
          {queue === "scheduled"
            ? "No follow-ups in the next 7 days."
            : "No overdue follow-ups."}
        </div>
      ) : (
        result.data.inquiries.map((lead) => (
          <button
            key={lead.id}
            className="task"
            onClick={() => open({ kind: "Inquiry", id: lead.id })}
          >
            <Avatar name={lead.fullName} />
            <span className="grow">
              <b>{lead.fullName}</b>
              <small>{label(lead.status)}</small>
            </span>
            {lead.nextFollowUpAt && (
              <time className="when" dateTime={lead.nextFollowUpAt}>
                <Icon name="clock" />
                {date(lead.nextFollowUpAt)} ·{" "}
                {localInput(lead.nextFollowUpAt).slice(-5)} NPT
              </time>
            )}
          </button>
        ))
      )}
    </section>
  );
}
export default function Overview({ open, go }: { open: Open; go: Go }) {
  const [showTrends, setShowTrends] = useState(false);
  const sales = useQuery(
    listOptions("Inquiries", { filter: "open", limit: 1 }),
  );
  const ops = useQuery(queries.operations);
  const recent = useQuery(listOptions("Inquiries", { limit: 5 }));
  const pending = useQuery(
    listOptions("Bookings", { filter: "PENDING", limit: 1 }),
  );
  const trip = ops.data?.departures[0];
  const readiness = ops.data?.readiness.find((r) => r.tripId === trip?.id);
  const stats = [
    [
      "Open inquiries",
      sales.data?.total,
      "All channels",
      "inbox",
      "Inquiries",
      "open",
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
      {sales.error && <State {...sales} />}
      {pending.error && <State {...pending} />}
      <div className="split">
        {trip ? (
          <button
            className="hero"
            onClick={() => open({ kind: "Departure", id: trip.id })}
          >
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
        ) : ops.data ? (
          <button
            className="hero"
            onClick={() => go("Departures", "", "calendar")}
          >
            <div className="scene">
              <span className="eyebrow">
                <Icon name="flag" />
                Departure calendar
              </span>
              <div className="summit">
                <h2>No departures in the next 30 days</h2>
              </div>
              <div className="tripFacts">
                <span>
                  Browse departures <Icon name="arrow" />
                </span>
              </div>
            </div>
          </button>
        ) : (
          <section className="card">
            <State {...ops} />
          </section>
        )}
        <FollowUps open={open} go={go} />
      </div>
      <details
        className="card analytics"
        onToggle={(event) => setShowTrends(event.currentTarget.open)}
      >
        <summary>Inquiry and booking trends</summary>
        {showTrends && <SalesChart />}
      </details>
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
