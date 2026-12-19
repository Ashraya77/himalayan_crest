import { useState, type FormEvent } from "react";
import { failure, RequestError } from "./api";
import { useQuery } from "@tanstack/react-query";
import { queries } from "./query/options";

import { useSaveInquiry } from "./query/mutations";
import {
  type Inquiry,
  transitions,
  changes,
  localInput,
  sources,
  label,
} from "./model";
import { State, Badge } from "./ui";

type Props = {
  id?: string;
  done: (message: string) => void;
  busy: boolean;
  dirty: boolean;
  setDirty: (value: boolean) => void;
};
export default function InquiryPanel(props: Props) {
  if (!props.id) return <Editor {...props} />;
  return <Existing {...props} id={props.id} />;
}
function Existing(props: Props & { id: string }) {
  const row = useQuery(queries.inquiry(props.id));
  if (!props.dirty && row.isFetching && !row.isFetchedAfterMount)
    return <State {...row} />;
  return row.data ? (
    <Editor {...props} item={row.data.inquiry} />
  ) : (
    <State {...row} />
  );
}
function Packages({ current }: { current?: string | null }) {
  const [page, setPage] = useState(0);
  const [selection, setSelection] = useState(current ?? "");
  const [selectedName, setName] = useState("Current package");
  const list = useQuery(queries.packages(page * 50));
  if (!list.data)
    return (
      <>
        <input type="hidden" name="packageId" value={selection} />
        <State {...list} />
      </>
    );
  return (
    <div>
      <label>
        Trek
        <select
          name="packageId"
          value={selection}
          onChange={(e) => {
            setSelection(e.target.value);
            setName(e.target.selectedOptions[0].text);
          }}
        >
          <option value="">Undecided</option>
          {selection && !list.data.packages.some((p) => p.id === selection) && (
            <option value={selection}>{selectedName}</option>
          )}
          {list.data.packages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      {list.data.total > 50 && (
        <div className="pager">
          <button
            type="button"
            disabled={list.isPlaceholderData || page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous packages
          </button>
          <button
            type="button"
            disabled={
              list.isPlaceholderData || (page + 1) * 50 >= list.data.total
            }
            onClick={() => setPage(page + 1)}
          >
            More packages
          </button>
        </div>
      )}
    </div>
  );
}
function Editor({
  item: initial,
  done,
  busy,
  dirty,
  setDirty,
}: Props & { item?: Inquiry }) {
  // The revision must match the uncontrolled inputs, even if the detail refetches.
  const [item] = useState(initial);
  const save = useSaveInquiry();
  const [warning, setWarning] = useState("");

  const [status, setStatus] = useState(item?.status);
  const closing = status === "CLOSED" || status === "LOST";
  const readOnly = item?.status === "CONVERTED";
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || save.isPending || readOnly) return;
    const fields = new FormData(e.currentTarget);

    let body: Partial<Inquiry>;
    try {
      body = changes(fields, item);
      if (item && item.status !== status) body = { ...body, status };
    } catch (err) {
      setWarning(err instanceof Error ? err.message : "Check your values.");
      return;
    }
    if (!Object.keys(body).length) {
      setWarning("No details changed.");
      setDirty(false);
      return;
    }
    setWarning("");
    save.mutate(
      {
        id: item?.id,
        body: item ? { ...body, expectedUpdatedAt: item.updatedAt } : body,
      },
      {
        onSuccess: () => done(item ? "Inquiry updated" : "Inquiry created"),
        onError: (error) =>
          setWarning(
            error instanceof RequestError && error.status === 409
              ? "Could not save this version. Copy your changes, then reopen the inquiry to review the latest details."
              : failure(error),
          ),
      },
    );
  }
  return (
    <>
      {item && (
        <div className="summary">
          <b>{item.fullName}</b>
          <Badge status={item.status} />
        </div>
      )}
      {item?.message && <p className="notice">{item.message}</p>}
      <form onChange={() => setDirty(true)} onSubmit={submit}>
        {item && !readOnly && (
          <label>
            Inquiry status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              disabled={busy}
            >
              {[item.status, ...(transitions[item.status] ?? [])].map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
            {closing && (
              <span>
                Closed and lost inquiries have no scheduled follow-up.
              </span>
            )}
          </label>
        )}
        <fieldset disabled={busy || readOnly}>
          <legend>Contact details</legend>
          <label>
            Customer name
            <input
              name="fullName"
              required
              maxLength={200}
              defaultValue={item?.fullName}
            />
          </label>
          <div className="pair">
            <label>
              Email
              <input
                type="email"
                maxLength={254}
                name="email"
                defaultValue={item?.email ?? ""}
              />
            </label>
            <label>
              Phone
              <input
                type="tel"
                name="phone"
                maxLength={32}
                defaultValue={item?.phone ?? ""}
              />
            </label>
          </div>
          <small>Include an email or phone number.</small>
        </fieldset>
        <fieldset disabled={busy || readOnly}>
          <legend>Trip preferences</legend>
          <Packages current={item?.packageId} />
          <div className="pair">
            <label>
              Preferred start
              <input
                name="preferredStartDate"
                type="date"
                min="1000-01-01"
                max="9999-12-31"
                defaultValue={item?.preferredStartDate ?? ""}
              />
            </label>
            <label>
              Preferred end
              <input
                name="preferredEndDate"
                type="date"
                min="1000-01-01"
                max="9999-12-31"
                defaultValue={item?.preferredEndDate ?? ""}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              Travelers
              <input
                type="number"
                name="groupSize"
                min="1"
                max="2147483647"
                defaultValue={item?.groupSize ?? ""}
              />
            </label>
            <label>
              Source
              <select
                disabled={!!item}
                name="source"
                defaultValue={item?.source}
              >
                {sources.map((s) => (
                  <option value={s} key={s}>
                    {label(s)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
        <fieldset disabled={busy || readOnly}>
          <legend>Follow-up</legend>
          <label>
            Date and time (Nepal)
            <input
              type="datetime-local"
              disabled={closing}
              name="nextFollowUpAt"
              defaultValue={localInput(item?.nextFollowUpAt)}
            />
          </label>
          <label>
            Internal notes
            <textarea
              rows={3}
              maxLength={5000}
              name="notes"
              defaultValue={item?.notes ?? ""}
            />
          </label>
        </fieldset>
        <div className="saveBar">
          {warning && <p role="alert">{warning}</p>}
          {readOnly ? (
            <p>Converted inquiries are read-only.</p>
          ) : (
            <button className="primary" disabled={busy || (!!item && !dirty)}>
              {busy ? "Saving…" : item ? "Save changes" : "Create inquiry"}
            </button>
          )}
        </div>
      </form>
    </>
  );
}
