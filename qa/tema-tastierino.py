"""Collaudo v0.26: scelta del tema (Automatico/Chiaro/Scuro) e tastierino degli importi su telefono."""
import asyncio, re, json
from playwright.async_api import async_playwright
from comune import BASE, CHROME, OUT
results = []
def check(name, ok, info=""):
    results.append(ok); print(("PASS " if ok else "FAIL ") + name + (f"  [{info}]" if info and not ok else ""))
async def store(pg, name):
    return await pg.evaluate("""(name) => new Promise(res => { const q = indexedDB.open('statera-locale'); q.onsuccess = () => {
      const r = q.result.transaction(name).objectStore(name).getAll();
      r.onsuccess = () => { q.result.close(); res(r.result.filter(t => t.deletedAt === null)) } } })""", name)
async def state(pg):
    return await pg.evaluate("""() => ({ theme: document.documentElement.dataset.theme,
      bg: getComputedStyle(document.body).backgroundColor, meta: [...document.querySelectorAll('meta[name=theme-color]')].map(m => m.content),
      saved: localStorage.getItem('statera.tema') })""")
async def pick_theme(pg, name):
    await pg.goto(BASE + "/#/altro"); await pg.wait_for_timeout(300)
    await pg.get_by_role("radiogroup", name="Tema").get_by_role("radio", name=name).click(); await pg.wait_for_timeout(200)
PALETTES = ["indaco", "zafferano", "petrolio", "ciclamino", "ottone", "lime"]
TOKENS_JS = """() => { const c = getComputedStyle(document.documentElement); const o = {};
  for (const n of ['bg','surface','surface-2','text','text-muted','primary','on-primary','accent','accent-soft','income','fab','on-fab'])
    o[n] = c.getPropertyValue('--color-' + n).trim();
  o['toast-bg'] = c.getPropertyValue('--toast-bg').trim(); o['toast-action'] = c.getPropertyValue('--toast-action').trim(); return o }"""
PAIRS = [("text", "bg", 4.5), ("text", "surface", 4.5), ("text-muted", "surface", 4.5), ("text-muted", "bg", 4.5),
         ("on-primary", "primary", 4.5), ("accent", "surface", 4.5), ("accent", "accent-soft", 4.5),
         ("income", "surface", 4.5), ("on-fab", "fab", 4.5), ("toast-action", "toast-bg", 4.5), ("primary", "bg", 3)]
def _lum(h):
    h = h.lstrip("#")
    if len(h) == 3: h = "".join(x * 2 for x in h)  # il CSS compilato accorcia #ffffff in #fff
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def contrast(a, b):
    la, lb = sorted([_lum(a), _lum(b)], reverse=True); return (la + 0.05) / (lb + 0.05)
LIGHT_BG, DARK_BG = "rgb(244, 245, 251)", "rgb(14, 15, 22)"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        for label, opts, phone in [("Android scuro", {**p.devices["Pixel 7"], "color_scheme": "dark"}, True), ("PC chiaro", {"viewport": {"width": 1366, "height": 800}, "color_scheme": "light"}, False)]:
            print(f"\n===== {label} =====")
            ctx = await b.new_context(**opts, locale="it-IT"); pg = await ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            await pg.goto(BASE + "/#/movimenti"); await pg.wait_for_selector("nav", state="attached"); await pg.wait_for_timeout(300)
            st = await state(pg)
            sys_theme = "dark" if phone else "light"
            check(f"{label}: all'inizio segue il sistema", st["theme"] == sys_theme and st["bg"] == (DARK_BG if phone else LIGHT_BG) and st["saved"] is None, json.dumps(st))
            other, other_name = ("light", "Chiaro") if phone else ("dark", "Scuro")
            await pick_theme(pg, other_name)
            st = await state(pg)
            check(f"{label}: scelta '{other_name}' applicata subito", st["theme"] == other and st["bg"] == (LIGHT_BG if phone else DARK_BG) and st["saved"] == other, json.dumps(st))
            check(f"{label}: colore della barra di sistema aggiornato", all(m.lower() == ("#f4f5fb" if phone else "#0e0f16") for m in st["meta"]), json.dumps(st["meta"]))
            await pg.reload(); await pg.wait_for_timeout(300)
            first = await pg.evaluate("() => document.documentElement.dataset.theme")
            check(f"{label}: la scelta resta dopo il riavvio", first == other)
            await pick_theme(pg, "Automatico")
            st = await state(pg)
            check(f"{label}: 'Automatico' torna al sistema", st["theme"] == sys_theme and st["saved"] is None, json.dumps(st))
            # palette: scelta, anteprime, riavvio e contrasti di ognuna nei due temi
            await pg.goto(BASE + "/#/altro"); await pg.wait_for_timeout(300)
            colori = pg.get_by_role("radiogroup", name="Colori")
            n_pal = await colori.get_by_role("radio").count()
            check(f"{label}: sei palette più «Personalizzata», Indaco morbido scelta", n_pal == 7 and await colori.get_by_role("radio", name="Indaco morbido").get_attribute("aria-checked") == "true")
            prev = await colori.locator("[data-palette=petrolio] .box").evaluate("e => getComputedStyle(e).backgroundColor")
            check(f"{label}: ogni anteprima mostra i colori della sua palette", prev in ("rgb(10, 102, 112)", "rgb(76, 201, 211)"), prev)
            await colori.get_by_role("radio", name="Petrolio").click(); await pg.wait_for_timeout(200)
            st = await pg.evaluate("() => [document.documentElement.dataset.palette, localStorage.getItem('statera.colori'), getComputedStyle(document.body).backgroundColor]")
            check(f"{label}: Petrolio applicata subito e salvata", st[0] == "petrolio" and st[1] == "petrolio" and st[2] in ("rgb(239, 244, 244)", "rgb(7, 18, 20)"), json.dumps(st))
            await pg.reload(); await pg.wait_for_timeout(300)
            check(f"{label}: la palette resta dopo il riavvio", await pg.evaluate("() => document.documentElement.dataset.palette") == "petrolio")
            low = []
            for pal in PALETTES:
                for th in ("light", "dark"):
                    await pg.evaluate("([p, t]) => { document.documentElement.dataset.palette = p; document.documentElement.dataset.theme = t }", [pal, th])
                    v = await pg.evaluate(TOKENS_JS)
                    for a_, b_, need in PAIRS:
                        r = contrast(v[a_], v[b_])
                        if r < need: low.append(f"{pal}/{th} {a_} su {b_} {r:.2f}")
            check(f"{label}: contrasti a norma in tutte le palette, chiare e scure", not low, "; ".join(low[:4]))
            # Personalizzata (v0.39): colori scelti nel pannello, chiaro e scuro dalle stesse scelte, già pronti al riavvio
            tema = pg.get_by_role("radiogroup", name="Tema")
            await tema.get_by_role("radio", name="Automatico").click(); await pg.wait_for_timeout(200)
            await colori.get_by_role("radio", name="Personalizzata").click(); await pg.wait_for_timeout(200)
            await pg.get_by_role("button", name="Personalizza i colori").click(); await pg.wait_for_timeout(500)
            foglio = pg.get_by_role("dialog", name="Personalizza i colori")
            check(f"{label}: in vista cinque colori", await foglio.locator(".slot").count() == 5)
            await foglio.get_by_role("button", name="Colore principale").click()
            await foglio.get_by_label("Codice del colore").fill("B3261E"); await pg.wait_for_timeout(200)
            # La ruota: un tocco a destra dal centro (tinta 90 gradi), poi la barra della luminosità e un codice sbagliato
            await foglio.get_by_role("button", name="Colore principale").click()
            await foglio.get_by_role("radio", name="Nel tema chiaro" if phone else "Nel tema scuro").click()
            await foglio.get_by_role("button", name="Riquadro del saldo").click()
            ruota = foglio.get_by_role("slider", name="Riquadro del saldo: ruota dei colori")
            await ruota.scroll_into_view_if_needed(); bx = await ruota.bounding_box()
            await pg.mouse.move(bx["x"] + bx["width"] * 0.5, bx["y"] + bx["height"] * 0.5); await pg.mouse.down()
            await pg.mouse.move(bx["x"] + bx["width"] * 0.95, bx["y"] + bx["height"] * 0.5, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(200)
            scelto = (await foglio.get_by_label("Codice del colore").input_value()).lower()
            rr, gg, bb = (int(scelto[i:i + 2], 16) for i in (1, 3, 5))
            check(f"{label}: trascinando sulla ruota si sceglie il colore toccato", gg >= rr > bb, scelto)
            anteprima = await pg.evaluate("n => { const c = getComputedStyle(document.querySelector(`[data-preview=${n}]`)); return c.getPropertyValue('--color-balance').trim() }", "Chiaro" if phone else "Scuro")
            check(f"{label}: l'anteprima del tema scelto lo mostra identico", anteprima == scelto, anteprima)
            vero = await pg.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--color-balance').trim()")
            check(f"{label}: l'altro tema non cambia", vero != scelto, vero)
            await foglio.get_by_label("Luminosità").fill("40"); await pg.wait_for_timeout(100)
            piu_scuro = await foglio.get_by_label("Codice del colore").input_value()
            check(f"{label}: la barra cambia la luminosità", max(int(piu_scuro[i:i + 2], 16) for i in (1, 3, 5)) == 102, piu_scuro)
            await ruota.focus(); await pg.keyboard.press("ArrowRight"); await pg.wait_for_timeout(100)
            check(f"{label}: la ruota si usa anche da tastiera", await foglio.get_by_label("Codice del colore").input_value() != piu_scuro)
            await foglio.get_by_label("Codice del colore").fill("#12"); await pg.keyboard.press("Tab"); await pg.wait_for_timeout(100)
            check(f"{label}: un codice sbagliato si segnala", await foglio.get_by_text("Scrivi 6 cifre").is_visible())
            campo = foglio.get_by_label("Codice del colore"); await campo.fill(""); await campo.press_sequentially("1a73e8")
            check(f"{label}: il codice si scrive cifra per cifra", (await campo.input_value()).lower() == "1a73e8")
            await campo.fill("#1A73E8"); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f"{OUT}/colori-{label.split()[0]}-1.png")
            await foglio.get_by_role("button", name="Riquadro del saldo").click()
            await foglio.get_by_role("radio", name="Nel tema scuro" if phone else "Nel tema chiaro").click()
            sfondo = "#101c2c" if phone else "#fdf1dc"
            await foglio.get_by_role("button", name="Sfondo").click()
            await foglio.get_by_label("Codice del colore").fill(sfondo); await pg.wait_for_timeout(200)
            check(f"{label}: lo sfondo scelto si applica subito", (await pg.evaluate(TOKENS_JS))["bg"] == sfondo)
            await foglio.get_by_role("button", name="Testo").click()
            await foglio.get_by_label("Codice del colore").fill(sfondo); await pg.wait_for_timeout(200)
            check(f"{label}: un testo uguale allo sfondo viene adattato", await foglio.get_by_text("adattato per leggere").count() == 1 and (await pg.evaluate(TOKENS_JS))["text"] != sfondo)
            await foglio.locator(".choices .auto").click(); await foglio.get_by_role("button", name="Testo").click()
            usc = await pg.evaluate("() => ['Chiaro', 'Scuro'].map(n => { const p = document.querySelector(`[data-preview=${n}]`); return getComputedStyle(p).color === getComputedStyle(p.querySelector('.out')).color })")
            check(f"{label}: nell'anteprima ogni tema ha il suo testo", usc == [True, True], json.dumps(usc))
            await foglio.get_by_role("button", name="Altre regolazioni").click()
            check(f"{label}: con «Altre regolazioni» i colori sono nove", await foglio.locator(".slot").count() == 9)
            await foglio.get_by_role("button", name="Pulsante +").click()
            await foglio.get_by_role("radio", name="Ambra").click(); await pg.wait_for_timeout(200)
            fab = await pg.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--color-fab').trim()")
            check(f"{label}: il + ha il suo colore, diverso dal principale", fab != (await pg.evaluate(TOKENS_JS))["primary"], fab)
            largo = await pg.evaluate("() => { const b = document.querySelector('dialog .body'); return b.scrollWidth - b.clientWidth }")
            check(f"{label}: niente scorrimento di lato nel pannello", largo <= 0, str(largo))
            await pg.screenshot(path=f"{OUT}/colori-{label.split()[0]}-2.png")
            prima = await pg.evaluate("() => localStorage.getItem('statera.coloriPersonali')")
            await foglio.get_by_role("button", name="Ripristina").click(); await pg.wait_for_timeout(100)
            await foglio.get_by_role("button", name="Annulla ripristino").click(); await pg.wait_for_timeout(100)
            check(f"{label}: il ripristino si può annullare", await pg.evaluate("() => localStorage.getItem('statera.coloriPersonali')") == prima, prima)
            await foglio.get_by_role("button", name="Fatto").click(); await pg.wait_for_timeout(500)
            v = await pg.evaluate(TOKENS_JS); hexp = v["primary"].lstrip("#")
            check(f"{label}: la palette nasce dal colore scelto", int(hexp[0:2], 16) > int(hexp[4:6], 16) + 50, json.dumps(v))
            low = [f"{a_} su {b_}" for a_, b_, need in PAIRS if contrast(v[a_], v[b_]) < need]
            check(f"{label}: contrasti a norma", not low, "; ".join(low))
            await pg.screenshot(path=f"{OUT}/palette-{label.split()[0]}.png", full_page=True)
            await pg.emulate_media(color_scheme="light" if phone else "dark"); await pg.wait_for_timeout(200)
            w = await pg.evaluate(TOKENS_JS)
            check(f"{label}: cambiando il tema del dispositivo cambia anche la palette", w["bg"] != v["bg"] and w["primary"] != v["primary"], json.dumps(w))
            await pg.emulate_media(color_scheme=sys_theme); await pg.wait_for_timeout(200)
            pre = await ctx.new_page(); await pre.route("**/assets/index-*.js", lambda r: r.abort()); await pre.goto(BASE + "/")
            check(f"{label}: colori pronti prima dell'app", (await pre.evaluate(TOKENS_JS))["primary"] == v["primary"])
            await pre.close()
            await pg.evaluate("() => { location.hash = '#/' }"); await pg.wait_for_timeout(600)
            await pg.screenshot(path=f"{OUT}/movimenti-{label.split()[0]}.png")
            await pg.evaluate("() => { location.hash = '#/altro' }"); await pg.wait_for_timeout(600)
            await colori.get_by_role("radio", name="Indaco morbido").click(); await pg.wait_for_timeout(200)
            await tema.get_by_role("radio", name=other_name).click(); await pg.wait_for_timeout(200)
            check(f"{label}: con un'altra palette i colori calcolati spariscono", (await pg.evaluate(TOKENS_JS))["primary"] in ("#535aa6", "#a9b3ee"))
            check(f"{label}: tornando a Indaco morbido la scelta salvata si cancella", await pg.evaluate("() => localStorage.getItem('statera.colori')") is None)
            await pg.reload(); await pg.wait_for_timeout(300)
            # conto di esempio
            await pg.goto(BASE + "/#/conti"); await pg.wait_for_timeout(300)
            await pg.get_by_role("button", name="Conto").first.click()
            await pg.get_by_label("Nome").fill("Conto"); await pg.get_by_label("Tipo").select_option("conto_corrente"); await pg.get_by_label("Saldo iniziale (€)").fill("1000")
            await pg.locator("dialog input[type=date]").fill("2026-11-01")
            await pg.get_by_role("button", name="Salva").click(); await pg.wait_for_timeout(300)
            await pg.goto(BASE + "/#/movimenti/nuovo"); await pg.wait_for_selector("dialog[open]"); await pg.wait_for_timeout(400)
            amt = pg.get_by_label("Importo (€)"); kp = pg.locator("dialog .slot:not([data-leaving]) > .keypad")  # v0.30.2: escluso quello che sta uscendo
            if phone:
                check(f"{label}: tastierino aperto sull'importo, senza tastiera del telefono", await kp.count() == 1 and await amt.get_attribute("inputmode") == "none" and await amt.evaluate("e => e === document.activeElement"))
                async def key(n): await kp.get_by_role("button", name=n, exact=True).click()
                for k in ["1", "2", "Virgola", "5", "Più", "3"]: await key(k)
                check(f"{label}: i tasti scrivono nel campo", await amt.input_value() == "12,5+3", await amt.input_value())
                check(f"{label}: anteprima del calcolo", await pg.get_by_text("= 15,50 €").count() == 1)
                await key("Calcola")
                check(f"{label}: '=' sostituisce il calcolo col risultato", await amt.input_value() == "15,50", await amt.input_value())
                await key("Cancella"); await key("Cancella")
                check(f"{label}: cancella l'ultima cifra", await amt.input_value() == "15,", await amt.input_value())
                check(f"{label}: il cursore resta nel campo mentre si usa il tastierino", await amt.evaluate("e => e === document.activeElement"))
                save = pg.locator("dialog").get_by_role("button", name="Salva", exact=True)
                box, vh = await save.bounding_box(), pg.viewport_size["height"]
                kb = await kp.bounding_box()
                check(f"{label}: Salva resta visibile sotto il tastierino", box["y"] + box["height"] <= vh and box["y"] >= kb["y"] + kb["height"] - 1, f"{box} {kb}")
                keys = await kp.get_by_role("button").all()
                sizes = [await k.bounding_box() for k in keys]
                check(f"{label}: tasti grandi almeno 44px", all(s["height"] >= 44 and s["width"] >= 44 for s in sizes if s))
                await key("Fatto")
                check(f"{label}: 'Fatto' chiude il tastierino", await kp.count() == 0 and not await amt.evaluate("e => e === document.activeElement"))
                await amt.click(); await pg.wait_for_timeout(100)
                check(f"{label}: toccando il campo il tastierino torna", await kp.count() == 1)
                cat = pg.locator(".cat-list").get_by_role("radio", name=re.compile("^Spesa alimentare"))
                await cat.tap(); await pg.wait_for_timeout(500)
                check(f"{label}: con il tastierino aperto il tocco su una categoria non va perso", await cat.get_attribute("aria-checked") == "true" and await kp.count() == 0)
                await amt.tap(); await pg.wait_for_timeout(150)
                await pg.get_by_label("Descrizione").click(); await pg.wait_for_timeout(100)
                check(f"{label}: su un campo di testo si chiude", await kp.count() == 0)
                await pg.get_by_label("Descrizione").fill("Pane")
                check(f"{label}: niente pulsante + accanto al campo (è nel tastierino)", await pg.get_by_role("button", name="Aggiungi un importo (somma)").count() == 0)
            else:
                check(f"{label}: su PC niente tastierino, tastiera normale", await kp.count() == 0 and await amt.get_attribute("inputmode") == "decimal" and await pg.get_by_role("button", name="Aggiungi un importo (somma)").count() == 1)
                await amt.fill("15,"); await pg.get_by_label("Descrizione").fill("Pane")
            await pg.locator(".cat-list").get_by_role("radio", name=re.compile("^Spesa alimentare")).click()
            await pg.locator("dialog").get_by_role("button", name="Salva", exact=True).click(); await pg.wait_for_timeout(500)
            t = await store(pg, "transactions")
            check(f"{label}: movimento salvato con l'importo scritto", len(t) == 1 and t[0]["parts"][0]["amount"] == 1500, json.dumps([x["parts"] for x in t]))
            if phone:
                # numero di buoni: solo cifre
                await pg.goto(BASE + "/#/conti"); await pg.wait_for_timeout(300)
                await pg.get_by_role("button", name="Conto").first.click()
                await pg.get_by_label("Nome").fill("Buoni"); await pg.get_by_label("Tipo").select_option("buoni_pasto"); await pg.wait_for_timeout(200)
                await pg.get_by_label("Buoni disponibili").click(); await pg.wait_for_timeout(100)
                kp2 = pg.locator("dialog .slot:not([data-leaving]) > .keypad")
                check(f"{label}: per i buoni il tastierino ha solo cifre", await kp2.count() == 1 and not await kp2.get_by_role("button", name="Virgola").is_visible() and not await kp2.get_by_role("button", name="Più").is_visible())
                await pg.get_by_role("button", name="Chiudi").first.click(); await pg.wait_for_timeout(200)
                # Cerca: il tastierino compare in fondo alla pagina
                await pg.goto(BASE + "/#/cerca"); await pg.wait_for_timeout(300)
                await pg.get_by_role("button", name=re.compile("^Filtri")).click(); await pg.wait_for_timeout(200)
                await pg.get_by_label("Importo da (€)").click(); await pg.wait_for_timeout(150)
                fk = pg.locator(".slot:not([data-leaving]) > .keypad.floating")
                check(f"{label}: in Cerca il tastierino sta in fondo alla pagina", await fk.count() == 1)
                await fk.get_by_role("button", name="5", exact=True).click(); await fk.get_by_role("button", name="0", exact=True).click()
                check(f"{label}: e scrive nel filtro", await pg.get_by_label("Importo da (€)").input_value() == "50")
                await fk.get_by_role("button", name="Fatto").click()
            check(f"{label}: nessun errore in console", not errs, "; ".join(errs[:3]))
            await ctx.close()
        await b.close()
    print(f"\n{sum(results)}/{len(results)} controlli superati")
asyncio.run(main())
