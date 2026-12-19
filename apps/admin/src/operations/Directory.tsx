import { useState, useEffect } from "react";
import { useDirectory } from "./query/hooks";
import type { Section } from "./query/keys";
import { date, label, transitions, type Booking } from "./model";
import { Badge, Avatar, Icon, State } from "./ui";
import { Leads, type Open } from "./Overview";
const filters = {
  Inquiries: ["open", "overdue", "scheduled", ...Object.keys(transitions)],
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
  open,
}: {
  page: Section;
  initial: string;
  open: Open;
}) {
  const [filter, choose] = useState(() =>
    filters[page].includes(initial) ? initial : "",
  );
  const limit = 15;
  const [offset, setOffset] = useState(() => {
    const value = Number(new URLSearchParams(location.search).get("offset"));
    return Number.isInteger(value) &&
      value > 0 &&
      value <= 1_000_000 &&
      value % limit === 0
      ? value
      : 0;
  });
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (draft.trim() === search) return;
    const timer = setTimeout(() => {
      setSearch(draft.trim());
      setOffset(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, search]);
  useEffect(() => {
    const url = new URL(location.href);
    if (filter) url.searchParams.set("filter", filter);
    else url.searchParams.delete("filter");
    // Customer names and contact searches stay out of URLs and browser history.
    if (offset && !search) url.searchParams.set("offset", String(offset));
    else url.searchParams.delete("offset");
    history.replaceState(history.state, "", url);
  }, [filter, offset, search]);
  const { result, prefetchNext } = useDirectory(page, {
    filter,
    search,
    offset,
    limit,
  });
  const rows = result.data;
  const total = rows?.total ?? 0;
  // A status change can remove the final record from a filtered page.
  if (rows && !result.isPlaceholderData && offset && offset >= total)
    setOffset(Math.max(0, Math.floor((total - 1) / limit) * limit));
  return (
    <section className="card directory" aria-busy={result.isFetching}>
      <form
        className="lookup"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(String(new FormData(e.currentTarget).get("search")).trim());
          setOffset(0);
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          name="search"
          type="search"
          maxLength={200}
          aria-label={"Search " + page}
          placeholder={
            page === "Departures"
              ? "Trip title or reference"
              : page === "Bookings"
                ? "Reference, trek or customer"
                : "Name, email, phone"
          }
        />
        <button className="primary">Search</button>
        {search && (
          <button
            type="reset"
            onClick={() => {
              setDraft("");
              setSearch("");
              setOffset(0);
            }}
          >
            Clear
          </button>
        )}
      </form>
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
            {f === "upcoming"
              ? "Next 30 days"
              : f === "scheduled"
                ? "Next 7 days"
                : label(f) || "All"}
          </button>
        ))}
      </div>
      {search && <div className="searchNote">Results for “{search}”</div>}
      {!rows ? (
        <State {...result} />
      ) : (
        <>
          {"inquiries" in rows && <Leads items={rows.inquiries} open={open} />}
          {!("inquiries" in rows) && !total && (
            <div className="empty">No matching records.</div>
          )}
          {"bookings" in rows &&
            rows.bookings.map((item) => (
              <BookingRow key={item.id} item={item} open={open} />
            ))}
          {"trips" in rows &&
            rows.trips.map((t) => (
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
          {"staff" in rows &&
            rows.staff.map((item) => (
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
              disabled={!offset || result.isPlaceholderData}
              onClick={() => setOffset(offset - limit)}
            >
              Previous
            </button>
            <small>
              {result.isPlaceholderData ? (
                "Loading…"
              ) : (
                <>
                  {total ? Math.min(offset + 1, total) : 0}–
                  {Math.min(offset + limit, total)} of {total}
                </>
              )}
            </small>
            <button
              onPointerEnter={prefetchNext}
              onFocus={prefetchNext}
              disabled={offset + limit >= total || result.isPlaceholderData}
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
