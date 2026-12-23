<script lang="ts">
import { describeRecipe } from './copy';
import { session } from './session.svelte';
</script>

{#if session.linked}
  <aside aria-label="Resep dari link">
    <p>
      <strong>Link ini bawa resep:</strong>
      {describeRecipe(session.linked)}. Berkas yang kamu taruh langsung dikerjakan.
    </p>
    <button type="button" class="btn" onclick={() => session.dropLinked()}>Batalkan resep</button>
  </aside>
{/if}

<style>
  aside {
    display: flex;
    grid-column: 1 / -1;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    background: var(--hvs-green);
    border: var(--rule);
    border-radius: var(--radius);
  }

  p {
    flex: 1 1 14rem;
  }
</style>
