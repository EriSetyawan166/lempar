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
  'limit-missed':
    'Batasnya nggak kekejar, ini hasil terkecil yang bisa dibuat. Coba batas yang lebih longgar.',
  'animation-lost': 'Animasinya hilang. Yang tersimpan satu gambar diam.',
  'resized-to-fit': 'Ukuran gambarnya ikut diperkecil biar muat.',
  'kept-original': 'Aslinya sudah memenuhi, jadi nggak diutak-atik.',
  'nothing-to-shrink': 'Nggak ada foto di PDF ini yang bisa dipadatkan. Isinya tetap sama.',
};

export const errorText: Record<ErrorCode, string> = {
  unsupported:
    'Format ini belum bisa dibaca. Pakai JPG, PNG, WebP, AVIF, GIF, BMP, SVG, HEIC, atau PDF.',
  damaged: 'Berkasnya rusak atau nggak lengkap. Unduh atau salin ulang aslinya, lalu taruh lagi.',
  encrypted:
    'PDF ini dikunci kata sandi. Simpan salinan tanpa sandi dulu, lalu taruh salinannya di sini.',
  'too-large': 'Kegedean buat perangkat ini. Perkecil resolusinya atau coba di komputer.',
  cancelled: 'Dibatalkan. Pilih layanan lagi kalau mau lanjut.',
  failed: 'Gagal diproses. Coba berkas ini sendirian, atau muat ulang halaman.',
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
        detail: onlyHeic
          ? 'HEIC jadi JPG, bisa dibuka di mana saja'
          : 'Semua berkas di meja ikut jadi JPG',
      };
    case 'web':
      return { title: 'Kecilin buat web', detail: 'WebP, lebar paling besar 1920 px' };
    case 'merge':
      return kinds.length > 1
        ? { title: 'Gabung jadi satu PDF', detail: 'Urutannya ikut susunan di meja' }
        : { title: 'Jadiin PDF', detail: 'Satu berkas PDF' };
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
  if (quality) parts.push(`mutu ${quality}`);
  return parts.join(', ');
}

/** How a result compares to its source, in words. */
export function sizeChange(before: number, after: number): string {
  const percent = Math.round((Math.abs(before - after) / Math.max(before, 1)) * 100);
  if (percent === 0) return 'sama besar';
  return after < before ? `hemat ${percent}%` : `lebih besar ${percent}%`;
}
