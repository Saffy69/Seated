"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Printer, Scissors, X } from "lucide-react";
import { CHAIR_PROFILES, formatTailorNotesText } from "@/lib/seated-fit";
import type { Garment, SeatedFitAssessment } from "@/lib/types";

interface TailorFitCardModalProps {
  open: boolean;
  onClose: () => void;
  garment: Garment;
  assessment: SeatedFitAssessment;
  tryOnImageSrc: string;
}

export function TailorFitCardModal({
  open,
  onClose,
  garment,
  assessment,
  tryOnImageSrc,
}: TailorFitCardModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const chairLabel =
    CHAIR_PROFILES.find((c) => c.id === assessment.chairProfile)?.label ??
    assessment.chairProfile;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatTailorNotesText(garment, assessment));
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tailor-card-title"
      onClick={onClose}
    >
      <div
        className="print-only-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E7E2DA] bg-[#FAF8F5] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E7E2DA] pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EFECE6] px-2.5 py-1 text-xs font-semibold text-[#3D3934]">
              <Scissors className="h-3.5 w-3.5 text-[#B84A27]" aria-hidden="true" />
              <span>Tailor &amp; Caregiver Fit Spec Card</span>
            </div>
            <h2
              id="tailor-card-title"
              className="mt-2 font-serif text-2xl font-medium text-[#171614]"
            >
              {garment.name}
            </h2>
            <p className="text-sm text-[#5C564F]">
              Profile: <strong className="text-[#171614]">{chairLabel}</strong> · Seated
              Fit Score:{" "}
              <strong className="text-[#171614]">{assessment.score}/100</strong> (
              {assessment.tier})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Tailor Fit Spec Card"
            className="no-print flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E7E2DA] bg-white text-[#171614] hover:bg-[#EFECE6]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Visual + Key Metrics */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-[#E7E2DA] bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={tryOnImageSrc}
              alt={`Seated try-on preview of ${garment.name}`}
              className="aspect-[3/4] w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-between gap-3 sm:col-span-2">
            <div className="rounded-xl border border-[#E7E2DA] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B645C]">
                Seated Ergonomic Summary
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#171614]">
                {assessment.summary}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-[#FAF8F5] px-3 py-2">
                  <span className="text-[#6B645C]">Seated Hem Ride-Up</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#171614]">
                    +{assessment.hemRideUpInches}&quot;
                  </p>
                </div>
                <div className="rounded-lg bg-[#FAF8F5] px-3 py-2">
                  <span className="text-[#6B645C]">Closure</span>
                  <p className="mt-0.5 font-medium text-[#171614]">
                    {garment.adaptive.closureLabel}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E7E2DA] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B645C]">
                Garment Reference
              </p>
              <div className="mt-2 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={garment.imagePath}
                  alt={garment.name}
                  className="h-14 w-14 rounded-lg border border-[#E7E2DA] object-cover"
                />
                <div className="text-xs text-[#5C564F]">
                  <p className="font-semibold text-[#171614]">{garment.colorName}</p>
                  <p>{garment.subtitle}</p>
                  <p className="mt-0.5 font-mono">${garment.priceUsd} retail est.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Alteration Checklist */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B645C]">
            Tailor-Ready Seated Alteration Specs
          </h3>
          <ul className="mt-2.5 space-y-2.5">
            {assessment.alterations.map((alt) => (
              <li
                key={alt.area}
                className="rounded-xl border border-[#E7E2DA] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                        alt.priority === "essential"
                          ? "bg-[#FEF3F2] text-[#B42318]"
                          : alt.priority === "recommended"
                          ? "bg-[#FFFAEB] text-[#9A5B0A]"
                          : "bg-[#ECFDF3] text-[#1F6E4A]"
                      }`}
                    >
                      {alt.priority}
                    </span>
                    <span className="text-sm font-semibold text-[#171614]">
                      {alt.area}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#6B645C]">
                    Est. {alt.estimatedCostUsd}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3D3934]">
                  {alt.instruction}
                </p>
              </li>
            ))}
          </ul>
        </div>

        {/* Actions */}
        <div className="no-print mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#E7E2DA] pt-4">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4CEC4] bg-white px-4 py-2.5 text-sm font-semibold text-[#171614] hover:bg-[#EFECE6]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#1F6E4A]" aria-hidden="true" />
                <span>Copied Tailor Notes</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Notes for Tailor</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#171614] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2C2A27]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
