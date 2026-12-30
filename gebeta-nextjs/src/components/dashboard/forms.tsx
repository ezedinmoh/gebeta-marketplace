import { useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useDashboardMutation } from "./hooks";
import { statusLabel } from "./module-filters";
import type { Command } from "@/services/dashboard/actions";
import type { DashboardData } from "@/services/dashboard/repository";
export function ActionForm({
  kind,
  data,
  onClose,
  id,
}: {
  kind: "products" | "promotions" | "support" | "refund";
  data: DashboardData;
  onClose: () => void;
  id?: string;
}) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [shopId, setShopId] = useState(data.vendors[0]?.id ?? "");
  const mutation = useDashboardMutation(onClose);
  const title =
    kind === "products"
      ? "Add product"
      : kind === "promotions"
        ? "Create promotion"
        : kind === "support"
          ? "New support ticket"
          : "Request refund";
  function submit(e: FormEvent) {
    e.preventDefault();
    const c: Command = {
      resource: kind === "refund" ? "finance" : kind,
      action: kind === "refund" ? "refund" : "create",
      name,
      amount: Number(amount),
      message,
      shopId,
      ...(id ? { id } : {}),
    };
    mutation.mutate(c);
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="gd-form-dialog">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {kind === "refund"
            ? "A request is saved for review; no live funds will be moved."
            : "Changes are saved to this browser workspace."}
        </DialogDescription>
        <form onSubmit={submit} className="gd-form">
          {kind !== "refund" && (
            <label>
              {kind === "products"
                ? "Product name"
                : kind === "promotions"
                  ? "Promotion code"
                  : "Subject"}
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          {(kind === "products" || kind === "promotions") && (
            <>
              <label>
                Business
                <select value={shopId} onChange={(e) => setShopId(e.target.value)}>
                  {data.vendors.map((v) => (
                    <option value={v.id} key={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {kind === "products" ? "Price (ETB)" : "Discount (ETB)"}
                <input
                  required
                  type="number"
                  min="1"
                  max="100000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              {kind === "promotions" && (
                <p>30-day offer · minimum spend is 3× the discount · 100 uses.</p>
              )}
            </>
          )}
          {(kind === "support" || kind === "refund") && (
            <label>
              {kind === "refund" ? "Reason" : "Message"}
              <textarea
                required
                minLength={kind === "refund" ? 5 : 10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
              />
            </label>
          )}
          <button className="gd-primary" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save changes"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function FilterSheet({
  value,
  onChange,
  onClose,
  choices,
  counts,
}: {
  value: string;
  onChange: (s: string) => void;
  onClose: () => void;
  choices: string[];
  counts: Record<string, number>;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="gd-form-dialog">
        <DialogTitle>Filter records</DialogTitle>
        <DialogDescription>Select a status to narrow your workspace.</DialogDescription>
        <div className="gd-filter-choices">
          {choices.map((c) => (
            <button
              className={value === c ? "gd-primary" : "gd-secondary"}
              key={c}
              onClick={() => {
                onChange(c);
                onClose();
              }}
            >
              <span>{statusLabel(c)}</span>
              <span className="gd-filter-count">{counts[c] ?? 0}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
