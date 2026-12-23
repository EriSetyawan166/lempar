<script lang="ts">
import Icon from './Icon.svelte';
import { session } from './session.svelte';

let { label, solid = false }: { label: string; solid?: boolean } = $props();
let input: HTMLInputElement;

function pick() {
  session.add(input.files ?? []);
  // Allows picking the same file again after it was removed.
  input.value = '';
}
</script>

<button type="button" class="btn" class:btn-solid={solid} aria-disabled={session.running}
  onclick={() => !session.running && input.click()}>
  <Icon name="add" />
  {label}
</button>
<input bind:this={input} type="file" multiple hidden onchange={pick} />
