export type ErrorCode =
  'unsupported' | 'damaged' | 'encrypted' | 'too-large' | 'cancelled' | 'failed';

/** An expected failure with a code that the interface turns into a sentence. */
export class ConvertError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, cause?: unknown) {
    super(code, { cause });
    this.name = 'ConvertError';
    this.code = code;
  }
}

export function toErrorCode(error: unknown): ErrorCode {
  return error instanceof ConvertError ? error.code : 'failed';
}
