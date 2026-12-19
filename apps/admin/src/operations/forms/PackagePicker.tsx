import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { queries } from "../query/options";
import { State } from "../ui";
import { Field } from "./Field";

export default function PackagePicker({
  field,
  error,
}: {
  field: {
    name: string;
    value: string;
    onChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
    onBlur: () => void;
    ref: (element: HTMLSelectElement | null) => void;
  };
  error?: string;
}) {
  const [page, setPage] = useState(0);
  const selection = field.value;
  const [selectedName, setName] = useState("Current package");
  const list = useQuery(queries.packages(page * 50));
  if (!list.data)
    return (
      <>
        <State {...list} />
      </>
    );
  return (
    <div>
      <Field label="Trek" error={error}>
        {(a11y) => (
          <select
            {...field}
            {...a11y}
            onChange={(e) => {
              field.onChange(e);
              setName(e.target.selectedOptions[0].text);
            }}
          >
            <option value="">Undecided</option>
            {selection &&
              !list.data.packages.some((p) => p.id === selection) && (
                <option value={selection}>{selectedName}</option>
              )}
            {list.data.packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
      </Field>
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
