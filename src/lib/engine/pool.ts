import { ConvertError } from '../errors';
import type { EncodedImage, PdfOutput, Reply, Request } from './protocol';

type OutputOf<R extends Request> = R['type'] extends 'image' ? EncodedImage : PdfOutput;

/** Photos need a lot of memory while decoded, so more workers than this can crash a phone. */
export const poolSize = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));

const idle: Worker[] = [];

function transferables(request: Request): Transferable[] {
  if (request.type === 'merge') {
    return request.sources.flatMap(({ bytes, bitmap }) => (bitmap ? [bytes, bitmap] : [bytes]));
  }
  return request.type === 'image' && request.bitmap
    ? [request.bytes, request.bitmap]
    : [request.bytes];
}

/** Runs one request on a free worker. Cancelling ends the worker, which stops a busy encoder. */
export function runInWorker<R extends Request>(
  request: R,
  signal?: AbortSignal,
): Promise<OutputOf<R>> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ConvertError('cancelled'));
    const worker =
      idle.pop() ?? new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

    const release = (reusable: boolean) => {
      signal?.removeEventListener('abort', onAbort);
      worker.onmessage = null;
      worker.onerror = null;
      if (reusable && idle.length < poolSize) idle.push(worker);
      else worker.terminate();
    };
    const onAbort = () => {
      release(false);
      reject(new ConvertError('cancelled'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      // A worker that failed may hold a broken decoder, so it is not reused.
      release(data.ok);
      if (data.ok) resolve(data.value as OutputOf<R>);
      else reject(new ConvertError(data.code, data.detail, data.source));
    };
    worker.onerror = (event) => {
      release(false);
      reject(new ConvertError('failed', event.message));
    };
    worker.postMessage(request, transferables(request));
  });
}
