import { InquiriesControllerUpdateBodyStatus } from "./generated/admin";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useController } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { inquirySchema, type InquiryFields } from "./forms/schemas";
import { Field, applyFieldErrors } from "./forms/Field";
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
import PackagePicker from "./forms/PackagePicker";
import ConvertInquiry from "./forms/ConvertInquiry";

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
function Editor({
  item: initial,
  done,
  busy,
  dirty,
  setDirty,
}: Props & { item?: Inquiry }) {
  // The revision must match the uncontrolled inputs, even if the detail refetches.
  const [item] = useState(initial);
  const [converting, setConverting] = useState(false);
  const save = useSaveInquiry();
  const [warning, setWarning] = useState("");

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<InquiryFields>({
    resolver: zodResolver(inquirySchema),
    defaultValues: {
      fullName: item?.fullName ?? "",
      email: item?.email ?? "",
      phone: item?.phone ?? "",
      packageId: item?.packageId ?? "",
      status: item?.status ?? "",
      source: sources.find((source) => source === item?.source) ?? sources[0],
      preferredStartDate: item?.preferredStartDate ?? "",
      preferredEndDate: item?.preferredEndDate ?? "",
      groupSize: item?.groupSize?.toString() ?? "",
      notes: item?.notes ?? "",
      nextFollowUpAt: localInput(item?.nextFollowUpAt),
    },
  });
  const { field: packageField } = useController({ name: "packageId", control });
  const status = useWatch({ name: "status", control });
  const closing = status === "CLOSED" || status === "LOST";
  const readOnly = item?.status === "CONVERTED";
  const submit = handleSubmit((fields) => {
    if (busy || save.isPending || readOnly) return;
    let input: Parameters<typeof save.mutate>[0];
    if (item) {
      const body = changes(
        closing ? { ...fields, nextFollowUpAt: "" } : fields,
        item,
      );
      if (item.status !== fields.status) {
        body.status = Object.values(InquiriesControllerUpdateBodyStatus).find(
          (value) => value === fields.status,
        );
        if (!body.status) {
          setError("status", {
            type: "validate",
            message: "Choose a valid inquiry status.",
          });
          return;
        }
      }
      if (!Object.keys(body).length) {
        setWarning("No details changed.");
        setDirty(false);
        return;
      }
      input = {
        id: item.id,
        body: { ...body, expectedUpdatedAt: item.updatedAt },
      };
    } else {
      input = { body: changes(fields) };
    }
    setWarning("");
    save.mutate(input, {
      onSuccess: () => done(item ? "Inquiry updated" : "Inquiry created"),
      onError: (error) => {
        if (
          applyFieldErrors(
            error,
            Object.keys(fields) as (keyof InquiryFields)[],
            setError,
          )
        )
          return;
        setWarning(
          error instanceof RequestError && error.status === 409
            ? "Could not save this version. Copy your changes, then reopen the inquiry to review the latest details."
            : failure(error),
        );
      },
    });
  });
  function input(
    name: keyof InquiryFields,
    label: string,
    type = "text",
    maxLength?: number,
  ) {
    return (
      <Field label={label} error={errors[name]?.message}>
        {(a11y) => (
          <input
            type={type}
            maxLength={maxLength}
            {...register(name)}
            {...a11y}
          />
        )}
      </Field>
    );
  }
  if (converting && item)
    return (
      <ConvertInquiry
        item={item}
        busy={busy}
        done={done}
        setDirty={setDirty}
        cancel={() => {
          if (dirty && !window.confirm("Discard unsaved booking details?"))
            return;
          setDirty(false);
          setConverting(false);
        }}
      />
    );
  return (
    <>
      {item && (
        <div className="summary">
          <b>{item.fullName}</b>
          <Badge status={item.status} />
        </div>
      )}
      {item?.message && <p className="notice">{item.message}</p>}
      <form
        noValidate
        onChange={() => {
          setDirty(true);
          setWarning("");
        }}
        onSubmit={submit}
      >
        {item && !readOnly && (
          <>
            <Field label="Inquiry status" error={errors.status?.message}>
              {(a11y) => (
                <select {...register("status")} {...a11y} disabled={busy}>
                  {[item.status, ...(transitions[item.status] ?? [])].map(
                    (s) => (
                      <option key={s} value={s}>
                        {label(s)}
                      </option>
                    ),
                  )}
                </select>
              )}
            </Field>
            {closing && (
              <small>
                Closed and lost inquiries have no scheduled follow-up.
              </small>
            )}
          </>
        )}
        <fieldset disabled={busy || readOnly}>
          <legend>Contact details</legend>
          {input("fullName", "Customer name", "text", 200)}
          <div className="pair">
            {input("email", "Email", "email", 254)}
            {input("phone", "Phone", "tel", 32)}
          </div>
          <small>Include an email or phone number.</small>
        </fieldset>
        <fieldset disabled={busy || readOnly}>
          <legend>Trip preferences</legend>
          <PackagePicker
            field={packageField}
            error={errors.packageId?.message}
          />
          <div className="pair">
            {input("preferredStartDate", "Preferred start", "date")}
            {input("preferredEndDate", "Preferred end", "date")}
          </div>
          <div className="pair">
            {input("groupSize", "Travelers", "number")}
            <Field label="Source" error={errors.source?.message}>
              {(a11y) => (
                <select {...register("source")} {...a11y} disabled={!!item}>
                  {sources.map((s) => (
                    <option value={s} key={s}>
                      {label(s)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        </fieldset>
        <fieldset disabled={busy || readOnly}>
          <legend>Follow-up</legend>
          <Field
            label="Date and time (Nepal)"
            error={errors.nextFollowUpAt?.message}
          >
            {(a11y) => (
              <input
                type="datetime-local"
                disabled={closing}
                {...register("nextFollowUpAt")}
                {...a11y}
              />
            )}
          </Field>
          <Field label="Internal notes" error={errors.notes?.message}>
            {(a11y) => (
              <textarea
                rows={3}
                maxLength={5000}
                {...register("notes")}
                {...a11y}
              />
            )}
          </Field>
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
      {item && ["NEW", "CONTACTED", "NEGOTIATING"].includes(item.status) && (
        <button
          className="link"
          disabled={busy || dirty}
          onClick={() => setConverting(true)}
        >
          Convert to booking
        </button>
      )}
    </>
  );
}
