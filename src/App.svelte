<script lang="ts">
import './styles/tokens.css';
import './styles/base.css';
import Counter from './ui/Counter.svelte';
import DropTarget from './ui/DropTarget.svelte';
import FileTray from './ui/FileTray.svelte';
import Nota from './ui/Nota.svelte';
import RecipeSlip from './ui/RecipeSlip.svelte';
import ServiceBoard from './ui/ServiceBoard.svelte';
import Signboard from './ui/Signboard.svelte';
import { session } from './ui/session.svelte';
</script>

<DropTarget />
<Signboard />

<main>
  <RecipeSlip />
  {#if session.items.length === 0}
    <Counter />
  {:else}
    <FileTray />
    <div class="side">
      <!-- A new recipe gets a fresh receipt. -->
      {#key session.recipe}
        <Nota />
      {/key}
      <ServiceBoard />
    </div>
  {/if}
</main>

<p class="visually-hidden" role="status">{session.notice}</p>

<footer>
  <p>Berkasmu diolah di perangkat ini dan nggak di-upload.</p>
  <p>Lempar {__APP_VERSION__}</p>
</footer>

<style>
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    gap: var(--space-5);
    max-width: 68rem;
    margin: 0 auto;
    padding: var(--space-5) var(--space-4);
  }

  .side {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-2);
    max-width: 68rem;
    margin: 0 auto;
    padding: var(--space-4);
    border-top: 1px solid var(--counter-edge);
    color: var(--ink-soft);
    font-size: 0.875rem;
  }

  @media (min-width: 52rem) {
    main {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
  }
</style>
