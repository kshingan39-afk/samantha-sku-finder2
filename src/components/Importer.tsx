import React, { useState, useRef, useEffect } from "react";
import { Upload, FileText, Check, Plus, AlertCircle, Edit2, Trash2, ArrowRight, Sparkles, Loader2, WifiOff } from "lucide-react";
import { CropCandidate, Saree } from "../types";
import { getOfflineSarees, setOfflineSarees, addToSyncQueue } from "../lib/syncEngine";
import { getApiUrl } from "../lib/api";

// Utility: Appends a high-quality solid banner with an amber border and bold SKU name directly to the bottom of the image
const addSkuTextToImage = (imageBase64: string, sku: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = imageBase64;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(imageBase64);
        return;
      }
      const width = img.naturalWidth || img.width || 600;
      const height = img.naturalHeight || img.height || 800;

      // Add a stylish black banner at the bottom of the image
      const bannerHeight = Math.max(50, Math.floor(height * 0.15)); // 15% height, minimum 50px
      canvas.width = width;
      canvas.height = height + bannerHeight;

      // Background fill
      ctx.fillStyle = "#020617"; // slate-950 dark background
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw original image
      ctx.drawImage(img, 0, 0, width, height);

      // Draw bottom banner solid background
      ctx.fillStyle = "#0f172a"; // slate-900
      ctx.fillRect(0, height, width, bannerHeight);

      // Draw top golden/amber border for the banner
      ctx.fillStyle = "#f59e0b"; // amber-500
      ctx.fillRect(0, height, width, Math.max(3, Math.floor(bannerHeight * 0.08)));

      // Draw Saree SKU text
      const fontSize = Math.max(14, Math.floor(bannerHeight * 0.4));
      ctx.font = `bold ${fontSize}px "JetBrains Mono", Courier, monospace`;
      ctx.fillStyle = "#f8fafc"; // slate-50 (near white)
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const textX = width / 2;
      const textY = height + (bannerHeight / 2) + Math.max(1, Math.floor(bannerHeight * 0.04));

      ctx.fillText(sku.toUpperCase(), textX, textY);

      resolve(canvas.toDataURL("image/jpeg", 0.95));
    };
    img.onerror = () => {
      resolve(imageBase64);
    };
  });
};

interface ImporterProps {
  onImportSuccess: () => void;
}

export default function Importer({ onImportSuccess }: ImporterProps) {
  const [activeTab, setActiveTab] = useState<"pdf" | "manual">("pdf");
  
  // Existing SKU state to prevent duplicates
  const [existingSkus, setExistingSkus] = useState<string[]>([]);

  // Fetch all existing SKUs from offline cache and online API
  const fetchExistingSkus = async () => {
    try {
      const offline = getOfflineSarees().map((s) => s.sku.trim().toUpperCase());
      let online: string[] = [];
      if (navigator.onLine) {
        const res = await fetch(getApiUrl("/api/sarees"));
        const data = await res.json();
        if (data.success && Array.isArray(data.sarees)) {
          online = data.sarees.map((s: Saree) => s.sku.trim().toUpperCase());
        }
      }
      const merged = Array.from(new Set([...offline, ...online]));
      setExistingSkus(merged);
    } catch (e) {
      console.error("Failed to fetch existing SKUs for duplicate check", e);
    }
  };

  useEffect(() => {
    fetchExistingSkus();
  }, []);

  // Global loading states
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  // --- MANUAL ADD STATE ---
  const [manualSku, setManualSku] = useState("");
  const [manualImage, setManualImage] = useState<string | null>(null); // base64
  const manualFileRef = useRef<HTMLInputElement>(null);

  // --- DUPLICATE SKU RESOLUTION STATE ---
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [pendingSku, setPendingSku] = useState("");
  const [duplicateBatchModalOpen, setDuplicateBatchModalOpen] = useState(false);
  const [pendingBatchCandidates, setPendingBatchCandidates] = useState<CropCandidate[]>([]);
  const [duplicateBatchSkus, setDuplicateBatchSkus] = useState<string[]>([]);

  // --- PDF IMPORT STATE ---
  const [pdfPages, setPdfPages] = useState<string[]>([]); // data URLs of rendered page previews
  const [selectedPageIndex, setSelectedPageIndex] = useState<number | null>(null);
  const [pdfFileName, setPdfFileName] = useState("");
  const pdfFileRef = useRef<HTMLInputElement>(null);
  const pageCanvasesRef = useRef<HTMLCanvasElement[]>([]);
  const activeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Crops extracted from PDF Page
  const [cropCandidates, setCropCandidates] = useState<CropCandidate[]>([]);

  // Trigger Notification helper
  const showNotification = (type: "success" | "error" | "warning", message: string) => {
    if (type === "success") {
      setSuccess(message);
      setError(null);
      setWarning(null);
      setTimeout(() => setSuccess(null), 5000);
    } else if (type === "warning") {
      setWarning(message);
      setSuccess(null);
      setError(null);
    } else {
      setError(message);
      setSuccess(null);
      setWarning(null);
      setTimeout(() => setError(null), 5000);
    }
  };

  // ==================== MANUAL ADD HANDLERS ====================
  const handleManualImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setManualImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleManualSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSku = manualSku.toUpperCase().trim();
    if (!cleanSku) {
      showNotification("error", "Please enter a SKU.");
      return;
    }
    if (!manualImage) {
      showNotification("error", "Please upload a saree photo.");
      return;
    }

    // Check for duplicates
    if (existingSkus.includes(cleanSku)) {
      setPendingSku(cleanSku);
      setDuplicateModalOpen(true);
      return;
    }

    await executeManualSave(cleanSku, false);
  };

  const executeManualSave = async (cleanSku: string, updateExisting: boolean) => {
    setDuplicateModalOpen(false);
    setLoading(true);
    setStatusText("Rendering SKU label onto saree image...");

    try {
      // Draw the bottom SKU name label onto the image
      const imageWithSku = await addSkuTextToImage(manualImage!, cleanSku);

      const isDeviceOnline = navigator.onLine;

      if (isDeviceOnline) {
        setStatusText("Indexing saree and extracting visual features...");

        const response = await fetch(getApiUrl("/api/sarees/add"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku: cleanSku,
            imageBase64: imageWithSku,
            updateExisting,
          }),
        });

        const res = await response.json();
        if (res.success) {
          showNotification("success", updateExisting ? `Successfully updated Saree SKU: ${res.saree.sku}` : `Successfully added Saree SKU: ${res.saree.sku}`);
          setManualSku("");
          setManualImage(null);
          if (!existingSkus.includes(cleanSku)) {
            setExistingSkus((prev) => [...prev, cleanSku]);
          }
          if (manualFileRef.current) manualFileRef.current.value = "";
          onImportSuccess();
        } else {
          throw new Error(res.error || "Failed to save Saree.");
        }
      } else {
        // Offline mode manual save
        addToSyncQueue({
          type: "ADD",
          sku: cleanSku,
          imageBase64: imageWithSku,
          updateExisting,
        });

        // Insert immediately into local cached sarees
        const cached = getOfflineSarees();
        const now = Date.now();
        const offlineId = `offline_${now}`;

        let updatedCached = cached;
        if (updateExisting) {
          updatedCached = cached.filter((s) => s.sku.trim().toUpperCase() !== cleanSku);
        }

        updatedCached.unshift({
          id: offlineId,
          sku: cleanSku,
          imageName: "", // Safe fallback
          createdAt: now,
          metadata: { colors: [], style: "Saree", description: "Offline manual entry (sync pending)" },
          isOfflineTemp: true,
        });

        // Cache raw image data locally for rendering offline catalogue items
        try {
          localStorage.setItem(`offline_img_${offlineId}`, imageWithSku);
        } catch (e) {
          console.warn("Storage quota filled. Local thumbnail fallback disabled.", e);
        }
        setOfflineSarees(updatedCached);
        if (!existingSkus.includes(cleanSku)) {
          setExistingSkus((prev) => [...prev, cleanSku]);
        }

        showNotification("success", updateExisting ? `Offline Mode: SKU ${cleanSku} updated and queued for sync!` : `Offline Mode: SKU ${cleanSku} queued for sync!`);
        setManualSku("");
        setManualImage(null);
        if (manualFileRef.current) manualFileRef.current.value = "";
        onImportSuccess();
      }
    } catch (err: any) {
      showNotification("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const processAllPdfPagesDirectly = async (renderedPages: string[], canvases: HTMLCanvasElement[]) => {
    setLoading(true);
    setStatusText("Analyzing catalogue PDF and segmenting all pages...");
    const allParsedCandidates: CropCandidate[] = [];
    
    try {
      // Refresh existing SKUs first for perfect accuracy
      let currentExisting = existingSkus;
      try {
        const offline = getOfflineSarees().map((s) => s.sku.trim().toUpperCase());
        let online: string[] = [];
        if (navigator.onLine) {
          const res = await fetch(getApiUrl("/api/sarees"));
          const data = await res.json();
          if (data.success && Array.isArray(data.sarees)) {
            online = data.sarees.map((s: Saree) => s.sku.trim().toUpperCase());
          }
        }
        currentExisting = Array.from(new Set([...offline, ...online]));
        setExistingSkus(currentExisting);
      } catch (e) {
        console.error("Failed to refresh existing SKUs", e);
      }

      for (let i = 0; i < renderedPages.length; i++) {
        setStatusText(`Extracting sarees & SKUs from page ${i + 1} of ${renderedPages.length}... (Found ${allParsedCandidates.length} sarees so far)`);
        
        const pageImageBase64 = renderedPages[i];
        const canvas = canvases[i];
        
        const response = await fetch(getApiUrl("/api/sarees/ocr-page"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: pageImageBase64 }),
        });

        const res = await response.json();
        if (res.success && Array.isArray(res.items)) {
          if (res.warning) {
            showNotification("warning", res.warning);
          }
          const items = res.items; // Array of { sku: string, box: [ymin, xmin, ymax, xmax] }
          
          const ctx = canvas.getContext("2d");
          if (ctx) {
            items.forEach((item: any, itemIdx: number) => {
              const [ymin, xmin, ymax, xmax] = item.box;
              
              // Convert normalized coordinates (0-1000) to actual canvas pixels
              const x = (xmin / 1000) * canvas.width;
              const y = (ymin / 1000) * canvas.height;
              const w = ((xmax - xmin) / 1000) * canvas.width;
              const h = ((ymax - ymin) / 1000) * canvas.height;

              // Create secondary canvas to hold cropped saree image
              const cropCanvas = document.createElement("canvas");
              cropCanvas.width = w;
              cropCanvas.height = h;
              const cropCtx = cropCanvas.getContext("2d");

              if (cropCtx) {
                cropCtx.drawImage(canvas, x, y, w, h, 0, 0, w, h);
                const candidateSku = item.sku.toUpperCase().trim();
                allParsedCandidates.push({
                  id: `cand_${Date.now()}_p${i}_i${itemIdx}`,
                  sku: candidateSku,
                  imageBase64: cropCanvas.toDataURL("image/jpeg", 0.95),
                  selected: true,
                });
              }
            });
          }
        }
      }

      if (allParsedCandidates.length === 0) {
        showNotification("error", "No sarees or SKUs identified in the PDF catalog.");
        setPdfPages([]);
        setPdfFileName("");
        return;
      }

      setCropCandidates(allParsedCandidates);

      // Verify if any of the selected SKUs already exist in inventory
      const duplicates = allParsedCandidates.filter((c) => currentExisting.includes(c.sku.trim().toUpperCase()));
      if (duplicates.length > 0) {
        setPendingBatchCandidates(allParsedCandidates);
        setDuplicateBatchSkus(duplicates.map((d) => d.sku.trim().toUpperCase()));
        setDuplicateBatchModalOpen(true);
        showNotification("success", `Extraction complete! Detected ${duplicates.length} duplicate SKUs. Please choose an action.`);
      } else {
        await executeBatchSave(allParsedCandidates, "NONE");
      }

    } catch (err: any) {
      showNotification("error", `Error during automated catalog extraction: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ==================== PDF IMPORT HANDLERS ====================
  const handlePdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      showNotification("error", "Please select a valid PDF file.");
      return;
    }

    setLoading(true);
    setStatusText("Reading PDF catalogue pages...");
    setError(null);
    setPdfPages([]);
    setSelectedPageIndex(null);
    setCropCandidates([]);

    try {
      setPdfFileName(file.name);
      const fileReader = new FileReader();
      
      fileReader.onload = async () => {
        try {
          const typedarray = new Uint8Array(fileReader.result as ArrayBuffer);
          const pdfjsLib = (window as any).pdfjsLib;
          if (!pdfjsLib) {
            throw new Error("PDF library not loaded yet. Please wait a moment and try again.");
          }

          // Point to worker
          pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js";

          const pdf = await pdfjsLib.getDocument({ data: typedarray }).promise;
          const totalPages = Math.min(pdf.numPages, 10); // Limit to top 10 pages for preview safety
          
          const renderedPages: string[] = [];
          pageCanvasesRef.current = [];

          for (let i = 1; i <= totalPages; i++) {
            setStatusText(`Rendering page ${i} of ${totalPages}...`);
            const page = await pdf.getPage(i);
            
            // Render at high scale for OCR accuracy (2.0x scale)
            const viewport = page.getViewport({ scale: 2.0 });
            const canvas = document.createElement("canvas");
            const context = canvas.getContext("2d");
            canvas.width = viewport.width;
            canvas.height = viewport.height;

            if (context) {
              await page.render({ canvasContext: context, viewport }).promise;
              renderedPages.push(canvas.toDataURL("image/jpeg", 0.95));
              pageCanvasesRef.current.push(canvas); // Save canvas reference for later cropping
            }
          }

          setPdfPages(renderedPages);
          showNotification("success", `Loaded ${renderedPages.length} catalog pages. Starting automated direct extraction...`);
          
          await processAllPdfPagesDirectly(renderedPages, pageCanvasesRef.current);
        } catch (pdfErr: any) {
          console.error(pdfErr);
          setError("Failed to parse PDF catalog. Ensure it is a valid, unencrypted PDF.");
          setLoading(false);
        }
      };

      fileReader.readAsArrayBuffer(file);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleCandidateSkuChange = (id: string, newSku: string) => {
    setCropCandidates((prev) =>
      prev.map((c) => (c.id === id ? { ...c, sku: newSku.toUpperCase() } : c))
    );
  };

  const handleToggleCandidate = (id: string) => {
    setCropCandidates((prev) =>
      prev.map((c) => (c.id === id ? { ...c, selected: !c.selected } : c))
    );
  };

  const handleRemoveCandidate = (id: string) => {
    setCropCandidates((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSaveCroppedBatch = async () => {
    const selectedCands = cropCandidates.filter((c) => c.selected);
    if (selectedCands.length === 0) {
      showNotification("error", "No sarees selected for import.");
      return;
    }

    // Verify all selected candidates have SKU names
    const emptySku = selectedCands.find((c) => !c.sku.trim());
    if (emptySku) {
      showNotification("error", "Please fill in SKU names for all selected sarees.");
      return;
    }

    // Verify if any of the selected SKUs already exist in inventory
    const duplicates = selectedCands.filter((c) => existingSkus.includes(c.sku.trim().toUpperCase()));
    if (duplicates.length > 0) {
      setPendingBatchCandidates(selectedCands);
      setDuplicateBatchSkus(duplicates.map((d) => d.sku.trim().toUpperCase()));
      setDuplicateBatchModalOpen(true);
      return;
    }

    await executeBatchSave(selectedCands, "NONE");
  };

  const executeBatchSave = async (candidates: CropCandidate[], duplicateAction: "UPDATE" | "SKIP" | "NONE") => {
    setDuplicateBatchModalOpen(false);

    let itemsToProcess = candidates;
    if (duplicateAction === "SKIP") {
      itemsToProcess = candidates.filter((c) => !existingSkus.includes(c.sku.trim().toUpperCase()));
    }

    if (itemsToProcess.length === 0) {
      showNotification("error", "All selected items were duplicates and have been skipped.");
      return;
    }

    setLoading(true);
    setStatusText("Rendering SKU labels onto selected saree crops...");

    try {
      // Process selected candidates to draw SKU text at the bottom of each image
      const processedItems = await Promise.all(
        itemsToProcess.map(async (c) => {
          const imageWithSku = await addSkuTextToImage(c.imageBase64, c.sku);
          const isDup = existingSkus.includes(c.sku.trim().toUpperCase());
          return {
            sku: c.sku.trim().toUpperCase(),
            imageBase64: imageWithSku,
            updateExisting: isDup && duplicateAction === "UPDATE",
          };
        })
      );

      const isDeviceOnline = navigator.onLine;

      if (isDeviceOnline) {
        setStatusText(`Saving ${processedItems.length} items to warehouse inventory...`);
        const response = await fetch(getApiUrl("/api/sarees/import-cropped"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: processedItems,
          }),
        });

        const res = await response.json();
        if (res.success) {
          showNotification("success", `Successfully imported ${res.count} sarees into catalogue!`);
          setCropCandidates([]);
          setSelectedPageIndex(null);
          const newSkus = processedItems.map((item) => item.sku);
          setExistingSkus((prev) => Array.from(new Set([...prev, ...newSkus])));
          onImportSuccess();
        } else {
          throw new Error(res.error || "Failed to batch save catalogue items.");
        }
      } else {
        // Offline Flow for cropped items batch save
        addToSyncQueue({
          type: "BATCH_ADD",
          items: processedItems,
        });

        // Insert immediately into local cached list in localStorage
        const cached = getOfflineSarees();
        const now = Date.now();

        let updatedCached = cached;
        if (duplicateAction === "UPDATE") {
          const skuSet = new Set(processedItems.filter(item => item.updateExisting).map(item => item.sku));
          updatedCached = cached.filter(s => !skuSet.has(s.sku.trim().toUpperCase()));
        }

        processedItems.forEach((item, idx) => {
          const offlineId = `offline_crop_${now}_${idx}`;
          updatedCached.unshift({
            id: offlineId,
            sku: item.sku,
            imageName: "", // Safe fallback
            createdAt: now - idx * 1000,
            metadata: { colors: [], style: "Saree", description: "Offline catalog crop (sync pending)" },
            isOfflineTemp: true,
          });

          // Cache cropped image data locally for rendering
          try {
            localStorage.setItem(`offline_img_${offlineId}`, item.imageBase64);
          } catch (e) {
            console.warn("Storage quota limit reached for crops cache.", e);
          }
        });

        setOfflineSarees(updatedCached);
        const newSkus = processedItems.map((item) => item.sku);
        setExistingSkus((prev) => Array.from(new Set([...prev, ...newSkus])));

        showNotification("success", `Offline Mode: ${processedItems.length} sarees queued for sync and added to local catalogue!`);
        setCropCandidates([]);
        setSelectedPageIndex(null);
        onImportSuccess();
      }
    } catch (err: any) {
      showNotification("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-6" id="importer-tab-container">
      {/* Header Banner */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold font-display text-white mb-1 flex items-center gap-2">
          <Plus className="text-amber-400 w-6 h-6" /> Add Sarees to Database
        </h2>
        <p className="text-sm text-slate-400">
          Upload physical catalogue PDFs for automatic visual extraction, or add individual SKU entries manually.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 mb-6 bg-slate-900/60 rounded-t-lg p-1.5 gap-1">
        <button
          onClick={() => { setActiveTab("pdf"); setError(null); }}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-md text-sm font-semibold transition-all ${
            activeTab === "pdf"
              ? "bg-amber-500 text-slate-950 shadow-md"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
          }`}
          id="tab-pdf-catalog"
        >
          <FileText className="w-4 h-4" />
          <span>Import PDF Catalogue</span>
        </button>
        <button
          onClick={() => { setActiveTab("manual"); setError(null); }}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-md text-sm font-semibold transition-all ${
            activeTab === "manual"
              ? "bg-amber-500 text-slate-950 shadow-md"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
          }`}
          id="tab-manual-add"
        >
          <Plus className="w-4 h-4" />
          <span>Manual Saree Add</span>
        </button>
      </div>

      {/* Status Notifications */}
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800/50 text-red-300 flex items-start gap-3 text-sm animate-fadeIn" id="importer-error-toast">
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {warning && (
        <div className="mb-6 p-4 rounded-xl bg-amber-950/60 border border-amber-800/50 text-amber-300 flex items-start justify-between gap-3 text-sm animate-fadeIn" id="importer-warning-toast">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>{warning}</div>
          </div>
          <button onClick={() => setWarning(null)} className="text-amber-400 hover:text-amber-200 font-bold px-1 text-xs uppercase transition-all shrink-0">Dismiss</button>
        </div>
      )}

      {success && (
        <div className="mb-6 p-4 rounded-xl bg-green-950/60 border border-green-800/50 text-green-300 flex items-start gap-3 text-sm animate-fadeIn" id="importer-success-toast">
          <Check className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
          <div>{success}</div>
        </div>
      )}

      {/* Loader */}
      {loading && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6 text-center" id="importer-loading-overlay">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center">
            <Loader2 className="w-12 h-12 text-amber-400 animate-spin mb-4" />
            <h4 className="text-lg font-bold text-white mb-2 font-display">Processing Inventory</h4>
            <p className="text-sm text-slate-400 leading-relaxed font-mono">{statusText}</p>
          </div>
        </div>
      )}

      {/* TAB 1: PDF CATALOGUE */}
      {activeTab === "pdf" && (
        <div className="space-y-6" id="pdf-catalog-section">
          {/* File Picker */}
          {pdfPages.length === 0 ? (
            <div
              onClick={() => pdfFileRef.current?.click()}
              className="border-2 border-dashed border-slate-800 hover:border-amber-500/50 rounded-2xl p-12 text-center cursor-pointer bg-slate-900/30 hover:bg-slate-900/50 transition-all group flex flex-col items-center"
              id="pdf-upload-dropzone"
            >
              <input
                type="file"
                ref={pdfFileRef}
                onChange={handlePdfSelect}
                accept="application/pdf"
                className="hidden"
              />
              <div className="p-4 bg-slate-800/50 group-hover:bg-amber-950/30 group-hover:text-amber-400 rounded-full text-slate-400 mb-4 transition-colors">
                <FileText className="w-10 h-10" />
              </div>
              <h3 className="text-lg font-bold text-slate-200 mb-1 font-display">Select Saree Catalogue PDF</h3>
              <p className="text-sm text-slate-400 max-w-sm leading-relaxed mb-4">
                Saree pictures and printed SKUs will be automatically extracted from all pages in the PDF and directly imported to inventory.
              </p>
              <button className="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-semibold text-sm hover:bg-slate-700 transition-colors">
                Choose PDF File
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Header Details */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-900 border border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-950/30 rounded-lg text-amber-400">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-200 truncate max-w-xs sm:max-w-md">{pdfFileName}</h4>
                    <p className="text-xs text-slate-400">{pdfPages.length} pages total</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setPdfPages([]);
                    setSelectedPageIndex(null);
                    setCropCandidates([]);
                  }}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors shrink-0"
                >
                  Load Different PDF
                </button>
              </div>

              {/* AUTOMATIC PROCESSING STATUS */}
              {cropCandidates.length === 0 && (
                <div className="flex flex-col items-center justify-center p-12 bg-slate-900/40 border border-slate-800 rounded-2xl">
                  <Loader2 className="w-8 h-8 text-amber-400 animate-spin mb-4" />
                  <h3 className="text-base font-bold text-slate-200 mb-1 font-display">Analyzing Catalogue</h3>
                  <p className="text-xs text-slate-400 font-mono text-center max-w-md leading-relaxed">{statusText}</p>
                </div>
              )}

              {/* CROP CANDIDATES PREVIEW (EXTRACTED IMAGES FROM ALL PAGES) */}
              {cropCandidates.length > 0 && (
                <div className="space-y-6" id="extracted-crops-container">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-lg font-bold text-white font-display">Extracted Saree Images</h3>
                      <p className="text-xs text-slate-400 font-mono">Review, edit SKUs, and select which sarees to add to database.</p>
                    </div>
                    <button
                      onClick={() => { setCropCandidates([]); setSelectedPageIndex(null); }}
                      className="text-xs text-slate-400 hover:text-slate-200"
                    >
                      Reset Extracted Crops
                    </button>
                  </div>

                  {/* List of Saree Crops */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4" id="crop-candidates-grid">
                    {cropCandidates.map((c) => (
                      <div
                        key={c.id}
                        className={`border rounded-xl p-3 bg-slate-900 flex flex-col justify-between transition-all ${
                          c.selected
                            ? "border-amber-500 bg-amber-950/5 shadow-md shadow-amber-500/5"
                            : "border-slate-800 opacity-60"
                        }`}
                      >
                        {/* Image Preview & Checkbox */}
                        <div className="relative h-44 bg-slate-950 rounded-lg overflow-hidden mb-3 border border-slate-800">
                          <img src={c.imageBase64} alt={c.sku} className="w-full h-full object-cover" />
                          <button
                            onClick={() => handleToggleCandidate(c.id)}
                            className={`absolute top-2 right-2 p-1.5 rounded-md border text-xs font-bold shadow-md transition-all ${
                              c.selected
                                ? "bg-amber-500 text-slate-950 border-amber-400 hover:bg-amber-400"
                                : "bg-slate-900/90 text-slate-400 border-slate-700 hover:bg-slate-800"
                            }`}
                          >
                            <Check className={`w-3.5 h-3.5 ${c.selected ? "opacity-100" : "opacity-0"}`} />
                          </button>
                        </div>

                        {/* SKU Input */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
                            <span>EXTRACTED SKU</span>
                            <Edit2 className="w-3 h-3 text-slate-500" />
                          </div>
                          <input
                            type="text"
                            value={c.sku}
                            onChange={(e) => handleCandidateSkuChange(c.id, e.target.value)}
                            disabled={!c.selected}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 font-mono focus:border-amber-500 focus:outline-none disabled:opacity-40"
                            placeholder="ENTER SKU"
                          />
                          {existingSkus.includes(c.sku.trim().toUpperCase()) && (
                            <span className="text-[10px] text-red-400 font-semibold flex items-center gap-1 mt-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" /> Already in database (duplicate)
                            </span>
                          )}
                        </div>

                        {/* Footer Removal Button */}
                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-800/50">
                          <span className="text-[10px] font-mono text-slate-500 font-bold">EXTRACTED CROP</span>
                          <button
                            onClick={() => handleRemoveCandidate(c.id)}
                            className="text-xs text-red-500 hover:text-red-400 flex items-center gap-1 font-semibold"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Batch Save Action */}
                  <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <span className="text-sm font-semibold text-slate-300">
                      Ready to save <strong className="text-amber-400">{cropCandidates.filter((c) => c.selected).length}</strong> of {cropCandidates.length} extracted sarees.
                    </span>
                    <button
                      onClick={handleSaveCroppedBatch}
                      className="px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 transition-colors text-slate-950 font-bold shadow-md text-sm shrink-0"
                      id="save-cropped-batch-btn"
                    >
                      Save Selected to Catalogue
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MANUAL ADD */}
      {activeTab === "manual" && (
        <form onSubmit={handleManualSave} className="space-y-6" id="manual-add-form">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Left Column: Image Dropzone */}
            <div className="flex-1">
              <span className="block text-xs text-amber-400 font-mono mb-2 uppercase font-semibold">SAREE PHOTO</span>
              {manualImage ? (
                <div className="relative border border-slate-800 rounded-xl overflow-hidden bg-slate-900 p-3">
                  <div className="relative h-64 bg-slate-950 rounded-lg overflow-hidden border border-slate-800">
                    <img src={manualImage} alt="Manual upload preview" className="w-full h-full object-cover" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setManualImage(null)}
                    className="absolute top-5 right-5 p-2 bg-red-950/90 text-red-400 hover:bg-red-900 border border-red-800/50 rounded-lg shadow-md transition-all text-xs font-semibold"
                  >
                    Change Image
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => manualFileRef.current?.click()}
                  className="border-2 border-dashed border-slate-800 hover:border-amber-500/50 rounded-2xl h-72 text-center cursor-pointer bg-slate-900/30 hover:bg-slate-900/50 transition-all group flex flex-col items-center justify-center p-6"
                >
                  <input
                    type="file"
                    ref={manualFileRef}
                    onChange={handleManualImageSelect}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="p-4 bg-slate-800/50 group-hover:bg-amber-950/30 group-hover:text-amber-400 rounded-full text-slate-400 mb-3 transition-colors">
                    <Upload className="w-8 h-8" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-200 mb-1 font-display">Upload Saree Photo</h3>
                  <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                    Select a crisp photo or layout of the saree. Supported formats: JPG, PNG.
                  </p>
                </div>
              )}
            </div>

            {/* Right Column: SKU details */}
            <div className="w-full md:w-72 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-amber-400 font-mono mb-2 uppercase font-semibold">SAREE SKU *</label>
                  <input
                    type="text"
                    value={manualSku}
                    onChange={(e) => setManualSku(e.target.value)}
                    placeholder="E.G. BANARASI-09"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 font-mono focus:border-amber-500 focus:outline-none uppercase"
                    required
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Enter the unique identification code printed below the catalog image.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 transition-colors text-slate-950 font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-500/5 text-sm mt-6 md:mt-0"
                id="submit-manual-btn"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Save Saree To Inventory</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 1. SINGLE MANUAL SKU DUPLICATE DIALOG */}
      {duplicateModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-amber-950/50 text-amber-400 rounded-xl border border-amber-800/30">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100 font-display">SKU Already Exists</h3>
                <p className="text-sm text-slate-400 mt-1 leading-relaxed">
                  Saree SKU <strong className="text-amber-400 font-mono">"{pendingSku}"</strong> is already recorded in your warehouse inventory database.
                </p>
              </div>
            </div>

            <div className="bg-slate-950/50 border border-slate-800/60 rounded-xl p-3 mb-6 text-xs text-slate-500">
              <p>Choosing <strong className="text-amber-400">Update Existing</strong> will overwrite the existing entry's thumbnail image and trigger feature re-indexing.</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => executeManualSave(pendingSku, true)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 transition-colors text-slate-950 font-bold text-sm"
              >
                Update Existing
              </button>
              <button
                type="button"
                onClick={() => setDuplicateModalOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors text-slate-300 font-medium text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. BATCH SKU DUPLICATE RESOLUTION DIALOG */}
      {duplicateBatchModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-amber-950/50 text-amber-400 rounded-xl border border-amber-800/30">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100 font-display">Duplicate SKUs Detected</h3>
                <p className="text-sm text-slate-400 mt-1">
                  We found <strong className="text-amber-400">{duplicateBatchSkus.length}</strong> duplicate SKUs among your selected import candidates.
                </p>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 mb-6">
              <span className="block text-xs text-slate-500 uppercase font-bold tracking-wider mb-2 font-mono">DUPLICATE SKUs:</span>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                {duplicateBatchSkus.map((sku) => (
                  <span key={sku} className="px-2 py-1 bg-red-950/40 text-red-400 border border-red-900/30 rounded-md font-mono text-xs font-semibold">
                    {sku}
                  </span>
                ))}
              </div>
            </div>

            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Would you like to <strong className="text-amber-400">Update Existing</strong> entries by overwriting them with the new crops, <strong className="text-slate-300">Skip Duplicates</strong> to only save new entries, or <strong className="text-slate-300">Cancel</strong> to modify them?
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-end">
              <button
                type="button"
                onClick={() => setDuplicateBatchModalOpen(false)}
                className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors text-slate-300 font-medium text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeBatchSave(pendingBatchCandidates, "SKIP")}
                className="py-2.5 px-4 rounded-xl bg-slate-800/50 border border-slate-700/50 hover:bg-slate-700 hover:text-slate-200 transition-colors text-slate-400 font-semibold text-sm"
              >
                Skip Duplicates
              </button>
              <button
                type="button"
                onClick={() => executeBatchSave(pendingBatchCandidates, "UPDATE")}
                className="py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 transition-colors text-slate-950 font-bold text-sm"
              >
                Update Existing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
