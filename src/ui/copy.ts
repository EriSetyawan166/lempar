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
  'limit-missed': 'Nggak bisa sekecil itu. Ini ukuran paling kecil yang bisa dicapai.',
  'animation-lost': 'Animasinya hilang, yang kesimpan cuma gambar pertama.',
  'resized-to-fit': 'Resolusinya ikut diturunin biar muat.',
  'kept-original': 'File aslinya udah pas, jadi nggak diubah.',
  'nothing-to-shrink': 'Nggak ada foto yang bisa dikecilin di PDF ini, jadi isinya sama.',
};

export const errorText: Record<ErrorCode, string> = {
  unsupported:
    'Format ini belum bisa dibuka. Yang bisa: JPG, PNG, WebP, AVIF, GIF, BMP, SVG, HEIC, PDF.',
  damaged: 'Filenya rusak atau kepotong. Coba download atau minta kirim ulang.',
  encrypted: 'PDF ini pakai password. Simpan dulu versi tanpa password, baru masukin ke sini.',
  'too-large': 'Gambarnya terlalu besar. Kecilin dulu resolusinya di aplikasi lain.',
  cancelled: 'Dibatalin.',
  failed:
    'Gagal, dan penyebabnya nggak ketahuan. Coba file ini sendirian, atau muat ulang halaman.',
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
        title: 'Foto iPhone jadi JPG',
        detail: onlyHeic ? 'Biar bisa dibuka di mana aja' : 'Semua file di sini ikut jadi JPG',
      };
    case 'web':
      return { title: 'Kecilin buat web', detail: 'Jadi WebP, lebar paling besar 1920 px' };
    case 'merge':
      return kinds.length > 1
        ? { title: 'Gabung jadi satu PDF', detail: 'Urutannya sesuai daftar file' }
        : { title: 'Jadiin PDF', detail: 'Gambarnya ditaruh di halaman A4' };
    case 'pages':
      return { title: 'Tiap halaman jadi JPG', detail: 'Satu gambar per halaman' };
    case 'limit':
      return { title: 'Batas ukuran', detail: 'Format tetap sama' };
  }
}

export function describeRecipe({ to, maxWidth, maxBytes, quality }: Recipe): string {
  const parts = [
    to === 'asal' ? 'format tetap' : `jadi ${to === 'pdf' ? 'satu PDF' : targetLabels[to]}`,
  ];
  if (maxWidth) parts.push(`lebar maks. ${maxWidth} px`);
  if (maxBytes) parts.push(`paling besar ${formatBytes(maxBytes)}`);
  if (quality) parts.push(`kualitas ${quality}`);
  return parts.join(', ');
}

/** How a result compares to its source, in words. */
export function sizeChange(before: number, after: number): string {
  const percent = Math.round((Math.abs(before - after) / Math.max(before, 1)) * 100);
  if (percent === 0) return 'sama besar';
  return after < before ? `hemat ${percent}%` : `lebih besar ${percent}%`;
}
