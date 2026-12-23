import { describe, expect, it } from 'vitest';
import {
  parseRecipe,
  parseSize,
  type Recipe,
  serializeRecipe,
  suggestGoals,
} from '../src/lib/recipe';

describe('recipe links', () => {
  it.each<Recipe>([
    { to: 'webp', maxWidth: 1200, maxBytes: 500_000, quality: 80 },
    { to: 'asal', maxBytes: 1_500_000 },
    { to: 'asal', maxBytes: 1_000_000_000 },
    { to: 'pdf' },
  ])('survives a round trip: %o', (recipe) => {
    expect(parseRecipe(serializeRecipe(recipe))).toEqual(recipe);
  });

  it('ignores links without a known target', () => {
    expect(parseRecipe('')).toBeNull();
    expect(parseRecipe('?ke=exe')).toBeNull();
  });

  it('drops values that are out of range or not numbers', () => {
    expect(parseRecipe('?ke=jpg&lebar=-5&maks=banyak&mutu=900')).toEqual({ to: 'jpg' });
    expect(parseRecipe('?ke=jpg&lebar=1e9&mutu=0')).toEqual({ to: 'jpg' });
  });
});

describe('parseSize', () => {
  it.each([
    ['500kb', 500_000],
    ['2MB', 2_000_000],
    ['1,5 mb', 1_500_000],
    ['0.2mb', 200_000],
  ])('reads %s', (text, bytes) => expect(parseSize(text)).toBe(bytes));

  it.each(['', '500', '0kb', '-1mb', '99999mb'])('rejects "%s"', (text) =>
    expect(parseSize(text)).toBeUndefined(),
  );
});

describe('suggestGoals', () => {
  const ids = (...kinds: Parameters<typeof suggestGoals>[0]) =>
    suggestGoals(kinds).map((goal) => goal.id);

  it('puts JPG first for iPhone photos', () => {
    expect(ids('heic', 'jpg')).toEqual(['jpg', 'web', 'limit', 'merge']);
  });
  it('offers page images, not merging, for a single PDF', () => {
    expect(ids('pdf')).toEqual(['limit', 'pages']);
  });
  it('offers merging for mixed files', () => expect(ids('pdf', 'png')).toContain('merge'));
  it('offers nothing for unknown files', () => expect(ids('unknown')).toEqual([]));
});
