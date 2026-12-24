import { NextRequest, NextResponse } from "next/server";
import {
  callClothsyTryOn,
  computeTryOnCacheKey,
  getCachedTryOn,
  getLiveCreditCap,
  getLiveCreditsUsed,
  getProviderMode,
  loadGarmentBuffer,
  setCachedTryOn,
} from "@/lib/clothsy";
import { getGarmentById } from "@/lib/garments";
import { prepPersonImage } from "@/lib/prep";
import { verifyTryOnResult } from "@/lib/verify";
import { AttemptRecord, PipelineMode, TryOnResponse } from "@/lib/types";

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB

// Cache full response metadata alongside the image so repeat taps return instant verified telemetry
const fullResponseCache = new Map<string, TryOnResponse>();

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    {
      ok: false,
      error: message,
    },
    { status }
  );
}

export async function POST(req: NextRequest) {
  const requestStart = performance.now();

  try {
    const form = await req.formData();

    // 1. Enforce explicit consent & 18+ confirmation
    const consent = form.get("consent");
    if (consent !== "true") {
      return errorResponse(
        "Explicit consent and 18+ confirmation are required before running a try-on.",
        400
      );
    }

    // 2. Validate garment selection
    const garmentId = String(form.get("garmentId") || "").trim();
    const garment = getGarmentById(garmentId);
    if (!garment) {
      return errorResponse(`Unknown garmentId: "${garmentId}"`, 400);
    }

    // 3. Validate person photo upload
    const personFile = form.get("personImage");
    if (!(personFile instanceof Blob)) {
      return errorResponse("Missing personImage upload.", 400);
    }
    if (personFile.size === 0) {
      return errorResponse("Uploaded personImage is empty.", 400);
    }
    if (personFile.size > MAX_UPLOAD_BYTES) {
      return errorResponse(
        "Uploaded image exceeds the 12MB limit. Please choose a smaller photo.",
        400
      );
    }

    const modeRaw = String(form.get("mode") || "first_take");
    const mode: PipelineMode =
      modeRaw === "baseline" ? "baseline" : "first_take";

    const providerMode = getProviderMode();
    // Only honor simulateFailureOnce in mock mode so live mode is never sabotaged
    const simulateFailureOnce =
      providerMode === "mock" && form.get("simulateFailureOnce") === "true";

    const rawBuffer = Buffer.from(await personFile.arrayBuffer());
    const inputBytesRaw = rawBuffer.length;
    const cacheKey = computeTryOnCacheKey(rawBuffer, garment.id, mode);

    // 4. Content-hash cache lookup (bypassed when demoing simulated retry)
    if (!simulateFailureOnce) {
      const cachedDataUrl = getCachedTryOn(cacheKey);
      const cachedFull = fullResponseCache.get(cacheKey);
      if (cachedDataUrl && cachedFull) {
        return NextResponse.json({
          ...cachedFull,
          cached: true,
          totalMs: 0,
          creditsUsedThisRequest: 0,
          liveCreditsUsedTotal: getLiveCreditsUsed(),
          liveCreditsCap: getLiveCreditCap(),
        } satisfies TryOnResponse);
      }
    }

    const garmentBuffer = loadGarmentBuffer(garment);
    const attempts: AttemptRecord[] = [];
    let creditsUsedThisRequest = 0;
    let prepMs = 0;
    let inputBytesPrepped = inputBytesRaw;

    if (mode === "baseline") {
      // Raw Baseline: send unprepped photo directly, no title hint, no retry
      const call1 = await callClothsyTryOn({
        personBuffer: rawBuffer,
        garment,
        garmentBuffer,
        attemptNumber: 1,
        sendTitle: false,
        simulateFirstAttemptFailure: simulateFailureOnce,
      });
      creditsUsedThisRequest += call1.creditSpent;

      const verify1 = await verifyTryOnResult({
        inputBuffer: rawBuffer,
        outputBuffer: call1.outputBuffer,
        garment,
      });

      const dataUrl1 = `data:image/jpeg;base64,${call1.outputBuffer.toString("base64")}`;
      const attempt1: AttemptRecord = {
        attemptNumber: 1,
        adjustment: "raw_baseline",
        clothsyMs: call1.elapsedMs,
        verifyMs: verify1.elapsedMs,
        verification: verify1,
        outputImageDataUrl: dataUrl1,
      };
      attempts.push(attempt1);

      const responsePayload: TryOnResponse = {
        ok: true,
        mode,
        providerMode: call1.providerMode,
        garmentId: garment.id,
        cached: false,
        inputBytesRaw,
        inputBytesPrepped: inputBytesRaw,
        prepMs: 0,
        totalMs: Math.round(performance.now() - requestStart),
        retried: false,
        recoveredOnRetry: false,
        finalAttempt: attempt1,
        attempts,
        resultImageDataUrl: dataUrl1,
        creditsUsedThisRequest,
        liveCreditsUsedTotal: getLiveCreditsUsed(),
        liveCreditsCap: getLiveCreditCap(),
      };

      if (!simulateFailureOnce) {
        setCachedTryOn(cacheKey, dataUrl1);
        fullResponseCache.set(cacheKey, responsePayload);
      }

      return NextResponse.json(responsePayload);
    }

    // --- SEATED FIRST-TAKE MODE: Seated Framing Prep -> Attempt 1 -> Deterministic Verify -> Optional 1x Retry ---
    const prep1 = await prepPersonImage(rawBuffer, "seated_framing");
    prepMs += prep1.elapsedMs;
    inputBytesPrepped = prep1.bytes;

    const call1 = await callClothsyTryOn({
      personBuffer: prep1.buffer,
      garment,
      garmentBuffer,
      attemptNumber: 1,
      simulateFirstAttemptFailure: simulateFailureOnce,
    });
    creditsUsedThisRequest += call1.creditSpent;

    const verify1 = await verifyTryOnResult({
      inputBuffer: prep1.buffer,
      outputBuffer: call1.outputBuffer,
      garment,
    });

    const dataUrl1 = `data:image/jpeg;base64,${call1.outputBuffer.toString("base64")}`;
    const attempt1: AttemptRecord = {
      attemptNumber: 1,
      adjustment: "seated_framing",
      clothsyMs: call1.elapsedMs,
      verifyMs: verify1.elapsedMs,
      verification: verify1,
      outputImageDataUrl: dataUrl1,
    };
    attempts.push(attempt1);

    let finalAttempt = attempt1;
    let retried = false;
    let recoveredOnRetry = false;

    if (!verify1.passed) {
      retried = true;
      const prep2 = await prepPersonImage(rawBuffer, "tighter_torso_crop");
      prepMs += prep2.elapsedMs;

      const call2 = await callClothsyTryOn({
        personBuffer: prep2.buffer,
        garment,
        garmentBuffer,
        attemptNumber: 2,
        simulateFirstAttemptFailure: false,
      });
      creditsUsedThisRequest += call2.creditSpent;

      const verify2 = await verifyTryOnResult({
        inputBuffer: prep2.buffer,
        outputBuffer: call2.outputBuffer,
        garment,
      });

      const dataUrl2 = `data:image/jpeg;base64,${call2.outputBuffer.toString("base64")}`;
      const attempt2: AttemptRecord = {
        attemptNumber: 2,
        adjustment: "tighter_torso_crop",
        clothsyMs: call2.elapsedMs,
        verifyMs: verify2.elapsedMs,
        verification: verify2,
        outputImageDataUrl: dataUrl2,
      };
      attempts.push(attempt2);

      // Keep the higher-scoring attempt (preferring a passing retry)
      if (
        verify2.passed ||
        verify2.score > verify1.score
      ) {
        finalAttempt = attempt2;
      }
      recoveredOnRetry = verify2.passed;
    }

    const responsePayload: TryOnResponse = {
      ok: true,
      mode,
      providerMode: call1.providerMode,
      garmentId: garment.id,
      cached: false,
      inputBytesRaw,
      inputBytesPrepped,
      prepMs,
      totalMs: Math.round(performance.now() - requestStart),
      retried,
      recoveredOnRetry,
      finalAttempt,
      attempts,
      resultImageDataUrl: finalAttempt.outputImageDataUrl || dataUrl1,
      creditsUsedThisRequest,
      liveCreditsUsedTotal: getLiveCreditsUsed(),
      liveCreditsCap: getLiveCreditCap(),
    };

    if (!simulateFailureOnce) {
      setCachedTryOn(cacheKey, responsePayload.resultImageDataUrl);
      fullResponseCache.set(cacheKey, responsePayload);
    }

    return NextResponse.json(responsePayload);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error during try-on.";
    return errorResponse(message, 500);
  }
}
