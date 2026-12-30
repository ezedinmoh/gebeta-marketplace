"use client";
import { useState, type FormEvent } from "react";
import type { DashboardData } from "@/services/dashboard/repository";
import { Panel, Badge, DemoBadge } from "./shared";
import { useDashboardMutation } from "./hooks";
import { LogoutButton } from "./shell";
import { roleLabels } from "@/services/dashboard/policy";
import { Link } from "@/lib/navigation";
export function SettingsPage({
  data,
  profile,
  section,
}: {
  data: DashboardData;
  profile: boolean;
  section?: string;
}) {
  const [name, setName] = useState(
    profile || !data.platformSettings ? data.account.name : data.platformSettings.name,
  );
  const [email, setEmail] = useState(data.platformSettings?.supportEmail ?? "");
  const [commission, setCommission] = useState(String(data.platformSettings?.commission ?? 10));
  const [zone, setZone] = useState("");
  const [fee, setFee] = useState("");
  const mutation = useDashboardMutation();
  function save(e: FormEvent) {
    e.preventDefault();
    mutation.mutate({
      resource: profile ? "profile" : "settings",
      action: "update",
      name,
      message: email,
      amount: Number(commission),
    });
  }
  return (
    <>
      <div className="gd-page-heading">
        <div>
          <h1>{profile ? "Your profile" : "Settings"}</h1>
          <p>Manage your workspace preferences</p>
        </div>
        <DemoBadge />
      </div>
      {profile && (
        <div className="gd-profile-card">
          <span className="gd-avatar">
            {data.account.name
              .split(" ")
              .map((s) => s[0])
              .slice(0, 2)
              .join("")}
          </span>
          <div>
            <strong>{data.account.name}</strong>
            <small>{roleLabels[data.role!]}</small>
          </div>
          <Badge status="active" />
        </div>
      )}
      <div className="gd-module-tabs">
        <Link to="/dashboard/settings" activeOptions={{ exact: true }}>General</Link>
        {data.role === "super_admin" && (
          <>
            <Link to="/dashboard/settings/zones">Zones & fees</Link>
            <Link to="/dashboard/settings/payment-accounts">Payment accounts</Link>
          </>
        )}
        {data.role === "seller" && <Link to="/dashboard/settings/business">Business settings</Link>}
      </div>
      <div className="gd-widget-grid">
        <Panel
          title={
            profile
              ? "Account details"
              : data.role === "super_admin"
                ? "Platform settings"
                : "Personal settings"
          }
        >
          <form className="gd-form" onSubmit={save}>
            <label>
              {profile || data.role !== "super_admin" ? "Display name" : "Platform name"}
              <input
                value={name}
                minLength={2}
                required
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {profile && (
              <>
                <label>
                  Email address
                  <input value={data.account.email} readOnly />
                </label>
                <label>
                  Phone number
                  <input value={data.account.phone} readOnly />
                </label>
              </>
            )}
            {!profile && data.role === "super_admin" && (
              <>
                <label>
                  Support email
                  <input
                    type="email"
                    value={email}
                    required
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label>
                  Commission (%)
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={commission}
                    required
                    onChange={(e) => setCommission(e.target.value)}
                  />
                </label>
              </>
            )}
            <button className="gd-primary" disabled={mutation.isPending}>
              Save settings
            </button>
          </form>
          {data.role === "delivery" && (
            <button
              className="gd-secondary gd-full"
              onClick={() =>
                mutation.mutate({ resource: "profile", action: "update", value: "online" })
              }
            >
              {data.riders[0]?.online ? "Go offline" : "Go online"}
            </button>
          )}
        </Panel>
        <Panel title="Workspace information">
          <p className="gd-muted">
            Your account role determines which modules and actions you can access.
          </p>
          <Badge status={roleLabels[data.role!]} />
          <div className="gd-info-note">
            This is a browser-only demo. Role checks protect application workflows, but are not
            production security. A shared backend is required before live operation.
          </div>
          <p className="gd-muted">No live payment or messaging provider is connected.</p>
          <Link className="gd-secondary gd-full" to="/">
            Open customer marketplace
          </Link>
        </Panel>
      </div>
      {!profile && data.role === "super_admin" && (section === "zones" || !section) && (
        <Panel title="Delivery zones & fees">
          <div className="gd-zones">
            {data.zones.map((z) => (
              <ZoneEditor key={z.id} zone={z} />
            ))}
          </div>
          <form
            className="gd-form gd-inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate({
                resource: "settings",
                action: "update",
                value: "zone",
                name: zone,
                amount: Number(fee),
              });
            }}
          >
            <label>
              New zone
              <input required value={zone} onChange={(e) => setZone(e.target.value)} />
            </label>
            <label>
              Fee (ETB)
              <input
                required
                type="number"
                min={0}
                max={500}
                value={fee}
                onChange={(e) => setFee(e.target.value)}
              />
            </label>
            <button className="gd-primary">Add zone</button>
          </form>
        </Panel>
      )}
      {section === "payment-accounts" && (
        <Panel title="Payment accounts">
          <p>CBE · Demo account</p>
          <p className="gd-muted">
            Account details are intentionally not presented as real payment credentials. Use the
            existing checkout providers when live accounts are supplied.
          </p>
        </Panel>
      )}
      {data.role === "seller" && !profile && (
        <Panel title="Business availability">
          {data.vendors.map((v) => (
            <div className="gd-record-row" key={v.id}>
              <strong>{v.name}</strong>
              <Badge status={v.isOpen ? "Open" : "Closed"} />
              <button
                className="gd-secondary"
                onClick={() =>
                  mutation.mutate({
                    resource: "businesses",
                    action: "update",
                    id: v.id,
                    value: "open",
                  })
                }
              >
                {v.isOpen ? "Close shop" : "Open shop"}
              </button>
            </div>
          ))}
        </Panel>
      )}
      {profile && <LogoutButton />}
    </>
  );
}
function ZoneEditor({ zone }: { zone: DashboardData["zones"][number] }) {
  const [fee, setFee] = useState(String(zone.fee));
  const mutation = useDashboardMutation();
  return (
    <form
      className="gd-zone-row"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate({
          resource: "settings",
          action: "update",
          id: zone.id,
          value: "zone",
          name: zone.name,
          amount: Number(fee),
        });
      }}
    >
      <strong>{zone.name}</strong>
      <label>
        Fee (ETB)
        <input
          type="number"
          min={0}
          max={500}
          value={fee}
          onChange={(e) => setFee(e.target.value)}
          aria-label={`${zone.name} fee`}
        />
      </label>
      <span>+{zone.minutes} min</span>
      <button className="gd-secondary">Save</button>
    </form>
  );
}
