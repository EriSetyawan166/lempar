/// <reference lib="webworker" />
import { ConvertError } from '../errors';
import { convertImage } from './image';
import type { EncodedImage, PdfOutput, Reply, Request } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

async function handle(request: Request): Promise<EncodedImage | PdfOutput> {
  switch (request.type) {
    case 'image':
      return convertImage(request.kind, request.bytes, request.options, request.bitmap);
    case 'merge':
      return (await import('./pdf')).merge(request.sources, request.maxBytes);
    case 'shrink-pdf':
      return (await import('./pdf')).shrink(request.bytes, request.maxBytes);
  }
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  let reply: Reply;
  let transfer: Transferable[] = [];
  try {
    const value = await handle(data);
    reply = { ok: true, value };
    transfer = [value.bytes];
  } catch (error) {
    const code = error instanceof ConvertError ? error.code : 'failed';
    reply = {
      ok: false,
      code,
      source: error instanceof ConvertError ? error.source : undefined,
      detail: String(error instanceof Error ? (error.cause ?? error) : error),
    };
  }
  self.postMessage(reply, transfer);
};
