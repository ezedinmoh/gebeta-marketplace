import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Command, Search } from "lucide-react";
import type { DashboardData } from "@/services/dashboard/repository";
import { modules } from "../config";
import { useFocusTrap } from "./hooks";
import { saFadeTransition, saPanelTransition } from "./motion";

type CommandResult = {
  id: string;
  title: string;
  detail: string;
  path: string;
  group: string;
  icon?: typeof Search;
};

type NavModule = (typeof modules)[number];

export function CommandPalette({
  open,
  onClose,
  onSelect,
  data,
  items,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (path: string) => void;
  data: DashboardData;
  items: NavModule[];
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(dialogRef, open, onClose);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const results = useMemo<CommandResult[]>(() => {
    const pageResults: CommandResult[] = items.map((module) => ({
      id: module.id,
      title: module.label,
      detail: module.description,
      path: module.path,
      group: "Pages",
      icon: module.icon,
    }));
    const orderResults = data.orders.slice(0, 45).map((order) => ({
      id: order.id,
      title: `#${order.id.replace("demo-order-", "")}`,
      detail: `${data.vendors.find((vendor) => vendor.id === order.shop_id)?.name ?? "Business"} · ${order.status}`,
      path: `/dashboard/orders/${order.id}`,
      group: "Orders",
    }));
    const businessResults = data.vendors.map((vendor) => ({
      id: vendor.id,
      title: vendor.name,
      detail: `${vendor.category} · ${vendor.location}`,
      path: `/dashboard/businesses/${vendor.id}`,
      group: "Businesses",
    }));
    const customerResults = data.accounts
      .filter((item) => item.roles.includes("customer"))
      .slice(0, 35)
      .map((customer) => ({
        id: customer.id,
        title: customer.name,
        detail: customer.email || "Customer account",
        path: `/dashboard/customers/${customer.id}`,
        group: "Customers",
      }));
    const pendingApps = data.sellerApplications.filter(
      (application) => (application.status ?? "pending") === "pending",
    ).length;
    const actions: CommandResult[] = [
      {
        id: "action-campaign",
        title: "Create a campaign",
        detail: "Open Campaigns & Broadcasts",
        path: "/dashboard/campaigns",
        group: "Quick actions",
        icon: Command,
      },
      {
        id: "action-applications",
        title: "Review seller applications",
        detail: `${pendingApps} pending · demo`,
        path: "/dashboard/businesses/applications",
        group: "Quick actions",
        icon: Command,
      },
      {
        id: "action-refunds",
        title: "Review refunds & disputes",
        detail: "Open the resolution queue",
        path: "/dashboard/refunds",
        group: "Quick actions",
        icon: Command,
      },
    ];
    const queryText = query.trim().toLowerCase();
    return [...actions, ...pageResults, ...orderResults, ...businessResults, ...customerResults]
      .filter(
        (result) =>
          !queryText ||
          `${result.title} ${result.detail} ${result.group}`.toLowerCase().includes(queryText),
      )
      .slice(0, 18);
  }, [query, data, items]);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (!results.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) onSelect(target.path);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="gd-sa-command-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={saFadeTransition}
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            className="gd-sa-command"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            tabIndex={-1}
            initial={{ y: -10, opacity: 0, scale: 0.985 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -6, opacity: 0, scale: 0.985 }}
            transition={saPanelTransition}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="gd-sa-command-input">
              <Search size={19} aria-hidden="true" />
              <input
                data-autofocus
                aria-label="Search commands"
                aria-activedescendant={
                  results[activeIndex] ? `cmd-opt-${activeIndex}` : undefined
                }
                placeholder="Jump to a page, order, business or customer…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleKeyDown}
              />
              <kbd>ESC</kbd>
            </div>
            <div className="gd-sa-command-results" role="listbox" aria-label="Search results">
              {results.length ? (
                results.map((result, index) => (
                  <button
                    type="button"
                    id={`cmd-opt-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    className={index === activeIndex ? "is-active" : ""}
                    key={`${result.group}-${result.id}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => onSelect(result.path)}
                  >
                    {result.icon ? (
                      <result.icon size={17} aria-hidden="true" />
                    ) : (
                      <Search size={17} aria-hidden="true" />
                    )}
                    <span>
                      <strong>{result.title}</strong>
                      <small>{result.detail}</small>
                    </span>
                    <kbd>{result.group}</kbd>
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                ))
              ) : (
                <p className="gd-sa-empty is-compact">No matching pages or records.</p>
              )}
            </div>
            <div className="gd-sa-command-footer">
              <span>↑↓ Navigate</span>
              <span>↵ Open result</span>
              <span>⌘ K Toggle palette</span>
              <span>Demo search</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
