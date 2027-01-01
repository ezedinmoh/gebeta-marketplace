import { useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, MoreHorizontal, X } from "lucide-react";
import { useFocusTrap, useOutsideClick } from "./hooks";
import { saFadeTransition, saPanelTransition } from "./motion";
import { ConfirmDialog } from "./overlays";

export type ActionMenuItem = {
  id: string;
  label: string;
  icon?: typeof MoreHorizontal;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  hidden?: boolean;
  dividerBefore?: boolean;
};

export function ActionMenu({
  label = "More actions",
  items,
  align = "right",
}: {
  label?: string;
  items: ActionMenuItem[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const visibleItems = items.filter((item) => !item.hidden);

  useOutsideClick(wrapRef, open, () => setOpen(false));

  if (!visibleItems.length) return null;

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = Array.from(
      wrapRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [],
    );
    if (!buttons.length) return;
    const currentIndex = buttons.findIndex((btn) => btn === document.activeElement);
    const nextIndex =
      event.key === "ArrowDown"
        ? (currentIndex + 1) % buttons.length
        : (currentIndex - 1 + buttons.length) % buttons.length;
    buttons[nextIndex]?.focus();
  }

  return (
    <div className="gd-sa-action-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className="gd-icon-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open && (
        <div
          className={`gd-sa-profile-menu gd-sa-action-menu ${align === "left" ? "is-left" : ""}`}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          onClick={(event) => event.stopPropagation()}
        >
          {visibleItems.map((item) => (
            <div key={item.id}>
              {item.dividerBefore && <div className="gd-sa-menu-divider" role="separator" />}
              <button
                type="button"
                role="menuitem"
                className={item.destructive ? "is-danger" : ""}
                disabled={item.disabled}
                title={item.disabled ? item.disabledReason : undefined}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                {item.icon && <item.icon size={15} aria-hidden="true" />}
                <span>{item.label}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ModalDialog({
  title,
  description,
  children,
  footer,
  onClose,
  dirty = false,
  pending = false,
  size = "default",
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  dirty?: boolean;
  pending?: boolean;
  size?: "default" | "wide";
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const requestCloseRef = useRef<() => void>(() => {});
  requestCloseRef.current = () => {
    if (pending) return;
    if (dirty) setConfirmDiscard(true);
    else onClose();
  };
  const stableEscape = useRef(() => requestCloseRef.current()).current;
  const requestClose = () => requestCloseRef.current();

  useFocusTrap(modalRef, true, stableEscape);

  return (
    <>
      <AnimatePresence>
        <motion.div
          className="gd-sa-overlay gd-sa-dialog-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={saFadeTransition}
          onClick={() => {
            if (!dirty && !pending) requestClose();
          }}
        >
          <motion.div
            ref={modalRef}
            tabIndex={-1}
            className={`gd-sa-modal ${size === "wide" ? "is-wide" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={saPanelTransition}
            onClick={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <h2 id={titleId}>{title}</h2>
                {description && <p id={descriptionId}>{description}</p>}
              </div>
              <button
                type="button"
                className="gd-icon-btn"
                aria-label="Close dialog"
                disabled={pending}
                onClick={requestClose}
              >
                <X size={18} />
              </button>
            </header>
            <div className="gd-sa-modal-body">{children}</div>
            {footer && <footer>{footer}</footer>}
          </motion.div>
        </motion.div>
      </AnimatePresence>
      {confirmDiscard && (
        <ConfirmDialog
          title="Discard unsaved changes?"
          description="Your edits haven’t been saved yet. Closing now will lose them."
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

export function StepProgress({
  steps,
  currentStep,
}: {
  steps: string[];
  currentStep: number;
}) {
  return (
    <ol className="gd-sa-steps" aria-label="Progress">
      {steps.map((label, index) => {
        const done = index < currentStep;
        const active = index === currentStep;
        return (
          <li
            key={label}
            className={done ? "is-done" : active ? "is-active" : ""}
            aria-current={active ? "step" : undefined}
          >
            <span className="gd-sa-step-dot" aria-hidden="true">
              {done ? <Check size={13} /> : index + 1}
            </span>
            <span className="gd-sa-step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
