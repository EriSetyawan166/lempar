export interface Attempt<T> {
  value: T;
  bytes: number;
  quality: number;
  scale: number;
}

const MIN_QUALITY = 45;
const MAX_QUALITY = 92;
const MIN_SCALE = 0.05;
/** Encoding is slow, and nobody can see the difference that the last 2% would make. */
const CLOSE_ENOUGH = 0.98;

interface Measured {
  quality: number;
  bytes: number;
}

/**
 * File size grows roughly exponentially with quality, so a straight line through the logarithms
 * lands close. Every third try takes the middle instead, in case a picture behaves differently.
 */
function nextQuality(low: Measured, high: Measured, maxBytes: number, tries: number): number {
  const span = high.quality - low.quality;
  const share = Math.log(maxBytes / low.bytes) / Math.log(high.bytes / low.bytes);
  const useMiddle = tries % 3 === 2 || !(share > 0 && share < 1);
  const guess = low.quality + Math.floor(span * (useMiddle ? 0.5 : share));
  return Math.min(high.quality - 1, Math.max(low.quality + 1, guess));
}

/**
 * Finds the best result under a size limit. Quality drops first, down to a floor where images
 * start to look bad. After that the picture gets smaller instead of uglier.
 */
export async function fitToSize<T>(options: {
  maxBytes: number;
  /** False for lossless formats, where only the scale changes the size. */
  hasQuality: boolean;
  /** Where the search starts. Never goes above a quality that the user asked for. */
  maxQuality?: number;
  encode(quality: number, scale: number): Promise<{ value: T; bytes: number }>;
}): Promise<{ attempt: Attempt<T>; fits: boolean }> {
  const { maxBytes, hasQuality, maxQuality = MAX_QUALITY } = options;
  const minQuality = Math.min(MIN_QUALITY, maxQuality);
  const attemptAt = async (quality: number, scale: number): Promise<Attempt<T>> => ({
    ...(await options.encode(quality, scale)),
    quality,
    scale,
  });

  const best = await attemptAt(maxQuality, 1);
  if (best.bytes <= maxBytes) return { attempt: best, fits: true };

  let scale = 1;
  let floor = hasQuality ? await attemptAt(minQuality, 1) : best;
  while (floor.bytes > maxBytes) {
    if (scale <= MIN_SCALE) return { attempt: floor, fits: false };
    // File size follows the pixel count, so the square root gives a close first guess.
    const guess = scale * Math.sqrt(maxBytes / floor.bytes) * 0.97;
    scale = Math.max(MIN_SCALE, Math.min(guess, scale * 0.9));
    floor = await attemptAt(minQuality, scale);
  }
  if (!hasQuality) return { attempt: floor, fits: true };

  let winner = floor;
  let low = { quality: minQuality, bytes: floor.bytes };
  // At a smaller scale the top quality was never tried, so its size is estimated.
  let high = { quality: maxQuality + (scale === 1 ? 0 : 1), bytes: best.bytes * scale ** 2 };
  for (let tries = 0; high.quality - low.quality > 1; tries++) {
    if (winner.bytes >= maxBytes * CLOSE_ENOUGH) break;
    const quality = nextQuality(low, high, maxBytes, tries);
    const attempt = await attemptAt(quality, scale);
    if (attempt.bytes <= maxBytes) {
      winner = attempt;
      low = attempt;
    } else {
      high = attempt;
    }
  }
  return { attempt: winner, fits: true };
}
