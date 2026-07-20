import React, { useState } from "react";
import { Lock, ShieldAlert, KeyRound, User, ChevronRight, Layers, UserPlus, Info, CheckCircle2 } from "lucide-react";
import { getApiUrl } from "../lib/api";

interface LoginScreenProps {
  onLoginSuccess: (userRole: string, username: string, fullName: string) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"Staff" | "Admin">("Staff");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Offline fallback credentials
  const OFFLINE_STAFF_USER = "staff";
  const OFFLINE_STAFF_PASS = "staff123";
  const OFFLINE_ADMIN_USER = "admin";
  const OFFLINE_ADMIN_PASS = "admin123";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const isOnline = navigator.onLine;

    if (mode === "login") {
      if (isOnline) {
        try {
          const response = await fetch(getApiUrl("/api/auth/login"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password }),
          });

          const res = await response.json();
          if (res.success) {
            localStorage.setItem("saree_sku_auth_role", res.user.role);
            localStorage.setItem("saree_sku_auth_username", res.user.username);
            localStorage.setItem("saree_sku_auth_fullname", res.user.fullName);
            localStorage.setItem("saree_sku_auth_time", Date.now().toString());

            setSuccess(`Authentication successful. Welcoming ${res.user.fullName}!`);
            setTimeout(() => {
              onLoginSuccess(res.user.role, res.user.username, res.user.fullName);
            }, 800);
          } else {
            throw new Error(res.error || "Failed to log in");
          }
        } catch (err: any) {
          setError(err.message || "Invalid credentials or server connection issue.");
          setLoading(false);
        }
      } else {
        // Offline login logic
        setTimeout(() => {
          const cleanUser = username.trim().toLowerCase();
          const cleanPass = password.trim();

          if (cleanUser === OFFLINE_ADMIN_USER && cleanPass === OFFLINE_ADMIN_PASS) {
            localStorage.setItem("saree_sku_auth_role", "Admin");
            localStorage.setItem("saree_sku_auth_username", OFFLINE_ADMIN_USER);
            localStorage.setItem("saree_sku_auth_fullname", "Admin (Offline)");
            localStorage.setItem("saree_sku_auth_time", Date.now().toString());
            onLoginSuccess("Admin", OFFLINE_ADMIN_USER, "Admin (Offline)");
          } else if (cleanUser === OFFLINE_STAFF_USER && cleanPass === OFFLINE_STAFF_PASS) {
            localStorage.setItem("saree_sku_auth_role", "Staff");
            localStorage.setItem("saree_sku_auth_username", OFFLINE_STAFF_USER);
            localStorage.setItem("saree_sku_auth_fullname", "Staff (Offline)");
            localStorage.setItem("saree_sku_auth_time", Date.now().toString());
            onLoginSuccess("Staff", OFFLINE_STAFF_USER, "Staff (Offline)");
          } else {
            setError("Offline Mode: Invalid username/password. Connect to internet or use: admin / admin123");
            setLoading(false);
          }
        }, 600);
      }
    } else {
      // Register account mode
      if (!isOnline) {
        setError("You must be online to register new shared warehouse accounts. Please check your internet connection.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(getApiUrl("/api/auth/register"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: username.trim().toLowerCase(),
            password: password.trim(),
            fullName: fullName.trim(),
            role,
          }),
        });

        const res = await response.json();
        if (res.success) {
          setSuccess(`Account registered successfully! Logging you in as ${res.user.fullName}...`);
          
          localStorage.setItem("saree_sku_auth_role", res.user.role);
          localStorage.setItem("saree_sku_auth_username", res.user.username);
          localStorage.setItem("saree_sku_auth_fullname", res.user.fullName);
          localStorage.setItem("saree_sku_auth_time", Date.now().toString());

          setTimeout(() => {
            onLoginSuccess(res.user.role, res.user.username, res.user.fullName);
          }, 1200);
        } else {
          throw new Error(res.error || "Failed to create account");
        }
      } catch (err: any) {
        setError(err.message || "Failed to register. Please try another username.");
        setLoading(false);
      }
    }
  };

  const handleAutofill = (type: "admin" | "staff") => {
    if (type === "admin") {
      setUsername(OFFLINE_ADMIN_USER);
      setPassword(OFFLINE_ADMIN_PASS);
    } else {
      setUsername(OFFLINE_STAFF_USER);
      setPassword(OFFLINE_STAFF_PASS);
    }
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden" id="login-container">
      {/* Decorative ambient elements */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-amber-500/10 rounded-full filter blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-60 h-60 bg-orange-600/5 rounded-full filter blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md bg-slate-900 border border-slate-800/80 rounded-3xl p-8 shadow-2xl relative z-10 animate-fadeIn" id="login-card">
        {/* Header Title */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="p-3 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl text-slate-950 shadow-lg mb-4">
            <Layers className="w-8 h-8 stroke-[2.5]" />
          </div>
          <h1 className="text-2xl font-extrabold font-display text-white tracking-tight">Saree SKU Finder</h1>
          <p className="text-xs text-slate-400 font-mono tracking-wider font-semibold uppercase mt-1">
            Warehouse Inventory Access Control
          </p>
        </div>

        {/* Action tabs: Sign In vs Create Account */}
        <div className="flex border-b border-slate-800 mb-6 bg-slate-950 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => { setMode("login"); setError(null); setSuccess(null); }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold tracking-wide transition-all uppercase flex items-center justify-center gap-1.5 ${
              mode === "login"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
            id="login-tab-signin"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => { setMode("register"); setError(null); setSuccess(null); }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold tracking-wide transition-all uppercase flex items-center justify-center gap-1.5 ${
              mode === "register"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
            id="login-tab-register"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Account</span>
          </button>
        </div>

        {/* Error Feedback */}
        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-950/60 border border-red-900/50 text-red-300 flex items-start gap-2.5 text-xs animate-fadeIn" id="login-error">
            <ShieldAlert className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <div className="flex-1 leading-relaxed">{error}</div>
          </div>
        )}

        {/* Success Feedback */}
        {success && (
          <div className="mb-5 p-3.5 rounded-xl bg-green-950/60 border border-green-900/50 text-green-300 flex items-start gap-2.5 text-xs animate-fadeIn" id="login-success">
            <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5 animate-bounce" />
            <div className="flex-1 leading-relaxed">{success}</div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div className="space-y-1.5">
              <label className="text-xs text-amber-400 font-mono font-bold uppercase tracking-wider block">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="e.g. Priyan Kumar"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                  required
                  disabled={loading}
                  id="reg-input-fullname"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs text-amber-400 font-mono font-bold uppercase tracking-wider block">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-950 border border-slate-850 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:border-amber-500 focus:outline-none font-mono"
                required
                disabled={loading}
                id="login-input-username"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-amber-400 font-mono font-bold uppercase tracking-wider block">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-850 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                required
                disabled={loading}
                id="login-input-password"
              />
            </div>
          </div>

          {mode === "register" && (
            <div className="space-y-1.5">
              <label className="text-xs text-amber-400 font-mono font-bold uppercase tracking-wider block">
                Access Level / Role
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole("Staff")}
                  className={`py-2.5 rounded-xl border text-xs font-bold transition-all ${
                    role === "Staff"
                      ? "bg-slate-950 border-amber-500 text-amber-400"
                      : "bg-slate-950 border-slate-850 text-slate-400 hover:text-slate-200"
                  }`}
                  id="reg-role-staff"
                >
                  Staff Clerk
                </button>
                <button
                  type="button"
                  onClick={() => setRole("Admin")}
                  className={`py-2.5 rounded-xl border text-xs font-bold transition-all ${
                    role === "Admin"
                      ? "bg-slate-950 border-amber-500 text-amber-400"
                      : "bg-slate-950 border-slate-850 text-slate-400 hover:text-slate-200"
                  }`}
                  id="reg-role-admin"
                >
                  System Admin
                </button>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 transition-all text-slate-950 font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 text-sm mt-6 uppercase"
            id="login-submit-btn"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-slate-950" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>{mode === "login" ? "Verifying..." : "Creating Account..."}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <span>{mode === "login" ? "Unlock Terminal" : "Register & Unlock"}</span>
                <ChevronRight className="w-4 h-4" />
              </span>
            )}
          </button>
        </form>

        {/* Demo Accounts Panel */}
        <div className="mt-6 pt-5 border-t border-slate-800/60 text-center">
          <p className="text-[11px] text-slate-500 leading-relaxed mb-3 flex items-center justify-center gap-1">
            <Info className="w-3.5 h-3.5 text-slate-600" />
            <span>Sandbox system testing logins:</span>
          </p>
          <div className="flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => handleAutofill("admin")}
              className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-850 text-slate-400 hover:text-amber-400 transition-colors text-[10px] font-bold font-mono border border-slate-800 uppercase"
              id="fill-admin-btn"
            >
              Fill Admin
            </button>
            <button
              type="button"
              onClick={() => handleAutofill("staff")}
              className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-850 text-slate-400 hover:text-amber-400 transition-colors text-[10px] font-bold font-mono border border-slate-800 uppercase"
              id="fill-staff-btn"
            >
              Fill Staff
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 text-[10px] text-slate-600 font-mono tracking-widest uppercase">
        Saree SKU Finder v2.0.0 • Multi-Device Auth Layer
      </div>
    </div>
  );
}
