"""Passaggio da una versione all'altra: avviso «Aggiorna», dati intatti. Serve da solo le due build su localhost:4174.
Uso: `python3 qa/aggiornamento.py <cartella build vecchia> <cartella build nuova>` (es. una `dist` di main e quella attuale)."""
import asyncio, functools, http.server, os, shutil, sys, tempfile, threading
from playwright.async_api import async_playwright
from comune import CHROME
BASE="http://localhost:4174"
OLD, NEW = sys.argv[1:3]
SRV = tempfile.mkdtemp(prefix="statera-srv-")
results = []
def serve(d):
    for f in os.listdir(SRV):
        t = os.path.join(SRV, f); shutil.rmtree(t) if os.path.isdir(t) else os.remove(t)
    shutil.copytree(d, SRV, dirs_exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
async def version(pg):
    await pg.goto(BASE+"/#/altro"); await pg.wait_for_timeout(1200)
    return (await pg.locator("dd.num").text_content()).strip()
async def bump(pg):
    await pg.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true}); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true}); document.dispatchEvent(new Event('visibilitychange'))")
async def scenario(b, p, name, first, second, controlled):
    ctx = await b.new_context(**p.devices["Pixel 7"], locale="it-IT")
    pg = await ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    serve(first)
    await pg.goto(BASE+"/#/conti"); await pg.wait_for_timeout(1500)
    await pg.get_by_role("button", name="Conto").first.tap()
    await pg.get_by_label("Nome").fill("Conto"); await pg.get_by_label("Saldo iniziale (€)").fill("500")
    await pg.get_by_role("button", name="Salva").tap(); await pg.wait_for_timeout(300)
    if controlled:
        await pg.reload(); await pg.wait_for_timeout(1200)
    ctrl = await pg.evaluate("!!navigator.serviceWorker.controller")
    v1 = await version(pg)
    serve(second)
    await bump(pg)
    ok_banner = True
    try: await pg.get_by_role("button", name="Aggiorna").wait_for(timeout=15000)
    except Exception: ok_banner = False
    if ok_banner:
        await pg.get_by_role("button", name="Aggiorna").tap(); await pg.wait_for_timeout(4500)
    v2 = await version(pg)
    await pg.goto(BASE+"/#/conti"); await pg.wait_for_timeout(800)
    data = await pg.locator(".list .name").all_text_contents()
    ok = ok_banner and v1 != v2 and data == ["Conto"] and not errs
    results.append(ok)
    print(f"{'PASS' if ok else 'FAIL'} {name}: pagina gestita={ctrl} | {v1} -> {v2} | avviso={ok_banner} | dati={data} | errori={errs}")
    await ctx.close()
async def main():
    srv = http.server.ThreadingHTTPServer(("localhost", 4174), functools.partial(Quiet, directory=SRV))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=CHROME)
            await scenario(b, p, "primo avvio", OLD, NEW, False)
            await scenario(b, p, "app già in uso", OLD, NEW, True)
            await b.close()
    finally:
        srv.shutdown(); shutil.rmtree(SRV)
    raise SystemExit(0 if all(results) else 1)
asyncio.run(main())
