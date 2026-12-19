import { failure } from "./api";
import { useRef, useEffect, type ReactNode } from "react";
import { label } from "./model";
const glyphs = {
  mountain: "M2 19 9 4l4 8 3-6 6 13H2Zm4-8 4 2 2-2m2 1 3 2 2-2",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  inbox: "M3 4h18v13H9l-6 4V4Zm4 5h10M7 12h6",
  book: "M5 5h14v16H5zM8 3v4m8-4v4M5 10h14M9 15l2 2 4-4",
  map: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16",
  people:
    "M4 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M10 3a4 4 0 1 0 .01 0ZM16 3a4 4 0 0 1 0 8m2 3q4 1 3 6",
  plus: "M12 4v16M4 12h16",
  next: "m9 6 6 6-6 6",
  close: "M5 5l14 14M5 19 19 5",
  menu: "M3 5h18M3 12h18M3 19h18",
  clock: "M12 3a9 9 0 1 0 .01 0ZM12 7v5l3 2",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  refresh: "M20 10a8.5 8.5 0 1 0-1 7M20 4v6h-6",
  search: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 6 6",
  flag: "M5 21V4q3-2 7 0t8 0v10q-4 2-8 0t-7 0",
};
export function Icon({ name }: { name: keyof typeof glyphs }) {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={glyphs[name]} />
    </svg>
  );
}
export function Avatar({ name }: { name: string }) {
  return (
    <span
      className={"avatar tone" + (name.charCodeAt(0) % 5)}
      aria-hidden="true"
    >
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function Badge({ status }: { status: string }) {
  return <span className={"badge " + status}>{label(status)}</span>;
}
export function Modal({
  children,
  title,
  close,
  locked,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
  locked: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="title"
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
    >
      <div className="inside">
        <header>
          <h2 id="title">{title}</h2>
          <button
            className="icon"
            aria-label="Close"
            disabled={locked}
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function State({
  error,
  refetch,
}: {
  error: unknown;
  refetch: () => unknown;
}) {
  return error ? (
    <div className="empty" role="alert">
      {failure(error)}
      <button type="button" className="link" onClick={() => void refetch()}>
        Try again
      </button>
    </div>
  ) : (
    <div className="empty loadingRows" role="status" aria-label="Loading">
      <span />
      <span />
      <span />
    </div>
  );
}
export function Info({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl>
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <span>
        <Icon name="mountain" />
      </span>
      Himalayan Crest
    </div>
  );
}
