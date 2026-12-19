import {
  useQueryClient,
  useIsMutating,
  useIsFetching,
} from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { pages, date, type Page, type Panel } from "./model";
import { Icon, Brand, Modal, Avatar } from "./ui";
import Overview from "./Overview";
import Directory from "./Directory";
import Details from "./Details";
import InquiryPanel from "./InquiryForm";

const icons = ["grid", "inbox", "book", "map", "people"] as const;
export default function Workspace({
  name,
  logout,
}: {
  name: string;
  logout: () => void;
}) {
  const client = useQueryClient();
  const busy = useIsMutating() > 0;
  const fetching = useIsFetching() > 0;
  const cache = client.getQueryCache();
  const refreshFailed = useSyncExternalStore(
    cache.subscribe,
    () =>
      cache
        .findAll({ type: "active" })
        .some((q) => q.state.data !== undefined && q.state.status === "error"),
    () => false,
  );
  const [page, setPage] = useState<Page>(
    () =>
      pages.find(
        (p) => p === new URLSearchParams(location.search).get("view"),
      ) ?? "Overview",
  );
  const [filter, setFilter] = useState(
    () => new URLSearchParams(location.search).get("filter") ?? "",
  );
  const [panel, setPanel] = useState<Panel | null>(null);
  const [dirty, setDirty] = useState(false);

  const [message, notify] = useState("");
  const [today, setToday] = useState(() =>
    date(new Date().toISOString(), true),
  );
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function closePanel() {
    if (busy || (dirty && !window.confirm("Discard unsaved inquiry changes?")))
      return;
    setDirty(false);
    setPanel(null);
  }
  function go(target: Page, status = "") {
    setPanel(null);
    notify("");
    const url = new URL(location.href);
    if (target === "Overview") url.searchParams.delete("view");
    else url.searchParams.set("view", target);
    url.searchParams.delete("offset");
    if (status) url.searchParams.set("filter", status);
    else url.searchParams.delete("filter");
    history.replaceState(history.state, "", url);
    setPage(target);
    setFilter(status);
    window.scrollTo(0, 0);
  }
  function done(text: string) {
    setDirty(false);
    setPanel(null);
    notify(text);
  }
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => notify(""), 3000);
    return () => clearTimeout(id);
  }, [message]);
  useEffect(() => {
    const id = setInterval(() => {
      const current = date(new Date().toISOString(), true);
      if (current !== today) {
        setToday(current);
        void client.invalidateQueries({
          predicate: (q) =>
            q.queryKey[0] === "Overview" ||
            (q.queryKey[1] === "list" &&
              (q.queryKey[0] === "Inquiries" ||
                q.queryKey[0] === "Departures")),
        });
      }
    }, 30000);
    return () => clearInterval(id);
  }, [today, client]);
  const nav = (
    <>
      <Brand />
      <nav aria-label="Workspace">
        {pages.map((p, i) => (
          <div key={p}>
            {i === 0 && <small>Workspace</small>}
            {i === 3 && <small>Operations</small>}
            <button
              onClick={() => go(p)}
              aria-current={page === p ? "page" : undefined}
            >
              <Icon name={icons[i]} />
              {p}
            </button>
          </div>
        ))}
      </nav>
      <div className="identity">
        <Avatar name={name} />
        <div className="grow">
          {name}
          <small>Business admin</small>
        </div>
      </div>
      <button className="signout" onClick={logout}>
        Sign out
      </button>
    </>
  );
  return (
    <>
      <aside>{nav}</aside>
      <main>
        <div className="bar">
          <button
            className="mobile icon"
            aria-label="Open menu"
            onClick={() => setPanel({ kind: "Menu" })}
          >
            <Icon name="menu" />
          </button>
          <span className="crumb">
            <button onClick={() => go("Overview")}>
              <Icon name="grid" /> Workspace
            </button>{" "}
            <Icon name="next" />
          </span>
          <b>{page}</b>
          <button
            className="link refresh"
            disabled={fetching}
            onClick={() => void client.refetchQueries({ type: "active" })}
          >
            <Icon name="refresh" />
            Refresh
          </button>
        </div>
        <div className="content">
          <div className="intro">
            <div>
              <h1>{page === "Overview" ? "Operations overview" : page}</h1>
              <p>
                {page === "Overview"
                  ? today + " · Pokhara, Nepal"
                  : {
                      Inquiries: "Manage leads and follow-ups in Nepal time.",
                      Bookings:
                        "Review reservations and confirm pending bookings.",
                      Departures:
                        "Check trip dates, capacity and linked bookings.",
                      Team: "Find staff contacts and language skills.",
                    }[page]}
              </p>
            </div>
            {(page === "Overview" || page === "Inquiries") && (
              <button
                className="primary"
                onClick={() => setPanel({ kind: "Inquiry" })}
              >
                <Icon name="plus" />
                New inquiry
              </button>
            )}
          </div>
          {refreshFailed && (
            <p role="alert">
              Some records could not refresh. Showing the last available data.
              Use Refresh to retry.
            </p>
          )}
          {page === "Overview" ? (
            <Overview open={setPanel} go={go} />
          ) : (
            <Directory
              key={page + filter}
              initial={filter}
              page={page}
              open={setPanel}
            />
          )}
        </div>
      </main>
      {panel && (
        <Modal
          key={panel.kind}
          locked={busy}
          close={closePanel}
          title={
            panel.kind === "Inquiry"
              ? panel.id
                ? "Inquiry details"
                : "New inquiry"
              : panel.kind
          }
        >
          {panel.kind === "Menu" ? (
            nav
          ) : panel.kind === "Inquiry" ? (
            <InquiryPanel
              id={panel.id}
              done={done}
              dirty={dirty}
              setDirty={setDirty}
              busy={busy}
            />
          ) : (
            <Details panel={panel} open={setPanel} done={done} busy={busy} />
          )}
        </Modal>
      )}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </>
  );
}
