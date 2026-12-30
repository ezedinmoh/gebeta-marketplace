import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Inbox,
  Info,
  TriangleAlert,
} from "lucide-react";
import { Badge, DemoBadge, Panel } from "../shared";
import { saPanelTransition } from "./motion";
import { resolveStatus, type StatusDomain } from "./status";

export type DateRange = "7d" | "30d" | "90d" | "12m";
const rangeDays: Record<DateRange, number> = { "7d": 7, "30d": 30, "90d": 90, "12m": 365 };

export function isDateRange(value: string): value is DateRange {
  return value === "7d" || value === "30d" || value === "90d" || value === "12m";
}

const DateRangeContext = createContext<{
  range: DateRange;
  setRange: (range: DateRange) => void;
  days: number;
}>({ range: "30d", setRange: () => undefined, days: 30 });

export function SuperAdminProvider({ children }: { children: ReactNode }) {
  const [range, setRange] = useState<DateRange>("30d");
  return (
    <DateRangeContext.Provider value={{ range, setRange, days: rangeDays[range] }}>
      {children}
    </DateRangeContext.Provider>
  );
}

export function useSuperAdminRange() {
  return useContext(DateRangeContext);
}

export function DateRangePicker() {
  const { range, setRange } = useSuperAdminRange();
  return (
    <label className="gd-sa-date-range">
      <CalendarDays size={15} />
      <span className="gd-sa-date-label">Period</span>
      <select
        aria-label="Global date range"
        value={range}
        onChange={(event) => {
          const next = event.target.value;
          if (isDateRange(next)) setRange(next);
        }}
      >
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
        <option value="90d">Last 90 days</option>
        <option value="12m">Last 12 months</option>
      </select>
    </label>
  );
}

export function PageHeader({
  eyebrow = "SUPER ADMIN WORKSPACE",
  title,
  description,
  actions,
  showDemoBadge = true,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
  showDemoBadge?: boolean;
}) {
  return (
    <div className="gd-page-heading gd-sa-page-heading">
      <div>
        <span className="gd-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="gd-heading-tools">
        {showDemoBadge && <DemoBadge />}
        {actions}
      </div>
    </div>
  );
}

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduced ? { duration: 0 } : { ...saPanelTransition, delay }}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({
  value,
  formatter = (number) => number.toLocaleString("en-US"),
}: {
  value: number;
  formatter?: (value: number) => string;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / 650);
      setDisplay(value * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <>{formatter(display)}</>;
}

const DEFAULT_SPARKLINE =
  "M1 27 C15 25 15 17 28 20 S44 26 54 15 S70 17 79 10 S99 13 119 3";

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = "plum",
  delta,
  detail,
  format,
  delay = 0,
  sparklinePath = DEFAULT_SPARKLINE,
}: {
  label: string;
  value: number;
  icon: typeof ArrowUpRight;
  tone?: string;
  delta?: number;
  detail?: string;
  format?: (value: number) => string;
  delay?: number;
  sparklinePath?: string;
}) {
  return (
    <Reveal delay={delay}>
      <article className={`gd-sa-metric gd-family-${tone}`}>
        <div className="gd-sa-metric-top">
          <span className="gd-sa-metric-icon">
            <Icon size={18} />
          </span>
          <span className="gd-sa-metric-label">{label}</span>
        </div>
        <strong>
          <AnimatedNumber
            value={value}
            formatter={format ?? ((number) => number.toLocaleString("en-US"))}
          />
        </strong>
        <div className="gd-sa-metric-foot">
          {delta !== undefined && (
            <span className={delta >= 0 ? "gd-sa-delta-up" : "gd-sa-delta-down"}>
              {delta >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
              {Math.abs(delta)}%
            </span>
          )}
          <small>{detail ?? "vs previous period"}</small>
        </div>
        <svg className="gd-sa-sparkline" viewBox="0 0 120 32" aria-hidden="true">
          <path
            d={sparklinePath}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </article>
    </Reveal>
  );
}

export function SectionPanel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Panel title={title} className={`gd-sa-panel ${className}`} action={action}>
      {description && <p className="gd-sa-panel-description">{description}</p>}
      {children}
    </Panel>
  );
}

export type NoticeTone = "info" | "warning" | "success" | "danger";

export function InlineNotice({
  tone = "warning",
  title,
  children,
  action,
}: {
  tone?: NoticeTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const Icon =
    tone === "info"
      ? Info
      : tone === "success"
        ? CheckCircle2
        : tone === "danger"
          ? CircleAlert
          : TriangleAlert;
  const role = tone === "danger" ? "alert" : "status";
  return (
    <div className={`gd-sa-notice gd-sa-notice-${tone}`} role={role}>
      <Icon size={16} aria-hidden="true" />
      <div className="gd-sa-notice-body">
        {title && <strong>{title}</strong>}
        <span>{children}</span>
      </div>
      {action && <div className="gd-sa-notice-action">{action}</div>}
    </div>
  );
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  label = "Filter options",
}: {
  options: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (next: T) => void;
  label?: string;
}) {
  return (
    <div className="gd-sa-filter-chips" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span>{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  charCount,
  maxLength,
  full = false,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  charCount?: number;
  maxLength?: number;
  full?: boolean;
  children: ReactNode;
}) {
  const showCount = typeof charCount === "number" && typeof maxLength === "number";
  return (
    <div className={`gd-sa-form-field ${full ? "gd-sa-form-full" : ""}`}>
      <label className="gd-sa-form-field-label" htmlFor={htmlFor}>
        <span>{label}</span>
        {required && (
          <span className="gd-sa-required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {(error || hint || showCount) && (
        <div className="gd-sa-field-meta">
          {error ? (
            <span className="gd-sa-field-error" role="alert">
              {error}
            </span>
          ) : hint ? (
            <span className="gd-sa-field-hint">{hint}</span>
          ) : (
            <span />
          )}
          {showCount && (
            <span
              className={`gd-sa-char-count ${charCount > maxLength ? "is-over" : ""}`}
              aria-live="polite"
            >
              {charCount}/{maxLength}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function Status({
  value,
  domain = "general",
}: {
  value: string;
  domain?: StatusDomain;
}) {
  const meta = resolveStatus(value, domain);
  return <span className={`gd-badge gd-sa-badge-${meta.tone}`}>{meta.label}</span>;
}

export { Badge };

function formatRelative(timestamp: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - timestamp) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`;
  return `${Math.floor(minutes / 1440)} days ago`;
}

export function RelativeTime({ date }: { date: string }) {
  const parsed = new Date(date);
  const valid = !Number.isNaN(parsed.getTime());
  const [label, setLabel] = useState(() =>
    valid
      ? parsed.toLocaleDateString("en", { month: "short", day: "numeric" })
      : "—",
  );

  useEffect(() => {
    if (!valid) return;
    const timestamp = parsed.getTime();
    const update = () => setLabel(formatRelative(timestamp, Date.now()));
    update();
    const timer = window.setInterval(update, 60000);
    return () => window.clearInterval(timer);
  }, [date, valid]);

  if (!valid) return <span>—</span>;
  return (
    <time dateTime={date} title={parsed.toLocaleString()}>
      {label}
    </time>
  );
}

export function EmptyState({
  title = "Nothing here yet",
  text,
  action,
  icon: Icon = Inbox,
  compact = false,
}: {
  title?: string;
  text: string;
  action?: ReactNode;
  icon?: typeof Inbox;
  compact?: boolean;
}) {
  return (
    <div className={`gd-sa-empty ${compact ? "is-compact" : ""}`}>
      <span>
        <Icon size={25} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  title = "We couldn’t load this view",
  message = "Demo records are still safe in this browser. Try the request again.",
  retry,
}: {
  title?: string;
  message?: string;
  retry: () => void;
}) {
  return (
    <div className="gd-sa-empty gd-sa-error" role="alert">
      <CircleAlert size={28} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{message}</p>
      <button type="button" className="gd-secondary" onClick={retry}>
        Try again
      </button>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="gd-sa-skeleton-page" aria-label="Loading workspace" role="status">
      <div className="gd-sa-skeleton gd-sa-skeleton-title" />
      <div className="gd-sa-skeleton-grid">
        {[1, 2, 3, 4].map((item) => (
          <div className="gd-sa-skeleton gd-sa-skeleton-card" key={item} />
        ))}
      </div>
      <div className="gd-sa-skeleton gd-sa-skeleton-table" />
    </div>
  );
}

export { ConfirmDialog, DetailDrawer, LoadingButton } from "./overlays";
export { ChevronRight };
