export interface Attempt<T> {
  value: T;
  bytes: number;
  quality: number;
  scale: number;
}

const MIN_QUALITY = 45;
const MAX_QUALITY = 92;
const MIN_SCALE = 0.05;

/**
 * Finds the best result under a size limit. Quality drops first, down to a floor where images
 * start to look bad. After that the picture gets smaller instead of uglier.
 */
export async function fitToSize<T>(options: {
  maxBytes: number;
  /** False for lossless formats, where only the scale changes the size. */
  hasQuality: boolean;
  encode(quality: number, scale: number): Promise<{ value: T; bytes: number }>;
}): Promise<{ attempt: Attempt<T>; fits: boolean }> {
  const { maxBytes, hasQuality } = options;
  const attemptAt = async (quality: number, scale: number): Promise<Attempt<T>> => ({
    ...(await options.encode(quality, scale)),
    quality,
    scale,
  });

  const best = await attemptAt(MAX_QUALITY, 1);
  if (best.bytes <= maxBytes) return { attempt: best, fits: true };

  let scale = 1;
  let floor = hasQuality ? await attemptAt(MIN_QUALITY, 1) : best;
  while (floor.bytes > maxBytes) {
    if (scale <= MIN_SCALE) return { attempt: floor, fits: false };
    // File size follows the pixel count, so the square root gives a close first guess.
    const guess = scale * Math.sqrt(maxBytes / floor.bytes) * 0.97;
    scale = Math.max(MIN_SCALE, Math.min(guess, scale * 0.9));
    floor = await attemptAt(MIN_QUALITY, scale);
  }
  if (!hasQuality) return { attempt: floor, fits: true };

  let winner = floor;
  let low = MIN_QUALITY + 1;
  let high = MAX_QUALITY - (scale === 1 ? 1 : 0);
  while (low <= high) {
    const quality = Math.floor((low + high) / 2);
    const attempt = await attemptAt(quality, scale);
    if (attempt.bytes <= maxBytes) {
      winner = attempt;
      low = quality + 1;
    } else {
      high = quality - 1;
    }
  }
  return { attempt: winner, fits: true };
}
