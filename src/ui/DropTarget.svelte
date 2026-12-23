<script lang="ts">
import { session } from './session.svelte';

// Drag events fire for every child element, so the depth tells when the pointer really left.
let depth = $state(0);

const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

function enter(event: DragEvent) {
  if (carriesFiles(event)) depth++;
}

function over(event: DragEvent) {
  if (carriesFiles(event)) event.preventDefault();
}

function leave(event: DragEvent) {
  if (carriesFiles(event)) depth = Math.max(0, depth - 1);
}

function drop(event: DragEvent) {
  depth = 0;
  if (!carriesFiles(event)) return;
  event.preventDefault();
  session.add(event.dataTransfer?.files ?? []);
}

function paste(event: ClipboardEvent) {
  const files = event.clipboardData?.files;
  if (!files?.length) return;
  event.preventDefault();
  session.add(files);
}
</script>

<svelte:window ondragenter={enter} ondragover={over} ondragleave={leave} ondrop={drop}
  onpaste={paste} />

{#if depth > 0}
  <div class="veil" aria-hidden="true">
    <p>Lepas di sini</p>
  </div>
{/if}

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 10;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--sign) 92%, transparent);
    color: var(--hvs-yellow);
    pointer-events: none;
  }

  p {
    padding: var(--space-6);
    border: 3px dashed currentColor;
    font-family: var(--font-marker);
    font-size: clamp(2rem, 9vw, 4rem);
    text-align: center;
    rotate: -2deg;
  }
</style>
