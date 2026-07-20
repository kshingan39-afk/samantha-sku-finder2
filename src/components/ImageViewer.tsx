import React, { useState, useRef, useEffect } from "react";
import { X, ZoomIn, ZoomOut, RotateCcw, Move } from "lucide-react";

interface ImageViewerProps {
  imageUrl: string;
  sku: string;
  onClose: () => void;
}

export default function ImageViewer({ imageUrl, sku, onClose }: ImageViewerProps) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Reset zoom and position on image changes
  useEffect(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [imageUrl]);

  const handleZoomIn = () => {
    setScale((prev) => Math.min(prev + 0.25, 4));
  };

  const handleZoomOut = () => {
    setScale((prev) => Math.max(prev - 0.25, 1));
  };

  const handleReset = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale === 1) return; // Only drag when zoomed in
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  // Touch controls for mobile/pinch simulation
  const handleTouchStart = (e: React.TouchEvent) => {
    if (scale === 1) return;
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      setIsDragging(true);
      setDragStart({ x: touch.clientX - position.x, y: touch.clientY - position.y });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      setPosition({
        x: touch.clientX - dragStart.x,
        y: touch.clientY - dragStart.y,
      });
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-950/95 backdrop-blur-md transition-opacity duration-300"
      id="full-screen-image-viewer"
    >
      {/* Top Header */}
      <div className="flex items-center justify-between p-4 bg-slate-900 border-b border-slate-800">
        <div>
          <span className="text-xs text-amber-400 font-mono tracking-wider font-semibold uppercase">IMAGE VIEWER</span>
          <h3 className="text-lg font-bold font-display text-white">{sku}</h3>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-slate-800 hover:bg-red-950 hover:text-red-400 transition-colors text-slate-300"
          id="close-viewer-btn"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Interactive Stage */}
      <div
        ref={containerRef}
        className="relative flex-1 flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing select-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleMouseUpOrLeave}
      >
        <div
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            transition: isDragging ? "none" : "transform 0.15s ease-out",
          }}
          className="flex items-center justify-center max-w-full max-h-full"
        >
          <img
            ref={imageRef}
            src={imageUrl}
            alt={sku}
            className="max-w-[90vw] max-h-[70vh] object-contain rounded-lg shadow-2xl border border-slate-800 pointer-events-none"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Zoom Instructions Overlay */}
        {scale > 1 && (
          <div className="absolute top-4 left-4 bg-slate-900/80 px-3 py-1.5 rounded-full border border-slate-800 text-xs text-slate-300 flex items-center gap-1.5 backdrop-blur-sm pointer-events-none font-mono">
            <Move className="w-3.5 h-3.5 text-amber-400" /> Use drag / swipe to pan
          </div>
        )}
      </div>

      {/* Bottom Tool Rail */}
      <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-center gap-4">
        <button
          onClick={handleZoomOut}
          disabled={scale <= 1}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800 transition-colors text-slate-100 text-sm font-medium"
          id="zoom-out-btn"
        >
          <ZoomOut className="w-4 h-4 text-slate-400" />
          <span>Zoom Out</span>
        </button>

        <span className="text-xs font-mono text-slate-400 min-w-16 text-center">
          {Math.round(scale * 100)}%
        </span>

        <button
          onClick={handleZoomIn}
          disabled={scale >= 4}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800 transition-colors text-slate-100 text-sm font-medium"
          id="zoom-in-btn"
        >
          <ZoomIn className="w-4 h-4 text-amber-400" />
          <span>Zoom In</span>
        </button>

        <button
          onClick={handleReset}
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors text-slate-300 ml-2"
          title="Reset View"
          id="zoom-reset-btn"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
