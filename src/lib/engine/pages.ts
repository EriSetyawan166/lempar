import { GlobalWorkerOptions, getDocument, PasswordException } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ConvertError } from '../errors';

GlobalWorkerOptions.workerSrc = workerUrl;

/** 150 dpi: sharp on a screen and still light to send. */
const SCALE = 150 / 72;
const MAX_SIDE = 5000;

/** Draws each page of a PDF. Yields one page at a time, so memory use stays flat. */
export async function* renderPages(
  bytes: ArrayBuffer,
  signal?: AbortSignal,
): AsyncGenerator<{ bitmap: ImageBitmap; page: number; total: number }> {
  const task = getDocument({
    data: new Uint8Array(bytes),
    cMapUrl: '/pdfjs/cmaps/',
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
  });
  try {
    const document = await task.promise;
    for (let number = 1; number <= document.numPages; number++) {
      if (signal?.aborted) throw new ConvertError('cancelled');
      const page = await document.getPage(number);
      const natural = page.getViewport({ scale: 1 });
      const scale = Math.min(SCALE, MAX_SIDE / Math.max(natural.width, natural.height));
      const viewport = page.getViewport({ scale });
      const canvas = window.document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      await page.render({ canvas, viewport }).promise;
      const bitmap = await createImageBitmap(canvas);
      canvas.width = 0;
      page.cleanup();
      yield { bitmap, page: number, total: document.numPages };
    }
  } catch (error) {
    if (error instanceof ConvertError) throw error;
    throw new ConvertError(error instanceof PasswordException ? 'encrypted' : 'damaged', error);
  } finally {
    await task.destroy();
  }
}
