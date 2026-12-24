"use client";

import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import {
  ADAPTIVE_FILTERS,
  assessSeatedFit,
  matchesAdaptiveFilter,
} from "@/lib/seated-fit";
import type { AdaptiveFilter, ChairProfile, Garment } from "@/lib/types";

interface GarmentStripProps {
  garments: Garment[];
  selectedId: string | null;
  chairProfile: ChairProfile;
  activeFilter: AdaptiveFilter;
  onFilterChange: (filter: AdaptiveFilter) => void;
  onSelectGarment: (garment: Garment) => void;
  disabled: boolean;
  isBuiltInSeatedModel: boolean;
}

export function GarmentStrip({
  garments,
  selectedId,
  chairProfile,
  activeFilter,
  onFilterChange,
  onSelectGarment,
  disabled,
  isBuiltInSeatedModel,
}: GarmentStripProps) {
  const visibleGarments = garments.filter((g) =>
    matchesAdaptiveFilter(g, activeFilter)
  );

  return (
    <section
      aria-labelledby="step-garment-heading"
      className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B84A27]">
            Step 2 · Adaptive Rack
          </span>
          <h2
            id="step-garment-heading"
            className="mt-0.5 text-lg font-semibold text-[#171614]"
          >
            Choose a Piece to Try Seated
          </h2>
        </div>
        <span className="text-xs text-[#6B645C]">
          Showing {visibleGarments.length} of {garments.length}
        </span>
      </div>

      {/* Adaptive Filter Pills */}
      <div
        role="group"
        aria-label="Filter garments by seated fit needs"
        className="mt-3 flex flex-wrap gap-1.5"
      >
        {ADAPTIVE_FILTERS.map((f) => {
          const isActive = activeFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              aria-pressed={isActive}
              title={f.hint}
              className={`min-h-[38px] rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "bg-[#171614] text-white"
                  : "border border-[#E7E2DA] bg-[#FAF8F5] text-[#3D3934] hover:bg-[#EFECE6]"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Garment Grid */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {visibleGarments.map((g) => {
          const fit = assessSeatedFit(g, chairProfile);
          const isSelected = selectedId === g.id;
          const hasInstantPreview =
            isBuiltInSeatedModel && Boolean(g.adaptive.seatedShowcaseImage);

          const scoreTone =
            fit.score >= 82
              ? "bg-[#ECFDF3] text-[#1F6E4A] border-[#ABEFC6]"
              : fit.score >= 65
              ? "bg-[#FFFAEB] text-[#9A5B0A] border-[#FEDF89]"
              : "bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]";

          return (
            <button
              key={g.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectGarment(g)}
              aria-pressed={isSelected}
              className={`group flex items-start gap-3 rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-55 ${
                isSelected
                  ? "border-[#B84A27] bg-[#FDF8F5] ring-2 ring-[#B84A27]/20"
                  : "border-[#E7E2DA] bg-[#FAF8F5]/60 hover:border-[#C9C1B5] hover:bg-white"
              }`}
            >
              <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E7E2DA] bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={g.imagePath}
                  alt={g.name}
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-1.5">
                  <p className="text-sm font-semibold leading-snug text-[#171614]">
                    {g.name}
                  </p>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold ${scoreTone}`}
                    title={`Seated Fit Score: ${fit.score}/100 (${fit.tier})`}
                  >
                    {fit.score}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#6B645C] line-clamp-1">
                  {g.subtitle}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {fit.wheelSnagRisk === "high" ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#B42318]">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      Wheel-Snag Alert
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF3] px-1.5 py-0.5 text-[10px] font-semibold text-[#1F6E4A]">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Wheel-Safe
                    </span>
                  )}

                  {!g.adaptive.overheadRequired && (
                    <span className="rounded-md bg-[#EFECE6] px-1.5 py-0.5 text-[10px] font-medium text-[#3D3934]">
                      Front-Open
                    </span>
                  )}

                  {hasInstantPreview && (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-[#171614] px-1.5 py-0.5 text-[10px] font-medium text-white">
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                      Instant Live
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
