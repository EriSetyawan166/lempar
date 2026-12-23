import { ConvertError, type ErrorCode, toErrorCode, withSource } from '../errors';
import { detectKind, type FileKind, renamed } from '../files';
import type { Recipe } from '../recipe';
import { poolSize, runInWorker } from './pool';
import type { ImageFormat, Note, PdfSource } from './protocol';
import { assertSize } from './size';

export type { Note } from './protocol';

export interface Output {
  name: string;
  blob: Blob;
  notes: Note[];
  /** Pixel size, for images only. */
  width?: number;
  height?: number;
}

/** `index` is the position in the dropped files, or -1 for a merged PDF. */
export type EngineEvent =
  | { type: 'start'; index: number }
  | { type: 'page'; index: number; page: number; total: number }
  | { type: 'done'; index: number; outputs: Output[] }
  /** `source` is the position of the file that made a merge fail. */
  | { type: 'error'; index: number; code: ErrorCode; source?: number };

const mimeTypes: Record<ImageFormat | 'pdf', string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  pdf: 'application/pdf',
};

/** Formats we can read but not write become the closest common one. */
function sameFormat(kind: FileKind): ImageFormat {
  if (kind === 'png' || kind === 'webp' || kind === 'avif') return kind;
  return kind === 'svg' || kind === 'gif' ? 'png' : 'jpg';
}

/** Workers cannot read SVG, so the page draws it. Scripts inside an <img> SVG never run. */
async function rasterizeSvg(file: Blob): Promise<ImageBitmap> {
  const url = URL.createObjectURL(new Blob([file], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = image.naturalWidth || 1024;
    const height = image.naturalHeight || 1024;
    assertSize(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(image, 0, 0, width, height);
    return await createImageBitmap(canvas);
  } catch (error) {
    throw error instanceof ConvertError ? error : new ConvertError('damaged', error);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function readSource(file: File): Promise<PdfSource> {
  const kind = await detectKind(file);
  if (kind === 'unknown') throw new ConvertError('unsupported');
  const bytes = await file.arrayBuffer();
  return kind === 'svg' ? { kind, bytes, bitmap: await rasterizeSvg(file) } : { kind, bytes };
}

async function convertOne(
  file: File,
  recipe: Recipe,
  onPage: (page: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Output[]> {
  const source = await readSource(file);
  const { maxBytes, maxWidth, quality } = recipe;

  const toImage = async (input: PdfSource, format: ImageFormat, suffix = ''): Promise<Output> => {
    const result = await runInWorker(
      { type: 'image', ...input, options: { format, maxBytes, maxWidth, quality } },
      signal,
    );
    return {
      name: renamed(file.name, format, suffix),
      blob: new Blob([result.bytes], { type: mimeTypes[format] }),
      notes: result.notes,
      width: result.width,
      height: result.height,
    };
  };

  if (source.kind !== 'pdf') {
    const format = recipe.to === 'asal' ? sameFormat(source.kind) : recipe.to;
    return [await toImage(source, format as ImageFormat)];
  }

  if (recipe.to === 'asal') {
    const result = await runInWorker({ type: 'shrink-pdf', bytes: source.bytes, maxBytes }, signal);
    return [
      {
        name: renamed(file.name, 'pdf'),
        blob: new Blob([result.bytes], { type: mimeTypes.pdf }),
        notes: result.notes,
      },
    ];
  }

  const { renderPages } = await import('./pages');
  const outputs: Output[] = [];
  for await (const { bitmap, page, total } of renderPages(source.bytes, signal)) {
    onPage(page, total);
    const input = { kind: 'pdf', bytes: new ArrayBuffer(0), bitmap } as const;
    const digits = String(total).length;
    outputs.push(
      await toImage(input, recipe.to as ImageFormat, `-${String(page).padStart(digits, '0')}`),
    );
  }
  return outputs;
}

async function mergeAll(files: File[], recipe: Recipe, signal?: AbortSignal): Promise<Output[]> {
  const sources: PdfSource[] = [];
  for (const [index, file] of files.entries()) {
    signal?.throwIfAborted();
    sources.push(await withSource(index, () => readSource(file)));
  }
  const { bytes, notes } = await runInWorker(
    { type: 'merge', sources, maxBytes: recipe.maxBytes },
    signal,
  );
  const name = files.length === 1 && files[0] ? renamed(files[0].name, 'pdf') : 'gabungan.pdf';
  return [{ name, blob: new Blob([bytes], { type: mimeTypes.pdf }), notes }];
}

/** Converts the files on this device. Never rejects: each failure arrives as an `error` event. */
export async function convert(
  files: File[],
  recipe: Recipe,
  onEvent: (event: EngineEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const track = async (index: number, work: () => Promise<Output[]>) => {
    // Files that were still waiting are not opened after a cancel.
    if (signal?.aborted) return onEvent({ type: 'error', index, code: 'cancelled' });
    onEvent({ type: 'start', index });
    try {
      onEvent({ type: 'done', index, outputs: await work() });
    } catch (error) {
      if (signal?.aborted) return onEvent({ type: 'error', index, code: 'cancelled' });
      const code = toErrorCode(error);
      if (code === 'failed') console.error(error);
      const source = error instanceof ConvertError ? error.source : undefined;
      onEvent({ type: 'error', index, code, source });
    }
  };

  if (recipe.to === 'pdf') return track(-1, () => mergeAll(files, recipe, signal));

  const queue = files.entries();
  const work = async () => {
    for (const [index, file] of queue) {
      await track(index, () =>
        convertOne(
          file,
          recipe,
          (page, total) => onEvent({ type: 'page', index, page, total }),
          signal,
        ),
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(poolSize, files.length) }, work));
}
