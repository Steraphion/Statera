/**
 * MODELLO DATI DI STATERA
 * - Importi: interi in centesimi (1234 = 12,34 €)
 * - Date contabili: stringhe 'AAAA-MM-GG'
 * - Timestamp tecnici: millisecondi (Date.now())
 * - Colori: chiave di una tinta definita in tokens.css ('s1'…'s16'), mai un colore fisso
 */

/** Campi comuni a ogni record: servono alla sincronizzazione (Fase 2). */
export interface Base {
  id: string
  createdAt: number
  updatedAt: number
  /** Cancellazione logica: il record resta, così la cancellazione si propaga agli altri dispositivi. */
  deletedAt: number | null
}

export type SwatchKey =
  | 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 's7' | 's8'
  | 's9' | 's10' | 's11' | 's12' | 's13' | 's14' | 's15' | 's16'

/** 'carta_prepagata' dalla v0.35: carta ricaricabile con un saldo suo (non collegata a un conto). */
export type AccountType = 'contanti' | 'conto_corrente' | 'carta_prepagata' | 'buoni_pasto' | 'altro'

export interface Account extends Base {
  name: string
  type: AccountType
  /** Saldo alla data iniziale (per i buoni pasto: initialVouchers × voucherValue). */
  initialBalance: number
  /** Da questa data in poi i movimenti modificano il saldo. */
  initialDate: string
  /** Solo buoni pasto: valore nominale di un buono, in centesimi. */
  voucherValue: number | null
  /** Solo buoni pasto: numero di buoni alla data iniziale. */
  initialVouchers: number | null
  color: SwatchKey
  order: number
  archived: boolean
}

export interface Card extends Base {
  name: string
  /** Conto da cui la carta preleva. */
  accountId: string
  order: number
  archived: boolean
}

export type CategoryKind = 'entrata' | 'uscita'

export interface Category extends Base {
  name: string
  kind: CategoryKind
  /** null = categoria principale; altrimenti id della categoria madre. */
  parentId: string | null
  color: SwatchKey
  order: number
  archived: boolean
  /** Solo categorie principali di spesa: budget mensile in centesimi (assente/null = nessun budget). */
  monthlyBudget?: number | null
  /**
   * Chiave dell'icona (es. 'spesa', vedi CATEGORY_ICONS in src/lib/icons.ts), mai il disegno.
   * Assente = icona predefinita (le categorie iniziali ne hanno una); null = nessuna icona, si vede l'iniziale.
   */
  icon?: string | null
}

export type TransactionType = 'entrata' | 'uscita' | 'trasferimento'

/** Una parte di un movimento: da quale conto/carta e quanto. */
export interface TransactionPart {
  accountId: string
  cardId: string | null
  /** Importo positivo in centesimi. */
  amount: number
  /** Solo buoni pasto: numero di buoni e valore unitario al momento del movimento. */
  vouchers: number | null
  voucherValue: number | null
}

export interface Transaction extends Base {
  type: TransactionType
  date: string
  categoryId: string | null
  description: string
  notes: string
  /** Una parte = pagamento normale; più parti = pagamento misto. Per i trasferimenti: il conto di origine. */
  parts: TransactionPart[]
  /** Solo trasferimenti: conto di destinazione. */
  toAccountId: string | null
  /** Indice derivato: tutti i conti coinvolti (per le ricerche veloci). */
  accountIds: string[]
  /** Etichette libere (es. "Vacanze estate"). Dalla v0.19; può mancare. */
  tags?: string[]
  /**
   * Ripartizione su più categorie (almeno 2, somma = totale). Dalla v0.19; può mancare.
   * `categoryId` resta valorizzato con la categoria della parte più grande.
   */
  splits?: Split[]
}

export interface Split {
  categoryId: string
  amount: number
}

/**
 * Dalla v0.38 anche 'bisettimanale' … 'semestrale'. Sono valori nuovi di `frequency`, non un campo in più:
 * una versione precedente dell'app li tratta come annuali, quindi non registra mai movimenti di troppo.
 */
export type Frequency =
  | 'settimanale'
  | 'bisettimanale'
  | 'mensile'
  | 'bimestrale'
  | 'trimestrale'
  | 'semestrale'
  | 'annuale'

/** Parte di un modello ricorrente: come nel modulo (fonte = 'a:<conto>' o 'c:<carta>'). */
export interface RecurringPart {
  source: string
  amount: number
  vouchers: number | null
}

/** Movimento che si ripete (stipendio, affitto, abbonamenti…). */
export interface Recurring extends Base {
  type: TransactionType
  parts: RecurringPart[]
  categoryId: string | null
  toAccountId: string | null
  description: string
  notes: string
  /** Etichette dei movimenti generati. Dalla v0.38; può mancare. */
  tags?: string[]
  frequency: Frequency
  /** Data della prima occorrenza: fissa il giorno (della settimana, del mese, dell'anno). */
  startDate: string
  /** Ultima data possibile (compresa), o null. */
  endDate: string | null
  /** Occorrenze già gestite (registrate o saltate) a partire da startDate. */
  done: number
  /** true = registra da solo; false = chiede conferma. */
  auto: boolean
  paused: boolean
}

/** Movimento preferito: si registra con un tocco dalla schermata Movimenti. */
export interface Template extends Base {
  /** Nome breve sul pulsante (es. "Caffè"). */
  name: string
  type: TransactionType
  /** Come nei ricorrenti; importo 0 senza buoni = "chiedi l'importo". */
  parts: RecurringPart[]
  categoryId: string | null
  toAccountId: string | null
  description: string
  order: number
}

/** Obiettivo di risparmio (Fase 5). */
export interface Goal extends Base {
  name: string
  /** Importo da raggiungere, in centesimi. */
  target: number
  /** Conto dedicato: il progresso è il suo saldo. Se null si usa `saved`. */
  accountId: string | null
  /** Accantonato a mano, in centesimi (se non c'è un conto dedicato). */
  saved: number
  /** Data entro cui raggiungerlo, o null. */
  dueDate: string | null
  color: SwatchKey
  archived: boolean
}

export interface Meta {
  key: string
  value: unknown
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  conto_corrente: 'Conto corrente',
  carta_prepagata: 'Carta prepagata',
  contanti: 'Contanti',
  buoni_pasto: 'Buoni pasto',
  altro: 'Altro',
}

export const SWATCHES: SwatchKey[] = [
  's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8',
  's9', 's10', 's11', 's12', 's13', 's14', 's15', 's16',
]

/** Nome di ogni tinta, letto dagli screen reader e mostrato al passaggio del mouse. */
export const SWATCH_NAMES: Record<SwatchKey, string> = {
  s1: 'Verde', s2: 'Terracotta', s3: 'Blu', s4: 'Nocciola', s5: 'Viola', s6: 'Petrolio', s7: 'Rosa', s8: 'Oliva',
  s9: 'Rosso', s10: 'Ambra', s11: 'Indaco', s12: 'Prugna', s13: 'Verde bosco', s14: 'Bordeaux', s15: 'Ardesia', s16: 'Lavanda',
}
