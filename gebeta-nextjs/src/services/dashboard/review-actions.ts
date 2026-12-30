import { createId } from "../storage";
import type { Account, AppData } from "../types";
import type { Command } from "./actions";
import type { ReviewStatus } from "./types";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

/**
 * Auditable review moderation handlers.
 * Integrity rule: NO action ever rewrites a customer's original rating or review text.
 */
export function handleReviewSubcommand(
  d: AppData,
  account: Account,
  c: Command,
): string {
  const s = d.superAdmin;
  const review = s.reviews.find((item) => item.id === c.id);
  if (!review) throw new Error("Review not found.");
  const now = new Date().toISOString();
  const value = c.value ?? "restore";
  const reason = str(c.message ?? c.payload?.["reason"]);

  const logMod = (actionLabel: string, nextStatus: ReviewStatus, modReason?: string) => {
    const prev = review.status;
    review.status = nextStatus;
    review.moderationHistory = [
      {
        id: createId("rmod"),
        action: actionLabel,
        actor: account.name,
        previousStatus: prev,
        newStatus: nextStatus,
        ...(modReason ? { reason: modReason } : {}),
        timestamp: now,
      },
      ...(review.moderationHistory ?? []),
    ];
  };

  if (value === "reply") {
    const body = str(c.message);
    if (!body) throw new Error("Write an official response first.");
    review.reply = body;
    review.officialResponse = {
      author: account.name,
      body,
      isPlatformAdmin: true,
      updatedAt: now,
    };
    return "Official Gebeta response saved locally (demo)";
  }

  if (value === "note") {
    if (!reason) throw new Error("Enter an internal note first.");
    review.adminNotes = [
      { id: createId("rnote"), author: account.name, text: reason, createdAt: now },
      ...(review.adminNotes ?? []),
    ];
    return "Internal admin note saved (demo)";
  }

  if (value === "report") {
    if (!reason) throw new Error("Select a report reason.");
    review.reports = [
      {
        id: createId("rrep"),
        reason,
        reporterId: account.id,
        ...(str(c.payload?.["detail"]) ? { detail: str(c.payload?.["detail"]) } : {}),
        timestamp: now,
      },
      ...(review.reports ?? []),
    ];
    logMod("Reported for investigation", "reported", reason);
    return "Review reported for moderation (demo)";
  }

  if (value === "escalate") {
    const ticketId = createId("ticket");
    s.supportTickets.unshift({
      id: ticketId,
      accountId: review.customerId,
      shopId: review.businessId,
      subject: `Review escalation · ${review.id}`,
      status: "open",
      priority: "high",
      date: now,
      demo: true,
      messages: [
        {
          id: createId("msg"),
          sender: account.name,
          body: reason || `Escalated review (${review.rating}★): "${review.comment}"`,
          date: now,
          internal: true,
        },
      ],
    });
    review.supportTicketId = ticketId;
    return `Escalated to support ticket ${ticketId} (demo)`;
  }

  if (value === "approve" || value === "restore") {
    logMod(value === "approve" ? "Approved pending review" : "Restored review", "published", reason || undefined);
    return "Review published locally (demo)";
  }

  if (value === "hide") {
    if (!reason) throw new Error("A moderation reason is required to hide a review.");
    logMod("Hidden from public display", "hidden", reason);
    return "Review hidden locally · record and rating preserved";
  }

  if (value === "reject") {
    if (!reason) throw new Error("A reason is required to reject a review.");
    logMod("Rejected", "rejected", reason);
    return "Review rejected locally · record preserved";
  }

  if (value === "remove") {
    if (!reason) throw new Error("A reason is required to remove a review.");
    logMod("Removed from public display", "removed", reason);
    return "Review removed from public view · audit record preserved";
  }

  if (value === "flag") {
    logMod("Flagged", "flagged", reason || undefined);
    return "Review flagged for review (demo)";
  }

  throw new Error("Unsupported review moderation action.");
}
