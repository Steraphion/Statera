<script lang="ts">
  // Una voce di «Personalizza i colori»: riga col colore in uso che, toccata, apre la ruota dei colori.
  import ColorWheel from './ColorWheel.svelte'
  import Icon from './Icon.svelte'
  import { READY_COLORS } from '../lib/dynamicPalette'

  let {
    label,
    hint,
    value,
    auto,
    autoColor,
    used = null,
    ready = true,
    open,
    ontoggle,
    onpick,
  }: {
    label: string
    hint: string
    /** Colore scelto, o null se è automatico. */
    value: string | null
    /** Nome della scelta automatica, es. «Come il principale». */
    auto: string
    autoColor: string
    /** Colore davvero in uso, se Statera ha dovuto adattare quello scelto. */
    used?: string | null
    /** Mostra anche i colori pronti. */
    ready?: boolean
    open: boolean
    ontoggle: () => void
    onpick: (color: string | null) => void
  } = $props()

  const adapted = $derived(value !== null && used !== null && used !== value)
  const current = $derived(value === null ? auto : value.toUpperCase() + (adapted ? ', adattato per leggere' : ''))
</script>

<div class="slot">
  <button type="button" class="row" aria-expanded={open} onclick={ontoggle}>
    <span class="dot" style:background={used ?? value ?? autoColor}></span>
    <span class="text">
      <span class="label">{label}</span>
      <span class="now">{current}</span>
    </span>
    <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} />
  </button>
  {#if open}
    <div class="choices">
      <p>{hint}</p>
      <button type="button" class="auto" class:selected={value === null} aria-pressed={value === null} onclick={() => onpick(null)}>
        <span class="dot" style:background={autoColor}></span>{auto}
      </button>
      <ColorWheel {label} value={value ?? autoColor} {onpick} />
      {#if ready}
        <div class="grid" role="radiogroup" aria-label="{label}: colori pronti">
          {#each READY_COLORS as r (r.name)}
            <button
              type="button"
              role="radio"
              class="swatch"
              class:selected={value === r.color}
              aria-checked={value === r.color}
              aria-label={r.name}
              title={r.name}
              style:background={r.color}
              onclick={() => onpick(r.color)}
            ></button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .slot + :global(.slot) {
    border-top: 1px solid var(--color-border);
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--size-row);
    padding: var(--space-2) 0;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
  }

  .label {
    font-weight: 700;
  }

  .now,
  p {
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }

  .dot {
    flex: none;
    width: var(--size-cat-s);
    height: var(--size-cat-s);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-full);
  }

  .choices {
    padding-bottom: var(--space-4);
  }

  .auto {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--size-touch);
    margin: var(--space-3) 0;
    padding: 0 var(--space-4) 0 var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-full);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  .auto.selected {
    border-color: var(--color-primary);
    box-shadow: 0 0 0 1px var(--color-primary);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-2);
    max-width: calc(6 * var(--size-touch) + 5 * var(--space-2));
  }

  .swatch {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    max-width: var(--size-touch);
    aspect-ratio: 1;
    padding: 0;
    justify-self: center;
    border: 3px solid transparent;
    border-radius: var(--radius-full);
    box-shadow: inset 0 0 0 var(--focus-width) var(--color-surface);
    cursor: pointer;
  }

  .swatch.selected {
    border-color: var(--color-text);
  }
</style>
