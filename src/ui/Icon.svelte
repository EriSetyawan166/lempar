<script lang="ts" module>
const paths = {
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  add: 'M12 5v14M5 12h14',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  link: 'M10 14l4-4M9 8l2-2a4.2 4.2 0 016 6l-2 2M15 16l-2 2a4.2 4.2 0 01-6-6l2-2',
  go: 'M4 12h15M13 6l6 6-6 6',
  page: 'M6 3h8l4 4v14H6zM14 3v4h4',
};

export type IconName = keyof typeof paths;
</script>

<script lang="ts">
  let { name }: { name: IconName } = $props();
</script>

<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
  <path d={paths[name]} />
</svg>

<style>
  svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.25;
    stroke-linecap: square;
  }
</style>
