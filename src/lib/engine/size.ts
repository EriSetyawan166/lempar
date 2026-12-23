import { ConvertError } from '../errors';

/** Above this, browsers start to fail or run out of memory. */
const MAX_PIXELS = 120_000_000;

export function assertSize(width: number, height: number): void {
  if (width * height > MAX_PIXELS) throw new ConvertError('too-large');
}
