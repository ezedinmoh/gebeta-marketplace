"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import { History, Plus, Save, ShieldAlert, Trash2 } from "lucide-react";
import {
  getGlobalSettingValue,
  searchSettingsRegistry,
  SETTINGS_CATEGORIES,
  SETTINGS_REGISTRY,
  type SettingDefinition,
  type SettingsCategoryId,
  type SettingValue,
} from "@/services/dashboard/settings-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import type { SuperAdminPageProps } from "./page-utils";
import {
  SettingsHistoryPanel,
  SettingsIntegrationsPanel,
  SettingsSystemPanel,
  SettingsZonesPanel,
} from "./settings-sections";
import { InlineNotice, PageHeader, SectionPanel, Status } from "./ui";

function initialCategory(section?: string): SettingsCategoryId {
  if (section === "zones") return "delivery";
  if (section === "payment-accounts") return "finance";
  if (section === "business") return "marketplace";
  const match = SETTINGS_CATEGORIES.find((c) => c.id === section);
  return match ? match.id : "general";
}

export function SuperAdminSettingsPage({ data, section }: SuperAdminPageProps) {
  const mutation = useDashboardMutation();
  const [active, setActive] = useState<SettingsCategoryId>(() => initialCategory(section));
  const [query, setQuery] = useState("");
  const [showOverride, setShowOverride] = useState(false);
  const [ovrKey, setOvrKey] = useState("orders.minOrderValue");
  const [ovrScope, setOvrScope] = useState<"business" | "branch">("business");
  const [ovrTargetId, setOvrTargetId] = useState(data.vendors[0]?.id ?? "");
  const [ovrValue, setOvrValue] = useState("150");

  const configValues = data.platformSettings?.configValues;
  const overrides = data.platformSettings?.configOverrides ?? [];
  const version = data.platformSettings?.configVersion ?? 1;
  const overridableDefs = useMemo(() => SETTINGS_REGISTRY.filter((d) => d.overridable), []);

  const searchHits = useMemo(() => {
    if (!query.trim()) return [];
    return searchSettingsRegistry(query);
  }, [query]);

  const categoryDefs = useMemo(() => searchSettingsRegistry("", active), [active]);
  const activeMeta = SETTINGS_CATEGORIES.find((c) => c.id === active) ?? SETTINGS_CATEGORIES[0]!;

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        title="Platform Settings"
        description={`Centralized configuration registry · Environment: Demo/Local · Version v${version}`}
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input
              aria-label="Search settings"
              placeholder="Search setting name, key or category…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ minWidth: 230 }}
            />
            <button className="gd-secondary" onClick={() => setActive("history")}>
              <History size={14} /> History (v{version})
            </button>
          </div>
        }
      />

      <div className="gd-sa-tabs gd-sa-settings-tabs" role="tablist" aria-label="Platform settings sections">
        {SETTINGS_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            className={active === cat.id && !query.trim() ? "active" : ""}
            onClick={() => {
              setQuery("");
              setActive(cat.id);
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {query.trim() ? (
        <SectionPanel title={`Search results (${searchHits.length})`} description={`Matching "${query}" across the centralized configuration registry.`}>
          {searchHits.length ? (
            <div className="gd-sa-form-stack">
              {searchHits.map((def) => (
                <SettingRow
                  key={def.key}
                  def={def}
                  saved={getGlobalSettingValue(def.key, configValues)}
                  onSave={(val, reason) =>
                    mutation.mutate({
                      resource: "settings",
                      action: "update",
                      value: "config_save",
                      payload: { key: def.key, val, reason },
                    })
                  }
                />
              ))}
            </div>
          ) : (
            <p className="gd-sa-kpi-note">No settings match "{query}".</p>
          )}
        </SectionPanel>
      ) : (
        <div className="gd-sa-page-stack">
          {active === "delivery" && (
            <>
              <SettingsZonesPanel data={data} />
              <RegistryCategoryPanel
                title="Delivery operational rules"
                description={activeMeta.description}
                defs={categoryDefs}
                configValues={configValues}
                onSave={(key, val, reason) =>
                  mutation.mutate({ resource: "settings", action: "update", value: "config_save", payload: { key, val, reason } })
                }
              />
            </>
          )}

          {active === "integrations" && <SettingsIntegrationsPanel data={data} />}
          {active === "system" && <SettingsSystemPanel data={data} />}
          {active === "history" && <SettingsHistoryPanel data={data} />}

          {active !== "delivery" && active !== "integrations" && active !== "system" && active !== "history" && (
            <>
              {active === "finance" && (
                <InlineNotice tone="info" title="Boundary with Finance">
                  Manage payment transactions, commission rates, refunds, and payouts in{" "}
                  <Link to="/dashboard/finance">Finance</Link>. Settings controls platform-wide defaults only.
                </InlineNotice>
              )}
              <RegistryCategoryPanel
                title={activeMeta.label}
                description={activeMeta.description}
                defs={categoryDefs}
                configValues={configValues}
                onSave={(key, val, reason) =>
                  mutation.mutate({ resource: "settings", action: "update", value: "config_save", payload: { key, val, reason } })
                }
              />
              {active === "orders" && (
                <SectionPanel
                  title="Business & branch overrides"
                  description="Override precedence: branch > business > global default."
                  action={
                    <button className="gd-primary" onClick={() => setShowOverride(true)}>
                      <Plus size={14} /> Add override
                    </button>
                  }
                >
                  {overrides.length ? (
                    <div className="gd-sa-attention">
                      {overrides.map((ovr) => (
                        <div className="gd-sa-attention-row" key={ovr.id}>
                          <div style={{ flex: 1 }}>
                            <strong>{ovr.key} · {ovr.targetLabel}</strong>
                            <small>{ovr.scope} override · value: {String(ovr.value)} · by {ovr.updatedBy}</small>
                          </div>
                          <Status value={ovr.scope} />
                          <button
                            className="gd-secondary"
                            aria-label={`Remove override ${ovr.key}`}
                            onClick={() => mutation.mutate({ resource: "settings", action: "update", id: ovr.id, value: "config_override_remove" })}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="gd-sa-kpi-note">No scoped overrides configured yet. All businesses inherit global defaults.</p>
                  )}
                </SectionPanel>
              )}
            </>
          )}
        </div>
      )}

      {showOverride && (
        <ModalDialog
          title="Add business or branch override"
          description="Only settings designated as overridable can accept scoped values."
          onClose={() => setShowOverride(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowOverride(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  const vendor = data.vendors.find((v) => v.id === ovrTargetId);
                  mutation.mutate({
                    resource: "settings",
                    action: "update",
                    value: "config_override_save",
                    payload: {
                      key: ovrKey,
                      scope: ovrScope,
                      targetId: ovrTargetId,
                      targetLabel: vendor?.name ?? ovrTargetId,
                      val: ovrValue,
                    },
                  });
                  setShowOverride(false);
                }}
              >
                Save override
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Setting
              <select value={ovrKey} onChange={(e) => setOvrKey(e.target.value)}>
                {overridableDefs.map((d) => <option key={d.key} value={d.key}>{d.label} ({d.key})</option>)}
              </select>
            </label>
            <div className="gd-sa-form-grid">
              <label>Scope
                <select value={ovrScope} onChange={(e) => setOvrScope(e.target.value === "branch" ? "branch" : "business")}>
                  <option value="business">Business</option>
                  <option value="branch">Branch</option>
                </select>
              </label>
              <label>Target business
                <select value={ovrTargetId} onChange={(e) => setOvrTargetId(e.target.value)}>
                  {data.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </label>
            </div>
            <label>Override value<input value={ovrValue} onChange={(e) => setOvrValue(e.target.value)} /></label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}

function RegistryCategoryPanel({
  title,
  description,
  defs,
  configValues,
  onSave,
}: {
  title: string;
  description: string;
  defs: SettingDefinition[];
  configValues?: Record<string, SettingValue> | undefined;
  onSave: (key: string, val: SettingValue, reason: string) => void;
}) {
  return (
    <SectionPanel title={title} description={description}>
      <div className="gd-sa-form-stack">
        {defs.map((def) => (
          <SettingRow
            key={def.key}
            def={def}
            saved={getGlobalSettingValue(def.key, configValues)}
            onSave={(val, reason) => onSave(def.key, val, reason)}
          />
        ))}
      </div>
    </SectionPanel>
  );
}

function SettingRow({
  def,
  saved,
  onSave,
}: {
  def: SettingDefinition;
  saved: SettingValue;
  onSave: (val: SettingValue, reason: string) => void;
}) {
  const [draft, setDraft] = useState<SettingValue>(saved);
  const [reason, setReason] = useState("");
  const dirty = draft !== saved;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(200px, 1.3fr) minmax(180px, 1fr) auto",
        gap: 12,
        alignItems: "center",
        padding: "10px 12px",
        border: "1px solid var(--gd-line)",
        borderRadius: 12,
        background: "var(--gd-card)",
      }}
    >
      <div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <strong>{def.label}</strong>
          {def.critical && <span title="Critical setting"><ShieldAlert size={13} /></span>}
          {def.overridable && <Status value="overridable" />}
        </div>
        <small style={{ display: "block" }}>{def.description}</small>
        <small style={{ opacity: 0.7 }}>{def.key}{def.unit ? ` · ${def.unit}` : ""}</small>
      </div>

      <div>
        {def.dataType === "boolean" && (
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={Boolean(draft)} onChange={(e) => setDraft(e.target.checked)} />
            <span>{draft ? "Enabled" : "Disabled"}</span>
          </label>
        )}
        {def.dataType === "number" && (
          <input
            aria-label={def.label}
            type="number"
            min={def.min}
            max={def.max}
            value={Number(draft)}
            onChange={(e) => setDraft(Number(e.target.value))}
          />
        )}
        {def.dataType === "string" && (
          <input aria-label={def.label} value={String(draft)} onChange={(e) => setDraft(e.target.value)} />
        )}
        {def.dataType === "select" && (
          <select aria-label={def.label} value={String(draft)} onChange={(e) => setDraft(e.target.value)}>
            {(def.options ?? []).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        )}
        {dirty && (
          <input
            style={{ marginTop: 6 }}
            placeholder="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </div>

      <button
        className={dirty ? "gd-primary" : "gd-secondary"}
        disabled={!dirty}
        onClick={() => {
          onSave(draft, reason || "Updated via Platform Settings");
          setReason("");
        }}
      >
        <Save size={13} /> Save
      </button>
    </div>
  );
}
