import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account } from "../types";
import type { Command } from "./actions";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

/**
 * Business Owner Finance boundary (Task 19).
 * Owners have read-only financial visibility; they may ONLY submit discrepancy reports.
 * Reconciliation, refund approvals, commission config, and payouts remain Gebeta Finance/Admin authority.
 */
export function handleBusinessFinanceOwnerCommand(
  account: Account,
  shopIds: Set<string>,
  c: Command,
): { message: string } {
  const now = new Date().toISOString();

  // Business owner submits supporting explanation/evidence for a dispute on their own business (cannot resolve/reject).
  if (c.value === "respond_dispute") {
    const disputeId = str(c.id ?? c.payload?.["disputeId"]);
    const response = str(c.message ?? c.payload?.["response"]);
    const evidence = str(c.payload?.["evidence"]);
    if (response.length < 4) {
      throw new Error("Enter an explanation or response (minimum 4 characters).");
    }
    let msg = "Dispute response recorded for Gebeta review (demo)";
    updateAppData((d) => {
      const disp = d.superAdmin.disputes.find((item) => item.id === disputeId);
      if (!disp || !disp.shopId || !shopIds.has(disp.shopId)) {
        throw new Error("Dispute record not found under your business.");
      }
      const text = evidence ? `${response} (Evidence: ${evidence})` : response;
      disp.notes = [
        { id: createId("fnote"), author: `${account.name} (Business Owner)`, text, createdAt: now },
        ...(disp.notes ?? []),
      ];
      disp.updatedAt = now;
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${account.name}: submitted business response on dispute ${disp.id}`,
        resource: "finance",
        date: now,
        demo: true,
      });
    });
    return { message: msg };
  }

  // Request payout destination update (never overwrites live payout destination without Gebeta verification).
  if (c.value === "request_payout_destination") {
    const destType = str(c.payload?.["destinationType"], "bank");
    const institution = str(c.payload?.["institution"]);
    const accountTail = str(c.payload?.["accountNumber"]).slice(-4);
    if (institution.length < 2 || accountTail.length < 4) {
      throw new Error("Enter the institution name and full account/mobile number (at least 4 digits).");
    }
    updateAppData((d) => {
      d.supportTickets.unshift({
        id: createId("paydest"),
        accountId: account.id,
        shopId: [...shopIds][0] ?? "",
        subject: `[Payout Destination] ${destType} · ${institution} (••••${accountTail})`,
        status: "open",
        priority: "normal",
        tags: ["finance-destination", destType],
        date: now,
        demo: true,
        messages: [
          { id: createId("msg"), sender: account.name, body: `Requested ${destType} payout destination update at ${institution} ending ${accountTail}. Verification required by Gebeta Finance.`, date: now },
        ],
      });
    });
    return { message: "Payout destination update requested for Gebeta verification (demo)" };
  }

  if (c.value !== "report_discrepancy") {
    throw new Error("Only Gebeta Finance administrators can reconcile payments, approve refunds, edit commissions, or process payouts.");
  }
  const refId = str(c.id ?? c.payload?.["referenceId"]);
  const kind = str(c.payload?.["kind"], "payment");
  const detail = str(c.message ?? c.payload?.["detail"]);
  if (detail.length < 6) {
    throw new Error("Describe the discrepancy (minimum 6 characters).");
  }
  updateAppData((d) => {
    d.supportTickets.unshift({
      id: createId("findisc"),
      accountId: account.id,
      shopId: [...shopIds][0] ?? "",
      subject: `[Finance Discrepancy] ${kind}: ${refId || "General"}`,
      status: "open",
      priority: "high",
      tags: ["finance-discrepancy", kind],
      date: now,
      demo: true,
      messages: [{ id: createId("msg"), sender: account.name, body: detail, date: now }],
    });
    d.activityLogs.unshift({
      id: createId("log"),
      accountId: account.id,
      title: `${account.name}: reported ${kind} discrepancy (${refId || "general"})`,
      resource: "finance",
      date: now,
      demo: true,
    });
  });
  return { message: "Finance discrepancy reported to Gebeta Finance team (demo)" };
}
