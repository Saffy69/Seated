import type {
  AdaptiveFilter,
  ChairProfile,
  Garment,
  SeatedFitAssessment,
  SeatedRiskLevel,
  SeatedZonePin,
  TailorAlteration,
} from "./types";

export const CHAIR_PROFILES: {
  id: ChairProfile;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: "manual",
    label: "Manual Wheelchair",
    shortLabel: "Manual Chair",
    description:
      "Prioritizes push-rim sleeve clearance, shoulder propulsion room, and wheel-safe hems.",
  },
  {
    id: "power",
    label: "Power Wheelchair",
    shortLabel: "Power Chair",
    description:
      "Prioritizes joystick-arm cuff clearance, backrest pressure-seam relief, and lap drape.",
  },
  {
    id: "seated",
    label: "Seated / Mobility Aid",
    shortLabel: "Seated Posture",
    description:
      "Prioritizes seated hem ride-up accuracy, easy front-opening closures, and low waist bunching.",
  },
];

export const ADAPTIVE_FILTERS: {
  id: AdaptiveFilter;
  label: string;
  hint: string;
}[] = [
  { id: "all", label: "All 6 Pieces", hint: "Full studio collection" },
  {
    id: "wheel_safe",
    label: "Wheel-Safe Hems",
    hint: "No floor-length or spoke-catching hems",
  },
  {
    id: "no_overhead",
    label: "No Overhead Pullover",
    hint: "Front-opening button or open styles",
  },
  {
    id: "push_friendly",
    label: "Push-Rim Friendly",
    hint: "Short or tapered cuffs that stay off tires",
  },
  {
    id: "low_bunching",
    label: "Low Lap Bunching",
    hint: "Cropped or lightweight waist drape",
  },
];

export function matchesAdaptiveFilter(
  garment: Garment,
  filter: AdaptiveFilter
): boolean {
  const a = garment.adaptive;
  switch (filter) {
    case "all":
      return true;
    case "wheel_safe":
      return a.baseWheelSnagRisk === "low";
    case "no_overhead":
      return !a.overheadRequired;
    case "push_friendly":
      return a.sleeveLength === "short" || a.sleeveLength === "sleeveless" || a.sleeveLength === "long_cuffed";
    case "low_bunching":
      return a.baseLapBunching === "low";
  }
}

/**
 * Deterministic adaptive ergonomic engine.
 * Evaluates a garment's physical construction against the shopper's seated posture
 * and wheelchair profile to produce real, actionable fit intelligence and tailor specs.
 */
export function assessSeatedFit(
  garment: Garment,
  chairProfile: ChairProfile
): SeatedFitAssessment {
  const a = garment.adaptive;

  // Start from 100 and deduct real ergonomic penalties based on garment geometry + chair profile
  let score = 96;

  // 1. Wheel-snag risk (heavier penalty for manual/power chairs with wheels/casters)
  let wheelSnagRisk: SeatedRiskLevel = a.baseWheelSnagRisk;
  if (chairProfile === "seated" && wheelSnagRisk === "high") {
    wheelSnagRisk = "moderate";
  }
  if (wheelSnagRisk === "high") score -= 32;
  else if (wheelSnagRisk === "moderate") score -= 12;

  // 2. Lap bunching & back-seam pressure
  let lapBunching: SeatedRiskLevel = a.baseLapBunching;
  if (lapBunching === "high") score -= 14;
  else if (lapBunching === "moderate") score -= 7;

  if (chairProfile === "power" && a.backSeamBulk === "high") {
    score -= 8; // Prolonged backrest contact magnifies thick seams
  } else if (a.backSeamBulk === "high") {
    score -= 4;
  }

  // 3. Sleeve & push-rim / joystick clearance
  let rimClearance: SeatedRiskLevel = "low";
  if (a.sleeveLength === "long_tailored") {
    rimClearance = chairProfile === "manual" ? "high" : "moderate";
    score -= chairProfile === "manual" ? 10 : 5;
  } else if (a.sleeveLength === "long_cuffed") {
    rimClearance = chairProfile === "manual" ? "moderate" : "low";
    score -= chairProfile === "manual" ? 5 : 2;
  }

  // 4. Shoulder / armhole propulsion room
  if (chairProfile === "manual" && a.shoulderMobility === "structured") {
    score -= 4;
  } else if (chairProfile === "manual" && a.shoulderMobility === "fitted") {
    score -= 8;
  }

  // 5. Dressing closure ease
  const closureEase: SeatedFitAssessment["closureEase"] = !a.overheadRequired
    ? "easy_seated"
    : a.closureType === "back_zip"
    ? "overhead_pull"
    : "moderate";

  if (a.overheadRequired) {
    score -= chairProfile === "seated" ? 6 : 4;
  }
  if (a.closureType === "back_zip") {
    score -= 8;
  }

  score = Math.max(25, Math.min(98, Math.round(score)));

  const tier: SeatedFitAssessment["tier"] =
    score >= 82
      ? "Seated-Ready"
      : score >= 65
      ? "Tailor-Friendly"
      : "High Seated Risk";

  // Build 4 anatomical overlay pins positioned for a 3:4 seated portrait
  const shoulderStatus: SeatedRiskLevel =
    chairProfile === "manual" && a.shoulderMobility !== "relaxed"
      ? "moderate"
      : "low";

  const pins: SeatedZonePin[] = [
    {
      id: "shoulder",
      label: chairProfile === "manual" ? "Shoulder / Push Zone" : "Shoulder & Upper Back",
      status: shoulderStatus,
      xPct: 32,
      yPct: 37,
      headline:
        shoulderStatus === "low"
          ? "Comfortable upper-body range"
          : "Check armhole ease for wheel push",
      detail:
        a.shoulderMobility === "relaxed"
          ? "Soft shoulder seam allows full forward reach without pulling across the upper back."
          : chairProfile === "manual"
          ? "Structured shoulder seam can tighten during forward propulsion; size up or ask a tailor for gusset ease if snug."
          : "Structured shoulder holds crisp shape while seated without slipping off the shoulder line.",
    },
    {
      id: "sleeve",
      label:
        chairProfile === "manual"
          ? "Sleeve / Push-Rim Clearance"
          : chairProfile === "power"
          ? "Sleeve / Joystick Clearance"
          : "Sleeve Length",
      status: rimClearance,
      xPct: 74,
      yPct: 54,
      headline:
        rimClearance === "low"
          ? "Clear of rims & armrests"
          : rimClearance === "moderate"
          ? "Roll or cuff 1.5 in for clean reach"
          : "Long cuff contacts push rims",
      detail:
        a.sleeveLength === "short" || a.sleeveLength === "sleeveless"
          ? "Short/open sleeves stay completely clear of tires, push rims, and armrest controls."
          : chairProfile === "manual"
          ? "Full-length cuff sits close to wheel rims during turns — roll up once or add a 1.5 in cuff tab to keep fabric clean."
          : "Watch cuff drag near joystick controller; a light elastic or tapered cuff keeps the wrist clear.",
    },
    {
      id: "lap",
      label: "Lap Fold & Backrest",
      status: lapBunching,
      xPct: 48,
      yPct: 68,
      headline:
        lapBunching === "low"
          ? "Minimal lap bunching"
          : lapBunching === "moderate"
          ? "Mild waist fold when seated"
          : "Heavy lap & lower-back bulk",
      detail:
        a.hemLength === "cropped"
          ? "Cropped hem ends right at the seated waist crease, preventing thick folded fabric across the lap."
          : a.backSeamBulk === "high"
          ? "Heavy wool/lined back panel folds under the lower back against the chair cushion, creating bulk and pressure points on long sits."
          : "Mid-length front gathers slightly at the hip crease; wearing unbuttoned or hemming straight flattens the lap line.",
    },
    {
      id: "hem",
      label: "Hem & Wheel-Snag Check",
      status: wheelSnagRisk,
      xPct: 58,
      yPct: 85,
      headline:
        wheelSnagRisk === "low"
          ? `Wheel-safe hem (+${a.hemRideUpInches}" ride-up)`
          : wheelSnagRisk === "moderate"
          ? `Watch side drape (+${a.hemRideUpInches}" ride-up)`
          : `High wheel-snag risk (+${a.hemRideUpInches}" ride-up)`,
      detail:
        wheelSnagRisk === "high"
          ? `Full-length hem hangs directly over side wheels and casters while front hem rides up ~${a.hemRideUpInches} inches when seated. Needs a seated cutaway or tea-length hem before everyday wear.`
          : wheelSnagRisk === "moderate"
          ? `Longer shirttail/hem shifts ~${a.hemRideUpInches} inches when seated; tuck or hem straight to keep side fabric clear of wheels.`
          : `Hem stays cleanly above the wheel line with only ~${a.hemRideUpInches} inches of natural seated lift.`,
    },
  ];

  // Build tailor-ready alteration specs
  const alterations: TailorAlteration[] = [];

  if (wheelSnagRisk === "high") {
    alterations.push({
      area: "Seated Cutaway Back Hem",
      priority: "essential",
      instruction:
        garment.category === "dress"
          ? "Hem to mid-calf / tea-length (raise 6–8 in) with an angled seated hem so fabric stays clear of front casters and side spokes."
          : "Crop back hem 3.5–4 in to seat-cushion level and add 4 in side vents so the coat drapes beside the hips instead of bunching behind your lower back.",
      estimatedCostUsd: "$25–$45",
    });
  } else if (lapBunching === "moderate" && a.hemLength === "mid_thigh") {
    alterations.push({
      area: "Straight Seated Hem",
      priority: "recommended",
      instruction:
        "Level the curved shirttail by 1.5–2 in into a straight hem so it sits flat across the lap without pooling.",
      estimatedCostUsd: "$15–$22",
    });
  }

  if (rimClearance === "high" || (rimClearance === "moderate" && chairProfile === "manual")) {
    alterations.push({
      area: "Push-Rim Sleeve Taper / Roll Tab",
      priority: rimClearance === "high" ? "recommended" : "optional",
      instruction:
        "Shorten sleeve 1 in or add an interior button roll-tab 1.5 in above the wrist to keep cuffs clean off wheelchair rims.",
      estimatedCostUsd: "$18–$28",
    });
  }

  if (a.closureType === "front_button") {
    alterations.push({
      area: "Magnetic Snap Conversion",
      priority: "optional",
      instruction:
        "Sew concealed flat magnetic snaps behind the top 3–4 buttons (keeping original buttons purely decorative) for fast one-handed seated dressing.",
      estimatedCostUsd: "$20–$35",
    });
  } else if (a.closureType === "back_zip") {
    alterations.push({
      area: "Relocate Zip to Side Seam",
      priority: "essential",
      instruction:
        "Move back zipper to an extended side seam or concealed front-shoulder opening so there is no rigid zipper pressing against the wheelchair backrest.",
      estimatedCostUsd: "$30–$50",
    });
  } else if (a.overheadRequired) {
    alterations.push({
      area: "Shoulder-Snap Ease Opening",
      priority: "optional",
      instruction:
        "Add a discreet 3.5 in hidden snap placket along one shoulder seam if overhead dressing is tiring.",
      estimatedCostUsd: "$22–$32",
    });
  }

  if (alterations.length === 0) {
    alterations.push({
      area: "No Alterations Required",
      priority: "optional",
      instruction:
        "Ready to wear seated out of the box. Verify chest and shoulder ease on the live try-on slider above.",
      estimatedCostUsd: "$0",
    });
  }

  // Standing vs Seated translation rows
  const standingVsSeatedNotes = [
    {
      standingAssumption: `Store photo shows ${a.hemLength.replace("_", " ")} drape falling straight down vertical legs.`,
      seatedReality:
        wheelSnagRisk === "high"
          ? `Seated posture pulls the front hem up ~${a.hemRideUpInches}" while pushing excess fabric into the wheel/caster zone.`
          : `Seated posture lifts the front hem ~${a.hemRideUpInches}" and keeps the hem cleanly above the wheel line.`,
    },
    {
      standingAssumption: `Standard ${a.closureLabel.toLowerCase()} assumes standing balance and full two-handed reach.`,
      seatedReality: !a.overheadRequired
        ? `Front-opening design dresses easily while seated without lifting arms overhead.`
        : a.closureType === "back_zip"
        ? `Back closure is hard to reach seated and presses directly into the wheelchair backrest.`
        : `Pullover entry requires overhead arm lift; stretchy knit eases dressing once over the shoulders.`,
    },
    {
      standingAssumption: "Sleeve length is sized for arms hanging vertically at your sides.",
      seatedReality:
        a.sleeveLength === "short" || a.sleeveLength === "sleeveless"
          ? "Short sleeves avoid wheel-rim dirt and joystick snagging completely."
          : chairProfile === "manual"
          ? "Bent elbows + forward push motion pull cuffs up ~1.5\" at the shoulder while exposing the forearm edge to push rims."
          : "Resting forearms on armrests shifts cuff weight forward near controls.",
    },
  ];

  const summary =
    tier === "Seated-Ready"
      ? `Strong seated geometry for a ${CHAIR_PROFILES.find((c) => c.id === chairProfile)?.shortLabel.toLowerCase()} — clean wheel clearance and balanced torso drape.`
      : tier === "Tailor-Friendly"
      ? `Wearable seated with minor adjustments — watch ${rimClearance !== "low" ? "cuff clearance" : "waist fold"} and consider 1 quick alteration.`
      : `Standing cut creates real seated friction (${wheelSnagRisk === "high" ? "wheel-snag hem" : "backrest bulk"}). Preview it seated first and use the Tailor Spec Card if you love the fabric.`;

  return {
    score,
    tier,
    chairProfile,
    summary,
    wheelSnagRisk,
    lapBunching,
    rimClearance,
    closureEase,
    hemRideUpInches: a.hemRideUpInches,
    pins,
    alterations,
    standingVsSeatedNotes,
  };
}

export function formatTailorNotesText(
  garment: Garment,
  assessment: SeatedFitAssessment
): string {
  const chairLabel =
    CHAIR_PROFILES.find((c) => c.id === assessment.chairProfile)?.label ??
    assessment.chairProfile;

  const lines = [
    `SEATED — ADAPTIVE TAILOR & FIT SPEC CARD`,
    `========================================`,
    `Garment: ${garment.name} (${garment.colorName})`,
    `Chair / Posture Profile: ${chairLabel}`,
    `Seated Fit Score: ${assessment.score}/100 (${assessment.tier})`,
    `Estimated Seated Hem Ride-Up: +${assessment.hemRideUpInches} inches`,
    ``,
    `RECOMMENDED SEATED ALTERATIONS:`,
    ...assessment.alterations.map(
      (alt, i) =>
        `${i + 1}. [${alt.priority.toUpperCase()}] ${alt.area} (${alt.estimatedCostUsd})\n   ${alt.instruction}`
    ),
    ``,
    `SEATED ZONE NOTES:`,
    ...assessment.pins.map(
      (pin) => `- ${pin.label} (${pin.status.toUpperCase()}): ${pin.detail}`
    ),
    ``,
    `Generated by Seated (HackTheFashion Global '26 — powered by Clothsy AI)`,
  ];

  return lines.join("\n");
}
