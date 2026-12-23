"""Regenera las capturas del README a partir de dist/index.html.

Uso:  python3 docs/capturas.py
Juega varios labs antes de capturar para que se vea progreso real, no una pantalla vacía.
"""
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "dist" / "index.html").as_uri() + "?test"
IMG = ROOT / "docs" / "img"
IMG.mkdir(parents=True, exist_ok=True)


def solve(page, right=True):
    ex = page.evaluate("(() => { const e = window.__LEMONBYTE__.current(); return { type: e.type, correct: e.correct }; })()")
    if ex["type"] in ("meaning", "reverse", "listen", "gap"):
        page.evaluate("([c, r]) => [...document.querySelectorAll('#ex .opt')].find(b => (b.dataset.v.toLowerCase() === c.toLowerCase()) === r).click()", [ex["correct"], right])
    elif ex["type"] in ("type", "dictation"):
        page.fill("#typein", ex["correct"]); page.click("#check")
    else:
        for w in ex["correct"].split(" "):
            page.evaluate("(w) => [...document.querySelectorAll('#bank .tile')].find(b => !b.disabled && b.textContent === w).click()", w)
        page.click("#check")


def play(page, unit, wrong_first=0):
    page.click(f'.lab[data-unit="{unit}"]')
    n = 0
    while page.locator("#v-lesson").is_visible():
        solve(page, right=n >= wrong_first); n += 1; page.click("#s-next")


def calm(page):
    page.wait_for_timeout(600)


def nuevas(page, scheme):
    """Lecturas, trabajo, plan e interfaz en inglés."""
    snap = lambda n: (calm(page), page.screenshot(path=str(IMG / f"{n}-{scheme}.png")))
    page.click(".nav [data-go=reads]"); page.click('[data-read="r-a0-2"]')
    page.evaluate("""() => { for (let i = 0; i < 4; i++) { const right = window.__LEMONBYTE__.reading().x.q[i][1][0];
      [...document.querySelectorAll(`#rd-q${i} .opt`)].find((b) => b.querySelector('[lang=en]').textContent === right).click(); } scrollTo(0, 0); }""")
    snap("lectura")
    page.click(".nav [data-go=work]"); page.click('[data-wq="6"]'); page.click("[data-wshow]"); snap("trabajo")
    page.click(".nav [data-go=plan]"); page.click('#pl-levels .chip:has([value="A1"])'); page.click("#pl-form [type=submit]")
    page.wait_for_timeout(4500); snap("plan")  # sin el aviso de guardado
    page.evaluate("""() => { const L = window.__LEMONBYTE__, E = L.E, S = L.state(), t = E.dayOf(new Date()); // datos de muestra
      for (let i = 1; i < 56; i++) if (i % 4) S.off[E.addDays(t, -i)] = 25 + (i * 37) % 50;
      S.goal.start = E.addDays(t, -49); S.goal.weekly = 5;
      S.skills = { listen: { ok: 58, total: 92 }, read: { ok: 24, total: 28 }, grammar: { ok: 70, total: 128 }, vocab: { ok: 190, total: 214 }, write: { ok: 44, total: 60 }, speak: { ok: 3, total: 5 } }; }""")
    page.click(".nav [data-go=goal]"); page.evaluate("scrollTo(0, 0)"); snap("meta")
    page.click("#lang"); page.click(".nav [data-go=home]"); snap("ingles")


with sync_playwright() as p:
    b = p.chromium.launch()
    for scheme in ("light", "dark"):
        page = b.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        page.goto(APP); page.evaluate("(t) => localStorage.setItem('lemonbyte-theme', t)", scheme); page.reload()
        page.click(".nav [data-go=labs]")
        for i, u in enumerate(["a0-1", "a0-2", "a0-3", "a0-4", "a0-5", "a0-6"]):
            play(page, u, wrong_first=1 if i % 3 == 2 else 0)
            if u == "a0-6":
                calm(page); page.screenshot(path=str(IMG / f"final-{scheme}.png"))
            page.click("#d-home")
        calm(page); page.screenshot(path=str(IMG / f"labs-{scheme}.png"))
        page.click(".nav [data-go=home]"); calm(page); page.screenshot(path=str(IMG / f"inicio-{scheme}.png"))
        page.click(".nav [data-go=progress]"); calm(page); page.screenshot(path=str(IMG / f"progreso-{scheme}.png"))
        page.click("#open-help"); page.click("#ht-metodo"); calm(page); page.screenshot(path=str(IMG / f"ayuda-{scheme}.png"))
        page.keyboard.press("Escape")
        page.click(".nav [data-go=labs]"); page.click('.lab[data-unit="a0-7"]')
        while page.evaluate("window.__LEMONBYTE__.current().type") != "gap":
            solve(page); page.click("#s-next")
        solve(page); calm(page); page.screenshot(path=str(IMG / f"respuesta-{scheme}.png"))
        page.click("#quit")
        if page.locator("#cf-ok").is_visible():
            page.click("#cf-ok")
        nuevas(page, scheme)
        page.close()
    m = b.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    m.goto(APP); m.evaluate("localStorage.setItem('lemonbyte-theme', 'dark')"); m.reload(); m.click(".bottom [data-go=labs]"); calm(m); m.screenshot(path=str(IMG / "movil-labs.png"))
    m.click('.lab[data-unit="a0-1"]')
    while m.evaluate("window.__LEMONBYTE__.current().type") != "build":
        solve(m); m.click("#s-next")
    calm(m); m.screenshot(path=str(IMG / "movil-ordenar.png"))
    b.close()
print("Capturas en docs/img/")
