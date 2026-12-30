import { useState } from "react";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import {
  ACCESS_SCOPES,
  canModifyAccountPrivileges,
  getPrimaryTeamRole,
  type TeamDepartment,
  type TeamMemberRef,
} from "@/services/dashboard/team-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DetailList, dateLabel } from "./page-utils";
import { DetailDrawer, InlineNotice, LoadingButton, SectionPanel, Status } from "./ui";

export function TeamMemberDrawer({
  member,
  data,
  departments,
  onClose,
}: {
  member: TeamMemberRef;
  data: DashboardData;
  departments: TeamDepartment[];
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [note, setNote] = useState("");
  const [showStatus, setShowStatus] = useState(false);
  const [nextStatus, setNextStatus] = useState<"active" | "suspended" | "deactivated">(
    member.status === "suspended" ? "active" : "suspended",
  );
  const [reason, setReason] = useState("");
  const isSelf = !canModifyAccountPrivileges(data.account.id, member.id).allowed;
  const primaryRole = getPrimaryTeamRole(member);
  const deptName = departments.find((d) => d.id === member.departmentId)?.name ?? "Operations";
  const logs = data.activityLogs.filter((l) => l.accountId === member.id).slice(0, 8);

  return (
    <>
      <DetailDrawer
        title={member.name}
        eyebrow={`INTERNAL STAFF · ${member.employeeId ?? member.id}`}
        onClose={onClose}
        footer={
          <>
            <button
              type="button"
              className="gd-secondary"
              disabled={mutation.isPending}
              onClick={() => void mutation.mutateAsync({ resource: "team", action: "update", id: member.id, value: "force_password" })}
            >
              <KeyRound size={13} aria-hidden="true" /> Force pwd reset
            </button>
            <button
              type="button"
              className="gd-secondary"
              disabled={mutation.isPending}
              onClick={() => void mutation.mutateAsync({ resource: "team", action: "update", id: member.id, value: "revoke_sessions" })}
            >
              <LogOut size={13} aria-hidden="true" /> Revoke sessions
            </button>
            <button type="button" className="gd-sa-danger" disabled={isSelf} onClick={() => setShowStatus(true)}>
              Status / Restrict
            </button>
          </>
        }
      >
        <div className="gd-sa-page-stack">
          <div className="gd-sa-badge-row">
            <Status domain="account" value={member.status ?? "active"} />
            <Status domain="account" value={member.mfaEnrolled ? "enabled" : "not_enabled"} />
          </div>
          {!member.mfaEnrolled && (
            <InlineNotice tone="warning">Mandatory MFA enrollment has not been completed yet.</InlineNotice>
          )}
          <DetailList
            items={[
              ["Employee ID", member.employeeId ?? member.id],
              ["Email", `${member.email} · ${member.verified ? "Verified" : "Unverified"}`],
              ["Phone", member.phone],
              ["Department", deptName],
              ["Job title", member.jobTitle ?? "—"],
              ["Access scope", member.accessScope ?? "global"],
              ["Active sessions", member.activeSessions ?? 0],
              ["Failed attempts", member.failedLoginAttempts ?? 0],
              ["Last login", member.lastLoginAt ? dateLabel(member.lastLoginAt) : "Not recorded (demo)"],
            ]}
          />

          <SectionPanel title="Role & access scope (direct RBAC)">
            {isSelf && <InlineNotice tone="info">Self-escalation blocked: you cannot change your own role or scope.</InlineNotice>}
            <div className="gd-sa-form-grid gd-sa-spacer-xs">
              <label>Assigned role
                <select
                  disabled={isSelf || mutation.isPending}
                  value={primaryRole}
                  onChange={(e) => void mutation.mutateAsync({ resource: "team", action: "update", id: member.id, value: "role", name: e.target.value })}
                >
                  <option value="manager">Team Manager</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </label>
              <label>Access scope
                <select
                  disabled={isSelf || mutation.isPending}
                  value={member.accessScope ?? "global"}
                  onChange={(e) => void mutation.mutateAsync({ resource: "team", action: "update", id: member.id, value: "scope", payload: { accessScope: e.target.value } })}
                >
                  {ACCESS_SCOPES.map((sc) => <option key={sc.id} value={sc.id}>{sc.label}</option>)}
                </select>
              </label>
              <label className="gd-sa-span-2">Department (does not grant permissions)
                <select
                  disabled={mutation.isPending}
                  value={member.departmentId ?? "dept-ops"}
                  onChange={(e) => void mutation.mutateAsync({ resource: "team", action: "update", id: member.id, value: "department", payload: { departmentId: e.target.value } })}
                >
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
            </div>
          </SectionPanel>

          <SectionPanel title="Security controls">
            <button
              type="button"
              className="gd-secondary"
              disabled={mutation.isPending}
              onClick={() => void mutation.mutateAsync({ resource: "team", action: "update", id: member.id, value: "mfa_toggle" })}
            >
              <ShieldCheck size={14} aria-hidden="true" /> {member.mfaEnrolled ? "Mark MFA pending" : "Mark MFA enrolled (demo)"}
            </button>
          </SectionPanel>

          <SectionPanel title="Internal notes (private)">
            <div className="gd-sa-inline-form">
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Private management note..." />
              <button
                type="button"
                className="gd-secondary"
                disabled={!note.trim() || mutation.isPending}
                onClick={() => {
                  void mutation.mutateAsync({ resource: "team", action: "update", id: member.id, value: "note", message: note.trim() });
                  setNote("");
                }}
              >
                Save
              </button>
            </div>
            {(member.notes ?? []).map((n) => (
              <div className="gd-sa-event-item gd-sa-spacer-xs" key={n.id}>
                <p>{n.text}</p>
                <small>{n.author} · {dateLabel(n.createdAt)}</small>
              </div>
            ))}
          </SectionPanel>

          <SectionPanel title="Recent activity">
            {logs.map((l) => (
              <div className="gd-sa-event-item" key={l.id}>
                <strong>{l.title}</strong>
                <small>{dateLabel(l.date)}</small>
              </div>
            ))}
            {!logs.length && <p className="gd-sa-kpi-note">No administrative actions recorded yet.</p>}
          </SectionPanel>
        </div>
      </DetailDrawer>

      {showStatus && (
        <ModalDialog
          title={`Change status · ${member.name}`}
          description="Suspending or deactivating immediately revokes active sessions while preserving audit history."
          pending={mutation.isPending}
          onClose={() => setShowStatus(false)}
          footer={
            <>
              <button type="button" className="gd-secondary" onClick={() => setShowStatus(false)}>Cancel</button>
              <LoadingButton
                className={nextStatus === "active" ? "gd-primary" : "gd-sa-danger"}
                pending={mutation.isPending}
                disabled={!reason.trim()}
                onClick={() => {
                  void mutation
                    .mutateAsync({ resource: "team", action: "update", id: member.id, value: "status", message: reason.trim(), payload: { status: nextStatus, reason: reason.trim() } })
                    .then(() => { setShowStatus(false); setReason(""); });
                }}
              >
                Confirm
              </LoadingButton>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>New status
              <select
                value={nextStatus}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "active" || v === "suspended" || v === "deactivated") setNextStatus(v);
                }}
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="deactivated">Deactivated</option>
              </select>
            </label>
            <label>Reason *<textarea value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          </div>
        </ModalDialog>
      )}
    </>
  );
}
