<script lang="ts">
let { text }: { text: string } = $props();
</script>

<svg viewBox="0 0 180 72" width="150" height="60" aria-hidden="true">
  <rect x="3" y="3" width="174" height="66" rx="8" />
  <rect x="10" y="10" width="160" height="52" rx="4" class="inner" />
  <text x="90" y="47" text-anchor="middle" textLength={text.length > 6 ? 140 : undefined}
    lengthAdjust="spacingAndGlyphs">{text}</text>
</svg>

<style>
  svg {
    rotate: -9deg;
    color: var(--stamp);
    animation: thunk 420ms var(--ease-out) both;
    /* Uneven ink, as a worn rubber stamp leaves it. */
    mask-image: repeating-linear-gradient(115deg, #000 0 9px, rgb(0 0 0 / 0.72) 9px 11px);
  }

  rect {
    fill: none;
    stroke: currentColor;
    stroke-width: 5;
  }

  .inner {
    stroke-width: 1.5;
  }

  text {
    fill: currentColor;
    font-size: 34px;
    font-weight: 900;
    font-stretch: 75%;
    letter-spacing: 0.06em;
  }

  @media (prefers-reduced-motion: reduce) {
    svg {
      animation: none;
    }
  }

  @keyframes thunk {
    from {
      scale: 1.9;
      opacity: 0;
    }
  }
</style>
