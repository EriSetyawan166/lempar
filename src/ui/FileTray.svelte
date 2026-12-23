<script lang="ts">
import FilePicker from './FilePicker.svelte';
import FileRow from './FileRow.svelte';
import { session } from './session.svelte';
</script>

<section class="sheet" aria-labelledby="tray-title">
  <h2 id="tray-title">Di meja: {session.items.length} berkas</h2>
  <ol>
    {#each session.items as item, index (item.id)}
      <FileRow {item} {index} />
    {/each}
  </ol>
  <div class="foot">
    <FilePicker label="Tambah berkas" />
    <button type="button" class="clear" disabled={session.running} onclick={() => session.clear()}>
      Kosongkan meja
    </button>
  </div>
</section>

<style>
  h2 {
    padding-bottom: var(--space-2);
    border-bottom: var(--rule);
  }

  .foot {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-2);
    margin-top: var(--space-4);
  }

  .clear {
    min-height: var(--tap);
    padding: 0;
    border: 0;
    background: none;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
</style>
