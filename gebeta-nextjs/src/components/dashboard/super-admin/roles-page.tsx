import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Copy,
  Download,
  History,
  KeyRound,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import type { AccessScopeType, CustomRole } from "@/services/dashboard/types";
import { isInternalTeamAccount } from "@/services/dashboard/team-rules";
import {
  ALL_PERMISSIONS,
  canDeleteCustomRole,
  computePermissionUsage,
  computeRbacOverview,
  getEffectiveAssignments,
  getEffectiveRoles,
  PERMISSION_MODULES,
} from "@/services/dashboard/rbac-rules";
import { toast } from "sonner";
import { csvCell } from "./hooks";
import { useDashboardMutation } from "../hooks";
import { ModalDialog, StepProgress } from "./controls";
import { DataTable } from "./data-table";
import { DetailList, dateLabel, type SuperAdminPageProps } from "./page-utils";
import { RolesAccessMatrixTab, RolesAssignmentsTab } from "./roles-matrix-tab";
import { DetailDrawer, InlineNotice, MetricCard, PageHeader, SectionPanel, Status } from "./ui";

type RbacTab = "overview" | "roles" | "permissions" | "matrix" | "assignments" | "history";

export function SuperAdminRolesPage({ data }: SuperAdminPageProps) {
  const mutation = useDashboardMutation();
  const [tab, setTab] = useState<RbacTab>("overview");
  const [selectedRole, setSelectedRole] = useState<CustomRole | null>(null);
  const [permQuery, setPermQuery] = useState("");
  const [auditQuery, setAuditQuery] = useState("");
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);

  // Create role wizard state
  const [rName, setRName] = useState("");
  const [rDesc, setRDesc] = useState("");
  const [rScope, setRScope] = useState<AccessScopeType>("department");
  const [rPerms, setRPerms] = useState<string[]>(["overview.view", "orders.view"]);

  const members = useMemo(() => data.accounts.filter(isInternalTeamAccount), [data.accounts]);
  const roles = useMemo(() => getEffectiveRoles(data.superAdmin?.customRoles), [data.superAdmin?.customRoles]);
  const assignments = useMemo(() => getEffectiveAssignments(members, data.superAdmin?.roleAssignments), [members, data.superAdmin?.roleAssignments]);
  const auditLogs = data.superAdmin?.accessAuditLogs ?? [];
  const version = data.superAdmin?.rbacVersion ?? 1;
  const overview = useMemo(() => computeRbacOverview(members, roles, assignments, auditLogs), [members, roles, assignments, auditLogs]);
  const permUsage = useMemo(() => computePermissionUsage(roles, assignments), [roles, assignments]);
  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter((h) => `${h.action} ${h.targetLabel} ${h.actor} ${h.before} ${h.after}`.toLowerCase().includes(q));
  }, [auditLogs, auditQuery]);

  function exportAuditCsv() {
    const header = ["Version", "Event", "Target", "Before", "After", "Actor", "Reason", "Timestamp"];
    const body = filteredAudit.map((h) => [`v${h.version}`, h.action, h.targetLabel, h.before, h.after, h.actor, h.reason, h.timestamp]);
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-access-history.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredAudit.length} access event(s) (demo CSV)`);
  }

  function toggleWizardPerm(key: string) {
    setRPerms((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        title="Roles & Permissions"
        description={`Centralized RBAC · Version v${version} · Protected system roles, union policy, immutable audit history.`}
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="gd-secondary" onClick={() => setTab("history")}><History size={14} /> History (v{version})</button>
            <button className="gd-primary" onClick={() => { setWizardStep(0); setRName(""); setRDesc(""); setRPerms(["overview.view"]); setShowWizard(true); }}>
              <Plus size={14} /> Create role
            </button>
          </div>
        }
      />

      <div className="gd-sa-tabs" role="tablist" aria-label="RBAC sections">
        {([
          ["overview", "Overview"],
          ["roles", `All Roles (${roles.length})`],
          ["permissions", `Permissions (${ALL_PERMISSIONS.length})`],
          ["matrix", "Access Matrix"],
          ["assignments", `Role Assignments (${members.length})`],
          ["history", `Access History (${auditLogs.length})`],
        ] as const).map(([id, label]) => (
          <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="gd-sa-page-stack">
          <div className="gd-sa-grid-4">
            <MetricCard label="Total roles" value={overview.kpis.totalRoles} icon={KeyRound} tone="plum" detail={`${overview.kpis.systemRoles} system · ${overview.kpis.customRoles} custom`} />
            <MetricCard label="Registered permissions" value={overview.kpis.totalPermissions} icon={ShieldCheck} tone="blue" detail={`${PERMISSION_MODULES.length} module groups`} />
            <MetricCard label="Active team members" value={overview.kpis.activeMembers} icon={Users} tone="green" detail={`${overview.kpis.unassignedCount} unassigned`} />
            <MetricCard label="High-privilege / Changes" value={overview.kpis.highPrivilegeCount} icon={ShieldAlert} tone="orange" detail={`${overview.kpis.recentChanges} audit event(s)`} />
          </div>

          <div className="gd-sa-grid-2">
            <SectionPanel title="Security warnings">
              <div className="gd-sa-attention">
                {overview.warnings.length ? overview.warnings.map((w) => (
                  <div className="gd-sa-attention-row" key={w.id}>
                    <AlertTriangle size={16} />
                    <div style={{ flex: 1 }}><strong>{w.title}</strong><small>{w.detail}</small></div>
                    <Status value={w.severity} />
                  </div>
                )) : <p className="gd-sa-kpi-note">No RBAC warnings detected.</p>}
              </div>
            </SectionPanel>
            <SectionPanel title="Role distribution">
              <div className="gd-sa-attention">
                {overview.roleDistribution.slice(0, 8).map((item) => (
                  <div className="gd-sa-attention-row" key={item.id}>
                    <div style={{ flex: 1 }}><strong>{item.name}</strong><small>{item.permCount} permissions</small></div>
                    <strong>{item.count} member(s)</strong>
                  </div>
                ))}
              </div>
            </SectionPanel>
          </div>
        </div>
      )}

      {tab === "roles" && (
        <DataTable
          rows={roles}
          viewKey="rbac-roles-v2"
          getId={(r) => r.id}
          onRowClick={setSelectedRole}
          columns={[
            { id: "name", label: "Role", sortValue: (r) => r.name, render: (r) => <><strong>{r.name}</strong><small>{r.description}</small></> },
            { id: "type", label: "Type", sortValue: (r) => r.roleType ?? "custom", render: (r) => <Status value={r.protected ? "protected" : r.roleType ?? "custom"} /> },
            { id: "perms", label: "Permissions", sortValue: (r) => r.permissionKeys?.length ?? 0, render: (r) => r.permissionKeys?.length ?? 0 },
            { id: "members", label: "Members", sortValue: (r) => assignments.filter((a) => a.roleId === r.id).length, render: (r) => assignments.filter((a) => a.roleId === r.id).length },
            { id: "scope", label: "Scope", sortValue: (r) => r.accessScope ?? "global", render: (r) => r.accessScope ?? "global" },
            { id: "status", label: "Status", sortValue: (r) => (r.active === false ? "inactive" : "active"), render: (r) => <Status value={r.active === false ? "inactive" : "active"} /> },
          ]}
        />
      )}

      {tab === "permissions" && (
        <SectionPanel
          title="Granular permission catalog"
          description={`${permUsage.filter((p) => p.unused).length} unused permission(s) · Explicit module-level capabilities (never mere menu visibility).`}
          action={<input aria-label="Search permission catalog" placeholder="Search permission key or name…" value={permQuery} onChange={(e) => setPermQuery(e.target.value)} />}
        >
          <DataTable
            rows={permUsage.filter((p) => !permQuery.trim() || `${p.key} ${p.label} ${p.moduleLabel}`.toLowerCase().includes(permQuery.trim().toLowerCase()))}
            viewKey="rbac-perm-catalog-v2"
            getId={(p) => p.key}
            columns={[
              { id: "key", label: "Permission Key", sortValue: (p) => p.key, render: (p) => <><strong>{p.key}</strong><small>{p.label}{p.sensitive ? " · Sensitive" : ""}</small></> },
              { id: "mod", label: "Module", sortValue: (p) => p.moduleLabel, render: (p) => p.moduleLabel },
              { id: "roles", label: "Roles using", sortValue: (p) => p.roleCount, render: (p) => p.roleCount ? `${p.roleCount} (${p.roleNames.slice(0, 2).join(", ")})` : "Unused" },
              { id: "members", label: "Members", sortValue: (p) => p.memberCount, render: (p) => p.memberCount },
              { id: "status", label: "State", sortValue: (p) => (p.unused ? "unused" : p.sensitive ? "sensitive" : "active"), render: (p) => <Status value={p.unused ? "unused" : p.sensitive ? "sensitive" : "active"} /> },
            ]}
          />
        </SectionPanel>
      )}

      {tab === "matrix" && <RolesAccessMatrixTab roles={roles} />}
      {tab === "assignments" && <RolesAssignmentsTab members={members} roles={roles} assignments={assignments} />}

      {tab === "history" && (
        <SectionPanel
          title="Immutable Access History"
          description="Append-only before/after audit log for role, permission, scope, and assignment events."
          action={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input aria-label="Search access history" placeholder="Search event, role, actor…" value={auditQuery} onChange={(e) => setAuditQuery(e.target.value)} />
              <button className="gd-secondary" onClick={exportAuditCsv}><Download size={14} /> Export CSV</button>
            </div>
          }
        >
          {filteredAudit.length ? (
            <DataTable
              rows={filteredAudit}
              viewKey="rbac-history-v2"
              getId={(h) => h.id}
              columns={[
                { id: "ver", label: "Ver", sortValue: (h) => h.version, render: (h) => <strong>v{h.version}</strong> },
                { id: "action", label: "Event", sortValue: (h) => h.action, render: (h) => <><strong>{h.action}</strong><small>{h.targetLabel}</small></> },
                { id: "diff", label: "Before → After", render: (h) => `${h.before} → ${h.after}` },
                { id: "actor", label: "Admin", sortValue: (h) => h.actor, render: (h) => h.actor },
                { id: "when", label: "When", sortValue: (h) => h.timestamp, render: (h) => dateLabel(h.timestamp) },
              ]}
            />
          ) : (
            <p className="gd-sa-kpi-note">No access events match the current filter.</p>
          )}
        </SectionPanel>
      )}

      {selectedRole && (
        <DetailDrawer
          title={selectedRole.name}
          eyebrow={selectedRole.roleType === "system" ? "SYSTEM ROLE" : "CUSTOM ROLE"}
          onClose={() => setSelectedRole(null)}
          footer={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "roles", action: "update", id: selectedRole.id, value: "duplicate" }); setSelectedRole(null); }}>
                <Copy size={13} /> Duplicate
              </button>
              {!selectedRole.protected && (
                <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "roles", action: "update", id: selectedRole.id, value: selectedRole.active === false ? "reactivate" : "deactivate" }); setSelectedRole(null); }}>
                  {selectedRole.active === false ? <Play size={13} /> : <Pause size={13} />}
                  {selectedRole.active === false ? "Reactivate" : "Deactivate"}
                </button>
              )}
              {canDeleteCustomRole(selectedRole, assignments).allowed && (
                <button className="gd-sa-danger" onClick={() => { mutation.mutate({ resource: "roles", action: "update", id: selectedRole.id, value: "delete" }); setSelectedRole(null); }}>
                  <Trash2 size={13} /> Delete
                </button>
              )}
            </div>
          }
        >
          <div className="gd-sa-page-stack">
            <Status value={selectedRole.protected ? "protected" : selectedRole.active === false ? "inactive" : "active"} />
            <DetailList items={[
              ["Role ID", selectedRole.id],
              ["Type", selectedRole.roleType ?? "custom"],
              ["Access scope", selectedRole.accessScope ?? "global"],
              ["Permissions", selectedRole.permissionKeys?.length ?? 0],
              ["Members", assignments.filter((a) => a.roleId === selectedRole.id).length],
            ]} />
            {!canDeleteCustomRole(selectedRole, assignments).allowed && (
              <InlineNotice tone="info" title="Deletion protection">
                {canDeleteCustomRole(selectedRole, assignments).reason}
              </InlineNotice>
            )}
          </div>
        </DetailDrawer>
      )}

      {showWizard && (
        <ModalDialog
          title="Create custom role"
          description="4-step least-privilege role wizard."
          onClose={() => setShowWizard(false)}
          footer={
            <div style={{ display: "flex", justifyContent: "space-between", width: "100%" }}>
              <button className="gd-secondary" disabled={wizardStep === 0} onClick={() => setWizardStep((s) => Math.max(0, s - 1))}>Back</button>
              {wizardStep < 3 ? (
                <button className="gd-primary" onClick={() => setWizardStep((s) => Math.min(3, s + 1))}>Next</button>
              ) : (
                <button
                  className="gd-primary"
                  onClick={() => {
                    mutation.mutate({
                      resource: "roles",
                      action: "create",
                      name: rName,
                      message: rDesc,
                      payload: { accessScope: rScope, permissionKeys: rPerms.join(",") },
                    });
                    setShowWizard(false);
                  }}
                >
                  Save role
                </button>
              )}
            </div>
          }
        >
          <div className="gd-sa-form-stack">
            <StepProgress currentStep={wizardStep} steps={["Basic", "Permissions", "Scope", "Review"]} />
            {wizardStep === 0 && (
              <>
                <label>Role name<input value={rName} onChange={(e) => setRName(e.target.value)} placeholder="e.g. Regional Ops Lead" /></label>
                <label>Description<textarea value={rDesc} onChange={(e) => setRDesc(e.target.value)} placeholder="Responsibilities for this role…" /></label>
              </>
            )}
            {wizardStep === 1 && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", maxHeight: 260, overflowY: "auto" }}>
                {ALL_PERMISSIONS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className={rPerms.includes(p.key) ? "gd-primary" : "gd-secondary"}
                    onClick={() => toggleWizardPerm(p.key)}
                  >
                    {p.moduleLabel}: {p.label}
                  </button>
                ))}
              </div>
            )}
            {wizardStep === 2 && (
              <label>Access scope
                <select value={rScope} onChange={(e) => {
                  const v = e.target.value;
                  if (v === "global" || v === "department" || v === "assigned" || v === "zone") setRScope(v);
                }}>
                  <option value="global">Global</option>
                  <option value="department">Department</option>
                  <option value="assigned">Assigned records</option>
                  <option value="zone">Location / Zone</option>
                </select>
              </label>
            )}
            {wizardStep === 3 && (
              <DetailList items={[
                ["Name", rName || "(missing)"],
                ["Scope", rScope],
                ["Permissions selected", rPerms.length],
              ]} />
            )}
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
