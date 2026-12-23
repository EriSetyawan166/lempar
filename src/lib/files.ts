export type FileKind =
  'jpg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp' | 'svg' | 'heic' | 'pdf' | 'unknown';

const HEIC_BRANDS = new Set('heic heix heim heis hevc hevx hevm hevs mif1 msf1'.split(' '));
const BMP_HEADER_SIZES = new Set([12, 16, 40, 52, 56, 64, 108, 124]);
/** Enough for the long comments that some drawing programs put at the top of an SVG. */
const SNIFF_BYTES = 65_536;

function decodeText(bytes: Uint8Array): string {
  const utf16 =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? 'utf-16be'
        : undefined;
  return new TextDecoder(utf16).decode(bytes);
}

/** True when the first element is <svg>. An HTML page with an <svg> inside does not count. */
function hasSvgRoot(text: string): boolean {
  let rest = text.trimStart();
  while (rest.startsWith('<?') || rest.startsWith('<!')) {
    let close = '>';
    if (rest.startsWith('<?')) close = '?>';
    else if (rest.startsWith('<!--')) close = '-->';
    else if (/^[^>]*\[/.test(rest)) close = ']>';
    const end = rest.indexOf(close);
    if (end < 0) return false;
    rest = rest.slice(end + close.length).trimStart();
  }
  return /^<(?:[\w-]+:)?svg[\s/>]/i.test(rest);
}

/** Size in bytes of the colour table that a GIF flags byte announces. */
const gifTableSize = (flags = 0) => (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0);
const gifStart = (bytes: Uint8Array) => 13 + gifTableSize(bytes[10]);

/** Recognises a file by its contents. Extensions lie, especially after a trip through chat apps. */
export function sniff(bytes: Uint8Array): FileKind {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  // Plain text can start with "GIF89a" or "BM" too, so the next header field has to fit as well.
  if (/^GIF8[79]a/.test(ascii(0, 6)) && [0x21, 0x2c].includes(bytes[gifStart(bytes)] ?? 0)) {
    return 'gif';
  }
  if (ascii(0, 2) === 'BM' && BMP_HEADER_SIZES.has(bytes[14] ?? 0) && bytes[15] === 0) return 'bmp';
  if (ascii(4, 8) === 'ftyp') {
    // A generic major brand (mif1) can still be AVIF, so the compatible brands decide.
    const brands = ascii(8, 64);
    if (brands.includes('avif') || brands.includes('avis')) return 'avif';
    if (HEIC_BRANDS.has(ascii(8, 12))) return 'heic';
  }
  if (hasSvgRoot(decodeText(bytes.subarray(0, SNIFF_BYTES)))) return 'svg';
  // The PDF spec allows junk before the header, within the first 1024 bytes.
  if (/%PDF-\d/.test(ascii(0, 1024))) return 'pdf';
  return 'unknown';
}

export async function detectKind(file: Blob): Promise<FileKind> {
  return sniff(new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer()));
}

function countGifFrames(bytes: Uint8Array): number {
  // Data comes in blocks that start with their own length; a zero ends the series.
  const skipBlocks = (start: number) => {
    let at = start;
    for (let size = bytes[at]; size; size = bytes[at]) at += size + 1;
    return at + 1;
  };
  let frames = 0;
  let at = gifStart(bytes);
  while (at < bytes.length) {
    if (bytes[at] === 0x21) {
      at = skipBlocks(at + 2);
    } else if (bytes[at] === 0x2c) {
      frames++;
      at = skipBlocks(at + 11 + gifTableSize(bytes[at + 9]));
    } else break;
  }
  return frames;
}

export function isAnimated(kind: FileKind, bytes: Uint8Array): boolean {
  if (kind === 'webp') {
    const isExtended = String.fromCharCode(...bytes.subarray(12, 16)) === 'VP8X';
    return isExtended && ((bytes[20] ?? 0) & 0b10) !== 0;
  }
  return kind === 'gif' && countGifFrames(bytes) > 1;
}

export function renamed(name: string, extension: string, suffix = ''): string {
  const base = name.replace(/\.[^./\\]+$/, '') || 'file';
  return `${base}${suffix}.${extension}`;
}

/** Makes names unique, so files with the same name do not overwrite each other in a zip. */
export function uniqueNames(names: string[]): string[] {
  const taken = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf('.');
    const [base, extension] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
    let candidate = name;
    for (let n = 2; taken.has(candidate.toLowerCase()); n++)
      candidate = `${base} (${n})${extension}`;
    taken.add(candidate.toLowerCase());
    return candidate;
  });
}

const units = ['B', 'KB', 'MB', 'GB'];

/** Decimal units, because upload forms usually mean 1 MB = 1,000,000 bytes or more. */
export function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 999.5 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: digits })} ${units[unit]}`;
}
