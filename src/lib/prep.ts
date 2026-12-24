import sharp from "sharp";

export type PrepAdjustment =
  | "standard_prep"
  | "seated_framing"
  | "tighter_torso_crop";

export interface PrepResult {
  buffer: Buffer;
  elapsedMs: number;
  width: number;
  height: number;
  bytes: number;
}

const TARGET_WIDTH = 768;
const TARGET_HEIGHT = 1024;

/**
 * Server-side image prep using sharp.
 * - standard_prep: fixes EXIF rotation, crops to a head-safe 3:4 portrait (768x1024),
 *   gently lifts dim exposure, and compresses to fast mozjpeg (~60-110KB).
 * - tighter_torso_crop: used only on Attempt #2 retry when Attempt #1 fails verification.
 *   Trims excess outer margin (~12%), focuses framing on head+torso, and normalizes contrast.
 */
export async function prepPersonImage(
  rawBuffer: Buffer,
  adjustment: PrepAdjustment = "standard_prep"
): Promise<PrepResult> {
  const start = performance.now();

  // Resolve EXIF orientation first so dimensions and crops are always upright.
  const oriented = await sharp(rawBuffer).rotate().toBuffer({
    resolveWithObject: true,
  });
  const srcW = oriented.info.width;
  const srcH = oriented.info.height;

  // Inspect mean brightness to decide whether a gentle exposure lift is needed.
  const stats = await sharp(oriented.data).stats();
  const meanLum =
    0.299 * (stats.channels[0]?.mean ?? 128) +
    0.587 * (stats.channels[1]?.mean ?? 128) +
    0.114 * (stats.channels[2]?.mean ?? 128);

  let pipeline = sharp(oriented.data);

  if (adjustment === "tighter_torso_crop" && srcW >= 200 && srcH >= 200) {
    const cropLeft = Math.round(srcW * 0.06);
    const cropTop = Math.round(srcH * 0.03);
    const cropWidth = Math.max(100, srcW - cropLeft * 2);
    const cropHeight = Math.max(100, Math.round(srcH * 0.88));

    pipeline = pipeline
      .extract({
        left: cropLeft,
        top: cropTop,
        width: Math.min(cropWidth, srcW - cropLeft),
        height: Math.min(cropHeight, srcH - cropTop),
      })
      .resize(TARGET_WIDTH, TARGET_HEIGHT, {
        fit: "cover",
        position: "north",
      })
      .normalise({ lower: 2, upper: 98 });
  } else if (adjustment === "seated_framing") {
    const aspect = srcW / Math.max(1, srcH);
    if (aspect > 1.05) {
      // Wide/landscape wheelchair portrait: preserve armrests & seated width inside 3:4 frame
      pipeline = pipeline.resize(TARGET_WIDTH, TARGET_HEIGHT, {
        fit: "contain",
        background: { r: 245, g: 242, b: 237, alpha: 1 },
      });
    } else {
      pipeline = pipeline.resize(TARGET_WIDTH, TARGET_HEIGHT, {
        fit: "cover",
        position: "north",
      });
    }

    if (meanLum < 95) {
      pipeline = pipeline.modulate({ brightness: 1.09 });
    }
  } else {
    pipeline = pipeline.resize(TARGET_WIDTH, TARGET_HEIGHT, {
      fit: "cover",
      position: "north",
    });

    if (meanLum < 95) {
      pipeline = pipeline.modulate({ brightness: 1.09 });
    }
  }

  const out = await pipeline
    .jpeg({
      quality: adjustment === "tighter_torso_crop" ? 88 : 86,
      mozjpeg: true,
    })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: out.data,
    elapsedMs: Math.max(1, Math.round(performance.now() - start)),
    width: out.info.width,
    height: out.info.height,
    bytes: out.data.length,
  };
}
