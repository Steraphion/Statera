<script lang="ts">
  import Card from './Card.svelte'
  import { backupReminderDue, hideBackupReminder } from '../lib/data/backup'
  import { db } from '../lib/data/db'
  import { live } from '../lib/data/live.svelte'
  import { clock } from '../lib/clock.svelte'
  import { formatDateTime } from '../lib/format'
  import { sync } from '../lib/sync/sync.svelte'

  /** In Movimenti, senza sincronizzazione: i dati esistono solo su questo dispositivo e il backup manca o è vecchio. */
  const state = live(
    async () => {
      const [guide, last, hidden, first] = await Promise.all([
        db.meta.get('guidaChiusa'),
        db.meta.get('ultimoBackup'),
        db.meta.get('promemoriaBackup'),
        db.transactions.filter((t) => t.deletedAt === null).first(),
      ])
      return {
        guideOpen: !guide?.value,
        lastBackup: (last?.value as number | undefined) ?? null,
        hiddenAt: (hidden?.value as number | undefined) ?? null,
        hasMovements: !!first,
      }
    },
    { guideOpen: true, lastBackup: null as number | null, hiddenAt: null as number | null, hasMovements: false },
  )
  const due = $derived(state.ready && backupReminderDue({ ...state.value, synced: sync.status !== 'off' }, clock.now))
</script>

{#if due}
  <Card>
    <section aria-labelledby="backup-reminder-title">
      <h2 id="backup-reminder-title">Metti al sicuro i dati</h2>
      <p>
        I tuoi dati sono solo su questo dispositivo.
        {state.value.lastBackup === null ? 'Non hai ancora fatto un backup.' : `Ultimo backup: ${formatDateTime(state.value.lastBackup)}.`}
      </p>
      <div class="actions">
        <button class="btn btn-ghost btn-small" onclick={() => hideBackupReminder()}>Più avanti</button>
        <a class="btn btn-soft btn-small" href="#/altro">Fai un backup</a>
      </div>
    </section>
  </Card>
{/if}

<style>
  h2 {
    font-size: var(--text-md);
  }

  p {
    margin: var(--space-1) 0 var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
