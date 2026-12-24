"use client";

import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, MoveHorizontal } from "lucide-react";
import type { SeatedRiskLevel, SeatedZonePin } from "@/lib/types";

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  altSubject?: string;
  pins?: SeatedZonePin[];
  showPins?: boolean;
  activePinId?: SeatedZonePin["id"] | null;
  onSelectPin?: (pinId: SeatedZonePin["id"] | null) => void;
}

function pinColors(status: SeatedRiskLevel) {
  if (status === "high") {
    return {
      dot: "bg-[#B42318] border-white text-white",
      badge: "bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]",
    };
  }
  if (status === "moderate") {
    return {
      dot: "bg-[#9A5B0A] border-white text-white",
      badge: "bg-[#FFFAEB] text-[#9A5B0A] border-[#FEDF89]",
    };
  }
  return {
    dot: "bg-[#1F6E4A] border-white text-white",
    badge: "bg-[#ECFDF3] text-[#1F6E4A] border-[#ABEFC6]",
  };
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = "Before (Original)",
  afterLabel = "After (Seated Try-On)",
  altSubject = "Seated garment try-on comparison",
  pins = [],
  showPins = false,
  activePinId = null,
  onSelectPin,
}: BeforeAfterSliderProps) {
  const [percent, setPercent] = useState(52);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.max(4, Math.min(96, Math.round(raw))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Do not hijack clicks on zone pin buttons
    if ((e.target as HTMLElement).closest("[data-zone-pin]")) {
      return;
    }
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 4;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPercent((p) => Math.max(4, p - step));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPercent((p) => Math.min(96, p + step));
    } else if (e.key === "Home") {
      e.preventDefault();
      setPercent(4);
    } else if (e.key === "End") {
      e.preventDefault();
      setPercent(96);
    }
  };

  const activePin = pins.find((p) => p.id === activePinId) ?? null;

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative aspect-[3/4] w-full select-none overflow-hidden rounded-2xl border border-[#E7E2DA] bg-[#EFECE6] shadow-sm touch-none cursor-ew-resize"
        aria-label={altSubject}
      >
        {/* Base layer: After (Try-on result) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={afterSrc}
          alt={`${altSubject} — try-on result`}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />

        {/* Clipped layer: Before (Original portrait) */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={beforeSrc}
            alt={`${altSubject} — original seated photo`}
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>

        {/* Corner Labels */}
        <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-full bg-[#171614]/80 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {beforeLabel}
        </div>
        <div className="pointer-events-none absolute top-3 right-3 z-10 rounded-full bg-[#B84A27]/90 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {afterLabel}
        </div>

        {/* Vertical divider line + keyboard-accessible handle */}
        <div
          className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white/95 shadow-[0_0_8px_rgba(0,0,0,0.45)]"
          style={{ left: `${percent}%` }}
        />
        <div
          role="slider"
          tabIndex={0}
          aria-label="Before and after comparison slider. Use Left and Right arrow keys to adjust."
          aria-valuemin={4}
          aria-valuemax={96}
          aria-valuenow={percent}
          onKeyDown={handleKeyDown}
          style={{ left: `${percent}%` }}
          className="absolute top-1/2 z-20 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#171614] bg-white text-[#171614] shadow-lg transition-transform hover:scale-105"
        >
          <MoveHorizontal className="h-5 w-5" aria-hidden="true" />
        </div>

        {/* Optional Seated Fit Zone Overlay Pins */}
        {showPins &&
          pins.map((pin) => {
            const colors = pinColors(pin.status);
            const isSelected = activePinId === pin.id;
            return (
              <button
                key={pin.id}
                type="button"
                data-zone-pin="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPin?.(isSelected ? null : pin.id);
                }}
                style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                aria-label={`${pin.label}: ${pin.headline}`}
                aria-pressed={isSelected}
                className={`absolute z-20 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 shadow-lg transition-transform hover:scale-110 ${colors.dot} ${
                  isSelected ? "ring-4 ring-[#171614]/35 scale-110" : ""
                }`}
              >
                {pin.status === "high" ? (
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                ) : pin.status === "moderate" ? (
                  <Info className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            );
          })}
      </div>

      {/* Active Pin Detail Callout */}
      {showPins && activePin && (
        <div
          role="region"
          aria-live="polite"
          className={`rounded-xl border p-3.5 text-sm ${pinColors(activePin.status).badge}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">
              {activePin.label} — {activePin.headline}
            </span>
            <button
              type="button"
              onClick={() => onSelectPin?.(null)}
              className="rounded-md px-2 py-0.5 text-xs font-medium underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed opacity-90">{activePin.detail}</p>
        </div>
      )}
    </div>
  );
}
