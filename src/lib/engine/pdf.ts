import { PDFArray, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef } from '@cantoo/pdf-lib';
import { ConvertError, withSource } from '../errors';
import { decode, encode, render } from './image';
import type { Note, PdfOutput, PdfSource } from './protocol';

const A4 = { short: 595.28, long: 841.89 };
const MARGIN = 24;
/** Enough for 200 dpi on an A4 page. */
const MAX_IMAGE_SIDE = 2400;

/** From barely visible to clearly compressed. The first level that fits wins. */
const LEVELS = [
  { maxSide: 2200, quality: 75 },
  { maxSide: 1700, quality: 65 },
  { maxSide: 1400, quality: 55 },
  { maxSide: 1100, quality: 45 },
  { maxSide: 850, quality: 35 },
] as const;

async function open(bytes: ArrayBuffer): Promise<PDFDocument> {
  try {
    // The empty password opens PDFs that only restrict editing. Every viewer opens those too.
    const document = await PDFDocument.load(bytes, { updateMetadata: false, password: '' });
    // Loading forgives a lot. Counting the pages is what fails when the file is broken.
    if (document.getPageCount() === 0) throw new Error('no pages');
    return document;
  } catch (error) {
    // The library has no error class for a wrong password, only this message.
    const needsPassword = error instanceof Error && /password/i.test(error.message);
    throw new ConvertError(needsPassword ? 'encrypted' : 'damaged', error);
  }
}

const toBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer;

async function addImagePage(document: PDFDocument, source: PdfSource): Promise<void> {
  const bitmap = source.bitmap ?? (await decode(source.kind, source.bytes));
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = render(
    bitmap,
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale)),
    '#fff',
  );
  bitmap.close();
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height);
  if (!pixels) throw new ConvertError('too-large');
  const image = await document.embedJpg(await encode(pixels, 'jpg', 88));

  const isWide = image.width > image.height;
  const page = document.addPage(isWide ? [A4.long, A4.short] : [A4.short, A4.long]);
  const { width, height } = page.getSize();
  const fitted = image.scaleToFit(width - MARGIN * 2, height - MARGIN * 2);
  page.drawImage(image, {
    x: (width - fitted.width) / 2,
    y: (height - fitted.height) / 2,
    ...fitted,
  });
}

/** Joins images and PDFs into one document, in the given order. */
export async function merge(sources: PdfSource[], maxBytes?: number): Promise<PdfOutput> {
  const document = await PDFDocument.create();
  for (const [index, source] of sources.entries()) {
    await withSource(index, async () => {
      if (source.kind !== 'pdf') return addImagePage(document, source);
      const other = await open(source.bytes);
      const pages = await document.copyPages(other, other.getPageIndices());
      for (const page of pages) document.addPage(page);
    });
  }
  const bytes = toBuffer(await document.save());
  if (maxBytes && bytes.byteLength > maxBytes) return shrink(bytes, maxBytes);
  return { bytes, notes: [] };
}

function numberOf(stream: PDFRawStream, key: string): number {
  return stream.dict.lookupMaybe(PDFName.of(key), PDFNumber)?.asNumber() ?? 0;
}

/** Number of colour channels, or 0 when the colour space is one we should not touch. */
function channelsOf(stream: PDFRawStream): number {
  const space = stream.dict.lookup(PDFName.of('ColorSpace'));
  if (space === PDFName.of('DeviceRGB')) return 3;
  if (space === PDFName.of('DeviceGray')) return 1;
  if (space instanceof PDFArray && space.lookup(0) === PDFName.of('ICCBased')) {
    const profile = space.lookup(1);
    if (profile instanceof PDFRawStream) return numberOf(profile, 'N');
  }
  return 0;
}

/** Transparency masks look like grey photos, but they break when stored as a colour JPEG. */
function findMasks(document: PDFDocument): Set<PDFRef> {
  const masks = new Set<PDFRef>();
  for (const [, object] of document.context.enumerateIndirectObjects()) {
    const mask = object instanceof PDFRawStream && object.dict.get(PDFName.of('SMask'));
    if (mask instanceof PDFRef) masks.add(mask);
  }
  return masks;
}

function findPhotos(document: PDFDocument): [PDFRef, PDFRawStream][] {
  const masks = findMasks(document);
  return document.context
    .enumerateIndirectObjects()
    .filter((entry): entry is [PDFRef, PDFRawStream] => {
      const [ref, object] = entry;
      if (!(object instanceof PDFRawStream) || masks.has(ref)) return false;
      const { dict } = object;
      const filter = dict.lookup(PDFName.of('Filter'));
      const isJpeg =
        filter === PDFName.of('DCTDecode') ||
        (filter instanceof PDFArray &&
          filter.size() === 1 &&
          filter.lookup(0) === PDFName.of('DCTDecode'));
      return (
        isJpeg &&
        dict.lookup(PDFName.of('Subtype')) === PDFName.of('Image') &&
        !dict.has(PDFName.of('Decode')) &&
        !dict.has(PDFName.of('Mask')) &&
        [1, 3].includes(channelsOf(object))
      );
    });
}

async function recompress(
  document: PDFDocument,
  ref: PDFRef,
  stream: PDFRawStream,
  level: (typeof LEVELS)[number],
): Promise<void> {
  const original = stream.getContents();
  let bitmap: ImageBitmap;
  try {
    // PDF viewers ignore the EXIF rotation, so it must not be applied here either.
    bitmap = await createImageBitmap(new Blob([original.slice()]), { imageOrientation: 'none' });
  } catch {
    return;
  }
  const scale = Math.min(1, level.maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const pixels = render(bitmap, width, height).getContext('2d')?.getImageData(0, 0, width, height);
  bitmap.close();
  if (!pixels) return;
  const bytes = new Uint8Array(await encode(pixels, 'jpg', level.quality));
  if (bytes.length >= original.length) return;

  const dict = stream.dict.clone(document.context);
  dict.set(PDFName.of('Width'), PDFNumber.of(width));
  dict.set(PDFName.of('Height'), PDFNumber.of(height));
  dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
  dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
  dict.delete(PDFName.of('DecodeParms'));
  if (channelsOf(stream) === 1) dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
  document.context.assign(ref, PDFRawStream.of(dict, bytes));
}

/** Recompresses the photos inside a PDF. Text stays text: selectable, searchable and sharp. */
export async function shrink(bytes: ArrayBuffer, maxBytes?: number): Promise<PdfOutput> {
  const keep = (notes: Note[]): PdfOutput => ({ bytes, notes });
  if (maxBytes && bytes.byteLength <= maxBytes) {
    await open(bytes);
    return keep(['kept-original']);
  }

  let best = bytes;
  for (const level of LEVELS) {
    const document = await open(bytes);
    const photos = findPhotos(document);
    for (const [ref, stream] of photos) await recompress(document, ref, stream, level);
    const output = toBuffer(await document.save({ useObjectStreams: true }));
    if (output.byteLength < best.byteLength) best = output;
    if (!maxBytes || best.byteLength <= maxBytes || photos.length === 0) break;
  }

  const notes: Note[] = [];
  if (maxBytes && best.byteLength > maxBytes) notes.push('limit-missed');
  if (best === bytes) notes.push('nothing-to-shrink');
  return { bytes: best, notes };
}
