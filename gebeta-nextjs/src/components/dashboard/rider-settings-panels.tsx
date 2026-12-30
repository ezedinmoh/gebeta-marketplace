"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { LogOut, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/services/auth-service";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Rider } from "@/services/types";
import { getEffectiveRiderVehicles, getEffectiveRiderZones } from "@/services/dashboard/rider-rules";
import { useDashboardMutation } from "./hooks";
import { Empty, Panel } from "./shared";

export function RiderVehicleAndZonesPanels({ rider, data }: { rider: Rider; data: DashboardData }) {
  const mutation = useDashboardMutation();
  const vehicles = getEffectiveRiderVehicles(rider);
  const zones = getEffectiveRiderZones(rider);
  const [model, setModel] = useState("");
  const [plate, setPlate] = useState("");
  const [vType, setVType] = useState("motorcycle");
  const [reqZone, setReqZone] = useState(data.zones[0]?.name ?? "Bole");
  const [zoneReason, setZoneReason] = useState("");

  return (
    <div className="gd-bb-stack">
      <Panel title="Registered vehicles">
        <div className="gd-bb-meta-list">
          {vehicles.map((v) => (
            <div className="gd-bb-meta-row" key={v.id}>
              <span>
                <strong>{v.brandModel}</strong> ({v.type}) · {v.plateNumber} ·{" "}
                <small>{v.verified ? "Verified" : "Pending Gebeta approval"}{v.active ? " · Active" : ""}</small>
              </span>
              <button
                type="button"
                className={v.active ? "gd-secondary" : "gd-primary"}
                disabled={v.active || !v.verified || mutation.isPending}
                onClick={() =>
                  mutation.mutate({
                    resource: "profile",
                    action: "update",
                    value: "rider_vehicle_activate",
                    payload: { vehicleId: v.id },
                  })
                }
              >
                {v.active ? "Active" : v.verified ? "Set active" : "Unverified"}
              </button>
            </div>
          ))}
        </div>
        <form
          className="gd-bb-stack"
          style={{ marginTop: 14 }}
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(
              {
                resource: "profile",
                action: "update",
                value: "rider_vehicle_request",
                payload: { type: vType, brandModel: model, plateNumber: plate },
              },
              { onSuccess: () => { setModel(""); setPlate(""); } },
            );
          }}
        >
          <h3>Submit new vehicle for verification</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <select value={vType} onChange={(e) => setVType(e.target.value)} aria-label="Vehicle type">
              <option value="motorcycle">Motorcycle</option>
              <option value="bicycle">Bicycle</option>
              <option value="car">Car</option>
              <option value="other">Other</option>
            </select>
            <input type="text" required value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model (e.g. Bajaj Boxer)" aria-label="Vehicle model" />
            <input type="text" required value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="Plate (e.g. AA-3-12345)" aria-label="Plate number" />
            <button type="submit" className="gd-primary" disabled={mutation.isPending}>Submit vehicle</button>
          </div>
          <small className="gd-bb-note">Riders cannot activate unverified vehicles. Gebeta Admin reviews and approves vehicle documents.</small>
        </form>
      </Panel>

      <Panel title="Authorized delivery zones">
        <p style={{ fontSize: "0.86rem" }}>
          Assigned zone(s): <strong>{zones.join(", ") || "None assigned"}</strong> (controlled by Gebeta Admin)
        </p>
        <form
          className="gd-bb-stack"
          style={{ marginTop: 10 }}
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(
              {
                resource: "profile",
                action: "update",
                value: "rider_zone_request",
                payload: { zone: reqZone, reason: zoneReason },
              },
              { onSuccess: () => setZoneReason("") },
            );
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <select value={reqZone} onChange={(e) => setReqZone(e.target.value)} aria-label="Requested zone">
              {data.zones.map((z) => <option key={z.id} value={z.name}>{z.name}</option>)}
            </select>
            <input type="text" required minLength={5} value={zoneReason} onChange={(e) => setZoneReason(e.target.value)} placeholder="Reason for zone change request…" aria-label="Zone change reason" style={{ flex: 1, minWidth: 180 }} />
            <button type="submit" className="gd-secondary" disabled={mutation.isPending}>Request change</button>
          </div>
        </form>
      </Panel>
    </div>
  );
}

export function RiderSupportAndAccountPanels({
  data,
  activeDeliveriesCount,
}: {
  data: DashboardData;
  activeDeliveriesCount: number;
}) {
  const mutation = useDashboardMutation();
  const [category, setCategory] = useState("Technical");
  const [subject, setSubject] = useState("");
  const [desc, setDesc] = useState("");
  const [deactReason, setDeactReason] = useState("Taking a break");
  const [deactNote, setDeactNote] = useState("");

  const handleLogout = async () => {
    if (!window.confirm("Log out of this device?")) return;
    await signOut();
    window.location.href = "/login";
  };

  return (
    <div className="gd-bb-stack">
      <Panel title="Help & Support tickets">
        <form
          className="gd-bb-stack"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(
              {
                resource: "profile",
                action: "update",
                value: "rider_support_ticket",
                payload: { category, subject, description: desc },
              },
              { onSuccess: () => { setSubject(""); setDesc(""); } },
            );
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Support category">
              <option value="Technical">Technical</option>
              <option value="Account">Account</option>
              <option value="Delivery">Delivery</option>
              <option value="Payment">Payment</option>
            </select>
            <input type="text" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" aria-label="Ticket subject" style={{ flex: 1, minWidth: 160 }} />
          </div>
          <textarea required minLength={5} rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Describe your problem…" aria-label="Ticket description" />
          <div>
            <button type="submit" className="gd-primary" disabled={mutation.isPending}>Submit support ticket</button>
          </div>
        </form>
        <div className="gd-bb-meta-list" style={{ marginTop: 12 }}>
          {data.supportTickets.length ? (
            data.supportTickets.slice(0, 6).map((t) => (
              <div className="gd-bb-meta-row" key={t.id}>
                <span><strong>{t.subject}</strong> · <small>{t.id.slice(-6).toUpperCase()}</small></span>
                <strong>{t.status}</strong>
              </div>
            ))
          ) : (
            <Empty text="No submitted support tickets yet." />
          )}
        </div>
      </Panel>

      <Panel title="Legal & information">
        <div className="gd-bb-meta-list">
          <div className="gd-bb-meta-row"><span>Terms & Conditions</span><Link to="/terms">Open document</Link></div>
          <div className="gd-bb-meta-row"><span>Privacy & Location Tracking Policy</span><Link to="/privacy">Open document</Link></div>
          <div className="gd-bb-meta-row"><span>Delivery Partner Agreement</span><small>Platform-managed terms (demo)</small></div>
          <div className="gd-bb-meta-row"><span>App version</span><strong>Gebeta Delivery Demo v1.0</strong></div>
        </div>
      </Panel>

      <Panel title="Account management">
        <div className="gd-bb-stack">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <span style={{ fontSize: "0.86rem" }}>Sign out from this device and clear your local session.</span>
            <button type="button" className="gd-secondary" onClick={() => void handleLogout()}>
              <LogOut size={14} aria-hidden="true" /> Logout
            </button>
          </div>
          <hr style={{ border: 0, borderTop: "1px solid var(--gd-line)" }} />
          <form
            className="gd-bb-stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (activeDeliveriesCount > 0) {
                toast.error(`Resolve ${activeDeliveriesCount} active delivery(ies) before requesting deactivation.`);
                return;
              }
              mutation.mutate({
                resource: "profile",
                action: "update",
                value: "rider_deactivate_request",
                payload: { reason: deactReason, explanation: deactNote },
              });
            }}
          >
            <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <ShieldAlert size={15} aria-hidden="true" /> Request account deactivation
            </h3>
            {activeDeliveriesCount > 0 && (
              <p className="gd-bb-note">
                You currently have <strong>{activeDeliveriesCount}</strong> unresolved active delivery(ies). Finish or resolve them first before requesting deactivation.
              </p>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <select value={deactReason} onChange={(e) => setDeactReason(e.target.value)} aria-label="Deactivation reason">
                <option value="Taking a break">Taking a break</option>
                <option value="Vehicle unavailable">Vehicle unavailable</option>
                <option value="Switching job">Switching job</option>
                <option value="Other">Other</option>
              </select>
              <input type="text" value={deactNote} onChange={(e) => setDeactNote(e.target.value)} placeholder="Optional explanation" aria-label="Deactivation note" style={{ flex: 1, minWidth: 180 }} />
              <button type="submit" className="gd-secondary" disabled={activeDeliveriesCount > 0 || mutation.isPending}>
                Request deactivation
              </button>
            </div>
          </form>
        </div>
      </Panel>
    </div>
  );
}
