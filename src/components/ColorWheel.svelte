<script lang="ts">
  // Ruota dei colori: tinta attorno, intensità dal centro al bordo, luminosità nella barra, e il codice del colore.
  import { untrack } from 'svelte'
  import { hexToHsv, hsToPoint, hsvToHex, parseCode, pointToHs, type Hsv } from '../lib/hsv'

  let { value, label, onpick }: { value: string; label: string; onpick: (color: string) => void } = $props()

  const id = $props.id()
  let hsv = $state<Hsv>({ h: 0, s: 0, v: 1 })
  let code = $state('')
  let wrong = $state(false)
  let disc = $state<HTMLDivElement>()

  // Il colore può cambiare da fuori (colori pronti, Ripristina): la ruota lo segue
  $effect.pre(() => {
    const v = value
    // Solo quando cambia il colore: non a ogni cifra scritta nel codice
    untrack(() => {
      if (v !== hsvToHex(hsv)) hsv = hexToHsv(v, hsv)
      if (parseCode(code) !== v) code = v.toUpperCase()
      wrong = false
    })
  })

  const point = $derived(hsToPoint(hsv.h, hsv.s))

  function pick(next: Hsv) {
    hsv = next
    onpick(hsvToHex(next))
  }

  function touch(e: PointerEvent) {
    const r = disc!.getBoundingClientRect()
    const at = pointToHs((e.clientX - r.left) / (r.width / 2) - 1, (e.clientY - r.top) / (r.height / 2) - 1)
    // Dal nero non si vedrebbe nessun colore: toccando la ruota si torna alla luminosità piena
    pick({ ...at, v: hsv.v < 0.05 ? 1 : hsv.v })
  }

  function keys(e: KeyboardEvent) {
    const step = e.shiftKey ? 15 : 3
    const moves: Record<string, Partial<Hsv>> = {
      ArrowRight: { h: (hsv.h + step) % 360 },
      ArrowLeft: { h: (hsv.h - step + 360) % 360 },
      ArrowUp: { s: Math.min(1, hsv.s + step / 100) },
      ArrowDown: { s: Math.max(0, hsv.s - step / 100) },
    }
    if (!moves[e.key]) return
    e.preventDefault()
    pick({ ...hsv, ...moves[e.key] })
  }

  function write() {
    const c = parseCode(code)
    wrong = false
    if (c && c !== value) onpick(c)
  }
</script>

<div class="wheel">
  <div
    class="disc"
    bind:this={disc}
    role="slider"
    tabindex="0"
    aria-label="{label}: ruota dei colori"
    aria-valuemin="0"
    aria-valuemax="360"
    aria-valuenow={Math.round(hsv.h)}
    aria-valuetext="tinta {Math.round(hsv.h)} gradi, intensità {Math.round(hsv.s * 100)} per cento"
    onpointerdown={(e) => {
      disc!.setPointerCapture(e.pointerId)
      touch(e)
    }}
    onpointermove={(e) => {
      if (disc!.hasPointerCapture(e.pointerId)) touch(e)
    }}
    onkeydown={keys}
  >
    <span class="mark" style:left="{50 + point.x * 50}%" style:top="{50 + point.y * 50}%" style:background={value}></span>
  </div>

  <div class="side">
    <label for="{id}-v">Luminosità</label>
    <input
      id="{id}-v"
      class="bright"
      type="range"
      min="0"
      max="100"
      value={Math.round(hsv.v * 100)}
      style:--full={hsvToHex({ ...hsv, v: 1 })}
      oninput={(e) => pick({ ...hsv, v: Number(e.currentTarget.value) / 100 })}
    />
    <label for="{id}-c">Codice del colore</label>
    <input
      id="{id}-c"
      class="input code"
      type="text"
      maxlength="7"
      autocomplete="off"
      autocapitalize="characters"
      spellcheck="false"
      bind:value={code}
      aria-invalid={wrong}
      aria-describedby={wrong ? `${id}-e` : undefined}
      oninput={write}
      onblur={() => {
        wrong = parseCode(code) === null
        if (!wrong) code = value.toUpperCase()
      }}
    />
    {#if wrong}<p id="{id}-e" class="error">Scrivi 6 cifre, per esempio #1A73E8.</p>{/if}
  </div>
</div>

<style>
  .wheel {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-5);
    margin-bottom: var(--space-4);
  }

  /* I colori della ruota sono lo spettro stesso, non l'aspetto dell'app */
  .disc {
    position: relative;
    flex: none;
    width: var(--size-wheel);
    aspect-ratio: 1;
    border-radius: var(--radius-full);
    background:
      radial-gradient(closest-side, white, transparent),
      conic-gradient(red, yellow, lime, cyan, blue, magenta, red);
    cursor: crosshair;
    /* Trascinando sulla ruota il pannello non scorre */
    touch-action: none;
  }

  .mark {
    position: absolute;
    width: var(--space-6);
    height: var(--space-6);
    border: 3px solid white;
    border-radius: var(--radius-full);
    box-shadow: 0 0 0 1px black;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }

  .side {
    display: flex;
    flex: 1 1 var(--size-wheel);
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }

  label {
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: 700;
  }

  .bright {
    appearance: none;
    width: 100%;
    height: var(--size-touch);
    margin: 0;
    background: linear-gradient(to right, black, var(--full)) center / 100% var(--space-4) no-repeat;
    cursor: pointer;
  }

  .bright::-webkit-slider-thumb {
    appearance: none;
    width: var(--space-6);
    height: var(--space-6);
    border: 3px solid white;
    border-radius: var(--radius-full);
    background: transparent;
    box-shadow: 0 0 0 1px black;
  }

  .code {
    background: var(--color-surface-2);
    text-transform: uppercase;
    font-variant-numeric: tabular-nums;
  }

  .error {
    color: var(--color-danger);
    font-size: var(--text-sm);
  }
</style>
