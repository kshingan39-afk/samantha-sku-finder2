import React, { useState, useEffect } from "react";
import { Search, Edit2, Trash2, Calendar, Check, X, RefreshCw, AlertCircle, Eye, Tag, WifiOff, CloudLightning } from "lucide-react";
import { Saree } from "../types";
import ImageViewer from "./ImageViewer";
import { getOfflineSarees, setOfflineSarees, addToSyncQueue, getSyncQueue } from "../lib/syncEngine";
import { getApiUrl } from "../lib/api";

interface CatalogueListProps {
  refreshTrigger: number;
}

export default function CatalogueList({ refreshTrigger }: CatalogueListProps) {
  const [sarees, setSarees] = useState<Saree[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [editingSareeId, setEditingSareeId] = useState<string | null>(null);
  const [editingSku, setEditingSku] = useState("");
  const [activeViewerImage, setActiveViewerImage] = useState<{ url: string; sku: string } | null>(null);
  const [pendingQueueLength, setPendingQueueLength] = useState(0);

  // Status updates
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Fetch sarees from backend with fallback
  const fetchSarees = async () => {
    setLoading(true);
    setError(null);
    setPendingQueueLength(getSyncQueue().length);
    
    try {
      const isDeviceOnline = navigator.onLine;
      if (isDeviceOnline) {
        const response = await fetch(getApiUrl(`/api/sarees?search=${encodeURIComponent(search)}`));
        const res = await response.json();
        if (res.success) {
          setSarees(res.sarees);
          // If search is empty, update the offline cache
          if (!search) {
            setOfflineSarees(res.sarees);
          }
        } else {
          throw new Error(res.error || "Failed to load sarees");
        }
      } else {
        // Fallback to offline cache
        let cached = getOfflineSarees();
        if (search) {
          cached = cached.filter((s) => s.sku.toLowerCase().includes(search.toLowerCase()));
        }
        setSarees(cached);
        setError("Device is currently offline. Viewing locally cached catalogue.");
      }
    } catch (err: any) {
      console.warn("Fetch failed, falling back to cache:", err);
      let cached = getOfflineSarees();
      if (search) {
        cached = cached.filter((s) => s.sku.toLowerCase().includes(search.toLowerCase()));
      }
      setSarees(cached);
      setError("Unable to reach cloud server. Displaying cached offline catalogue.");
    } finally {
      setLoading(false);
    }
  };

  // Run search fetch
  useEffect(() => {
    fetchSarees();
  }, [search, refreshTrigger]);

  const handleEditStart = (saree: Saree) => {
    setEditingSareeId(saree.id);
    setEditingSku(saree.sku);
  };

  const handleEditCancel = () => {
    setEditingSareeId(null);
    setEditingSku("");
  };

  const handleEditSave = async (id: string) => {
    if (!editingSku.trim()) return;
    const cleanSku = editingSku.trim().toUpperCase();

    try {
      const isDeviceOnline = navigator.onLine;
      if (isDeviceOnline) {
        const response = await fetch(getApiUrl(`/api/sarees/${id}`), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sku: cleanSku }),
        });
        const res = await response.json();
        if (res.success) {
          setSuccess("SKU updated successfully on cloud!");
          setEditingSareeId(null);
          fetchSarees();
          setTimeout(() => setSuccess(null), 3000);
        } else {
          throw new Error(res.error || "Failed to update SKU");
        }
      } else {
        // Offline flow: Add edit action to sync queue
        addToSyncQueue({
          type: "EDIT",
          targetId: id,
          sku: cleanSku,
        });

        // Apply immediately to local cache so user experience is smooth
        const cached = getOfflineSarees();
        const updated = cached.map((s) => (s.id === id ? { ...s, sku: cleanSku } : s));
        setOfflineSarees(updated);

        setSuccess("Offline Mode: Saree edit saved locally. Will sync automatically once online!");
        setEditingSareeId(null);
        fetchSarees();
        setTimeout(() => setSuccess(null), 4000);
      }
    } catch (err: any) {
      setError(err.message || "Failed to update Saree SKU.");
      setTimeout(() => setError(null), 4000);
    }
  };

  const handleDelete = async (id: string, sku: string) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete Saree SKU: ${sku}? This cannot be undone.`);
    if (!confirmDelete) return;

    try {
      const isDeviceOnline = navigator.onLine;
      if (isDeviceOnline) {
        const response = await fetch(getApiUrl(`/api/sarees/${id}`), {
          method: "DELETE",
        });
        const res = await response.json();
        if (res.success) {
          setSuccess(`Successfully deleted Saree SKU: ${sku} from cloud`);
          fetchSarees();
          setTimeout(() => setSuccess(null), 3000);
        } else {
          throw new Error(res.error || "Failed to delete Saree");
        }
      } else {
        // Offline flow: Add delete action to sync queue
        addToSyncQueue({
          type: "DELETE",
          targetId: id,
        });

        // Apply immediately to local cache so user experience is smooth
        const cached = getOfflineSarees();
        const updated = cached.filter((s) => s.id !== id);
        setOfflineSarees(updated);

        setSuccess(`Offline Mode: Deletion of ${sku} saved locally. Will sync automatically once online!`);
        fetchSarees();
        setTimeout(() => setSuccess(null), 4000);
      }
    } catch (err: any) {
      setError(err.message || "Failed to delete Saree.");
      setTimeout(() => setError(null), 4000);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6" id="catalogue-tab-container">
      {/* Header Info */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display text-white mb-1">
            Warehouse Saree Catalogue
          </h2>
          <p className="text-sm text-slate-400">
            Browse, search, edit, or delete saree items stored in the offline-capable warehouse database.
          </p>
        </div>
        <div className="text-xs bg-slate-900 border border-slate-800 rounded-full py-1.5 px-3 text-slate-400 self-start font-mono flex items-center gap-1.5 shrink-0">
          <Tag className="w-3.5 h-3.5 text-amber-500" />
          <span>Total Saved: <strong>{sarees.length}</strong> sarees</span>
        </div>
      </div>

      {/* Search Input and Refresh Button */}
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search catalogue by SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none font-mono"
            id="catalogue-search-input"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3.5 top-3.5 p-0.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={fetchSarees}
          className="p-3 bg-slate-900 border border-slate-800 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-amber-400 transition-colors"
          title="Refresh Catalogue"
          id="catalogue-refresh-btn"
        >
          <RefreshCw className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Notifications */}
      {pendingQueueLength > 0 && (
        <div className="mb-6 p-4 rounded-xl bg-amber-950/40 border border-amber-800/40 text-amber-300 flex items-center gap-3 text-sm animate-fadeIn">
          <CloudLightning className="w-5 h-5 text-amber-500 animate-pulse shrink-0" />
          <div>
            <strong>{pendingQueueLength} pending updates saved locally.</strong> They will sync automatically to other warehouse devices once an internet connection is active.
          </div>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800/50 text-red-300 flex items-start gap-3 text-sm animate-fadeIn">
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 rounded-lg bg-green-950/40 border border-green-800/40 text-green-300 text-sm">
          {success}
        </div>
      )}

      {/* Loader/Empty States */}
      {loading && sarees.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-500 gap-3" id="catalogue-loading-state">
          <RefreshCw className="w-8 h-8 animate-spin text-amber-500" />
          <p className="text-sm font-mono">Querying catalogue database...</p>
        </div>
      ) : sarees.length === 0 ? (
        <div className="py-20 text-center border-2 border-dashed border-slate-800/50 rounded-2xl p-6 bg-slate-900/10" id="catalogue-empty-state">
          <Tag className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-300 font-display mb-1">No Sarees Found</h3>
          <p className="text-sm text-slate-500 max-w-sm mx-auto leading-relaxed">
            {search
              ? "No catalog items matched that SKU query. Try adjusting your search."
              : "The warehouse database is empty. Go to the Importer tab to upload PDF catalogs or add individual sarees."}
          </p>
        </div>
      ) : (
        /* Catalogue Grid */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6" id="catalogue-saree-grid">
          {sarees.map((s) => {
            const isEditing = editingSareeId === s.id;
            const itemImageUrl = s.isOfflineTemp
              ? (localStorage.getItem(`offline_img_${s.id}`) || "")
              : getApiUrl(`/api/images/${s.imageName}`);

            return (
              <div
                key={s.id}
                className="group border border-slate-800 hover:border-slate-700 rounded-xl overflow-hidden bg-slate-900 flex flex-col justify-between transition-all hover:shadow-xl hover:scale-[1.01]"
              >
                {/* Image Section */}
                <div className="relative h-48 bg-slate-950 overflow-hidden border-b border-slate-800/50 group-hover:opacity-95">
                  <img
                    src={itemImageUrl}
                    alt={s.sku}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                  {/* Floating Click to View Layer */}
                  <div
                    onClick={() => setActiveViewerImage({ url: itemImageUrl, sku: s.sku })}
                    className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity duration-200"
                  >
                    <div className="p-2.5 bg-slate-900/90 border border-slate-700/50 rounded-full text-amber-400 flex items-center gap-1.5 shadow-md">
                      <Eye className="w-4 h-4" />
                      <span className="text-xs font-semibold text-white">Full View</span>
                    </div>
                  </div>

                  {/* Similarity Tags / Metadata Overlays */}
                  {s.metadata?.style && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-900/80 border border-slate-800 text-[10px] text-amber-400 font-mono tracking-wider uppercase font-semibold select-none backdrop-blur-sm">
                      {s.metadata.style}
                    </span>
                  )}
                </div>

                {/* Info / Editing Area */}
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    {isEditing ? (
                      <div className="space-y-2 mb-3">
                        <input
                          type="text"
                          value={editingSku}
                          onChange={(e) => setEditingSku(e.target.value)}
                          className="w-full bg-slate-950 border border-amber-500/50 rounded px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none uppercase"
                          autoFocus
                        />
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={handleEditCancel}
                            className="p-1 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleEditSave(s.id)}
                            className="p-1 px-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mb-2">
                        <h4 className="text-sm font-bold text-white font-mono tracking-wide truncate" title={s.sku}>
                          {s.sku}
                        </h4>
                        {s.metadata?.description && (
                          <p className="text-[11px] text-slate-400 leading-snug mt-1 line-clamp-2" title={s.metadata.description}>
                            {s.metadata.description}
                          </p>
                        )}
                        {/* Dominant Colors Badge list */}
                        {s.metadata?.colors && s.metadata.colors.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {s.metadata.colors.map((col, idx) => (
                              <span
                                key={idx}
                                className="text-[9px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-mono border border-slate-700/50"
                              >
                                {col}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions & Timestamp row */}
                  <div className="flex items-center justify-between border-t border-slate-800/60 pt-3 mt-2">
                    <span className="text-[9px] text-slate-500 font-mono flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(s.createdAt).toLocaleDateString()}
                      {s.isOfflineTemp && (
                        <span className="ml-1 text-[8px] bg-amber-500/20 text-amber-300 px-1 py-0.5 rounded border border-amber-500/30 flex items-center gap-0.5 animate-pulse">
                          <CloudLightning className="w-2.5 h-2.5 shrink-0 text-amber-400" />
                          <span>Sync Pending</span>
                        </span>
                      )}
                    </span>

                    {!isEditing && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleEditStart(s)}
                          className="p-1.5 text-slate-400 hover:text-amber-400 hover:bg-slate-800/50 rounded transition-colors"
                          title="Edit SKU"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(s.id, s.sku)}
                          className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800/50 rounded transition-colors"
                          title="Delete Saree"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ZOOMABLE FULL SCREEN VIEWER */}
      {activeViewerImage && (
        <ImageViewer
          imageUrl={activeViewerImage.url}
          sku={activeViewerImage.sku}
          onClose={() => setActiveViewerImage(null)}
        />
      )}
    </div>
  );
}
