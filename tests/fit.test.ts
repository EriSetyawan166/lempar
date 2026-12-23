import { describe, expect, it, vi } from 'vitest';
import { fitToSize } from '../src/lib/fit';

/** Behaves like a photo encoder: size grows with quality and with the pixel count. */
const photo = (fullSize: number) =>
  vi.fn(async (quality: number, scale: number) => ({
    value: `${quality}@${scale}`,
    bytes: Math.round(fullSize * (quality / 100) ** 2 * scale ** 2),
  }));

describe('fitToSize', () => {
  it('keeps the top quality when it already fits', async () => {
    const encode = photo(1000);
    const { attempt, fits } = await fitToSize({ maxBytes: 5000, hasQuality: true, encode });
    expect(fits).toBe(true);
    expect(attempt).toMatchObject({ quality: 92, scale: 1 });
    expect(encode).toHaveBeenCalledTimes(1);
  });

  it('finds the highest quality that fits without shrinking the picture', async () => {
    const encode = photo(1_000_000);
    const { attempt } = await fitToSize({ maxBytes: 490_000, hasQuality: true, encode });
    expect(attempt.scale).toBe(1);
    expect(attempt.bytes).toBeLessThanOrEqual(490_000);
    expect(attempt.bytes).toBeGreaterThanOrEqual(490_000 * 0.98);
  });

  it('needs only a few tries, because each one is slow', async () => {
    for (let maxBytes = 30_000; maxBytes < 840_000; maxBytes += 10_000) {
      const encode = vi.fn(photo(1_000_000));
      const { attempt, fits } = await fitToSize({ maxBytes, hasQuality: true, encode });
      expect(fits).toBe(true);
      expect(attempt.bytes).toBeLessThanOrEqual(maxBytes);
      expect(encode.mock.calls.length).toBeLessThanOrEqual(6);
    }
  });

  it('shrinks the picture when quality alone is not enough', async () => {
    const { attempt, fits } = await fitToSize({
      maxBytes: 50_000,
      hasQuality: true,
      encode: photo(1_000_000),
    });
    expect(fits).toBe(true);
    expect(attempt.bytes).toBeLessThanOrEqual(50_000);
    expect(attempt.bytes).toBeGreaterThan(40_000);
    expect(attempt.scale).toBeLessThan(1);
    expect(attempt.quality).toBeGreaterThanOrEqual(45);
  });

  it('never goes above the quality that was asked for', async () => {
    const encode = photo(1_000_000);
    const { attempt } = await fitToSize({
      maxBytes: 900_000,
      hasQuality: true,
      maxQuality: 20,
      encode,
    });
    expect(attempt).toMatchObject({ quality: 20, scale: 1 });
  });

  it('only changes the scale for lossless formats', async () => {
    const encode = vi.fn(async (_quality: number, scale: number) => ({
      value: scale,
      bytes: 1_000_000 * scale ** 2,
    }));
    const { attempt, fits } = await fitToSize({ maxBytes: 250_000, hasQuality: false, encode });
    expect(fits).toBe(true);
    expect(attempt.scale).toBeGreaterThan(0.4);
    expect(encode.mock.calls.length).toBeLessThan(5);
  });

  it('reports a limit that cannot be reached and still stops', async () => {
    const encode = vi.fn(async () => ({ value: null, bytes: 10_000 }));
    const { fits } = await fitToSize({ maxBytes: 100, hasQuality: true, encode });
    expect(fits).toBe(false);
    expect(encode.mock.calls.length).toBeLessThan(40);
  });
});
