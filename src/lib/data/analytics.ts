import type { Account, Category, CategoryKind, Transaction } from './types'
import { categoryShares, total } from './transactions'
import { accountBalance, effectOn } from './balances'

/**
 * Calcoli per la sezione Analisi. Regole:
 * - i trasferimenti non sono né entrate né uscite;
 * - un pagamento misto conta per intero nella sua categoria;
 * - un movimento ripartito conta in ogni categoria per la sua parte;
 * - le spese con buoni pasto sono spese a tutti gli effetti.
 */

export type Period = { kind: 'mese'; month: string } | { kind: 'anno'; year: string }

export function inPeriod(t: Transaction, p: Period): boolean {
  return p.kind === 'mese' ? t.date.startsWith(p.month + '-') : t.date.startsWith(p.year + '-')
}

export function periodRows(rows: Transaction[], p: Period): Transaction[] {
  return rows.filter((t) => t.deletedAt === null && inPeriod(t, p))
}

export function periodRange(p: Period): { from: string; to: string } {
  if (p.kind === 'anno') return { from: `${p.year}-01-01`, to: `${p.year}-12-31` }
  const [y, m] = p.month.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return { from: `${p.month}-01`, to: `${p.month}-${String(last).padStart(2, '0')}` }
}

export interface CategoryTotal {
  category: Category
  total: number
  /** Quota sul totale del tipo (0–1). */
  share: number
  /** Sottocategorie con spesa > 0 (la quota "diretta" sulla principale compare come voce a sé). */
  children: { category: Category; total: number; direct: boolean }[]
}

/** Totali per categoria principale (sottocategorie comprese), dal più grande. */
export function byCategory(rows: Transaction[], kind: CategoryKind, categories: Category[]): CategoryTotal[] {
  const map = new Map(categories.map((c) => [c.id, c]))
  const tops = new Map<string, { total: number; parts: Map<string, number> }>()
  let sum = 0
  for (const t of rows) {
    if (t.deletedAt !== null || t.type !== kind) continue
    // Un movimento ripartito conta nelle sue categorie, ognuna per la sua parte
    for (const share of categoryShares(t)) {
      const c = map.get(share.categoryId)
      if (!c) continue
      const topId = c.parentId ?? c.id
      const amount = share.amount
      sum += amount
      const g = tops.get(topId) ?? { total: 0, parts: new Map() }
      g.total += amount
      g.parts.set(c.id, (g.parts.get(c.id) ?? 0) + amount)
      tops.set(topId, g)
    }
  }
  const out: CategoryTotal[] = []
  for (const [topId, g] of tops) {
    const top = map.get(topId)
    if (!top) continue
    const children = [...g.parts]
      .filter(([id]) => id !== topId || g.parts.size > 1)
      .map(([id, amount]) => ({ category: map.get(id)!, total: amount, direct: id === topId }))
      .sort((a, b) => b.total - a.total)
    out.push({ category: top, total: g.total, share: sum ? g.total / sum : 0, children })
  }
  return out.sort((a, b) => b.total - a.total || a.category.name.localeCompare(b.category.name, 'it'))
}

export interface MonthPoint {
  month: string
  income: number
  expense: number
  net: number
}

/** Ultimi `n` mesi fino a `endMonth` compreso ('AAAA-MM'), dal più vecchio. */
export function monthlySeries(rows: Transaction[], endMonth: string, n = 12): MonthPoint[] {
  const [y, m] = endMonth.split('-').map(Number)
  const months: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1)
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  const idx = new Map(months.map((mo, i) => [mo, i]))
  const pts: MonthPoint[] = months.map((month) => ({ month, income: 0, expense: 0, net: 0 }))
  for (const t of rows) {
    if (t.deletedAt !== null) continue
    const i = idx.get(t.date.slice(0, 7))
    if (i === undefined) continue
    if (t.type === 'entrata') pts[i].income += total(t)
    else if (t.type === 'uscita') pts[i].expense += total(t)
  }
  for (const p of pts) p.net = p.income - p.expense
  return pts
}

export interface BudgetStatus {
  category: Category
  budget: number
  spent: number
  /** spent / budget */
  ratio: number
  state: 'ok' | 'attenzione' | 'superato'
}

/** Avanzamento dei budget mensili nel mese indicato (sottocategorie comprese). */
export function budgetStatus(rows: Transaction[], month: string, categories: Category[]): BudgetStatus[] {
  const withBudget = categories.filter(
    (c) => c.deletedAt === null && !c.archived && c.parentId === null && c.kind === 'uscita' && (c.monthlyBudget ?? 0) > 0,
  )
  if (!withBudget.length) return []
  const totals = new Map(
    byCategory(periodRows(rows, { kind: 'mese', month }), 'uscita', categories).map((g) => [g.category.id, g.total]),
  )
  return withBudget
    .map((c) => {
      const budget = c.monthlyBudget ?? 0
      const spent = totals.get(c.id) ?? 0
      const ratio = spent / budget
      const state: BudgetStatus['state'] = ratio > 1 ? 'superato' : ratio >= 0.8 ? 'attenzione' : 'ok'
      return { category: c, budget, spent, ratio, state }
    })
    .sort((a, b) => b.ratio - a.ratio)
}

/** Valori "puliti" per l'asse: 0 … massimo arrotondato, `count` tacche. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0]
  const raw = max / count
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s >= raw)!
  const ticks: number[] = []
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(v)
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step)
  return ticks
}

/**
 * Giorni che restano nel mese, oggi compreso: tutto il mese se è futuro, 0 se è passato.
 */
export function daysLeftInMonth(month: string, todayStr: string): number {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  const current = todayStr.slice(0, 7)
  if (month < current) return 0
  if (month > current) return last
  return last - Number(todayStr.slice(8, 10)) + 1
}

/** Quanto si può spendere al giorno per restare nel budget (centesimi, arrotondato per difetto). */
export function perDay(left: number, days: number): number | null {
  if (left <= 0 || days <= 0) return null
  return Math.floor(left / days)
}

// ---------- Fase 5: confronti, previsione, patrimonio, riepilogo ----------

/** 'AAAA-MM' spostato di `delta` mesi. */
function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function lastDay(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
}

export interface CategoryChange {
  category: Category
  current: number
  /** Media dei mesi precedenti (centesimi). */
  average: number
  diff: number
  /** diff / average; null se la categoria non c'era nei mesi precedenti. */
  ratio: number | null
}

/**
 * Categorie (principali) che nel mese cambiano di più rispetto alla media dei `months` mesi precedenti.
 * Si mostrano solo differenze che contano: almeno 10 € e almeno il 20%.
 * Con `throughDay` (mese in corso) si confrontano gli stessi giorni: dal 1° a quel giorno, sia qui sia nei mesi
 * prima. Altrimenti a inizio mese ogni categoria risulterebbe «meno della media» solo perché il mese non è finito.
 */
export function categoryChanges(
  rows: Transaction[],
  month: string,
  kind: CategoryKind,
  categories: Category[],
  months = 3,
  throughDay = 31,
): CategoryChange[] {
  if (throughDay < 31) {
    // L'ultimo giorno di un mese corto vale come mese intero (il 30 aprile si confronta con tutto marzo)
    const whole = throughDay >= Number(lastDay(month).slice(8))
    if (!whole) rows = rows.filter((t) => Number(t.date.slice(8, 10)) <= throughDay)
  }
  const now = new Map(byCategory(periodRows(rows, { kind: 'mese', month }), kind, categories).map((g) => [g.category.id, g]))
  const past = new Map<string, number>()
  for (let i = 1; i <= months; i++) {
    for (const g of byCategory(periodRows(rows, { kind: 'mese', month: addMonths(month, -i) }), kind, categories)) {
      past.set(g.category.id, (past.get(g.category.id) ?? 0) + g.total)
    }
  }
  // Senza storia (es. primo mese di utilizzo) non ha senso confrontare
  if (past.size === 0) return []
  const ids = new Set([...now.keys(), ...past.keys()])
  const map = new Map(categories.map((c) => [c.id, c]))
  const out: CategoryChange[] = []
  for (const id of ids) {
    const category = map.get(id)
    if (!category) continue
    const current = now.get(id)?.total ?? 0
    const average = Math.round((past.get(id) ?? 0) / months)
    const diff = current - average
    const ratio = average > 0 ? diff / average : null
    if (Math.abs(diff) < 1000) continue
    if (ratio !== null && Math.abs(ratio) < 0.2) continue
    out.push({ category, current, average, diff, ratio })
  }
  return out.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
}

export interface Pace {
  /** Uscite registrate finora nel mese (fino a oggi compreso per il mese in corso). */
  spent: number
  /** Spesa media al giorno. */
  perDay: number
  /** Stima delle uscite a fine mese (solo mese in corso, dal 3° giorno), o null. */
  projected: number | null
  daysElapsed: number
  daysInMonth: number
}

/** Ritmo di spesa del mese: media al giorno e, per il mese in corso, stima di fine mese (proporzionale). */
export function monthPace(rows: Transaction[], month: string, todayStr: string): Pace | null {
  const current = todayStr.slice(0, 7)
  if (month > current) return null
  const daysInMonth = Number(lastDay(month).slice(8))
  const isCurrent = month === current
  const daysElapsed = isCurrent ? Number(todayStr.slice(8, 10)) : daysInMonth
  let spent = 0
  for (const t of rows) {
    if (t.deletedAt !== null || t.type !== 'uscita' || !t.date.startsWith(month + '-')) continue
    if (isCurrent && t.date > todayStr) continue
    spent += total(t)
  }
  const perDay = Math.round(spent / daysElapsed)
  const projected = isCurrent && daysElapsed >= 3 ? Math.round((spent / daysElapsed) * daysInMonth) : null
  return { spent, perDay, projected, daysElapsed, daysInMonth }
}

export interface WorthPoint {
  month: string
  /** Patrimonio a fine mese, o null se nessun conto era ancora iniziato. */
  value: number | null
}

/**
 * Patrimonio (somma dei saldi) alla fine di ciascuno degli ultimi `n` mesi.
 * Contano i conti attivi già iniziati a quella data: gli stessi del patrimonio in Conti (`netWorth`), così
 * l'ultimo punto coincide con quel totale. Quelli archiviati non contano.
 * Per il mese in corso: alla data di oggi.
 */
export function netWorthSeries(accounts: Account[], rows: Transaction[], endMonth: string, todayStr: string, n = 12): WorthPoint[] {
  const alive = accounts.filter((a) => a.deletedAt === null && !a.archived)
  // Un solo passaggio sui movimenti in ordine di data, con un saldo progressivo per conto: prima si
  // ricalcolava il saldo di ogni conto da capo per ciascun mese (12 volte tutti i movimenti), e con
  // qualche anno di dati era la parte più lenta di Analisi. Stesso risultato di accountBalance().
  const txs = rows.filter((t) => t.deletedAt === null).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0))
  const running = new Map(alive.map((a) => [a.id, 0]))
  let next = 0
  const out: WorthPoint[] = []
  for (let i = n - 1; i >= 0; i--) {
    const month = addMonths(endMonth, -i)
    let end = lastDay(month)
    if (end > todayStr) end = todayStr
    for (; next < txs.length && txs[next].date <= end; next++) {
      const t = txs[next]
      for (const a of alive) {
        if (t.date < a.initialDate) continue
        const e = effectOn(a.id, t).amount
        if (e !== 0) running.set(a.id, running.get(a.id)! + e)
      }
    }
    if (month > todayStr.slice(0, 7)) {
      out.push({ month, value: null })
      continue
    }
    const started = alive.filter((a) => a.initialDate <= end)
    if (!started.length) {
      out.push({ month, value: null })
      continue
    }
    out.push({ month, value: started.reduce((s, a) => s + a.initialBalance + running.get(a.id)!, 0) })
  }
  return out
}

export interface MonthRecap {
  month: string
  income: number
  expense: number
  net: number
  /** Uscite del mese prima, per il confronto. */
  previousExpense: number
  top: { category: Category; total: number } | null
  count: number
}

export function monthRecap(rows: Transaction[], month: string, categories: Category[]): MonthRecap {
  const cur = periodRows(rows, { kind: 'mese', month })
  const prev = periodRows(rows, { kind: 'mese', month: addMonths(month, -1) })
  let income = 0
  let expense = 0
  for (const t of cur) {
    if (t.type === 'entrata') income += total(t)
    else if (t.type === 'uscita') expense += total(t)
  }
  const previousExpense = prev.filter((t) => t.type === 'uscita').reduce((s, t) => s + total(t), 0)
  const first = byCategory(cur, 'uscita', categories)[0]
  return {
    month,
    income,
    expense,
    net: income - expense,
    previousExpense,
    top: first ? { category: first.category, total: first.total } : null,
    count: cur.filter((t) => t.type !== 'trasferimento').length,
  }
}

export interface TagTotal {
  tag: string
  expense: number
  income: number
  count: number
}

/** Totali per etichetta nei movimenti indicati (trasferimenti esclusi), dalla spesa più alta. */
export function byTag(rows: Transaction[]): TagTotal[] {
  const map = new Map<string, TagTotal>()
  for (const t of rows) {
    if (t.deletedAt !== null || t.type === 'trasferimento') continue
    for (const tag of t.tags ?? []) {
      const k = tag.toLocaleLowerCase('it')
      const g = map.get(k) ?? { tag, expense: 0, income: 0, count: 0 }
      if (t.type === 'uscita') g.expense += total(t)
      else g.income += total(t)
      g.count++
      map.set(k, g)
    }
  }
  return [...map.values()].sort((a, b) => b.expense - a.expense || b.income - a.income || a.tag.localeCompare(b.tag, 'it'))
}

export interface MonthTotal {
  month: string
  income: number
  expense: number
}

/** Entrate e uscite per mese (trasferimenti esclusi), dal mese più recente: riepilogo dei risultati di Cerca. */
export function monthTotals(rows: Transaction[]): MonthTotal[] {
  const map = new Map<string, MonthTotal>()
  for (const t of rows) {
    if (t.deletedAt !== null || t.type === 'trasferimento') continue
    const month = t.date.slice(0, 7)
    const m = map.get(month) ?? { month, income: 0, expense: 0 }
    if (t.type === 'entrata') m.income += total(t)
    else m.expense += total(t)
    map.set(month, m)
  }
  return [...map.values()].sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0))
}
