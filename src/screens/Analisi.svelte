<script lang="ts">
  import CategoryIcon from '../components/CategoryIcon.svelte'
  import Card from '../components/Card.svelte'
  import Icon from '../components/Icon.svelte'
  import Segmented from '../components/Segmented.svelte'
  import BudgetSheet from '../components/BudgetSheet.svelte'
  import CategoryBars from '../components/charts/CategoryBars.svelte'
  import MonthlyColumns from '../components/charts/MonthlyColumns.svelte'
  import BudgetMeters from '../components/charts/BudgetMeters.svelte'
  import WorthLine from '../components/charts/WorthLine.svelte'
  import { db } from '../lib/data/db'
  import { live } from '../lib/data/live.svelte'
  import { useRefs } from '../lib/data/refs.svelte'
  import * as an from '../lib/data/analytics'
  import { totals, EMPTY_FILTERS } from '../lib/data/transactions'
  import type { Category, CategoryKind, Transaction } from '../lib/data/types'
  import { today } from '../lib/data/util'
  import { formatEuro, formatMonth, monthOf, parseDay, shiftMonth } from '../lib/format'
  import { ui } from '../lib/ui.svelte'
  import { csvFileName, downloadText, movementsToCsv } from '../lib/data/csv'
  import { columns } from '../lib/columns.svelte'

  const refs = useRefs()
  const all = live(() => db.transactions.toArray(), [] as Transaction[])

  const a = ui.analysis
  let kind = $state<CategoryKind>('uscita')
  let budgetSheet = $state(false)

  const period = $derived<an.Period>(
    a.kind === 'mese' ? { kind: 'mese', month: a.month } : { kind: 'anno', year: a.month.slice(0, 4) },
  )
  const rows = $derived(an.periodRows(all.value, period))
  const sums = $derived(totals(rows))
  const savingRate = $derived(sums.income > 0 ? sums.net / sums.income : null)
  const groups = $derived(an.byCategory(rows, kind, refs.value.categories))
  const endMonth = $derived(a.kind === 'mese' ? a.month : `${a.month.slice(0, 4)}-12`)
  const series = $derived(an.monthlySeries(all.value, endMonth, 12))
  const pace = $derived(a.kind === 'mese' ? an.monthPace(all.value, a.month, today()) : null)
  /** Mese in corso: si confrontano gli stessi giorni (dal 1° a oggi), non un mese a metà con mesi interi. */
  const sameDays = $derived(a.kind === 'mese' && a.month === monthOf(today()) ? Number(today().slice(8, 10)) : null)
  const changes = $derived(
    a.kind === 'mese' ? an.categoryChanges(all.value, a.month, 'uscita', refs.value.categories, 3, sameDays ?? 31).slice(0, 5) : [],
  )
  const tagTotals = $derived(an.byTag(rows))
  const worth = $derived(an.netWorthSeries(refs.value.accounts, all.value, endMonth, today(), 12))
  const budgets = $derived(a.kind === 'mese' ? an.budgetStatus(all.value, a.month, refs.value.categories) : [])
  const isCurrent = $derived(
    a.kind === 'mese' ? a.month === monthOf(today()) : a.month.slice(0, 4) === today().slice(0, 4),
  )

  const title = $derived(a.kind === 'mese' ? formatMonth(parseDay(`${a.month}-01`)) : a.month.slice(0, 4))

  // PC: schede su due colonne (tre da area molto larga), nello stesso ordine di lettura del telefono dove si
  // può: a sinistra categorie e confronti, poi andamento e patrimonio, il budget a destra
  type CardId = 'cat' | 'changes' | 'tags' | 'budget' | 'monthly' | 'worth'
  const PHONE: CardId[] = ['cat', 'changes', 'tags', 'budget', 'monthly', 'worth']
  const arrangement = $derived<CardId[][]>(
    columns.at('molto')
      ? [['cat', 'tags'], ['monthly', 'worth'], ['budget', 'changes']]
      : [['cat', 'changes', 'tags'], ['monthly', 'budget', 'worth']],
  )

  function shift(delta: number) {
    a.month = shiftMonth(a.month, a.kind === 'mese' ? delta : delta * 12)
  }

  // Scorciatoie da tastiera (PC): ← → periodo precedente e successivo, come in Movimenti
  function onKey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || budgetSheet) return
    if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable], [role=separator]')) return
    if (document.querySelector('dialog[open]')) return
    if (e.key === 'ArrowLeft') shift(-1)
    else if (e.key === 'ArrowRight') shift(1)
  }

  function exportCsv() {
    const r = an.periodRange(period)
    downloadText(movementsToCsv(rows, refs.value), csvFileName(r.from, r.to))
  }

  /** Apre la ricerca con i movimenti di quell'etichetta nel periodo. */
  function showTag(tag: string) {
    const r = an.periodRange(period)
    Object.assign(ui.filters, EMPTY_FILTERS, { tag, from: r.from, to: r.to })
    location.hash = '/cerca'
  }

  /** Apre la ricerca con i movimenti di quella categoria nel periodo. */
  function showMovements(c: Category) {
    const r = an.periodRange(period)
    Object.assign(ui.filters, EMPTY_FILTERS, { categoryId: c.id, from: r.from, to: r.to, type: c.kind })
    location.hash = '/cerca'
  }
</script>

<svelte:window onkeydown={onKey} />

<header class="top">
  <button class="btn btn-ghost nav" aria-label="Periodo precedente" title="Periodo precedente (freccia a sinistra)" onclick={() => shift(-1)}><Icon name="chevron-left" /></button>
  <h1>{title}</h1>
  <button class="btn btn-ghost nav" aria-label="Periodo successivo" title="Periodo successivo (freccia a destra)" onclick={() => shift(1)}><Icon name="chevron-right" /></button>
  <span class="spacer"></span>
  {#if !isCurrent}
    <button class="btn btn-small" onclick={() => (a.month = monthOf(today()))}>Oggi</button>
  {/if}
</header>

<div class="filters">
  <Segmented
    label="Periodo"
    bind:value={a.kind}
    options={[
      { value: 'mese', label: 'Mese' },
      { value: 'anno', label: 'Anno' },
    ]}
  />
</div>

<div class="tiles">
  <div class="tile">
    <span class="label">Entrate</span>
    <span class="value num">{formatEuro(sums.income)}</span>
  </div>
  <div class="tile">
    <span class="label">Uscite</span>
    <span class="value num">{formatEuro(sums.expense)}</span>
  </div>
  <div class="save balance-box">
    <span class="bb-label">Risparmio</span>
    <span class="bb-amount num">{formatEuro(sums.net)}</span>
    {#if savingRate !== null}<span class="bb-pill">{Math.round(savingRate * 100)}% delle entrate</span>{/if}
  </div>
</div>

{#if pace && pace.spent > 0}
  <p class="pace">
    Spesa media <strong class="num">{formatEuro(pace.perDay)}</strong> al giorno{#if pace.projected !== null}{' · '}a
      questo ritmo il mese chiude con circa <strong class="num">{formatEuro(pace.projected)}</strong> di uscite
      (stima){/if}
  </p>
{/if}

{#snippet catCard()}
<Card>
  <div class="card-head">
    <h2>{kind === 'uscita' ? 'Uscite' : 'Entrate'} per categoria</h2>
    <div class="small-seg">
      <Segmented
        label="Tipo"
        bind:value={kind}
        options={[
          { value: 'uscita', label: 'Uscite' },
          { value: 'entrata', label: 'Entrate' },
        ]}
      />
    </div>
  </div>
  <CategoryBars
    {groups}
    color={kind === 'uscita' ? 'var(--chart-expense)' : 'var(--chart-income)'}
    onshow={showMovements}
  />
</Card>
{/snippet}

{#snippet changesCard()}
{#if changes.length}
  <Card>
    <div class="card-head">
      <h2>Rispetto alla media dei 3 mesi prima</h2>
      {#if sameDays !== null}
        <p class="head-sub">{sameDays === 1 ? 'Solo il 1° giorno di ogni mese' : `Stessi giorni: dal 1° al ${sameDays} di ogni mese`}</p>
      {/if}
    </div>
    <ul class="changes">
      {#each changes as c (c.category.id)}
        <li>
          <button class="change" onclick={() => showMovements(c.category)}>
            <span class="name"><CategoryIcon category={c.category} size="s" />{c.category.name}</span>
            <span class="what">
              {#if c.ratio === null}
                <span class="dir">▲</span> nuova
              {:else}
                <span class="dir">{c.diff > 0 ? '▲ più' : '▼ meno'}</span>
                <span class="num">{c.diff > 0 ? '+' : '−'}{Math.round(Math.abs(c.ratio) * 100)}%</span>
              {/if}
            </span>
            <span class="detail"
              ><span class="num">{formatEuro(c.current)}</span> contro una media di <span class="num">{formatEuro(c.average)}</span></span
            >
          </button>
        </li>
      {/each}
    </ul>
  </Card>
{/if}
{/snippet}

{#snippet tagsCard()}
{#if tagTotals.length}
  <Card>
    <div class="card-head">
      <h2>Etichette</h2>
    </div>
    <ul class="changes">
      {#each tagTotals as g (g.tag)}
        <li>
          <button class="change" onclick={() => showTag(g.tag)}>
            <span class="name">#{g.tag}</span>
            <span class="what num">{formatEuro(g.expense)}</span>
            <span class="detail">
              {g.count === 1 ? '1 movimento' : `${g.count} movimenti`}{#if g.income}{' · '}entrate <span class="num">{formatEuro(g.income)}</span>{/if}
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </Card>
{/if}
{/snippet}

{#snippet budgetCard()}
{#if a.kind === 'mese'}
  <Card>
    <div class="card-head">
      <h2>Budget del mese</h2>
      <button class="btn btn-ghost btn-small" onclick={() => (budgetSheet = true)}>
        {budgets.length ? 'Modifica' : 'Imposta budget'}
      </button>
    </div>
    {#if budgets.length}
      <BudgetMeters items={budgets} daysLeft={an.daysLeftInMonth(a.month, today())} />
    {:else}
      <p class="empty-note">
        Nessun budget impostato. Un budget ti avvisa quando una categoria si avvicina al limite mensile.
      </p>
    {/if}
  </Card>
{/if}
{/snippet}

{#snippet monthlyCard()}
<Card>
  <div class="card-head">
    <h2>Andamento ultimi 12 mesi</h2>
  </div>
  <MonthlyColumns points={series} highlight={a.kind === 'mese' ? a.month : ''} />
</Card>
{/snippet}

{#snippet worthCard()}
{#if worth.some((p) => p.value !== null)}
  <Card>
    <div class="card-head">
      <h2>Patrimonio</h2>
    </div>
    <WorthLine points={worth} />
  </Card>
{/if}
{/snippet}

{#snippet card(id: CardId)}
  {#if id === 'cat'}{@render catCard()}{:else if id === 'changes'}{@render changesCard()}{:else if id === 'tags'}{@render tagsCard()}{:else if id === 'budget'}{@render budgetCard()}{:else if id === 'monthly'}{@render monthlyCard()}{:else}{@render worthCard()}{/if}
{/snippet}

{#if columns.at('media')}
  <div class="acols" style:--n={arrangement.length}>
    {#each arrangement as col, i (i)}
      <div class="acol">
        {#each col as id (id)}{@render card(id)}{/each}
      </div>
    {/each}
  </div>
{:else}
  {#each PHONE as id (id)}{@render card(id)}{/each}
{/if}

<div class="export">
  <button class="btn btn-ghost" onclick={exportCsv} disabled={rows.length === 0} aria-label="Esporta i movimenti del periodo per Excel (CSV)">
    Esporta per Excel (CSV)
  </button>
</div>

{#if budgetSheet}
  <BudgetSheet categories={refs.value.categories} onclose={() => (budgetSheet = false)} />
{/if}

<style>
  .pace {
    margin: calc(-1 * var(--space-1)) 0 var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .pace strong {
    color: var(--color-text);
  }

  .changes {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .changes li + li {
    border-top: 1px solid var(--color-border);
  }

  .change {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-hair) var(--space-3);
    align-items: center;
    width: 100%;
    padding: var(--space-3) 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .change .name {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-weight: 600;
  }

  .change .what {
    font-weight: 700;
    white-space: nowrap;
  }

  .change .dir {
    font-size: var(--text-xs);
    color: var(--color-text-muted);
    font-weight: 400;
  }

  /* Allineata al nome, non all'icona */
  .change .detail {
    grid-column: 1 / -1;
    padding-left: calc(var(--size-cat-s) + var(--space-2));
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }

  .export {
    display: flex;
    justify-content: center;
    margin: var(--space-2) 0 var(--space-4);
  }

  .top {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
  }

  .top h1 {
    font-size: var(--text-2xl);
    white-space: nowrap;
  }

  .nav {
    min-height: 40px;
    padding: 0 var(--space-1);
    color: var(--color-text-muted);
  }

  .spacer {
    flex: 1;
  }

  .filters {
    margin-bottom: var(--space-3);
    max-width: 280px;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }

  .tile {
    display: flex;
    flex-direction: column;
    gap: var(--space-hair);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    min-width: 0;
  }

  .tile .label {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .tile .value {
    font-weight: 800;
    font-size: var(--amount-s);
    letter-spacing: var(--tracking-tight);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Il risparmio è il riquadro protagonista (stesso riquadro di saldo e patrimonio, base.css) */
  .save {
    grid-column: 1 / -1;
    order: -1;
  }

  /* PC: schede in colonne (2, o 3 da area molto larga), ognuna una pila che non si allinea alle altre */
  .acols {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: var(--space-4) var(--space-6);
    align-items: start;
  }

  .acol {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
  }

  .acol > :global(*),
  .acol > :global(.card) + :global(.card) {
    margin: 0;
  }

  /* Area larga: risparmio, entrate e uscite in una riga, col risparmio più largo */
  :global(.l-larga) .tiles {
    grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr) minmax(0, 1fr);
  }

  :global(.l-larga) .save {
    grid-column: auto;
  }

  :global(.l-larga) .tile {
    justify-content: center;
    padding: var(--space-4) var(--space-5);
  }

  :global(.l-larga) .tile .value {
    font-size: var(--amount-m);
    letter-spacing: var(--tracking-tighter);
  }

  .head-sub {
    flex-basis: 100%;
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
    flex-wrap: wrap;
  }

  h2 {
    font-size: var(--text-lg);
    font-weight: 800;
  }

  .small-seg {
    min-width: 190px;
  }

  @media (max-width: 420px) {
    .tile .value {
      font-size: var(--text-sm);
    }
  }
</style>
