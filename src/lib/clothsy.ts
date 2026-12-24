import crypto from "crypto";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { Garment } from "./types";

export interface ClothsyCallParams {
  personBuffer: Buffer;
  garment: Garment;
  garmentBuffer: Buffer;
  attemptNumber: 1 | 2;
  /** Whether to send the documented Clothsy `title` hint (true for First Take, false for raw baseline) */
  sendTitle?: boolean;
  /** Used in mock mode to exercise the real verifier + single-retry path */
  simulateFirstAttemptFailure?: boolean;
}

export interface ClothsyCallResult {
  outputBuffer: Buffer;
  elapsedMs: number;
  providerMode: "mock" | "live";
  creditSpent: number;
  tryOnId?: string;
}

// Server-side in-memory cache + credit tracker (persists across requests in a server instance)
const responseCache = new Map<string, { dataUrl: string; storedAt: number }>();
// Cache uploaded Clothsy image IDs by SHA-256 (valid 24h on Clothsy, 0 credits)
const uploadedImageCache = new Map<string, { id: string; expiresAtMs: number }>();
let liveCreditsUsed = 0;

export function getProviderMode(): "mock" | "live" {
  const mode = process.env.CLOTHSY_MODE?.toLowerCase();
  if (mode === "live" && process.env.CLOTHSY_API_KEY) {
    return "live";
  }
  return "mock";
}

export function getLiveCreditCap(): number {
  const parsed = Number(process.env.MAX_LIVE_TRYONS || "85");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 85;
}

export function getLiveCreditsUsed(): number {
  return liveCreditsUsed;
}

export function getCacheStats() {
  return {
    entries: responseCache.size,
    liveCreditsUsed,
    liveCreditsCap: getLiveCreditCap(),
    providerMode: getProviderMode(),
  };
}

export function computeTryOnCacheKey(
  personBuffer: Buffer,
  garmentId: string,
  mode: string
): string {
  return crypto
    .createHash("sha256")
    .update(personBuffer)
    .update("|")
    .update(garmentId)
    .update("|")
    .update(mode)
    .digest("hex");
}

export function getCachedTryOn(key: string): string | undefined {
  return responseCache.get(key)?.dataUrl;
}

export function setCachedTryOn(key: string, dataUrl: string): void {
  // Simple bounded LRU-ish cap at 120 entries
  if (responseCache.size >= 120) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(key, { dataUrl, storedAt: Date.now() });
}

/**
 * Loads a garment image from /public/garments/ into a Buffer.
 */
export function loadGarmentBuffer(garment: Garment): Buffer {
  const relPath = garment.imagePath.replace(/^\/+/, "");
  const fullPath = path.join(process.cwd(), "public", relPath);
  return fs.readFileSync(fullPath);
}

async function uploadImageToClothsy(
  buffer: Buffer,
  contentType: "image/jpeg" | "image/png",
  filename: string,
  apiKey: string,
  baseUrl: string
): Promise<string> {
  const hash = crypto.createHash("sha256").update(buffer).digest("hex");
  const cached = uploadedImageCache.get(hash);
  if (cached && Date.now() < cached.expiresAtMs - 60_000) {
    return cached.id;
  }

  // Clothsy /images accepts JPEG or PNG up to 4 MB
  let uploadBuf = buffer;
  let uploadMime = contentType;
  let uploadName = filename;
  if (uploadBuf.length > 3.8 * 1024 * 1024) {
    uploadBuf = await sharp(uploadBuf)
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer();
    uploadMime = "image/jpeg";
    uploadName = filename.replace(/\.[^.]+$/, ".jpg");
  }

  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(uploadBuf)], { type: uploadMime }),
    uploadName
  );

  const res = await fetch(`${baseUrl}/images`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Clothsy image upload failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await res.json()) as { id: string; expiresAt?: string };
  if (!data.id) {
    throw new Error("Clothsy image upload returned no id");
  }

  const expiresAtMs = data.expiresAt
    ? Date.parse(data.expiresAt)
    : Date.now() + 23 * 60 * 60 * 1000;
  uploadedImageCache.set(hash, { id: data.id, expiresAtMs });
  return data.id;
}

interface ClothsyTryOnPayload {
  id: string;
  status: "pending" | "success" | "failed";
  resultUrl?: string | null;
  message?: string;
}

/**
 * Calls Clothsy AI Try-On API (live) or realistic deterministic mock compositor (mock).
 */
export async function callClothsyTryOn(
  params: ClothsyCallParams
): Promise<ClothsyCallResult> {
  const mode = getProviderMode();
  const start = performance.now();

  if (mode === "live") {
    const cap = getLiveCreditCap();
    if (liveCreditsUsed >= cap) {
      throw new Error(
        `Live Clothsy credit safety cap reached (${liveCreditsUsed}/${cap}). Increase MAX_LIVE_TRYONS or switch to mock mode.`
      );
    }

    const apiKey = process.env.CLOTHSY_API_KEY!;
    const baseUrl = (
      process.env.CLOTHSY_API_BASE_URL ||
      "https://api.clothsyai.fabricvton.com/api/v1"
    ).replace(/\/+$/, "");

    // Detect whether personBuffer is PNG or JPEG so Clothsy never rejects the MIME type
    const isPersonPng =
      params.personBuffer.length >= 4 &&
      params.personBuffer[0] === 0x89 &&
      params.personBuffer[1] === 0x50;
    const isGarmentPng =
      params.garmentBuffer.length >= 4 &&
      params.garmentBuffer[0] === 0x89 &&
      params.garmentBuffer[1] === 0x50;

    // 1. Upload both images in parallel (0 credits, cached for 24h by SHA-256)
    const [personImageId, garmentImageId] = await Promise.all([
      uploadImageToClothsy(
        params.personBuffer,
        isPersonPng ? "image/png" : "image/jpeg",
        isPersonPng ? "person.png" : "person.jpg",
        apiKey,
        baseUrl
      ),
      uploadImageToClothsy(
        params.garmentBuffer,
        isGarmentPng ? "image/png" : "image/jpeg",
        `${params.garment.id}.${isGarmentPng ? "png" : "jpg"}`,
        apiKey,
        baseUrl
      ),
    ]);

    // 2. Call POST /tryons/sync (holds up to ~45s; falls back to polling if still pending)
    const idempotencyKey = crypto.randomUUID();
    const requestBody: Record<string, unknown> = {
      personImageId,
      garmentImageId,
      consent: true,
    };
    if (params.sendTitle !== false) {
      requestBody.title = params.garment.name.slice(0, 120);
    }

    const syncRes = await fetch(`${baseUrl}/tryons/sync`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Idempotency-Key": idempotencyKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(75_000),
    });

    if (!syncRes.ok) {
      const errText = await syncRes.text().catch(() => "");
      throw new Error(
        `Clothsy try-on error (${syncRes.status}): ${errText.slice(0, 280)}`
      );
    }

    let payload = (await syncRes.json()) as ClothsyTryOnPayload;

    // 3. If still pending (202), poll GET /tryons/{id} every 2.5s up to 90s
    const pollDeadline = Date.now() + 90_000;
    while (payload.status === "pending" && Date.now() < pollDeadline) {
      await new Promise((r) => setTimeout(r, 2500));
      const pollRes = await fetch(`${baseUrl}/tryons/${payload.id}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(20_000),
      });
      if (!pollRes.ok) {
        const errText = await pollRes.text().catch(() => "");
        throw new Error(
          `Clothsy poll error (${pollRes.status}): ${errText.slice(0, 240)}`
        );
      }
      payload = (await pollRes.json()) as ClothsyTryOnPayload;
    }

    if (payload.status === "failed") {
      throw new Error(
        `Clothsy try-on failed (credit refunded): ${payload.message || "Unknown failure"}`
      );
    }

    if (payload.status !== "success" || !payload.resultUrl) {
      throw new Error(
        `Clothsy try-on timed out or returned no resultUrl (status=${payload.status})`
      );
    }

    liveCreditsUsed += 1;

    // 4. Download the finished try-on image from resultUrl
    const imgRes = await fetch(payload.resultUrl, {
      signal: AbortSignal.timeout(30_000),
    });
    if (!imgRes.ok) {
      throw new Error(
        `Failed to download Clothsy resultUrl (${imgRes.status})`
      );
    }
    const outputBuffer = Buffer.from(await imgRes.arrayBuffer());

    return {
      outputBuffer,
      elapsedMs: Math.round(performance.now() - start),
      providerMode: "live",
      creditSpent: 1,
      tryOnId: payload.id,
    };
  }

  // --- MOCK MODE (0 credits spent) ---
  // Simulate realistic fast API latency (~420–680ms)
  const simulatedDelay = params.attemptNumber === 1 ? 480 : 410;
  await new Promise((r) => setTimeout(r, simulatedDelay));

  const personMeta = await sharp(params.personBuffer).metadata();
  const width = personMeta.width || 768;
  const height = personMeta.height || 1024;

  // If simulating a first-attempt failure (for testing/demoing verifier + retry),
  // return the person photo with only a faint washed-out wrong tint so verify.ts catches it.
  if (params.simulateFirstAttemptFailure && params.attemptNumber === 1) {
    const washedOut = await sharp(params.personBuffer)
      .modulate({ brightness: 1.04, saturation: 0.92 })
      .jpeg({ quality: 88 })
      .toBuffer();

    return {
      outputBuffer: washedOut,
      elapsedMs: Math.round(performance.now() - start),
      providerMode: "mock",
      creditSpent: 0,
    };
  }

  // Composite the garment cleanly onto the torso region of the person image
  const isDress = params.garment.category === "dress";
  const overlayW = Math.round(width * 0.56);
  const overlayH = Math.round(height * (isDress ? 0.56 : 0.42));
  const overlayLeft = Math.round((width - overlayW) / 2);
  const overlayTop = Math.round(height * 0.30);

  const resizedGarment = await sharp(params.garmentBuffer)
    .resize(overlayW, overlayH, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const composited = await sharp(params.personBuffer)
    .composite([
      {
        input: resizedGarment,
        left: overlayLeft,
        top: overlayTop,
        blend: "over",
      },
    ])
    .jpeg({ quality: 90 })
    .toBuffer();

  return {
    outputBuffer: composited,
    elapsedMs: Math.round(performance.now() - start),
    providerMode: "mock",
    creditSpent: 0,
  };
}
