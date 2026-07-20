import React, { useState, useEffect } from "react";
import { Camera, BookOpen, FilePlus, Database, RefreshCw, Layers, LogOut, UserCheck, WifiOff, Shield, Download } from "lucide-react";
import Scanner from "./components/Scanner";
import CatalogueList from "./components/CatalogueList";
import Importer from "./components/Importer";
import LoginScreen from "./components/LoginScreen";
import AdminSystem from "./components/AdminSystem";
import { syncQueueToServer } from "./lib/syncEngine";
import { getApiUrl } from "./lib/api";

type Tab = "scan" | "catalogue" | "import" | "admin";

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("scan");
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [username, setUsername] = useState<string>("");
  const [fullName, setFullName] = useState<string>("");
  const [isInitializing, setIsInitializing] = useState(true);

  // Network & Sync States
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");

  const triggerRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  const runActiveSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setSyncMessage("Syncing database...");
    try {
      const res = await syncQueueToServer((msg) => setSyncMessage(msg));
      if (res.success && res.syncedCount > 0) {
        // Trigger React views to load the fresh database
        triggerRefresh();
      }
    } catch (e) {
      console.warn("Active sync process failed:", e);
    } finally {
      setIsSyncing(false);
      setSyncMessage("");
    }
  };

  // Check login session on mount & configure sync listeners
  useEffect(() => {
    const savedRole = localStorage.getItem("saree_sku_auth_role");
    const savedUsername = localStorage.getItem("saree_sku_auth_username");
    const savedFullName = localStorage.getItem("saree_sku_auth_fullname");
    const authTime = localStorage.getItem("saree_sku_auth_time");
    
    // Sessions last for 24 hours
    if (savedRole && authTime) {
      const isExpired = Date.now() - parseInt(authTime) > 24 * 60 * 60 * 1000;
      if (!isExpired) {
        setUserRole(savedRole);
        setUsername(savedUsername || "staff");
        setFullName(savedFullName || "Staff User");
      } else {
        // Expired
        localStorage.removeItem("saree_sku_auth_role");
        localStorage.removeItem("saree_sku_auth_username");
        localStorage.removeItem("saree_sku_auth_fullname");
        localStorage.removeItem("saree_sku_auth_time");
      }
    }
    setIsInitializing(false);

    // Online/Offline handlers
    const handleOnline = () => {
      setIsOnline(true);
      runActiveSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Initial background sync run
    if (navigator.onLine) {
      runActiveSync();
    }

    // Background automatic poll interval (every 15 seconds) to catch up other devices
    const syncInterval = setInterval(() => {
      if (navigator.onLine) {
        runActiveSync();
        triggerRefresh(); // Automatically pull latest catalogue for user
      }
    }, 15000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(syncInterval);
    };
  }, []);

  const handleLogout = () => {
    const confirmLogout = window.confirm("Are you sure you want to lock the Saree SKU Finder terminal?");
    if (!confirmLogout) return;
    
    localStorage.removeItem("saree_sku_auth_role");
    localStorage.removeItem("saree_sku_auth_username");
    localStorage.removeItem("saree_sku_auth_fullname");
    localStorage.removeItem("saree_sku_auth_time");
    setUserRole(null);
    setUsername("");
    setFullName("");
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 font-mono text-xs">
        <RefreshCw className="w-5 h-5 animate-spin text-amber-500 mr-2" />
        Securing terminal...
      </div>
    );
  }

  // Render Login screen if not authenticated
  if (!userRole) {
    return (
      <LoginScreen 
        onLoginSuccess={(role, uname, fname) => {
          setUserRole(role);
          setUsername(uname);
          setFullName(fname);
        }} 
      />
    );
  }

  const isAdmin = userRole === "Admin" || userRole === "Administrator";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col justify-between" id="app-wrapper">
      {/* Top Application Header */}
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 shadow-lg px-4 py-4" id="app-header">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl text-slate-950 shadow-md">
              <Layers className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-xl font-bold font-display tracking-tight text-white flex items-center gap-1.5">
                Saree SKU Finder
              </h1>
              <p className="text-[10px] text-slate-400 font-mono tracking-wider font-semibold uppercase">
                Warehouse Inventory Assistant
              </p>
            </div>
          </div>

          {/* Quick status pill & logout */}
          <div className="flex items-center gap-3">
            {/* Sync / Online Status Pill */}
            {isSyncing ? (
              <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-950/40 border border-amber-800/60 rounded-full text-[10px] text-amber-400 font-mono animate-pulse">
                <RefreshCw className="w-3 h-3 animate-spin text-amber-400" />
                <span className="hidden sm:inline">Syncing...</span>
              </div>
            ) : isOnline ? (
              <div className="flex items-center gap-1.5 px-3 py-1 bg-green-950/40 border border-green-800/60 rounded-full text-[10px] text-green-400 font-mono flex items-center">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 mr-1 animate-pulse" />
                <span className="hidden sm:inline">Cloud Synced</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-1 bg-red-950/40 border border-red-800/60 rounded-full text-[10px] text-red-400 font-mono flex items-center">
                <WifiOff className="w-3 h-3 text-red-500 mr-1" />
                <span>Offline Mode</span>
              </div>
            )}

            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-slate-950 border border-slate-800/80 rounded-full text-[10px] text-slate-300 font-mono" title={fullName}>
              <UserCheck className="w-3 h-3 text-amber-400" />
              <span>{userRole.toUpperCase()}: {username.toUpperCase()}</span>
            </div>
            <a
              href={getApiUrl("/api/download-project")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-[0_0_12px_rgba(79,70,229,0.35)] hover:shadow-[0_0_18px_rgba(79,70,229,0.5)] border border-indigo-500/30 active:scale-95 group"
              title="Download Complete Android Studio & React Project ZIP"
              id="export-project-btn"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Export Project</span>
            </a>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/80 border border-red-900/40 text-red-300 text-xs font-semibold transition-all"
              title="Lock Terminal"
              id="logout-btn"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Dynamic Viewport */}
      <main className="flex-1 pb-24 md:pb-8">
        <div className="max-w-5xl mx-auto">
          {activeTab === "scan" && <Scanner />}
          {activeTab === "catalogue" && <CatalogueList refreshTrigger={refreshTrigger} />}
          {activeTab === "import" && <Importer onImportSuccess={triggerRefresh} />}
          {activeTab === "admin" && isAdmin && <AdminSystem />}
        </div>
      </main>

      {/* Bottom Android-Style Navigation Rail */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-slate-900 border-t border-slate-800 shadow-2xl px-2 py-2 md:py-3" id="app-bottom-nav">
        <div className="max-w-xl mx-auto flex items-center justify-around">
          {/* Scan Tab Button */}
          <button
            onClick={() => setActiveTab("scan")}
            className={`flex flex-col items-center gap-1 py-1 px-4 rounded-xl transition-all ${
              activeTab === "scan"
                ? "text-amber-400 scale-105 font-bold"
                : "text-slate-500 hover:text-slate-300"
            }`}
            id="nav-btn-scan"
          >
            <Camera className={`w-5.5 h-5.5 ${activeTab === "scan" ? "stroke-[2.5]" : "stroke-[2]"}`} />
            <span className="text-[10px] tracking-wider uppercase font-mono">Scan Saree</span>
          </button>

          {/* Catalogue Tab Button */}
          <button
            onClick={() => setActiveTab("catalogue")}
            className={`flex flex-col items-center gap-1 py-1 px-4 rounded-xl transition-all ${
              activeTab === "catalogue"
                ? "text-amber-400 scale-105 font-bold"
                : "text-slate-500 hover:text-slate-300"
            }`}
            id="nav-btn-catalogue"
          >
            <Database className={`w-5.5 h-5.5 ${activeTab === "catalogue" ? "stroke-[2.5]" : "stroke-[2]"}`} />
            <span className="text-[10px] tracking-wider uppercase font-mono">Catalogue</span>
          </button>

          {/* Import / Add Tab Button */}
          <button
            onClick={() => setActiveTab("import")}
            className={`flex flex-col items-center gap-1 py-1 px-4 rounded-xl transition-all ${
              activeTab === "import"
                ? "text-amber-400 scale-105 font-bold"
                : "text-slate-500 hover:text-slate-300"
            }`}
            id="nav-btn-import"
          >
            <FilePlus className={`w-5.5 h-5.5 ${activeTab === "import" ? "stroke-[2.5]" : "stroke-[2]"}`} />
            <span className="text-[10px] tracking-wider uppercase font-mono">Import PDF</span>
          </button>

          {/* Admin Control Panel Button (Only visible to Admin role) */}
          {isAdmin && (
            <button
              onClick={() => setActiveTab("admin")}
              className={`flex flex-col items-center gap-1 py-1 px-4 rounded-xl transition-all ${
                activeTab === "admin"
                  ? "text-amber-400 scale-105 font-bold"
                  : "text-slate-500 hover:text-slate-300"
              }`}
              id="nav-btn-admin"
            >
              <Shield className={`w-5.5 h-5.5 ${activeTab === "admin" ? "stroke-[2.5]" : "stroke-[2]"}`} />
              <span className="text-[10px] tracking-wider uppercase font-mono">Admin Panel</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
