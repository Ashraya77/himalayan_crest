import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import themePlugin from "@fullcalendar/react/themes/monarch";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/monarch/theme.css";
import "@fullcalendar/react/themes/monarch/palettes/blue.css";
import { queries } from "./query/options";
import type { Open } from "./Overview";
import { date, label, nepal } from "./model";
import { State } from "./ui";

const plugins = [themePlugin, dayGridPlugin];
function shiftDay(day: string, step: number) {
  const utc = new Date(day.slice(0, 10) + "T00:00:00Z");
  utc.setUTCDate(utc.getUTCDate() + step);
  return utc.toISOString().slice(0, 10);
}

export default function DepartureCalendar({ open }: { open: Open }) {
  const [range, setRange] = useState({ from: "", to: "", offset: 0 });
  const [initialDate] = useState(() =>
    new Intl.DateTimeFormat("sv-SE", { timeZone: nepal }).format(new Date()),
  );
  const result = useQuery(queries.calendar(range.from, range.to, range.offset));
  const events = useMemo(
    () =>
      (result.data?.trips ?? []).map((trip) => ({
        id: trip.id,
        title: trip.title,
        start: trip.startDate,
        end: shiftDay(trip.endDate, 1),
        allDay: true,
        extendedProps: { status: trip.status, reference: trip.reference },
      })),
    [result.data],
  );
  return (
    <section className="card tripCalendar" aria-label="Departure calendar">
      <div className="calendarGrid">
        <FullCalendar
          plugins={plugins}
          initialView="dayGridMonth"
          initialDate={initialDate}
          timeZone="UTC"
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "",
          }}
          height="auto"
          dayMaxEvents={3}
          events={events}
          datesSet={({ startStr, endStr }) => {
            const from = startStr.slice(0, 10),
              to = shiftDay(endStr, -1);
            setRange((current) =>
              current.from === from && current.to === to
                ? current
                : { from, to, offset: 0 },
            );
          }}
          eventContent={({ event }) => (
            <button
              type="button"
              className="calendarEvent"
              onClick={() => open({ kind: "Departure", id: event.id })}
              aria-label={`${event.title}, ${label(event.extendedProps.status)}`}
            >
              {event.title}
            </button>
          )}
        />
      </div>
      {!result.data ? (
        <State {...result} />
      ) : !events.length ? (
        <p className="empty">No departures in this date range.</p>
      ) : (
        <details className="calendarList">
          <summary>Departures in this range</summary>
          <ul>
            {result.data.trips.map((trip) => (
              <li key={trip.id}>
                <button
                  className="link"
                  onClick={() => open({ kind: "Departure", id: trip.id })}
                >
                  {trip.title} · {date(trip.startDate)} – {date(trip.endDate)}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {!!result.data && result.data.total > 50 && (
        <div className="pager">
          <button
            disabled={!range.offset}
            onClick={() => setRange({ ...range, offset: range.offset - 50 })}
          >
            Previous departures
          </button>
          <small>
            {range.offset + 1}–{Math.min(result.data.total, range.offset + 50)}{" "}
            of {result.data.total}
          </small>
          <button
            disabled={range.offset + 50 >= result.data.total}
            onClick={() => setRange({ ...range, offset: range.offset + 50 })}
          >
            More departures
          </button>
        </div>
      )}
    </section>
  );
}
