import { describe, expect, it } from 'vitest';
import { formatBytes, isAnimated, renamed, sniff, uniqueNames } from '../src/lib/files';

const bytes = (...parts: (string | number[])[]) =>
  Uint8Array.from(
    parts.flatMap((part) =>
      typeof part === 'string' ? [...part].map((char) => char.charCodeAt(0)) : part,
    ),
  );

describe('sniff', () => {
  it.each([
    ['jpg', bytes([0xff, 0xd8, 0xff, 0xe0])],
    ['png', bytes([0x89], 'PNG\r\n')],
    ['webp', bytes('RIFF', [0, 0, 0, 0], 'WEBP')],
    ['gif', bytes('GIF89a')],
    ['heic', bytes([0, 0, 0, 24], 'ftypheic', [0, 0, 0, 0], 'mif1heic')],
    ['avif', bytes([0, 0, 0, 32], 'ftypmif1', [0, 0, 0, 0], 'mif1avif')],
    ['pdf', bytes('\n\n%PDF-1.7')],
    ['svg', bytes('<?xml version="1.0"?><svg xmlns="x">')],
    ['unknown', bytes('halo')],
    ['unknown', new Uint8Array()],
  ])('recognises %s', (kind, input) => expect(sniff(input)).toBe(kind));
});

describe('isAnimated', () => {
  const frame = [0x21, 0xf9, 0x04, 0, 0, 0, 0, 0];
  it('needs more than one GIF frame', () => {
    expect(isAnimated('gif', bytes('GIF89a', frame))).toBe(false);
    expect(isAnimated('gif', bytes('GIF89a', frame, frame))).toBe(true);
  });
  it('reads the WebP animation flag', () => {
    const webp = (flags: number) => bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8X', [10, 0, 0, 0, flags]);
    expect(isAnimated('webp', webp(0b10))).toBe(true);
    expect(isAnimated('webp', webp(0b10000))).toBe(false);
  });
});

describe('names and sizes', () => {
  it('replaces only the last extension', () => {
    expect(renamed('foto.liburan.HEIC', 'jpg')).toBe('foto.liburan.jpg');
    expect(renamed('.heic', 'jpg')).toBe('file.jpg');
    expect(renamed('tanpa', 'png', '-1')).toBe('tanpa-1.png');
  });
  it('separates files with the same name', () => {
    expect(uniqueNames(['a.jpg', 'A.jpg', 'a.jpg'])).toEqual(['a.jpg', 'A (2).jpg', 'a (3).jpg']);
  });
  it('formats sizes the Indonesian way', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1_500_000)).toBe('1,5 MB');
    expect(formatBytes(999_600)).toBe('1 MB');
  });
});
