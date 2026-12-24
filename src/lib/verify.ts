import sharp from "sharp";
import type { Garment, VerificationResult } from "./types";

const GRID_W = 192;
const GRID_H = 256;

interface VerifyInput {
  inputBuffer: Buffer;
  outputBuffer: Buffer;
  garment: Garment;
}

/**
 * Fast (<300ms), deterministic try-on verifier.
 * Compares the try-on result against both the product photo's expected color
 * and the original person photo (torso change sanity + face preservation).
 */
export async function verifyTryOnResult({
  inputBuffer,
  outputBuffer,
  garment,
}: VerifyInput): Promise<VerificationResult> {
  const start = performance.now();

  const [inRaw, outRaw] = await Promise.all([
    sharp(inputBuffer)
      .rotate()
      .resize(GRID_W, GRID_H, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer(),
    sharp(outputBuffer)
      .rotate()
      .resize(GRID_W, GRID_H, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer(),
  ]);

  // 1. Face / Head preservation check (top center box: x 32%-68%, y 8%-28%)
  const faceX0 = Math.floor(GRID_W * 0.32);
  const faceX1 = Math.ceil(GRID_W * 0.68);
  const faceY0 = Math.floor(GRID_H * 0.08);
  const faceY1 = Math.ceil(GRID_H * 0.28);

  let faceDiffSum = 0;
  let faceCount = 0;
  for (let y = faceY0; y < faceY1; y++) {
    for (let x = faceX0; x < faceX1; x++) {
      const idx = (y * GRID_W + x) * 3;
      const diff =
        (Math.abs(inRaw[idx] - outRaw[idx]) +
          Math.abs(inRaw[idx + 1] - outRaw[idx + 1]) +
          Math.abs(inRaw[idx + 2] - outRaw[idx + 2])) /
        3;
      faceDiffSum += diff;
      faceCount++;
    }
  }
  const meanFaceDiff = faceDiffSum / Math.max(1, faceCount);
  const facePreservationScore = clamp(
    Math.round(100 - Math.max(0, meanFaceDiff - 4) * 2.1),
    0,
    100
  );

  // 2. Torso change sanity + garment color fidelity
  const torsoX0 = Math.floor(GRID_W * 0.30);
  const torsoX1 = Math.ceil(GRID_W * 0.70);
  const torsoY0 = Math.floor(GRID_H * 0.36);
  const torsoY1 = Math.ceil(
    GRID_H * (garment.category === "dress" ? 0.78 : 0.66)
  );

  const targetLab = rgbToLab(
    garment.dominantRgb[0],
    garment.dominantRgb[1],
    garment.dominantRgb[2]
  );

  let torsoDiffSum = 0;
  let torsoCount = 0;
  let changedCount = 0;
  let changedR = 0;
  let changedG = 0;
  let changedB = 0;
  const changedDeltaEs: number[] = [];

  for (let y = torsoY0; y < torsoY1; y++) {
    for (let x = torsoX0; x < torsoX1; x++) {
      const idx = (y * GRID_W + x) * 3;
      const diff =
        (Math.abs(inRaw[idx] - outRaw[idx]) +
          Math.abs(inRaw[idx + 1] - outRaw[idx + 1]) +
          Math.abs(inRaw[idx + 2] - outRaw[idx + 2])) /
        3;
      torsoDiffSum += diff;
      torsoCount++;

      if (diff >= 14) {
        const r = outRaw[idx];
        const g = outRaw[idx + 1];
        const b = outRaw[idx + 2];
        changedCount++;
        changedR += r;
        changedG += g;
        changedB += b;
        const pxLab = rgbToLab(r, g, b);
        changedDeltaEs.push(deltaE76(targetLab, pxLab));
      }
    }
  }

  const meanTorsoDiff = torsoDiffSum / Math.max(1, torsoCount);
  const changedFraction = changedCount / Math.max(1, torsoCount);

  const torsoChangeScore = clamp(
    Math.round(
      Math.min(1, meanTorsoDiff / 34) * 55 +
        Math.min(1, changedFraction / 0.48) * 45
    ),
    0,
    100
  );

  // Compute perceptual CIELAB color match on changed torso pixels (or center torso fallback)
  let colorMatchScore: number;
  if (changedDeltaEs.length >= Math.max(25, Math.floor(torsoCount * 0.12))) {
    const meanLab = rgbToLab(
      changedR / changedCount,
      changedG / changedCount,
      changedB / changedCount
    );
    const meanDeltaE = deltaE76(targetLab, meanLab);

    changedDeltaEs.sort((a, b) => a - b);
    const p25DeltaE =
      changedDeltaEs[Math.floor(changedDeltaEs.length * 0.25)] ?? meanDeltaE;

    // Blending mean DeltaE with 25th-percentile DeltaE keeps solid colors strict
    // while allowing patterned garments (e.g. Breton stripes) to score fairly.
    const meanScore = clamp(100 - meanDeltaE * 1.45, 0, 100);
    const p25Score = clamp(100 - p25DeltaE * 1.45, 0, 100);
    colorMatchScore = Math.round(meanScore * 0.55 + p25Score * 0.45);
  } else {
    // Almost nothing changed in the torso — measure center torso vs target color directly
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let n = 0;
    for (let y = Math.floor(GRID_H * 0.4); y < Math.ceil(GRID_H * 0.62); y++) {
      for (let x = Math.floor(GRID_W * 0.36); x < Math.ceil(GRID_W * 0.64); x++) {
        const idx = (y * GRID_W + x) * 3;
        rSum += outRaw[idx];
        gSum += outRaw[idx + 1];
        bSum += outRaw[idx + 2];
        n++;
      }
    }
    const fallbackLab = rgbToLab(rSum / n, gSum / n, bSum / n);
    const fallbackDe = deltaE76(targetLab, fallbackLab);
    colorMatchScore = clamp(Math.round(100 - fallbackDe * 1.6), 0, 100);
  }

  const score = Math.round(
    colorMatchScore * 0.45 +
      torsoChangeScore * 0.35 +
      facePreservationScore * 0.2
  );

  const failureReasons: string[] = [];
  if (torsoChangeScore < 45) {
    failureReasons.push("Garment did not visibly apply to the torso");
  }
  if (colorMatchScore < 52) {
    failureReasons.push(
      `Output color drifted from ${garment.colorName.toLowerCase()} product photo`
    );
  }
  if (facePreservationScore < 65) {
    failureReasons.push("Face/head region shifted too much");
  }

  const passed = failureReasons.length === 0 && score >= 60;

  return {
    passed,
    score,
    colorMatchScore,
    torsoChangeScore,
    facePreservationScore,
    elapsedMs: Math.max(1, Math.round(performance.now() - start)),
    failureReasons,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const sr = srgbToLinear(r / 255);
  const sg = srgbToLinear(g / 255);
  const sb = srgbToLinear(b / 255);

  // sRGB -> XYZ (D65)
  const x = (sr * 0.4124564 + sg * 0.3575761 + sb * 0.1804375) / 0.95047;
  const y = (sr * 0.2126729 + sg * 0.7151522 + sb * 0.072175) / 1.0;
  const z = (sr * 0.0193339 + sg * 0.119192 + sb * 0.9503041) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

function deltaE76(
  a: [number, number, number],
  b: [number, number, number]
): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
