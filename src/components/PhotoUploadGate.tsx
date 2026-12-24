"use client";

import { useRef, useState } from "react";
import {
  Accessibility,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import type { GatekeeperResult } from "@/lib/types";

interface PhotoUploadGateProps {
  photoPreviewUrl: string | null;
  photoLabel: string | null;
  isBuiltInSeatedModel: boolean;
  gateResult: GatekeeperResult | null;
  isChecking: boolean;
  consentChecked: boolean;
  onConsentChange: (checked: boolean) => void;
  onFileSelected: (file: Blob, label: string, isBuiltInSeated?: boolean) => void;
  onClearPhoto: () => void;
}

export function PhotoUploadGate({
  photoPreviewUrl,
  photoLabel,
  isBuiltInSeatedModel,
  gateResult,
  isChecking,
  consentChecked,
  onConsentChange,
  onFileSelected,
  onClearPhoto,
}: PhotoUploadGateProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith("image/")) return;
    onFileSelected(file, file.name, false);
  };

  const loadSample = async (
    path: string,
    label: string,
    isBuiltInSeated = false
  ) => {
    setLoadingSample(label);
    try {
      const res = await fetch(path);
      const blob = await res.blob();
      onFileSelected(blob, label, isBuiltInSeated);
    } finally {
      setLoadingSample(null);
    }
  };

  return (
    <section
      aria-labelledby="step-photo-heading"
      className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B84A27]">
            Step 1 · Seated Photo &amp; Consent
          </span>
          <h2
            id="step-photo-heading"
            className="mt-0.5 text-lg font-semibold text-[#171614]"
          >
            Your Seated Portrait
          </h2>
        </div>
        {photoPreviewUrl && (
          <button
            type="button"
            onClick={onClearPhoto}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E7E2DA] px-3 py-1.5 text-xs font-medium text-[#5C564F] hover:bg-[#FAF8F5] hover:text-[#171614]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Change</span>
          </button>
        )}
      </div>

      {/* Built-in Seated Model Quick Start */}
      {!photoPreviewUrl ? (
        <div className="mt-4 space-y-3">
          <button
            type="button"
            onClick={() =>
              loadSample(
                "/samples/seated-model.jpg",
                "Built-In Seated Model (Disabled And Here, CC BY 4.0)",
                true
              )
            }
            disabled={loadingSample !== null}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl bg-[#171614] px-4 py-3 text-left text-white transition-colors hover:bg-[#2C2A27] disabled:opacity-60"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B84A27] text-white">
                <Accessibility className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold leading-snug">
                  {loadingSample?.includes("Seated")
                    ? "Loading Seated Model..."
                    : "Try With Built-In Seated Model"}
                </p>
                <p className="text-xs text-[#D6D0C8]">
                  Rights-cleared wheelchair portrait · Instant Clothsy preview
                </p>
              </div>
            </div>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium">
              1-Click
            </span>
          </button>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? "border-[#B84A27] bg-[#FDF6F3]"
                : "border-[#DDD6CC] bg-[#FAF8F5]"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleFiles(e.target.files)}
              className="sr-only"
              id="seated-photo-upload"
            />
            <Upload
              className="mx-auto h-6 w-6 text-[#6B645C]"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-medium text-[#171614]">
              Or upload your own seated portrait
            </p>
            <p className="mt-1 text-xs text-[#6B645C]">
              Head-to-lap framing · Wheelchair &amp; landscape shots supported · Checked
              locally before spending any credit
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#CFC8BE] bg-white px-4 py-2 text-xs font-semibold text-[#171614] hover:bg-[#EFECE6]"
            >
              Choose Photo (JPG / PNG)
            </button>
          </div>

          {/* 0-Credit Gatekeeper Test Samples */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-medium text-[#6B645C]">
              Test 0-credit gatekeeper:
            </span>
            <button
              type="button"
              onClick={() =>
                loadSample("/samples/bad-dark-blurry.jpg", "Test: Dark & Blurry", false)
              }
              className="rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] px-2.5 py-1.5 text-[11px] font-medium text-[#5C564F] hover:border-[#B42318]/40 hover:text-[#B42318]"
            >
              Dark &amp; Blurry
            </button>
            <button
              type="button"
              onClick={() =>
                loadSample("/samples/bad-cropped-tiny.jpg", "Test: Tiny Crop", false)
              }
              className="rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] px-2.5 py-1.5 text-[11px] font-medium text-[#5C564F] hover:border-[#B42318]/40 hover:text-[#B42318]"
            >
              Tiny Crop
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="flex items-start gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoPreviewUrl}
              alt="Uploaded seated portrait preview"
              className="h-24 w-18 shrink-0 rounded-lg border border-[#E7E2DA] object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#171614]">
                {photoLabel || "Seated Portrait"}
              </p>
              {isBuiltInSeatedModel && (
                <p className="mt-0.5 text-[11px] text-[#6B645C]">
                  Photo: Disabled And Here (CC BY 4.0)
                </p>
              )}
              {isChecking ? (
                <p className="mt-2 text-xs font-medium text-[#9A5B0A]">
                  Checking lighting, sharpness &amp; seated framing...
                </p>
              ) : gateResult ? (
                <div className="mt-2 space-y-1.5">
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      gateResult.passed
                        ? "bg-[#ECFDF3] text-[#1F6E4A]"
                        : "bg-[#FEF3F2] text-[#B42318]"
                    }`}
                  >
                    {gateResult.passed ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {gateResult.passed
                        ? `Ready (${gateResult.elapsedMs}ms · 0 credits)`
                        : `Blocked (${gateResult.elapsedMs}ms · 0 credits spent)`}
                    </span>
                  </div>
                  <p className="text-xs leading-snug text-[#5C564F]">
                    {gateResult.summary}
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {/* Individual Check Pills */}
          {gateResult && (
            <div className="grid grid-cols-2 gap-1.5">
              {gateResult.checks.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                    c.status === "pass"
                      ? "border-[#D1FADF] bg-[#F6FEF9] text-[#1F6E4A]"
                      : c.status === "warn"
                      ? "border-[#FEDF89] bg-[#FFFAEB] text-[#9A5B0A]"
                      : "border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]"
                  }`}
                >
                  <span className="flex items-center gap-1 font-medium">
                    {c.status === "fail" ? (
                      <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : c.status === "warn" ? (
                      <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    {c.label}
                  </span>
                  <span className="font-mono text-[10px] opacity-80">
                    {c.valueLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mandatory Explicit Consent + 18+ Confirmation */}
      <div className="mt-4 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => onConsentChange(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#B8B0A4] accent-[#B84A27]"
          />
          <span className="text-xs leading-relaxed text-[#3D3934]">
            <strong className="flex items-center gap-1 text-[#171614]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1F6E4A]" aria-hidden="true" />
              Consent &amp; 18+ Confirmation (Required)
            </strong>
            I confirm this photo depicts an adult (18+) who has consented to virtual
            try-on processing (or is the rights-cleared Disabled And Here model).
          </span>
        </label>
      </div>
    </section>
  );
}
