import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { GARMENTS } from "../src/lib/garments.ts";
import { callClothsyTryOn, getProviderMode, loadGarmentBuffer } from "../src/lib/clothsy.ts";
import { prepPersonImage } from "../src/lib/prep.ts";
import { verifyTryOnResult } from "../src/lib/verify.ts";
import type { ProofDataset, ProofGarmentEntry } from "../src/lib/types.ts";

/**
 * First Take A/B Benchmark Runner
 * Runs all 6 rights-cleared garments two ways:
 *   1) Raw Baseline (unprepped photo sent directly, no retry)
 *   2) First Take (3:4 EXIF/exposure prep + deterministic CIELAB/torso/face verifier + 1x retry)
 *
 * Also audits the 2 intentionally bad sample photos against the same gatekeeper thresholds
 * so `badPhotosBlockedByGatekeeper` and `creditsSavedByGatekeeper` reflect real checks.
 *
 * Usage:
 *   npm run benchmark                         # runs in mock mode (0 credits)
 *   CLOTHSY_MODE=live npm run benchmark       # runs live against Clothsy (12-16 credits)
 *   node scripts/run-benchmark.ts --photo public/samples/studio-model-good.jpg
 */

// Load .env.local if present so CLOTHSY_API_KEY / CLOTHSY_MODE work seamlessly from CLI
function loadEnvFile(filename: string) {
  const fullPath = path.join(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const lines = fs.readFileSync(fullPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

async function evaluateGatekeeperServerSide(imagePath: string): Promise<{
  passed: boolean;
  reasons: string[];
}> {
  const buf = fs.readFileSync(imagePath);
  const meta = await sharp(buf).metadata();
  const width = meta.width || 0;
  const height = meta.height || 0;
  const aspect = width / Math.max(1, height);

  const reasons: string[] = [];
  if (width < 400 || height < 520) reasons.push(`low resolution (${width}x${height})`);
  if (aspect > 0.98 || aspect < 0.42) reasons.push(`bad aspect (${aspect.toFixed(2)})`);

  // Downsample to max 256px and mirror client gatekeeper luma + Laplacian variance checks
  const scale = Math.min(1, 256 / Math.max(width, height, 1));
  const cw = Math.max(32, Math.round(width * scale));
  const ch = Math.max(32, Math.round(height * scale));
  const raw = await sharp(buf)
    .resize(cw, ch, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer();

  const gray = new Float32Array(cw * ch);
  let lumSum = 0;
  let darkPixels = 0;
  let blownPixels = 0;
  for (let i = 0; i < cw * ch; i++) {
    const l = 0.299 * raw[i * 3] + 0.587 * raw[i * 3 + 1] + 0.114 * raw[i * 3 + 2];
    gray[i] = l;
    lumSum += l;
    if (l < 30) darkPixels++;
    if (l > 245) blownPixels++;
  }
  const total = cw * ch;
  const meanLum = lumSum / total;
  if (meanLum < 58 || darkPixels / total > 0.45) reasons.push(`too dark (luma ${Math.round(meanLum)})`);
  if (meanLum > 235 || blownPixels / total > 0.55) reasons.push(`overexposed (luma ${Math.round(meanLum)})`);

  const x0 = Math.floor(cw * 0.15);
  const x1 = Math.ceil(cw * 0.85);
  const y0 = Math.floor(ch * 0.15);
  const y1 = Math.ceil(ch * 0.85);
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = Math.max(1, y0); y < Math.min(ch - 1, y1); y++) {
    for (let x = Math.max(1, x0); x < Math.min(cw - 1, x1); x++) {
      const idx = y * cw + x;
      const lap =
        4 * gray[idx] -
        gray[idx - 1] -
        gray[idx + 1] -
        gray[idx - cw] -
        gray[idx + cw];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapMean = lapSum / Math.max(1, lapCount);
  const lapVar = lapSqSum / Math.max(1, lapCount) - lapMean * lapMean;
  if (lapVar < 22) reasons.push(`blurry (lapVar ${Math.round(lapVar)})`);

  return { passed: reasons.length === 0, reasons };
}

async function main() {
  loadEnvFile(".env.local");
  loadEnvFile(".env");

  const args = process.argv.slice(2);
  const photoFlagIdx = args.indexOf("--photo");
  const photoRelPath =
    photoFlagIdx !== -1 && args[photoFlagIdx + 1]
      ? args[photoFlagIdx + 1]
      : "public/samples/studio-model-good.jpg";

  const photoAbsPath = path.resolve(process.cwd(), photoRelPath);
  if (!fs.existsSync(photoAbsPath)) {
    throw new Error(`Model photo not found at ${photoAbsPath}`);
  }

  const providerMode = getProviderMode();
  const sourceMode = providerMode === "live" ? "live_clothsy" : "mock_preview";

  const proofDir = path.join(process.cwd(), "public", "proof");
  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(proofDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  // Audit the 2 intentionally bad sample photos with the Gatekeeper
  const badSamplePaths = [
    path.join(process.cwd(), "public", "samples", "bad-dark-blurry.jpg"),
    path.join(process.cwd(), "public", "samples", "bad-cropped-tiny.jpg"),
  ].filter((p) => fs.existsSync(p));

  let badPhotosBlockedByGatekeeper = 0;
  for (const badPath of badSamplePaths) {
    const check = await evaluateGatekeeperServerSide(badPath);
    if (!check.passed) {
      badPhotosBlockedByGatekeeper += 1;
      console.log(
        `[Gatekeeper] Blocked ${path.basename(badPath)}: ${check.reasons.join(", ")}`
      );
    }
  }

  const rawPhotoBuffer = fs.readFileSync(photoAbsPath);
  const modelPublicPath = "/" + path.relative(path.join(process.cwd(), "public"), photoAbsPath).replace(/\\/g, "/");

  console.log(`\nRunning First Take A/B Benchmark (${sourceMode})`);
  console.log(`Model photo: ${photoRelPath} (${Math.round(rawPhotoBuffer.length / 1024)}KB)`);
  console.log(`Garments: ${GARMENTS.length} (12+ try-on runs)\n`);

  const entries: ProofGarmentEntry[] = [];

  // In mock_preview mode only, simulate 2 realistic first-attempt failures
  // (terracotta desaturation/drop & dress full-length drop) so the Proof Page
  // exercises the real verifier failure detection and 1x retry recovery end-to-end.
  // In live_clothsy mode this is ALWAYS false — 100% real Clothsy behavior.
  const mockSimulatedFailureIds = new Set([
    "rose-gingham-shirt",
    "terracotta-silk-dress",
  ]);

  for (const garment of GARMENTS) {
    const garmentBuffer = loadGarmentBuffer(garment);
    const shouldSimulateFailure =
      providerMode === "mock" && mockSimulatedFailureIds.has(garment.id);

    const baseOutFile = `${garment.id}-baseline.jpg`;
    const ftOutFile = `${garment.id}-first-take.jpg`;
    const baseOutPath = path.join(proofDir, baseOutFile);
    const ftOutPath = path.join(proofDir, ftOutFile);

    // Optional resume support so we never re-spend credits on garments already completed in this run
    const resumeMode = args.includes("--resume");
    const hasExistingOutputs =
      resumeMode && fs.existsSync(baseOutPath) && fs.existsSync(ftOutPath);

    // --- 1. RAW BASELINE (no prep, no title hint, no retry) ---
    let baseStatus: "pass" | "fail" = "fail";
    let baseTotalMs = 0;
    let baseVerify = {
      passed: false,
      score: 0,
      colorMatchScore: 0,
      torsoChangeScore: 0,
      facePreservationScore: 0,
      elapsedMs: 0,
      failureReasons: [] as string[],
    };
    let baseErrorNote: string | undefined;

    if (hasExistingOutputs) {
      const existingBaseBuf = fs.readFileSync(baseOutPath);
      baseVerify = await verifyTryOnResult({
        inputBuffer: rawPhotoBuffer,
        outputBuffer: existingBaseBuf,
        garment,
      });
      baseStatus = baseVerify.passed ? "pass" : "fail";
    } else {
      const baseStart = performance.now();
      try {
        const baseCall = await callClothsyTryOn({
          personBuffer: rawPhotoBuffer,
          garment,
          garmentBuffer,
          attemptNumber: 1,
          sendTitle: false,
          simulateFirstAttemptFailure: shouldSimulateFailure,
        });
        baseVerify = await verifyTryOnResult({
          inputBuffer: rawPhotoBuffer,
          outputBuffer: baseCall.outputBuffer,
          garment,
        });
        baseTotalMs = Math.round(performance.now() - baseStart);
        fs.writeFileSync(baseOutPath, baseCall.outputBuffer);
        baseStatus = baseVerify.passed ? "pass" : "fail";
      } catch (err) {
        baseTotalMs = Math.round(performance.now() - baseStart);
        baseErrorNote = err instanceof Error ? err.message : String(err);
        // Save input photo as fallback visual so card never has a broken image
        fs.writeFileSync(baseOutPath, rawPhotoBuffer);
        baseStatus = "fail";
      }
    }

    // --- 2. FIRST TAKE (prep + title hint + verify + 1x retry if needed) ---
    const prep1 = await prepPersonImage(rawPhotoBuffer, "standard_prep");
    let prepMs = prep1.elapsedMs;
    let ftStatus: "pass" | "fail" = "fail";
    let ftTotalMs = 0;
    let finalVerify = {
      passed: false,
      score: 0,
      colorMatchScore: 0,
      torsoChangeScore: 0,
      facePreservationScore: 0,
      elapsedMs: 0,
      failureReasons: [] as string[],
    };
    let retried = false;
    let recoveredOnRetry = false;
    let ftErrorNote: string | undefined;

    if (hasExistingOutputs) {
      const existingFtBuf = fs.readFileSync(ftOutPath);
      finalVerify = await verifyTryOnResult({
        inputBuffer: prep1.buffer,
        outputBuffer: existingFtBuf,
        garment,
      });
      ftStatus = finalVerify.passed ? "pass" : "fail";
    } else {
      const ftStart = performance.now();
      let finalBuffer: Buffer = prep1.buffer;
      let attempt1FailedHard = false;

      try {
        const ftCall1 = await callClothsyTryOn({
          personBuffer: prep1.buffer,
          garment,
          garmentBuffer,
          attemptNumber: 1,
          sendTitle: true,
          simulateFirstAttemptFailure: shouldSimulateFailure,
        });
        const ftVerify1 = await verifyTryOnResult({
          inputBuffer: prep1.buffer,
          outputBuffer: ftCall1.outputBuffer,
          garment,
        });
        finalBuffer = ftCall1.outputBuffer;
        finalVerify = ftVerify1;
      } catch (err) {
        attempt1FailedHard = true;
        ftErrorNote = err instanceof Error ? err.message : String(err);
      }

      if (attempt1FailedHard || !finalVerify.passed) {
        retried = true;
        try {
          const prep2 = await prepPersonImage(rawPhotoBuffer, "tighter_torso_crop");
          prepMs += prep2.elapsedMs;
          const ftCall2 = await callClothsyTryOn({
            personBuffer: prep2.buffer,
            garment,
            garmentBuffer,
            attemptNumber: 2,
            sendTitle: true,
            simulateFirstAttemptFailure: false,
          });
          const ftVerify2 = await verifyTryOnResult({
            inputBuffer: prep2.buffer,
            outputBuffer: ftCall2.outputBuffer,
            garment,
          });
          if (attempt1FailedHard || ftVerify2.passed || ftVerify2.score > finalVerify.score) {
            finalBuffer = ftCall2.outputBuffer;
            finalVerify = ftVerify2;
            ftErrorNote = undefined;
          }
          recoveredOnRetry = ftVerify2.passed;
        } catch (err) {
          const retryMsg = err instanceof Error ? err.message : String(err);
          ftErrorNote = ftErrorNote ? `${ftErrorNote} | Retry failed: ${retryMsg}` : retryMsg;
        }
      }

      ftTotalMs = Math.round(performance.now() - ftStart);
      fs.writeFileSync(ftOutPath, finalBuffer);
      ftStatus = !ftErrorNote && finalVerify.passed ? "pass" : "fail";
    }

    let verdict: string;
    let fixKeptOrCut: string;

    if (baseStatus === "fail" && ftStatus === "pass" && recoveredOnRetry) {
      verdict =
        "Baseline returned an unapplied/washed-out try-on; First Take caught it and recovered in 1 retry.";
      fixKeptOrCut = "Kept: Deterministic verifier + tighter 3:4 retry";
    } else if (baseStatus === "fail" && ftStatus === "pass") {
      verdict =
        "Standard 3:4 prep fixed framing/exposure so Clothsy succeeded on Attempt #1.";
      fixKeptOrCut = "Kept: 3:4 portrait prep & normalization";
    } else if (baseStatus === "pass" && ftStatus === "pass") {
      verdict = `Both passed; First Take verified accuracy (${finalVerify.score}/100) with a clean ${Math.round(prep1.bytes / 1024)}KB upload.`;
      fixKeptOrCut = "Kept: Fast JPEG prep + <50ms output check";
    } else if (ftStatus === "fail") {
      verdict =
        "Both failed verification — logged honestly as an unresolved failure for audit.";
      fixKeptOrCut = "Audit flag: Investigate garment framing or cut ineffective retry";
    } else {
      verdict = "Comparable result between baseline and First Take.";
      fixKeptOrCut = "Monitored on live Clothsy run";
    }

    entries.push({
      garmentId: garment.id,
      garmentName: garment.name,
      category: garment.category,
      garmentImage: garment.imagePath,
      modelImage: modelPublicPath,
      baseline: {
        status: baseStatus,
        totalMs: baseTotalMs,
        uploadKb: Math.max(1, Math.round(rawPhotoBuffer.length / 1024)),
        outputImage: `/proof/${baseOutFile}`,
        colorMatchScore: baseVerify.colorMatchScore,
        torsoChangeScore: baseVerify.torsoChangeScore,
        facePreservationScore: baseVerify.facePreservationScore,
        failureNote:
          baseErrorNote ||
          (baseVerify.failureReasons.length > 0
            ? baseVerify.failureReasons.join("; ")
            : undefined),
      },
      firstTake: {
        status: ftStatus,
        totalMs: ftTotalMs,
        prepMs,
        uploadKb: Math.max(1, Math.round(prep1.bytes / 1024)),
        retried,
        recoveredOnRetry,
        outputImage: `/proof/${ftOutFile}`,
        colorMatchScore: finalVerify.colorMatchScore,
        torsoChangeScore: finalVerify.torsoChangeScore,
        facePreservationScore: finalVerify.facePreservationScore,
        failureNote:
          ftErrorNote ||
          (finalVerify.failureReasons.length > 0
            ? finalVerify.failureReasons.join("; ")
            : undefined),
      },
      verdict,
      fixKeptOrCut,
    });

    console.log(
      `  ${garment.id.padEnd(24)} | Base: ${baseStatus.toUpperCase()} (${baseVerify.score}/100, ${baseTotalMs}ms) | First Take: ${ftStatus.toUpperCase()} (${finalVerify.score}/100, ${ftTotalMs}ms${retried ? ", RETRIED" : ""})`
    );
  }

  const dataset: ProofDataset = {
    generatedAt: new Date().toISOString(),
    sourceMode,
    notes:
      sourceMode === "live_clothsy"
        ? "Audited live run against the Clothsy AI Try-On API across all 6 rights-cleared garments (raw baseline vs. First Take)."
        : "Mock preview run generated with CLOTHSY_MODE=mock (0 live credits spent). Two realistic first-attempt failures were injected to verify failure detection and single-retry recovery. Run `CLOTHSY_MODE=live npm run benchmark` once your Clothsy API key arrives to replace with live audited timings.",
    badPhotosBlockedByGatekeeper,
    creditsSavedByGatekeeper: badPhotosBlockedByGatekeeper * GARMENTS.length,
    entries,
  };

  const outJsonPath = path.join(dataDir, "proof-results.json");
  fs.writeFileSync(outJsonPath, JSON.stringify(dataset, null, 2));
  console.log(`\nWrote audited benchmark dataset to ${outJsonPath}`);
}

main().catch((err) => {
  console.error("Benchmark failed:", err);
  process.exit(1);
});
