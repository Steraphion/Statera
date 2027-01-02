# Collaudo end-to-end

Prove automatiche nel browser (Chrome + Playwright per Python), con soli dati di esempio.

- `collaudo.py` — percorre tutte le funzioni in emulazione Android (Pixel 7) e PC: conti, carte, movimenti
  (anche pagamento misto), saldi, dettaglio conto, ricerca, categorie, backup/ripristino, 5 ricariche di fila,
  uso senza rete, schermata di recupero con database non apribile.
  Uso: `npm run build && npx vite preview --port 4173` e poi `python3 qa/collaudo.py`.
  Indirizzo, Chrome e cartella delle foto sono in `comune.py` e si cambiano con `QA_BASE`, `QA_CHROME` e `QA_OUT`. I
  collaudi che dipendono dalla data hanno l'orologio fisso al 14/11/2026.
- `affidabilita.py` — v0.38: conferma prima di perdere un movimento a metà (Esc, Chiudi, sfondo; trascinamento da
  dentro a fuori su PC), saldi di oggi coi movimenti futuri a parte, categorie più usate sopra il tastierino, riga del
  budget al limite, dettaglio del conto a pezzi, cadenza di 3 mesi con etichette, fisse al mese, promemoria del
  backup, categoria usata che non si elimina. Su Android e PC. Uso come `collaudo.py`.
- `aggiornamento.py` — verifica il passaggio da una versione all'altra (avviso "Aggiorna", dati intatti). Uso:
  `python3 qa/aggiornamento.py <build vecchia> <build nuova>` (le serve da solo su `localhost:4174`).
- `profili.py` — profili sul dispositivo (v0.36.1): il profilo con i dati nascosto dalla 0.36.0 ricompare con conti e
  movimenti e ci si torna, rimozione di un profilo vuoto (e del suo database), conferma prima di un profilo nuovo,
  ritorno al profilo di prima; telefono e PC. Uso come `collaudo.py`.
- `sincronizzazione.py` — Fase 2 con Google e Drive **simulati** (nessun account reale), compresa la pagina di Google
  col ritorno all'app (primo accesso, «Riconnetti», accesso annullato, permesso estraneo nell'indirizzo ignorato) e la
  finestra che non risponde (avviso «Riconnetti» dopo il ritorno all'app): attivazione con password e
  chiave di recupero, secondo dispositivo con unione senza doppioni, modifiche e cancellazioni nei due sensi,
  permesso scaduto (senza modifiche da inviare nessuna finestra di Google, "Aggiornato alle … · Sincronizza" su
  telefono e PC; con modifiche rinnovo al primo tocco, non nel modulo del movimento; apertura dei backup), riconnessione, cambio password, terzo dispositivo con chiave di recupero, backup e ripristino,
  profili, scollegamento, uso senza rete. Uso come `collaudo.py`.
- `analisi.py` + `anno-di-esempio.js` — Fase 3: carica un anno di movimenti di esempio e controlla riquadri,
  barre per categoria, colonne mensili (suggerimento al passaggio e vista tabella), budget, passaggio a Cerca.
  Uso come `collaudo.py`.
- `ricorrenti.py` — movimenti ricorrenti: occorrenze automatiche recuperate all'avvio senza doppioni,
  "Da registrare" con conferma e salto, modifica, sospensione, eliminazione. Uso come `collaudo.py`.
- `esportazione.py` — CSV per Excel da Cerca e da Analisi: BOM UTF-8, separatore `;`, importi con la virgola,
  date gg/mm/aaaa, testo con `;` e virgolette, formule neutralizzate, periodo vuoto. Uso come `collaudo.py`.
- `inserimento.py` — Fase 4.1: calcoli nel campo importo e pulsante +, suggerimenti dalla descrizione (categoria,
  fonte e importo dell'ultima volta, frecce e Invio su PC), scorciatoie dell'icona (`#/movimenti/nuova-uscita`),
  ricerca per importo, icone delle scorciatoie nel manifest. Uso come `collaudo.py`.
- `preferiti.py` — Fase 4.2: preferito dal modulo (con e senza importo), un tocco registra con avviso "Annulla",
  preferito senza importo apre il modulo compilato, gestione (rinomina, ordine, eliminazione), riavvio.
  Il passaggio del database dalla versione 2 alla 3 (v0.14.0 → v0.15.0, dati intatti) è stato verificato con lo
  schema di `aggiornamento.py`. Uso come `collaudo.py`.
- `guida-saldo.py` — Fase 4.3: guida al primo avvio (tre passi, non nascondibile senza conti, sparisce a fine),
  budget con "circa X € al giorno" (solo mese in corso), Allinea saldo con anteprima, rettifica e caso "già
  giusto". Uso come `collaudo.py`.
- `blocco.py` — Fase 4.4: blocco con PIN e impronta (autenticatore virtuale WebAuthn di Chrome): attivazione con
  controllo dei PIN prevedibili, blocco/sblocco, impronta all'avvio ma non dopo "Blocca ora", tempi di blocco,
  copertura dei pannelli aperti ed Esc, inserimento a metà conservato, cambio PIN, attese dopo 5 errori, PIN
  dimenticato (eliminazione dei dati del dispositivo), disattivazione. Uso come `collaudo.py`.
- `approfondimenti.py` — Fase 5.1 con orologio fisso e un anno di dati di esempio: riepilogo del mese precedente
  nei primi 7 giorni (e poi non più), ritmo di spesa e stima di fine mese, confronto con la media dei 3 mesi
  prima, patrimonio nel tempo (grafico e tabella). Uso come `collaudo.py`.
- `etichette.py` — Fase 5.2: ripartizione su più categorie (riga che prende il resto, categoria principale,
  analisi, CSV una riga per categoria, ritorno a una sola categoria, somma sbagliata) ed etichette (chip, scheda
  in Analisi, filtro in Cerca). Uso come `collaudo.py`.
- `calendario-obiettivi.py` — Fase 5.3 con orologio fisso: calendario del mese (giorno scelto, movimenti del
  giorno, entrate segnate anche a parole, tinta per il giorno più caro, cambio mese) e obiettivi di risparmio (a
  mano con aggiunte, collegati al saldo di un conto, quanto al mese, eliminazione). Uso come `collaudo.py`.
- `importa.py` — Fase 5.4: import da CSV di un estratto conto (colonne riconosciute, tipo dal segno, categoria
  "Altro", riga con problema, doppioni saltati reimportando) e di un file esportato da Statera (categoria,
  sottocategoria, note, etichette; trasferimenti esclusi). Uso come `collaudo.py`.
- `icone.py` — v0.25: icona delle categorie (predefinita per le categorie iniziali, scelta nel modulo con
  anteprima, "Nessuna" mostra l'iniziale, salvata come chiave e solo se cambiata, visibile nell'elenco e nella
  scelta della categoria, conservata dopo il riavvio), su Android chiaro e PC scuro. Uso come `collaudo.py`.
- `tema-tastierino.py` — v0.26 e v0.32: scelta del tema e della palette in Altro → Aspetto (sei palette, più «Personalizzata» della v0.39: pannello «Personalizza i colori», anteprime, ripristino annullabile, tema del dispositivo che cambia, colori pronti prima dell'app; anteprime coi colori veri, riavvio, contrasti di ogni palette in chiaro e in scuro) (automatico, chiaro, scuro, conservata dopo il
  riavvio, colore della barra di sistema) e tastierino degli importi su telefono (cifre, virgola, somme, "=",
  cancella, "Fatto", Salva visibile, buoni solo cifre, tastierino in fondo alla pagina in Cerca; su PC tastiera
  normale). Uso come `collaudo.py`.
- `icona.py` — v0.29: logo e icone (bilancia a tratto). Manifest con icone any 16–512, maskable 192/512 e monochrome
  della dimensione dichiarata; any con angoli trasparenti, maskable piena, monochrome trasparente fuori dal simbolo;
  scorciatoie a 96 px; favicon ICO (16, 32, 48) e SVG; icona Apple 180 px; tutto nella cache per l'uso senza rete;
  logo nella barra laterale (indaco in chiaro, lilla col simbolo scuro in scuro), nascosto su telefono.
  Uso come `collaudo.py`.
- `movimento.py` — v0.30: movimento di pannelli e finestre su Android (sale dal basso) e PC (finestra centrata).
  Durate e curve uguali ai token (`--duration-slow`/`--ease-standard` in entrata, `--duration-base`/`--ease-exit` in
  uscita, anche per lo sfondo scurito), finestra ancora aperta e inattiva durante l'uscita, apertura da tastiera con
  focus nel pannello, Tab che non esce, chiusura con Esc (anche doppio), «Chiudi» e tocco sullo sfondo, focus che torna
  a «Nuovo movimento», riapertura durante l'uscita, blocco che arriva mentre un pannello si chiude (resta sopra, col
  focus sul PIN). Poi con «riduci animazioni»: durate a 0,01 ms (sfondo compreso), pannello subito al suo posto, Esc che
  chiude senza attesa. Le animazioni si osservano rallentate (CDP `Animation.setPlaybackRate`).
  Dalla v0.30.1: sul telefono il pannello sale senza tornare indietro (posizione fotogramma per fotogramma, finestra
  che non scorre) per quasi tutto `--duration-slow`; cambio di schermata con un anno di movimenti e processore
  rallentato 6 volte: la schermata compare intera (importo e posizione del riquadro principale non cambiano dopo la
  comparsa), in dissolvenza tra le sezioni, con spostamento verso il dettaglio conto e al ritorno; il modulo aperto
  sopra Movimenti non la nasconde; con «riduci animazioni» comparsa a 0,01 ms.
  Dalla v0.30.2: avviso a comparsa (da un preferito) che entra salendo ed esce in dissolvenza coi token, «Annulla» che
  lo sostituisce senza sovrapporne due; pannello e avviso riaperti mentre escono, poi richiusi, rifanno l'uscita;
  tastierino nel pannello che si apre in altezza e si chiude con «Fatto» in `--ease-exit`; in Cerca sale dal basso e
  resta fermo passando da «Importo da» a «Importo a».
  Dalla v0.31.1 su PC il conto si apre accanto all'elenco: si controlla che la schermata non si nasconda e che il
  dettaglio compaia in dissolvenza (`pane-in`) invece dello spostamento.
  Dalla v0.30.3: un movimento salvato apre la sua riga (o il giorno intero, se nuovo), uno eliminato la chiude in
  `--ease-exit` e «Annulla» la riapre ripristinando il dato; una descrizione lunga non allarga la riga; cambiando mese
  nessuna riga si anima; la barra del budget scorre al nuovo valore in `--duration-slow`. Uso come `collaudo.py`.
- `pc.py` — v0.31: schermate PC con orologio fisso (14/11/2026) e dati di esempio (un anno di movimenti, due budget,
  due preferiti, una bolletta da confermare). A 900, 1024, 1280 e 1440 px, in chiaro e in scuro: testo da 16 px
  (radice 17 px), barra laterale stretta sotto i 1200 px, contenuti larghi al massimo `--content-max-wide`, niente
  scorrimento orizzontale. Movimenti con la colonna di destra (da registrare, preferiti che vanno a capo, budget del
  mese, suggerimento delle scorciatoie), larga quanto il token o meno se l'elenco resterebbe sotto `--size-main-min`.
  Colonne regolabili: separatore con limiti dai token, trascinamento (anche oltre il massimo), scelta salvata e
  ritrovata dopo il riavvio, frecce (con Maiuscole), Inizio, Invio e doppio clic per la larghezza iniziale, frecce che
  non cambiano mese, finestra ristretta che non toglie spazio all'elenco. Barra laterale da stringere da 1200 px in su
  (in `--duration-base`, salvata, voci ancora trovabili per nome). Sul telefono nessuna di queste cose e lo stesso
  ordine di prima. Dalla v0.31.1, Conti: elenco e dettaglio affiancati (primo conto scelto, saldo di oggi,
  movimenti del mese in tabella col saldo dopo ognuno e il saldo a inizio mese), frecce ← → per il mese e ↑ ↓ per il
  conto senza riempire la cronologia, clic su un altro conto con indirizzo `#/conto/…`, schermata che non si
  nasconde né torna in cima e dettaglio in dissolvenza in `--duration-base`, Indietro, riga della tabella che apre il
  movimento, elenco regolabile col dettaglio mai sotto `--size-detail-min`, colonna del saldo nascosta quando il
  dettaglio è stretto (960 px). Sul telefono il conto si apre ancora nella sua schermata. Dalla v0.31.2, finestra del
  movimento: larga `--size-window-wide` e su due colonne da 900 px (importo, conto, data e descrizione a sinistra,
  categoria a destra con l'elenco più lungo; per i trasferimenti data a sinistra e altre scelte a destra), suggerimenti
  nella colonna di sinistra con frecce e Invio (che non salva), Invio sulla categoria che salva, Invio nelle note che va
  a capo e Ctrl+Invio che salva, Esc; a 800 px finestra `--size-window` a una colonna; sul telefono modulo in colonna.
  Dalla v0.31.3, scorciatoie: ? apre l'elenco (quattro gruppi, tasti come `<kbd>`), non dentro un campo né sopra
  un'altra finestra, Esc lo chiude, si apre anche dalla colonna di destra di Movimenti e da Altro (solo su PC); in
  Analisi ← → cambiano periodo. Con «riduci animazioni» barra laterale, dettaglio del conto e linea del separatore a
  0,01 ms. Passaggio 0.30.4 → 0.31.3 verificato con `aggiornamento.py` (avviso «Aggiorna», dati intatti).
  Uso come `collaudo.py`.
- `scelte.py` — v0.33: su telefono elenchi a tendina e date nel pannello dell'app invece di quello di Android
  (tocco annullato, voci e voce attuale, Esc senza cambiare, calendario con mesi e anni, Oggi, Cancella per le
  date facoltative, pannello sopra il modulo del movimento e in Cerca), in chiaro e in scuro; su PC restano i
  campi del sistema. Uso come `collaudo.py` (con una cartella come argomento salva anche le foto).
- `adattivo.py` — v0.34: PC adattivo con orologio fisso (14/11/2026) e dati di esempio. Classi di larghezza dell'area
  dei contenuti (`l-media` da 720 px, `l-larga` da 1100, `l-molto` da 1440 su `main.content`) alle soglie esatte e
  stringendo la barra laterale; tetto `--content-max-wide` (1880 px, centrata oltre), schermata accanto alla barra,
  Altro a una colonna. Movimenti a 1280, 1536, 1920 e 2560 px: importi in una riga, azioni rapide nella testata,
  elenco a colonne allineato alle intestazioni, colonna sinistra col calendario (un giorno porta l'elenco a quel
  giorno) e «Dove vanno i soldi», separatore che tiene conto della colonna in più; con pochi dati «Dove vanno i
  soldi» a destra o la colonna di destra assente. Conti: colonna Categoria col dettaglio largo, terza colonna col saldo
  del conto scelto e gli obiettivi. Analisi su due e tre colonne. Cerca: filtri sempre aperti, ultimi movimenti,
  tabella con la data, riepilogo per categoria e mese che restringe la ricerca. Maniglia del separatore nascosta,
  Cerca evidenziata nella barra. In chiaro e in scuro; sul telefono nulla di tutto questo. Uso come `collaudo.py`
  (`QA_BASE` per un altro indirizzo).
- `conti-carte.py` — v0.35: Conti divisi per tipo (conti correnti, carte prepagate, contanti, buoni pasto, altri
  conti) col totale di ogni gruppo nell'intestazione e il patrimonio di tutti; carta di debito creata insieme al conto
  («Carta collegata», solo per conto corrente e altro) e mostrata sotto il suo conto; nessuna sezione «Carte di
  debito»; dal dettaglio del conto (telefono e PC) carte del conto e «Aggiungi una carta» già sul conto giusto, niente
  carte per una prepagata; tocco sulla carta nell'elenco che apre la sua scheda, archiviazione; nel campo «Con» del
  movimento la carta col suo conto tra parentesi e le prepagate come conti; spesa con la prepagata che scala il suo
  gruppo; «Ordina» che sposta solo dentro il gruppo; conto «Altro» con carta passato a «Carta prepagata» (cambia
  gruppo col suo saldo, tiene la carta, che si apre col conto giusto e si rinomina). Su Android e PC. Il passaggio
  0.34.0 → 0.35.0 con un conto corrente, la sua carta e un conto «Altro» è stato verificato con lo schema di
  `aggiornamento.py` (avviso «Aggiorna», gruppi e totali giusti, carta sotto il suo conto). Dalla v0.35.1, fonti
  senza doppioni: nel campo «Con» delle uscite la carta al posto del suo conto, nel campo «Su» delle entrate solo
  conti, tornando a «Uscita» l'ultima fonte usata (anche in `collaudo.py`, col pagamento misto carta + buoni).
  Uso come `collaudo.py`.
- `categorie-nuove.py` — v0.36: «+ Nuova categoria» dal modulo del movimento (uscita ed entrata): scheda sopra il
  movimento col tipo fissato e senza rinnovo dell'accesso Google, icona proposta dal nome o scelta a mano, Invio su PC
  che salva la categoria e non il movimento, categoria già scelta con importo e descrizione intatti, movimento salvato
  con la categoria nuova, doppione fermato con un messaggio chiaro, Esc che chiude solo la scheda, categoria che resta
  anche senza salvare il movimento e che compare in Altro → Categorie al suo posto. Su Android e PC. Uso come `collaudo.py`.
