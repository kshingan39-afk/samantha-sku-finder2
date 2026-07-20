import React, { useState, useRef, useEffect } from "react";
import { Camera, Upload, RefreshCcw, Check, AlertCircle, Sparkles, Image as ImageIcon, Loader2, Play, Eye } from "lucide-react";
import { MatchResult } from "../types";
import ImageViewer from "./ImageViewer";
import { getApiUrl } from "../lib/api";

export default function Scanner() {
  const [mode, setMode] = useState<"camera" | "gallery">("camera");
  const [streamActive, setStreamActive] = useState(false);
  const [scannedImage, setScannedImage] = useState<string | null>(null); // Base64
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Match results from backend
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  // References for Camera
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [activeViewerImage, setActiveViewerImage] = useState<{ url: string; sku: string } | null>(null);
  const [sampleSarees, setSampleSarees] = useState<any[]>([]);

  // Fetch samples on mount for fallback testing
  useEffect(() => {
    fetch(getApiUrl("/api/sarees"))
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.sarees) {
          // Pick up to 3 samples that have valid images
          setSampleSarees(data.sarees.slice(0, 3));
        }
      })
      .catch((err) => console.error("Failed to load sample sarees:", err));
  }, []);

  const handleSelectSample = async (saree: any) => {
    setLoading(true);
    setStatusText("Loading sample saree from database...");
    try {
      const response = await fetch(getApiUrl(`/api/images/${saree.imageName}`));
      if (!response.ok) throw new Error("Failed to fetch sample image");
      const blob = await response.blob();
      const reader = new FileReader();
      reader.onloadend = () => {
        setScannedImage(reader.result as string);
        setLoading(false);
      };
      reader.readAsDataURL(blob);
    } catch (err: any) {
      console.error(err);
      setError(`Failed to load sample image: ${err.message || err}`);
      setLoading(false);
    }
  };

  // Initialize/stop camera on mode change
  useEffect(() => {
    if (mode === "camera" && !scannedImage && !hasSearched) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [mode, scannedImage, hasSearched]);

  const startCamera = async () => {
    setError(null);
    setCameraError(null);
    try {
      if (streamRef.current) {
        stopCamera();
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play()
          .then(() => {
            setStreamActive(true);
            setCameraError(null);
          })
          .catch((err) => {
            console.warn("Camera play was interrupted or failed gracefully:", err);
          });
      }
    } catch (err: any) {
      console.error("Camera access failed", err);
      const isPermissionDenied = err.name === "NotAllowedError" || err.name === "PermissionDeniedError" || String(err).includes("Permission denied") || String(err.message).includes("Permission denied");
      
      if (isPermissionDenied) {
        setCameraError("Camera access denied. Please allow camera permissions to use the live scanner.");
      } else {
        setCameraError(`Camera connection failed: ${err.message || err}`);
      }
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setStreamActive(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      // Setup canvas size matching the video resolution
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      // Draw frame
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
      setScannedImage(dataUrl);
      stopCamera();
    }
  };

  const handleGalleryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setScannedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleIdentify = async () => {
    if (!scannedImage) return;

    if (!navigator.onLine) {
      setError("An active internet connection is required to perform AI visual matching on the catalogue. Please connect to the internet or try again later.");
      return;
    }

    setLoading(true);
    setStatusText("Analyzing visual saree colors, weave pattern & contrast border...");
    setError(null);

    try {
      const response = await fetch(getApiUrl("/api/sarees/match"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: scannedImage }),
      });

      const res = await response.json();
      if (res.success) {
        setMatches(res.matches || []);
        setHasSearched(true);
        if (res.matches && res.matches.length === 0) {
          setError(res.message || "No matching sarees found in the catalogue database.");
        }
      } else {
        throw new Error(res.error || "Failed to process image matching.");
      }
    } catch (err: any) {
      setError(err.message || "Server error comparing visual similarity.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setScannedImage(null);
    setMatches([]);
    setHasSearched(false);
    setError(null);
    if (mode === "camera") {
      startCamera();
    }
  };

  // Split matches into Best Match and top alternatives
  const bestMatch = matches.length > 0 ? matches[0] : null;
  const altMatches = matches.length > 1 ? matches.slice(1, 4) : [];

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-6" id="scanner-tab-container">
      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6 text-center" id="scanner-loading-overlay">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center">
            <Loader2 className="w-12 h-12 text-amber-400 animate-spin mb-4" />
            <h4 className="text-lg font-bold text-white mb-2 font-display">Comparing Similarity</h4>
            <p className="text-sm text-slate-400 leading-relaxed font-mono">{statusText}</p>
          </div>
        </div>
      )}

      {/* Mode Switch Tabs (Only when we haven't searched yet) */}
      {!hasSearched && !scannedImage && (
        <div className="flex border-b border-slate-800 mb-6 bg-slate-900/60 rounded-t-lg p-1.5 gap-1">
          <button
            onClick={() => { setMode("camera"); setError(null); setCameraError(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-md text-sm font-semibold transition-all ${
              mode === "camera"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
            id="tab-camera-scan"
          >
            <Camera className="w-4 h-4" />
            <span>Scan with Camera</span>
          </button>
          <button
            onClick={() => { setMode("gallery"); stopCamera(); setError(null); setCameraError(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-md text-sm font-semibold transition-all ${
              mode === "gallery"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
            id="tab-gallery-search"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Gallery Search</span>
          </button>
        </div>
      )}

      {/* Standard Error Display */}
      {error && !loading && (
        <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800/50 text-red-300 flex items-start gap-3 text-sm animate-fadeIn" id="scanner-error-toast">
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h5 className="font-bold mb-0.5">Identification Alert</h5>
            <p>{error}</p>
            {hasSearched && (
              <button
                onClick={handleReset}
                className="mt-3 px-4 py-1.5 bg-red-900 hover:bg-red-850 rounded text-xs font-semibold text-white transition-colors"
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      )}

      {/* STAGE 1: PHOTO ACQUISITION (CAMERA OR GALLERY PICK) */}
      {!scannedImage && !hasSearched && (
        <div className="space-y-6">
          {mode === "camera" ? (
            <div className="relative border border-slate-800 rounded-2xl overflow-hidden bg-slate-950 max-w-lg mx-auto shadow-2xl">
              {/* Live Camera Stream */}
              <div className="relative aspect-[4/3] bg-black overflow-hidden flex items-center justify-center">
                {!cameraError && (
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover scale-x-[-1]" // mirror for intuitive alignment
                  />
                )}

                {/* Simulated Scanning Scope Overlay */}
                {streamActive && !cameraError && (
                  <div className="absolute inset-0 pointer-events-none border-[12px] border-slate-950/40 flex items-center justify-center">
                    <div className="w-4/5 h-4/5 border-2 border-dashed border-amber-500/60 rounded-xl relative">
                      <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_12px_#f59e0b] animate-scanline" />
                    </div>
                  </div>
                )}

                {cameraError ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-300">
                    <div className="w-14 h-14 rounded-full bg-red-950/40 border border-red-850/30 flex items-center justify-center text-red-400 mb-4">
                      <Camera className="w-6 h-6" />
                    </div>
                    <h4 className="text-base font-bold text-slate-200 mb-1.5 font-display">Camera Permission Denied</h4>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-sm mb-5">
                      Since the app is running in an iframe preview, the browser may block camera access. 
                      Try clicking <span className="text-amber-400 font-semibold">Open in New Tab</span> in the top-right to grant permissions, or switch to <span className="text-amber-400 font-semibold">Gallery Search</span> below.
                    </p>
                    <div className="flex gap-3 w-full max-w-xs">
                      <button
                        onClick={startCamera}
                        className="flex-1 py-2 px-3 rounded-lg bg-slate-850 hover:bg-slate-800 text-xs font-semibold text-slate-200 border border-slate-700 transition-all flex items-center justify-center gap-1"
                      >
                        <RefreshCcw className="w-3.5 h-3.5" /> Retry Camera
                      </button>
                      <button
                        onClick={() => { setMode("gallery"); setCameraError(null); }}
                        className="flex-1 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 transition-all flex items-center justify-center gap-1"
                      >
                        <ImageIcon className="w-3.5 h-3.5" /> Use Gallery
                      </button>
                    </div>
                  </div>
                ) : !streamActive ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-slate-400 gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
                    <span className="text-sm font-mono">Activating camera...</span>
                  </div>
                ) : null}
              </div>

              {/* Action row */}
              <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-center">
                <button
                  onClick={capturePhoto}
                  disabled={!streamActive}
                  className="w-16 h-16 rounded-full bg-amber-500 hover:bg-amber-400 border-4 border-slate-800 active:scale-95 disabled:opacity-40 transition-all flex items-center justify-center text-slate-950 hover:shadow-lg hover:shadow-amber-500/20"
                  title="Capture Saree Photo"
                  id="capture-photo-btn"
                >
                  <Camera className="w-6 h-6 stroke-[2.5]" />
                </button>
              </div>
            </div>
          ) : (
            /* GALLERY MODE PICKER */
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-800 hover:border-amber-500/50 rounded-2xl p-16 text-center cursor-pointer bg-slate-900/30 hover:bg-slate-900/50 transition-all group flex flex-col items-center max-w-lg mx-auto"
              id="gallery-search-dropzone"
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleGalleryUpload}
                accept="image/*"
                className="hidden"
              />
              <div className="p-4 bg-slate-800/50 group-hover:bg-amber-950/30 group-hover:text-amber-400 rounded-full text-slate-400 mb-4 transition-colors">
                <Upload className="w-10 h-10" />
              </div>
              <h3 className="text-lg font-bold text-slate-200 mb-1 font-display">Select Photo from Device</h3>
              <p className="text-sm text-slate-500 max-w-xs leading-relaxed mb-4">
                Upload a physical photo of a saree taken from your warehouse shelf to automatically find its SKU.
              </p>
              <button className="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-semibold text-sm hover:bg-slate-700 transition-colors">
                Browse Files
              </button>
            </div>
          )}
        </div>
      )}

      {/* Sandbox Saree Samples Fallback */}
      {!scannedImage && !hasSearched && sampleSarees.length > 0 && (
        <div className="mt-8 bg-slate-900/40 border border-slate-800 p-6 rounded-2xl max-w-lg mx-auto text-center" id="demo-sandbox-samples">
          <div className="flex items-center justify-center gap-1.5 text-amber-500 text-xs font-mono uppercase tracking-wider font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>AI Sandbox Testing Hub</span>
          </div>
          <h4 className="text-sm font-bold text-white mb-1.5">No Camera? Try a Catalogue Sample Saree</h4>
          <p className="text-xs text-slate-400 mb-4 max-w-md mx-auto leading-relaxed">
            Click any of the catalogue sarees below to instantly load it as a simulated scan and test our high-accuracy visual matching engine.
          </p>
          <div className="grid grid-cols-3 gap-3">
            {sampleSarees.map((saree) => (
              <button
                key={saree.id}
                onClick={() => handleSelectSample(saree)}
                className="group relative rounded-xl overflow-hidden border border-slate-850 hover:border-amber-500 bg-slate-950 p-1 text-left transition-all active:scale-95"
                title={`Select sample SKU: ${saree.sku}`}
              >
                <div className="aspect-square bg-slate-900 rounded-lg overflow-hidden relative mb-1.5">
                  <img
                    src={getApiUrl(`/api/images/${saree.imageName}`)}
                    alt={saree.sku}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="block text-[9px] font-mono text-slate-400 truncate group-hover:text-amber-400 font-semibold px-1">
                  {saree.sku}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* STAGE 2: PRE-IDENTIFICATION PREVIEW AND CONFIRMATION */}
      {scannedImage && !hasSearched && (
        <div className="max-w-lg mx-auto space-y-6" id="scanned-image-preview">
          <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-900 p-4">
            <span className="block text-xs text-amber-400 font-mono mb-2 uppercase font-semibold text-center">SCANNED PHOTO</span>
            <div className="h-72 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 shadow">
              <img src={scannedImage} alt="Scanned Saree" className="w-full h-full object-cover" />
            </div>
          </div>

          <div className="flex gap-4">
            <button
              onClick={handleReset}
              className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors text-slate-300 font-semibold text-sm flex items-center justify-center gap-2 border border-slate-700"
              id="retake-photo-btn"
            >
              <RefreshCcw className="w-4 h-4" />
              <span>Retake Photo</span>
            </button>
            <button
              onClick={handleIdentify}
              className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 transition-colors text-slate-950 font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 text-sm"
              id="identify-sku-btn"
            >
              <Sparkles className="w-4 h-4 fill-slate-950" />
              <span>Identify Saree SKU</span>
            </button>
          </div>
        </div>
      )}

      {/* STAGE 3: MATCHING RESULTS PANEL */}
      {hasSearched && matches.length > 0 && bestMatch && (
        <div className="space-y-6" id="matching-results-panel">
          {/* Header row */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-xl font-bold font-display text-white">Visual Identification Results</h3>
              <p className="text-xs text-slate-400">Match comparison scores based on color spectrums and motif borders.</p>
            </div>
            <button
              onClick={handleReset}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-all flex items-center gap-1.5"
              id="scan-another-btn"
            >
              <RefreshCcw className="w-3.5 h-3.5" /> Identify Another Saree
            </button>
          </div>

          {/* BEST MATCH HEADER CARD */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-slate-900 border-2 border-amber-500/50 rounded-2xl p-6 shadow-2xl relative overflow-hidden" id="best-match-card">
            {/* Top decorative badge */}
            <div className="absolute top-0 right-0 bg-amber-500 text-slate-950 font-bold font-mono text-[10px] uppercase px-4 py-1.5 rounded-bl-xl shadow-md tracking-wider flex items-center gap-1">
              <Check className="w-3 h-3 stroke-[3]" /> Best Visual Match
            </div>

            {/* Side-by-side comparison (Scanned vs Original) */}
            <div className="md:col-span-7 space-y-3">
              <span className="block text-xs text-slate-400 font-semibold tracking-wider uppercase font-mono mb-2">Side-by-Side Visual Inspection</span>
              <div className="grid grid-cols-2 gap-3">
                {/* Physical Photo */}
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
                  <div className="h-44 relative">
                    <img src={scannedImage || ""} alt="Scanned saree" className="w-full h-full object-cover" />
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-slate-950/80 text-[9px] text-slate-300 font-mono font-semibold uppercase backdrop-blur-sm">
                      SCANNED PHOTO
                    </span>
                  </div>
                </div>

                {/* Original Catalogue Photo */}
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950 group">
                  <div className="h-44 relative">
                    <img
                      src={getApiUrl(`/api/images/${bestMatch.imageName}`)}
                      alt="Catalogue original"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-slate-950/80 text-[9px] text-amber-400 border border-slate-800/50 font-mono font-semibold uppercase backdrop-blur-sm">
                      CATALOGUE ORIGINAL
                    </span>
                    {/* Visual Zoom button */}
                    <div
                      onClick={() => setActiveViewerImage({ url: getApiUrl(`/api/images/${bestMatch.imageName}`), sku: bestMatch.sku })}
                      className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity duration-200"
                    >
                      <span className="p-1.5 bg-slate-900 border border-slate-700 rounded-full text-amber-400">
                        <Eye className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Score & SKU readout */}
            <div className="md:col-span-5 flex flex-col justify-between pt-6 md:pt-0 pl-0 md:pl-4 border-t md:border-t-0 md:border-l border-slate-800">
              <div className="space-y-4">
                <div>
                  <span className="text-xs text-slate-400 font-semibold tracking-wider font-mono">IDENTIFIED SKU</span>
                  <h2 className="text-3xl font-black font-mono text-white tracking-wide mt-1 select-all hover:text-amber-400 transition-colors">{bestMatch.sku}</h2>
                </div>

                <div className="flex items-center gap-4 bg-slate-950 rounded-xl p-3 border border-slate-800">
                  {/* Gauge dial representation */}
                  <div className="relative w-14 h-14 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-slate-800"
                        strokeWidth="3"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className="text-amber-500"
                        strokeWidth="3.5"
                        strokeDasharray={`${bestMatch.percentage}, 100`}
                        strokeLinecap="round"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <span className="text-sm font-black font-mono text-white">{bestMatch.percentage}%</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-semibold tracking-wider font-mono">MATCH RATING</span>
                    <p className="text-xs font-bold text-amber-400 mt-0.5">High Fidelity Visual Match</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs text-slate-400 font-semibold tracking-wider font-mono">MATCH REASONING</span>
                  <p className="text-sm text-slate-200 leading-relaxed italic">{bestMatch.reason}</p>
                </div>
              </div>

              <div className="text-[10px] text-slate-500 font-mono mt-6 md:mt-0 pt-3 border-t border-slate-800/60">
                Saree catalog image matching, secure offline indexing.
              </div>
            </div>
          </div>

          {/* TOP ALTERNATIVES (TOP 3 SIMILAR MATCHES) */}
          {altMatches.length > 0 && (
            <div id="alternative-matches-section">
              <h4 className="text-sm font-semibold tracking-wider uppercase text-slate-400/80 mb-3 font-mono">Alternative Catalogue Candidates</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {altMatches.map((m) => (
                  <div
                    key={m.id}
                    className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900 p-3 flex flex-col justify-between hover:border-slate-700 transition-all hover:shadow-lg"
                  >
                    <div>
                      {/* Thumbnail with overlay view */}
                      <div className="relative h-32 bg-slate-950 rounded-lg overflow-hidden mb-3 group border border-slate-800/60">
                        <img
                          src={getApiUrl(`/api/images/${m.imageName}`)}
                          alt={m.sku}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] text-amber-500 font-mono font-semibold">
                          {m.percentage}% Match
                        </span>
                        {/* Zoom overlay */}
                        <div
                          onClick={() => setActiveViewerImage({ url: getApiUrl(`/api/images/${m.imageName}`), sku: m.sku })}
                          className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity duration-200"
                        >
                          <span className="p-1 bg-slate-900 border border-slate-700 rounded-full text-amber-400">
                            <Eye className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>

                      <h5 className="text-sm font-bold text-white font-mono tracking-wide truncate">{m.sku}</h5>
                      <p className="text-xs text-slate-400 leading-relaxed italic mt-1.5 line-clamp-2">"{m.reason}"</p>
                    </div>

                    <div className="text-[10px] text-slate-500 font-mono border-t border-slate-800/60 pt-2.5 mt-3 flex items-center justify-between">
                      <span>ALTERNATIVE</span>
                      <span>{new Date(m.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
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

      {/* Canvas for holding photo frame captures */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
