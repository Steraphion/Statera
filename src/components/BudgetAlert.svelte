<script lang="ts">
  import Icon from './Icon.svelte'
  import { budgetStatus, type BudgetStatus } from '../lib/data/analytics'
  import type { Category, Transaction } from '../lib/data/types'
  import { formatEuro } from '../lib/format'
  import { ui } from '../lib/ui.svelte'

  /** Telefono, in Movimenti: una riga solo se un budget del mese è quasi esaurito o superato. Porta ad Analisi. */
  let { rows, month, categories }: { rows: Transaction[]; month: string; categories: Category[] } = $props()

  const alerts = $derived(budgetStatus(rows, month, categories).filter((b) => b.state !== 'ok'))
  const first = $derived(alerts[0])

  function text(b: BudgetStatus): string {
    const left = b.budget - b.spent
    if (left < 0) return `budget superato di ${formatEuro(-left)}`
    return left === 0 ? 'budget esaurito' : `restano ${formatEuro(left)} di ${formatEuro(b.budget)}`
  }

  function openMonth() {
    ui.analysis.kind = 'mese'
    ui.analysis.month = month
  }
</script>

{#if first}
  <a class="alert" class:over={first.state === 'superato'} href="#/analisi" onclick={openMonth}>
    <Icon name="circle-alert" size={18} />
    <span class="text">
      <strong>{first.category.name}</strong>: <span class="num">{text(first)}</span>{alerts.length > 1
        ? ` · ${alerts.length === 2 ? 'un altro budget' : `altri ${alerts.length - 1} budget`} al limite`
        : ''}
    </span>
    <Icon name="chevron-right" size={18} />
  </a>
{/if}

<style>
  .alert {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--size-touch);
    margin-bottom: var(--space-3);
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-text);
    font-size: var(--text-sm);
    text-decoration: none;
  }

  .alert :global(svg) {
    flex: none;
    color: var(--color-text-muted);
  }

  .alert :global(svg:first-child) {
    color: var(--status-warning);
  }

  .over :global(svg:first-child) {
    color: var(--status-critical);
  }

  .text {
    flex: 1;
    min-width: 0;
  }
</style>
