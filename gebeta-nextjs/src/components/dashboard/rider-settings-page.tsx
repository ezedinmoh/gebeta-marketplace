"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { DashboardData } from "@/services/dashboard/repository";
import { getRiderAccountStatus } from "@/services/dashboard/rider-rules";
import { RiderSupportAndAccountPanels, RiderVehicleAndZonesPanels } from "./rider-settings-panels";
import { useDashboardMutation } from "./hooks";
import { DemoBadge, Empty, Panel } from "./shared";

type SettingsTab =
  | "profile"
  | "security"
  | "vehicles"
  | "notifications"
  | "privacy"
  | "preferences"
  | "support";

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: "profile", label: "Personal Profile" },
  { id: "security", label: "Security" },
  { id: "vehicles", label: "Vehicles & Zones" },
  { id: "notifications", label: "Notifications" },
  { id: "privacy", label: "Location & Privacy" },
  { id: "preferences", label: "App Preferences" },
  { id: "support", label: "Support, Legal & Account" },
];

export function RiderSettingsPage({ data }: { data: DashboardData }) {
  const mutation = useDashboardMutation();
  const rider = data.riders.find((r) => r.accountId === data.account.id) ?? data.riders[0];
  const [tab, setTab] = useState<SettingsTab>("profile");
  const [name, setName] = useState(rider?.name ?? data.account.name);
  const [email, setEmail] = useState(rider?.email ?? data.account.email);
  const [phone, setPhone] = useState(rider?.phone ?? data.account.phone);
  const [address, setAddress] = useState(rider?.address ?? "");
  const [emergencyContact, setEmergencyContact] = useState(rider?.emergencyContact ?? "");

  // Security UI state (local demo validation)
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);

  // Notification & app prefs state
  const [notifAssign, setNotifAssign] = useState(true);
  const [notifReminder, setNotifReminder] = useState(true);
  const [notifCustomer, setNotifCustomer] = useState(true);
  const [notifBusiness, setNotifBusiness] = useState(true);
  const [notifUpdates, setNotifUpdates] = useState(true);
  const [notifAnnounce, setNotifAnnounce] = useState(true);
  const [notifSound, setNotifSound] = useState(true);
  const [notifVibrate, setNotifVibrate] = useState(true);
  const [language, setLanguage] = useState<"English" | "Amharic">("English");
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system");
  const [distanceUnit, setDistanceUnit] = useState<"km" | "mi">("km");

  if (!rider) {
    return (
      <Panel title="Settings & Profile">
        <Empty text="No rider profile is linked to this account yet." />
      </Panel>
    );
  }

  const accStatus = getRiderAccountStatus(rider);
  const activeDeliveriesCount = data.orders.filter((o) =>
    ["accepted", "ready", "picked_up"].includes(o.status),
  ).length;
  const riderCode = `GB-R-${rider.id.replace(/[^a-zA-Z0-9]/g, "").slice(-5).toUpperCase()}`;

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!curPw) {
      toast.error("Enter your current password.");
      return;
    }
    if (newPw.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPw !== confirmPw) {
      toast.error("New passwords do not match.");
      return;
    }
    setCurPw("");
    setNewPw("");
    setConfirmPw("");
    toast.success("Password policy validated (live password rotation requires backend auth).");
  };

  return (
    <div className="gd-bb-stack">
      <header className="gd-bb-header">
        <div>
          <span className="gd-eyebrow">DELIVERY PARTNER · {riderCode}</span>
          <h1>{rider.name}</h1>
          <p>
            <ShieldCheck size={13} style={{ display: "inline", verticalAlign: "-2px" }} aria-hidden="true" />{" "}
            {rider.verificationStatus ?? (rider.active ? "approved" : "pending")} · Status:{" "}
            <strong>{accStatus}</strong> · Phone: <strong>{rider.phone}</strong>
          </p>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <button type="button" className="gd-secondary" onClick={() => setTab("profile")}>
            Edit Profile
          </button>
        </div>
      </header>

      {accStatus === "suspended" && (
        <div role="alert" style={{ padding: 12, borderRadius: 10, border: "1px solid #dc2626", background: "#fef2f2", fontSize: "0.86rem" }}>
          <strong>Account suspended by Gebeta Admin.</strong> You cannot receive new assignments or remove this suspension yourself. Use Support to submit an appeal.
        </div>
      )}

      <div className="gd-bb-tabs" role="tablist" aria-label="Rider settings sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <Panel title="Personal profile management">
          <form
            className="gd-bb-stack"
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate({
                resource: "profile",
                action: "update",
                value: "rider_profile_save",
                payload: { name, email, phone, address, emergencyContact },
              });
            }}
          >
            <div className="gd-bb-grid-2">
              <label>Full name<input type="text" required value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              <label>Phone number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
              <label>Residential address<input type="text" value={address} onChange={(e) => setAddress(e.target.value)} /></label>
              <label>Emergency contact<input type="text" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} /></label>
            </div>
            <p className="gd-bb-note">
              Updating display details does not change your Gebeta identity verification. Phone/email OTP verification and Cloudinary profile photo uploads require live backend integration.
            </p>
            <div>
              <button type="submit" className="gd-primary" disabled={mutation.isPending}>
                Save profile
              </button>
            </div>
          </form>
        </Panel>
      )}

      {tab === "security" && (
        <div className="gd-bb-stack">
          <Panel title="Change password">
            <form className="gd-bb-stack" onSubmit={handlePasswordSubmit}>
              <div className="gd-bb-grid-2">
                <label>Current password<input type={showPw ? "text" : "password"} value={curPw} onChange={(e) => setCurPw(e.target.value)} /></label>
                <label>New password (min 8 chars)<input type={showPw ? "text" : "password"} value={newPw} onChange={(e) => setNewPw(e.target.value)} /></label>
                <label>Confirm new password<input type={showPw ? "text" : "password"} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} /></label>
              </div>
              <div className="gd-bb-card-actions">
                <button type="button" className="gd-secondary" onClick={() => setShowPw((v) => !v)}>
                  {showPw ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />} {showPw ? "Hide" : "Show"}
                </button>
                <button type="submit" className="gd-primary">Update password</button>
              </div>
            </form>
          </Panel>
          <Panel title="Two-factor authentication & login activity">
            <div className="gd-bb-meta-list">
              <label className="gd-bb-meta-row">
                <span>OTP-based Two-Factor Authentication (preview)</span>
                <input type="checkbox" checked={twoFactor} onChange={(e) => setTwoFactor(e.target.checked)} />
              </label>
              <div className="gd-bb-meta-row"><span>Current device session</span><strong>Active (local demo)</strong></div>
              {(rider.history ?? []).slice(0, 4).map((h) => (
                <div className="gd-bb-meta-row" key={h.id}>
                  <span>{h.action}</span>
                  <small>{new Date(h.timestamp).toLocaleDateString("en", { month: "short", day: "numeric" })}</small>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === "vehicles" && <RiderVehicleAndZonesPanels rider={rider} data={data} />}

      {tab === "notifications" && (
        <Panel title="Notification settings">
          <div className="gd-bb-meta-list">
            <label className="gd-bb-meta-row"><span>New delivery assignments</span><input type="checkbox" checked={notifAssign} onChange={(e) => setNotifAssign(e.target.checked)} /></label>
            <label className="gd-bb-meta-row"><span>Assignment reminders</span><input type="checkbox" checked={notifReminder} onChange={(e) => setNotifReminder(e.target.checked)} /></label>
            <label className="gd-bb-meta-row"><span>Customer messages</span><input type="checkbox" checked={notifCustomer} onChange={(e) => setNotifCustomer(e.target.checked)} /></label>
            <label className="gd-bb-meta-row"><span>Business messages</span><input type="checkbox" checked={notifBusiness} onChange={(e) => setNotifBusiness(e.target.checked)} /></label>
            <label className="gd-bb-meta-row"><span>Delivery updates</span><input type="checkbox" checked={notifUpdates} onChange={(e) => setNotifUpdates(e.target.checked)} /></label>
            <label className="gd-bb-meta-row"><span>Gebeta announcements</span><input type="checkbox" checked={notifAnnounce} onChange={(e) => setNotifAnnounce(e.target.checked)} /></label>
            <label className="gd-bb-meta-row"><span>Sound & Vibration</span><span><input type="checkbox" checked={notifSound} onChange={(e) => setNotifSound(e.target.checked)} aria-label="Sound" /> Sound · <input type="checkbox" checked={notifVibrate} onChange={(e) => setNotifVibrate(e.target.checked)} aria-label="Vibration" /> Vibrate</span></label>
            <div className="gd-bb-meta-row"><span>Account security alerts</span><strong>Always enabled</strong></div>
            <div className="gd-bb-meta-row"><span>Critical operational alerts</span><strong>Always enabled</strong></div>
          </div>
        </Panel>
      )}

      {tab === "privacy" && (
        <Panel title="Location & Privacy">
          <div className="gd-bb-meta-list">
            <div className="gd-bb-meta-row"><span>When is location shared?</span><strong>Only while GPS is ON with active delivery</strong></div>
            <div className="gd-bb-meta-row"><span>Who can see your location?</span><strong>Only customers of your active assigned orders</strong></div>
            <div className="gd-bb-meta-row"><span>When does sharing stop?</span><strong>Immediately on completion, closure, or GPS OFF</strong></div>
            <div className="gd-bb-meta-row"><span>Manage live GPS toggle</span><Link to="/dashboard/deliveries">Open My Deliveries</Link></div>
            <div className="gd-bb-meta-row"><span>Privacy policy</span><Link to="/privacy">Read Privacy Policy</Link></div>
          </div>
          <p className="gd-bb-note" style={{ marginTop: 10 }}>
            Pausing GPS sharing in My Deliveries pauses customer-facing live tracking without cancelling your active deliveries. No conflicting toggle is duplicated here.
          </p>
        </Panel>
      )}

      {tab === "preferences" && (
        <Panel title="Language & app preferences">
          <div className="gd-bb-grid-2">
            <label>
              Language
              <select value={language} onChange={(e) => setLanguage(e.target.value === "Amharic" ? "Amharic" : "English")}>
                <option value="English">English</option>
                <option value="Amharic">Amharic (አማርኛ)</option>
              </select>
            </label>
            <label>
              Theme
              <select value={theme} onChange={(e) => setTheme(e.target.value === "light" ? "light" : e.target.value === "dark" ? "dark" : "system")}>
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label>
              Distance unit
              <select value={distanceUnit} onChange={(e) => setDistanceUnit(e.target.value === "mi" ? "mi" : "km")}>
                <option value="km">Kilometers (km)</option>
                <option value="mi">Miles (mi)</option>
              </select>
            </label>
          </div>
          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className="gd-primary"
              disabled={mutation.isPending}
              onClick={() =>
                mutation.mutate({
                  resource: "profile",
                  action: "update",
                  value: "rider_prefs_save",
                  payload: { language, theme, distanceUnit },
                })
              }
            >
              Save preferences
            </button>
          </div>
        </Panel>
      )}

      {tab === "support" && (
        <RiderSupportAndAccountPanels data={data} activeDeliveriesCount={activeDeliveriesCount} />
      )}
    </div>
  );
}
