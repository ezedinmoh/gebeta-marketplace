import { useState } from "react";
import {
  Activity,
  History,
  MapPin,
  Plug,
  RotateCcw,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import type { Zone } from "@/services/dashboard/types";
import { MAINTAINABLE_SERVICES, type ConfigHistoryRecord } from "@/services/dashboard/settings-rules";
import { useDashboardMutation } from "../hooks";
import { DataTable } from "./data-table";
import { dateLabel, type SuperAdminPageProps } from "./page-utils";
import { ConfirmDialog, InlineNotice, MetricCard, SectionPanel, Status } from "./ui";

export function SettingsZonesPanel({ data }: { data: SuperAdminPageProps["data"] }) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState("");
  const [fee, setFee] = useState(40);
  return (
    <div className="gd-sa-grid-2-wide">
      <SectionPanel
        title="Delivery zones & fees"
        description="Settings owns global zone definitions; Delivery owns operational dispatch and rider assignments."
      >
        <div className="gd-sa-zone-editor-list">
          {data.zones.map((z) => (
            <ZoneRow key={z.id} zone={z} />
          ))}
        </div>
      </SectionPanel>
      <SectionPanel title="Add delivery zone">
        <form
          className="gd-sa-form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate({ resource: "settings", action: "update", value: "zone", name, amount: fee });
            setName("");
          }}
        >
          <label>Zone name<input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Gerji" /></label>
          <label>Delivery fee (ETB)<input required type="number" min={0} max={500} value={fee} onChange={(e) => setFee(Number(e.target.value))} /></label>
          <button className="gd-primary" type="submit"><MapPin size={14} /> Add zone</button>
        </form>
      </SectionPanel>
    </div>
  );
}

function ZoneRow({ zone }: { zone: Zone }) {
  const mutation = useDashboardMutation();
  const [fee, setFee] = useState(zone.fee);
  return (
    <form
      className="gd-sa-zone-editor"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate({ resource: "settings", action: "update", id: zone.id, value: "zone", name: zone.name, amount: fee });
      }}
    >
      <div>
        <strong>{zone.name}</strong>
        <small>+{zone.minutes} min · {zone.active ? "Active" : "Paused"}</small>
      </div>
      <label>
        ETB
        <input aria-label={`${zone.name} fee`} type="number" min={0} max={500} value={fee} onChange={(e) => setFee(Number(e.target.value))} />
      </label>
      <div style={{ display: "flex", gap: 6 }}>
        <button className="gd-secondary" type="submit">Save</button>
        <button
          className="gd-secondary"
          type="button"
          onClick={() => mutation.mutate({ resource: "settings", action: "update", id: zone.id, value: "zone_toggle" })}
        >
          {zone.active ? "Pause" : "Enable"}
        </button>
      </div>
    </form>
  );
}

export function SettingsIntegrationsPanel({ data }: { data: SuperAdminPageProps["data"] }) {
  const mutation = useDashboardMutation();
  const integrations = data.superAdmin?.integrations ?? [];
  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info" title="Centralized provider registry · Zero secrets exposed">
        Manage Chapa, Cloudinary, Push, Email, and Maps integration cards centrally. No live API keys or credentials are stored or returned to the browser.
      </InlineNotice>
      <div className="gd-sa-integration-grid">
        {integrations.map((item) => (
          <article className="gd-sa-integration-card" key={item.id}>
            <div className="gd-sa-card-heading">
              <span className="gd-sa-category-icon"><Plug size={18} /></span>
              <Status value={item.status} />
            </div>
            <h3>{item.name}</h3>
            <p>{item.category} · {item.description}</p>
            <div className="gd-sa-card-actions">
              <button
                className="gd-secondary"
                onClick={() => mutation.mutate({ resource: "integrations", action: "update", id: item.id, value: "reset" })}
              >
                Reset
              </button>
              <button
                className="gd-primary"
                onClick={() => mutation.mutate({ resource: "integrations", action: "update", id: item.id })}
              >
                Configure (demo)
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function SettingsSystemPanel({ data }: { data: SuperAdminPageProps["data"] }) {
  const mutation = useDashboardMutation();
  const enabled = data.platformSettings?.maintenance ?? false;
  const [message, setMessage] = useState(
    data.platformSettings?.maintenanceMessage ?? "Gebeta is undergoing scheduled maintenance. Please check back shortly.",
  );
  const incidents = data.superAdmin?.incidents ?? [];
  const openIncidents = incidents.filter((i) => i.status !== "resolved").length;

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-4">
        <MetricCard label="Environment" value={0} format={() => "Demo / Local"} icon={ShieldCheck} tone="blue" detail="Browser storage adapter" />
        <MetricCard label="Active zones" value={data.zones.filter((z) => z.active).length} icon={MapPin} tone="green" detail={`${data.zones.length} configured`} />
        <MetricCard label="Open incidents" value={openIncidents} icon={Activity} tone={openIncidents ? "orange" : "green"} detail={`${incidents.length} demo record(s)`} />
        <MetricCard label="Config version" value={data.platformSettings?.configVersion ?? 1} format={(v) => `v${Math.round(v)}`} icon={History} tone="plum" detail="Audited history" />
      </div>

      <div className="gd-sa-grid-2">
        <SectionPanel title="Global maintenance mode" description="Toggle local maintenance banner without taking the site offline.">
          <div className="gd-sa-form-stack">
            <label>
              Maintenance announcement
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>
            <button
              className={enabled ? "gd-sa-danger" : "gd-primary"}
              onClick={() =>
                mutation.mutate({
                  resource: "settings",
                  action: "update",
                  value: "maintenance",
                  payload: { message, reason: "Updated via System & Maintenance" },
                })
              }
            >
              <Wrench size={14} /> {enabled ? "Disable maintenance mode (demo)" : "Enable maintenance mode (demo)"}
            </button>
          </div>
        </SectionPanel>

        <SectionPanel title="Individual service maintenance" description="Restrict specific services independently while keeping the rest of the platform available (admin access is never disabled).">
          <div className="gd-sa-attention">
            {MAINTAINABLE_SERVICES.map((svc) => {
              const restricted = data.platformSettings?.serviceMaintenance?.[svc.id] === true;
              return (
                <div className="gd-sa-attention-row" key={svc.id}>
                  <div style={{ flex: 1 }}>
                    <strong>{svc.label}</strong>
                    <small>{restricted ? "Under maintenance (demo)" : "Available (demo)"}</small>
                  </div>
                  <Status value={restricted ? "maintenance" : "active"} />
                  <button
                    className={restricted ? "gd-sa-danger" : "gd-secondary"}
                    onClick={() =>
                      mutation.mutate({
                        resource: "settings",
                        action: "update",
                        value: "service_maintenance",
                        payload: { serviceId: svc.id },
                      })
                    }
                  >
                    {restricted ? "Restore" : "Pause"}
                  </button>
                </div>
              );
            })}
          </div>
        </SectionPanel>

        <SectionPanel title="Demo backup & health signals" description="Illustrative status indicators — live backend monitoring deferred.">
          <div className="gd-sa-attention">
            {[
              ["Storage adapter", "Local browser storage · operational"],
              ["Payment provider (Chapa)", "Demo mode · not live connected"],
              ["Last config snapshot", `Version v${data.platformSettings?.configVersion ?? 1}`],
              ["Sample order volume", `${data.orders.length} records · ${formatPrice(data.orders.reduce((s, o) => s + o.subtotal, 0))}`],
            ].map(([label, detail]) => (
              <div className="gd-sa-attention-row" key={label}>
                <Activity size={15} />
                <div><strong>{label}</strong><small>{detail}</small></div>
                <Status value="Demo" />
              </div>
            ))}
          </div>
        </SectionPanel>
      </div>
    </div>
  );
}

export function SettingsHistoryPanel({ data }: { data: SuperAdminPageProps["data"] }) {
  const mutation = useDashboardMutation();
  const history = data.platformSettings?.configHistory ?? [];
  const [rollbackTarget, setRollbackTarget] = useState<ConfigHistoryRecord | null>(null);

  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info" title="Immutable configuration audit trail">
        Every change increments the configuration version. Rolling back creates a new version restoring the previous value — history is never erased.
      </InlineNotice>
      {history.length ? (
        <DataTable
          rows={history}
          viewKey="settings-history-v2"
          getId={(h) => h.id}
          columns={[
            { id: "ver", label: "Version", sortValue: (h) => h.version, render: (h) => <strong>v{h.version}</strong> },
            { id: "label", label: "Setting", sortValue: (h) => h.label, render: (h) => <><strong>{h.label}</strong><small>{h.key}</small></> },
            { id: "diff", label: "Change", render: (h) => `${String(h.previousValue)} → ${String(h.newValue)}` },
            { id: "actor", label: "Admin", sortValue: (h) => h.actor, render: (h) => h.actor },
            { id: "reason", label: "Reason", sortValue: (h) => h.reason, render: (h) => h.reason },
            { id: "when", label: "When", sortValue: (h) => h.timestamp, render: (h) => dateLabel(h.timestamp) },
            {
              id: "act",
              label: "Rollback",
              render: (h) => (
                <button className="gd-secondary" onClick={() => setRollbackTarget(h)}>
                  <RotateCcw size={13} /> Restore
                </button>
              ),
            },
          ]}
        />
      ) : (
        <SectionPanel title="No configuration changes recorded yet">
          <p className="gd-sa-kpi-note">Edit any setting across the 11 configuration tabs to generate a versioned audit record here.</p>
        </SectionPanel>
      )}
      {rollbackTarget && (
        <ConfirmDialog
          title={`Roll back ${rollbackTarget.label}?`}
          description={`Creates a new config version restoring "${String(rollbackTarget.previousValue)}" (from before v${rollbackTarget.version}). Historical orders and transactions are never modified.`}
          confirmLabel="Confirm rollback"
          onClose={() => setRollbackTarget(null)}
          onConfirm={() => {
            mutation.mutate({
              resource: "settings",
              action: "update",
              id: rollbackTarget.id,
              value: "config_rollback",
            });
            setRollbackTarget(null);
          }}
        />
      )}
    </div>
  );
}
