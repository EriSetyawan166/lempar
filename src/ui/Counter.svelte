<script lang="ts">
import FilePicker from './FilePicker.svelte';

const services = [
  ['Kecilin buat web', 'WebP, lebar 1920 px'],
  ['Maksimal 2 MB', 'atau batas lain'],
  ['Foto iPhone jadi JPG', 'dari HEIC'],
  ['Gabung jadi satu PDF', 'foto dan PDF'],
  ['PDF jadi gambar', 'per halaman'],
  ['Atur sendiri', 'format, lebar, mutu'],
];
</script>

<section class="window sheet" aria-labelledby="counter-title">
  <svg viewBox="0 0 160 90" width="160" height="90" aria-hidden="true">
    <path class="trail" d="M6 82C24 38 58 18 92 22" />
    <g transform="rotate(14 121 40)">
      <path class="paper" d="M100 12h30l12 12v46h-42z" />
      <path d="M130 12v12h12M108 36h24M108 46h24M108 56h15" />
    </g>
  </svg>
  <h2 id="counter-title">Taruh berkasnya di sini</h2>
  <p>Seret ke halaman ini, tempel pakai Ctrl+V, atau pilih dari perangkat.</p>
  <FilePicker label="Pilih berkas" solid />
  <p class="formats">JPG, PNG, WebP, AVIF, GIF, BMP, SVG, HEIC, dan PDF</p>
</section>

<section class="board" aria-labelledby="board-title">
  <h2 id="board-title">Yang bisa dikerjakan</h2>
  <ul>
    {#each services as [name, detail] (name)}
      <li><span>{name}</span><i></i><span class="detail">{detail}</span></li>
    {/each}
  </ul>
  <p>Berkasmu dibaca dan diolah di browser ini. Nggak dikirim ke server mana pun.</p>
</section>

<style>
  .window {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: var(--space-3);
    padding: var(--space-6) var(--space-4);
    outline: 2px dashed var(--sign);
    outline-offset: -0.75rem;
    text-align: center;
  }

  h2 {
    font-size: clamp(2rem, 8vw, 2.75rem);
  }

  svg {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.5;
    stroke-linejoin: round;
  }

  .paper {
    fill: var(--hvs-yellow);
  }

  .trail {
    stroke: var(--sign);
    stroke-dasharray: 7 7;
  }

  .formats {
    color: var(--ink-soft);
    font-size: 0.875rem;
  }

  .board {
    display: grid;
    align-content: start;
    gap: var(--space-3);
    padding: var(--space-5) var(--space-4);
    background: var(--hvs-yellow);
    border-radius: var(--radius);
    box-shadow: var(--paper-shadow);
  }

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-2);
    padding: var(--space-2) 0;
  }

  li span:first-child {
    font-weight: 750;
  }

  i {
    flex: 1;
    min-width: 1rem;
    border-bottom: 2px dotted var(--ink);
  }

  .detail {
    font-size: 0.9rem;
  }
</style>
