import {
  useQueryClient,
  useIsMutating,
  useIsFetching,
} from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { pages, date, type Page, type Panel } from "./model";
import { Icon, Brand, Modal, Avatar } from "./ui";
import { useNavigation } from "./navigation";
import dynamic from "next/dynamic";
import { Toaster, toast } from "sonner";
import { dialogToaster } from "./notifications";

function LoadingModule() {
  return (
    <p className="empty moduleLoading" role="status">
      Loading workspace…
    </p>
  );
}

const Overview = dynamic(() => import("./Overview"), {
  loading: LoadingModule,
});
const Directory = dynamic(() => import("./Directory"), {
  loading: LoadingModule,
});
const Details = dynamic(() => import("./Details"), { loading: LoadingModule });
const InquiryPanel = dynamic(() => import("./InquiryForm"), {
  loading: LoadingModule,
});

const CommandPalette = dynamic(() => import("./CommandPalette"), {
  ssr: false,
  loading: () => (
    <p className="empty" role="status">
      Loading commands…
    </p>
  ),
});

const DepartureCalendar = dynamic(() => import("./DepartureCalendar"), {
  ssr: false,
  loading: () => (
    <p className="empty" role="status">
      Loading calendar…
    </p>
  ),
});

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
  const [{ view: page, mode }, setNavigation] = useNavigation();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [dirty, setDirty] = useState(false);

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
  function go(target: Page, status = "", mode: "list" | "calendar" = "list") {
    if (busy || (dirty && !window.confirm("Discard unsaved inquiry changes?")))
      return;
    setPanel(null);
    setDirty(false);
    void setNavigation({
      view: target,
      mode,
      offset: 0,
      filter: status,
    });
    window.scrollTo(0, 0);
  }
  function done(text: string) {
    setDirty(false);
    setPanel(null);
    toast.success(text, { toasterId: "workspace" });
  }
  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "k" ||
        event.repeat
      )
        return;
      event.preventDefault();
      if (busy || dirty || (panel && panel.kind !== "Commands")) return;
      setPanel(panel ? null : { kind: "Commands" });
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, [busy, dirty, panel]);
  useEffect(() => {
    const dayMs = 86_400_000;
    const nepalOffsetMs = 345 * 60_000;
    const nextMidnight = dayMs - ((Date.now() + nepalOffsetMs) % dayMs);
    const timeout = setTimeout(() => {
      setToday(date(new Date().toISOString(), true));
      void client.invalidateQueries({
        predicate: ({ queryKey }) => {
          if (queryKey[0] === "Overview") return true;
          if (queryKey[1] !== "list") return false;
          const params = queryKey[2] as { filter?: string } | undefined;
          return ["overdue", "scheduled", "upcoming"].includes(
            params?.filter ?? "",
          );
        },
      });
    }, nextMidnight + 100);
    return () => clearTimeout(timeout);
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
            className="link commandTrigger"
            aria-keyshortcuts="Control+k Meta+k"
            aria-label="Open command palette"
            onClick={() => setPanel({ kind: "Commands" })}
          >
            <Icon name="search" /> Commands
          </button>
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
          {page === "Departures" && (
            <div className="tabs calendarModes">
              <button
                aria-pressed={mode === "list"}
                onClick={() => void setNavigation({ mode: "list" })}
              >
                List
              </button>
              <button
                aria-pressed={mode === "calendar"}
                onClick={() => void setNavigation({ mode: "calendar" })}
              >
                Calendar
              </button>
            </div>
          )}
          {page === "Overview" ? (
            <Overview open={setPanel} go={go} />
          ) : page === "Departures" && mode === "calendar" ? (
            <DepartureCalendar open={setPanel} />
          ) : (
            <Directory key={page} page={page} open={setPanel} />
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
          <Toaster
            id={dialogToaster}
            position="bottom-center"
            visibleToasts={2}
          />
          {panel.kind === "Menu" ? (
            nav
          ) : panel.kind === "Commands" ? (
            <CommandPalette go={go} open={setPanel} />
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
      <Toaster
        id="workspace"
        position="bottom-center"
        closeButton
        visibleToasts={2}
      />
    </>
  );
}
