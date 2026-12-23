<script lang="ts">
import type { Output } from '../lib/engine';
import { formatBytes } from '../lib/files';
import { errorText, noteText, sizeChange } from './copy';
import Icon from './Icon.svelte';
import type { Job } from './session.svelte';

let { job }: { job: Job } = $props();

const after = $derived(job.outputs.reduce((sum, output) => sum + output.blob.size, 0));
const notes = $derived([...new Set(job.outputs.flatMap((output) => output.notes))]);

async function save(output: Output) {
  const { saveBlob } = await import('../lib/download');
  saveBlob(output.blob, output.name);
}
</script>

{#snippet download(output: Output)}
  <button type="button" class="btn" aria-label="Download {output.name}" onclick={() => save(output)}>
    <Icon name="download" /> Download
  </button>
{/snippet}

<li>
  <p class="name">{job.name}</p>

  {#if job.status === 'waiting'}
    <p class="soft">Nunggu giliran</p>
  {:else if job.status === 'working'}
    <p class="soft">
      {job.total ? `Halaman ${job.page} dari ${job.total}` : 'Lagi diproses'}
    </p>
    <progress max={job.total} value={job.total ? job.page : undefined}
      aria-label="Kemajuan {job.name}"></progress>
  {:else if job.status === 'error'}
    <p class="error">
      {job.culprit && job.culprit !== job.name ? `${job.culprit}: ` : ''}{errorText[job.code ?? 'failed']}
    </p>
  {:else}
    <p class="sizes">
      <span>{formatBytes(job.before)}</span>
      <Icon name="go" />
      <span class="visually-hidden">jadi</span>
      <strong>{formatBytes(after)}</strong>
      <em class:bigger={after > job.before}>{sizeChange(job.before, after)}</em>
    </p>
    {#each notes as note (note)}
      <p class="note">{noteText[note]}</p>
    {/each}
    {#if job.outputs.length === 1 && job.outputs[0]}
      {@const output = job.outputs[0]}
      <div class="result">
        <span>
          {output.name}{output.width ? `, ${output.width} × ${output.height} px` : ''}
        </span>
        {@render download(output)}
      </div>
    {:else}
      <details>
        <summary>{job.outputs.length} file, download satu-satu</summary>
        <ul>
          {#each job.outputs as output (output.name)}
            <li class="result">
              <span>{output.name}, {formatBytes(output.blob.size)}</span>
              {@render download(output)}
            </li>
          {/each}
        </ul>
      </details>
    {/if}
  {/if}
</li>

<style>
  li {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
    padding: var(--space-3) 0;
    border-bottom: var(--hairline);
    overflow-wrap: anywhere;
  }

  .name {
    font-weight: 750;
  }

  .soft,
  .result span {
    color: var(--ink-soft);
    font-size: 0.875rem;
  }

  .sizes {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    font-variant-numeric: tabular-nums;
  }

  strong {
    font-size: 1.5rem;
    font-weight: 850;
    font-stretch: 75%;
  }

  em {
    margin-left: auto;
    color: var(--sign);
    font-family: var(--font-marker);
    font-size: 1.1rem;
    font-style: normal;
  }

  .bigger,
  .error {
    color: var(--stamp);
  }

  .error {
    font-weight: 700;
  }

  .note {
    font-size: 0.9rem;
  }

  .result {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .result span {
    flex: 1 1 10rem;
    min-width: 0;
  }

  summary {
    min-height: var(--tap);
    display: list-item;
    align-content: center;
    font-weight: 700;
  }

  progress {
    width: 100%;
    height: 0.5rem;
  }
</style>
