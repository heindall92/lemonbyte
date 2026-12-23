"""Accesibilidad de LemonByte con axe-core (WCAG 2.2 A/AA): todas las vistas, cada tipo de ejercicio, la hoja de
respuesta, la intro, la búsqueda, cada pestaña de la ayuda y el menú móvil; en tema claro y oscuro, escritorio y móvil.

Uso:  python3 tests/a11y_app.py [light|dark]   (falla si hay alguna infracción; detalle en tests/artifacts/a11y-*.json)
axe-core se inyecta con la CSP desactivada solo en este contexto de prueba; la CSP se prueba en e2e_app.py.
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "dist" / "index.html").as_uri() + "?test"
AXE = (ROOT / "tests" / "vendor" / "axe.min.js").read_text()
OUT = ROOT / "tests" / "artifacts"
OUT.mkdir(parents=True, exist_ok=True)
SCHEMES = sys.argv[1:] or ["light", "dark"]
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]


def settle(page):
    """Espera a que terminen transiciones y animaciones finitas (las ondas son infinitas) para que axe mida los colores finales."""
    page.wait_for_timeout(450)
    page.evaluate("Promise.all(document.getAnimations().filter(a => a.effect.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {})))")


def solve(page, right=True):
    ex = page.evaluate("(() => { const e = window.__LEMONBYTE__.current(); return { type: e.type, correct: e.correct }; })()")
    if ex["type"] in ("meaning", "reverse", "listen", "gap"):
        page.evaluate("([c, r]) => [...document.querySelectorAll('#ex .opt')].find(b => (b.dataset.v.toLowerCase() === c.toLowerCase()) === r).click()", [ex["correct"], right])
    elif ex["type"] in ("type", "dictation"):
        page.fill("#typein", ex["correct"] if right else "zzz"); page.click("#check")
    elif right:
        for w in ex["correct"].split(" "):
            page.evaluate("(w) => [...document.querySelectorAll('#bank .tile')].find(b => !b.disabled && b.textContent === w).click()", w)
        page.click("#check")
    else:
        page.locator("#bank .tile").first.click(); page.click("#check")


def states(page, mobile):
    nav = (lambda g: page.click(f'.bottom [data-go="{g}"]')) if mobile else (lambda g: page.click(f'.nav [data-go="{g}"]'))
    page.goto(APP + "&intro"); page.wait_for_timeout(400)
    yield "intro"
    page.keyboard.press("Escape"); page.wait_for_timeout(650)
    page.goto(APP + "&welcome"); page.wait_for_selector("#welcome-dlg:not([hidden])")
    yield "bienvenida"
    page.click('#wl-roles .wl-role:has(input[value="otro"])'); page.click("#wl-skip"); page.wait_for_timeout(300)
    yield "inicio"
    nav("labs"); yield "laboratorios"
    page.click('#route .st[data-level="3"]'); yield "nivel bloqueado"
    page.click('#route .st[data-level="0"]')
    page.click('.lab[data-unit="a0-1"]')
    seen = set()
    while page.locator("#v-lesson").is_visible():
        t = page.evaluate("window.__LEMONBYTE__.current().type")
        if t not in seen:
            seen.add(t); yield f"ejercicio/{t}"
        solve(page)
        if len(seen) == 1 and "hoja/acierto" not in seen:
            seen.add("hoja/acierto"); yield "hoja/acierto"
        page.click("#s-next")
    yield "final"
    page.click("#d-home")
    page.click('.lab[data-unit="a0-2"]')
    solve(page, right=False); yield "hoja/fallo"
    page.click("#quit"); page.wait_for_selector("#confirm-dlg:not([hidden])"); yield "salir/confirmar"
    page.click("#cf-ok")
    page.click('.lab[data-unit="a0-6"]')  # lab de oído: dictado
    while page.evaluate("window.__LEMONBYTE__.current().type") != "dictation":
        solve(page); page.click("#s-next")
    yield "ejercicio/dictation"
    page.fill("#typein", "zzz"); page.click("#check"); yield "hoja/dictado fallado"
    page.click("#quit"); page.click("#cf-ok")
    nav("progress"); yield "progreso"
    if mobile:
        page.click("#more-btn"); yield "menú más"
        page.click('#more-pop [data-go="badges"]')
    else:
        nav("badges")
    yield "insignias"
    if mobile:
        page.click("#more-btn"); page.click('#more-pop [data-go="annex"]')
    else:
        nav("annex")
    yield "anexo"
    page.click('#ax-route .st[data-ax="5"]'); yield "anexo/unidad 6"
    page.click('#ax-route .st[data-ax="12"]'); yield "anexo/verbos irregulares"
    if mobile:
        page.click("#more-btn"); page.click('#more-pop [data-go="profile"]')
    else:
        page.click("#profile-btn")
    page.wait_for_selector("#v-profile:not([hidden])"); yield "perfil"
    page.fill("#pf-in-name", "Ana"); page.click('#pf-roles .wl-role:has(input[value="it"])'); page.click("#pf-save")
    page.wait_for_timeout(800); page.wait_for_selector("#v-profile:not([hidden])"); yield "perfil/con nombre"
    page.click("#pf-clear"); page.wait_for_selector("#confirm-dlg:not([hidden])"); yield "perfil/vaciar"
    page.keyboard.press("Escape")
    for _ in range(80):  # el aviso de «guardado» se desvanece: axe no mide colores a medio fundido (sin wait_for_function: la CSP bloquea su eval)
        if page.evaluate("!document.querySelector('.toast')"): break
        page.wait_for_timeout(100)
    page.click("#open-search"); page.fill("#s-input", "meeting"); yield "búsqueda"
    page.keyboard.press("Escape")
    page.click("#open-help")
    for t in ["guia", "metodo", "labs", "atajos", "glosario", "perfil", "acerca"]:
        page.click(f"#ht-{t}"); page.wait_for_timeout(350); yield f"ayuda/{t}"  # el panel entra con un fundido breve
    page.keyboard.press("Escape")
    yield from states_090(page, mobile)


def states_090(page, mobile):
    """Lecturas, trabajo, plan, copia del progreso y la interfaz en inglés."""
    def to(g):
        if mobile:
            page.click("#more-btn"); page.click(f'#more-pop [data-go="{g}"]')
        else:
            page.click(f'.nav [data-go="{g}"]')
    to("reads"); yield "lecturas"
    page.click('[data-read="r-a0-2"]'); yield "lectura/sin contestar"
    page.evaluate("""() => { for (let i = 0; i < 4; i++) { const right = window.__LEMONBYTE__.reading().x.q[i][1][0];
      [...document.querySelectorAll(`#rd-q${i} .opt`)].find((b) => (b.querySelector('[lang=en]').textContent === right) === (i !== 1)).click(); } }""")
    yield "lectura/terminada"
    to("work"); yield "trabajo/entrevista"
    page.click('[data-wq="0"]'); page.click("[data-wshow]"); yield "trabajo/respuesta"
    for t in ["phrases", "emails", "cv"]:
        page.click(f"[data-wtab={t}]"); yield f"trabajo/{t}"
    to("goal"); yield "meta/vacía"
    to("plan"); yield "plan/vacío"
    page.click("#pl-form [type=submit]")
    for _ in range(80):
        if page.evaluate("!document.querySelector('.toast')"): break
        page.wait_for_timeout(100)
    yield "plan/guardado"
    page.evaluate("document.querySelectorAll('[name=pl-day]').forEach((i) => { i.checked = false; })"); page.click("#pl-form [type=submit]"); yield "plan/error"
    page.evaluate("""() => { const L = window.__LEMONBYTE__, E = L.E, S = L.state(), t = E.dayOf(new Date());
      for (let i = 0; i < 40; i++) S.off[E.addDays(t, -i)] = i < 20 ? 30 : 90;
      S.skills = { listen: { ok: 12, total: 30 }, read: { ok: 29, total: 30 }, grammar: { ok: 22, total: 30 }, vocab: { ok: 5, total: 6 } }; S.placed = { day: t, reached: 2 }; }""")
    to("goal"); page.click(".gl-det summary"); yield "meta/con datos"
    to("profile") if mobile else page.click("#profile-btn")
    copy = '{"format":"yrd-ecosistema","origen":{"herramienta":"lemonbyte"},"tipo":"progreso","datos":[{"v":2,"xp":90}]}'
    page.set_input_files("#cp-drop input[type=file]", {"name": "c.json", "mimeType": "application/json", "buffer": b"{"}); page.wait_for_timeout(700); yield "copia/rechazada"
    page.wait_for_timeout(3600)
    page.set_input_files("#cp-drop input[type=file]", {"name": "c.json", "mimeType": "application/json", "buffer": copy.encode()})
    page.wait_for_selector("#cp-prev:not([hidden])"); page.wait_for_timeout(300); yield "copia/comparar"
    page.evaluate("document.getElementById('lang').click()"); yield "en/perfil"
    for g in ["home", "labs"]:
        page.click(f'.bottom [data-go="{g}"]' if mobile else f'.nav [data-go="{g}"]'); yield f"en/{g}"
    for g in ["reads", "work", "goal", "plan"]:
        to(g); yield f"en/{g}"


results, total = {}, 0
with sync_playwright() as p:
    browser = p.chromium.launch()
    for scheme in SCHEMES:
        for w, h in ((1280, 900), (390, 844)):
            ctx = browser.new_context(viewport={"width": w, "height": h}, bypass_csp=True)
            page = ctx.new_page()
            page.goto(APP)
            page.evaluate("(t) => localStorage.setItem('lemonbyte-theme', t)", scheme); page.reload()  # la app no sigue al sistema: el tema se elige
            for name in states(page, w < 768):
                settle(page)
                page.add_script_tag(content=AXE)
                v = page.evaluate("(tags) => axe.run(document, { runOnly: tags }).then(r => r.violations.map(v => ({ id: v.id, n: v.nodes.length, where: v.nodes.slice(0, 3).map(x => x.target.join(' ')) })))", TAGS)
                key = f"{scheme}/{w}/{name}"
                results[key] = v
                total += len(v)
                print(("  ok  " if not v else "  FALLO ") + key + ("" if not v else f" {v}"))
            ctx.close()
    browser.close()

(OUT / f"a11y-{'-'.join(SCHEMES)}.json").write_text(json.dumps(results, indent=2, ensure_ascii=False))
if total:
    print(f"\n{total} infracciones de accesibilidad")
    sys.exit(1)
print(f"\naxe-core: 0 infracciones en {len(results)} estados")
