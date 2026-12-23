import type { FileKind } from './files';

export const targets = ['asal', 'webp', 'jpg', 'png', 'avif', 'pdf'] as const;
export type Target = (typeof targets)[number];

/** What to do with the files. `asal` keeps each file's format, `pdf` joins everything into one. */
export interface Recipe {
  to: Target;
  /** Longest allowed width in pixels. Smaller images are never enlarged. */
  maxWidth?: number;
  /** Size limit per result, in bytes. */
  maxBytes?: number;
  /** 1 to 100. Ignored for PNG. */
  quality?: number;
}

export interface Goal {
  id: 'web' | 'limit' | 'jpg' | 'merge' | 'pages';
  recipe: Recipe;
}

const isTarget = (value: string | null): value is Target =>
  (targets as readonly (string | null)[]).includes(value);

function parseInteger(value: string | null, min: number, max: number): number | undefined {
  if (!value || !/^\d{1,9}$/.test(value)) return undefined;
  const number = Number(value);
  return number >= min && number <= max ? number : undefined;
}

/** Reads "500kb", "2mb" or "1,5 MB". */
export function parseSize(value: string | null): number | undefined {
  const match = /^\s*(\d{1,6}(?:[.,]\d{1,3})?)\s*(kb|mb)\s*$/i.exec(value ?? '');
  if (!match?.[1] || !match[2]) return undefined;
  const scale = match[2].toLowerCase() === 'mb' ? 1_000_000 : 1_000;
  const bytes = Math.round(Number(match[1].replace(',', '.')) * scale);
  return bytes >= 1_000 && bytes <= 1_000_000_000 ? bytes : undefined;
}

/** Reads a recipe from a shared link. Links are untrusted, so invalid parts are dropped. */
export function parseRecipe(search: string): Recipe | null {
  const params = new URLSearchParams(search);
  const to = params.get('ke');
  if (!isTarget(to)) return null;

  const recipe: Recipe = { to };
  const maxWidth = parseInteger(params.get('lebar'), 16, 16_384);
  const maxBytes = parseSize(params.get('maks'));
  const quality = parseInteger(params.get('mutu'), 1, 100);
  if (maxWidth) recipe.maxWidth = maxWidth;
  if (maxBytes) recipe.maxBytes = maxBytes;
  if (quality) recipe.quality = quality;
  return recipe;
}

export function serializeRecipe(recipe: Recipe): string {
  const params = new URLSearchParams({ ke: recipe.to });
  if (recipe.maxWidth) params.set('lebar', String(recipe.maxWidth));
  if (recipe.maxBytes) params.set('maks', `${recipe.maxBytes / 1000}kb`);
  if (recipe.quality) params.set('mutu', String(recipe.quality));
  return `?${params}`;
}

/** Picks the goals that make sense for the dropped files, most likely first. */
export function suggestGoals(kinds: FileKind[]): Goal[] {
  const known = kinds.filter((kind) => kind !== 'unknown');
  if (known.length === 0) return [];
  const pdfs = known.filter((kind) => kind === 'pdf').length;
  const images = known.length - pdfs;
  const goals: Goal[] = [];

  if (known.includes('heic')) goals.push({ id: 'jpg', recipe: { to: 'jpg' } });
  if (pdfs === 0) goals.push({ id: 'web', recipe: { to: 'webp', maxWidth: 1920 } });
  goals.push({ id: 'limit', recipe: { to: 'asal', maxBytes: 2_000_000 } });
  if (images > 0 || pdfs > 1) goals.push({ id: 'merge', recipe: { to: 'pdf' } });
  if (images === 0) goals.push({ id: 'pages', recipe: { to: 'jpg' } });
  return goals;
}
