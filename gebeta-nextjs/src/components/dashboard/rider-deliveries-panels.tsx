import { useState } from "react";
import { MapPin, MessageSquare, Phone, Send, Sparkles, X } from "lucide-react";
import type { Vendor } from "@/lib/catalog";
import type { Order } from "@/services/types";
import { LiveDeliveryMap } from "@/components/tracking/live-delivery-map";
import {
  RIDER_ISSUE_CATEGORIES,
  RIDER_QUICK_REPLIES,
  buildAssistantSuggestions,
  extractChatMessages,
  formatProofReference,
  getDeliveryAssignmentMethod,
} from "@/services/dashboard/rider-deliveries-rules";
import { useDashboardMutation } from "./hooks";
import { Empty } from "./shared";

type CommonProps = {
  order: Order;
  vendor?: Vendor | undefined;
  customerName: string;
  customerPhone: string;
  onClose: () => void;
};

export function RiderDeliveryDetailDrawer({
  order,
  vendor,
  customerName,
  customerPhone,
  onClose,
}: CommonProps) {
  const method = getDeliveryAssignmentMethod(order);
  const completedAt = order.status_times?.delivered;
  const podRef = completedAt ? formatProofReference(order.id, completedAt) : null;

  return (
    <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Delivery ${order.id}`}>
      <div className="gd-bb-drawer">
        <div className="gd-bb-drawer-head">
          <div>
            <small className="gd-eyebrow">DELIVERY DETAILS · #{order.id.slice(-6).toUpperCase()}</small>
            <h2>{vendor?.name ?? order.shop_id}</h2>
          </div>
          <button type="button" className="gd-secondary" onClick={onClose} aria-label="Close">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="gd-bb-drawer-body gd-bb-stack">
          <section>
            <h3>A. Order information</h3>
            <div className="gd-bb-meta-list">
              <div className="gd-bb-meta-row"><span>Status</span><strong>{order.status.replaceAll("_", " ")}</strong></div>
              <div className="gd-bb-meta-row"><span>Items</span><strong>{order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</strong></div>
              <div className="gd-bb-meta-row"><span>Delivery note</span><strong>{order.adminNote || "None"}</strong></div>
            </div>
          </section>
          <section>
            <h3>B. Business pickup</h3>
            <div className="gd-bb-meta-list">
              <div className="gd-bb-meta-row"><span>Business</span><strong>{vendor?.name ?? order.shop_id}</strong></div>
              <div className="gd-bb-meta-row"><span>Address</span><strong>{vendor?.location ?? "Pickup location"}</strong></div>
            </div>
          </section>
          <section>
            <h3>C. Customer & destination</h3>
            <div className="gd-bb-meta-list">
              <div className="gd-bb-meta-row"><span>Customer</span><strong>{customerName}</strong></div>
              <div className="gd-bb-meta-row"><span>Phone</span><strong>{customerPhone ? <a href={`tel:${customerPhone}`}>{customerPhone}</a> : "Available after assignment"}</strong></div>
              <div className="gd-bb-meta-row"><span>Address</span><strong>{order.address} ({order.zone})</strong></div>
            </div>
          </section>
          <section>
            <h3>D. Delivery metadata</h3>
            <div className="gd-bb-meta-list">
              <div className="gd-bb-meta-row"><span>Assignment method</span><strong>{method.replaceAll("_", " ")}</strong></div>
              <div className="gd-bb-meta-row"><span>Delivery status</span><strong>{(order.deliveryStatus ?? order.status).replaceAll("_", " ")}</strong></div>
              {podRef && <div className="gd-bb-meta-row"><span>Proof of delivery</span><strong>{podRef}</strong></div>}
            </div>
          </section>
          {(order.events?.length ?? 0) > 0 && (
            <section>
              <h3>Timeline</h3>
              <div className="gd-bb-meta-list">
                {(order.events ?? []).slice(0, 6).map((ev) => (
                  <div className="gd-bb-meta-row" key={ev.id}>
                    <span><strong>{ev.label}</strong> — {ev.description}</span>
                    <small>{new Date(ev.timestamp).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}</small>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export function RiderLiveMapModal({
  order,
  vendor,
  gpsEnabled,
  customerPhone,
  onClose,
}: CommonProps & { gpsEnabled: boolean }) {
  return (
    <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Live delivery map">
      <div className="gd-bb-drawer">
        <div className="gd-bb-drawer-head">
          <div>
            <small className="gd-eyebrow">LIVE TRACKING MAP · #{order.id.slice(-6).toUpperCase()}</small>
            <h2>{vendor?.name ?? "Pickup"} → {order.zone}</h2>
          </div>
          <button type="button" className="gd-secondary" onClick={onClose} aria-label="Close">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="gd-bb-drawer-body gd-bb-stack">
          <p className="gd-bb-note">
            <MapPin size={13} style={{ display: "inline", verticalAlign: "-2px" }} aria-hidden="true" />{" "}
            {gpsEnabled
              ? "Rider GPS sharing is ON. Showing saved pickup and delivery location below."
              : "Rider GPS sharing is PAUSED. Customer live tracking is paused until you re-enable GPS."}
          </p>
          <LiveDeliveryMap
            destination={
              order.checkout?.location
                ? {
                    lat: order.checkout.location.lat,
                    lng: order.checkout.location.lng,
                    address: order.address,
                  }
                : null
            }
            pickups={
              vendor?.coordinates
                ? [
                    {
                      id: vendor.id,
                      label: vendor.name,
                      lat: vendor.coordinates.lat,
                      lng: vendor.coordinates.lng,
                    },
                  ]
                : []
            }
            height="240px"
          />
          <div className="gd-bb-card-actions">
            {customerPhone && (
              <a href={`tel:${customerPhone}`} className="gd-primary">
                <Phone size={14} aria-hidden="true" /> Call customer
              </a>
            )}
            <button
              type="button"
              className="gd-secondary"
              onClick={() => void navigator.clipboard?.writeText(order.address)}
            >
              Copy address
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RiderChatModal({ order, vendor, customerName, customerPhone, onClose }: CommonProps) {
  const mutation = useDashboardMutation();
  const [draft, setDraft] = useState("");
  const [showAssistant, setShowAssistant] = useState(true);
  const messages = extractChatMessages(order);
  const assistant = buildAssistantSuggestions(order, vendor?.name ?? "Business");

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    mutation.mutate(
      { resource: "deliveries", action: "update", id: order.id, value: "rider_chat", message: trimmed },
      { onSuccess: () => setDraft("") },
    );
  };

  return (
    <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="In-app delivery chat">
      <div className="gd-bb-drawer">
        <div className="gd-bb-drawer-head">
          <div>
            <small className="gd-eyebrow">IN-APP CHAT · #{order.id.slice(-6).toUpperCase()}</small>
            <h2>{customerName}</h2>
          </div>
          <div className="gd-bb-card-actions">
            {customerPhone && (
              <a href={`tel:${customerPhone}`} className="gd-secondary" aria-label="Call customer">
                <Phone size={14} aria-hidden="true" />
              </a>
            )}
            <button type="button" className="gd-secondary" onClick={onClose} aria-label="Close">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="gd-bb-drawer-body gd-bb-stack">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.82rem", color: "var(--gd-muted)" }}>
              <MessageSquare size={13} style={{ display: "inline", verticalAlign: "-2px" }} aria-hidden="true" /> Order chat
            </span>
            <button type="button" className="gd-secondary" onClick={() => setShowAssistant((v) => !v)}>
              <Sparkles size={13} aria-hidden="true" /> {showAssistant ? "Hide assistant" : "Show assistant"}
            </button>
          </div>

          {showAssistant && (
            <div style={{ padding: 10, borderRadius: 10, border: "1px solid var(--gd-line)", background: "var(--gd-bg-soft, #f8fafc)", fontSize: "0.82rem" }}>
              <strong>Delivery assistant (drafts only — never auto-sends)</strong>
              <p style={{ margin: "4px 0" }}>{assistant.summary}</p>
              <p style={{ margin: "4px 0", color: "var(--gd-muted)" }}>{assistant.guidance}</p>
              <button type="button" className="gd-secondary" onClick={() => setDraft(assistant.suggestedReply)}>
                Use suggested reply: "{assistant.suggestedReply}"
              </button>
            </div>
          )}

          <div className="gd-bb-meta-list" style={{ maxHeight: 220, overflowY: "auto" }}>
            {messages.length ? (
              messages.map((m) => (
                <div className="gd-bb-meta-row" key={m.id}>
                  <span>
                    <strong>{m.sender === "customer" ? customerName : "You"}:</strong> {m.text}
                  </span>
                  <small>{new Date(m.createdAt).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })} · Sent</small>
                </div>
              ))
            ) : (
              <Empty text="No messages yet. Use a quick reply or type below." />
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {RIDER_QUICK_REPLIES.map((qr) => (
              <button key={qr} type="button" className="gd-secondary" style={{ fontSize: "0.75rem" }} onClick={() => setDraft(qr)}>
                {qr}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(draft);
            }}
            style={{ display: "flex", gap: 8 }}
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a message to customer…"
              aria-label="Message text"
              style={{ flex: 1 }}
            />
            <button type="submit" className="gd-primary" disabled={!draft.trim() || mutation.isPending}>
              <Send size={14} aria-hidden="true" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function RiderIssueModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const mutation = useDashboardMutation();
  const [category, setCategory] = useState<string>(RIDER_ISSUE_CATEGORIES[0]);
  const [detail, setDetail] = useState("");

  return (
    <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Report delivery issue">
      <div className="gd-bb-drawer">
        <div className="gd-bb-drawer-head">
          <div>
            <small className="gd-eyebrow">REPORT DELIVERY ISSUE · #{order.id.slice(-6).toUpperCase()}</small>
            <h2>Report problem</h2>
          </div>
          <button type="button" className="gd-secondary" onClick={onClose} aria-label="Close">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <form
          className="gd-bb-drawer-body gd-bb-stack"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(
              {
                resource: "deliveries",
                action: "update",
                id: order.id,
                value: "rider_report_issue",
                payload: { category, detail },
              },
              { onSuccess: () => onClose() },
            );
          }}
        >
          <p className="gd-bb-note">Reporting an issue flags the delivery for Gebeta review without cancelling the customer order or issuing a refund.</p>
          <label>
            Issue category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {RIDER_ISSUE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Explanation (required)
            <textarea
              required
              minLength={5}
              rows={3}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="Describe what happened…"
            />
          </label>
          <div className="gd-bb-card-actions">
            <button type="submit" className="gd-primary" disabled={detail.trim().length < 5 || mutation.isPending}>
              Submit issue report
            </button>
            <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}
