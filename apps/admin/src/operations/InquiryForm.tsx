import { useState, type FormEvent } from "react";
import { request, useResource, failure } from "./api";
import {
  type Inquiry,
  type List,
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
  lock: (flag: boolean) => void;
};
export default function InquiryPanel(props: Props) {
  if (!props.id) return <Editor {...props} />;
  return <Existing {...props} id={props.id} />;
}
function Existing(props: Props & { id: string }) {
  const row = useResource<{ inquiry: Inquiry }>("admin/inquiries/" + props.id);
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
  const list = useResource<List<{ packages: { title: string; id: string }[] }>>(
    "admin/packages?limit=50&offset=" + page * 50,
  );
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
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous packages
          </button>
          <button
            type="button"
            disabled={(page + 1) * 50 >= list.data.total}
            onClick={() => setPage(page + 1)}
          >
            More packages
          </button>
        </div>
      )}
    </div>
  );
}
function Editor({ item, done, lock, busy }: Props & { item?: Inquiry }) {
  const [warning, setWarning] = useState("");
  const [dirty, setDirty] = useState(false);
  const readOnly = item?.status === "CONVERTED";
  async function submit(e: FormEvent<HTMLFormElement>, statusOnly = false) {
    e.preventDefault();
    if (busy || readOnly) return;
    const fields = new FormData(e.currentTarget);
    const path = "admin/inquiries" + (item ? "/" + item.id : "");
    let body: object;
    try {
      body = statusOnly
        ? { status: fields.get("status") }
        : changes(fields, item);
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
    lock(true);
    try {
      await request(
        path + (statusOnly ? "/status" : ""),
        item ? "PATCH" : "POST",
        body,
      );
      done(
        statusOnly
          ? "Status updated"
          : item
            ? "Inquiry updated"
            : "Inquiry created",
      );
    } catch (err) {
      setWarning(failure(err));
    } finally {
      lock(false);
    }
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
      {item && !readOnly && (
        <form className="statusForm" onSubmit={(e) => submit(e, true)}>
          <label>
            Change status
            <select
              name="status"
              required
              defaultValue=""
              disabled={busy || dirty}
            >
              <option value="" disabled>
                Select status
              </option>
              {transitions[item.status]?.map((s) => (
                <option value={s} key={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
          <button className="primary" disabled={busy || dirty}>
            Apply
          </button>
          <small>
            {dirty
              ? "Save your edits, then reopen to change status."
              : "Closing or marking lost clears the follow-up."}
          </small>
        </form>
      )}
      <form onChange={() => setDirty(true)} onSubmit={(e) => submit(e)}>
        <fieldset disabled={busy || readOnly}>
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
          <Packages current={item?.packageId} />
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
          <label>
            Follow-up in Nepal time
            <input
              type="datetime-local"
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
        {warning && <p role="alert">{warning}</p>}
        {readOnly ? (
          <p>Converted inquiries are read-only.</p>
        ) : (
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : item ? "Save changes" : "Create inquiry"}
          </button>
        )}
      </form>
    </>
  );
}
