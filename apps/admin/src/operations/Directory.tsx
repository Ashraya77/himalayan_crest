import { useEffect, useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { useDirectory } from "./query/hooks";
import type { Section } from "./query/keys";
import { label } from "./model";
import { directoryRows, type DirectoryRow } from "./directoryRows";
import { Badge, State } from "./ui";
import type { Open } from "./Overview";
import { directoryFilters, pageSizes, useNavigation } from "./navigation";

export default function Directory({
  page,
  open,
}: {
  page: Section;
  open: Open;
}) {
  const [url, navigate] = useNavigation();
  const filters = directoryFilters[page];
  const filter = filters.includes(url.filter) ? url.filter : "";
  const limit = url.size;
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [searchOffset, setSearchOffset] = useState(0);
  const offset = search ? searchOffset : url.offset - (url.offset % limit);
  function paginate(next: number, history: "push" | "replace" = "push") {
    if (search) setSearchOffset(next);
    else void navigate({ offset: next }, { history });
  }
  function applySearch(value: string) {
    setSearch(value.trim());
    setSearchOffset(0);
    if (url.offset) void navigate({ offset: 0 }, { history: "replace" });
  }
  useEffect(() => {
    const term = draft.trim();
    if (term === search) return;
    const timer = setTimeout(() => {
      setSearch(term);
      setSearchOffset(0);
      if (url.offset) void navigate({ offset: 0 }, { history: "replace" });
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, search, url.offset, navigate]);

  const { result, prefetchNext } = useDirectory(page, {
    filter,
    search,
    offset,
    limit,
  });
  const total = result.data?.total ?? 0;
  const rows = useMemo(() => directoryRows(result.data), [result.data]);
  const columns = useMemo<ColumnDef<DirectoryRow>[]>(() => {
    const definitions: ColumnDef<DirectoryRow>[] = [
      {
        accessorKey: "name",
        header:
          page === "Inquiries" ? "Customer" : page === "Team" ? "Name" : "Trek",
        enableHiding: false,
        cell: ({ row }) => (
          <button className="link" onClick={() => open(row.original.panel)}>
            {row.original.name}
          </button>
        ),
      },
      {
        accessorKey: "context",
        header: page === "Inquiries" ? "Contact and source" : "Details",
      },
    ];
    if (page !== "Team")
      definitions.push({
        accessorKey: "schedule",
        header: page === "Inquiries" ? "Follow-up" : "Dates",
      });
    definitions.push({
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <Badge status={row.original.status} />,
    });
    return definitions;
  }, [page, open]);
  // TanStack Table uses stable callbacks around its internal mutable table instance.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    columns,
    data: rows,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    rowCount: total,
    state: { pagination: { pageIndex: offset / limit, pageSize: limit } },
    onPaginationChange: (next) => {
      const current = { pageIndex: offset / limit, pageSize: limit };
      const value = typeof next === "function" ? next(current) : next;
      paginate(value.pageIndex * value.pageSize);
    },
  });
  const lastOffset = Math.max(0, Math.floor((total - 1) / limit) * limit);
  const pageIsEmpty =
    !!result.data && !result.isPlaceholderData && offset > lastOffset;
  return (
    <section className="card directory" aria-busy={result.isFetching}>
      <form
        className="lookup"
        onSubmit={(e) => {
          e.preventDefault();
          applySearch(draft);
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          type="search"
          maxLength={200}
          aria-label={"Search " + page}
          placeholder={
            page === "Departures"
              ? "Trip title or reference"
              : page === "Bookings"
                ? "Reference, trek or customer"
                : "Name, email, phone"
          }
        />
        <button className="primary">Search</button>
        {draft && (
          <button
            type="button"
            onClick={() => {
              setDraft("");
              applySearch("");
            }}
          >
            Clear
          </button>
        )}
      </form>
      <div className="tabs">
        {["", ...filters].map((f) => (
          <button
            key={f}
            aria-pressed={f === filter}
            onClick={() => {
              setSearchOffset(0);
              void navigate({ filter: f, offset: 0 });
            }}
          >
            {f === "upcoming"
              ? "Next 30 days"
              : f === "scheduled"
                ? "Next 7 days"
                : label(f) || "All"}
          </button>
        ))}
      </div>
      <div className="directoryTools">
        <label>
          Rows per page{" "}
          <select
            value={limit}
            onChange={(e) => {
              setSearchOffset(0);
              void navigate({ size: Number(e.target.value), offset: 0 });
            }}
          >
            {pageSizes.map((size) => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
        <details>
          <summary>Columns</summary>
          {table
            .getAllLeafColumns()
            .filter((column) => column.getCanHide())
            .map((column) => (
              <label key={column.id}>
                <input
                  type="checkbox"
                  checked={column.getIsVisible()}
                  onChange={column.getToggleVisibilityHandler()}
                />
                {String(column.columnDef.header)}
              </label>
            ))}
        </details>
      </div>
      {search && <div className="searchNote">Results for “{search}”</div>}
      {!result.data ? (
        <State {...result} />
      ) : (
        <>
          {pageIsEmpty ? (
            <div className="empty">
              This page is empty.{" "}
              <button
                className="link"
                onClick={() => paginate(lastOffset, "replace")}
              >
                Go to last page
              </button>
            </div>
          ) : !rows.length ? (
            <div className="empty">No matching records.</div>
          ) : (
            <div
              className="tableScroll"
              role="region"
              aria-label={page + " table"}
              tabIndex={0}
            >
              <table>
                <thead>
                  {table.getHeaderGroups().map((group) => (
                    <tr key={group.id}>
                      {group.headers.map((header) => (
                        <th key={header.id} scope="col">
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.map((row) => (
                    <tr key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="pager">
            <button
              disabled={!table.getCanPreviousPage() || result.isPlaceholderData}
              onClick={() => table.previousPage()}
            >
              Previous
            </button>
            <small aria-live="polite">
              {result.isPlaceholderData
                ? "Loading…"
                : pageIsEmpty
                  ? "Page unavailable"
                  : `${total ? offset + 1 : 0}–${Math.min(offset + limit, total)} of ${total}`}
            </small>
            <button
              onPointerEnter={prefetchNext}
              onFocus={prefetchNext}
              disabled={!table.getCanNextPage() || result.isPlaceholderData}
              onClick={() => table.nextPage()}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
