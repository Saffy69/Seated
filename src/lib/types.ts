export type GarmentCategory = "upper_body" | "outerwear" | "dress";

export type ChairProfile = "manual" | "power" | "seated";

export type AdaptiveFilter =
  | "all"
  | "wheel_safe"
  | "no_overhead"
  | "push_friendly"
  | "low_bunching";

export type SeatedRiskLevel = "low" | "moderate" | "high";

export type ClosureType = "front_button" | "pullover" | "back_zip";

export type SleeveLength = "short" | "long_cuffed" | "long_tailored" | "sleeveless";

export type HemLength = "cropped" | "hip" | "mid_thigh" | "full_length";

export interface GarmentAdaptiveMeta {
  closureType: ClosureType;
  closureLabel: string;
  overheadRequired: boolean;
  sleeveLength: SleeveLength;
  hemLength: HemLength;
  baseWheelSnagRisk: SeatedRiskLevel;
  baseLapBunching: SeatedRiskLevel;
  hemRideUpInches: number;
  backSeamBulk: SeatedRiskLevel;
  shoulderMobility: "relaxed" | "structured" | "fitted";
  /** Optional pre-verified live Clothsy seated try-on image for the built-in seated model */
  seatedShowcaseImage?: string;
  /** Real live Clothsy standing try-on image for Standing vs. Seated comparison */
  standingShowcaseImage?: string;
  /** Seated try-on latency from live Clothsy run (if pre-audited) */
  seatedLiveMs?: number;
}

export interface Garment {
  id: string;
  name: string;
  subtitle: string;
  category: GarmentCategory;
  imagePath: string;
  /** Primary expected RGB color of the garment (used by deterministic verifier) */
  dominantRgb: [number, number, number];
  /** Human-readable color label */
  colorName: string;
  /** Why this garment is in the 6-item collection */
  stressTestNote: string;
  /** Explicit rights / license statement for hackathon rules */
  license: string;
  priceUsd: number;
  adaptive: GarmentAdaptiveMeta;
}

export interface SeatedZonePin {
  id: "shoulder" | "sleeve" | "lap" | "hem";
  label: string;
  status: SeatedRiskLevel;
  /** Coordinates in percent (0-100) on the 3:4 try-on canvas */
  xPct: number;
  yPct: number;
  headline: string;
  detail: string;
}

export interface TailorAlteration {
  area: string;
  priority: "recommended" | "optional" | "essential";
  instruction: string;
  estimatedCostUsd: string;
}

export interface SeatedFitAssessment {
  score: number; // 0-100
  tier: "Seated-Ready" | "Tailor-Friendly" | "High Seated Risk";
  chairProfile: ChairProfile;
  summary: string;
  wheelSnagRisk: SeatedRiskLevel;
  lapBunching: SeatedRiskLevel;
  rimClearance: SeatedRiskLevel;
  closureEase: "easy_seated" | "moderate" | "overhead_pull";
  hemRideUpInches: number;
  pins: SeatedZonePin[];
  alterations: TailorAlteration[];
  standingVsSeatedNotes: {
    standingAssumption: string;
    seatedReality: string;
  }[];
}

export type GateCheckStatus = "pass" | "warn" | "fail";

export interface GateCheckItem {
  id: "resolution" | "aspect" | "lighting" | "sharpness" | "framing";
  label: string;
  status: GateCheckStatus;
  valueLabel: string;
  message: string;
  fixHint?: string;
}

export interface GatekeeperResult {
  passed: boolean;
  elapsedMs: number;
  width: number;
  height: number;
  fileSizeKb: number;
  checks: GateCheckItem[];
  summary: string;
}

export interface VerificationResult {
  passed: boolean;
  score: number; // 0-100 composite
  colorMatchScore: number; // 0-100 (CIELAB distance)
  torsoChangeScore: number; // 0-100 (did garment actually apply)
  facePreservationScore: number; // 0-100 (did face stay intact)
  elapsedMs: number;
  failureReasons: string[];
}

export interface AttemptRecord {
  attemptNumber: 1 | 2;
  adjustment: "standard_prep" | "seated_framing" | "tighter_torso_crop" | "raw_baseline";
  clothsyMs: number;
  verifyMs: number;
  verification: VerificationResult;
  outputImageDataUrl?: string;
}

export type PipelineMode = "first_take" | "baseline";

export interface TryOnResponse {
  ok: boolean;
  mode: PipelineMode;
  providerMode: "mock" | "live";
  garmentId: string;
  cached: boolean;
  inputBytesRaw: number;
  inputBytesPrepped: number;
  prepMs: number;
  totalMs: number;
  retried: boolean;
  recoveredOnRetry: boolean;
  finalAttempt: AttemptRecord;
  attempts: AttemptRecord[];
  resultImageDataUrl: string;
  creditsUsedThisRequest: number;
  liveCreditsUsedTotal: number;
  liveCreditsCap: number;
  error?: string;
}

export interface ProofGarmentEntry {
  garmentId: string;
  garmentName: string;
  category: GarmentCategory;
  garmentImage: string;
  modelImage: string;
  baseline: {
    status: "pass" | "fail";
    totalMs: number;
    uploadKb: number;
    outputImage: string;
    colorMatchScore: number;
    torsoChangeScore: number;
    facePreservationScore: number;
    failureNote?: string;
  };
  firstTake: {
    status: "pass" | "fail";
    totalMs: number;
    prepMs: number;
    uploadKb: number;
    retried: boolean;
    recoveredOnRetry: boolean;
    outputImage: string;
    colorMatchScore: number;
    torsoChangeScore: number;
    facePreservationScore: number;
    failureNote?: string;
  };
  verdict: string;
  fixKeptOrCut: string;
}

export interface ProofDataset {
  generatedAt: string;
  sourceMode: "mock_preview" | "live_clothsy";
  notes: string;
  badPhotosBlockedByGatekeeper: number;
  creditsSavedByGatekeeper: number;
  entries: ProofGarmentEntry[];
}
