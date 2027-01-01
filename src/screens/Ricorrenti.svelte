<script lang="ts">
  import Card from '../components/Card.svelte'
  import ScreenHeader from '../components/ScreenHeader.svelte'
  import CategoryIcon from '../components/CategoryIcon.svelte'
  import Icon from '../components/Icon.svelte'
  import MovementForm from '../components/MovementForm.svelte'
  import { db } from '../lib/data/db'
  import { live } from '../lib/data/live.svelte'
  import { useRefs } from '../lib/data/refs.svelte'
  import * as rec from '../lib/data/recurring'
  import { categoryLabel } from '../lib/data/transactions'
  import type { Recurring } from '../lib/data/types'
  import { formatEuro, formatShortDay } from '../lib/format'

  const refs = useRefs()
  const list = live(
    async () =>
      (await db.recurring.toArray())
        .filter((r) => r.deletedAt === null)
        .sort((a, b) => (rec.nextDate(a) ?? '9999').localeCompare(rec.nextDate(b) ?? '9999')),
    [] as Recurring[],
  )

  const fixed = $derived(rec.monthlyFixed(list.value, refs.value.accountMap))

  let sheet = $state<{ recurring?: Recurring } | null>(null)

  function title(r: Recurring): string {
    if (r.description) return r.description
    if (r.type === 'trasferimento') return 'Trasferimento'
    return categoryLabel(r.categoryId, refs.value.categoryMap)
  }

  function status(r: Recurring): string {
    if (r.paused) return 'Sospesa'
    const next = rec.nextDate(r)
    if (!next) return 'Conclusa'
    return `Prossima: ${formatShortDay(next)}${r.auto ? '' : ' · da confermare'}`
  }

  function category(r: Recurring) {
    return r.categoryId ? (refs.value.categoryMap.get(r.categoryId) ?? null) : null
  }
</script>

<ScreenHeader title="Ricorrenti" back={{ href: '#/altro', label: 'Altro' }}>
  <button class="btn btn-primary btn-small" onclick={() => (sheet = {})}>
    <Icon name="plus" size={18} /> Ripetizione
  </button>
</ScreenHeader>

<p class="tip">
  Stipendio, affitto, abbonamenti, buoni pasto: Statera li registra da sola alla data prevista, oppure te li chiede se
  l'importo cambia ogni volta. Puoi anche creare una ripetizione da un nuovo movimento, scegliendo "Ripeti".
</p>

{#if fixed.income || fixed.expense}
  <Card>
    <section aria-labelledby="fixed-title">
      <h2 id="fixed-title">Al mese, in media</h2>
      <dl class="fixed">
        <div><dt>Entrate fisse</dt><dd class="num" class:income={fixed.income > 0}>{formatEuro(fixed.income)}</dd></div>
        <div><dt>Uscite fisse</dt><dd class="num">{formatEuro(fixed.expense)}</dd></div>
        <div><dt>Differenza</dt><dd class="num">{formatEuro(fixed.income - fixed.expense)}</dd></div>
      </dl>
      <p class="fixed-note">Una spesa annuale conta per un dodicesimo. Trasferimenti e ripetizioni sospese sono esclusi.</p>
    </section>
  </Card>
{/if}

<Card>
  {#if list.ready && list.value.length === 0}
    <p class="empty-note">Nessun movimento ricorrente.</p>
  {:else}
    <ul class="list">
      {#each list.value as r (r.id)}
        {@const amount = rec.recurringTotal(r, refs.value.accountMap)}
        <li>
          <button class="list-row" class:paused={r.paused} onclick={() => (sheet = { recurring: r })}>
            {#if r.type === 'trasferimento'}
              <CategoryIcon icon="arrow-left-right" />
            {:else}
              <CategoryIcon category={category(r)} />
            {/if}
            <span class="main">
              <span class="name">{title(r)}</span>
              <span class="sub">{rec.describeFrequency(r)}</span>
              <span class="sub">{status(r)}</span>
            </span>
            <span
              class="num amount"
              class:income={r.type === 'entrata'}
              class:expense={r.type === 'uscita'}
            >
              {r.type === 'entrata' ? '+' : r.type === 'uscita' ? '−' : ''}{formatEuro(amount)}
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</Card>

{#if sheet}
  <MovementForm
    recurring={sheet.recurring}
    defaultRepeat={sheet.recurring ? undefined : 'mensile'}
    accounts={refs.value.accounts}
    cards={refs.value.cards}
    categories={refs.value.categories}
    lastSources={refs.value.lastSources}
    onclose={() => (sheet = null)}
  />
{/if}

<style>

  .tip {
    margin-bottom: var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }


  h2 {
    margin-bottom: var(--space-3);
    font-size: var(--text-lg);
  }

  .fixed {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
    margin: 0;
  }

  .fixed dt {
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }

  .fixed dd {
    margin: 0;
    font-weight: 700;
  }

  .fixed-note {
    margin-top: var(--space-3);
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }

  .main .sub {
    font-size: var(--text-xs);
  }

  .amount {
    font-weight: 600;
    white-space: nowrap;
  }

  .income {
    color: var(--color-income);
  }

  .expense {
    color: var(--color-expense);
  }

  .paused {
    opacity: 0.55;
  }
</style>
