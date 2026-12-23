"""Pruebas en navegador de las pantallas de lecturas, trabajo, plan de estudio, meta, copia del progreso e idioma,
y el arranque en claro.

Uso:  python3 tests/e2e_pantallas.py
La voz y el micrófono son de mentira (el contenedor no los tiene): la voz se sustituye por una que «habla» al instante y
apunta lo que le piden; el micrófono es el tono de prueba de Chromium. La app y su CSP son las reales.
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "dist" / "index.html").as_uri() + "?test"
OUT = ROOT / "tests" / "artifacts"
OUT.mkdir(parents=True, exist_ok=True)
KEY = "lemonbyte-progress-v1"
fallos, errores, red = [], [], []

VOICE = """
window.__said = [];
(() => {
  const voices = [{ lang: 'en-GB', name: 'A', voiceURI: 'a', localService: true, default: true }, { lang: 'en-US', name: 'B', voiceURI: 'b', localService: true }, { lang: 'en-US', name: 'Red', voiceURI: 'red', localService: false }];
  let timers = [];
  const synth = { getVoices: () => voices, speaking: false, pending: false, paused: false, addEventListener() {}, removeEventListener() {}, resume() {}, pause() {},
    speak(u) { window.__said.push({ t: u.text, v: u.voice && u.voice.voiceURI, r: u.rate }); timers.push(setTimeout(() => u.onend && u.onend({}), window.__slowVoice ? 60000 : 5)); },
    cancel() { timers.forEach(clearTimeout); timers = []; window.__cancelled = (window.__cancelled || 0) + 1; } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
})();
"""


def check(cond, msg):
    print(("  ok  " if cond else "  FALLO ") + msg)
    if not cond:
        fallos.append(msg)


def watch(page):
    page.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errores.append(str(e)))
    page.on("request", lambda r: red.append(r.url) if not r.url.startswith(("file:", "blob:", "data:")) else None)
    return page


def state(page):
    return page.evaluate("JSON.parse(JSON.stringify(window.__LEMONBYTE__.state()))")


def until(page, js, ms=6000):
    """Sondea con evaluate: wait_for_function usa eval y la CSP de la app lo bloquea."""
    for _ in range(ms // 50):
        if page.evaluate(js):
            return True
        page.wait_for_timeout(50)
    return False


def overflow(page):
    return page.evaluate("document.documentElement.scrollWidth - innerWidth")


def answer_read(page, wrong=()):
    for i in range(4):
        page.evaluate("""([i, bad]) => { const right = window.__LEMONBYTE__.reading().x.q[i][1][0];
          [...document.querySelectorAll(`#rd-q${i} .opt`)].find((b) => (b.querySelector('[lang=en]').textContent === right) !== bad).click(); }""", [i, i in wrong])


def lecturas(browser):
    print("== Lecturas")
    page = watch(browser.new_page(viewport={"width": 1280, "height": 900}))
    page.add_init_script(VOICE)
    page.goto(APP)
    page.click(".nav [data-go=reads]")
    check(page.evaluate("location.hash") == "#lecturas" and page.title().startswith("Lecturas"), "«Lecturas» tiene su dirección y su título")
    check(page.locator("#reads-list [data-read]").count() == 12, "doce lecturas del itinerario, por niveles")
    page.click('[data-read="r-a0-1"]')
    check(page.locator("#rd-body .rd-p").count() == 5 and page.locator("#rd-body mark").count() == 0, "se abre con el texto a la vista y sin pistas marcadas")
    xp0 = state(page)["xp"]
    answer_read(page, wrong=(1,))
    st = state(page)
    check(st["reads"]["r-a0-1"] == {"best": 75, "runs": 1, "ear": False} and st["xp"] - xp0 == 30, f"tres de cuatro: 75 % y 30 XP {st['reads']}")
    check(page.locator("#rd-body mark").count() == 4, "al contestar, cada respuesta queda marcada en el texto")
    check(page.locator("#rd-q1 .opt.wrong").count() == 1 and page.locator("#rd-q1 .opt.right").count() == 1, "la fallada enseña la tuya y la correcta")
    page.evaluate("document.querySelectorAll('#rd-q0 .opt').forEach((b) => b.click())")
    check(state(page)["xp"] == st["xp"], "volver a pulsar una pregunta contestada no cambia nada")
    check("3 de 4" in page.inner_text("#rd-end"), "resultado al final")

    print("== De oído")
    page.click("#rd-end [data-again=ear]")
    check(page.locator("#rd-body .rd-p").count() == 0 and page.locator(".rd-hidden").is_visible(), "de oído: el texto no está en la página")
    page.evaluate("window.__said = []")
    page.click("#rd-play")
    segs = page.evaluate("window.__LEMONBYTE__.reading().segs.map((s) => s.s)")
    check(until(page, "window.__LEMONBYTE__.reading().playing === false"), "la lectura en voz alta termina sola")
    check(page.evaluate("window.__said.map((x) => x.t)") == segs and len(segs) > 5, "lee todas las frases, una vez y en orden")
    answer_read(page)
    st = state(page)["reads"]["r-a0-1"]
    check(st == {"best": 100, "runs": 2, "ear": True}, f"cuatro de cuatro de oído {st}")
    check(page.locator("#rd-body .rd-p").count() == 5, "al terminar se destapa el texto")
    page.click("#rd-end [data-read]")
    check(page.evaluate("window.__LEMONBYTE__.reading().x.id") == "r-a0-2" and page.locator("#h-reader").inner_text() == "Two coffees, please", "«Siguiente lectura» abre la siguiente")
    page.evaluate("window.__said = []")
    page.click("#rd-play")
    until(page, "window.__LEMONBYTE__.reading().playing === false")
    said = page.evaluate("window.__said")
    check({x["v"] for x in said} == {"a", "b"}, "en las conversaciones, una voz por persona y ninguna de red")
    page.evaluate("window.__slowVoice = true; window.__said = []")
    page.click("#rd-play"); page.click("#rd-slow")
    check(page.evaluate("window.__said.at(-1).r") == 0.7 and page.evaluate("window.__said[0].t === window.__said.at(-1).t"), "«Despacio» repite la frase en curso más lenta")
    page.click("#rd-q0 .opt >> nth=0")
    n = page.evaluate("window.__cancelled")
    page.click(".nav [data-go=home]")
    check(page.evaluate("window.__cancelled") > n and page.evaluate("window.__LEMONBYTE__.reading().playing") is False, "al salir se calla")
    page.goto(APP + "#lecturas"); page.reload()
    page.click(".nav [data-go=reads]")
    page.click('[data-read="r-a0-2"]')
    page.click("#rd-q0 .opt >> nth=1")
    page.click("#rd-back")
    page.click('[data-read="r-a0-2"]')
    check(page.locator('#rd-q0 .opt[aria-disabled="true"]').count() == 3, "si sales a medias, sigue donde estaba")
    page.evaluate("document.querySelector('#rd-mode [data-m=ear]').click()")
    check(page.evaluate("window.__LEMONBYTE__.reading().ear") is False, "con una respuesta dada ya no se puede pasar a «Solo escuchar»")
    page.keyboard.press("Escape")
    check(page.locator("#v-reads").is_visible(), "Escape vuelve a la lista")
    page.keyboard.press("Control+k"); page.fill("#s-input", "dublin")
    check("Hello from Dublin" in page.inner_text("#search-dlg"), "la búsqueda encuentra lecturas")
    page.close()


def trabajo(browser):
    print("== Inglés para el trabajo")
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, permissions=["microphone", "clipboard-read", "clipboard-write"])
    page = watch(ctx.new_page())
    page.add_init_script(VOICE + """
      window.__mic = []; const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (c) => { if (window.__micWait) await new Promise((r) => setTimeout(r, window.__micWait)); const s = await g(c); window.__mic.push(s); return s; };
      window.__open = () => window.__mic.filter((s) => s.getTracks().some((t) => t.readyState === 'live')).length;""")
    page.goto(APP)
    page.evaluate("localStorage.setItem('lemonbyte-profile', JSON.stringify({ name: 'Lucía', role: 'it' }))"); page.reload()
    page.click(".nav [data-go=work]")
    check(page.locator("[data-wq]").count() == 20, "veinte preguntas de entrevista")
    page.click('[data-wq="0"]')
    check(page.locator(".wk-model").count() == 0 and page.evaluate("document.activeElement.id") == "wk-q", "primero la pregunta; la respuesta modelo no está")
    page.click('[data-mic="q0"] [data-do=rec]')
    check(until(page, "document.querySelector('[data-mic=q0] .rec')") and page.evaluate("window.__open()") == 1, "«Grabarme» abre el micrófono")
    page.wait_for_timeout(700)
    page.click('[data-mic="q0"] [data-do=rec]')
    check(until(page, "document.querySelector('[data-mic=q0] [data-do=mine]')") and page.evaluate("window.__open()") == 0, "al parar se puede oír y el micrófono se cierra")
    page.click('[data-mic="q0"] [data-do=mine]')
    page.click("[data-wshow]")
    check(page.locator(".wk-model").is_visible(), "«Comparar» enseña una respuesta posible")
    xp = state(page)["xp"]
    page.click('[data-wrate="1"]')
    check(state(page)["work"] == {"q0": {"ok": True, "n": 1}} and state(page)["xp"] == xp + 10, "«Me ha salido» se guarda y da 10 XP")
    check(page.locator("#wk-body .l-count").inner_text() == "2/20", "y pasa a la pregunta siguiente")
    page.click('[data-mic="q1"] [data-do=rec]'); until(page, "document.querySelector('[data-mic=q1] .rec')")
    page.click(".nav [data-go=home]")
    check(until(page, "window.__open() === 0"), "salir a medias apaga el micrófono")
    page.click(".nav [data-go=work]")
    page.click("[data-wtab=interview]"); page.click('[data-wq="0"]')
    check(page.locator('[data-mic="q0"] [data-do=mine]').count() == 0, "y las grabaciones se han borrado")
    page.evaluate("window.__micWait = 400"); page.click('[data-mic="q0"] [data-do=rec]'); page.click(".nav [data-go=home]")
    page.wait_for_timeout(900)
    check(page.evaluate("window.__open()") == 0, "salir mientras se pide el permiso no deja el micrófono abierto")
    page.click(".nav [data-go=work]")
    page.click("[data-wtab=phrases]")
    check(page.locator(".wk-ph li").count() == 50 and page.locator(".wk-ph [data-mic]").count() == 50, "cincuenta frases, cada una para oír y grabar")
    page.evaluate("window.__said = []"); page.click(".wk-ph [data-wsay] >> nth=0")
    check(page.evaluate("window.__said.length") == 1, "cada frase se escucha")
    page.click("[data-wtab=emails]")
    check(page.locator(".wk-mail").count() == 6 and "Lucía" in page.inner_text(".wk-mail >> nth=0"), "seis correos firmados con tu nombre")
    page.click("[data-wcopy='0']"); page.wait_for_timeout(100)
    check(page.evaluate("navigator.clipboard.readText()").startswith("Subject: "), "copiar un correo")
    page.click("[data-wtab=cv]")
    check(page.locator(".wk-tips li").count() == 5, "currículum: apartados, niveles, verbos y consejos")
    ctx.close()


def plan(browser):
    print("== Tu plan")
    page = watch(browser.new_page(viewport={"width": 1280, "height": 900}))
    page.goto(APP)
    page.click(".nav [data-go=plan]")
    today = page.evaluate("(() => { const E = window.__LEMONBYTE__.E; return E.dayOf(new Date()); })()")
    check(page.locator("#cal-grid [aria-current=date]").get_attribute("data-day") == today and page.locator("#pl-sum").is_hidden(), "sin plan: el calendario en hoy y sin resumen")
    page.evaluate("document.querySelectorAll('[name=pl-day]').forEach((i) => { i.checked = false; })")
    page.click("#pl-form [type=submit]")
    check(page.locator("#pl-err").is_visible() and state(page)["plan"] is None, "sin días de estudio no se guarda y dice por qué")
    page.evaluate("document.querySelectorAll('[name=pl-day]').forEach((i) => { i.checked = true; })")
    page.evaluate("document.querySelector('[name=pl-level][value=B1]').click()")
    page.fill("#pl-date", page.evaluate("window.__LEMONBYTE__.E.addDays(window.__LEMONBYTE__.E.dayOf(new Date()), 5)"))
    page.click("#pl-form [type=submit]")
    check(state(page)["plan"]["target"] == "B1" and "Poco realista" in page.inner_text("#pl-sum"), "66 labs en 6 días: avisa de que es poco realista")
    page.click("[data-suggest]")
    check("Ritmo holgado" in page.inner_text("#pl-sum"), "«Usar esa fecha» lo arregla")
    check(page.locator("#cal-detail [data-unit]").count() >= 1 and page.locator(".cm.todo").count() > 5, "el calendario enseña qué toca cada día")
    with page.expect_download() as d:
        page.click("[data-ics]")
    ics = pathlib.Path(d.value.path()).read_bytes().decode()
    check(d.value.suggested_filename == "lemonbyte-plan.ics" and ics.startswith("BEGIN:VCALENDAR\r\n") and "RRULE:FREQ=WEEKLY" in ics, "el recordatorio se descarga como .ics")
    page.focus(f'[data-day="{today}"]'); page.keyboard.press("ArrowRight")
    nxt = page.evaluate("document.activeElement.dataset.day")
    check(nxt == page.evaluate("([d]) => window.__LEMONBYTE__.E.addDays(d, 1)", [today]), "las flechas mueven el día")
    page.keyboard.press("PageDown")
    check(page.evaluate("document.activeElement.dataset.day")[:7] > today[:7], "AvPág cambia de mes")
    page.wait_for_timeout(400)
    box = page.evaluate("(() => { const a = document.querySelector('.cal-sel').getBoundingClientRect(), b = document.activeElement.getBoundingClientRect(); return [Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width)]; })()")
    check(max(box) < 2, f"el cuadro de selección está encima del día elegido {box}")
    page.reload()
    check(page.locator("#v-plan").is_visible() and state(page)["plan"]["target"] == "B1", "el plan sigue al recargar")
    page.click("#cal-detail [data-unit]")
    check(page.locator("#v-lesson").is_visible(), "desde el calendario se abre el lab")
    page.click("#quit")
    if page.locator("#cf-ok").is_visible():
        page.click("#cf-ok")
    page.click(".nav [data-go=plan]")
    page.click("#pl-clear"); page.click("#cf-ok")
    check(state(page)["plan"] is None and page.locator("#pl-sum").is_hidden(), "quitar el plan, con confirmación")
    page.close()


def meta(browser):
    print("== Mi meta")
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    watch(page); page.clock.install()
    page.goto(APP)
    page.click(".nav [data-go=goal]")
    check("Ponte una meta" in page.inner_text("#h-goal") and page.locator("#gl-body .kpi").count() == 0, "sin meta: invita a ponerla y no inventa cifras")
    page.fill("#gl-min", "45"); page.click("#gl-off [type=submit]")
    check(list(state(page)["off"].values()) == [45] and "45 minutos" in page.inner_text(".gl-week"), "el estudio de fuera se apunta")
    page.click("[data-gl-edit]")
    check(page.locator("#v-plan").is_visible() and page.evaluate("document.activeElement.name") == "pl-level", "«Poner mi meta» lleva al formulario, con el foco dentro")
    page.click('#pl-levels .chip:has([value="B1"])')
    page.fill("#pl-date", page.evaluate("window.__LEMONBYTE__.E.addDays(window.__LEMONBYTE__.E.dayOf(new Date()), 140)"))
    page.fill("#pl-hours", "8")
    check(page.inner_text("#pl-hours-d").startswith("8 h"), "las horas por semana se ven al moverlas")
    page.click("#pl-form [type=submit]")
    check(state(page)["goal"]["weekly"] == 8 and state(page)["goal"]["target"] == "B1", "la meta usa el mismo objetivo que el plan")
    page.click(".nav [data-go=home]"); page.click("#pt-goal")
    check(page.locator("#v-goal").is_visible() and page.inner_text("#h-goal").startswith("B1 antes del"), "desde Inicio, el objetivo lleva a «Mi meta»")
    check("Necesitas más horas" in page.inner_text(".gl-hero") and page.locator("#gl-body .kpi").count() == 4, "8 h por semana no bastan para 374 h en 20 semanas, y lo dice")
    link = page.locator(".gl-exam a")
    check("B1 Preliminary" in page.inner_text(".gl-exam") and page.locator(".gl-checks li").count() == 5 and link.get_attribute("href").startswith("https://www.cambridgeenglish.org/") and "noopener" in link.get_attribute("rel"), "examen oficial con su lista y los modelos de Cambridge")
    page.click(".gl-det summary")
    check("750 horas" in page.inner_text(".gl-det"), "explica cómo se calcula")
    page.click('.nav [data-go="labs"]'); page.clock.run_for(60000)
    check(state(page)["time"] == {}, "mirar el mapa de labs no cuenta como estudio")
    page.click('.lab[data-unit="a0-1"]')
    kind = page.evaluate("window.__LEMONBYTE__.current().type")
    page.clock.run_for(60000)
    check(sum(state(page)["time"].values()) == 60, f"un minuto dentro de un lab cuenta como un minuto {state(page)['time']}")
    page.clock.run_for(600000)
    seen = sum(state(page)["time"].values())
    check(seen <= 105, f"si te levantas de la mesa, deja de contar ({seen} s)")
    page.evaluate("""() => { const L = window.__LEMONBYTE__, x = L.current(); const b = [...document.querySelectorAll('#ex .opt, #stage .opt, .opt')].filter((o) => o.checkVisibility()); if (b.length) b[0].click(); }""")
    sk = state(page)["skills"]
    check(sum(v["total"] for v in sk.values()) == 1, f"la primera respuesta suma en su destreza ({kind}: {sk})")
    page.evaluate("localStorage.setItem('lemonbyte-progress-v1', JSON.stringify({ v: 2, plan: { target: 'A2', date: '2031-05-01', days: [0, 2] } }))")
    page.goto(APP + "#meta"); page.reload()
    check(state(page)["goal"]["target"] == "A2" and page.locator(".gl-hero").is_visible(), "un plan guardado con la 0.9.0 se convierte en meta al abrirla")
    page.click("#lang")
    check("by" in page.inner_text("#h-goal") and "Your ideal week" in page.inner_text("#gl-body"), "«Mi meta» también en inglés")
    page.set_viewport_size({"width": 320, "height": 700})
    check(overflow(page) == 0, "a 320 px no desborda")
    page.close()


def arranque(browser):
    print("== Arranque en claro y ventana de ayuda")
    ctx = browser.new_context(color_scheme="dark", viewport={"width": 1280, "height": 900})
    page = watch(ctx.new_page())
    lum = lambda sel: page.evaluate("(s) => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = getComputedStyle(document.querySelector(s)).backgroundColor; c.fillRect(0, 0, 1, 1); return c.getImageData(0, 0, 1, 1).data[0]; }", sel)
    page.goto(APP + "&welcome"); page.wait_for_selector("#welcome-dlg:not([hidden])")
    check(lum("body") > 200 and lum("#welcome-dlg .dlg") > 200 and lum("#wl-name") > 200, "con el sistema en oscuro, la app y la bienvenida que pide el nombre salen en claro")
    check(page.get_attribute("#theme", "aria-checked") == "false" and page.evaluate("getComputedStyle(document.documentElement).colorScheme") == "light", "el interruptor y los controles del navegador también están en claro")
    page.keyboard.press("Escape")
    page.focus("#theme"); page.keyboard.press("Enter"); page.goto(APP)
    check(lum("body") < 60, "quien elige oscuro lo conserva al volver")
    for w, h in ((1280, 900), (1280, 420), (390, 700)):
        page.set_viewport_size({"width": w, "height": h}); page.click("#open-help")
        for t in ("guia", "metodo", "acerca"):
            page.click(f"#ht-{t}")
            page.evaluate("document.querySelector('.help-body').scrollTop = 9999")
            page.wait_for_timeout(60)
            cut = page.evaluate("(() => { const l = document.getElementById('help-tabs').getBoundingClientRect(), d = document.querySelector('.dlg.help'), h = document.querySelector('.help-head').getBoundingClientRect(); return [[...document.querySelectorAll('#help-tabs button')].every((b) => { const r = b.getBoundingClientRect(); return r.top >= l.top && r.bottom <= l.bottom + 1; }), d.scrollHeight <= d.clientHeight + 1, h.bottom <= l.top + 1]; })()")
            check(all(cut), f"ayuda a {w}×{h}, {t}: las pestañas no se cortan al desplazarse {'' if all(cut) else cut}")
        page.keyboard.press("Escape")
    ctx.close()


def copia(browser):
    print("== Copia del progreso")
    page = watch(browser.new_page(viewport={"width": 1280, "height": 900}))
    page.goto(APP)
    page.evaluate(f"""() => {{ const E = window.__LEMONBYTE__.E, S = E.fresh(); E.unitsOf(0).slice(0, 4).forEach((u) => E.scoreUnit(S, u.id, 100)); S.xp = 400; S.updatedAt = Date.now();
      localStorage.setItem('{KEY}', JSON.stringify(S)); localStorage.setItem('lemonbyte-profile', JSON.stringify({{ name: 'Lucía', role: 'it' }})); }}""")
    page.reload(); page.click("#profile-btn")
    with page.expect_download() as d:
        page.click("#cp-save")
    raw = pathlib.Path(d.value.path()).read_text()
    data = json.loads(raw)
    check(data["origen"]["herramienta"] == "lemonbyte" and data["datos"][0]["xp"] == 400 and "Luc" not in raw, "se descarga con el progreso y sin tu nombre")

    def load(text, name="copia.json"):
        page.set_input_files("#cp-drop input[type=file]", {"name": name, "mimeType": "application/json", "buffer": text.encode()})

    for text, msg in [("{no", "No es un fichero JSON válido"), ('{"a":1}', "No es una copia de LemonByte"), ("x" * 1100000, "Pesa más de 1 MB")]:
        load(text)
        check(until(page, "document.querySelector('.dz').dataset.phase === 'fail'") and msg in page.inner_text(".dz-pill") and page.locator("#cp-prev").is_hidden(), f"rechaza y explica: {msg}")
        until(page, "document.querySelector('.dz').dataset.phase === 'idle'")
    data["datos"][0]["xp"] = 900
    data["datos"][0]["units"] = {"a0-5": {"user": True, "root": False, "best": 80}}
    before = state(page)
    load(json.dumps(data))
    check(until(page, "!document.querySelector('#cp-prev').hidden") and "900" in page.inner_text("#cp-prev"), "enseña lo que trae antes de tocar nada")
    check(state(page)["xp"] == 400, "y hasta que eliges no cambia nada")
    page.click("[data-cp=merge]")
    st = state(page)
    check(st["xp"] == 900 and set(st["units"]) >= {"a0-1", "a0-5"}, "«Combinar» junta los dos")
    page.click("[data-cp=undo]")
    check({k: v for k, v in state(page).items() if k != "updatedAt"} == {k: v for k, v in before.items() if k != "updatedAt"}, "«Deshacer» lo deja como estaba")
    # Arrastrar y soltar de verdad: eventos con un DataTransfer que lleva el fichero
    drop = """([t, type]) => { const dt = new DataTransfer(); dt.items.add(new File([t], 'c.json', { type: 'application/json' })); document.body.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt })); return document.querySelector('.dz').dataset.phase; }"""
    check(page.evaluate(drop, [json.dumps(data), "dragenter"]) == "over", "al arrastrar un fichero la zona se abre")
    page.evaluate(drop, [json.dumps(data), "drop"])
    until(page, "!document.querySelector('#cp-prev').hidden")
    page.click("[data-cp=replace]")
    check(set(state(page)["units"]) == {"a0-5"}, "«Sustituir» deja solo lo de la copia")
    check(until(page, "document.querySelector('.dz').dataset.phase === 'idle'"), "la zona queda libre para otra copia")
    page.wait_for_timeout(1500); page.reload()
    check(state(page)["xp"] == 900, "y se conserva al recargar")
    page.close()


def idioma(browser):
    print("== Interfaz en inglés")
    page = watch(browser.new_page(viewport={"width": 1280, "height": 900}))
    page.goto(APP)
    es_home = page.inner_text("#v-home")
    page.click("#lang")
    check(page.evaluate("document.documentElement.lang") == "en" and page.title().startswith("Home"), "cambia la página, su idioma declarado y el título")
    check(page.evaluate("window.__LEMONBYTE__.untranslated()") == [], f"ningún texto fijo sin traducir {page.evaluate('window.__LEMONBYTE__.untranslated()')[:4]}")
    # Restos de español: se recorre cada vista y se miran los textos visibles que no están marcados como español
    scan = r"""() => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const re = /[áéíóúñ¿¡]|\b(el|los|las|una|del|para|con|que|por|tu|tus|sin|está|laboratorios?|repaso|nivel|lecturas?)\b/i;
      while (w.nextNode()) { const e = w.currentNode.parentElement; if (!e || !e.checkVisibility() || e.closest('[lang=es],[data-nt],script,style')) continue;
        const t = w.currentNode.data.trim(); if (t && re.test(t) && !/Ramírez|yoandy/i.test(t)) out.push(t); } return [...new Set(out)]; }"""
    for go in ["home", "labs", "reads", "work", "annex", "plan", "progress", "badges"]:
        page.click(f".nav [data-go={go}]"); page.wait_for_timeout(60)
        rest = page.evaluate(scan)
        check(rest == [], f"{go}: sin restos de español {rest[:5]}")
    page.click("#profile-btn"); rest = page.evaluate(scan); check(rest == [], f"perfil: sin restos de español {rest[:5]}")
    page.click(".nav [data-go=reads]"); page.click('[data-read="r-a0-1"]'); answer_read(page); rest = page.evaluate(scan)
    check(rest == [], f"lectura terminada: sin restos de español {rest[:5]}")
    page.click(".nav [data-go=work]"); page.click('[data-wq="2"]'); page.click("[data-wshow]"); rest = page.evaluate(scan)
    check(rest == [], f"pregunta de entrevista: sin restos de español {rest[:5]}")
    page.click("#open-help")
    for t in ["guia", "metodo", "labs", "atajos", "glosario", "perfil", "acerca"]:
        page.click(f"#ht-{t}"); page.wait_for_timeout(60); rest = page.evaluate(scan)
        check(rest == [], f"ayuda/{t}: sin restos de español {rest[:5]}")
    page.keyboard.press("Escape")
    # A mitad de un ejercicio de escribir, lo escrito no se pierde
    page.click(".nav [data-go=labs]"); page.click('.lab[data-unit="a0-1"]')
    for _ in range(12):
        ex = page.evaluate("(() => { const e = window.__LEMONBYTE__.current(); return { type: e.type, correct: e.correct }; })()")
        if ex["type"] == "type":
            break
        if ex["type"] in ("meaning", "reverse", "listen", "gap"):
            page.evaluate("(c) => [...document.querySelectorAll('#ex .opt')].find((b) => b.dataset.v.toLowerCase() === c.toLowerCase()).click()", ex["correct"])
        else:
            for w in ex["correct"].split(" "):
                page.evaluate("(w) => [...document.querySelectorAll('#bank .tile')].find((b) => !b.disabled && b.textContent === w).click()", w)
            page.click("#check")
        page.click("#s-next")
    page.fill("#typein", "hel")
    page.click("#lang")
    check(page.input_value("#typein") == "hel" and page.evaluate("document.documentElement.lang") == "es", "cambiar de idioma a mitad de ejercicio conserva lo escrito")
    page.click("#quit"); page.click("#cf-ok"); page.click("#lang")
    page.reload()
    check(page.evaluate("document.documentElement.lang") == "en" and "Home" in page.inner_text(".nav"), "se recuerda al volver")
    page.click("#lang"); page.click(".nav [data-go=home]")
    check(page.evaluate("document.documentElement.lang") == "es" and es_home.splitlines()[0] in page.inner_text("#v-home"), "y de vuelta al español sin dejar inglés")
    page.close()


def movil(browser):
    print("== Móvil")
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page = watch(ctx.new_page()); page.add_init_script(VOICE); page.goto(APP)
    for go in ["reads", "work", "plan"]:
        page.click("#more-btn"); page.click(f"#more-pop [data-go={go}]")
        check(page.locator(f"#v-{go}").is_visible() and overflow(page) == 0, f"{go} desde «Más», sin scroll horizontal")
    page.click("#more-btn"); page.click("#more-pop [data-go=work]")
    for t in ["phrases", "emails", "cv"]:
        page.click(f"[data-wtab={t}]"); check(overflow(page) == 0, f"trabajo/{t}: sin scroll horizontal")
    page.click("#more-btn"); page.click("#lang-m")
    check(page.evaluate("document.documentElement.lang") == "en" and overflow(page) == 0, "el idioma también se cambia desde «Más»")
    small = page.evaluate("[...document.querySelectorAll('#v-work button, .bottom button, .bottom a')].filter((b) => b.checkVisibility() && (b.offsetHeight < 24 || b.offsetWidth < 24)).length")
    check(small == 0, "todos los botones miden al menos 24 px")
    ctx.close()


with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    for part in (lecturas, trabajo, plan, meta, arranque, copia, idioma, movil):
        if len(sys.argv) > 1 and part.__name__ not in sys.argv[1:]:
            continue
        try:
            part(b)
        except Exception as e:  # una parte rota no esconde el resultado de las demás
            check(False, f"{part.__name__} se ha interrumpido: {str(e)[:400]}")
    print("== Seguridad")
    check(errores == [], f"sin errores en consola ni de CSP {errores[:3]}")
    check(red == [], f"cero peticiones de red {red[:3]}")
    b.close()

if fallos:
    print(f"\n{len(fallos)} FALLOS")
    sys.exit(1)
print("\nPantallas en verde")
