import type { Note } from '../lib/engine';
import type { ErrorCode } from '../lib/errors';
import { type FileKind, formatBytes } from '../lib/files';
import type { Goal, Recipe, Target } from '../lib/recipe';

export const targetLabels: Record<Target, string> = {
  asal: 'Format asli',
  webp: 'WebP',
  jpg: 'JPG',
  png: 'PNG',
  avif: 'AVIF',
  pdf: 'Satu PDF',
};

export const noteText: Record<Note, string> = {
  'limit-missed': 'Batas ukuran tidak tercapai. Ini ukuran terkecil yang bisa dihasilkan.',
  'animation-lost': 'Animasi tidak didukung. Hanya gambar pertama yang disimpan.',
  'resized-to-fit': 'Resolusi diturunkan untuk memenuhi batas ukuran.',
  'kept-original': 'File asli sudah sesuai, jadi tidak diubah.',
  'nothing-to-shrink': 'PDF ini tidak berisi foto yang bisa dikompres.',
};

export const errorText: Record<ErrorCode, string> = {
  unsupported:
    'Format tidak didukung. Gunakan JPG, PNG, WebP, AVIF, GIF, BMP, SVG, HEIC, atau PDF.',
  damaged: 'File rusak atau tidak lengkap. Coba dengan salinan lain.',
  encrypted: 'PDF dilindungi kata sandi. Hapus kata sandinya, lalu coba lagi.',
  'too-large': 'Resolusi gambar terlalu besar. Turunkan resolusinya, lalu coba lagi.',
  cancelled: 'Dibatalkan.',
  failed: 'File gagal diproses. Muat ulang halaman, lalu coba lagi dengan file ini saja.',
};

export interface GoalCopy {
  title: string;
  detail: string;
}

/** Wording for every goal except the size limit, which has its own control. */
export function goalCopy(goal: Goal, kinds: FileKind[]): GoalCopy {
  const onlyHeic = kinds.every((kind) => kind === 'heic');
  switch (goal.id) {
    case 'jpg':
      return {
        title: 'Konversi ke JPG',
        detail: onlyHeic
          ? 'Agar foto iPhone bisa dibuka di semua perangkat'
          : 'Berlaku untuk semua gambar',
      };
    case 'web':
      return { title: 'Kompres untuk web', detail: 'WebP, lebar maks. 1920 px' };
    case 'merge':
      return kinds.length > 1
        ? { title: 'Gabungkan ke PDF', detail: 'Sesuai urutan file' }
        : { title: 'Konversi ke PDF', detail: 'Halaman ukuran A4' };
    case 'pages':
      return { title: 'Konversi ke JPG', detail: 'Satu gambar per halaman' };
    case 'limit':
      return { title: 'Batas ukuran', detail: 'Format tetap sama' };
  }
}

export function describeRecipe({ to, maxWidth, maxBytes, quality }: Recipe): string {
  const parts = [targetLabels[to]];
  if (maxWidth) parts.push(`lebar maks. ${maxWidth} px`);
  if (maxBytes) parts.push(`ukuran maks. ${formatBytes(maxBytes)}`);
  if (quality) parts.push(`kualitas ${quality}`);
  return parts.join(', ');
}

/** How a result compares to its source, in words. */
export function sizeChange(before: number, after: number): string {
  const percent = Math.round((Math.abs(before - after) / Math.max(before, 1)) * 100);
  if (percent === 0) return 'ukuran sama';
  return after < before ? `hemat ${percent}%` : `lebih besar ${percent}%`;
}
