import { PDFDocument, PDFName, PDFRawStream, StandardFonts } from '@cantoo/pdf-lib';
import encodeJpeg from '@jsquash/jpeg/encode';
import { getDocument } from 'pdfjs-dist';
// Imported for its side effect: it tells pdf.js where its worker is.
import '../../src/lib/engine/pages';
import { convert, type EngineEvent, type Output } from '../../src/lib/engine';
import type { Recipe } from '../../src/lib/recipe';

/** Photo-like noise, because flat colours compress too well to test size limits. */
async function photo(width: number, height: number, type = 'image/jpeg'): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no canvas');
  const pixels = context.createImageData(width, height);
  let seed = 1;
  for (let i = 0; i < pixels.data.length; i += 4) {
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1;
    const noise = (seed >>> 26) - 32;
    pixels.data[i] = 128 + 90 * Math.sin(x / 90) + noise;
    pixels.data[i + 1] = 128 + 90 * Math.sin(y / 70) + noise;
    pixels.data[i + 2] = 128 + 90 * Math.sin((x + y) / 110) + noise;
    pixels.data[i + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);
  return canvas.convertToBlob({ type, quality: 0.95 });
}

async function pdfWithPhotos(count: number): Promise<Blob> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < count; i++) {
    const image = await document.embedJpg(await (await photo(2000, 1400 + i)).arrayBuffer());
    const page = document.addPage([600, 800]);
    page.drawImage(image, { x: 20, y: 20, width: 560, height: 392 });
    page.drawText(`Halaman ${i + 1}`, { x: 40, y: 700, font, size: 24 });
  }
  return new Blob([(await document.save()).slice()], { type: 'application/pdf' });
}

/** One photo that is see-through by means of a grey JPEG, as design programs save it. */
async function pdfWithMask(): Promise<Blob> {
  const document = await PDFDocument.create();
  const image = await document.embedJpg(await (await photo(1600, 1200)).arrayBuffer());
  document.addPage([600, 450]).drawImage(image, { x: 0, y: 0, width: 600, height: 450 });
  await document.flush();
  const grey = new ImageData(new Uint8ClampedArray(1600 * 1200 * 4).fill(255), 1600, 1200);
  // 1 is greyscale in MozJPEG.
  const mask = new Uint8Array(await encodeJpeg(grey, { color_space: 1 }));
  const dict = document.context.obj({
    Type: 'XObject',
    Subtype: 'Image',
    Width: 1600,
    Height: 1200,
    ColorSpace: 'DeviceGray',
    BitsPerComponent: 8,
    Filter: 'DCTDecode',
  });
  const ref = document.context.register(PDFRawStream.of(dict, mask));
  const stream = document.context.lookup(image.ref, PDFRawStream);
  stream.dict.set(PDFName.of('SMask'), ref);
  return new Blob([(await document.save()).slice()], { type: 'application/pdf' });
}

async function lockedPdf(passwords: { ownerPassword: string; userPassword?: string }) {
  const document = await PDFDocument.create();
  document.addPage([300, 300]);
  document.encrypt(passwords);
  return new Blob([(await document.save()).slice()], { type: 'application/pdf' });
}

/** The colour in the middle of the first page, as [red, green, blue, alpha]. */
async function middleOfPage(pdf: Blob): Promise<number[]> {
  let picture: Blob | undefined;
  await convert([new File([pdf], 'a.pdf')], { to: 'png' }, (event) => {
    if (event.type === 'done') picture = event.outputs[0]?.blob;
  });
  if (!picture) return [];
  const bitmap = await createImageBitmap(picture);
  const context = new OffscreenCanvas(1, 1).getContext('2d');
  context?.drawImage(bitmap, -Math.floor(bitmap.width / 2), -Math.floor(bitmap.height / 2));
  return [...(context?.getImageData(0, 0, 1, 1).data ?? [])];
}

async function readPdf(blob: Blob) {
  const document = await getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  const texts: string[] = [];
  for (let i = 1; i <= document.numPages; i++) {
    const content = await (await document.getPage(i)).getTextContent();
    texts.push(content.items.map((item) => ('str' in item ? item.str : '')).join(''));
  }
  return { pages: document.numPages, texts };
}

async function describeOutput({ name, blob, notes, width, height }: Output) {
  const decoded = blob.type.startsWith('image/') ? await createImageBitmap(blob) : undefined;
  const corner = decoded && new OffscreenCanvas(1, 1).getContext('2d');
  if (decoded && corner) corner.drawImage(decoded, 0, 0);
  return {
    name,
    notes,
    width,
    height,
    type: blob.type,
    size: blob.size,
    decoded: decoded && [decoded.width, decoded.height],
    corner: corner ? [...corner.getImageData(0, 0, 1, 1).data] : undefined,
    pdf: blob.type === 'application/pdf' ? await readPdf(blob) : undefined,
    middle: blob.type === 'application/pdf' ? await middleOfPage(blob) : undefined,
  };
}

async function run(files: File[], recipe: Recipe, cancelAfter?: number) {
  const events: EngineEvent[] = [];
  const controller = new AbortController();
  if (cancelAfter !== undefined) setTimeout(() => controller.abort(), cancelAfter);
  const started = performance.now();
  await convert(files, recipe, (event) => events.push(event), controller.signal);
  const elapsed = Math.round(performance.now() - started);
  const errors = events.flatMap((event) => (event.type === 'error' ? [event.code] : []));
  const opened = events.filter((event) => event.type === 'start').length;
  const outputs = events.flatMap((event) => (event.type === 'done' ? event.outputs : []));
  return { elapsed, opened, errors, outputs: await Promise.all(outputs.map(describeOutput)) };
}

const harness = { photo, pdfWithPhotos, pdfWithMask, lockedPdf, run };
export type Harness = typeof harness;
Object.assign(window, { harness });
