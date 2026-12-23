import type { ErrorCode } from '../errors';
import type { FileKind } from '../files';
import type { Target } from '../recipe';

export type ImageFormat = Exclude<Target, 'asal' | 'pdf'>;

/** Things the user should know about a result that still worked. */
export type Note =
  'limit-missed' | 'animation-lost' | 'resized-to-fit' | 'kept-original' | 'nothing-to-shrink';

export interface EncodedImage {
  bytes: ArrayBuffer;
  format: ImageFormat;
  width: number;
  height: number;
  notes: Note[];
}

export interface ImageOptions {
  format: ImageFormat;
  maxWidth?: number;
  maxBytes?: number;
  quality?: number;
}

export type PdfSource = { kind: FileKind; bytes: ArrayBuffer; bitmap?: ImageBitmap };

export type Request =
  | {
      type: 'image';
      kind: FileKind;
      bytes: ArrayBuffer;
      /** Set when the main thread already decoded the picture (SVG and PDF pages). */
      bitmap?: ImageBitmap;
      options: ImageOptions;
    }
  | { type: 'merge'; sources: PdfSource[]; maxBytes?: number }
  | { type: 'shrink-pdf'; bytes: ArrayBuffer; maxBytes?: number };

export type PdfOutput = { bytes: ArrayBuffer; notes: Note[] };

export type Reply =
  | { ok: true; value: EncodedImage | PdfOutput }
  | { ok: false; code: ErrorCode; detail: string; source?: number };
