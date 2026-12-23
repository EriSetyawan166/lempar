<script lang="ts">
import { suggestGoals } from '../lib/recipe';
import CustomForm from './CustomForm.svelte';
import { goalCopy } from './copy';
import Icon from './Icon.svelte';
import LimitPicker from './LimitPicker.svelte';
import { session } from './session.svelte';

const kinds = $derived(session.known.map((item) => item.kind));
const goals = $derived(suggestGoals(kinds));
</script>

<section class="board" aria-labelledby="services-title">
  <h2 id="services-title">Mau diapain?</h2>
  {#if goals.length === 0}
    <p>Belum ada berkas yang bisa dibaca. Tambah gambar atau PDF dulu.</p>
  {:else}
    <ul>
      {#each goals as goal (goal.id)}
        <li>
          {#if goal.id === 'limit'}
            <LimitPicker />
          {:else}
            {@const copy = goalCopy(goal, kinds)}
            <button type="button" class="service" aria-disabled={session.running}
              onclick={() => session.run(goal.recipe)}>
              <span><strong>{copy.title}</strong><small>{copy.detail}</small></span>
              <Icon name="go" />
            </button>
          {/if}
        </li>
      {/each}
    </ul>
    <CustomForm />
  {/if}
</section>

<style>
  .board {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--hvs-yellow);
    border-radius: var(--radius);
    box-shadow: var(--paper-shadow);
  }

  li {
    padding: var(--space-3) 0;
    border-top: var(--rule);
  }

  .service {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--tap);
    padding: var(--space-1);
    border: 0;
    border-radius: var(--radius);
    background: none;
    text-align: left;
  }

  .service:hover {
    background: var(--sheet);
  }

  .service[aria-disabled='true'] {
    opacity: 0.45;
    cursor: not-allowed;
  }

  strong {
    display: block;
    font-size: 1.3rem;
    font-weight: 850;
    font-stretch: 75%;
    line-height: 1.15;
  }

  small {
    font-size: 0.875rem;
  }
</style>
