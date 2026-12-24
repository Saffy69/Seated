import { GateCheckItem, GatekeeperResult } from "./types";

/**
 * Instant, zero-credit client-side photo gatekeeper.
 * Runs in <150ms on HTML5 Canvas to catch photos that will produce poor VTON outputs
 * BEFORE calling Clothsy AI.
 */
export async function analyzePhotoClientSide(
  fileOrBlob: Blob,
  fileName = "upload.jpg"
): Promise<GatekeeperResult> {
  const start = performance.now();
  const fileSizeKb = Math.max(1, Math.round(fileOrBlob.size / 1024));

  const objectUrl = URL.createObjectURL(fileOrBlob);
  try {
    const img = await loadImage(objectUrl);
    const width = img.naturalWidth;
    const height = img.naturalHeight;
    const aspect = width / Math.max(1, height);

    const checks: GateCheckItem[] = [];

    // 1. Resolution check
    if (width < 400 || height < 520) {
      checks.push({
        id: "resolution",
        label: "Resolution",
        status: "fail",
        valueLabel: `${width}×${height}px`,
        message: "Photo is too small for accurate fabric drape.",
        fixHint: "Use a full-resolution portrait photo (at least 600×800px).",
      });
    } else if (width < 600 || height < 800) {
      checks.push({
        id: "resolution",
        label: "Resolution",
        status: "warn",
        valueLabel: `${width}×${height}px`,
        message: "Usable, though higher resolution improves garment texture.",
      });
    } else {
      checks.push({
        id: "resolution",
        label: "Resolution",
        status: "pass",
        valueLabel: `${width}×${height}px`,
        message: "Sharp enough for full garment detail.",
      });
    }

    // 2. Aspect ratio check (portrait preferred for upper-body / dress try-on)
    if (aspect > 0.98 || aspect < 0.42) {
      checks.push({
        id: "aspect",
        label: "Portrait Framing",
        status: "fail",
        valueLabel: `${aspect.toFixed(2)} ratio`,
        message:
          aspect > 0.98
            ? "Square or landscape framing cuts off torso/length context."
            : "Image is too narrow/panoramic for a clean body crop.",
        fixHint: "Take a vertical (3:4) waist-up or full-body photo.",
      });
    } else {
      checks.push({
        id: "aspect",
        label: "Portrait Framing",
        status: "pass",
        valueLabel: `${aspect.toFixed(2)} ratio`,
        message: "Vertical framing fits standard try-on proportions.",
      });
    }

    // Downsample to 256px max side for fast, deterministic pixel analysis
    const scale = Math.min(1, 256 / Math.max(width, height));
    const cw = Math.max(32, Math.round(width * scale));
    const ch = Math.max(32, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable");
    }
    ctx.drawImage(img, 0, 0, cw, ch);
    const { data } = ctx.getImageData(0, 0, cw, ch);

    // Build grayscale array & lighting stats
    const gray = new Float32Array(cw * ch);
    let lumSum = 0;
    let darkPixels = 0;
    let blownPixels = 0;
    for (let i = 0; i < cw * ch; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      gray[i] = l;
      lumSum += l;
      if (l < 30) darkPixels++;
      if (l > 245) blownPixels++;
    }
    const totalPixels = cw * ch;
    const meanLum = lumSum / totalPixels;
    const darkRatio = darkPixels / totalPixels;
    const blownRatio = blownPixels / totalPixels;

    // 3. Lighting & exposure check
    if (meanLum < 58 || darkRatio > 0.45) {
      checks.push({
        id: "lighting",
        label: "Lighting",
        status: "fail",
        valueLabel: `Luma ${Math.round(meanLum)}/255`,
        message: "Too dark—garment edges and color will muddy.",
        fixHint: "Face a window or turn on an overhead light before retaking.",
      });
    } else if (meanLum > 235 || blownRatio > 0.55) {
      checks.push({
        id: "lighting",
        label: "Lighting",
        status: "fail",
        valueLabel: `Luma ${Math.round(meanLum)}/255`,
        message: "Overexposed—highlights are blown out.",
        fixHint: "Step out of direct glare or lower camera exposure.",
      });
    } else if (meanLum < 85) {
      checks.push({
        id: "lighting",
        label: "Lighting",
        status: "warn",
        valueLabel: `Luma ${Math.round(meanLum)}/255`,
        message: "Slightly dim—First Take will normalize exposure automatically.",
      });
    } else {
      checks.push({
        id: "lighting",
        label: "Lighting",
        status: "pass",
        valueLabel: `Luma ${Math.round(meanLum)}/255`,
        message: "Even lighting with clear tonal separation.",
      });
    }

    // 4. Sharpness check (Laplacian variance on center 70% region)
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

    if (lapVar < 22) {
      checks.push({
        id: "sharpness",
        label: "Sharpness",
        status: "fail",
        valueLabel: `Score ${Math.round(lapVar)}`,
        message: "Photo looks blurry or out of focus.",
        fixHint: "Hold the camera steady and tap to focus on your torso.",
      });
    } else if (lapVar < 55) {
      checks.push({
        id: "sharpness",
        label: "Sharpness",
        status: "warn",
        valueLabel: `Score ${Math.round(lapVar)}`,
        message: "Slightly soft focus, but still workable.",
      });
    } else {
      checks.push({
        id: "sharpness",
        label: "Sharpness",
        status: "pass",
        valueLabel: `Score ${Math.round(lapVar)}`,
        message: "Crisp edges for clean garment alignment.",
      });
    }

    // 5. Subject & Torso Contrast check (ensures subject is centered and distinct from backdrop)
    const centerLum = regionMeanColor(data, cw, ch, 0.3, 0.7, 0.25, 0.72);
    const edgeLeft = regionMeanColor(data, cw, ch, 0.02, 0.14, 0.2, 0.7);
    const edgeRight = regionMeanColor(data, cw, ch, 0.86, 0.98, 0.2, 0.7);
    const edgeAvg: [number, number, number] = [
      (edgeLeft[0] + edgeRight[0]) / 2,
      (edgeLeft[1] + edgeRight[1]) / 2,
      (edgeLeft[2] + edgeRight[2]) / 2,
    ];
    const subjectSep = Math.hypot(
      centerLum[0] - edgeAvg[0],
      centerLum[1] - edgeAvg[1],
      centerLum[2] - edgeAvg[2]
    );

    if (subjectSep < 14) {
      checks.push({
        id: "framing",
        label: "Subject Separation",
        status: "warn",
        valueLabel: `Δ ${Math.round(subjectSep)}`,
        message: "Low contrast between torso and background.",
        fixHint: "Stand against a plain wall contrasting with your shirt.",
      });
    } else {
      checks.push({
        id: "framing",
        label: "Subject Separation",
        status: "pass",
        valueLabel: `Δ ${Math.round(subjectSep)}`,
        message: "Clear subject centered in the frame.",
      });
    }

    const failed = checks.filter((c) => c.status === "fail");
    const passed = failed.length === 0;
    const elapsedMs = Math.max(1, Math.round(performance.now() - start));

    const summary = passed
      ? `Ready for First Take (${elapsedMs}ms local check · 0 credits spent).`
      : `Blocked before try-on: ${failed.map((f) => f.label).join(" & ")} won't produce a clean result. Fix and re-upload to save credits.`;

    void fileName;
    return {
      passed,
      elapsedMs,
      width,
      height,
      fileSizeKb,
      checks,
      summary,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image file"));
    img.src = src;
  });
}

function regionMeanColor(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x0Frac: number,
  x1Frac: number,
  y0Frac: number,
  y1Frac: number
): [number, number, number] {
  const x0 = Math.floor(w * x0Frac);
  const x1 = Math.ceil(w * x1Frac);
  const y0 = Math.floor(h * y0Frac);
  const y1 = Math.ceil(h * y1Frac);
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * w + x) * 4;
      r += data[idx];
      g += data[idx + 1];
      b += data[idx + 2];
      n++;
    }
  }
  const div = Math.max(1, n);
  return [r / div, g / div, b / div];
}
