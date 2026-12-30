export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";

export type StatusDomain =
  | "order"
  | "payment"
  | "delivery"
  | "account"
  | "verification"
  | "payout"
  | "dispute"
  | "content"
  | "general";

export type StatusMeta = {
  label: string;
  tone: StatusTone;
};

const DOMAIN_MAPS: Record<Exclude<StatusDomain, "general">, Record<string, StatusMeta>> = {
  order: {
    placed: { label: "Placed", tone: "warning" },
    accepted: { label: "Preparing", tone: "info" },
    ready: { label: "Ready", tone: "accent" },
    picked_up: { label: "On the way", tone: "info" },
    delivered: { label: "Delivered", tone: "success" },
    cancelled: { label: "Cancelled", tone: "danger" },
  },
  payment: {
    pending: { label: "Pending", tone: "warning" },
    pending_verification: { label: "Receipt review", tone: "warning" },
    paid: { label: "Paid", tone: "success" },
    failed: { label: "Failed", tone: "danger" },
    rejected: { label: "Rejected", tone: "danger" },
    cancelled: { label: "Cancelled", tone: "danger" },
    requested: { label: "Refund requested", tone: "warning" },
  },
  delivery: {
    unassigned: { label: "Unassigned", tone: "warning" },
    online: { label: "Online", tone: "success" },
    offline: { label: "Offline", tone: "neutral" },
    assigned: { label: "Assigned", tone: "info" },
    picked_up: { label: "Picked up", tone: "info" },
    in_transit: { label: "In transit", tone: "accent" },
    delivered: { label: "Delivered", tone: "success" },
    failed: { label: "Failed", tone: "danger" },
    cancelled: { label: "Cancelled", tone: "danger" },
    delayed: { label: "Delayed", tone: "danger" },
  },
  account: {
    active: { label: "Active", tone: "success" },
    inactive: { label: "Inactive", tone: "neutral" },
    suspended: { label: "Suspended", tone: "danger" },
    blocked: { label: "Blocked", tone: "danger" },
    restricted: { label: "Restricted", tone: "warning" },
    deactivated: { label: "Deactivated", tone: "neutral" },
    closed: { label: "Closed", tone: "neutral" },
    incomplete: { label: "Incomplete", tone: "warning" },
    rejected: { label: "Rejected", tone: "danger" },
    pending: { label: "Pending", tone: "warning" },
    enabled: { label: "Enabled", tone: "success" },
    not_enabled: { label: "Not enabled", tone: "neutral" },
  },
  verification: {
    pending: { label: "Pending review", tone: "warning" },
    pending_verification: { label: "Receipt review", tone: "warning" },
    approved: { label: "Verified", tone: "success" },
    verified: { label: "Verified", tone: "success" },
    changes_requested: { label: "Changes requested", tone: "warning" },
    rejected: { label: "Rejected", tone: "danger" },
    expired: { label: "Expired", tone: "danger" },
    missing: { label: "Missing", tone: "neutral" },
  },
  payout: {
    pending: { label: "Pending", tone: "warning" },
    review: { label: "In review", tone: "info" },
    paid: { label: "Paid", tone: "success" },
    approved: { label: "Approved", tone: "success" },
    rejected: { label: "Rejected", tone: "danger" },
    failed: { label: "Failed", tone: "danger" },
  },
  dispute: {
    open: { label: "Open", tone: "warning" },
    investigating: { label: "Investigating", tone: "info" },
    resolved: { label: "Resolved", tone: "success" },
    high: { label: "High", tone: "warning" },
    urgent: { label: "Urgent", tone: "danger" },
    normal: { label: "Normal", tone: "neutral" },
  },
  content: {
    published: { label: "Published", tone: "success" },
    visible: { label: "Visible", tone: "success" },
    available: { label: "Available", tone: "success" },
    open: { label: "Open", tone: "success" },
    closed: { label: "Closed", tone: "neutral" },
    unavailable: { label: "Unavailable", tone: "warning" },
    temporarily_unavailable: { label: "Temp. unavailable", tone: "warning" },
    out_of_stock: { label: "Out of stock", tone: "danger" },
    scheduled: { label: "Scheduled", tone: "info" },
    draft: { label: "Draft", tone: "neutral" },
    paused: { label: "Paused", tone: "warning" },
    hidden: { label: "Hidden", tone: "neutral" },
    flagged: { label: "Flagged", tone: "danger" },
    reported: { label: "Reported", tone: "danger" },
    rejected: { label: "Rejected", tone: "danger" },
    removed: { label: "Removed", tone: "danger" },
    pending: { label: "Pending review", tone: "warning" },
    completed: { label: "Completed", tone: "success" },
  },
};

const GENERAL_MAP: Record<string, StatusMeta> = {
  active: { label: "Active", tone: "success" },
  available: { label: "Available", tone: "success" },
  approved: { label: "Approved", tone: "success" },
  delivered: { label: "Delivered", tone: "success" },
  enabled: { label: "Enabled", tone: "success" },
  online: { label: "Online", tone: "success" },
  paid: { label: "Paid", tone: "success" },
  published: { label: "Published", tone: "success" },
  resolved: { label: "Resolved", tone: "success" },
  visible: { label: "Visible", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  demo_configured: { label: "Demo configured", tone: "success" },
  accepted: { label: "Preparing", tone: "info" },
  investigating: { label: "Investigating", tone: "info" },
  open: { label: "Open", tone: "info" },
  picked_up: { label: "On the way", tone: "info" },
  review: { label: "In review", tone: "info" },
  scheduled: { label: "Scheduled", tone: "info" },
  ready: { label: "Ready", tone: "accent" },
  vip: { label: "VIP", tone: "accent" },
  loyal: { label: "Loyal", tone: "info" },
  new: { label: "New", tone: "accent" },
  placed: { label: "Placed", tone: "warning" },
  pending: { label: "Pending", tone: "warning" },
  pending_verification: { label: "Receipt review", tone: "warning" },
  paused: { label: "Paused", tone: "warning" },
  requested: { label: "Requested", tone: "warning" },
  at_risk: { label: "At risk", tone: "warning" },
  high: { label: "High", tone: "warning" },
  not_connected: { label: "Not connected", tone: "warning" },
  cancelled: { label: "Cancelled", tone: "danger" },
  failed: { label: "Failed", tone: "danger" },
  flagged: { label: "Flagged", tone: "danger" },
  rejected: { label: "Rejected", tone: "danger" },
  suspended: { label: "Suspended", tone: "danger" },
  urgent: { label: "Urgent", tone: "danger" },
  draft: { label: "Draft", tone: "neutral" },
  hidden: { label: "Hidden", tone: "neutral" },
  inactive: { label: "Inactive", tone: "neutral" },
  normal: { label: "Normal", tone: "neutral" },
  not_enabled: { label: "Not enabled", tone: "neutral" },
  offline: { label: "Offline", tone: "neutral" },
  demo: { label: "Demo", tone: "neutral" },
};

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replaceAll(/[\s-]+/g, "_");
}

function fallbackLabel(value: string): string {
  const cleaned = value.trim().replaceAll("_", " ");
  if (!cleaned) return "Unknown";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/** Resolve a status label and semantic tone while keeping status domains strictly separate. */
export function resolveStatus(value: string, domain: StatusDomain = "general"): StatusMeta {
  const key = normalizeKey(value);
  if (domain !== "general") {
    const match = DOMAIN_MAPS[domain][key];
    if (match) return match;
    return { label: fallbackLabel(value), tone: "neutral" };
  }
  return GENERAL_MAP[key] ?? { label: fallbackLabel(value), tone: "neutral" };
}
