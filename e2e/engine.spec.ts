import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Harness } from './harness/harness';

declare global {
  interface Window {
    harness: Harness;
  }
}

test.use({ baseURL: 'http://localhost:4174' });

test.beforeEach(async ({ page }) => {
  page.on('console', (message) => message.type() === 'error' && console.log(message.text()));
  await page.goto('/e2e/harness/');
  await page.waitForFunction(() => 'harness' in window);
});

for (const to of ['webp', 'jpg', 'png', 'avif'] as const) {
  test(`converts a photo to ${to} and limits the width`, async ({ page }) => {
    const { outputs, errors } = await page.evaluate(async (to) => {
      const { photo, run } = window.harness;
      return run([new File([await photo(1200, 800)], 'foto.jpg')], { to, maxWidth: 600 });
    }, to);
    expect(errors).toEqual([]);
    expect(outputs[0]).toMatchObject({ name: `foto.${to}`, decoded: [600, 400] });
  });
}

test('gets under the size limit and lands close to it', async ({ page }) => {
  const { outputs } = await page.evaluate(async () => {
    const { photo, run } = window.harness;
    const file = new File([await photo(3000, 2000)], 'besar.jpg');
    return run([file], { to: 'asal', maxBytes: 500_000 });
  });
  expect(outputs[0]?.size).toBeLessThanOrEqual(500_000);
  expect(outputs[0]?.size).toBeGreaterThan(400_000);
});

test('gets a PNG under the limit by making it smaller', async ({ page }) => {
  const { outputs } = await page.evaluate(async () => {
    const { photo, run } = window.harness;
    const file = new File([await photo(900, 600, 'image/png')], 'layar.png');
    return run([file], { to: 'asal', maxBytes: 200_000 });
  });
  expect(outputs[0]?.size).toBeLessThanOrEqual(200_000);
  expect(outputs[0]?.notes).toContain('resized-to-fit');
});

test('gives a transparent picture a white background in JPG', async ({ page }) => {
  const { outputs } = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(50, 50);
    canvas.getContext('2d');
    const file = new File([await canvas.convertToBlob()], 'bening.png');
    return window.harness.run([file], { to: 'jpg' });
  });
  expect(outputs[0]?.corner?.[0]).toBeGreaterThan(250);
});

test('reads SVG', async ({ page }) => {
  const { outputs } = await page.evaluate(() => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="red"/></svg>';
    return window.harness.run([new File([svg], 'logo.svg')], { to: 'webp' });
  });
  expect(outputs[0]?.decoded).toEqual([80, 40]);
});

test('keeps working after a broken, an empty and an unknown file', async ({ page }) => {
  const { outputs, errors } = await page.evaluate(async () => {
    const { photo, run } = window.harness;
    const good = await photo(300, 200);
    const files = [
      new File([good.slice(0, 40)], 'rusak.jpg'),
      new File([], 'kosong.png'),
      new File(['halo'], 'catatan.jpg'),
      new File([good], 'bagus.jpg'),
    ];
    return run(files, { to: 'webp' });
  });
  expect(errors.sort()).toEqual(['damaged', 'unsupported', 'unsupported']);
  expect(outputs.map((output) => output.name)).toEqual(['bagus.webp']);
});

test('stops quickly when cancelled', async ({ page }) => {
  const { elapsed, errors, outputs } = await page.evaluate(async () => {
    const { photo, run } = window.harness;
    const file = new File([await photo(4000, 3000)], 'lama.jpg');
    return run([file], { to: 'avif' }, 300);
  });
  expect(errors).toEqual(['cancelled']);
  expect(outputs).toEqual([]);
  expect(elapsed).toBeLessThan(2000);
});

test('does not open waiting files after a cancel', async ({ page }) => {
  const { opened, errors } = await page.evaluate(async () => {
    const { photo, run } = window.harness;
    const picture = await photo(3000, 2000);
    const files = Array.from({ length: 8 }, (_, i) => new File([picture], `${i}.jpg`));
    return run(files, { to: 'avif' }, 150);
  });
  expect(errors).toEqual(Array(8).fill('cancelled'));
  expect(opened).toBeLessThanOrEqual(3);
});

test('refuses an SVG that is too large to draw', async ({ page }) => {
  const { errors } = await page.evaluate(() => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="12000" height="12000"/>';
    return window.harness.run([new File([svg], 'peta.svg')], { to: 'webp', maxWidth: 100 });
  });
  expect(errors).toEqual(['too-large']);
});

test('keeps see-through photos visible when it shrinks a PDF', async ({ page }) => {
  const { outputs, errors } = await page.evaluate(async () => {
    const { pdfWithMask, run } = window.harness;
    return run([new File([await pdfWithMask()], 'desain.pdf')], { to: 'asal', maxBytes: 300_000 });
  });
  expect(errors).toEqual([]);
  expect(outputs[0]?.size).toBeLessThanOrEqual(300_000);
  // The photo is never close to white, so white means that it went missing.
  expect(Math.min(...(outputs[0]?.middle ?? [255]))).toBeLessThan(230);
});

test('opens a PDF that only restricts editing, not one that needs a password', async ({ page }) => {
  const results = await page.evaluate(async () => {
    const { lockedPdf, run } = window.harness;
    const open = new File([await lockedPdf({ ownerPassword: 'rahasia' })], 'a.pdf');
    const secret = { ownerPassword: 'rahasia', userPassword: 'buka' };
    const locked = new File([await lockedPdf(secret)], 'b.pdf');
    return [
      await run([open], { to: 'pdf' }),
      await run([open], { to: 'asal' }),
      await run([locked], { to: 'pdf' }),
      await run([locked], { to: 'asal' }),
    ];
  });
  expect(results.map(({ errors }) => errors)).toEqual([[], [], ['encrypted'], ['encrypted']]);
  expect(results[0]?.outputs[0]?.pdf?.pages).toBe(1);
});

test('merges images and PDFs in order', async ({ page }) => {
  const { outputs } = await page.evaluate(async () => {
    const { photo, pdfWithPhotos, run } = window.harness;
    const files = [
      new File([await photo(300, 200)], 'a.jpg'),
      new File([await pdfWithPhotos(2)], 'b.pdf'),
    ];
    return run(files, { to: 'pdf' });
  });
  expect(outputs[0]).toMatchObject({
    name: 'gabungan.pdf',
    pdf: { pages: 3, texts: ['', 'Halaman 1', 'Halaman 2'] },
  });
});

test('shrinks a PDF under the limit and keeps its text', async ({ page }) => {
  const { outputs } = await page.evaluate(async () => {
    const { pdfWithPhotos, run } = window.harness;
    return run([new File([await pdfWithPhotos(2)], 'scan.pdf')], {
      to: 'asal',
      maxBytes: 1_000_000,
    });
  });
  expect(outputs[0]?.size).toBeLessThanOrEqual(1_000_000);
  expect(outputs[0]?.pdf).toEqual({ pages: 2, texts: ['Halaman 1', 'Halaman 2'] });
});

test('turns PDF pages into images', async ({ page }) => {
  const { outputs } = await page.evaluate(async () => {
    const { pdfWithPhotos, run } = window.harness;
    return run([new File([await pdfWithPhotos(2)], 'buku.pdf')], { to: 'jpg' });
  });
  expect(outputs.map((output) => output.name)).toEqual(['buku-1.jpg', 'buku-2.jpg']);
  expect(outputs[0]?.decoded).toEqual([1250, 1667]);
});

const heic = 'e2e/samples/example.heic';
test('converts an iPhone photo', async ({ page }) => {
  // The sample is not in the repository because its licence is unclear. See CONTRIBUTING.md.
  test.skip(!existsSync(heic), 'no HEIC sample');
  const { outputs, errors } = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
    return window.harness.run([new File([bytes], 'IMG_0001.HEIC')], { to: 'jpg' });
  }, readFileSync(heic).toString('base64'));
  expect(errors).toEqual([]);
  expect(outputs[0]?.name).toBe('IMG_0001.jpg');
  expect(outputs[0]?.decoded?.[0]).toBeGreaterThan(100);
});
