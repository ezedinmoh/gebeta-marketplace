import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  LoaderCircle,
  Rows3,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { readJson, removeStoredValue, writeJson } from "@/services/storage";
import {
  csvCell,
  nextViewName,
  parseSavedTableView,
  parseSavedViewNames,
  useOutsideClick,
  type StoredTableSort,
} from "./hooks";
import { EmptyState, ErrorState } from "./ui";

export type DataColumn<T> = {
  id: string;
  label: string;
  align?: "left" | "center" | "right";
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  exportValue?: (row: T) => string | number | boolean;
};

export type BulkAction<T> = {
  label: string;
  onRun: (rows: T[]) => void;
  destructive?: boolean;
};

type Props<T> = {
  rows: T[];
  columns: DataColumn<T>[];
  getId: (row: T) => string;
  onRowClick?: (row: T) => void;
  bulkActions?: BulkAction<T>[];
  emptyTitle?: string;
  emptyText?: string;
  onClearFilters?: () => void;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  caption?: string;
  toolbarExtra?: ReactNode;
  viewKey: string;
};

const viewsListKey = (viewKey: string) => `gebeta.sa.table.views.${viewKey}`;
const viewItemKey = (viewKey: string, name: string) => `gebeta.sa.table.view.${viewKey}.${name}`;
const legacyListKey = (viewKey: string) => `gebeta-sa-views-${viewKey}`;
const legacyItemKey = (viewKey: string, name: string) => `gebeta-sa-view-${viewKey}-${name}`;

export function DataTable<T>({
  rows,
  columns,
  getId,
  onRowClick,
  bulkActions = [],
  emptyTitle = "Nothing here yet",
  emptyText = "No records match this view.",
  onClearFilters,
  loading = false,
  error,
  onRetry,
  caption,
  toolbarExtra,
  viewKey,
}: Props<T>) {
  const [sort, setSort] = useState<StoredTableSort>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [dense, setDense] = useState(false);
  const [savedViews, setSavedViews] = useState<string[]>([]);
  const [activeView, setActiveView] = useState("");
  const columnsRef = useRef<HTMLDetailsElement>(null);

  useOutsideClick(columnsRef, true, () => {
    if (columnsRef.current?.open) columnsRef.current.open = false;
  });

  const visibleColumns = columns.filter((column) => !hidden.has(column.id));
  const effectiveColumns = visibleColumns.length > 0 ? visibleColumns : columns.slice(0, 1);

  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((item) => item.id === sort.id);
    if (!column?.sortValue) return rows;
    const getSortValue = column.sortValue;
    return rows.toSorted((a, b) => {
      const left = getSortValue(a);
      const right = getSortValue(b);
      const result =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right));
      return sort.direction === "asc" ? result : -result;
    });
  }, [rows, columns, sort]);

  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const pageRows = sortedRows.slice((page - 1) * pageSize, page * pageSize);
  const selectedRows = sortedRows.filter((row) => selected.has(getId(row)));
  const allPageSelected = pageRows.length > 0 && pageRows.every((row) => selected.has(getId(row)));
  const rowSignature = useMemo(() => rows.map(getId).join("|"), [rows, getId]);

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [rowSignature, viewKey]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  useEffect(() => {
    const current = parseSavedViewNames(readJson<unknown>(viewsListKey(viewKey), null));
    if (current.length > 0) {
      setSavedViews(current);
      setActiveView("");
      return;
    }
    const legacy = parseSavedViewNames(readJson<unknown>(legacyListKey(viewKey), []));
    if (legacy.length > 0) {
      writeJson(viewsListKey(viewKey), legacy);
      removeStoredValue(legacyListKey(viewKey));
    }
    setSavedViews(legacy);
    setActiveView("");
  }, [viewKey]);

  function toggleSort(id: string) {
    setSort((current) =>
      current?.id === id
        ? { id, direction: current.direction === "asc" ? "desc" : "asc" }
        : { id, direction: "asc" },
    );
  }

  function toggleAll() {
    setSelected((current) => {
      const next = new Set(current);
      if (allPageSelected) pageRows.forEach((row) => next.delete(getId(row)));
      else pageRows.forEach((row) => next.add(getId(row)));
      return next;
    });
  }

  function toggleRowSelection(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleColumn(columnId: string) {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(columnId)) {
        next.delete(columnId);
      } else if (columns.length - next.size > 1) {
        next.add(columnId);
      }
      return next;
    });
  }

  function exportCsv() {
    const lines = [
      effectiveColumns.map((column) => csvCell(column.label)).join(","),
      ...sortedRows.map((row) =>
        effectiveColumns
          .map((column) =>
            csvCell(column.exportValue ? column.exportValue(row) : column.sortValue?.(row) ?? ""),
          )
          .join(","),
      ),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `gebeta-${viewKey}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported from demo records");
  }

  function saveView() {
    const name = nextViewName(savedViews);
    const next = [...savedViews, name];
    writeJson(viewsListKey(viewKey), next);
    writeJson(viewItemKey(viewKey, name), { sort, hidden: [...hidden], pageSize });
    setSavedViews(next);
    setActiveView(name);
    toast.success(`${name} saved for this table`);
  }

  function loadView(name: string) {
    setActiveView(name);
    if (!name) return;
    const raw =
      readJson<unknown>(viewItemKey(viewKey, name), null) ??
      readJson<unknown>(legacyItemKey(viewKey, name), null);
    const view = parseSavedTableView(raw);
    if (!view) {
      toast.error("This saved view could not be loaded");
      return;
    }
    setSort(view.sort);
    setHidden(new Set(view.hidden));
    setPageSize(view.pageSize);
    setPage(1);
    toast.success(`${name} applied`);
  }

  function deleteActiveView() {
    if (!activeView) return;
    const next = savedViews.filter((item) => item !== activeView);
    writeJson(viewsListKey(viewKey), next);
    removeStoredValue(viewItemKey(viewKey, activeView));
    removeStoredValue(legacyItemKey(viewKey, activeView));
    setSavedViews(next);
    setActiveView("");
    toast.success(`${activeView} removed`);
  }

  if (error && onRetry) {
    return <ErrorState message={error} retry={onRetry} />;
  }

  if (!rows.length && !loading) {
    return (
      <EmptyState
        title={emptyTitle}
        text={emptyText}
        action={
          onClearFilters ? (
            <button type="button" className="gd-secondary" onClick={onClearFilters}>
              Clear filters
            </button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className={`gd-sa-table-wrap ${dense ? "gd-sa-dense" : ""}`}>
      {loading && (
        <div className="gd-sa-table-loading" role="status" aria-label="Updating records">
          <LoaderCircle className="gd-spin" size={22} aria-hidden="true" />
        </div>
      )}
      <div className="gd-sa-table-toolbar">
        <div className="gd-sa-table-toolbar-left">
          <span className="gd-sa-record-count">{rows.length.toLocaleString()} records</span>
          {selected.size > 0 && (
            <span className="gd-sa-selected-count">{selected.size} selected</span>
          )}
        </div>
        <div className="gd-sa-table-tools">
          {toolbarExtra}
          {savedViews.length > 0 && (
            <div className="gd-sa-saved-views">
              <select
                className="gd-sa-saved-view"
                aria-label="Saved table views"
                value={activeView}
                onChange={(event) => loadView(event.target.value)}
              >
                <option value="">Saved views</option>
                {savedViews.map((view) => (
                  <option key={view} value={view}>
                    {view}
                  </option>
                ))}
              </select>
              {activeView && (
                <button
                  type="button"
                  className="gd-sa-tool"
                  aria-label={`Delete ${activeView}`}
                  title={`Delete ${activeView}`}
                  onClick={deleteActiveView}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          )}
          <button type="button" className="gd-sa-tool" onClick={saveView}>
            <Save size={14} />
            Save view
          </button>
          <details className="gd-sa-columns" ref={columnsRef}>
            <summary className="gd-sa-tool">
              <Columns3 size={14} />
              Columns
            </summary>
            <div>
              {columns.map((column) => {
                const isVisible = !hidden.has(column.id);
                const disableHide = isVisible && effectiveColumns.length <= 1;
                return (
                  <label key={column.id} className={disableHide ? "is-disabled" : ""}>
                    <input
                      type="checkbox"
                      checked={isVisible}
                      disabled={disableHide}
                      onChange={() => toggleColumn(column.id)}
                    />
                    {column.label}
                  </label>
                );
              })}
            </div>
          </details>
          <button
            type="button"
            className="gd-sa-tool"
            aria-label="Toggle row density"
            aria-pressed={dense}
            onClick={() => setDense(!dense)}
          >
            <Rows3 size={14} />
            {dense ? "Comfortable" : "Compact"}
          </button>
          <button type="button" className="gd-sa-tool" onClick={exportCsv}>
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>

      {selected.size > 0 && bulkActions.length > 0 && (
        <div className="gd-sa-bulk-bar" role="region" aria-label="Bulk actions">
          <strong>{selected.size} selected</strong>
          {bulkActions.map((action) => (
            <button
              type="button"
              className={action.destructive ? "gd-sa-danger-text" : "gd-secondary"}
              key={action.label}
              onClick={() => {
                action.onRun(selectedRows);
                setSelected(new Set());
              }}
            >
              {action.label}
            </button>
          ))}
          <button type="button" className="gd-text-btn" onClick={() => setSelected(new Set())}>
            Clear
          </button>
        </div>
      )}

      <div className="gd-sa-table-scroll">
        <table className="gd-sa-table">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              <th className="gd-sa-check">
                <input
                  type="checkbox"
                  aria-label="Select all rows on this page"
                  checked={allPageSelected}
                  onChange={toggleAll}
                />
              </th>
              {effectiveColumns.map((column) => {
                const isSorted = sort?.id === column.id;
                const ariaSort = column.sortValue
                  ? isSorted
                    ? sort.direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                  : undefined;
                return (
                  <th
                    key={column.id}
                    aria-sort={ariaSort}
                    className={column.align ? `gd-sa-align-${column.align}` : undefined}
                  >
                    {column.sortValue ? (
                      <button type="button" onClick={() => toggleSort(column.id)}>
                        {column.label}
                        {isSorted ? (
                          sort.direction === "asc" ? (
                            <ArrowUp size={13} aria-hidden="true" />
                          ) : (
                            <ArrowDown size={13} aria-hidden="true" />
                          )
                        ) : null}
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                );
              })}
              <th aria-label="Open details" />
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => {
              const rowId = getId(row);
              return (
                <tr
                  key={rowId}
                  className={onRowClick ? "is-clickable" : ""}
                  onClick={() => onRowClick?.(row)}
                  onKeyDown={(event) => {
                    if (!onRowClick) return;
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onRowClick(row);
                    }
                  }}
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  <td className="gd-sa-check" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${rowId}`}
                      checked={selected.has(rowId)}
                      onChange={() => toggleRowSelection(rowId)}
                    />
                  </td>
                  {effectiveColumns.map((column) => (
                    <td
                      key={column.id}
                      className={column.align ? `gd-sa-align-${column.align}` : undefined}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                  <td className="gd-sa-row-arrow">
                    {onRowClick && <ChevronRight size={16} aria-hidden="true" />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="gd-sa-mobile-records">
        {pageRows.map((row) => {
          const rowId = getId(row);
          return (
            <article
              className="gd-sa-mobile-record"
              key={rowId}
              role={onRowClick ? "button" : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={() => onRowClick?.(row)}
              onKeyDown={(event) => {
                if (!onRowClick) return;
                if (event.target !== event.currentTarget) return;
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onRowClick(row);
                }
              }}
            >
              <div className="gd-sa-mobile-record-head">
                <input
                  type="checkbox"
                  aria-label={`Select ${rowId}`}
                  checked={selected.has(rowId)}
                  onClick={(event) => event.stopPropagation()}
                  onChange={() => toggleRowSelection(rowId)}
                />
                {effectiveColumns[0] && <strong>{effectiveColumns[0].render(row)}</strong>}
                {onRowClick && <ChevronRight size={16} aria-hidden="true" />}
              </div>
              <div className="gd-sa-mobile-record-grid">
                {effectiveColumns.slice(1).map((column) => (
                  <div key={column.id}>
                    <small>{column.label}</small>
                    <span>{column.render(row)}</span>
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      <div className="gd-sa-pagination">
        <span>
          Showing {Math.min((page - 1) * pageSize + 1, sortedRows.length)}–
          {Math.min(page * pageSize, sortedRows.length)} of {sortedRows.length.toLocaleString()}
        </span>
        <div>
          <label>
            Rows{" "}
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(event) => {
                const parsed = Number(event.target.value);
                if (parsed === 10 || parsed === 25 || parsed === 50) {
                  setPageSize(parsed);
                  setPage(1);
                }
              }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </label>
          <button
            type="button"
            className="gd-icon-btn"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <strong>
            {page} / {pageCount}
          </strong>
          <button
            type="button"
            className="gd-icon-btn"
            aria-label="Next page"
            disabled={page === pageCount}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
