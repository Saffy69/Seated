"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Accessibility,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Crosshair,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "./SiteHeader";
import { PhotoUploadGate } from "./PhotoUploadGate";
import { GarmentStrip } from "./GarmentStrip";
import { BeforeAfterSlider } from "./BeforeAfterSlider";
import { TailorFitCardModal } from "./TailorFitCardModal";
import { GARMENTS } from "@/lib/garments";
import { analyzePhotoClientSide } from "@/lib/gatekeeper";
import { assessSeatedFit, CHAIR_PROFILES } from "@/lib/seated-fit";
import type {
  AdaptiveFilter,
  ChairProfile,
  Garment,
  GatekeeperResult,
  SeatedZonePin,
  TryOnResponse,
} from "@/lib/types";

type Stage = "idle" | "prepping" | "calling" | "verifying" | "done" | "error";

export function FittingRoomClient() {
  const [chairProfile, setChairProfile] = useState<ChairProfile>("manual");
  const [activeFilter, setActiveFilter] = useState<AdaptiveFilter>("all");

  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoLabel, setPhotoLabel] = useState<string | null>(null);
  const [isBuiltInSeatedModel, setIsBuiltInSeatedModel] = useState(false);
  const [gateResult, setGateResult] = useState<GatekeeperResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const [selectedGarment, setSelectedGarment] = useState<Garment>(GARMENTS[0]);
  const [stage, setStage] = useState<Stage>("idle");
  const [tryOnResult, setTryOnResult] = useState<TryOnResponse | null>(null);
  const [showcaseImageUrl, setShowcaseImageUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showPins, setShowPins] = useState(true);
  const [activePinId, setActivePinId] = useState<SeatedZonePin["id"] | null>(null);
  const [tailorModalOpen, setTailorModalOpen] = useState(false);

  const assessment = assessSeatedFit(selectedGarment, chairProfile);

  const handleFileSelected = async (
    blob: Blob,
    label: string,
    builtInSeated = false
  ) => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    const url = URL.createObjectURL(blob);
    setPhotoBlob(blob);
    setPhotoPreviewUrl(url);
    setPhotoLabel(label);
    setIsBuiltInSeatedModel(builtInSeated);
    setTryOnResult(null);
    setErrorMsg(null);
    setStage("idle");
    setActivePinId(null);

    if (builtInSeated) {
      // Built-in model is the rights-cleared Disabled And Here CC-BY-4.0 portrait
      setConsentChecked(true);
    }

    setIsChecking(true);
    try {
      const result = await analyzePhotoClientSide(blob);
      setGateResult(result);

      // If using built-in seated model and current garment has a verified live Clothsy render, show it immediately!
      if (builtInSeated && selectedGarment.adaptive.seatedShowcaseImage) {
        setShowcaseImageUrl(selectedGarment.adaptive.seatedShowcaseImage);
        setStage("done");
      } else {
        setShowcaseImageUrl(null);
      }
    } finally {
      setIsChecking(false);
    }
  };

  const handleClearPhoto = () => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoBlob(null);
    setPhotoPreviewUrl(null);
    setPhotoLabel(null);
    setIsBuiltInSeatedModel(false);
    setGateResult(null);
    setTryOnResult(null);
    setShowcaseImageUrl(null);
    setErrorMsg(null);
    setStage("idle");
    setActivePinId(null);
  };

  const runLiveTryOn = async (garment: Garment, forceFreshLive = false) => {
    setSelectedGarment(garment);
    setErrorMsg(null);
    setActivePinId(null);

    // If built-in seated model + garment has pre-audited live Clothsy render and not forcing fresh live call
    if (
      !forceFreshLive &&
      isBuiltInSeatedModel &&
      garment.adaptive.seatedShowcaseImage
    ) {
      setTryOnResult(null);
      setShowcaseImageUrl(garment.adaptive.seatedShowcaseImage);
      setStage("done");
      return;
    }

    if (!photoBlob || !gateResult?.passed) {
      setErrorMsg(
        "Load the Built-In Seated Model or upload a passing seated portrait first."
      );
      return;
    }
    if (!consentChecked) {
      setErrorMsg(
        "Please check the Consent & 18+ confirmation box before running a try-on."
      );
      return;
    }

    setShowcaseImageUrl(null);
    setStage("prepping");
    const formData = new FormData();
    formData.append("personImage", photoBlob, "seated-portrait.jpg");
    formData.append("garmentId", garment.id);
    formData.append("consent", "true");
    formData.append("mode", "first_take");

    const callingTimer = setTimeout(() => setStage("calling"), 350);

    try {
      const res = await fetch("/api/tryon", {
        method: "POST",
        body: formData,
      });
      clearTimeout(callingTimer);
      setStage("verifying");

      const data = (await res.json()) as TryOnResponse;
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Clothsy try-on request failed.");
      }

      setTryOnResult(data);
      setStage("done");
    } catch (err) {
      clearTimeout(callingTimer);
      setErrorMsg(
        err instanceof Error ? err.message : "Could not complete try-on."
      );
      setStage("error");
    }
  };

  const activeResultImage =
    tryOnResult?.resultImageDataUrl || showcaseImageUrl || null;
  const canTryOn = Boolean(photoBlob && gateResult?.passed && consentChecked);
  const isBusy = stage === "prepping" || stage === "calling" || stage === "verifying";

  const tierTone =
    assessment.tier === "Seated-Ready"
      ? "bg-[#ECFDF3] text-[#1F6E4A] border-[#ABEFC6]"
      : assessment.tier === "Tailor-Friendly"
      ? "bg-[#FFFAEB] text-[#9A5B0A] border-[#FEDF89]"
      : "bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]";

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8"
      >
        {/* Editorial Hero */}
        <section className="no-print mb-6 rounded-2xl border border-[#E7E2DA] bg-gradient-to-br from-white via-[#FAF8F5] to-[#F3EDE4] p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E2DA] bg-white px-3 py-1 text-xs font-medium text-[#5C564F]">
                <Accessibility className="h-3.5 w-3.5 text-[#B84A27]" aria-hidden="true" />
                <span>Fashion for Everyone · Powered by Clothsy AI</span>
              </div>
              <h1 className="mt-3 font-serif text-3xl font-medium tracking-tight text-[#171614] sm:text-4xl">
                Every fitting room assumes you can stand up.{" "}
                <span className="italic text-[#B84A27]">Ours starts seated.</span>
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4E4841] sm:text-base">
                See how real garments drape on your seated body before you buy — with
                wheel-snag warnings, push-rim sleeve checks, lap-bunching alerts, and a
                one-click Tailor Fit Spec Card.
              </p>
            </div>

            <Link
              href="/why-seated"
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#171614] bg-[#171614] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2C2A27]"
            >
              <span>See Standing vs. Seated Proof</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Chair & Posture Profile Selector */}
          <div className="mt-5 border-t border-[#E7E2DA] pt-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B645C]">
                Your Chair / Posture Profile (Live-Updates Fit Scores &amp; Tailor Specs)
              </span>
              <span className="text-xs text-[#6B645C]">
                {CHAIR_PROFILES.find((c) => c.id === chairProfile)?.description}
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Chair or seated posture profile"
              className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              {CHAIR_PROFILES.map((profile) => {
                const selected = chairProfile === profile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setChairProfile(profile.id)}
                    className={`flex min-h-[48px] items-center justify-between rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-all ${
                      selected
                        ? "border-[#B84A27] bg-[#171614] text-white shadow-xs"
                        : "border-[#E0D9CE] bg-white text-[#3D3934] hover:border-[#B8B0A4]"
                    }`}
                  >
                    <span>{profile.label}</span>
                    {selected && (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-[#F4A285]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Main 2-Column Fitting Studio */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Photo Gate + Adaptive Rack */}
          <div className="no-print space-y-5 lg:col-span-5">
            <PhotoUploadGate
              photoPreviewUrl={photoPreviewUrl}
              photoLabel={photoLabel}
              isBuiltInSeatedModel={isBuiltInSeatedModel}
              gateResult={gateResult}
              isChecking={isChecking}
              consentChecked={consentChecked}
              onConsentChange={setConsentChecked}
              onFileSelected={handleFileSelected}
              onClearPhoto={handleClearPhoto}
            />

            <GarmentStrip
              garments={GARMENTS}
              selectedId={selectedGarment.id}
              chairProfile={chairProfile}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              onSelectGarment={(g) => runLiveTryOn(g, false)}
              disabled={isBusy}
              isBuiltInSeatedModel={isBuiltInSeatedModel}
            />
          </div>

          {/* Right Column: Interactive Seated Canvas + Seated Fit Intelligence */}
          <div className="space-y-5 lg:col-span-7">
            <section
              aria-labelledby="stage-heading"
              className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B84A27]">
                    Step 3 · Seated Fit Preview
                  </span>
                  <h2
                    id="stage-heading"
                    className="mt-0.5 font-serif text-2xl font-medium text-[#171614]"
                  >
                    {selectedGarment.name}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tierTone}`}
                  >
                    <span>Seated Fit {assessment.score}/100</span>
                    <span>·</span>
                    <span>{assessment.tier}</span>
                  </span>

                  {activeResultImage && (
                    <button
                      type="button"
                      onClick={() => setShowPins((s) => !s)}
                      aria-pressed={showPins}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        showPins
                          ? "border-[#171614] bg-[#171614] text-white"
                          : "border-[#E0D9CE] bg-[#FAF8F5] text-[#3D3934] hover:bg-[#EFECE6]"
                      }`}
                    >
                      <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{showPins ? "Hide Fit Pins" : "Show Fit Pins"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Error Banner */}
              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] p-3.5 text-sm text-[#B42318]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Canvas Area */}
              <div className="mt-4">
                {isBusy ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex aspect-[3/4] w-full flex-col items-center justify-center rounded-2xl border border-[#E7E2DA] bg-[#FAF8F5] p-6 text-center"
                  >
                    <RefreshCw
                      className="h-9 w-9 animate-spin text-[#B84A27]"
                      aria-hidden="true"
                    />
                    <p className="mt-4 font-serif text-xl font-medium text-[#171614]">
                      {stage === "prepping"
                        ? "Framing seated portrait (preserving chair & armrests)..."
                        : stage === "calling"
                        ? `Draping ${selectedGarment.name} via Clothsy AI...`
                        : "Verifying garment color & seated posture preservation..."}
                    </p>
                    <p className="mt-1.5 max-w-sm text-xs text-[#6B645C]">
                      Live Clothsy AI virtual try-on typically completes in 17–23 seconds.
                    </p>
                  </div>
                ) : activeResultImage && photoPreviewUrl ? (
                  <div className="space-y-3">
                    <BeforeAfterSlider
                      beforeSrc={photoPreviewUrl}
                      afterSrc={activeResultImage}
                      beforeLabel="Original Seated"
                      afterLabel={selectedGarment.name}
                      altSubject={`Seated try-on of ${selectedGarment.name}`}
                      pins={assessment.pins}
                      showPins={showPins}
                      activePinId={activePinId}
                      onSelectPin={setActivePinId}
                    />

                    {/* Telemetry + Tailor Spec CTA Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#4E4841]">
                        {tryOnResult ? (
                          <>
                            <span className="inline-flex items-center gap-1 font-medium text-[#1F6E4A]">
                              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                              Verified {tryOnResult.finalAttempt.verification.score}/100
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              {(tryOnResult.totalMs / 1000).toFixed(1)}s
                            </span>
                            {tryOnResult.retried && (
                              <span className="rounded-full bg-[#FFFAEB] px-2 py-0.5 font-medium text-[#9A5B0A]">
                                Auto-retried once
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 font-medium text-[#1F6E4A]">
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              Verified Live Clothsy Seated Render
                            </span>
                            {selectedGarment.adaptive.seatedLiveMs && (
                              <span className="font-mono text-[#6B645C]">
                                {(selectedGarment.adaptive.seatedLiveMs / 1000).toFixed(1)}s live
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {showcaseImageUrl && !tryOnResult && (
                          <button
                            type="button"
                            onClick={() => runLiveTryOn(selectedGarment, true)}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4CEC4] bg-white px-3.5 py-2 text-xs font-semibold text-[#171614] hover:bg-[#EFECE6]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Re-Run Live</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setTailorModalOpen(true)}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#B84A27] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#9E3D1E]"
                        >
                          <Scissors className="h-4 w-4" aria-hidden="true" />
                          <span>Tailor &amp; Caregiver Fit Card</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex aspect-[3/4] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6CEC2] bg-[#FAF8F5] p-6 text-center">
                    <div className="h-28 w-24 overflow-hidden rounded-xl border border-[#E7E2DA] bg-white shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selectedGarment.imagePath}
                        alt={selectedGarment.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <h3 className="mt-4 font-serif text-xl font-medium text-[#171614]">
                      Ready to see {selectedGarment.name} seated?
                    </h3>
                    <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#5C564F]">
                      {photoPreviewUrl
                        ? "Tap below to run a live Clothsy AI seated try-on (or pick a garment with Instant Live preview)."
                        : "Start in 1 click with the Built-In Seated Model on the left, or upload your own seated portrait."}
                    </p>
                    <button
                      type="button"
                      disabled={!canTryOn}
                      onClick={() => runLiveTryOn(selectedGarment, false)}
                      className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#171614] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2C2A27] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>Try On Seated</span>
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Seated Fit Intelligence Panel (Always visible, live-updates with garment & chair profile!) */}
            <section
              aria-labelledby="seated-intel-heading"
              className="no-print rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B84A27]">
                    Seated-Fit Intelligence
                  </span>
                  <h3
                    id="seated-intel-heading"
                    className="mt-0.5 text-base font-semibold text-[#171614]"
                  >
                    What Changes When You Sit Down
                  </h3>
                </div>
                <span className="rounded-lg bg-[#FAF8F5] px-2.5 py-1 font-mono text-xs text-[#5C564F]">
                  Est. Hem Ride-Up: +{assessment.hemRideUpInches}&quot;
                </span>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-[#3D3934]">
                {assessment.summary}
              </p>

              {/* 4 Zone Quick Cards */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {assessment.pins.map((pin) => {
                  const isHigh = pin.status === "high";
                  const isMod = pin.status === "moderate";
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => {
                        setShowPins(true);
                        setActivePinId(pin.id);
                      }}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        activePinId === pin.id
                          ? "border-[#171614] bg-[#FAF8F5]"
                          : "border-[#E7E2DA] bg-[#FAF8F5]/50 hover:bg-[#FAF8F5]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#171614]">
                          {pin.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            isHigh
                              ? "bg-[#FEF3F2] text-[#B42318]"
                              : isMod
                              ? "bg-[#FFFAEB] text-[#9A5B0A]"
                              : "bg-[#ECFDF3] text-[#1F6E4A]"
                          }`}
                        >
                          {isHigh && (
                            <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                          )}
                          {pin.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#3D3934]">
                        {pin.headline}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#6B645C]">
                        {pin.detail}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Standing vs Seated Reality Rows */}
              <div className="mt-4 divide-y divide-[#EFECE6] rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]/70">
                {assessment.standingVsSeatedNotes.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 p-3 text-xs sm:grid-cols-2 sm:gap-4"
                  >
                    <div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B645C]">
                        Standing Store Assumption
                      </span>
                      <p className="mt-0.5 text-[#5C564F]">{row.standingAssumption}</p>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B84A27]">
                        Seated Reality
                      </span>
                      <p className="mt-0.5 font-medium text-[#171614]">
                        {row.seatedReality}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* Accessible Footer with Rights Attribution */}
      <footer className="no-print mt-10 border-t border-[#E7E2DA] bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 px-4 text-xs text-[#6B645C] sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong className="text-[#171614]">Seated</strong> · Built for HackTheFashion
            Global &apos;26 (Fashion for Everyone) using the Clothsy AI Try-On API.
          </p>
          <p>
            Built-in seated portrait: <em>Disabled And Here</em> (CC BY 4.0) · Garments:
            Wikimedia Commons &amp; The Met Open Access (CC0 / CC BY-SA).
          </p>
        </div>
      </footer>

      {/* Tailor & Caregiver Fit Spec Card Modal */}
      {activeResultImage && (
        <TailorFitCardModal
          open={tailorModalOpen}
          onClose={() => setTailorModalOpen(false)}
          garment={selectedGarment}
          assessment={assessment}
          tryOnImageSrc={activeResultImage}
        />
      )}
    </div>
  );
}
