<script lang="ts">
  // Scelta della palette (Altro → Aspetto). Ogni anteprima ha data-palette: tokens.css le dà i colori
  // di quella palette nel tema in uso, quindi mostra il riquadro del saldo, un'azione rapida e il +.
  import Icon from './Icon.svelte'
  import { theme } from '../lib/theme.svelte'
  import { DEVICE_PALETTE, PALETTES } from '../lib/theme'

  const options = [...PALETTES, { id: DEVICE_PALETTE, name: 'Dal dispositivo' }] as const
  /** L'anteprima «Dal dispositivo» ha i colori calcolati, non un blocco di tokens.css. */
  const deviceStyle = $derived(Object.entries(theme.device[theme.current]).map(([k, v]) => `${k}:${v}`).join(';'))
</script>

<div class="grid" role="radiogroup" aria-label="Colori">
  {#each options as p (p.id)}
    {@const selected = theme.palette === p.id}
    <button
      type="button"
      role="radio"
      class="pal"
      class:selected
      aria-checked={selected}
      data-palette={p.id}
      style={p.id === DEVICE_PALETTE ? deviceStyle : undefined}
      onclick={() => theme.setPalette(p.id)}
    >
      <span class="preview" aria-hidden="true">
        <span class="box num">+585 €</span>
        <span class="dot soft"><Icon name="arrow-up-right" size={16} /></span>
        <span class="dot fab"><Icon name="plus" size={16} stroke={2.4} /></span>
      </span>
      <span class="name">
        {p.name}
        {#if selected}<span class="check"><Icon name="check" size={16} stroke={2.6} /></span>{/if}
      </span>
    </button>
  {/each}
</div>

{#if theme.palette === DEVICE_PALETTE}
  <div class="device">
    {#if theme.follows}
      <p>Statera segue il colore principale del dispositivo: se lo cambi nelle impostazioni, cambia anche qui.</p>
    {:else}
      <p>
        Questo browser non comunica alle app web il colore del dispositivo. Scegli qui lo stesso colore: Statera ne
        ricava la versione chiara e quella scura.
      </p>
      <label class="seed">
        <input type="color" value={theme.seed ?? '#535aa6'} oninput={(e) => theme.setSeed(e.currentTarget.value)} />
        <span>Colore primario</span>
      </label>
    {/if}
  </div>
{/if}

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  @media (min-width: 600px) {
    .grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  .pal {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  /* Bordo nel colore principale della palette stessa */
  .pal.selected {
    border-color: var(--color-primary);
    box-shadow: 0 0 0 1px var(--color-primary);
  }

  .preview {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-2);
    border-radius: var(--radius-md);
    background: var(--color-bg);
  }

  .box {
    display: flex;
    align-items: center;
    height: var(--size-cat-s);
    padding: 0 var(--space-2);
    border-radius: var(--radius-xs);
    background: var(--color-primary);
    color: var(--color-on-primary);
    font-size: var(--text-xs);
    font-weight: 800;
    white-space: nowrap;
    overflow: hidden;
  }

  .dot {
    display: grid;
    place-items: center;
    width: var(--size-cat-s);
    height: var(--size-cat-s);
    border-radius: var(--radius-full);
  }

  .soft {
    background: var(--color-accent-soft);
    color: var(--color-accent);
  }

  .fab {
    background: var(--color-fab);
    color: var(--color-on-fab);
  }

  .name {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-1);
    padding: 0 var(--space-1);
    font-size: var(--text-sm);
    font-weight: 700;
    line-height: var(--leading-compact);
  }

  .device {
    margin-top: var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .seed {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--size-touch);
    margin-top: var(--space-2);
    color: var(--color-text);
    font-weight: 700;
    cursor: pointer;
  }

  .seed input {
    width: var(--size-row);
    height: var(--size-touch);
    padding: var(--space-1);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface);
    cursor: pointer;
  }

  .check {
    flex: none;
    color: var(--color-primary);
  }
</style>
