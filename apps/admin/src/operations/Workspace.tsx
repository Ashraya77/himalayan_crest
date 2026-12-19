import { useEffect, useState } from "react";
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
  const [page, setPage] = useState<Page>("Overview");
  const [filter, setFilter] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const [message, notify] = useState("");
  const [today, setToday] = useState(() =>
    date(new Date().toISOString(), true),
  );
  function go(target: Page, status = "") {
    setPanel(null);
    setPage(target);
    setFilter(status);
    window.scrollTo(0, 0);
  }
  function done(text: string) {
    setPanel(null);
    refresh((n) => n + 1);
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
        refresh((n) => n + 1);
      }
    }, 30000);
    return () => clearInterval(id);
  }, [today]);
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
            <Icon name="grid" /> Workspace <Icon name="next" />
          </span>
          <b>{page}</b>
          <button
            className="link refresh"
            onClick={() => refresh((n) => n + 1)}
          >
            <Icon name="refresh" />
            Refresh
          </button>
        </div>
        <div className="content">
          <div className="intro">
            <div>
              <h1>{page === "Overview" ? "Operations overview" : page}</h1>
              <p>{today} · Pokhara, Nepal</p>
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
          {page === "Overview" ? (
            <Overview key={revision} open={setPanel} go={go} />
          ) : (
            <Directory
              key={page + filter}
              revision={revision}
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
          close={() => setPanel(null)}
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
              busy={busy}
              lock={setBusy}
            />
          ) : (
            <Details panel={panel} open={setPanel} />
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
