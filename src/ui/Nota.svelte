<script lang="ts">
import { serializeRecipe } from '../lib/recipe';
import { describeRecipe } from './copy';
import Icon from './Icon.svelte';
import NotaLine from './NotaLine.svelte';
import Stamp from './Stamp.svelte';
import { session } from './session.svelte';

let copied = $state<'no' | 'yes' | 'failed'>('no');
let zipping = $state(false);
let zipError = $state(false);

const outputs = $derived(session.jobs.flatMap((job) => job.outputs));
const succeeded = $derived(session.jobs.filter((job) => job.status === 'done').length);
const link = $derived(
  session.recipe ? `${location.origin}${location.pathname}${serializeRecipe(session.recipe)}` : '',
);

/** Brings a fresh receipt into view; on a phone it starts below the fold. */
function reveal(node: HTMLElement) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  node.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  node.focus({ preventScroll: true });
}

async function copy() {
  try {
    await navigator.clipboard.writeText(link);
    copied = 'yes';
    session.notice = 'Link pengaturan disalin.';
  } catch {
    copied = 'failed';
  }
}

async function saveAll() {
  if (zipping) return;
  zipping = true;
  zipError = false;
  try {
    const { saveBlob, zipOutputs } = await import('../lib/download');
    saveBlob(await zipOutputs(outputs), 'lempar.zip');
  } catch (error) {
    console.error(error);
    zipError = true;
  } finally {
    zipping = false;
  }
}
</script>

{#if session.recipe}
  <section class="nota" aria-labelledby="nota-title" tabindex="-1" use:reveal>
    <header>
      <div>
        <h2 id="nota-title">{session.running ? 'Sedang diproses' : 'Hasil'}</h2>
        <p>{describeRecipe(session.recipe)}</p>
      </div>
      {#if !session.running && succeeded > 0}
        <Stamp text={succeeded === session.jobs.length ? 'SELESAI' : 'SEBAGIAN'} />
      {/if}
    </header>

    {#if session.problem}
      <p class="error" role="alert">{session.problem}</p>
    {/if}

    <ul>
      {#each session.jobs as job (job.id)}
        <NotaLine {job} />
      {/each}
    </ul>

    <div class="actions">
      {#if session.running}
        <p>{session.finished.length} dari {session.jobs.length} selesai</p>
        <button type="button" class="btn" onclick={() => session.cancel()}>
          <Icon name="close" /> Batalkan
        </button>
      {:else}
        {#if outputs.length > 1}
          <button type="button" class="btn btn-solid" aria-disabled={zipping} onclick={saveAll}>
            <Icon name="download" />
            {zipping ? 'Membuat ZIP...' : 'Unduh semua (ZIP)'}
          </button>
        {/if}
        <button type="button" class="btn" onclick={copy}>
          <Icon name="link" />
          {copied === 'yes' ? 'Link disalin' : 'Salin link pengaturan'}
        </button>
      {/if}
    </div>
    {#if zipError}
      <p class="error" role="alert">File ZIP gagal dibuat. Unduh hasilnya satu per satu.</p>
    {/if}
    {#if copied === 'failed'}
      <label>
        Link tidak bisa disalin otomatis. Salin dari sini:
        <input class="field" readonly value={link} onfocus={(e) => e.currentTarget.select()} />
      </label>
    {/if}
  </section>
{/if}

<style>
  .nota {
    --tooth: 1rem;
    min-width: 0;
    padding: var(--space-5) var(--space-4);
    background: var(--hvs-pink);
    scroll-margin: var(--space-4);
    /* Perforated top and bottom, torn from the receipt book. */
    mask:
      radial-gradient(circle at 50% 0, #0000 0.34rem, #000 0.36rem) 0 0 / var(--tooth) 51% repeat-x,
      radial-gradient(circle at 50% 100%, #0000 0.34rem, #000 0.36rem) 0 100% / var(--tooth) 51%
        repeat-x;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 4.5rem;
    padding-bottom: var(--space-3);
    border-bottom: var(--rule);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-4);
  }

  .error {
    margin-top: var(--space-2);
    color: var(--stamp);
    font-weight: 700;
  }

  label {
    display: grid;
    gap: var(--space-1);
    margin-top: var(--space-3);
  }
</style>
