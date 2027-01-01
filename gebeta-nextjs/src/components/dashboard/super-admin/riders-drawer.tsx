"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { CheckCircle2, KeyRound, LogOut, Plus, ShieldAlert } from "lucide-react";
import { displayOrderNumber } from "@/lib/order-status";
import {
  computeRiderMetrics,
  getEffectiveRiderDocuments,
  getEffectiveRiderVehicles,
  getEffectiveRiderZones,
  getRiderAccountStatus,
  getRiderOperationalStatus,
  isRiderDispatchEligible,
} from "@/services/dashboard/rider-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Rider, RiderAvailabilityState } from "@/services/types";
import { useDashboardMutation } from "../hooks";
import { DetailList, dateLabel } from "./page-utils";
import { RiderStatusDialog } from "./riders-dialogs";
import { DetailDrawer, EmptyState, InlineNotice, SectionPanel, Status } from "./ui";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "verify", label: "Verification" },
  { id: "vehicles", label: "Vehicles" },
  { id: "zones", label: "Zones & Status" },
  { id: "deliveries", label: "Deliveries" },
  { id: "reviews", label: "Reviews" },
  { id: "notes", label: "Notes & History" },
] as const;

export function RiderDetailDrawer({
  rider,
  data,
  onClose,
}: {
  rider: Rider;
  data: DashboardData;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("profile");
  const [showStatus, setShowStatus] = useState(false);
  const [note, setNote] = useState("");
  const [vehBrand, setVehBrand] = useState("");
  const [vehPlate, setVehPlate] = useState("");
  const [vehType, setVehType] = useState<"motorcycle" | "bicycle" | "car" | "other">("motorcycle");

  const metrics = computeRiderMetrics(rider, data.orders, data.superAdmin?.reviews ?? []);
  const eligible = isRiderDispatchEligible(rider);
  const op = getRiderOperationalStatus(rider, data.orders);
  const acc = getRiderAccountStatus(rider);
  const docs = getEffectiveRiderDocuments(rider);
  const vehicles = getEffectiveRiderVehicles(rider);
  const zones = getEffectiveRiderZones(rider);
  const allZones = data.zones.map((z) => z.name);
  const deliveries = data.orders.filter((o) => o.rider_id === rider.id);
  const reviews = (data.superAdmin?.reviews ?? []).filter((r) => r.riderId === rider.id);

  async function toggleZone(zoneName: string) {
    const next = zones.includes(zoneName) ? zones.filter((z) => z !== zoneName) : [...zones, zoneName];
    if (!next.length) return;
    await mutation.mutateAsync({
      resource: "riders",
      action: "update",
      id: rider.id,
      value: "zones",
      payload: { zones: next.join(",") },
    });
  }

  async function setAvailability(next: RiderAvailabilityState) {
    await mutation.mutateAsync({
      resource: "riders",
      action: "update",
      id: rider.id,
      value: "availability",
      payload: { availabilityState: next },
    });
  }

  return (
    <>
      <DetailDrawer
        title={rider.name}
        eyebrow={`RIDER · ${rider.id}`}
        onClose={onClose}
        footer={
          <>
            <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "riders", action: "update", id: rider.id, value: "reset_password" })}>
              <KeyRound size={13} aria-hidden="true" /> Reset pwd
            </button>
            <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "riders", action: "update", id: rider.id, value: "revoke_sessions" })}>
              <LogOut size={13} aria-hidden="true" /> Revoke
            </button>
            <button type="button" className="gd-sa-danger" onClick={() => setShowStatus(true)}>
              Status / Restrict
            </button>
          </>
        }
      >
        <div className="gd-sa-page-stack">
          <div className="gd-sa-badge-row">
            <Status domain="account" value={acc} />
            <Status domain="delivery" value={op} />
            <Status domain="verification" value={eligible.eligible ? "verified" : "pending"} />
          </div>
          {!eligible.eligible && <InlineNotice tone="warning">Not dispatch-eligible: {eligible.reason}</InlineNotice>}

          <div className="gd-sa-tabs gd-sa-tabs-wrap">
            {TABS.map((t) => (
              <button type="button" key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </div>

          {tab === "profile" && (
            <>
              <DetailList
                items={[
                  ["Phone", rider.phone ?? "—"],
                  ["Email", rider.email],
                  ["Address", rider.address || "—"],
                  ["Emergency contact", rider.emergencyContact || "—"],
                  ["Eligible zones", zones.join(", ") || "None"],
                  ["Completed deliveries", metrics.completed],
                  ["Failed / cancelled", `${metrics.failed} / ${metrics.cancelled}`],
                  ["Success rate", `${metrics.successRate}%`],
                  ["Avg. duration", `${metrics.avgDurationMin} min`],
                  ["Rating", metrics.reviewCount ? `★ ${metrics.avgRating} (${metrics.reviewCount})` : "No reviews yet"],
                ]}
              />
              <InlineNotice tone="info">No rider payments or shift scheduling in this workspace. Passwords are never accessible.</InlineNotice>
            </>
          )}

          {tab === "verify" && (
            <SectionPanel title="Mandatory & supporting documents">
              <div className="gd-sa-doc-list">
                {docs.map((doc) => (
                  <div className="gd-sa-doc-row" key={doc.id}>
                    <div>
                      <div className="gd-sa-badge-row">
                        {doc.status === "verified" ? <CheckCircle2 size={15} color="var(--gd-green)" /> : <ShieldAlert size={15} />}
                        <strong>{doc.label}</strong>
                        <Status domain="verification" value={doc.status} />
                      </div>
                      {doc.reason && <small className="gd-sa-text-danger">Reason: {doc.reason}</small>}
                    </div>
                    <div className="gd-sa-badge-row">
                      <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "riders", action: "update", id: rider.id, value: "doc_review", payload: { docType: doc.type, status: "verified" } })}>Approve</button>
                      <button type="button" className="gd-sa-danger" onClick={() => void mutation.mutateAsync({ resource: "riders", action: "update", id: rider.id, value: "doc_review", message: "Resubmit clearer scan", payload: { docType: doc.type, status: "rejected" } })}>Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            </SectionPanel>
          )}

          {tab === "vehicles" && (
            <SectionPanel title="Vehicles (multiple registered, one active at a time)">
              <div className="gd-sa-doc-list">
                {vehicles.map((v) => (
                  <div className="gd-sa-doc-row" key={v.id}>
                    <div>
                      <strong>{v.brandModel} ({v.type})</strong>
                      <small>Plate: {v.plateNumber} · {v.active ? "Active vehicle" : "Inactive"}</small>
                    </div>
                    {!v.active ? (
                      <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "riders", action: "update", id: rider.id, value: "vehicle_activate", payload: { vehicleId: v.id } })}>
                        Set active
                      </button>
                    ) : (
                      <Status domain="account" value="active" />
                    )}
                  </div>
                ))}
              </div>
              <div className="gd-sa-form-grid gd-sa-spacer-sm">
                <label>Brand / model<input value={vehBrand} onChange={(e) => setVehBrand(e.target.value)} placeholder="e.g. TVS Apache" /></label>
                <label>Plate number<input value={vehPlate} onChange={(e) => setVehPlate(e.target.value)} placeholder="AA-1234" /></label>
                <label>Type
                  <select value={vehType} onChange={(e) => { const val = e.target.value; if (val === "motorcycle" || val === "bicycle" || val === "car" || val === "other") setVehType(val); }}>
                    <option value="motorcycle">Motorcycle</option><option value="bicycle">Bicycle</option><option value="car">Car</option><option value="other">Other</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="gd-primary"
                  disabled={!vehBrand.trim() || !vehPlate.trim()}
                  onClick={() => {
                    void mutation.mutateAsync({ resource: "riders", action: "update", id: rider.id, value: "vehicle_add", name: vehBrand.trim(), payload: { type: vehType, plateNumber: vehPlate.trim() } });
                    setVehBrand(""); setVehPlate("");
                  }}
                >
                  <Plus size={14} aria-hidden="true" /> Add vehicle
                </button>
              </div>
            </SectionPanel>
          )}

          {tab === "zones" && (
            <div className="gd-sa-page-stack">
              <SectionPanel title="Admin-controlled availability">
                <div className="gd-sa-quick-actions">
                  {(["available", "offline", "temporarily_unavailable", "restricted"] as const).map((st) => (
                    <button key={st} type="button" className={op === st ? "gd-primary" : "gd-secondary"} onClick={() => void setAvailability(st)}>
                      {st.replaceAll("_", " ")}
                    </button>
                  ))}
                </div>
              </SectionPanel>
              <SectionPanel title="Eligible delivery zones (multi-zone)">
                <div className="gd-sa-day-row">
                  {allZones.map((z) => (
                    <button type="button" key={z} className={`gd-sa-day-chip ${zones.includes(z) ? "is-on" : ""}`} onClick={() => void toggleZone(z)}>
                      {z}
                    </button>
                  ))}
                </div>
              </SectionPanel>
            </div>
          )}

          {tab === "deliveries" && (
            <SectionPanel title={`Delivery history (${deliveries.length})`} action={<Link className="gd-text-btn" to="/dashboard/delivery">Dispatch</Link>}>
              {deliveries.slice(0, 12).map((o) => (
                <Link className="gd-sa-rank-row" to="/dashboard/orders/$id" params={{ id: o.id }} key={o.id}>
                  <div><strong>{displayOrderNumber(o)}</strong><small>{o.zone} · {dateLabel(o.created_at)}</small></div>
                  <Status domain="order" value={o.status} />
                </Link>
              ))}
              {!deliveries.length && <EmptyState compact title="No deliveries yet" text="Assigned deliveries appear here." />}
            </SectionPanel>
          )}

          {tab === "reviews" && (
            <SectionPanel title={`Rider reviews (${reviews.length})`} action={<Link className="gd-text-btn" to="/dashboard/reviews">Moderate</Link>}>
              {reviews.map((r) => (
                <div className="gd-sa-event-item" key={r.id}><strong>{"★".repeat(r.rating)}</strong><p>{r.comment}</p><small>{dateLabel(r.date)}</small></div>
              ))}
              {!reviews.length && <EmptyState compact title="No rider reviews" text="Published delivery reviews appear here." />}
            </SectionPanel>
          )}

          {tab === "notes" && (
            <SectionPanel title="Internal notes & history">
              <div className="gd-sa-inline-form">
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Private admin note..." />
                <button type="button" className="gd-secondary" disabled={!note.trim()} onClick={() => { void mutation.mutateAsync({ resource: "riders", action: "update", id: rider.id, value: "note", message: note.trim() }); setNote(""); }}>Save</button>
              </div>
              <div className="gd-sa-event-list gd-sa-spacer-sm">
                {(rider.notes ?? []).map((n) => (
                  <div className="gd-sa-event-item" key={n.id}><p>{n.text}</p><small>{n.author} · {dateLabel(n.createdAt)}</small></div>
                ))}
                {(rider.history ?? []).map((h) => (
                  <div className="gd-sa-event-item" key={h.id}><strong>{h.action}</strong>{h.detail && <p>{h.detail}</p>}<small>{h.actor} · {dateLabel(h.timestamp)}</small></div>
                ))}
              </div>
            </SectionPanel>
          )}
        </div>
      </DetailDrawer>

      {showStatus && <RiderStatusDialog rider={rider} activeDeliveries={metrics.activeCount} onClose={() => setShowStatus(false)} />}
    </>
  );
}
