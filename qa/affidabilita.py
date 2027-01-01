"""Collaudo v0.38 (dati di esempio, orologio fisso al 14/11/2026): niente dati persi, saldi di oggi, scelte rapide.

- Modulo del movimento: con qualcosa di scritto Esc, Chiudi e il tocco sullo sfondo chiedono conferma («Continua a
  scrivere» conserva tutto, «Scarta» chiude); senza niente di scritto si chiude subito. Su PC trascinare da dentro
  a fuori non chiude.
- Saldi di oggi: un movimento futuro non cambia patrimonio, gruppo e conto, e si vede a parte.
- Telefono: categorie più usate sotto l'importo, visibili col tastierino; riga del budget al limite in Movimenti;
  dettaglio del conto a pezzi (i mesi precedenti su richiesta).
- Ricorrenti: nuova cadenza, etichette conservate, entrate e uscite fisse al mese.
- Promemoria del backup in Movimenti, che si può rimandare.
- Errori leggibili eliminando una categoria o un conto usati da una ripetizione.
Uso come `collaudo.py`.
"""
import asyncio, json, re
from playwright.async_api import async_playwright
from comune import BASE, CHROME, NOW, OUT
results = []
def check(name, ok, info=""):
    results.append(ok); print(("PASS " if ok else "FAIL ") + name + (f"  [{info}]" if info and not ok else ""))

# Un conto, movimenti di due anni (spesa quasi ogni giorno), uno futuro, un budget quasi esaurito
SEED = """async () => {
  const d = await new Promise((r) => { const q = indexedDB.open('statera-locale'); q.onsuccess = () => r(q.result) })
  const tx = d.transaction(['accounts', 'categories', 'transactions', 'meta'], 'readwrite')
  const base = { createdAt: 1, updatedAt: 1, deletedAt: null }
  tx.objectStore('accounts').put({ ...base, id: 'c1', name: 'Conto di prova', type: 'conto_corrente', initialBalance: 1000000, initialDate: '2024-11-01', voucherValue: null, initialVouchers: null, color: 's1', order: 1, archived: false })
  const mv = (id, date, categoryId, amount) => tx.objectStore('transactions').put({ ...base, id, type: 'uscita', date, categoryId: 'seed-uscita-' + categoryId, description: 'Prova ' + id, notes: '', parts: [{ accountId: 'c1', cardId: null, amount, vouchers: null, voucherValue: null }], toAccountId: null, accountIds: ['c1'] })
  for (let i = 0; i < 400; i++) {
    const g = new Date(2026, 10, 14 - Math.floor(i * 1.8))
    mv('m' + i, `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}`, ['svago', 'pasti-fuori', 'svago', 'trasporti'][i % 4], 1000)
  }
  mv('futuro', '2026-11-28', 'casa', 50000)
  const cats = tx.objectStore('categories')
  const q = cats.get('seed-uscita-svago'); q.onsuccess = () => cats.put({ ...q.result, monthlyBudget: 4500 })
  tx.objectStore('meta').put({ key: 'guidaChiusa', value: true })
  await new Promise((r) => (tx.oncomplete = r)); d.close()
}"""
ALIVE = """() => new Promise(res => { const q = indexedDB.open('statera-locale'); q.onsuccess = () => {
  const r = q.result.transaction('transactions').objectStore('transactions').getAll();
  r.onsuccess = () => { q.result.close(); res(r.result.filter(t => t.deletedAt === null && !t.id.startsWith('m')).map(t => ({ d: t.date, a: t.parts[0].amount, tags: t.tags ?? [], n: t.description }))) } } })"""

async def run(b, p, label, opts, phone):
    print(f"\n===== {label} =====")
    ctx = await b.new_context(**opts, locale="it-IT"); await ctx.clock.set_fixed_time(NOW)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    await pg.goto(BASE + "/#/movimenti"); await pg.wait_for_selector("nav", state="attached"); await pg.wait_for_timeout(500)
    await pg.evaluate(SEED); await pg.reload(); await pg.wait_for_timeout(900)
    dialog = pg.locator("dialog[open]:not([data-leaving])"); ask = pg.get_by_role("alertdialog")
    amount = pg.get_by_label("Importo (€)")
    async def open_new():
        await pg.evaluate("location.hash = '/movimenti/nuovo'"); await dialog.wait_for(); await pg.wait_for_timeout(500)

    # promemoria del backup
    rem = pg.get_by_role("heading", name="Metti al sicuro i dati")
    check(f"{label}: promemoria del backup", await rem.count() == 1)
    alert = pg.locator("a.alert")
    check(f"{label}: riga del budget solo sul telefono", await alert.count() == (1 if phone else 0), str(await alert.count()))
    if phone: check(f"{label}: budget al limite scritto", "Svago" in await alert.inner_text() and "restano" in await alert.inner_text(), await alert.inner_text())
    await pg.screenshot(path=f"{OUT}/affid-{label}-movimenti.png")
    await pg.get_by_role("button", name="Più avanti").click(); await pg.wait_for_timeout(300); await pg.reload(); await pg.wait_for_timeout(700)
    check(f"{label}: promemoria rimandato, anche dopo un riavvio", await rem.count() == 0)

    # modulo: conferma prima di perdere quello che si è scritto
    await open_new(); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(500)
    check(f"{label}: vuoto, Esc chiude subito", await dialog.count() == 0)
    await open_new()
    quick = pg.get_by_role("group", name="Categorie più usate")
    if phone:
        await amount.tap(); await pg.wait_for_timeout(400)
        names = [x.strip() for x in await quick.get_by_role("button").all_inner_texts()]
        check(f"{label}: categorie più usate in ordine", names[0] == "Svago" and set(names) >= {"Pasti fuori", "Trasporti"}, json.dumps(names))
        box, pad = await quick.bounding_box(), await pg.locator(".keypad").bounding_box()
        check(f"{label}: visibili sopra il tastierino", box["y"] + box["height"] <= pad["y"], f"{box} {pad}")
        await pg.screenshot(path=f"{OUT}/affid-{label}-modulo.png")
        await quick.get_by_role("button", name="Pasti fuori").tap()
        check(f"{label}: un tocco sceglie la categoria", await pg.locator(".cat-list [aria-checked=true]").inner_text() != "" and "Pasti fuori" in await pg.locator("legend", has_text="Categoria").inner_text())
    else:
        check(f"{label}: niente scelte rapide (l'elenco è già tutto visibile)", await quick.count() == 0)
    await amount.fill("12,30"); await pg.get_by_label("Descrizione").fill("Da non perdere")
    await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
    if await ask.count() == 0: await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)  # il primo Esc chiude i suggerimenti
    check(f"{label}: Esc chiede conferma", await ask.count() == 1 and await dialog.count() == 1)
    await pg.screenshot(path=f"{OUT}/affid-{label}-conferma.png")
    await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
    check(f"{label}: di nuovo Esc torna al modulo", await ask.count() == 0 and await amount.input_value() == "12,30", str(await dialog.count()))
    vp = pg.viewport_size
    await pg.mouse.click(vp["width"] / 2 if phone else 20, 8); await pg.wait_for_timeout(300)
    check(f"{label}: tocco sullo sfondo chiede conferma", await ask.count() == 1)
    await pg.get_by_role("button", name="Continua a scrivere").click(); await pg.wait_for_timeout(200)
    check(f"{label}: «Continua» conserva tutto", await pg.get_by_label("Descrizione").input_value() == "Da non perdere")
    if not phone:
        r = await pg.get_by_label("Descrizione").bounding_box()
        await pg.mouse.move(r["x"] + 60, r["y"] + 10); await pg.mouse.down(); await pg.mouse.move(15, 15, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(300)
        check(f"{label}: trascinare da dentro a fuori non chiude e non chiede", await ask.count() == 0 and await dialog.count() == 1)
    await pg.get_by_role("button", name="Chiudi").click(); await pg.get_by_role("button", name="Scarta").click(); await pg.wait_for_timeout(500)
    check(f"{label}: «Scarta» chiude senza salvare", await dialog.count() == 0 and len(await pg.evaluate(ALIVE)) == 1)
    # in modifica: senza cambi si chiude subito
    await pg.locator(".list-row, .row", has_text="Prova m0").first.click(); await dialog.wait_for(); await pg.wait_for_timeout(400)
    await pg.get_by_role("button", name="Chiudi").click(); await pg.wait_for_timeout(500)
    check(f"{label}: modifica senza cambi, chiude subito", await dialog.count() == 0)

    # saldi di oggi: 10.000 − 400 × 10 = 6.000; con il movimento futuro 5.500
    await pg.goto(BASE + "/#/conti"); await pg.wait_for_timeout(700)
    tot = (await pg.locator(".total").inner_text()).replace("\xa0", " ")
    check(f"{label}: patrimonio di oggi, futuro a parte", "6.000,00 €" in tot and "Con i movimenti futuri: 5.500,00 €" in tot, tot)
    grp = (await pg.locator(".group-total").first.inner_text()).replace("\xa0", " ")
    check(f"{label}: gruppo col saldo di oggi", grp == "6.000,00 €", grp)
    await pg.screenshot(path=f"{OUT}/affid-{label}-conti.png")
    await pg.goto(BASE + "/#/conto/c1"); await pg.wait_for_timeout(700)
    txt = (await pg.locator("main").inner_text()).replace("\xa0", " ")
    check(f"{label}: saldo del conto di oggi, futuro a parte", "6.000,00 €" in txt and "Con i movimenti futuri: 5.500,00 €" in txt)
    if phone:
        rows = pg.locator("main .list li"); n0 = await rows.count(); more = pg.get_by_role("button", name=re.compile("^Mostra i mesi precedenti"))
        check(f"{label}: dettaglio del conto a pezzi", 100 <= n0 < 140 and await more.count() == 1, str(n0))
        await more.scroll_into_view_if_needed(); await pg.screenshot(path=f"{OUT}/affid-{label}-altri-mesi.png")
        while await more.count(): await more.click(); await pg.wait_for_timeout(150)
        check(f"{label}: su richiesta tutti i movimenti e il saldo iniziale", await rows.count() == 401 and await pg.get_by_text("Saldo iniziale", exact=True).count() == 1, str(await rows.count()))

    # ricorrenti: ogni 3 mesi, con etichetta
    await pg.goto(BASE + "/#/ricorrenti"); await pg.wait_for_timeout(500)
    await pg.get_by_role("button", name="Ripetizione").click(); await dialog.wait_for(); await pg.wait_for_timeout(400)
    await amount.fill("90"); await pg.locator(".cat-list").get_by_role("radio", name=re.compile("^Abbonamenti")).click()
    await pg.get_by_label("Descrizione").fill("Assicurazione"); await pg.locator("dialog input[type=date]").first.fill("2026-08-10")
    await pg.get_by_role("button", name="+ Aggiungi etichette").click(); await pg.get_by_label("Etichette").fill("auto")
    await pg.locator("dialog select", has=pg.locator("option[value=trimestrale]")).select_option("trimestrale")
    check(f"{label}: cadenza descritta", await pg.get_by_text("Ogni 3 mesi, il giorno 10").count() == 1)
    await pg.get_by_role("button", name="Salva", exact=True).click(); await pg.wait_for_timeout(600)
    box = (await pg.get_by_role("region", name="Al mese, in media").inner_text()).replace("\xa0", " ")
    check(f"{label}: uscite fisse al mese (90 € ogni 3 mesi = 30 €)", "30,00 €" in box, box)
    await pg.screenshot(path=f"{OUT}/affid-{label}-ricorrenti.png")
    await pg.reload(); await pg.wait_for_timeout(900)
    got = [x for x in await pg.evaluate(ALIVE) if x["n"] == "Assicurazione"]
    check(f"{label}: 10 agosto e 10 novembre, con l'etichetta", [(x["d"], x["tags"]) for x in got] == [("2026-08-10", ["auto"]), ("2026-11-10", ["auto"])], json.dumps(got))

    # categoria usata: errore chiaro e niente di eliminato
    await pg.goto(BASE + "/#/categorie"); await pg.wait_for_timeout(500)
    await pg.get_by_role("button", name=re.compile("Abbonamenti")).first.click(); await dialog.wait_for(); await pg.wait_for_timeout(400)
    await pg.get_by_role("button", name="Elimina", exact=True).click(); await pg.get_by_role("button", name="Conferma eliminazione").click(); await pg.wait_for_timeout(400)
    al = await pg.locator("dialog [role=alert]").inner_text() if await pg.locator("dialog [role=alert]").count() else ""
    check(f"{label}: categoria usata, non si elimina e dice perché", "è usata da" in al, al)
    check(f"{label}: nessun errore in console", not errs, "; ".join(errs[:3]))
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        await asyncio.gather(
            run(b, p, "Android", {**p.devices["Pixel 7"]}, True),
            run(b, p, "PC", {"viewport": {"width": 1366, "height": 800}}, False),
        )
        await b.close()
    print(f"\n{sum(results)}/{len(results)} controlli superati")
    raise SystemExit(0 if all(results) else 1)
asyncio.run(main())
