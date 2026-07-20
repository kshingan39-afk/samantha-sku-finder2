import React, { useState, useEffect } from "react";
import { UserAccount, AuditLog } from "../types";
import { getApiUrl } from "../lib/api";
import { 
  Users, 
  History, 
  UserPlus, 
  Trash2, 
  Shield, 
  Activity, 
  RefreshCw, 
  Search, 
  UserCheck, 
  Calendar, 
  AlertCircle, 
  CheckCircle,
  KeyRound,
  FileSpreadsheet,
  Pencil,
  Download,
  DownloadCloud
} from "lucide-react";

export default function AdminSystem() {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Search & Filter state
  const [userSearch, setUserSearch] = useState("");
  const [logSearch, setLogSearch] = useState("");
  const [logActionFilter, setLogActionFilter] = useState("ALL");

  // Create User Form State
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newRole, setNewRole] = useState<"Staff" | "Admin">("Staff");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);

  // Get active admin username from localStorage
  const currentAdminUsername = localStorage.getItem("saree_sku_auth_username") || "admin";

  // Reset Password State
  const [resetPasswordUserId, setResetPasswordUserId] = useState<string | null>(null);
  const [resetPasswordUsername, setResetPasswordUsername] = useState<string>("");
  const [resetPasswordValue, setResetPasswordValue] = useState<string>("");
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null);
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState<boolean>(false);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordUserId) return;
    if (!resetPasswordValue.trim()) {
      setResetPasswordError("Password cannot be empty");
      return;
    }

    setIsResetting(true);
    setResetPasswordError(null);
    setResetPasswordSuccess(null);

    try {
      const response = await fetch(getApiUrl(`/api/admin/users/${resetPasswordUserId}/reset-password`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-user-username": currentAdminUsername,
        },
        body: JSON.stringify({ password: resetPasswordValue.trim() }),
      });

      const data = await response.json();
      if (data.success) {
        setResetPasswordSuccess(`Successfully updated credentials for user "${resetPasswordUsername}".`);
        setResetPasswordValue("");
        fetchLogs();
        // Hide modal automatically after a brief delay
        setTimeout(() => {
          setResetPasswordUserId(null);
          setResetPasswordSuccess(null);
        }, 1500);
      } else {
        throw new Error(data.error || "Failed to reset password");
      }
    } catch (err: any) {
      setResetPasswordError(err.message || "An error occurred while resetting the password.");
    } finally {
      setIsResetting(false);
    }
  };

  // Edit User State
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState<string>("");
  const [editUsername, setEditUsername] = useState<string>("");
  const [editRole, setEditRole] = useState<"Staff" | "Admin">("Staff");
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const handleEditUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserId) return;
    if (!editFullName.trim() || !editUsername.trim() || !editRole) {
      setEditError("All fields are required.");
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);
    setEditSuccess(null);

    try {
      const response = await fetch(getApiUrl(`/api/admin/users/${editingUserId}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-user-username": currentAdminUsername,
        },
        body: JSON.stringify({
          fullName: editFullName.trim(),
          username: editUsername.trim().toLowerCase(),
          role: editRole,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setEditSuccess(`Successfully updated user details.`);
        fetchUsers();
        fetchLogs();
        setTimeout(() => {
          setEditingUserId(null);
          setEditSuccess(null);
        }, 1500);
      } else {
        throw new Error(data.error || "Failed to edit user details");
      }
    } catch (err: any) {
      setEditError(err.message || "An error occurred while saving user details.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch(getApiUrl("/api/admin/users"));
      const data = await res.json();
      if (data.success) {
        setUsers(data.users);
      }
    } catch (err) {
      console.error("Failed to load users:", err);
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchLogs = async () => {
    setLoadingLogs(true);
    try {
      const res = await fetch(getApiUrl("/api/admin/logs"));
      const data = await res.json();
      if (data.success) {
        setLogs(data.logs);
      }
    } catch (err) {
      console.error("Failed to load audit logs:", err);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchLogs();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setCreatingUser(true);

    try {
      const response = await fetch(getApiUrl("/api/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername.trim().toLowerCase(),
          password: newPassword.trim(),
          fullName: newFullName.trim(),
          role: newRole,
        }),
      });

      const res = await response.json();
      if (res.success) {
        setFormSuccess(`Account registered successfully for ${res.user.fullName}!`);
        setNewUsername("");
        setNewPassword("");
        setNewFullName("");
        setNewRole("Staff");
        fetchUsers();
        fetchLogs();
      } else {
        throw new Error(res.error || "Failed to create user");
      }
    } catch (err: any) {
      setFormError(err.message || "Failed to register account.");
    } finally {
      setCreatingUser(false);
    }
  };

  const handleUpdateRole = async (userId: string, targetRole: "Staff" | "Admin") => {
    setActionLoading(`role_${userId}`);
    try {
      const response = await fetch(getApiUrl(`/api/admin/users/${userId}/role`), {
        method: "PUT",
        headers: { 
          "Content-Type": "application/json",
          "x-user-username": currentAdminUsername
        },
        body: JSON.stringify({ role: targetRole }),
      });
      const data = await response.json();
      if (data.success) {
        fetchUsers();
        fetchLogs();
      } else {
        alert(data.error || "Failed to update role");
      }
    } catch (err) {
      console.error("Failed to update role:", err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteUser = async (userId: string, username: string) => {
    if (username === "admin") {
      alert("Error: The primary administrator account cannot be deleted.");
      return;
    }

    const confirmDelete = window.confirm(`Are you sure you want to permanently revoke all access and delete user account: "${username}"?`);
    if (!confirmDelete) return;

    setActionLoading(`delete_${userId}`);
    try {
      const response = await fetch(getApiUrl(`/api/admin/users/${userId}`), {
        method: "DELETE",
        headers: {
          "x-user-username": currentAdminUsername
        }
      });
      const data = await response.json();
      if (data.success) {
        fetchUsers();
        fetchLogs();
      } else {
        alert(data.error || "Failed to delete user");
      }
    } catch (err) {
      console.error("Failed to delete user:", err);
    } finally {
      setActionLoading(null);
    }
  };

  // Helper to color-code audit actions
  const getActionStyles = (action: string) => {
    switch (action.toUpperCase()) {
      case "ADD_SAREE":
        return "bg-emerald-950/50 border-emerald-900/60 text-emerald-400";
      case "EDIT_SAREE":
        return "bg-amber-950/50 border-amber-900/60 text-amber-400";
      case "DELETE_SAREE":
        return "bg-red-950/50 border-red-900/60 text-red-400";
      case "IMPORT_BATCH":
        return "bg-purple-950/50 border-purple-900/60 text-purple-400";
      case "LOGIN":
        return "bg-blue-950/50 border-blue-900/60 text-blue-400";
      case "REGISTER":
        return "bg-cyan-950/50 border-cyan-900/60 text-cyan-400";
      case "UPDATE_ROLE":
        return "bg-fuchsia-950/50 border-fuchsia-900/60 text-fuchsia-400";
      case "DELETE_USER":
        return "bg-rose-950/50 border-rose-900/60 text-rose-400";
      case "RESET_PASSWORD":
        return "bg-amber-950/50 border-amber-900/60 text-amber-500";
      case "EDIT_USER":
        return "bg-teal-950/50 border-teal-900/60 text-teal-400";
      default:
        return "bg-slate-950 border-slate-800 text-slate-400";
    }
  };

  // Filter logs list
  const filteredLogs = logs.filter((log) => {
    const matchesSearch = 
      log.username.toLowerCase().includes(logSearch.toLowerCase()) ||
      log.details.toLowerCase().includes(logSearch.toLowerCase()) ||
      log.action.toLowerCase().includes(logSearch.toLowerCase());
    
    const matchesAction = logActionFilter === "ALL" || log.action.toUpperCase() === logActionFilter;
    
    return matchesSearch && matchesAction;
  });

  // Filter users list
  const filteredUsers = users.filter((user) => 
    user.username.toLowerCase().includes(userSearch.toLowerCase()) ||
    user.fullName.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fadeIn" id="admin-panel">
      {/* Overview/Header with actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-amber-400 font-mono text-xs uppercase tracking-wider font-semibold mb-1">
            <Shield className="w-4 h-4" />
            <span>Administrator Terminal</span>
          </div>
          <h2 className="text-2xl font-bold font-display text-white tracking-tight">System Controls & Audit</h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Manage user authorization profiles, add credentials, and review chronological warehouse activity audit streams.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            onClick={() => { fetchUsers(); fetchLogs(); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-all text-xs font-semibold uppercase"
            id="admin-refresh-btn"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${(loadingUsers || loadingLogs) ? "animate-spin text-amber-500" : ""}`} />
            <span>Refresh State</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" id="admin-metrics">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-slate-500 tracking-wider">Registered Accounts</span>
            <div className="text-2xl font-extrabold text-white mt-1">{users.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-amber-400">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-slate-500 tracking-wider">Audit Log Size</span>
            <div className="text-2xl font-extrabold text-white mt-1">{logs.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400">
            <History className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-slate-500 tracking-wider">Access Node</span>
            <div className="text-xs font-bold font-mono text-amber-500 mt-2 truncate max-w-[150px]">
              {currentAdminUsername.toUpperCase()} (ADMIN)
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-amber-400">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Create & Manage Users (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* User Creator Form */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl">
                <UserPlus className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-white">Create New User Account</h3>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-900/50 text-red-300 flex items-start gap-2 text-xs">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{formError}</div>
              </div>
            )}

            {formSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-green-950/60 border border-green-900/50 text-green-300 flex items-start gap-2 text-xs">
                <CheckCircle className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{formSuccess}</div>
              </div>
            )}

            <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-slate-400 block font-bold">Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh Chandra"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                  required
                  id="admin-form-fullname"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-slate-400 block font-bold">Username</label>
                <input
                  type="text"
                  placeholder="e.g. ramesh12"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-600 focus:border-amber-500 focus:outline-none font-mono"
                  required
                  id="admin-form-username"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-slate-400 block font-bold">Credentials Password</label>
                <input
                  type="password"
                  placeholder="Secret password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                  required
                  id="admin-form-password"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-slate-400 block font-bold">Role Access Level</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as "Staff" | "Admin")}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:border-amber-500 focus:outline-none font-mono"
                  id="admin-form-role"
                >
                  <option value="Staff">Staff (Inventory Add/Scan)</option>
                  <option value="Admin">Admin (Full Control/Logs)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creatingUser}
                className="col-span-1 sm:col-span-2 py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold rounded-xl transition-all text-xs uppercase flex items-center justify-center gap-1.5 shadow-md mt-2"
                id="admin-form-submit"
              >
                {creatingUser ? (
                  <span>Registering Account...</span>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Create User Profile</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* User Profiles Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl">
                  <Users className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">Registered Warehouse Staff</h3>
              </div>

              {/* Quick user search bar */}
              <div className="relative w-full sm:w-48">
                <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search accounts..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-lg pl-8 pr-3 py-2 text-[11px] text-slate-300 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                  id="admin-user-search"
                />
              </div>
            </div>

            {loadingUsers ? (
              <div className="py-12 text-center text-slate-500 font-mono text-xs">
                <RefreshCw className="w-4 h-4 animate-spin inline mr-2 text-amber-500" />
                Loading staff profiles...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                No matching user accounts found.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-800/80 rounded-2xl bg-slate-950">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-850 bg-slate-900 text-slate-400 font-mono text-[10px] uppercase">
                      <th className="px-4 py-3">Full Name</th>
                      <th className="px-4 py-3">Username</th>
                      <th className="px-4 py-3 text-center">Authorization</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850">
                    {filteredUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-slate-900/40 transition-colors text-slate-300">
                        <td className="px-4 py-3.5 font-semibold text-white">{user.fullName}</td>
                        <td className="px-4 py-3.5 font-mono text-amber-400 text-[11px]">{user.username}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex justify-center">
                            {user.role === "Admin" ? (
                              <div className="px-2.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono font-bold uppercase flex items-center gap-1">
                                <Shield className="w-2.5 h-2.5" />
                                <span>Admin</span>
                              </div>
                            ) : (
                              <div className="px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 text-[10px] font-mono uppercase">
                                Staff Clerk
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap md:flex-nowrap">
                            {/* Edit Profile button available for all */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUserId(user.id);
                                setEditFullName(user.fullName);
                                setEditUsername(user.username);
                                setEditRole(user.role);
                                setEditError(null);
                                setEditSuccess(null);
                              }}
                              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-850 border border-slate-800 text-[10px] font-bold text-teal-400 hover:text-teal-300 transition-all uppercase flex items-center gap-1"
                              id={`admin-btn-edit-user-${user.username}`}
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>

                            {/* Reset Password button available for all */}
                            <button
                              type="button"
                              onClick={() => {
                                setResetPasswordUserId(user.id);
                                setResetPasswordUsername(user.username);
                                setResetPasswordValue("");
                                setResetPasswordError(null);
                                setResetPasswordSuccess(null);
                              }}
                              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-850 border border-slate-800 text-[10px] font-bold text-amber-500 hover:text-amber-400 transition-all uppercase flex items-center gap-1"
                              id={`admin-btn-reset-pass-${user.username}`}
                            >
                              <KeyRound className="w-3 h-3" />
                              <span>Reset Pass</span>
                            </button>

                            {/* Destructive or role toggle controls restricted on main 'admin' */}
                            {user.username !== "admin" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateRole(user.id, user.role === "Admin" ? "Staff" : "Admin")}
                                  disabled={actionLoading === `role_${user.id}`}
                                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-bold text-slate-400 hover:text-white transition-all uppercase"
                                  id={`admin-btn-toggle-role-${user.username}`}
                                >
                                  Toggle Role
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(user.id, user.username)}
                                  disabled={actionLoading === `delete_${user.id}`}
                                  className="p-1.5 rounded bg-red-950/30 hover:bg-red-900/60 text-red-400 hover:text-white transition-all border border-red-950/60"
                                  title="Delete user account"
                                  id={`admin-btn-delete-user-${user.username}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <div className="text-[9px] text-slate-600 font-mono select-none">System Root</div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Chronological Audit Activity Stream (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-4">
          <div className="space-y-4 flex-1 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl">
                  <Activity className="w-4 h-4 animate-pulse" />
                </div>
                <h3 className="text-base font-bold text-white">Chronological Audit Log</h3>
              </div>

              {/* Log filter */}
              <select
                value={logActionFilter}
                onChange={(e) => setLogActionFilter(e.target.value)}
                className="bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1.5 text-[10px] text-slate-300 focus:border-amber-500 focus:outline-none font-mono uppercase"
                id="admin-log-filter"
              >
                <option value="ALL">All Actions</option>
                <option value="LOGIN">Logins</option>
                <option value="ADD_SAREE">Saree Adds</option>
                <option value="EDIT_SAREE">Saree Edits</option>
                <option value="DELETE_SAREE">Saree Deletes</option>
                <option value="IMPORT_BATCH">PDF Imports</option>
                <option value="REGISTER">Registrations</option>
                <option value="RESET_PASSWORD">Reset Passwords</option>
                <option value="EDIT_USER">Edit Users</option>
                <option value="DELETE_USER">Delete Users</option>
              </select>
            </div>

            {/* Audit Log Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search warehouse logs..."
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-850 rounded-lg pl-8 pr-3 py-2 text-[11px] text-slate-300 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                id="admin-log-search"
              />
            </div>

            {loadingLogs ? (
              <div className="py-24 text-center text-slate-500 font-mono text-xs flex-1 flex items-center justify-center">
                <div>
                  <RefreshCw className="w-4 h-4 animate-spin inline mr-2 text-amber-500" />
                  Streaming live audit activities...
                </div>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="py-24 text-center text-slate-500 text-xs flex-1 flex items-center justify-center border border-dashed border-slate-800 rounded-2xl bg-slate-950">
                No activity logs match your search.
              </div>
            ) : (
              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1.5 scrollbar flex-1" id="admin-log-stream">
                {filteredLogs.map((log) => (
                  <div 
                    key={log.id} 
                    className="p-3 rounded-xl bg-slate-950 border border-slate-850 hover:border-slate-800 transition-all text-xs space-y-1.5"
                    id={`log-item-${log.id}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-white truncate max-w-[100px]">{log.username}</span>
                        <span className="text-[10px] text-slate-600">•</span>
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold font-mono uppercase border ${getActionStyles(log.action)}`}>
                          {log.action}
                        </span>
                      </div>
                      <span className="text-[9px] text-slate-500 font-mono">
                        {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed font-sans">{log.details}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1 bg-slate-950 px-3 py-2 rounded-xl border border-slate-850">
            <Calendar className="w-3.5 h-3.5 text-amber-500" />
            <span>Today: {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </div>
      </div>

      {/* NATIVE ANDROID STUDIO PROJECT EXPORT SECTION */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950/40 border border-indigo-900/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6" id="android-export-section">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2 text-indigo-400 font-mono text-xs uppercase tracking-wider font-semibold">
              <DownloadCloud className="w-4 h-4 animate-bounce" />
              <span>Native Android Integration Hub</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Export Complete Android Studio Project</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-2xl">
              Download the fully-configured native Android Studio project. It features integrated 
              Capacitor bridging, web assets synced into local resources, barcode scanner, full camera support, and offline replication protocols ready to build your release APK!
            </p>
          </div>
          
          <a
            href={getApiUrl("/api/download-project")}
            className="flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white hover:text-slate-950 transition-all text-sm font-black uppercase shadow-lg shadow-indigo-500/20 active:scale-95 group self-start md:self-center shrink-0"
            id="admin-download-project-btn"
          >
            <Download className="w-5 h-5 group-hover:scale-110 transition-transform text-white" />
            <span>Download Project ZIP</span>
          </a>
        </div>

        <hr className="border-slate-800/80" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-400" id="android-studio-instructions">
          <div className="space-y-2 bg-slate-950/40 border border-slate-850 p-4 rounded-2xl">
            <div className="font-bold text-white flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-[10px] text-amber-500 font-mono">1</span>
              <span>1. Extract & Open Project</span>
            </div>
            <p className="leading-relaxed">
              Extract the downloaded <span className="text-indigo-400 font-mono">SareeSKUFinder-AndroidStudioProject.zip</span> archive. 
              Open <span className="font-semibold text-white">Android Studio</span> and select <span className="font-semibold text-white">"Open an Existing Project"</span>, 
              then select the extracted folder.
            </p>
          </div>

          <div className="space-y-2 bg-slate-950/40 border border-slate-850 p-4 rounded-2xl">
            <div className="font-bold text-white flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-[10px] text-amber-500 font-mono">2</span>
              <span>2. Gradle Synchronization</span>
            </div>
            <p className="leading-relaxed">
              Android Studio will automatically detect the Gradle files and download the required Android SDKs and build dependencies. 
              Ensure you are connected to the Internet and let the Gradle sync complete successfully.
            </p>
          </div>

          <div className="space-y-2 bg-slate-950/40 border border-slate-850 p-4 rounded-2xl">
            <div className="font-bold text-white flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-[10px] text-amber-500 font-mono">3</span>
              <span>3. Run / Build Release APK</span>
            </div>
            <p className="leading-relaxed">
              Connect an Android device or start an emulator. Go to <span className="font-semibold text-white">Build &gt; Build Bundle(s) / APK(s) &gt; Build APK(s)</span> to build 
              your distributable offline-first Saree SKU Finder APK!
            </p>
          </div>
        </div>
      </div>

      {/* Reset Password Modal */}
      {resetPasswordUserId && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn" id="reset-password-modal">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-2xl">
                <KeyRound className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Reset Password</h3>
                <p className="text-xs text-slate-400">Updating credentials for <span className="text-amber-400 font-mono font-bold">@{resetPasswordUsername}</span></p>
              </div>
            </div>

            {resetPasswordError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-900/50 text-red-300 flex items-start gap-2 text-xs">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{resetPasswordError}</div>
              </div>
            )}

            {resetPasswordSuccess && (
              <div className="p-3 rounded-xl bg-green-950/60 border border-green-900/50 text-green-300 flex items-start gap-2 text-xs">
                <CheckCircle className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{resetPasswordSuccess}</div>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-slate-400 block font-bold">New Password</label>
                <input
                  type="text"
                  placeholder="Enter new password"
                  value={resetPasswordValue}
                  onChange={(e) => setResetPasswordValue(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                  required
                  id="admin-reset-new-password"
                  disabled={isResetting || !!resetPasswordSuccess}
                  autoFocus
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setResetPasswordUserId(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-800 text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-950 transition-all uppercase"
                  disabled={isResetting}
                  id="admin-reset-cancel"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl transition-all text-xs uppercase flex items-center justify-center gap-1.5 shadow-md"
                  disabled={isResetting || !!resetPasswordSuccess}
                  id="admin-reset-submit"
                >
                  {isResetting ? "Updating..." : "Save Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Account Details Modal */}
      {editingUserId && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn" id="edit-user-modal">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-teal-500/10 border border-teal-500/20 text-teal-400 rounded-2xl">
                <Pencil className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Edit User Profile</h3>
                <p className="text-xs text-slate-400">Modify profile and authorization settings</p>
              </div>
            </div>

            {editError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-900/50 text-red-300 flex items-start gap-2 text-xs">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{editError}</div>
              </div>
            )}

            {editSuccess && (
              <div className="p-3 rounded-xl bg-green-950/60 border border-green-900/50 text-green-300 flex items-start gap-2 text-xs">
                <CheckCircle className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{editSuccess}</div>
              </div>
            )}

            <form onSubmit={handleEditUserSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-slate-400 block font-bold">Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Priyan Kumar"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                  required
                  id="admin-edit-fullname"
                  disabled={isSavingEdit || !!editSuccess}
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-slate-400 block font-bold">Username</label>
                <input
                  type="text"
                  placeholder="e.g. priyan_k"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-600 focus:border-amber-500 focus:outline-none font-mono disabled:opacity-50"
                  required
                  id="admin-edit-username"
                  disabled={isSavingEdit || !!editSuccess || editUsername === "admin"}
                />
                {editUsername === "admin" && (
                  <span className="text-[9px] text-slate-500 font-mono italic">Primary admin username cannot be changed.</span>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-slate-400 block font-bold">Role Access Level</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as "Staff" | "Admin")}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:border-amber-500 focus:outline-none font-mono disabled:opacity-50"
                  id="admin-edit-role"
                  disabled={isSavingEdit || !!editSuccess || editUsername === "admin"}
                >
                  <option value="Staff">Staff (Inventory Add/Scan)</option>
                  <option value="Admin">Admin (Full Control/Logs)</option>
                </select>
                {editUsername === "admin" && (
                  <span className="text-[9px] text-slate-500 font-mono italic">Primary admin must remain Admin.</span>
                )}
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUserId(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-800 text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-950 transition-all uppercase"
                  disabled={isSavingEdit}
                  id="admin-edit-cancel"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-extrabold rounded-xl transition-all text-xs uppercase flex items-center justify-center gap-1.5 shadow-md"
                  disabled={isSavingEdit || !!editSuccess}
                  id="admin-edit-submit"
                >
                  {isSavingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
