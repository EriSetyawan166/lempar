<script lang="ts">
import { formatBytes } from '../lib/files';
import { parseSize } from '../lib/recipe';
import Icon from './Icon.svelte';
import { session } from './session.svelte';

const presets = [200_000, 500_000, 1_000_000, 2_000_000];
const initial = session.limit;

let choice = $state(presets.includes(initial) ? String(initial) : 'custom');
let amount = $state(String(initial >= 1_000_000 ? initial / 1_000_000 : initial / 1_000));
let unit = $state(initial >= 1_000_000 ? 'MB' : 'KB');

const bytes = $derived(choice === 'custom' ? parseSize(`${amount}${unit}`) : Number(choice));
// Above this a shared link could no longer carry the number.
const limit = $derived(bytes && bytes <= 999_000_000 ? bytes : undefined);

function submit(event: SubmitEvent) {
  event.preventDefault();
  if (!limit) return;
  session.limit = limit;
  session.run({ to: 'asal', maxBytes: limit });
}
</script>

<form onsubmit={submit}>
  <fieldset>
    <legend>Ukuran maksimum per file</legend>
    <div class="chips">
      {#each presets as preset (preset)}
        <label>
          <input type="radio" bind:group={choice} value={String(preset)} />
          <span>{formatBytes(preset)}</span>
        </label>
      {/each}
      <label>
        <input type="radio" bind:group={choice} value="custom" />
        <span>Ukuran lain</span>
      </label>
    </div>
  </fieldset>

  {#if choice === 'custom'}
    <div class="custom">
      <input class="field" type="text" inputmode="decimal" bind:value={amount}
        aria-label="Batas ukuran" aria-invalid={!limit} aria-describedby="limit-hint" />
      <select class="field" bind:value={unit} aria-label="Satuan">
        <option>KB</option>
        <option>MB</option>
      </select>
    </div>
    <p id="limit-hint" class:bad={!limit}>Masukkan 1 KB sampai 999 MB, misalnya 1,5 MB.</p>
  {/if}

  <button type="submit" class="btn btn-solid" aria-disabled={!limit || session.running}>
    <span>{limit ? `Kompres hingga ${formatBytes(limit)}` : 'Masukkan ukuran'}</span>
    <Icon name="go" />
  </button>
</form>

<style>
  form {
    display: grid;
    gap: var(--space-3);
  }

  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-bottom: var(--space-2);
    padding: 0;
    font-weight: 750;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  label {
    position: relative;
  }

  input[type='radio'] {
    position: absolute;
    opacity: 0;
  }

  label span {
    display: grid;
    place-items: center;
    min-height: var(--tap);
    padding: 0 var(--space-3);
    border: var(--rule);
    border-radius: 2rem;
    background: var(--sheet);
    font-variant-numeric: tabular-nums;
    font-weight: 700;
  }

  input:checked + span {
    background: var(--ink);
    color: var(--sheet);
  }

  input:focus-visible + span {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .custom {
    display: flex;
    gap: var(--space-2);
  }

  .custom input {
    flex: 1;
  }

  p {
    font-size: 0.875rem;
  }

  .bad {
    color: var(--stamp);
    font-weight: 700;
  }

  button {
    justify-content: space-between;
    min-height: 3.5rem;
    font-size: 1.2rem;
  }
</style>
