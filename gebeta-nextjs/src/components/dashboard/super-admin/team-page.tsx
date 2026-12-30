"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  KeyRound,
  Mail,
  Pause,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { roleLabels } from "@/services/dashboard/policy";
import {
  ACCESS_SCOPES,
  computeTeamKpis,
  defaultTeamFilters,
  detectTeamAttentionFlags,
  filterTeamMembers,
  getEffectiveDepartments,
  getPrimaryTeamRole,
  isInternalTeamAccount,
  type TeamFilters,
  type TeamMemberRef,
} from "@/services/dashboard/team-rules";
import { useDashboardMutation, useDashboardRefresh } from "../hooks";
import { ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { csvCell } from "./hooks";
import { dateLabel, initials, type SuperAdminPageProps } from "./page-utils";
import { TeamMemberDrawer } from "./team-drawer";
import { EmptyState, InlineNotice, LoadingButton, MetricCard, PageHeader, SectionPanel, Status } from "./ui";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "members", label: "All Team Members" },
  { id: "roles", label: "Roles & Permissions" },
  { id: "departments", label: "Departments & Teams" },
  { id: "invitations", label: "Invitations & Onboarding" },
  { id: "security", label: "Security & Access" },
  { id: "activity", label: "Access & Activity History" },
] as const;

export function SuperAdminTeamPage({ data }: SuperAdminPageProps) {
  const mutation = useDashboardMutation();
  const refresh = useDashboardRefresh();
  const [filters, setFilters] = useState<TeamFilters>(() => defaultTeamFilters());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<"manager" | "super_admin">("manager");
  const [invDept, setInvDept] = useState("dept-ops");
  const [invScope, setInvScope] = useState<"global" | "department" | "assigned" | "zone">("department");
  const [deptName, setDeptName] = useState("");
  const [deptDesc, setDeptDesc] = useState("");

  const members: TeamMemberRef[] = useMemo(
    () => data.accounts.filter(isInternalTeamAccount),
    [data.accounts],
  );
  const departments = useMemo(
    () => getEffectiveDepartments(data.superAdmin?.departments),
    [data.superAdmin?.departments],
  );
  const invitations = data.superAdmin?.teamInvitations ?? [];
  const kpis = useMemo(() => computeTeamKpis(members, invitations), [members, invitations]);
  const flags = useMemo(() => detectTeamAttentionFlags(members, invitations), [members, invitations]);
  const filtered = useMemo(() => filterTeamMembers(members, departments, filters), [members, departments, filters]);
  const selected = selectedId ? members.find((m) => m.id === selectedId) ?? null : null;

  function exportCsv(rows: TeamMemberRef[]) {
    const header = ["ID", "Name", "Email", "Role", "Department", "Scope", "MFA", "Status"];
    const body = rows.map((m) => [
      m.employeeId ?? m.id,
      m.name,
      m.email,
      getPrimaryTeamRole(m),
      departments.find((d) => d.id === m.departmentId)?.name ?? "Operations",
      m.accessScope ?? "global",
      m.mfaEnrolled ? "Enrolled" : "Pending",
      m.status ?? "active",
    ]);
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-team.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} team member(s) (demo CSV)`);
  }

  async function sendInvite() {
    await mutation.mutateAsync({
      resource: "team",
      action: "create",
      name: invName.trim(),
      payload: { email: invEmail.trim(), role: invRole, departmentId: invDept, accessScope: invScope },
    });
    setInvName(""); setInvEmail(""); setShowInvite(false);
  }

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        eyebrow="PEOPLE & ACCESS CONTROL"
        title="Team & Users"
        description="Internal Gebeta staff, RBAC roles, scopes, departments, mandatory MFA, and access history."
        actions={
          <div className="gd-sa-ov-toolbar">
            <button type="button" className="gd-secondary" disabled={refresh.isPending} onClick={() => void refresh.mutateAsync()}>
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <button type="button" className="gd-secondary" onClick={() => exportCsv(filtered)}>
              <Download size={15} aria-hidden="true" /> Export
            </button>
            <button type="button" className="gd-primary" onClick={() => setShowInvite(true)}>
              <UserPlus size={15} aria-hidden="true" /> Invite member
            </button>
          </div>
        }
      />

      <nav className="gd-sa-tabs gd-sa-tabs-wrap" aria-label="Team sections">
        {TABS.map((t) => (
          <button type="button" key={t.id} className={filters.tab === t.id ? "active" : ""} onClick={() => setFilters((f) => ({ ...f, tab: t.id }))}>
            {t.label}
          </button>
        ))}
      </nav>

      {filters.tab === "overview" && (
        <div className="gd-sa-page-stack">
          <InlineNotice tone="info">
            External customers, business owners, and riders are excluded from Team &amp; Users. Online status reflects real active sessions (not account status), and MFA is mandatory for every internal member.
          </InlineNotice>
          <div className="gd-sa-grid-4">
            <MetricCard label="Total team members" value={kpis.total} icon={Users} tone="plum" detail="Internal staff only" />
            <MetricCard label="Active accounts" value={kpis.active} icon={CheckCircle2} tone="green" detail="Enabled access" />
            <MetricCard label="Super Admins" value={kpis.superAdmins} icon={ShieldCheck} tone="orange" detail="Highest privilege" />
            <MetricCard label="Managers" value={kpis.managers} icon={KeyRound} tone="blue" detail="Scoped access" />
            <MetricCard label="Pending invitations" value={kpis.pendingInvitations} icon={Mail} tone="blue" detail="Single-use expiring" />
            <MetricCard label="Suspended" value={kpis.suspended} icon={Pause} tone="red" detail="Sessions revoked" />
            <MetricCard label="MFA pending" value={kpis.mfaMissing} icon={ShieldAlert} tone="orange" detail={`${kpis.mfaEnrolled} enrolled`} />
            <MetricCard label="Online (active session)" value={kpis.onlineNow} icon={Users} tone="green" detail="Real session count" />
          </div>
          <SectionPanel title={`Attention center (${flags.length})`}>
            {flags.length ? (
              <div className="gd-sa-alert-list">
                {flags.slice(0, 10).map((f) => (
                  <div className={`gd-sa-alert-row sev-${f.severity}`} key={f.id}>
                    <AlertTriangle size={16} aria-hidden="true" />
                    <div><strong>{f.label}</strong><small>{f.reason}</small></div>
                    <Status value={f.severity === "high" ? "urgent" : f.severity === "medium" ? "pending" : "normal"} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState compact title="All clear" text="All internal team members meet security requirements." />
            )}
          </SectionPanel>
        </div>
      )}

      {filters.tab === "members" && (
        <>
          <div className="gd-sa-biz-toolbar">
            <input aria-label="Search team members" placeholder="Search name, ID, email, department, or role..." value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
            <select aria-label="Filter role" value={filters.role} onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value === "super_admin" ? "super_admin" : e.target.value === "manager" ? "manager" : "all" }))}>
              <option value="all">All roles</option><option value="super_admin">Super Admin</option><option value="manager">Manager</option>
            </select>
            <select aria-label="Filter MFA" value={filters.mfa} onChange={(e) => setFilters((f) => ({ ...f, mfa: e.target.value === "enrolled" ? "enrolled" : e.target.value === "missing" ? "missing" : "all" }))}>
              <option value="all">All MFA</option><option value="enrolled">MFA enrolled</option><option value="missing">MFA pending</option>
            </select>
          </div>
          <DataTable
            rows={filtered}
            viewKey="team-v2"
            getId={(m) => m.id}
            onRowClick={(m) => setSelectedId(m.id)}
            columns={[
              {
                id: "member",
                label: "Team member",
                sortValue: (m) => m.name,
                render: (m) => (
                  <div className="gd-sa-table-person">
                    <span className="gd-avatar">{initials(m.name)}</span>
                    <span><strong>{m.name}</strong><small>{m.employeeId ?? m.id}</small></span>
                  </div>
                ),
              },
              { id: "email", label: "Contact", render: (m) => <><strong>{m.email}</strong><small>{m.phone}</small></> },
              { id: "dept", label: "Department", render: (m) => departments.find((d) => d.id === m.departmentId)?.name ?? "Operations" },
              { id: "role", label: "Role", render: (m) => roleLabels[getPrimaryTeamRole(m)] },
              { id: "scope", label: "Scope", render: (m) => m.accessScope ?? "global" },
              { id: "mfa", label: "MFA", render: (m) => <Status domain="account" value={m.mfaEnrolled ? "enabled" : "not_enabled"} /> },
              { id: "status", label: "Status", render: (m) => <Status domain="account" value={m.status ?? "active"} /> },
            ]}
          />
        </>
      )}

      {filters.tab === "roles" && (
        <SectionPanel title="Roles, scopes & custom RBAC" action={<Link className="gd-primary" to="/dashboard/roles">Open full Roles matrix <ArrowRight size={14} /></Link>}>
          <InlineNotice tone="info">Direct permission management enabled for authorized admins. Self-escalation is blocked and every role change is audited.</InlineNotice>
          <div className="gd-sa-grid-2 gd-sa-spacer-sm">
            {ACCESS_SCOPES.map((sc) => (
              <div className="gd-sa-doc-row" key={sc.id}>
                <div><strong>{sc.label}</strong><small>{sc.description}</small></div>
                <Status domain="account" value="active" />
              </div>
            ))}
          </div>
          <p className="gd-sa-kpi-note gd-sa-spacer-sm">Custom roles configured: {data.superAdmin?.customRoles.length ?? 0}.</p>
        </SectionPanel>
      )}

      {filters.tab === "departments" && (
        <SectionPanel title={`Departments & teams (${departments.length})`} description="Department membership never automatically grants permissions.">
          <div className="gd-sa-inline-form gd-sa-spacer-xs">
            <input value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="New department name..." />
            <input value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)} placeholder="Responsibility (optional)" />
            <button
              type="button"
              className="gd-primary"
              disabled={deptName.trim().length < 2 || mutation.isPending}
              onClick={() => {
                void mutation.mutateAsync({ resource: "team", action: "update", value: "dept_save", name: deptName.trim(), payload: { description: deptDesc.trim() } });
                setDeptName(""); setDeptDesc("");
              }}
            >
              <Plus size={14} aria-hidden="true" /> Add department
            </button>
          </div>
          <div className="gd-sa-doc-list gd-sa-spacer-sm">
            {departments.map((d) => {
              const count = members.filter((m) => (m.departmentId ?? "dept-ops") === d.id).length;
              return (
                <div className="gd-sa-doc-row" key={d.id}>
                  <div>
                    <div className="gd-sa-badge-row"><Building2 size={14} aria-hidden="true" /><strong>{d.name}</strong><Status domain="account" value={d.active ? "active" : "inactive"} /></div>
                    <small>{d.description || "Internal department"} · {count} member(s)</small>
                  </div>
                  <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "team", action: "update", id: d.id, value: "dept_toggle" })}>
                    {d.active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              );
            })}
          </div>
        </SectionPanel>
      )}

      {filters.tab === "invitations" && (
        <SectionPanel title={`Invitations & onboarding (${invitations.length})`} action={<button type="button" className="gd-primary" onClick={() => setShowInvite(true)}><UserPlus size={14} aria-hidden="true" /> New invite</button>}>
          <div className="gd-sa-doc-list">
            {invitations.map((inv) => (
              <div className="gd-sa-doc-row" key={inv.id}>
                <div>
                  <div className="gd-sa-badge-row"><strong>{inv.name}</strong><Status value={inv.status === "accepted" ? "active" : inv.status === "pending" ? "pending" : "offline"} /></div>
                  <small>{inv.email} · {inv.role} · scope: {inv.accessScope} · expires {dateLabel(inv.expiresAt)}</small>
                </div>
                {inv.status === "pending" && (
                  <div className="gd-sa-badge-row">
                    <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "team", action: "update", id: inv.id, value: "inv_accept" })}>Accept (demo)</button>
                    <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "team", action: "update", id: inv.id, value: "inv_resend" })}>Extend 7d</button>
                    <button type="button" className="gd-sa-danger" onClick={() => void mutation.mutateAsync({ resource: "team", action: "update", id: inv.id, value: "inv_revoke" })}>Revoke</button>
                  </div>
                )}
              </div>
            ))}
            {!invitations.length && <EmptyState compact title="No invitations yet" text="Create a single-use expiring invitation for a new team member." />}
          </div>
        </SectionPanel>
      )}

      {filters.tab === "security" && (
        <SectionPanel title="Security & mandatory MFA enforcement">
          <InlineNotice tone="warning">Every internal team member is required to enroll in MFA. Suspending or changing roles takes effect across active sessions.</InlineNotice>
          <div className="gd-sa-doc-list gd-sa-spacer-sm">
            {members.map((m) => (
              <div className="gd-sa-doc-row" key={m.id}>
                <div><strong>{m.name}</strong><small>{m.activeSessions ?? 0} active session(s) · {m.failedLoginAttempts ?? 0} failed logins</small></div>
                <div className="gd-sa-badge-row">
                  <Status domain="account" value={m.mfaEnrolled ? "enabled" : "not_enabled"} />
                  <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "team", action: "update", id: m.id, value: "revoke_sessions" })}>Revoke sessions</button>
                </div>
              </div>
            ))}
          </div>
        </SectionPanel>
      )}

      {filters.tab === "activity" && (
        <SectionPanel title="Access & activity history" action={<Link className="gd-text-btn" to="/dashboard/activity">Full Activity Log <ArrowRight size={13} /></Link>}>
          <div className="gd-sa-event-list">
            {data.activityLogs.slice(0, 20).map((log) => (
              <div className="gd-sa-event-item" key={log.id}>
                <strong>{log.title}</strong>
                {log.after && <p>{log.after}</p>}
                <small>{dateLabel(log.date)}</small>
              </div>
            ))}
          </div>
        </SectionPanel>
      )}

      {selected && <TeamMemberDrawer key={selected.id} member={selected} data={data} departments={departments} onClose={() => setSelectedId(null)} />}

      {showInvite && (
        <ModalDialog
          title="Invite team member"
          description="Creates a single-use expiring demo invitation (no email sent, no password emailed)."
          pending={mutation.isPending}
          onClose={() => setShowInvite(false)}
          footer={
            <>
              <button type="button" className="gd-secondary" onClick={() => setShowInvite(false)}>Cancel</button>
              <LoadingButton className="gd-primary" pending={mutation.isPending} disabled={invName.trim().length < 2 || !invEmail.includes("@")} onClick={() => void sendInvite()}>
                Send invite (demo)
              </LoadingButton>
            </>
          }
        >
          <div className="gd-sa-form-grid">
            <label>Full name *<input value={invName} onChange={(e) => setInvName(e.target.value)} /></label>
            <label>Work email *<input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} /></label>
            <label>Role
              <select value={invRole} onChange={(e) => setInvRole(e.target.value === "super_admin" ? "super_admin" : "manager")}>
                <option value="manager">Team Manager</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </label>
            <label>Department
              <select value={invDept} onChange={(e) => setInvDept(e.target.value)}>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
            <label className="gd-sa-span-2">Access scope
              <select
                value={invScope}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "global" || v === "department" || v === "assigned" || v === "zone") setInvScope(v);
                }}
              >
                {ACCESS_SCOPES.map((sc) => <option key={sc.id} value={sc.id}>{sc.label} — {sc.description}</option>)}
              </select>
            </label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
