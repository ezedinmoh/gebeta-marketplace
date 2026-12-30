import { useId, useState, type FormEvent, type ReactNode } from "react";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import type { DashboardData } from "@/services/dashboard/repository";
import { ConfirmDialog, DetailDrawer, LoadingButton } from "./ui";

export type SuperAdminPageProps = {
  data: DashboardData;
  q: string;
  setQ: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  section?: string;
};

export function SearchToolbar({
  q,
  setQ,
  status,
  setStatus,
  choices = [],
  placeholder = "Search records…",
  onOpenFilters,
  activeFilterCount = 0,
  onReset,
  children,
}: {
  q: string;
  setQ: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  choices?: Array<[string, string]>;
  placeholder?: string;
  onOpenFilters?: () => void;
  activeFilterCount?: number;
  onReset?: () => void;
  children?: ReactNode;
}) {
  const hasActiveFilters = q.trim().length > 0 || status !== "all" || activeFilterCount > 0;
  return (
    <div className="gd-sa-toolbar">
      <div>
        <Search size={16} aria-hidden="true" />
        <input
          aria-label="Search records"
          placeholder={placeholder}
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
        {q.length > 0 && (
          <button
            type="button"
            className="gd-sa-search-clear"
            aria-label="Clear search"
            onClick={() => setQ("")}
          >
            <X size={13} />
          </button>
        )}
      </div>
      {choices.length > 0 && (
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          {choices.map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
      )}
      {children}
      {onOpenFilters && (
        <button
          type="button"
          className="gd-secondary"
          aria-label="More filters"
          onClick={onOpenFilters}
        >
          <SlidersHorizontal size={15} />
          Filters
          {activeFilterCount > 0 && (
            <span className="gd-sa-filter-count">{activeFilterCount}</span>
          )}
        </button>
      )}
      {onReset && hasActiveFilters && (
        <button type="button" className="gd-sa-tool" onClick={onReset}>
          <RotateCcw size={14} />
          Reset
        </button>
      )}
    </div>
  );
}

export function DetailList({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <div className="gd-sa-detail-list">
      {items.map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

export function FormDrawer({
  title,
  description,
  eyebrow = "DEMO WORKFLOW",
  size = "default",
  dirty = false,
  onClose,
  onSubmit,
  children,
  submitLabel = "Save demo changes",
  pending = false,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  size?: "default" | "wide";
  dirty?: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
  submitLabel?: string;
  pending?: boolean;
}) {
  const id = useId();
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const requestClose = () => {
    if (pending) return;
    if (dirty) setConfirmDiscard(true);
    else onClose();
  };

  return (
    <>
      <DetailDrawer
        title={title}
        eyebrow={eyebrow}
        size={size}
        closeOnOverlay={!dirty && !pending}
        onClose={requestClose}
        footer={
          <>
            <button type="button" className="gd-secondary" disabled={pending} onClick={requestClose}>
              Cancel
            </button>
            <LoadingButton type="submit" form={id} pending={pending} className="gd-primary">
              {submitLabel}
            </LoadingButton>
          </>
        }
      >
        <form id={id} className="gd-sa-form-stack" onSubmit={onSubmit}>
          {description && <p className="gd-sa-kpi-note">{description}</p>}
          {children}
        </form>
      </DetailDrawer>
      {confirmDiscard && (
        <ConfirmDialog
          title="Discard unsaved changes?"
          description="Your edits in this form haven’t been saved yet. Closing now will lose them."
          confirmLabel="Discard changes"
          cancelLabel="Keep editing"
          destructive
          onClose={() => setConfirmDiscard(false)}
          onConfirm={() => {
            setConfirmDiscard(false);
            onClose();
          }}
        />
      )}
    </>
  );
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export function money(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function dateLabel(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

export function orderTotal(order: { subtotal: number; delivery_fee: number }): number {
  return order.subtotal + order.delivery_fee;
}
