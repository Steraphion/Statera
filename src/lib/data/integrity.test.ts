import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import * as an from './analytics'
import { backupReminderDue, BACKUP_REMINDER_MS } from './backup'
import { accountBalance, accountGroups, netWorth } from './balances'
import { StateraDB } from './db'
import * as gl from './goals'
import * as rec from './recurring'
import * as repo from './repo'
import * as tp from './templates'
import * as mv from './transactions'
import type { Account, Category } from './types'

/** Correzioni della v0.38: dati sempre collegati tra loro, saldi di oggi, ripetizioni. */

let d: StateraDB
let n = 0
let conto: Account
let uno: Category
let due: Category
const accountInput: repo.AccountInput = {
  name: 'Conto', type: 'conto_corrente', initialBalance: 100000, initialDate: '2026-01-01', voucherValue: null, initialVouchers: null, color: 's1',
}
const catInput = (name: string, kind: Category['kind'] = 'uscita'): repo.CategoryInput => ({ name, kind, parentId: null, color: 's1' })
const input = (over: Partial<mv.MovementInput> = {}): mv.MovementInput => ({
  type: 'uscita', date: '2026-02-10', parts: [{ source: `a:${conto.id}`, amount: 1000, vouchers: null }],
  categoryId: uno.id, toAccountId: null, description: 'Prova', notes: '', ...over,
})
const split = () => ({ splits: [{ categoryId: uno.id, amount: 700 }, { categoryId: due.id, amount: 300 }] })
const monthly = (date: string, over: Partial<rec.Schedule> = {}): rec.Schedule => ({ frequency: 'mensile', date, endDate: null, auto: true, ...over })

beforeEach(async () => {
  d = new StateraDB(`integrita-${++n}`)
  await d.open()
  conto = await repo.createAccount(accountInput, d)
  uno = await repo.createCategory(catInput('Uno'), d)
  due = await repo.createCategory(catInput('Due'), d)
})

describe('saldo di oggi', () => {
  it('i movimenti futuri non contano fino alla loro data', async () => {
    await mv.createMovement(input(), d)
    await mv.createMovement(input({ date: '2026-03-01', parts: [{ source: `a:${conto.id}`, amount: 5000, vouchers: null }] }), d)
    const txs = await d.transactions.toArray()
    expect(accountBalance(conto, txs, '2026-02-28').amount).toBe(99000)
    expect(accountBalance(conto, txs, '2026-03-01').amount).toBe(94000)
    expect(accountBalance(conto, txs).amount).toBe(94000)
    expect(netWorth([conto], txs, '2026-02-28')).toBe(99000)
    expect(accountGroups([conto], txs, '2026-02-28')[0].total).toBe(99000)
    const g = await gl.createGoal({ name: 'Fondo', target: 200000, accountId: conto.id, saved: 0, dueDate: null, color: 's1' }, d)
    expect(gl.goalProgress(g, [conto], txs, '2026-02-28').current).toBe(99000)
  })
  it('patrimonio in Conti e ultimo punto in Analisi coincidono, anche con un conto archiviato', async () => {
    const old = await repo.createAccount({ ...accountInput, name: 'Vecchio' }, d)
    await repo.setAccountArchived(old.id, true, d)
    await mv.createMovement(input(), d)
    const [acc, txs] = [await d.accounts.toArray(), await d.transactions.toArray()]
    expect(an.netWorthSeries(acc, txs, '2026-02', '2026-02-20', 1)[0].value).toBe(netWorth(acc, txs, '2026-02-20'))
  })
})

describe('niente riferimenti a cose eliminate', () => {
  it('categoria usata in una ripartizione, da una ripetizione o da un preferito: non si elimina', async () => {
    await mv.createMovement(input(split()), d)
    await expect(repo.deleteCategory(due.id, d)).rejects.toThrow(/movimenti/)
    const tre = await repo.createCategory(catInput('Tre'), d)
    const r = await rec.createRecurring(input({ categoryId: tre.id, description: 'Affitto' }), monthly('2026-03-01'), '2026-02-01', d)
    await expect(repo.deleteCategory(tre.id, d)).rejects.toThrow(/Affitto/)
    await rec.deleteRecurring(r.id, d)
    const t = await tp.createTemplate('Caffè', input({ categoryId: tre.id }), d)
    await expect(repo.deleteCategory(tre.id, d)).rejects.toThrow(/Caffè/)
    await tp.deleteTemplate(t.id, d)
    await repo.deleteCategory(tre.id, d)
    expect((await d.categories.get(tre.id))!.deletedAt).not.toBeNull()
  })
  it('una categoria usata non passa da uscita a entrata; una libera sì', async () => {
    await mv.createMovement(input(split()), d)
    await expect(repo.updateCategory(due.id, catInput('Due', 'entrata'), d)).rejects.toThrow(/non può passare/)
    await repo.updateCategory(due.id, catInput('Due bis'), d)
    const tre = await repo.createCategory(catInput('Tre'), d)
    await repo.updateCategory(tre.id, catInput('Tre', 'entrata'), d)
    expect((await d.categories.get(tre.id))!.kind).toBe('entrata')
  })
  it('conto usato da ripetizioni (anche con la carta), preferiti o obiettivi: non si elimina', async () => {
    const a = await repo.createAccountWithCard({ ...accountInput, name: 'Altro' }, 'Carta', d)
    const card = (await d.cards.toArray())[0]
    const r = await rec.createRecurring(input({ parts: [{ source: `c:${card.id}`, amount: 1000, vouchers: null }], description: 'Palestra' }), monthly('2026-03-01'), '2026-02-01', d)
    await expect(repo.deleteAccount(a.id, d)).rejects.toThrow(/Palestra/)
    await expect(repo.deleteCard(card.id, d)).rejects.toThrow(/Palestra/)
    await rec.deleteRecurring(r.id, d)
    const g = await gl.createGoal({ name: 'Vacanza', target: 1000, accountId: a.id, saved: 0, dueDate: null, color: 's1' }, d)
    await expect(repo.deleteAccount(a.id, d)).rejects.toThrow(/Vacanza/)
    await gl.deleteGoal(g.id, d)
    await repo.deleteAccount(a.id, d)
    expect((await d.accounts.get(a.id))!.deletedAt).not.toBeNull()
  })
  it('un conto con movimenti non diventa buoni pasto, né contanti se la sua carta è usata', async () => {
    const buoni = { ...accountInput, type: 'buoni_pasto' as const, voucherValue: 800, initialVouchers: 5 }
    await repo.createCard({ name: 'Carta', accountId: conto.id }, d)
    const card = (await d.cards.toArray())[0]
    await mv.createMovement(input({ parts: [{ source: `c:${card.id}`, amount: 1000, vouchers: null }] }), d)
    await expect(repo.updateAccount(conto.id, buoni, d)).rejects.toThrow(/buoni pasto/)
    await expect(repo.updateAccount(conto.id, { ...accountInput, type: 'contanti' }, d)).rejects.toThrow(/Carta/)
    expect((await d.cards.get(card.id))!.deletedAt).toBeNull()
    await repo.updateAccount(conto.id, { ...accountInput, name: 'Nuovo nome' }, d)
    expect((await d.accounts.get(conto.id))!.name).toBe('Nuovo nome')
  })
})

describe('ripetizioni', () => {
  it('riprendendo dopo una sospensione non si recuperano gli arretrati', async () => {
    const r = await rec.createRecurring(input(), monthly('2026-01-05'), '2026-01-05', d)
    await rec.setRecurringPaused(r.id, true, '2026-01-20', d)
    await rec.setRecurringPaused(r.id, false, '2026-06-05', d)
    expect(rec.nextDate((await d.recurring.get(r.id))!)).toBe('2026-06-05') // oggi compreso
    expect(await rec.processRecurring('2026-06-10', d)).toBe(1)
  })
  it('le etichette passano a tutti i movimenti generati', async () => {
    await rec.createRecurring(input({ tags: ['casa'] }), monthly('2026-01-05'), '2026-01-05', d)
    await rec.processRecurring('2026-02-10', d)
    expect((await d.transactions.toArray()).map((t) => t.tags)).toEqual([['casa'], ['casa']])
  })
  it('ogni 2 settimane e ogni 2, 3 e 6 mesi', () => {
    const dates = (frequency: Parameters<typeof rec.occurrence>[0]['frequency'], startDate: string) => [0, 1, 2].map((k) => rec.occurrence({ startDate, frequency }, k))
    expect(dates('bisettimanale', '2026-12-25')).toEqual(['2026-12-25', '2027-01-08', '2027-01-22'])
    expect(dates('bimestrale', '2026-12-31')).toEqual(['2026-12-31', '2027-02-28', '2027-04-30'])
    expect(dates('trimestrale', '2026-11-30')).toEqual(['2026-11-30', '2027-02-28', '2027-05-30'])
    expect(dates('semestrale', '2026-08-31')).toEqual(['2026-08-31', '2027-02-28', '2027-08-31'])
    expect(rec.describeFrequency({ frequency: 'trimestrale', startDate: '2026-11-10' })).toBe('Ogni 3 mesi, il giorno 10')
    expect(rec.describeFrequency({ frequency: 'bisettimanale', startDate: '2026-11-13' })).toBe('Ogni 2 settimane, di venerdì')
  })
  it('quote mensili delle entrate e uscite fisse', async () => {
    const make = (amount: number, frequency: rec.Schedule['frequency'], date = '2026-03-01', endDate: string | null = null) =>
      rec.createRecurring(input({ parts: [{ source: `a:${conto.id}`, amount, vouchers: null }] }), monthly(date, { frequency, endDate }), '2026-02-01', d)
    await make(50000, 'mensile')
    await make(12000, 'annuale')
    await make(3000, 'trimestrale')
    await make(1200, 'settimanale')
    const paused = await make(99999, 'mensile')
    await rec.setRecurringPaused(paused.id, true, '2026-02-01', d)
    expect(rec.monthlyFixed(await d.recurring.toArray(), new Map())).toEqual({ income: 0, expense: 50000 + 1000 + 1000 + 5200 })
  })
})

describe('confronto e scelte rapide', () => {
  it('mese in corso: si confrontano gli stessi giorni dei mesi prima', async () => {
    const at = (date: string, amount: number) => mv.createMovement(input({ date, parts: [{ source: `a:${conto.id}`, amount, vouchers: null }] }), d)
    for (const m of ['02', '03', '04']) {
      await at(`2026-${m}-05`, 10000)
      await at(`2026-${m}-25`, 30000)
    }
    await at('2026-05-05', 10000)
    const [rows, cats] = [await d.transactions.toArray(), await d.categories.toArray()]
    expect(an.categoryChanges(rows, '2026-05', 'uscita', cats, 3)[0].diff).toBe(-30000) // mese a metà contro mesi interi
    expect(an.categoryChanges(rows, '2026-05', 'uscita', cats, 3, 10)).toEqual([]) // in linea
    await at('2026-05-08', 15000)
    expect(an.categoryChanges(await d.transactions.toArray(), '2026-05', 'uscita', cats, 3, 10)[0]).toMatchObject({ current: 25000, average: 10000 })
  })
  it('categorie più usate: ripartizioni comprese, rettifiche e archiviate escluse', async () => {
    await mv.createMovement(input(), d)
    await mv.createMovement(input(split()), d)
    await mv.alignBalance(conto.id, { amount: 1 }, '2026-02-11', d)
    const rows = await d.transactions.toArray()
    expect(mv.frequentCategories(rows, 'uscita', await d.categories.toArray()).map((c) => c.name)).toEqual(['Uno', 'Due'])
    await repo.setCategoryArchived(uno.id, true, d)
    expect(mv.frequentCategories(rows, 'uscita', await d.categories.toArray()).map((c) => c.name)).toEqual(['Due'])
    expect(mv.frequentCategories(rows, 'entrata', await d.categories.toArray())).toEqual([])
  })
})

describe('promemoria del backup', () => {
  const now = 1_000 * BACKUP_REMINDER_MS
  const s = { synced: false, hasMovements: true, guideOpen: false, lastBackup: null, hiddenAt: null }
  it('solo senza sincronizzazione, con movimenti, e se il backup manca o è vecchio', () => {
    expect(backupReminderDue(s, now)).toBe(true)
    expect(backupReminderDue({ ...s, synced: true }, now)).toBe(false)
    expect(backupReminderDue({ ...s, hasMovements: false }, now)).toBe(false)
    expect(backupReminderDue({ ...s, guideOpen: true }, now)).toBe(false)
    expect(backupReminderDue({ ...s, lastBackup: now - 1000 }, now)).toBe(false)
    expect(backupReminderDue({ ...s, guideOpen: true, lastBackup: now - BACKUP_REMINDER_MS - 1 }, now)).toBe(true)
    expect(backupReminderDue({ ...s, hiddenAt: now - 1000 }, now)).toBe(false)
    expect(backupReminderDue({ ...s, hiddenAt: now - BACKUP_REMINDER_MS - 1 }, now)).toBe(true)
  })
})
