"use client";

import { useState } from "react";
import { UserPlus, Trash2, Shield, ShieldCheck, Crown } from "lucide-react";
import { inviteMember, removeMember, changeMemberRole } from "./actions";

interface Member {
  id: string;
  clinic_id: string;
  user_id: string;
  role: string;
  created_at: string;
  full_name: string;
  email: string;
}

interface TeamManagementProps {
  members: Member[];
  currentUserRole: string;
  currentUserId: string;
}

const roleBadge: Record<string, { label: string; className: string }> = {
  owner: {
    label: "Owner",
    className: "bg-orange-100 text-orange-700",
  },
  admin: {
    label: "Admin",
    className: "bg-blue-100 text-blue-700",
  },
  staff: {
    label: "Staff",
    className: "bg-gray-100 text-gray-600",
  },
};

const roleIcon: Record<string, React.ReactNode> = {
  owner: <Crown className="h-3.5 w-3.5" />,
  admin: <ShieldCheck className="h-3.5 w-3.5" />,
  staff: <Shield className="h-3.5 w-3.5" />,
};

export function TeamManagement({
  members,
  currentUserRole,
  currentUserId,
}: TeamManagementProps) {
  const [showInvite, setShowInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  async function handleInvite(formData: FormData) {
    setInviteLoading(true);
    setInviteError(null);
    const result = await inviteMember(formData);
    setInviteLoading(false);
    if (result.error) {
      setInviteError(result.error);
    } else {
      setShowInvite(false);
    }
  }

  async function handleRemove(memberUserId: string) {
    setActionError(null);
    const result = await removeMember(memberUserId);
    if (result.error) {
      setActionError(result.error);
    }
    setConfirmRemove(null);
  }

  async function handleRoleChange(memberUserId: string, newRole: string) {
    setActionError(null);
    const result = await changeMemberRole(memberUserId, newRole);
    if (result.error) {
      setActionError(result.error);
    }
  }

  // Sort: owner first, then admin, then staff
  const sortedMembers = [...members].sort((a, b) => {
    const order = { owner: 0, admin: 1, staff: 2 };
    return (
      (order[a.role as keyof typeof order] ?? 3) -
      (order[b.role as keyof typeof order] ?? 3)
    );
  });

  function canManage(member: Member): boolean {
    if (member.user_id === currentUserId) return false;
    if (member.role === "owner") return false;
    if (currentUserRole === "owner") return true;
    if (currentUserRole === "admin" && member.role === "staff") return true;
    return false;
  }

  function canChangeRole(member: Member): boolean {
    return currentUserRole === "owner" && member.role !== "owner" && member.user_id !== currentUserId;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Team Members
          </h2>
          <p className="mt-1 text-sm text-muted">
            {members.length} member{members.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={() => {
            setShowInvite(!showInvite);
            setInviteError(null);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600"
        >
          <UserPlus className="h-4 w-4" />
          Invite Member
        </button>
      </div>

      {showInvite && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <h3 className="text-sm font-medium text-foreground mb-4">
            Invite a team member
          </h3>
          <p className="text-xs text-muted mb-4">
            The person must have an existing Oonra account. Enter their email address.
          </p>
          <form action={handleInvite} className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Email
              </label>
              <input
                type="email"
                name="email"
                required
                placeholder="colleague@example.com"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>
            <div className="w-36">
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Role
              </label>
              <select
                name="role"
                defaultValue="staff"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              >
                <option value="staff">Staff</option>
                {currentUserRole === "owner" && (
                  <option value="admin">Admin</option>
                )}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={inviteLoading}
                className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
              >
                {inviteLoading ? "Inviting..." : "Send Invite"}
              </button>
              <button
                type="button"
                onClick={() => setShowInvite(false)}
                className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
          {inviteError && (
            <p className="mt-3 text-sm text-red-600">{inviteError}</p>
          )}
        </div>
      )}

      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm text-red-600">{actionError}</p>
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface overflow-x-auto">
        <table className="w-full min-w-[600px]">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                Name
              </th>
              <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                Email
              </th>
              <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                Role
              </th>
              <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sortedMembers.map((member) => {
              const badge = roleBadge[member.role] ?? roleBadge.staff;
              const isCurrentUser = member.user_id === currentUserId;

              return (
                <tr key={member.id} className="hover:bg-orange-50/50 transition-colors">
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-foreground">
                    {member.full_name || "—"}
                    {isCurrentUser && (
                      <span className="ml-1.5 text-xs text-muted">(You)</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                    {member.email}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                    >
                      {roleIcon[member.role]}
                      {badge.label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <div className="flex items-center gap-2">
                      {canChangeRole(member) && (
                        <select
                          value={member.role}
                          onChange={(e) =>
                            handleRoleChange(member.user_id, e.target.value)
                          }
                          className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                        >
                          <option value="admin">Admin</option>
                          <option value="staff">Staff</option>
                        </select>
                      )}
                      {canManage(member) && (
                        <>
                          {confirmRemove === member.user_id ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleRemove(member.user_id)}
                                className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => setConfirmRemove(null)}
                                className="rounded px-2 py-1 text-xs font-medium text-muted hover:text-foreground transition-colors"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmRemove(member.user_id)}
                              className="rounded p-1.5 text-muted hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Remove member"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                      {!canManage(member) && !canChangeRole(member) && (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
