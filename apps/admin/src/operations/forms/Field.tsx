import { useId, type ReactNode } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { RequestError } from "../api";

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: (props: {
    "aria-labelledby": string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  return (
    <label>
      <span id={id + "-label"}>{label}</span>
      {children({
        "aria-labelledby": id + "-label",
        ...(error ? { "aria-invalid": true, "aria-describedby": id } : {}),
      })}
      {error && (
        <small id={id} role="alert">
          {error}
        </small>
      )}
    </label>
  );
}

export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  names: readonly Path<T>[],
  setError: UseFormSetError<T>,
) {
  if (!(error instanceof RequestError)) return false;
  let mapped = false;
  for (const issue of error.fields) {
    const name = names.find((field) => field === issue.field);
    if (!name) continue;
    setError(name, { type: "server", message: issue.message });
    mapped = true;
  }
  return mapped;
}
