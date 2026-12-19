import { useState } from "react";
import { useResource } from "./api";
import {
  date,
  label,
  transitions,
  type Page,
  type Departure,
  type Member,
  type Booking,
  type Inquiry,
  type List,
} from "./model";
import { Badge, Avatar, Icon, State } from "./ui";
import { Leads, type Open } from "./Overview";
type Section = Exclude<Page, "Overview">;
const routes = {
  Inquiries: "admin/inquiries",
  Bookings: "admin/bookings",
  Departures: "admin/trips",
  Team: "staff",
};
const filters = {
  Inquiries: Object.keys(transitions),
  Bookings: ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"],
  Departures: [
    "upcoming",
    "PLANNED",
    "CONFIRMED",
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
  ],
  Team: ["ACTIVE", "INACTIVE"],
};
type Rows = List<{
  inquiries?: Inquiry[];
  bookings?: Booking[];
  trips?: Departure[];
  departures?: Departure[];
  staff?: Member[];
  departureTotal?: number;
}>;
export function BookingRow({ item, open }: { item: Booking; open: Open }) {
  return (
    <button className="entry" onClick={() => open({ kind: "Booking", item })}>
      <span className="grow">
        <b>{item.packageTitleSnapshot}</b>
        <small>
          {item.bookingReference} · {item.groupSize} travelers ·{" "}
          {date(item.startDate, true)}
        </small>
      </span>
      <Badge status={item.status} />
      <Icon name="next" />
    </button>
  );
}
export default function Directory({
  page,
  initial,
  revision,
  open,
}: {
  page: Section;
  initial: string;
  revision: number;
  open: Open;
}) {
  const [filter, choose] = useState(initial);
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const upcoming = filter === "upcoming";
  const limit = 15;
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (filter && !upcoming) {
    if (page === "Team") params.set("isActive", String(filter === "ACTIVE"));
    else params.set("status", filter);
  }
  if (search) params.set("search", search);
  const result = useResource<Rows>(
    (upcoming ? "admin/reports/operations" : routes[page]) + "?" + params,
    revision,
  );
  const rows = result.data;
  const total = rows?.departureTotal ?? rows?.total ?? 0;
  return (
    <section className="card">
      {page !== "Departures" && (
        <form
          className="lookup"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(
              String(new FormData(e.currentTarget).get("search")).trim(),
            );
            setOffset(0);
          }}
        >
          <input
            name="search"
            type="search"
            maxLength={200}
            aria-label={"Search " + page}
            placeholder={
              page === "Bookings"
                ? "Reference, trek or customer"
                : "Name, email or phone"
            }
          />
          <button className="primary">Search</button>
          {search && (
            <button
              type="reset"
              onClick={() => {
                setSearch("");
                setOffset(0);
              }}
            >
              Clear
            </button>
          )}
        </form>
      )}
      <div className="tabs">
        {["", ...filters[page]].map((f) => (
          <button
            key={f}
            aria-pressed={f === filter}
            onClick={() => {
              choose(f);
              setOffset(0);
            }}
          >
            {f === "upcoming" ? "Next 30 days" : label(f) || "All"}
          </button>
        ))}
      </div>
      {!rows ? (
        <State {...result} />
      ) : (
        <>
          {rows.inquiries && <Leads items={rows.inquiries} open={open} />}
          {!rows.inquiries && !total && (
            <div className="empty">No matching records.</div>
          )}
          {rows.bookings?.map((item) => (
            <BookingRow key={item.id} item={item} open={open} />
          ))}
          {(rows.trips ?? rows.departures)?.map((t) => (
            <button
              key={t.id}
              className="entry"
              onClick={() => open({ kind: "Departure", id: t.id })}
            >
              <span className="avatar">
                <Icon name="mountain" />
              </span>
              <span className="grow">
                <b>{t.title}</b>
                <small>
                  {t.reference} · {date(t.startDate, true)} –{" "}
                  {date(t.endDate, true)}
                </small>
              </span>
              <Badge status={t.status} />
              <Icon name="next" />
            </button>
          ))}
          {rows.staff?.map((item) => (
            <button
              key={item.id}
              className="entry"
              onClick={() => open({ kind: "Staff", item })}
            >
              <Avatar name={item.fullName} />
              <span className="grow">
                <b>{item.fullName}</b>
                <small>
                  {label(item.type)} · {item.phone}
                </small>
              </span>
              <Badge status={item.isActive ? "ACTIVE" : "INACTIVE"} />
              <Icon name="next" />
            </button>
          ))}
          <div className="pager">
            <button
              disabled={!offset}
              onClick={() => setOffset(offset - limit)}
            >
              Previous
            </button>
            <small>
              {total ? Math.min(offset + 1, total) : 0}–
              {Math.min(offset + limit, total)} of {total}
            </small>
            <button
              disabled={offset + limit >= total}
              onClick={() => setOffset(offset + limit)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
