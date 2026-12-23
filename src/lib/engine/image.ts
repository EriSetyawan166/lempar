import { ConvertError } from '../errors';
import { type FileKind, isAnimated } from '../files';
import { fitToSize } from '../fit';
import type { EncodedImage, ImageFormat, ImageOptions, Note } from './protocol';

/** Above this, browsers start to fail or run out of memory. */
const MAX_PIXELS = 120_000_000;
const DEFAULT_QUALITY = 80;

type Picture = ImageBitmap | OffscreenCanvas;

async function decodeHeic(bytes: ArrayBuffer): Promise<ImageBitmap> {
  const { default: init } = await import('libheif-js/libheif-wasm/libheif-bundle.mjs');
  const heif = await init();
  const [image, ...rest] = new heif.HeifDecoder().decode(new Uint8Array(bytes));
  if (!image) throw new ConvertError('damaged');
  for (const extra of rest) extra.free();
  const [width, height] = [image.get_width(), image.get_height()];
  assertSize(width, height);
  const pixels = await new Promise<ImageData>((resolve, reject) => {
    image.display(new ImageData(width, height), (result) =>
      result ? resolve(result) : reject(new ConvertError('damaged')),
    );
  });
  image.free();
  return createImageBitmap(pixels);
}

function assertSize(width: number, height: number): void {
  if (width * height > MAX_PIXELS) throw new ConvertError('too-large');
}

export async function decode(kind: FileKind, bytes: ArrayBuffer): Promise<ImageBitmap> {
  if (kind === 'unknown' || kind === 'pdf') throw new ConvertError('unsupported');
  try {
    const bitmap =
      kind === 'heic' ? await decodeHeic(bytes) : await createImageBitmap(new Blob([bytes]));
    assertSize(bitmap.width, bitmap.height);
    return bitmap;
  } catch (error) {
    throw error instanceof ConvertError ? error : new ConvertError('damaged', error);
  }
}

/** Draws at the given size. Large reductions go in halves, which keeps thin lines smooth. */
export function render(source: Picture, width: number, height: number, background?: string) {
  let current: Picture = source;
  while (current.width > width * 2 && current.height > height * 2) {
    current = draw(current, Math.ceil(current.width / 2), Math.ceil(current.height / 2));
  }
  return draw(current, width, height, background);
}

function draw(source: Picture, width: number, height: number, background?: string) {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new ConvertError('too-large');
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function readPixels(canvas: OffscreenCanvas): ImageData {
  const context = canvas.getContext('2d');
  if (!context) throw new ConvertError('too-large');
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

export async function encode(
  pixels: ImageData,
  format: ImageFormat,
  quality: number,
): Promise<ArrayBuffer> {
  switch (format) {
    case 'webp':
      return (await import('@jsquash/webp/encode')).default(pixels, { quality });
    case 'jpg':
      return (await import('@jsquash/jpeg/encode')).default(pixels, { quality });
    case 'avif':
      // AVIF reaches the same look at a lower number. Speed 8 keeps phones usable.
      return (await import('@jsquash/avif/encode')).default(pixels, {
        quality: Math.round(quality * 0.75),
        speed: 8,
      });
    case 'png':
      return (await import('@jsquash/oxipng/optimise')).default(pixels, { level: 2 });
  }
}

export async function convertImage(
  kind: FileKind,
  bytes: ArrayBuffer,
  options: ImageOptions,
  decoded?: ImageBitmap,
): Promise<EncodedImage> {
  const { format, maxBytes } = options;
  const bitmap = decoded ?? (await decode(kind, bytes));
  const notes: Note[] = isAnimated(kind, new Uint8Array(bytes)) ? ['animation-lost'] : [];

  const baseScale = Math.min(1, (options.maxWidth ?? Infinity) / bitmap.width);
  // JPG has no transparency; without this, clear areas turn black.
  const background = format === 'jpg' ? '#fff' : undefined;
  let rendered: { scale: number; pixels: ImageData } | undefined;

  const encodeAt = async (quality: number, scale: number) => {
    if (rendered?.scale !== scale) {
      const width = Math.max(1, Math.round(bitmap.width * baseScale * scale));
      const height = Math.max(1, Math.round(bitmap.height * baseScale * scale));
      rendered = { scale, pixels: readPixels(render(bitmap, width, height, background)) };
    }
    const { pixels } = rendered;
    const value = await encode(pixels, format, quality);
    return {
      bytes: value.byteLength,
      value: { bytes: value, width: pixels.width, height: pixels.height },
    };
  };

  try {
    // An original that already meets every wish is better than a second lossy pass.
    const keepOriginal = (limit: number) =>
      kind === format && baseScale === 1 && !options.quality && bytes.byteLength <= limit;
    const original = (): EncodedImage => ({
      bytes,
      format,
      width: bitmap.width,
      height: bitmap.height,
      notes: ['kept-original'],
    });

    if (maxBytes) {
      if (keepOriginal(maxBytes)) return original();
      const { attempt, fits } = await fitToSize({
        maxBytes,
        hasQuality: format !== 'png',
        encode: encodeAt,
      });
      if (!fits) notes.push('limit-missed');
      else if (attempt.scale < 1) notes.push('resized-to-fit');
      return { ...attempt.value, format, notes };
    }

    const { value } = await encodeAt(options.quality ?? DEFAULT_QUALITY, 1);
    if (keepOriginal(value.bytes.byteLength)) return original();
    return { ...value, format, notes };
  } finally {
    bitmap.close();
  }
}
