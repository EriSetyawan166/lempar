export type ErrorCode =
  'unsupported' | 'damaged' | 'encrypted' | 'too-large' | 'cancelled' | 'failed';

/** An expected failure with a code that the interface turns into a sentence. */
export class ConvertError extends Error {
  readonly code: ErrorCode;
  /** Position of the file at fault, when several files make one result. */
  readonly source: number | undefined;

  constructor(code: ErrorCode, cause?: unknown, source?: number) {
    super(code, { cause });
    this.name = 'ConvertError';
    this.code = code;
    this.source = source;
  }
}

export function toErrorCode(error: unknown): ErrorCode {
  return error instanceof ConvertError ? error.code : 'failed';
}

/** Runs the work for one of several files, so that a failure says which file caused it. */
export async function withSource<T>(source: number, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw new ConvertError(toErrorCode(error), error, source);
  }
}
