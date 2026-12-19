import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { pages } from "./model";
import type { Go, Open } from "./Overview";
import type { Section } from "./query/keys";
import { listOptions } from "./query/options";
import { directoryRows } from "./directoryRows";

const sections = [
  "Inquiries",
  "Bookings",
  "Departures",
  "Team",
] satisfies Section[];

export default function CommandPalette({ go, open }: { go: Go; open: Open }) {
  const [section, setSection] = useState<Section>();
  const [draft, setDraft] = useState("");
  const [term, setTerm] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    if (!section) return;
    const timer = setTimeout(() => setTerm(draft.trim()), 350);
    return () => clearTimeout(timer);
  }, [draft, section]);
  const ready = !!section && term.length >= 2 && draft.trim() === term;
  const result = useQuery({
    ...listOptions(section ?? "Inquiries", { limit: 5, search: term }),
    enabled: ready,
    gcTime: 60_000,
  });
  function selectSection(next?: Section) {
    setSection(next);
    setDraft("");
    setTerm("");
    input.current?.focus();
  }
  return (
    <Command
      label={section ? `Search ${section}` : "Workspace commands"}
      shouldFilter={!section}
      loop
    >
      <Command.Input
        ref={input}
        value={draft}
        onValueChange={setDraft}
        placeholder={
          section ? `Search ${section.toLowerCase()}` : "Find a page or action"
        }
      />
      <Command.List>
        {section ? (
          <>
            <Command.Item value="commands" onSelect={() => selectSection()}>
              Back to commands
            </Command.Item>
            {ready &&
              result.data &&
              directoryRows(result.data).map((row) => (
                <Command.Item
                  key={row.id}
                  value={row.id}
                  onSelect={() => open(row.panel)}
                >
                  {row.name}{" "}
                  {row.panel.kind === "Booking" && (
                    <small>{row.panel.item.bookingReference}</small>
                  )}
                </Command.Item>
              ))}
            <div role="status" className="commandHint">
              {draft.trim().length < 2
                ? "Enter at least two characters."
                : !ready || result.isPending
                  ? "Searching…"
                  : result.isError
                    ? "Search could not load."
                    : result.data?.total === 0
                      ? "No matches."
                      : undefined}
            </div>
          </>
        ) : (
          <>
            <Command.Empty>No matching commands.</Command.Empty>
            <Command.Group heading="Workspace">
              {pages.map((page) => (
                <Command.Item key={page} onSelect={() => go(page)}>
                  {page}
                </Command.Item>
              ))}
              <Command.Item onSelect={() => open({ kind: "Inquiry" })}>
                New inquiry
              </Command.Item>
            </Command.Group>
            <Command.Group heading="Find a record">
              {sections.map((item) => (
                <Command.Item key={item} onSelect={() => selectSection(item)}>
                  Search {item.toLowerCase()}
                </Command.Item>
              ))}
            </Command.Group>
          </>
        )}
      </Command.List>
    </Command>
  );
}
