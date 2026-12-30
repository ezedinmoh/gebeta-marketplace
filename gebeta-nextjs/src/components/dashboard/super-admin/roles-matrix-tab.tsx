import { useMemo, useState } from "react";
import { Check, GitCompare, Plus, ShieldAlert, Trash2, Users } from "lucide-react";
import type { CustomRole, RoleAssignmentRecord } from "@/services/dashboard/types";
import type { TeamMemberRef } from "@/services/dashboard/team-rules";
import {
  ALL_PERMISSIONS,
  compareRoles,
  computeEffectivePermissions,
  PERMISSION_MODULES,
} from "@/services/dashboard/rbac-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { DetailList } from "./page-utils";
import { DetailDrawer, InlineNotice, SectionPanel, Status } from "./ui";

export function RolesAccessMatrixTab({ roles }: { roles: CustomRole[] }) {
  const mutation = useDashboardMutation();
  const [selectedId, setSelectedId] = useState(roles.find((r) => !r.protected)?.id ?? roles[0]?.id ?? "");
  const [compareId, setCompareId] = useState("");
  const [q, setQ] = useState("");

  const role = roles.find((r) => r.id === selectedId) ?? roles[0];
  const compareRole = compareId ? roles.find((r) => r.id === compareId) : undefined;
  const diff = useMemo(
    () => (role && compareRole ? compareRoles(role, compareRole) : null),
    [role, compareRole],
  );
  const roleKeys = new Set(role?.permissionKeys ?? []);
  const filteredModules = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return PERMISSION_MODULES;
    return PERMISSION_MODULES.map((mod) => ({
      ...mod,
      actions: mod.actions.filter(
        (a) =>
          mod.label.toLowerCase().includes(query) ||
          a.label.toLowerCase().includes(query) ||
          `${mod.id}.${a.action}`.includes(query),
      ),
    })).filter((mod) => mod.actions.length > 0);
  }, [q]);

  if (!role) return null;

  return (
    <div className="gd-sa-page-stack">
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <select aria-label="Select role" value={role.id} onChange={(e) => setSelectedId(e.target.value)}>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.roleType ?? "custom"})</option>)}
        </select>
        <select aria-label="Compare with role" value={compareId} onChange={(e) => setCompareId(e.target.value)}>
          <option value="">Compare with…</option>
          {roles.filter((r) => r.id !== role.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search permissions…" style={{ flex: "1 1 200px" }} />
        <Status value={role.protected ? "protected" : role.active === false ? "inactive" : "editable"} />
      </div>

      {role.protected && (
        <InlineNotice tone="info" title={`Protected system role: ${role.name}`}>
          Critical system role privileges are locked to prevent accidental lockout. Duplicate this role to customize permissions.
        </InlineNotice>
      )}

      {diff && compareRole && (
        <SectionPanel title={`Comparison: ${role.name} vs ${compareRole.name}`} description="Side-by-side permission diff.">
          <div className="gd-sa-grid-3">
            <div className="gd-sa-mini-stat"><span><GitCompare size={13} /> Only in {role.name}</span><strong>{diff.onlyA.length}</strong><small>{diff.onlyA.slice(0, 4).join(", ") || "None"}</small></div>
            <div className="gd-sa-mini-stat"><span>Shared</span><strong>{diff.shared.length}</strong><small>Both roles grant</small></div>
            <div className="gd-sa-mini-stat"><span>Only in {compareRole.name}</span><strong>{diff.onlyB.length}</strong><small>{diff.onlyB.slice(0, 4).join(", ") || "None"}</small></div>
          </div>
        </SectionPanel>
      )}

      <SectionPanel title={`${role.name} — Granular Access Matrix`} description={`${roleKeys.size} of ${ALL_PERMISSIONS.length} permissions granted · Scope: ${role.accessScope ?? "global"}`}>
        <div className="gd-sa-form-stack">
          {filteredModules.map((mod) => {
            const modKeys = mod.actions.map((a) => `${mod.id}.${a.action}`);
            const allOn = modKeys.every((k) => roleKeys.has(k));
            return (
              <div key={mod.id} style={{ border: "1px solid var(--gd-line)", borderRadius: 12, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <strong>{mod.label}</strong>
                  {!role.protected && (
                    <button
                      className="gd-secondary"
                      onClick={() =>
                        mutation.mutate({
                          resource: "roles",
                          action: "update",
                          id: role.id,
                          value: "module_toggle",
                          payload: { moduleId: mod.id, enable: !allOn },
                        })
                      }
                    >
                      {allOn ? "Clear module" : "Select all"}
                    </button>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {mod.actions.map((a) => {
                    const key = `${mod.id}.${a.action}`;
                    const granted = roleKeys.has(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={Boolean(role.protected)}
                        className={granted ? "gd-primary" : "gd-secondary"}
                        onClick={() =>
                          mutation.mutate({
                            resource: "roles",
                            action: "update",
                            id: role.id,
                            value: "toggle_permission",
                            payload: { permKey: key },
                          })
                        }
                        title={a.sensitive ? "Sensitive permission" : key}
                      >
                        {granted && <Check size={12} />}
                        {a.label}
                        {a.sensitive && <ShieldAlert size={11} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </SectionPanel>
    </div>
  );
}

export function RolesAssignmentsTab({
  members,
  roles,
  assignments,
}: {
  members: TeamMemberRef[];
  roles: CustomRole[];
  assignments: RoleAssignmentRecord[];
}) {
  const mutation = useDashboardMutation();
  const [selected, setSelected] = useState<TeamMemberRef | null>(null);
  const [assignMemberId, setAssignMemberId] = useState(members[0]?.id ?? "");
  const [assignRoleId, setAssignRoleId] = useState(roles.find((r) => r.active !== false)?.id ?? "");
  const [showAssign, setShowAssign] = useState(false);

  const selectedEff = selected ? computeEffectivePermissions(selected.id, roles, assignments) : null;

  return (
    <div className="gd-sa-page-stack">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <InlineNotice tone="info" title="Multiple roles · Union combination policy">
          Internal team members may hold multiple active roles. Effective permissions are the union of all active assigned roles. Deactivated roles grant zero access.
        </InlineNotice>
        <button className="gd-primary" onClick={() => setShowAssign(true)}>
          <Plus size={14} /> Assign role
        </button>
      </div>

      <DataTable
        rows={members}
        viewKey="rbac-assignments-v2"
        getId={(m) => m.id}
        onRowClick={setSelected}
        columns={[
          { id: "member", label: "Team Member", sortValue: (m) => m.name, render: (m) => <><strong>{m.name}</strong><small>{m.email}</small></> },
          {
            id: "roles",
            label: "Assigned Roles",
            render: (m) => {
              const eff = computeEffectivePermissions(m.id, roles, assignments);
              return eff.roleNames.length ? eff.roleNames.join(", ") : "No role assigned";
            },
          },
          {
            id: "perms",
            label: "Effective Perms",
            sortValue: (m) => computeEffectivePermissions(m.id, roles, assignments).permissions.length,
            render: (m) => {
              const eff = computeEffectivePermissions(m.id, roles, assignments);
              return `${eff.permissions.length} (${eff.sensitiveCount} sensitive)`;
            },
          },
          {
            id: "scope",
            label: "Scopes",
            render: (m) => computeEffectivePermissions(m.id, roles, assignments).scopes.join(", ") || "—",
          },
          { id: "status", label: "Status", sortValue: (m) => m.status ?? "active", render: (m) => <Status value={m.status ?? "active"} /> },
        ]}
      />

      {selected && selectedEff && (
        <DetailDrawer title={selected.name} eyebrow="EFFECTIVE ACCESS PREVIEW" onClose={() => setSelected(null)}>
          <div className="gd-sa-page-stack">
            <DetailList items={[
              ["Email", selected.email],
              ["Active roles", selectedEff.roleNames.join(", ") || "None"],
              ["Combined scopes", selectedEff.scopes.join(", ") || "None"],
              ["Total permissions", selectedEff.permissions.length],
              ["Sensitive permissions", selectedEff.sensitiveCount],
            ]} />
            <SectionPanel title="Manage assigned roles">
              <div className="gd-sa-attention">
                {assignments.filter((a) => a.memberId === selected.id).map((a) => {
                  const r = roles.find((item) => item.id === a.roleId);
                  return (
                    <div className="gd-sa-attention-row" key={a.id}>
                      <Users size={15} />
                      <div style={{ flex: 1 }}>
                        <strong>{r?.name ?? a.roleId}</strong>
                        <small>{r?.accessScope ?? "global"} scope · {r?.active === false ? "Inactive (0 perms)" : "Active"}</small>
                      </div>
                      <button
                        className="gd-secondary"
                        aria-label={`Remove ${r?.name ?? a.roleId}`}
                        onClick={() => {
                          mutation.mutate({
                            resource: "roles",
                            action: "update",
                            value: "remove_role",
                            payload: { memberId: selected.id, roleId: a.roleId },
                          });
                          setSelected(null);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </SectionPanel>
          </div>
        </DetailDrawer>
      )}

      {showAssign && (
        <ModalDialog
          title="Assign role to team member"
          description="Integrates directly with People → Team & Users. Self-escalation and duplicate assignments are blocked."
          onClose={() => setShowAssign(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowAssign(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "roles",
                    action: "update",
                    value: "assign_role",
                    payload: { memberId: assignMemberId, roleId: assignRoleId },
                  });
                  setShowAssign(false);
                }}
              >
                Assign role
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Team member
              <select value={assignMemberId} onChange={(e) => setAssignMemberId(e.target.value)}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.email})</option>)}
              </select>
            </label>
            <label>Role to add
              <select value={assignRoleId} onChange={(e) => setAssignRoleId(e.target.value)}>
                {roles.filter((r) => r.active !== false).map((r) => <option key={r.id} value={r.id}>{r.name} · {r.accessScope ?? "global"}</option>)}
              </select>
            </label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
