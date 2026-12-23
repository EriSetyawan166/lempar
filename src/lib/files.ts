export type FileKind =
  'jpg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp' | 'svg' | 'heic' | 'pdf' | 'unknown';

const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1']);

/** Recognises a file by its contents. Extensions lie, especially after a trip through chat apps. */
export function sniff(bytes: Uint8Array): FileKind {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (ascii(0, 4) === 'GIF8') return 'gif';
  if (ascii(0, 2) === 'BM') return 'bmp';
  if (ascii(4, 8) === 'ftyp') {
    // A generic major brand (mif1) can still be AVIF, so the compatible brands decide.
    const brands = ascii(8, 64);
    if (brands.includes('avif') || brands.includes('avis')) return 'avif';
    if (HEIC_BRANDS.has(ascii(8, 12))) return 'heic';
  }
  // The PDF spec allows junk before the header, within the first 1024 bytes.
  if (ascii(0, 1024).includes('%PDF-')) return 'pdf';
  if (/<svg[\s>]/i.test(new TextDecoder().decode(bytes.subarray(0, 4096)))) return 'svg';
  return 'unknown';
}

export async function detectKind(file: Blob): Promise<FileKind> {
  return sniff(new Uint8Array(await file.slice(0, 4096).arrayBuffer()));
}

export function isAnimated(kind: FileKind, bytes: Uint8Array): boolean {
  if (kind === 'webp') {
    const isExtended = String.fromCharCode(...bytes.subarray(12, 16)) === 'VP8X';
    return isExtended && ((bytes[20] ?? 0) & 0b10) !== 0;
  }
  if (kind !== 'gif') return false;
  let frames = 0;
  // Every frame of an animated GIF starts with a graphic control extension: 21 F9 04.
  for (let i = 0; i < bytes.length - 2; i++) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04 && ++frames > 1) {
      return true;
    }
  }
  return false;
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
