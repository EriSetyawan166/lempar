import { expect, type Page, test } from '@playwright/test';

/** A noisy picture, made in the test browser, so no sample files are needed. */
async function picture(page: Page, name: string, width = 1600, height = 1200) {
  const data = await page.evaluate(
    async ([width, height]) => {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no canvas');
      const pixels = context.createImageData(width, height);
      let seed = 1;
      for (let i = 0; i < pixels.data.length; i++) {
        seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1;
        pixels.data[i] = i % 4 === 3 ? 255 : 100 + (seed >>> 26);
      }
      context.putImageData(pixels, 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    [width, height] as const,
  );
  return { name, mimeType: 'image/jpeg', buffer: Buffer.from(data) };
}

const picker = 'input[type=file]';
const problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on('pageerror', (error) => problems.push(error.message));
  // The browser reports blocked requests and scripts here, so this also proves the CSP fits.
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  await page.goto('/');
});

test.afterEach(() => expect(problems).toEqual([]));

test('limits the size and downloads the result', async ({ page }) => {
  await page.setInputFiles(picker, await picture(page, 'liburan.jpg'));
  await page.getByText('200 KB', { exact: true }).click();
  await page.getByRole('button', { name: 'Maksimal 200 KB' }).click();
  const button = page.getByRole('button', { name: 'Download liburan.jpg' });
  await expect(button).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  expect(download.suggestedFilename()).toBe('liburan.jpg');
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const size = Buffer.concat(chunks).length;
  expect(size).toBeGreaterThan(100_000);
  expect(size).toBeLessThanOrEqual(200_000);
});

test('skips an unknown file and zips the rest', async ({ page }) => {
  await page.setInputFiles(picker, [
    await picture(page, 'a.jpg', 300, 200),
    await picture(page, 'b.jpg', 300, 200),
    { name: 'catatan.txt', mimeType: 'text/plain', buffer: Buffer.from('halo') },
  ]);
  await expect(page.getByText('Format ini nggak bisa dibuka')).toBeVisible();
  await page.getByRole('button', { name: /Kecilin buat web/ }).click();
  const zip = page.getByRole('button', { name: /Download semua/ });
  const [download] = await Promise.all([page.waitForEvent('download'), zip.click()]);
  expect(download.suggestedFilename()).toBe('lempar.zip');
});

test('merges into a PDF and splits that PDF into pages', async ({ page }) => {
  await page.setInputFiles(picker, [
    await picture(page, 'a.jpg', 300, 200),
    await picture(page, 'b.jpg', 200, 300),
  ]);
  await page.getByRole('button', { name: /Gabung jadi satu PDF/ }).click();
  const button = page.getByRole('button', { name: 'Download gabungan.pdf' });
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const path = await download.path();

  await page.reload();
  await page.setInputFiles(picker, path);
  await page.getByRole('button', { name: /Tiap halaman jadi JPG/ }).click();
  await expect(page.getByText('2 file, download satu-satu')).toBeVisible();
});

test('names the file that makes a merge fail', async ({ page }) => {
  await page.setInputFiles(picker, [
    await picture(page, 'a.jpg', 300, 200),
    { name: 'rusak.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 rusak') },
  ]);
  await page.getByRole('button', { name: /Gabung jadi satu PDF/ }).click();
  await expect(page.getByText(/^rusak\.pdf: Filenya rusak/)).toBeVisible();
});

test('follows custom settings and copies them as a link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setInputFiles(picker, await picture(page, 'foto.jpg', 800, 600));
  await page.getByText('Atur sendiri').click();
  await page.getByLabel('Format hasil').selectOption('png');
  await page.getByLabel('Lebar paling besar').fill('400');
  await page.getByRole('button', { name: 'Mulai' }).click();
  await expect(page.getByText('foto.png, 400 × 300 px')).toBeVisible();
  await page.getByRole('button', { name: 'Copy link setelan ini' }).click();
  await expect(page.getByRole('button', { name: 'Link udah di-copy' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\?ke=png&lebar=400$/);
});

test('runs a recipe from a shared link', async ({ page }) => {
  await page.goto('/?ke=webp&lebar=320');
  await expect(page.getByLabel('Setelan dari link')).toContainText('320 px');
  await page.setInputFiles(picker, await picture(page, 'foto.jpg', 800, 600));
  await expect(page.getByText('foto.webp, 320 × 240 px')).toBeVisible();
});

test('accepts dropped files', async ({ page }) => {
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'logo.svg'));
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: data, cancelable: true }));
  });
  await expect(page.getByText('logo.svg', { exact: true })).toBeVisible();
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.setInputFiles(picker, await picture(page, 'foto.jpg', 300, 200));
  await page.getByRole('button', { name: /Kecilin buat web/ }).click();
  await expect(page.getByRole('button', { name: 'Download foto.webp' })).toBeVisible();
});

test('never sends anything to another server', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    const isLocal = url.protocol === 'blob:' || url.protocol === 'data:' || url.port === '4173';
    if (!isLocal || request.method() !== 'GET') foreign.push(request.url());
  });
  await page.setInputFiles(picker, await picture(page, 'foto.jpg', 300, 200));
  await page.getByRole('button', { name: /Kecilin buat web/ }).click();
  await expect(page.getByRole('button', { name: 'Download foto.webp' })).toBeVisible();
  expect(foreign).toEqual([]);
});

for (const width of [320, 1280]) {
  test(`has no sideways scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const long = `${'nama-berkas-yang-panjang-sekali-'.repeat(4)}.jpg`;
    await page.setInputFiles(picker, await picture(page, long, 300, 200));
    await page.getByRole('button', { name: /Kecilin buat web/ }).click();
    await expect(page.getByRole('button', { name: /^Download nama/ })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
