<script lang="ts">
  // «Personalizza i colori» (Altro → Aspetto). Ogni scelta si applica subito; in vista ci sono quelle che
  // cambiano di più, le altre stanno in «Altre regolazioni». I colori li calcola src/lib/dynamicPalette.ts.
  import ColorSlot from './ColorSlot.svelte'
  import Icon from './Icon.svelte'
  import Segmented from './Segmented.svelte'
  import Sheet from './Sheet.svelte'
  import { DEFAULT_CUSTOM, INCOME, paletteFrom, tokensStyle, type CustomColors, type GroundColors, type ThemeName } from '../lib/dynamicPalette'
  import { theme } from '../lib/theme.svelte'

  let { onclose }: { onclose: () => void } = $props()

  type SharedKey = 'primary' | 'fab' | 'accent' | 'income' | 'expense'
  let open = $state<SharedKey | keyof GroundColors | null>(null)
  let more = $state(false)
  /** Tema di cui si stanno scegliendo sfondo, riquadri e testo: all'inizio quello che si vede. */
  let editing = $state<ThemeName>(theme.current)
  /** Scelte di prima del «Ripristina», per poterlo annullare. */
  let before = $state<CustomColors | null>(null)

  const c = $derived(theme.custom)
  const now = $derived(theme.computed[theme.current])
  const edited = $derived(theme.computed[editing])
  const changed = $derived(JSON.stringify(c) !== JSON.stringify(DEFAULT_CUSTOM))

  const GROUNDS = [
    { key: 'bg', token: '--color-bg', label: 'Sfondo', hint: 'Dietro a tutto.' },
    { key: 'surface', token: '--color-surface', label: 'Riquadri', hint: 'Schede, righe e campi.' },
    { key: 'balance', token: '--color-balance', label: 'Riquadro del saldo', hint: 'Il riquadro con la cifra più grande.' },
    { key: 'text', token: '--color-text', label: 'Testo', hint: 'Le scritte principali; quelle secondarie ne prendono una versione più tenue.' },
  ] as const

  /** Colore che la voce avrebbe lasciandola automatica. */
  function automatic(key: keyof GroundColors, token: (typeof GROUNDS)[number]['token']) {
    if (!c[editing][key]) return edited[token]
    return paletteFrom({ ...c, [editing]: { ...c[editing], [key]: null } }, theme.autoPrimary)[editing][token]
  }

  function change(v: Partial<CustomColors>) {
    before = null
    theme.customize(v)
  }

  function reset() {
    const old = { ...c }
    theme.customize(DEFAULT_CUSTOM)
    before = old
  }
</script>

{#snippet slot(key: SharedKey, label: string, hint: string, auto: string, autoColor: string)}
  <ColorSlot
    {label}
    {hint}
    {auto}
    {autoColor}
    value={c[key]}
    open={open === key}
    ontoggle={() => (open = open === key ? null : key)}
    onpick={(v) => change({ [key]: v })}
  />
{/snippet}

<Sheet title="Personalizza i colori" {onclose}>
  <div class="previews" aria-hidden="true">
    {#each [['Chiaro', theme.computed.light], ['Scuro', theme.computed.dark]] as const as [name, tokens] (name)}
      <div class="preview" data-preview={name} style={tokensStyle({ '--color-expense': tokens['--color-text'], ...tokens })}>
        <span class="name">{name}</span>
        <span class="box num">585 €</span>
        <span class="line"><Icon name="arrow-down-left" size={16} /><span class="in num">+50 €</span></span>
        <span class="line"><Icon name="arrow-up-right" size={16} /><span class="out num">−12 €</span></span>
        <span class="fab"><Icon name="plus" size={20} stroke={2.4} /></span>
      </div>
    {/each}
  </div>

  {@render slot(
    'primary',
    'Colore principale',
    theme.seed
      ? 'Pulsanti e voci attive; dà la sfumatura a tutto ciò che è automatico. «Del dispositivo» segue il colore del sistema.'
      : 'Pulsanti e voci attive; dà la sfumatura a tutto ciò che è automatico. Il browser non comunica ancora a Statera il colore del dispositivo: per averlo uguale sceglilo qui.',
    theme.seed ? 'Del dispositivo' : 'Di Statera',
    theme.autoPrimary,
  )}

  <h3>Sfondi, riquadri e testo</h3>
  <Segmented
    label="Tema da modificare"
    bind:value={editing}
    options={[
      { value: 'light', label: 'Nel tema chiaro' },
      { value: 'dark', label: 'Nel tema scuro' },
    ]}
  />
  {#each GROUNDS as g (g.key)}
    <ColorSlot
      label={g.label}
      hint={g.hint}
      auto="Automatico"
      value={c[editing][g.key]}
      autoColor={automatic(g.key, g.token)}
      used={edited[g.token]}
      ready={g.key === 'balance'}
      open={open === g.key}
      ontoggle={() => (open = open === g.key ? null : g.key)}
      onpick={(v) => change({ [editing]: { ...c[editing], [g.key]: v } })}
    />
  {/each}

  <button type="button" class="more" aria-expanded={more} onclick={() => (more = !more)}>
    Altre regolazioni <Icon name={more ? 'chevron-up' : 'chevron-down'} size={20} />
  </button>

  {#if more}
    {@render slot('fab', 'Pulsante +', 'Un colore a contrasto lo fa trovare al volo.', 'Come il principale', now['--color-primary'])}
    {@render slot('accent', 'Icone e link', 'I simboli delle azioni e i testi che si toccano.', 'Come il principale', now['--color-primary'])}
    {@render slot('income', 'Entrate', 'Gli importi in entrata, anche nei grafici.', 'Verde di Statera', INCOME[theme.current])}
    {@render slot('expense', 'Uscite', 'Gli importi in uscita, anche nei grafici.', 'Come il testo', now['--color-text'])}

    <h3>Contrasto</h3>
    <Segmented
      label="Contrasto"
      bind:value={() => c.contrast, (v) => change({ contrast: v })}
      options={[
        { value: 'normale', label: 'Normale' },
        { value: 'alto', label: 'Alto' },
      ]}
    />
  {/if}

  <p class="note">Se un colore si leggerebbe male, Statera lo schiarisce o lo scurisce quanto basta.</p>

  {#snippet footer()}
    {#if before}
      <button type="button" class="btn btn-ghost" onclick={() => change(before!)}>Annulla ripristino</button>
    {:else}
      <button type="button" class="btn btn-ghost" disabled={!changed} onclick={reset}>Ripristina</button>
    {/if}
    <button type="button" class="btn btn-primary" onclick={onclose}>Fatto</button>
  {/snippet}
</Sheet>

<style>
  /* Sempre in vista mentre si prova */
  .previews {
    position: sticky;
    top: calc(-1 * var(--space-2));
    z-index: 1;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
    padding: var(--space-2) 0;
    background: var(--color-bg);
    /* Copre anche la fessura sopra, dove passerebbero le righe che scorrono */
    box-shadow: 0 calc(-1 * var(--space-2)) 0 var(--color-bg);
  }

  .preview {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-bg);
    color: var(--color-text);
    font-size: var(--text-sm);
  }

  .name {
    color: var(--color-text-muted);
    font-weight: 700;
  }

  .box {
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-sm);
    background: var(--color-balance);
    color: var(--color-on-balance);
    font-weight: 800;
  }

  .line {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-sm);
    background: var(--color-surface);
    color: var(--color-accent);
    font-weight: 700;
  }

  .in {
    color: var(--color-income);
  }

  .out {
    color: var(--color-expense);
  }

  .fab {
    position: absolute;
    right: var(--space-2);
    bottom: var(--space-2);
    display: grid;
    place-items: center;
    width: var(--size-btn-s);
    height: var(--size-btn-s);
    border-radius: var(--radius-full);
    background: var(--color-fab);
    color: var(--color-on-fab);
  }

  .more {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: var(--size-row);
    padding: 0;
    border: none;
    border-top: 1px solid var(--color-border);
    background: none;
    color: var(--color-accent);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  h3 {
    margin: var(--space-4) 0 var(--space-2);
    font-size: var(--text-md);
  }

  .note {
    margin-top: var(--space-4);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }
</style>
