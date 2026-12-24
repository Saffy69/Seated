import Link from "next/link";
import {
  Accessibility,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Scissors,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { GARMENTS } from "@/lib/garments";
import { assessSeatedFit } from "@/lib/seated-fit";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Standing vs. Seated — Seated Virtual Fitting Room",
  description:
    "Real live Clothsy AI side-by-side comparisons showing why standing product photos mislead wheelchair users and seated shoppers.",
};

const SHOWCASE_ORDER = [
  "crimson-wool-coat",
  "washed-denim-jacket",
  "rose-gingham-shirt",
] as const;

const STANDING_TIMINGS_MS: Record<string, number> = {
  "crimson-wool-coat": 18540,
  "washed-denim-jacket": 17698,
  "rose-gingham-shirt": 31138,
};

const PAIR_HEADLINES: Record<
  string,
  { eyebrow: string; verdict: string; highlight: string }
> = {
  "crimson-wool-coat": {
    eyebrow: "Case 01 · The Hidden Wheel-Snag Trap",
    verdict: "Looks effortless standing. Creates immediate wheel-snag & backrest bulk seated.",
    highlight:
      "On a standing model, a full-length wool coat hangs in a clean vertical column. Seated, the hem drops directly into side spokes and casters while the front pulls up ~4.5 in and heavy wool folds behind the lower back.",
  },
  "washed-denim-jacket": {
    eyebrow: "Case 02 · Why Cropped Front-Open Cuts Win",
    verdict: "Clean lap clearance, front-opening buttons, and zero wheel interference.",
    highlight:
      "The cropped trucker hem finishes right at the seated waist crease with only ~1.5 in of natural ride-up. Front buttons remove overhead lifting, making it a strong everyday staple out of the box.",
  },
  "rose-gingham-shirt": {
    eyebrow: "Case 03 · Easy Dressing, One Smart Cuff Fix",
    verdict: "Zero overhead lift to put on — just watch full-length cuffs on manual push rims.",
    highlight:
      "Full front buttons make seated dressing straightforward, and lightweight cotton avoids thick backrest pressure. Adding a quick 1.5 in roll-tab or cuff taper keeps sleeves clean off manual wheelchair tires.",
  },
};

export default function WhySeatedPage() {
  const showcaseGarments = SHOWCASE_ORDER.map((id) =>
    GARMENTS.find((g) => g.id === id)
  ).filter((g): g is NonNullable<typeof g> => Boolean(g));

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#171614]">
      <SiteHeader />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {/* Back link & Editorial Hero */}
        <div className="mb-8">
          <Link
            href="/"
            className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-[#57514A] transition-colors hover:text-[#171614]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Fitting Room
          </Link>

          <div className="rounded-3xl border border-[#E7E2DA] bg-white p-6 shadow-[0_1px_3px_rgba(23,22,20,0.04)] sm:p-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E7DDD5] bg-[#FDF6F2] px-3 py-1 text-xs font-semibold text-[#B84A27]">
              <Accessibility className="h-3.5 w-3.5" aria-hidden="true" />
              Standing vs. Seated · Live Clothsy AI Proof
            </div>

            <h1 className="mt-4 max-w-3xl font-serif text-3xl font-medium leading-[1.12] tracking-tight text-[#171614] sm:text-5xl">
              Every fitting room assumes you can stand up.
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#4F4A44]">
              Over 130 million people worldwide use a wheelchair—and millions more shop from a
              seated posture—yet every product photo and AI try-on assumes vertical legs, hanging
              arms, and standing balance. Here are three real, unedited{" "}
              <strong className="font-semibold text-[#171614]">Clothsy AI</strong> try-on pairs
              comparing the exact same garments standing vs. seated.
            </p>

            {/* Proof KPI Strip */}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#ECE7DF] bg-[#FAF8F5] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6B645C]">
                  Live Clothsy Seated Renders
                </div>
                <div className="mt-1 font-serif text-2xl font-medium text-[#171614]">
                  3 / 3 Preserved
                </div>
                <p className="mt-1 text-xs text-[#57514A]">
                  Wheelchair frame, armrests, wheels, and face preserved with zero hallucinated
                  standing legs.
                </p>
              </div>

              <div className="rounded-2xl border border-[#ECE7DF] bg-[#FAF8F5] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6B645C]">
                  Real Seated Inference Time
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#171614]">
                  19.7s – 37.3s
                </div>
                <p className="mt-1 text-xs text-[#57514A]">
                  End-to-end live Clothsy API timings including ~223ms Seated Framing Prep (127 KB
                  upload).
                </p>
              </div>

              <div className="rounded-2xl border border-[#ECE7DF] bg-[#FAF8F5] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6B645C]">
                  Actionable Ergonomic Delta
                </div>
                <div className="mt-1 font-serif text-2xl font-medium text-[#B84A27]">
                  36 to 87 / 100
                </div>
                <p className="mt-1 text-xs text-[#57514A]">
                  Instant Seated Fit Scores, 4-zone anatomy pins, and printable Tailor Alteration
                  Cards.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Real Standing vs. Seated Comparison Cards */}
        <section aria-labelledby="comparison-heading" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6B645C]">
                Side-by-Side Evidence
              </span>
              <h2
                id="comparison-heading"
                className="mt-1 font-serif text-2xl font-medium text-[#171614] sm:text-3xl"
              >
                Same Garment. Completely Different Reality.
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              All 6 images generated live via Clothsy AI API
            </span>
          </div>

          <div className="space-y-8">
            {showcaseGarments.map((garment) => {
              const assessment = assessSeatedFit(garment, "manual");
              const story = PAIR_HEADLINES[garment.id];
              const standingMs = STANDING_TIMINGS_MS[garment.id];
              const seatedMs = garment.adaptive.seatedLiveMs;
              const isHighRisk = assessment.tier === "High Seated Risk";
              const isSeatedReady = assessment.tier === "Seated-Ready";

              return (
                <article
                  key={garment.id}
                  className="overflow-hidden rounded-3xl border border-[#E7E2DA] bg-white shadow-[0_1px_3px_rgba(23,22,20,0.04)]"
                >
                  {/* Card Header */}
                  <div className="flex flex-col gap-4 border-b border-[#EFEBE4] bg-[#FCFAF7] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                    <div className="flex items-start gap-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={garment.imagePath}
                        alt={garment.name}
                        className="h-16 w-14 shrink-0 rounded-xl border border-[#E7E2DA] bg-white object-contain p-1"
                      />
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#B84A27]">
                          {story.eyebrow}
                        </p>
                        <h3 className="mt-0.5 font-serif text-xl font-medium text-[#171614] sm:text-2xl">
                          {garment.name}
                        </h3>
                        <p className="mt-1 text-sm text-[#4F4A44]">{story.verdict}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                          isSeatedReady
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : isHighRisk
                            ? "border-rose-200 bg-rose-50 text-rose-800"
                            : "border-amber-200 bg-amber-50 text-amber-900"
                        }`}
                      >
                        {isHighRisk ? (
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {assessment.score}/100 · {assessment.tier}
                      </span>
                    </div>
                  </div>

                  {/* Side-by-side Live Clothsy Images */}
                  <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2 sm:p-6">
                    {/* Standing Column */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6B645C]">
                          What Every Store Shows (Standing)
                        </span>
                        {standingMs && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6B645C]">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {(standingMs / 1000).toFixed(1)}s live
                          </span>
                        )}
                      </div>
                      <div className="overflow-hidden rounded-2xl border border-[#E7E2DA] bg-[#F5F2ED]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={garment.adaptive.standingShowcaseImage}
                          alt={`Standing virtual try-on of ${garment.name}`}
                          className="aspect-[3/4] w-full object-cover"
                        />
                      </div>
                      <p className="text-xs leading-relaxed text-[#57514A]">
                        <strong className="font-semibold text-[#171614]">
                          Standing assumption:
                        </strong>{" "}
                        {assessment.standingVsSeatedNotes[0].standingAssumption}
                      </p>
                    </div>

                    {/* Seated Column */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#B84A27]">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          What Seated Reveals (Manual Wheelchair)
                        </span>
                        {seatedMs && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6B645C]">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {(seatedMs / 1000).toFixed(1)}s live
                          </span>
                        )}
                      </div>
                      <div className="overflow-hidden rounded-2xl border-2 border-[#B84A27]/35 bg-[#F5F2ED]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={garment.adaptive.seatedShowcaseImage}
                          alt={`Seated wheelchair virtual try-on of ${garment.name}`}
                          className="aspect-[3/4] w-full object-cover"
                        />
                      </div>
                      <p className="text-xs leading-relaxed text-[#57514A]">
                        <strong className="font-semibold text-[#171614]">Seated reality:</strong>{" "}
                        {story.highlight}
                      </p>
                    </div>
                  </div>

                  {/* Ergonomic Metrics & Tailor Spec Strip */}
                  <div className="grid grid-cols-1 gap-4 border-t border-[#EFEBE4] bg-[#FAF8F5] p-5 sm:grid-cols-3 sm:p-6">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6B645C]">
                        Wheel & Hem Geometry
                      </div>
                      <p className="mt-1 text-sm font-medium text-[#171614]">
                        {assessment.wheelSnagRisk === "high"
                          ? "High wheel-snag risk"
                          : assessment.wheelSnagRisk === "moderate"
                          ? "Moderate side drape"
                          : "Wheel-safe hem"}{" "}
                        · +{assessment.hemRideUpInches}&quot; ride-up
                      </p>
                      <p className="mt-0.5 text-xs text-[#57514A]">
                        Closure: {garment.adaptive.closureLabel} (
                        {garment.adaptive.overheadRequired ? "overhead" : "no overhead lift"})
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#B84A27]">
                        <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                        Top Tailor Spec ({assessment.alterations[0].estimatedCostUsd})
                      </div>
                      <p className="mt-1 text-sm font-medium text-[#171614]">
                        {assessment.alterations[0].area}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#57514A]">
                        {assessment.alterations[0].instruction}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Architecture & Responsible AI */}
        <section
          aria-labelledby="engineering-heading"
          className="mt-12 rounded-3xl border border-[#E7E2DA] bg-white p-6 shadow-[0_1px_3px_rgba(23,22,20,0.04)] sm:p-8"
        >
          <div className="mb-6">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6B645C]">
              Beyond a Thin Wrapper
            </span>
            <h2
              id="engineering-heading"
              className="mt-1 font-serif text-2xl font-medium text-[#171614] sm:text-3xl"
            >
              How Seated Works Under the Hood
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#ECE7DF] bg-[#FAF8F5] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#171614]">
                <Cpu className="h-4 w-4 text-[#B84A27]" aria-hidden="true" />
                Seated Framing Preprocessor
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#4F4A44]">
                Standard try-on pipelines center-crop vertically, slicing off wheelchair armrests
                and confusing pose models. Seated detects portrait vs. wide wheelchair aspect ratios
                server-side with <code className="font-mono text-[#171614]">sharp</code>,
                preserves chair width inside a warm-neutral 3:4 canvas, lifts dim indoor exposure,
                and compresses to ~127 KB MozJPEG in ~223ms.
              </p>
            </div>

            <div className="rounded-2xl border border-[#ECE7DF] bg-[#FAF8F5] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#171614]">
                <ShieldCheck className="h-4 w-4 text-[#B84A27]" aria-hidden="true" />
                0-Credit Gatekeeper + Clothsy Verifier
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#4F4A44]">
                Every uploaded photo is checked locally in &lt;150ms for resolution, blur, and
                lighting before spending an API credit. Live calls run server-side only with SHA-256
                24-hour Clothsy image upload deduplication, garment{" "}
                <code className="font-mono text-[#171614]">title</code> hints, CIELAB output
                verification, and an automatic single retry if Attempt #1 fails.
              </p>
            </div>

            <div className="rounded-2xl border border-[#ECE7DF] bg-[#FAF8F5] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#171614]">
                <Accessibility className="h-4 w-4 text-[#B84A27]" aria-hidden="true" />
                WCAG-First Accessible Interface
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#4F4A44]">
                Built with 44px+ hit targets for motor-control comfort, full keyboard control on
                the before/after slider (<code className="font-mono text-[#171614]">Arrow</code> /{" "}
                <code className="font-mono text-[#171614]">Shift+Arrow</code> /{" "}
                <code className="font-mono text-[#171614]">Home</code> /{" "}
                <code className="font-mono text-[#171614]">End</code>), high-contrast focus rings,{" "}
                <code className="font-mono text-[#171614]">aria-live</code> pin callouts,{" "}
                <code className="font-mono text-[#171614]">prefers-reduced-motion</code> support,
                and a printable Tailor Fit Card.
              </p>
            </div>

            <div className="rounded-2xl border border-[#ECE7DF] bg-[#FAF8F5] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#171614]">
                <CheckCircle2 className="h-4 w-4 text-[#B84A27]" aria-hidden="true" />
                Responsible Image Use & Consent
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#4F4A44]">
                Explicit adult (18+) and likeness consent is enforced on both client and server
                (<code className="font-mono text-[#171614]">POST /api/tryon</code> rejects
                unconsented requests with <code className="font-mono text-[#171614]">400</code>).
                The <code className="font-mono text-[#171614]">CLOTHSY_API_KEY</code> never leaves
                the Next.js server, and no minors or unconsented portraits are used.
              </p>
            </div>
          </div>
        </section>

        {/* Open Licensing & Attribution */}
        <section
          aria-labelledby="attribution-heading"
          className="mt-8 rounded-2xl border border-[#E7E2DA] bg-[#F5F2EC] p-5 text-xs leading-relaxed text-[#57514A]"
        >
          <h2 id="attribution-heading" className="font-semibold text-[#171614]">
            Rights-Cleared Media & Attribution
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong className="text-[#171614]">Built-in Seated Model:</strong> Photograph from{" "}
              <em>Disabled And Here</em> (Affect the Verb), licensed under{" "}
              <strong className="text-[#171614]">CC BY 4.0</strong> — an inclusive stock photo
              collection created with explicit model consent for public reuse.
            </li>
            <li>
              <strong className="text-[#171614]">Garment Catalog (6 pieces):</strong> Rights-cleared
              CC0 Public Domain &amp; CC BY-SA 3.0 / 4.0 photographs sourced from Wikimedia Commons
              and The Metropolitan Museum of Art Open Access collection.
            </li>
          </ul>
        </section>

        {/* Bottom CTA */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-3xl bg-[#171614] p-6 text-[#FAF8F5] sm:flex-row sm:p-8">
          <div>
            <h2 className="font-serif text-2xl font-medium">
              Try the Seated Fitting Room yourself.
            </h2>
            <p className="mt-1 text-sm text-[#D6CFC6]">
              Switch between Manual Chair, Power Chair, and Seated Posture — or upload your own
              portrait for a live Clothsy AI try-on.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-2xl bg-[#B84A27] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#9E3D1E]"
          >
            Open Fitting Room
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </main>
    </div>
  );
}
