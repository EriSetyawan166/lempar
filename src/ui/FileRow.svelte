<script lang="ts">
import { tick } from 'svelte';
import { formatBytes } from '../lib/files';
import Icon from './Icon.svelte';
import { type Item, session } from './session.svelte';

let { item, index }: { item: Item; index: number } = $props();

let broken = $state(false);
const first = $derived(index === 0);
const last = $derived(index === session.items.length - 1);

async function move(step: -1 | 1, button: HTMLButtonElement) {
  if (session.running || (step < 0 ? first : last)) return;
  session.move(item.id, step);
  await tick();
  // Moving a list item in the DOM drops focus; put it back.
  button.focus();
}

async function remove(button: HTMLButtonElement) {
  if (session.running) return;
  const list = button.closest('ol');
  session.remove(item.id);
  await tick();
  const rows = list?.querySelectorAll<HTMLButtonElement>('[data-remove]');
  rows?.[Math.min(index, rows.length - 1)]?.focus();
}
</script>

<li class:unknown={item.kind === 'unknown'}>
  <div class="thumb">
    {#if item.thumb && !broken}
      <img src={item.thumb} alt="" loading="lazy" onerror={() => (broken = true)} />
    {:else}
      <span>{item.kind === 'unknown' ? '?' : item.kind.toUpperCase()}</span>
    {/if}
  </div>
  <div class="info">
    <p class="name">{item.file.name}</p>
    <p class="meta">
      {#if item.kind === 'unknown'}
        Format ini nggak bisa dibuka, jadi dilewatin
      {:else}
        {item.kind.toUpperCase()}, {formatBytes(item.file.size)}
      {/if}
    </p>
  </div>
  <div class="actions">
    <button type="button" class="btn btn-icon" aria-label="Naikkan {item.file.name}"
      aria-disabled={first || session.running} onclick={(e) => move(-1, e.currentTarget)}>
      <Icon name="up" />
    </button>
    <button type="button" class="btn btn-icon" aria-label="Turunkan {item.file.name}"
      aria-disabled={last || session.running} onclick={(e) => move(1, e.currentTarget)}>
      <Icon name="down" />
    </button>
    <button type="button" class="btn btn-icon" data-remove aria-label="Hapus {item.file.name}"
      aria-disabled={session.running} onclick={(e) => remove(e.currentTarget)}>
      <Icon name="close" />
    </button>
  </div>
</li>

<style>
  li {
    display: grid;
    grid-template-columns: 3rem minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2) var(--space-3);
    padding: var(--space-3) 0;
    border-bottom: var(--hairline);
  }

  .thumb {
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3.5rem;
    overflow: hidden;
    background: var(--hvs-blue);
    border: 1px solid var(--ink);
    font-size: 0.75rem;
    font-weight: 800;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .name {
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .meta {
    color: var(--ink-soft);
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
  }

  .unknown .thumb {
    background: var(--hvs-pink);
  }

  .unknown .meta {
    color: var(--stamp);
    font-weight: 700;
  }

  .actions {
    display: flex;
    grid-column: 1 / -1;
    justify-content: end;
    gap: var(--space-2);
  }

  .actions .btn {
    border-width: 1px;
  }

  @media (min-width: 30rem) {
    li {
      grid-template-columns: 3rem minmax(0, 1fr) auto;
    }

    .actions {
      grid-column: auto;
    }
  }
</style>
