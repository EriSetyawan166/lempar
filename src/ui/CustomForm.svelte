<script lang="ts">
import { parseSize, type Recipe, type Target, targets } from '../lib/recipe';
import { targetLabels } from './copy';
import { session } from './session.svelte';

let to = $state<Target>('asal');
let width = $state('');
let maxMb = $state('');
let autoQuality = $state(true);
let quality = $state(80);

const isMerge = $derived(to === 'pdf');
const maxBytes = $derived(maxMb.trim() ? parseSize(`${maxMb}MB`) : undefined);
const badSize = $derived(Boolean(maxMb.trim()) && !(maxBytes && maxBytes <= 999_000_000));
const maxWidth = $derived(Number(width));
const badWidth = $derived(
  Boolean(width.trim()) && !(Number.isInteger(maxWidth) && maxWidth >= 16 && maxWidth <= 16_384),
);
const hasQuality = $derived(to !== 'png' && to !== 'pdf' && !maxMb.trim());
const invalid = $derived(badSize || (!isMerge && badWidth));

function submit(event: SubmitEvent) {
  event.preventDefault();
  if (invalid) return;
  const recipe: Recipe = { to };
  if (!isMerge && width.trim()) recipe.maxWidth = maxWidth;
  if (maxBytes) recipe.maxBytes = maxBytes;
  if (hasQuality && !autoQuality) recipe.quality = quality;
  session.run(recipe);
}
</script>

<details>
  <summary>Atur sendiri</summary>
  <form onsubmit={submit}>
    <label>
      Format hasil
      <select class="field" bind:value={to}>
        {#each targets as target (target)}
          <option value={target}>{targetLabels[target]}</option>
        {/each}
      </select>
    </label>

    {#if !isMerge}
      <label>
        Lebar paling besar (px)
        <input class="field" type="text" inputmode="numeric" bind:value={width}
          placeholder="Boleh kosong" aria-invalid={badWidth} />
        <small class:bad={badWidth}>16 sampai 16384. Gambar yang lebih kecil dibiarin.</small>
      </label>
    {/if}

    <label>
      Ukuran paling besar (MB)
      <input class="field" type="text" inputmode="decimal" bind:value={maxMb}
        placeholder="Tanpa batas" aria-invalid={badSize} />
      <small class:bad={badSize}>Misalnya 0,5 buat 500 KB.</small>
    </label>

    {#if hasQuality}
      <div class="quality">
        <label class="check">
          <input type="checkbox" bind:checked={autoQuality} /> Kualitas otomatis
        </label>
        {#if !autoQuality}
          <label class="range">
            <input type="range" min="1" max="100" bind:value={quality} aria-label="Kualitas" />
            <output>{quality}</output>
          </label>
        {/if}
      </div>
    {:else}
      <small>
        {to === 'png'
          ? 'PNG nggak punya setelan kualitas.'
          : isMerge
            ? 'Lebar dan kualitas nggak ngaruh kalau digabung jadi PDF.'
            : 'Kualitasnya ngikutin batas ukuran.'}
      </small>
    {/if}

    <small>Buat PDF yang formatnya tetap, cuma batas ukuran yang ngaruh.</small>
    <button type="submit" class="btn btn-solid" aria-disabled={invalid || session.running}>
      Mulai
    </button>
  </form>
</details>

<style>
  summary {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap);
    font-weight: 750;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  form,
  label {
    display: grid;
    gap: var(--space-1);
  }

  form {
    gap: var(--space-4);
    padding-top: var(--space-2);
  }

  label {
    font-weight: 700;
  }

  small {
    font-size: 0.875rem;
    font-weight: 400;
  }

  .bad {
    color: var(--stamp);
    font-weight: 700;
  }

  .check,
  .range {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--tap);
  }

  .check input {
    width: 1.25rem;
    height: 1.25rem;
  }

  .range input {
    flex: 1;
    min-width: 0;
    height: var(--tap);
  }
</style>
