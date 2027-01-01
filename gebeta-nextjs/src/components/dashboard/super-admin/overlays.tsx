import { useId, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, CircleAlert, LoaderCircle, X } from "lucide-react";
import { useFocusTrap } from "./hooks";
import { saFadeTransition, saOverlayTransition, saPanelTransition } from "./motion";

export function DetailDrawer({
  title,
  eyebrow,
  children,
  onClose,
  footer,
  size = "default",
  closeOnOverlay = true,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  size?: "default" | "wide";
  closeOnOverlay?: boolean;
}) {
  const drawerRef = useRef<HTMLElement>(null);
  const titleId = useId();
  useFocusTrap(drawerRef, true, onClose);
  return (
    <AnimatePresence>
      <motion.div
        className="gd-sa-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={saFadeTransition}
        onClick={() => {
          if (closeOnOverlay) onClose();
        }}
      >
        <motion.aside
          ref={drawerRef}
          tabIndex={-1}
          className={`gd-sa-drawer gd-sa-drawer-page ${size === "wide" ? "gd-sa-drawer-wide" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={saOverlayTransition}
          onClick={(event) => event.stopPropagation()}
        >
          <header>
            <div className="gd-sa-drawer-title-group">
              <button
                type="button"
                className="gd-secondary gd-sa-drawer-back"
                aria-label="Back to list"
                onClick={onClose}
              >
                <ArrowLeft size={16} />
                <span>Back</span>
              </button>
              <div>
                {eyebrow && <span className="gd-eyebrow">{eyebrow}</span>}
                <h2 id={titleId}>{title}</h2>
              </div>
            </div>
            <button
              type="button"
              className="gd-icon-btn"
              aria-label="Close details"
              onClick={onClose}
            >
              <X size={19} />
            </button>
          </header>
          <div className="gd-sa-drawer-body">{children}</div>
          {footer && <footer>{footer}</footer>}
        </motion.aside>
      </motion.div>
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Keep as is",
  destructive = false,
  pending = false,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useFocusTrap(dialogRef, true, () => {
    if (!pending) onClose();
  });
  return (
    <AnimatePresence>
      <motion.div
        className="gd-sa-overlay gd-sa-dialog-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={saFadeTransition}
        onClick={() => {
          if (!pending) onClose();
        }}
      >
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          className="gd-sa-confirm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          initial={{ opacity: 0, scale: 0.97, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={saPanelTransition}
          onClick={(event) => event.stopPropagation()}
        >
          <span className={`gd-sa-confirm-icon ${destructive ? "is-danger" : ""}`}>
            <CircleAlert size={22} aria-hidden="true" />
          </span>
          <h2 id={titleId}>{title}</h2>
          <p id={descriptionId}>{description}</p>
          <div>
            <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
              {cancelLabel}
            </button>
            <button
              type="button"
              className={destructive ? "gd-sa-danger" : "gd-primary"}
              disabled={pending}
              onClick={onConfirm}
            >
              {pending ? (
                <LoaderCircle className="gd-spin" size={16} aria-hidden="true" />
              ) : null}
              {confirmLabel}
              {!pending && <Check size={16} aria-hidden="true" />}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export function LoadingButton({
  pending,
  children,
  className = "gd-primary",
  onClick,
  type = "button",
  disabled = false,
  form,
  title,
  ariaLabel,
}: {
  pending: boolean;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  form?: string;
  title?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type={type}
      form={form}
      title={title}
      aria-label={ariaLabel}
      className={className}
      disabled={pending || disabled}
      onClick={onClick}
    >
      {pending ? <LoaderCircle className="gd-spin" size={16} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
