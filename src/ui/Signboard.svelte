<script lang="ts">
// Static markup; the script block gives TypeScript a typed module.
</script>

<header>
  <div class="inner">
    <h1>Lempar</h1>
    <p>Kecilin, ubah, atau gabung gambar dan PDF. <strong>Filenya nggak keluar dari perangkat kamu.</strong></p>
  </div>
</header>

<style>
  header {
    background: var(--sign);
    color: var(--on-sign);
    border-bottom: 0.5rem solid var(--hvs-yellow);
  }

  .inner {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-2) var(--space-5);
    max-width: 68rem;
    margin: 0 auto;
    padding: var(--space-4) var(--space-4) var(--space-3);
  }

  h1 {
    font-size: clamp(3.25rem, 16vw, 5.5rem);
    font-weight: 900;
    font-stretch: 62%;
    line-height: 0.85;
    text-transform: uppercase;
  }

  p {
    max-width: 22rem;
    font-size: 1.05rem;
    line-height: 1.3;
  }

  strong {
    display: inline-block;
    color: var(--hvs-yellow);
  }
</style>
