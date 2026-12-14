"""Pruebas de LemonByte en un navegador real (Chromium con Playwright) sobre dist/index.html, con su CSP.

Uso:  python3 tests/e2e_app.py
Recorre lo que hace una persona: jugar un lab hasta la root flag, fallar y repetir, oír los efectos, guardar y
recargar, repasar, derrotar a un jefe final, hacer la prueba de nivel, buscar con Ctrl K, abrir la ayuda,
usar el teclado, el tema, el acento y el lateral, y el móvil. Comprueba que no hay errores ni peticiones de red.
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
fallos = []

# Cuenta los osciladores creados: cada efecto de sonido crea al menos uno.
COUNT_AUDIO = """
window.__tones = 0;
const C = window.AudioContext || window.webkitAudioContext;
if (C) { const o = C.prototype.createOscillator; C.prototype.createOscillator = function () { window.__tones++; return o.call(this); }; }
"""


def check(cond, msg):
    print(("  ok  " if cond else "  FALLO ") + msg)
    if not cond:
        fallos.append(msg)


def answer(page, right=True):
    """Responde el ejercicio en curso leyendo la respuesta correcta del gancho de pruebas."""
    ex = page.evaluate("(() => { const e = window.__LEMONBYTE__.current(); return { type: e.type, correct: e.correct }; })()")
    t, correct = ex["type"], ex["correct"]
    if t in ("meaning", "reverse", "listen", "gap"):
        page.evaluate("([c, right]) => [...document.querySelectorAll('#ex .opt')].find(b => (b.dataset.v.toLowerCase() === c.toLowerCase()) === right).click()", [correct, right])
    elif t in ("type", "dictation"):
        page.fill("#typein", correct if right else "zzz")
        page.click("#check")
    else:
        if right:
            for w in correct.split(" "):
                page.evaluate("(w) => [...document.querySelectorAll('#bank .tile')].find(b => !b.disabled && b.textContent === w).click()", w)
        else:
            page.locator("#bank .tile").first.click()
        page.click("#check")
    page.wait_for_selector("#sheet.show")
    return t


def play(page, wrong_first=0):
    n = 0
    while page.locator("#v-lesson").is_visible():
        answer(page, right=n >= wrong_first)
        n += 1
        page.click("#s-next")
        if n > 60:
            raise RuntimeError("el lab no termina")
    return n


def state(page):
    return page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}'))")


def set_state(page, mutate_js):
    page.wait_for_timeout(1400)  # deja terminar el guardado diferido de la app (1,2 s) para no pisarlo
    page.evaluate(f"(() => {{ const s = JSON.parse(localStorage.getItem('{KEY}') || '{{}}'); {mutate_js}; s.updatedAt = Date.now() + 1000; localStorage.setItem('{KEY}', JSON.stringify(s)); }})()")
    page.reload()


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    ctx.add_init_script(COUNT_AUDIO)
    page = ctx.new_page()
    errores, red = [], []
    page.on("pageerror", lambda e: errores.append(str(e)))
    page.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: red.append(r.url) if not r.url.startswith(("file:", "data:", "blob:")) else None)

    print("== Portada de GitHub Pages")
    page.goto((ROOT / "index.html").as_uri())
    page.wait_for_url("**/dist/index.html")
    check(page.url.endswith("/dist/index.html"), "la raíz del sitio abre la app (no el README)")

    print("== Primera visita")
    page.goto(APP)
    check(page.title() == "Inicio · LemonByte", f"título de la vista ({page.title()})")
    check(page.locator(".side .logo-img").count() == 1 and page.locator(".brand-t .byte").inner_text() == "Byte", "logo del limón y marca LemonByte en el lateral")
    check(page.locator("#continue-t").inner_text() == "Empezar", "botón «Empezar»")
    check(page.locator("#matrix-home .cell").count() == 100, "el inicio enseña el mapa de 100 labs")
    check(page.locator("#review").is_disabled(), "repaso desactivado sin expresiones aprendidas")
    plan = page.locator("#pt-list .pt-row")
    check(plan.count() == 2 and plan.first.inner_text().startswith("Termina un laboratorio") and "Saludos" in plan.first.inner_text(), "plan de hoy: sin nada visto no hay repaso; propone el siguiente lab")
    check(page.locator("#pt-status").inner_text() == "Por hacer" and page.locator("#pt-count").inner_text() == "0/2" and page.get_attribute("#pt-bar", "aria-valuenow") == "0", "plan de hoy: «Por hacer», 0/2 y barra a cero")
    check(page.locator("#week").is_hidden() and page.locator("#pt-empty").is_visible(), "sin XP esta semana: una frase en vez de siete barras a cero")
    check(page.locator("#pt-lines path").count() == 2, "árbol de conectores: tronco y una rama")
    rip = page.evaluate("""(() => { const r = document.getElementById('ripples'), s = r.querySelectorAll('.ripple');
      return { n: s.length, hidden: r.getAttribute('aria-hidden'), paused: r.dataset.paused, anim: getComputedStyle(s[0]).animationName,
               ink: getComputedStyle(s[0]).borderTopColor, z: +getComputedStyle(document.getElementById('nc-title')).zIndex,
               inside: r.parentElement.id }; })()""")
    check(rip["n"] == 5 and rip["hidden"] == "true" and rip["inside"] == "next-card", f"cinco ondas decorativas en «Siguiente laboratorio» {rip}")
    check(rip["anim"] == "ripple-out" and rip["paused"] == "false", "las ondas se animan mientras se ven")
    acc = page.evaluate("(() => { const d = document.createElement('i'); d.style.color = 'var(--accent)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; })()")
    check(rip["ink"] == acc, f"ondas en el color de acento: el amarillo es solo para lo que se gana ({rip['ink']})")
    check(rip["z"] >= 1, "el texto de la tarjeta queda por encima de las ondas")
    page.click(".nav [data-go=labs]")
    page.wait_for_timeout(150)
    check(page.get_attribute("#ripples", "data-paused") == "true", "las ondas se pausan al salir del inicio")
    page.click(".nav [data-go=home]")
    page.wait_for_timeout(150)
    check(page.get_attribute("#ripples", "data-paused") == "false", "y vuelven al regresar")
    plan.first.click()
    check(page.locator("#v-lesson").is_visible(), "la tarea del plan abre el lab que toca")
    page.click("#quit")
    page.click(".nav [data-go=home]")
    page.click(".nav [data-go=labs]")
    check(page.title() == "Laboratorios · LemonByte", "navegación a Laboratorios")
    check(page.locator("#route .st").count() == 6 and page.locator("#route .st.locked").count() == 5, "6 niveles, 5 bloqueados")
    check(page.locator("#phases .lab").count() == 14, "A0 tiene 14 labs (13 y el jefe)")
    check(page.locator("#phases .tier-tag").all_inner_texts() == ["FÁCIL", "MEDIA", "DIFÍCIL", "INSANE"] or page.locator("#phases .tier-tag").all_inner_texts() == ["Fácil", "Media", "Difícil", "Insane"], "fases Fácil, Media, Difícil e Insane")
    check(page.locator('.lab.boss[data-unit="a0-jefe"]').is_disabled(), "el jefe final empieza bloqueado")
    check(len(set(page.locator("#phases .kind-tag").all_inner_texts())) == 4, "cuatro tipos de lab distintos")

    print("== Lab perfecto: user y root flag, con sonido")
    page.click('.lab[data-unit="a0-1"]')
    check(page.locator("#v-lesson").is_visible(), "abre el lab")
    tones0 = page.evaluate("window.__tones")
    answer(page)
    check(page.evaluate("window.__tones") > tones0, "suena el efecto de acierto")
    page.click("#s-next")
    tipos = {"meaning"}
    while page.locator("#v-lesson").is_visible():
        tipos.add(answer(page)); page.click("#s-next")
    check(len(tipos) >= 4, f"varios tipos de ejercicio ({', '.join(sorted(tipos))})")
    check(page.locator("#d-h").inner_text() == "Root flag conseguida", "pantalla final: root flag")
    check(page.locator("#d-xp").inner_text() == "+136", "XP: 10 aciertos con combo + 20 de root = 136")
    nuevas = " ".join(page.locator("#d-badges b").all_inner_texts())
    check("Primera flag" in nuevas and "Sin fallos" in nuevas, "insignias nuevas: Primera flag y Sin fallos")
    page.screenshot(path=str(OUT / "final.png"))
    page.click("#d-home")
    check(page.locator("#c-xp").inner_text() == "136" and page.locator("#c-streak").inner_text() == "1", "XP y racha en la barra")
    card = page.locator('.lab[data-unit="a0-1"]')
    check(card.locator(".got-user").count() == 1 and card.locator(".got-root").count() == 1, "el lab muestra sus dos flags")

    print("== Fallar: sonido de fallo, repetición y sin root")
    page.click('.lab[data-unit="a0-2"]')
    tones0 = page.evaluate("window.__tones")
    answer(page, right=False)
    check(page.evaluate("window.__tones") > tones0, "suena el efecto de fallo")
    check("ko" in page.locator("#sheet").get_attribute("class") and "Respuesta:" in page.locator("#s-detail").inner_text(), "fallo marcado con la respuesta correcta")
    page.click("#s-next")
    n = play(page)
    check(n == 10, f"la fallada se repite al final (11 respuestas: {n + 1})")
    check(page.locator("#d-acc").inner_text() == "90 %" and page.locator("#d-h").inner_text() == "User flag conseguida", "90 %: user flag sin root")
    page.click("#d-home")

    print("== Silenciar los efectos")
    page.click("#sound")
    check(page.locator("#sound").get_attribute("aria-pressed") == "false", "el botón de sonido pasa a desactivado")
    page.click('.lab[data-unit="a0-3"]')
    tones0 = page.evaluate("window.__tones")
    answer(page)
    check(page.evaluate("window.__tones") == tones0, "silenciado no suena nada")
    page.click("#quit"); page.click("#cf-ok")
    page.reload()
    check(page.locator("#sound").get_attribute("aria-pressed") == "false", "la preferencia de sonido se recuerda")
    page.click("#sound")

    print("== Guardado y recarga")
    page.reload()
    check(page.locator("#v-labs").is_visible(), "tras recargar sigue en la vista enlazada (#labs)")
    page.click(".nav [data-go=home]")
    check(page.locator("#c-xp").inner_text() != "0" and page.locator("#continue-t").inner_text() == "Continuar", "la XP sobrevive y el botón pasa a «Continuar»")
    rows = page.locator("#pt-list .pt-row")
    check(rows.count() == 3 and [r.get_attribute("data-done") for r in rows.all()] == ["true", "true", "true"], "plan de hoy: repaso al día, labs hechos y meta cumplida, marcados solos")
    check(page.locator("#pt-status").inner_text() == "Hecho" and page.get_attribute("#pt-bar", "data-done") == "true" and page.get_attribute("#pt-bar", "aria-valuetext") == "3 de 3 tareas hechas", "plan de hoy: «Hecho» y 3 de 3")
    check(page.locator("#week").is_visible() and page.locator("#pt-empty").is_hidden(), "con XP aparece la semana")

    print("== Repaso espaciado")
    set_state(page, "for (const it of Object.values(s.items)) it.due = '2000-01-01'")
    page.click(".nav [data-go=home]")
    check(not page.locator("#review").is_disabled() and page.locator("#n-due").is_visible(), "con expresiones vencidas: botón activo y aviso en el lateral")
    page.click("#review")
    play(page)
    check(page.locator("#d-h").inner_text() == "Repaso completado" and "Repaso al día" in " ".join(page.locator("#d-badges b").all_inner_texts()), "repaso completado con su insignia")
    page.click("#d-home")

    print("== Jefe final")
    set_state(page, "for (let i = 1; i <= 10; i++) s.units['a0-' + i] = { user: true, root: false, best: 80 }")
    page.click(".nav [data-go=labs]")
    check(not page.locator('.lab.boss[data-unit="a0-jefe"]').is_disabled(), "con 10 de 13 labs se abre el jefe")
    page.click('.lab.boss[data-unit="a0-jefe"]')
    n = play(page)
    check(n == 12, f"el jefe son 12 retos ({n})")
    check(page.locator("#d-h").inner_text() == "Root flag conseguida", "jefe derrotado sin fallos")
    nuevas = " ".join(page.locator("#d-badges b").all_inner_texts())
    check("Jefe derrotado" in nuevas and "Nivel A0 superado" in nuevas and "10 labs" in nuevas, "insignias: Jefe derrotado, Nivel A0 superado y 10 labs")
    page.click("#d-home")
    check(page.locator("#route .st.locked").count() == 4, "A1 se abre al derrotar al jefe")

    print("== Teclado")
    page.click('#route .st[data-level="1"]')
    page.click('.lab[data-unit="a1-1"]')
    for _ in range(12):
        ex = page.evaluate("window.__LEMONBYTE__.current()")
        if ex["type"] in ("meaning", "reverse", "listen", "gap"):
            break
        answer(page); page.keyboard.press("Enter")
    vals = [page.locator("#ex .opt").nth(i).get_attribute("data-v") for i in range(4)]
    key = str(next(i for i, v in enumerate(vals) if v.lower() == ex["correct"].lower()) + 1)
    page.keyboard.press(key)
    check(page.locator("#sheet.show.ok").count() == 1, f"responder con la tecla {key}")
    page.keyboard.press("Enter")
    page.wait_for_timeout(500)
    check(page.locator("#sheet").is_hidden(), "Enter continúa y la hoja cerrada queda fuera del foco")
    check(page.locator("#l-count").inner_text().endswith("/10") and "de 10 ejercicios" in page.get_attribute("#l-prog", "aria-valuetext"), "el lab enseña cuántos ejercicios lleva (también al lector de pantalla)")
    page.keyboard.press("Escape")
    check(page.locator("#confirm-dlg").is_visible() and page.locator("#v-lesson").is_visible() and page.locator("#cf-h").inner_text() == "¿Salir de este laboratorio?", "Escape a mitad de lab pide confirmación en vez de perder el intento")
    check(page.evaluate("document.activeElement.id") == "cf-no", "el foco empieza en «Cancelar», no en la acción peligrosa")
    before = page.evaluate("window.__LEMONBYTE__.current() && window.__LEMONBYTE__.current().type")
    page.keyboard.press("1")
    check(page.locator("#confirm-dlg").is_visible() and page.locator("#sheet.show").count() == 0, "con la confirmación abierta, las teclas 1–4 no responden detrás")
    page.keyboard.press("Escape")
    check(page.locator("#confirm-dlg").is_hidden() and page.locator("#v-lesson").is_visible(), "Escape otra vez cancela y sigue en el lab")
    page.keyboard.press("Escape"); page.click("#cf-ok")
    check(page.locator("#v-labs").is_visible(), "confirmar sale del lab")

    print("== Prueba de nivel")
    page.click(".nav [data-go=placement]")
    while page.locator("#v-lesson").is_visible():
        answer(page); page.click("#s-next")
    check(page.locator("#d-h").inner_text() == "Tu punto de partida: C1", "todo bien: empieza en C1")
    page.click("#d-home")
    check(page.locator("#route .st.locked").count() == 0, "todos los niveles abiertos")

    print("== Búsqueda (Ctrl K)")
    page.keyboard.press("Control+k")
    check(page.locator("#search-dlg").is_visible() and page.evaluate("document.activeElement.id") == "s-input", "Ctrl K abre la búsqueda con el foco en el campo")
    page.fill("#s-input", "reunion")
    check(any("meeting" in t for t in page.locator("#s-results .s-item b").all_inner_texts()), "busca sin tildes: «reunion» encuentra «meeting»")
    page.fill("#s-input", "heatwave")  # sin rol: itinerario general
    page.keyboard.press("ArrowDown"); page.keyboard.press("ArrowUp"); page.keyboard.press("Enter")
    page.wait_for_timeout(150)
    check(page.locator("#search-dlg").is_hidden() and page.locator("#h-labs").inner_text() == "Opinar y contar", "Enter lleva al lab del resultado (B2 general)")
    page.keyboard.press("Control+k")
    rec = page.locator("#s-results .s-item").first
    check(page.locator("#s-results .s-group").first.inner_text().lower() == "recientes" and "a heatwave" in rec.inner_text() and rec.locator(".s-tile").count() == 1, "lo último que abriste queda en «Recientes», con su baldosa")
    check(page.evaluate("document.querySelector('#search-dlg .dlg').classList.contains('anchored')"), "en escritorio la tarjeta nace de la píldora de búsqueda")
    sheet = page.evaluate("(() => { const s = document.getElementById('s-sheet'), r = document.getElementById('sr-0'); return [s.style.opacity, Math.round(parseFloat(s.style.height)) === r.offsetHeight] })()")
    check(sheet == ["1", True], "una lámina marca la fila activa")
    page.keyboard.press("Delete")
    check(page.locator("#s-results .s-group").first.inner_text().lower() == "ir a" and page.evaluate("localStorage.getItem('lemonbyte-recent')") == "[]", "Supr quita el reciente")
    page.fill("#s-input", "meet")
    labs = page.evaluate("[...document.querySelectorAll('#s-results .s-item')].filter(b => b.querySelector('.t-lab')).map(b => b.querySelector('small').textContent.includes('bloqueado'))")
    check(labs == sorted(labs) and "resultados" in page.locator("#s-label").inner_text(), f"los labs que puedes jugar salen antes que los bloqueados ({labs})")
    page.fill("#s-input", "")
    page.click("#s-x")
    check(page.locator("#search-dlg").is_hidden(), "la ✕ con el campo vacío cierra la búsqueda")
    page.evaluate("localStorage.setItem('lemonbyte-recent', JSON.stringify(['g:profile', 'u:zz-9', 42, 'i:<img>']))")
    page.keyboard.press("Control+k")
    check(page.locator("#s-results .s-item").first.locator("b").inner_text() == "Tu perfil" and page.locator("#s-results .s-rm").count() == 1, "recientes manipulados: lo desconocido se descarta")
    page.click("#s-clear")
    check(page.locator("#s-restore").is_visible() and page.evaluate("localStorage.getItem('lemonbyte-recent')") == "[]", "«Borrar recientes» los vacía y ofrece «Restaurar»")
    page.click("#s-restore")
    check(page.locator("#s-results .s-item").first.locator("b").inner_text() == "Tu perfil", "«Restaurar» los devuelve")
    page.keyboard.press("Escape")

    print("== Centro de ayuda")
    page.locator("body").press("?")
    check(page.locator("#help-dlg").is_visible(), "? abre la ayuda")
    page.keyboard.press("ArrowRight")
    check(page.locator("#ht-metodo").get_attribute("aria-selected") == "true", "→ pasa a la pestaña Método")
    metodo = page.locator("#hp-metodo").inner_text()
    check("≥ 70 %" in metodo and "+20 XP" in metodo and "+50 XP" in metodo and "en 30 días" in metodo, "el método sale de las constantes del motor")
    blob = lambda: page.evaluate("(() => { const b = document.querySelector('#help-tabs [aria-selected=true]'), l = document.getElementById('lt-blob'); return [b.offsetLeft, b.offsetWidth, new DOMMatrix(getComputedStyle(l).transform).m41, l.offsetWidth, document.getElementById('lt-goo').classList.contains('instant')]; })()")
    x = blob()
    check(x[0] == x[2] and x[1] == x[3] and x[4], f"pestaña líquida bajo «Método», colocada sin animar al ir con teclado {x}")
    page.click("#ht-labs")
    page.wait_for_timeout(700)
    x = blob()
    check(x[0] == x[2] and x[1] == x[3] and not x[4], f"con el ratón la pestaña líquida se desliza hasta «Laboratorios» {x}")
    check("100 laboratorios y 752 expresiones" in page.locator("#hp-labs").inner_text(), "la pestaña Laboratorios cuenta 100 labs y 752 expresiones")
    page.click("#ht-acerca")
    check(page.locator("#eco-labs .eco-item").count() == 7 and page.locator("#eco .eco-item").count() == 8, "Acerca de: 7 laboratorios y 8 herramientas del autor")
    check("Yoandy Ramírez Delgado" in page.locator("#hp-acerca").inner_text(), "Acerca de: autor")
    page.keyboard.press("Escape")
    check(page.locator("#help-dlg").is_hidden(), "Escape cierra la ayuda")
    page.keyboard.press("Control+k")
    page.fill("#s-input", "leitner")
    check(page.locator("#s-results .s-group").all_inner_texts()[-1].lower() == "ayuda" and "Repaso espaciado" in page.locator("#s-results").inner_text(), "Ctrl K busca también en el glosario")
    page.locator(".s-item", has_text="Repaso espaciado").click()
    check(page.locator("#help-dlg").is_visible() and page.get_attribute("#ht-glosario", "aria-selected") == "true" and page.locator("#hp-glosario dt.hit").inner_text() == "Repaso espaciado", "el término abre el glosario y se resalta")
    page.keyboard.press("Escape")
    page.keyboard.press("Control+k")
    page.fill("#s-input", "atajos")
    page.keyboard.press("Enter")
    check(page.get_attribute("#ht-atajos", "aria-selected") == "true", "y las pestañas de la ayuda: «atajos» abre Atajos")
    page.keyboard.press("Escape")

    print("== Lateral, tema y acento")
    page.locator("body").press("[")
    check("collapsed" in page.get_attribute("#app", "class"), "[ contrae el lateral")
    page.reload()
    check("collapsed" in page.get_attribute("#app", "class"), "el lateral contraído se recuerda")
    page.click("#toggle-side")
    page.hover("#theme")
    page.wait_for_timeout(400)  # que acaben los hover del botón anterior: aquí solo cuentan las del tema
    dark = page.get_attribute("#theme", "aria-checked")
    page.focus("#theme"); page.keyboard.press("Enter")  # con el teclado no hay gota: el fundido de siempre
    check(page.get_attribute("#theme", "aria-checked") != dark, "el interruptor de tema cambia")
    check(page.locator(".fx-drop").count() == 0, "con el teclado no cae la gota (lo que se repite no se anima)")
    fundido = page.evaluate("""(() => { const t = document.getAnimations().filter(a => a.transitionProperty);
      const col = t.filter(a => /color|background|border|shadow|fill|stroke/.test(a.transitionProperty) && !a.effect.target.classList.contains('knob'));
      return { n: col.length, dur: [...new Set(col.map(a => a.effect.getTiming().duration))], start: [...new Set(col.map(a => a.startTime))],
               knob: t.some(a => a.transitionProperty === 'transform' && a.effect.target.matches('.ts-sun, .ts-moon')),
               body: col.some(a => a.effect.target === document.body), bar: col.some(a => a.effect.target.classList.contains('top')) }; })()""")
    check(fundido["n"] > 100 and fundido["dur"] == [320] and len(fundido["start"]) == 1,
          f"el tema funde entero a la vez: {fundido['n']} transiciones de color, misma duración {fundido['dur']} y mismo arranque")
    check(fundido["body"] and fundido["bar"], "el fondo y la barra de cristal funden con el resto (sin cajas a medio color)")
    check(fundido["knob"], "la luna y el sol giran al cambiar")
    page.wait_for_timeout(500)
    resto = page.evaluate("""(() => {
      const num = (v) => (String(v).match(/-?[\\d.]+/g) || []).map(Number);
      const visible = (a) => { const k = a.effect.getKeyframes(), p = a.transitionProperty.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        const x = num(k[0][p]), y = num(k[k.length - 1][p]); return x.length !== y.length || x.some((v, i) => Math.abs(v - y[i]) > 2); };
      return { cls: document.documentElement.classList.contains('theme-anim'),
               vis: document.getAnimations().filter(a => a.transitionProperty && visible(a)).map(a => a.transitionProperty + ' en ' + (a.effect.target.id || a.effect.target.className)) }; })()""")
    check(not resto["cls"] and resto["vis"] == [], f"al acabar no queda ningún cambio de color pendiente {resto['vis'][:3]}")
    page.click('[data-acc="verde"]')
    page.reload()
    check(page.evaluate("document.documentElement.dataset.accent") == "verde" and page.get_attribute("#theme", "aria-checked") != dark, "tema y acento se recuerdan")
    before = page.evaluate("document.documentElement.dataset.theme")
    page.click("#theme"); page.wait_for_timeout(120)
    check(page.locator(".fx-drop").count() == 1 and page.evaluate("document.documentElement.dataset.theme") == before, "con el ratón cae una gota sobre el botón antes de cambiar el tema")
    page.click("#theme")  # un segundo clic mientras cae no hace nada
    page.wait_for_timeout(1500)
    check(page.evaluate("document.documentElement.dataset.theme") != before and page.locator(".fx-drop, .fx-ring").count() == 0 and not page.evaluate("document.documentElement.classList.contains('fx-vt')"), "la gota abre el tema nuevo y no deja rastro")
    check(page.evaluate("localStorage.getItem('lemonbyte-theme')") != before, "el tema elegido con la gota también se recuerda")

    print("== Datos corruptos y migración")
    page.evaluate(f"localStorage.setItem('{KEY}', '{{\"xp\":\"<img src=x>\",\"units\":{{\"a0-1\":{{\"user\":1}}}}}}')")
    page.reload()
    check(page.locator("#c-xp").inner_text() == "0", "un progreso corrupto se descarta sin romper la app")
    page.evaluate(f"localStorage.removeItem('{KEY}'); localStorage.setItem('hermes-progress-v1', JSON.stringify({{ xp: 136, units: {{ 'a0-1': {{ user: true, root: true, best: 100 }} }} }}))")
    page.reload()
    check(page.locator("#c-xp").inner_text() == "136", "el progreso de HERMES 0.1 se conserva")

    print("== Movimiento reducido")
    rm = browser.new_page(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    rm.goto(APP)
    st = rm.evaluate("[...document.querySelectorAll('#ripples .ripple')].map(s => [getComputedStyle(s).animationName, +getComputedStyle(s).opacity])")
    check(all(a == "none" for a, _ in st) and sum(1 for _, o in st if o > 0) == 3, f"con movimiento reducido, tres anillos quietos {st}")
    rm.close()

    print("== Intro")
    fresh = browser.new_context(viewport={"width": 1440, "height": 900})
    ip = fresh.new_page()
    ip.on("pageerror", lambda e: errores.append(str(e)))
    ip.goto(APP.replace("?test", ""))
    ip.wait_for_timeout(1200)
    st = ip.evaluate("""(() => { const v = document.getElementById('intro-video'), w = document.getElementById('intro');
      return { shown: !w.hidden, role: w.getAttribute('role'), modal: w.getAttribute('aria-modal'), src: v.currentSrc.split('/').pop(),
               t: v.currentTime, muted: v.muted, inert: document.getElementById('app').inert, focus: document.activeElement.id,
               flag: localStorage.getItem('lemonbyte-intro') }; })()""")
    check(st["shown"] and st["role"] == "dialog" and st["modal"] == "true", "la primera visita abre la intro como diálogo modal")
    check(st["src"] == "lemonbyte-intro-h.webm" and st["t"] > 0.3 and st["muted"], f"en horizontal reproduce el vídeo apaisado, sin sonido ({st['src']}, {st['t']:.2f} s)")
    check(st["inert"] and st["focus"] == "intro-skip", "la app queda inerte detrás y el foco está en «Saltar intro»")
    check(st["flag"] == "1", "la intro se marca como vista")
    ip.keyboard.press("Tab")
    check(ip.evaluate("document.activeElement.id") == "intro-skip", "el foco no se escapa de la intro con Tab")
    ip.keyboard.press("Escape")
    ip.wait_for_timeout(700)
    check(ip.locator("#intro").is_hidden() and not ip.evaluate("document.getElementById('app').inert"), "Escape cierra la intro y devuelve la app")
    check(ip.locator("#welcome-dlg").is_visible() and ip.evaluate("document.activeElement.id") == "wl-name", "tras la intro, la bienvenida pide el nombre (con el foco en el campo)")
    ip.keyboard.press("Escape"); ip.wait_for_timeout(200)
    check(ip.locator("#welcome-dlg").is_hidden() and ip.evaluate("localStorage.getItem('lemonbyte-profile')") == '{"name":"","role":""}', "Escape la cierra y no vuelve a preguntar")
    ip.reload(); ip.wait_for_timeout(300)
    check(ip.locator("#welcome-dlg").is_hidden(), "en la segunda visita no sale la bienvenida")
    check(ip.locator("#intro").is_hidden(), "en la segunda visita ya no sale")
    ip.click("#open-help"); ip.click("#ht-acerca"); ip.click("#replay-intro")
    ip.wait_for_timeout(600)
    check(ip.locator("#intro").is_visible() and ip.locator("#help-dlg").is_hidden(), "Ayuda › Acerca de › «Ver la intro» la repite")
    ip.mouse.click(400, 300)
    ip.wait_for_timeout(700)
    check(ip.locator("#intro").is_hidden(), "un clic en cualquier sitio la salta")
    ip.evaluate("document.getElementById('intro-video').playbackRate = 16")
    ip.click("#open-help"); ip.click("#ht-acerca"); ip.click("#replay-intro")
    ip.evaluate("document.getElementById('intro-video').playbackRate = 16")
    ip.wait_for_timeout(2600)
    check(ip.locator("#intro").is_hidden(), "al terminar el vídeo se cierra sola")
    fresh.close()
    mob = browser.new_context(viewport={"width": 390, "height": 844})
    mp = mob.new_page(); mp.goto(APP.replace("?test", "")); mp.wait_for_timeout(800)
    check(mp.evaluate("document.getElementById('intro-video').currentSrc.split('/').pop()") == "lemonbyte-intro-v.webm", "en el móvil reproduce el vídeo vertical")
    mp.click("#intro-skip"); mp.wait_for_timeout(700)
    check(mp.locator("#intro").is_hidden(), "«Saltar intro» la cierra")
    mob.close()
    calm = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    cp = calm.new_page(); cp.goto(APP.replace("?test", "")); cp.wait_for_timeout(300)
    check(cp.locator("#intro").is_hidden(), "con movimiento reducido no hay intro")
    calm.close()

    print("== Anexo")
    page.goto(APP + "#anexo")
    page.wait_for_selector("#v-annex:not([hidden])")
    check(page.title() == "Anexo · LemonByte" and page.locator('.nav [data-go="annex"]').get_attribute("aria-current") == "page", "el Anexo está en el lateral y abre con #anexo")
    check(page.locator("#ax-route .st").count() == 14, "catorce unidades en el Anexo: nueve temáticas y cinco de verbos irregulares")
    check(page.locator("#ax-body .ax-gram").count() >= 2 and page.locator("#ax-body .ax-words li").count() >= 15, "cada unidad trae gramática y vocabulario")
    check(page.locator("#ax-body .ax-when b").count() > 0 and page.evaluate("[...document.querySelectorAll('#ax-body .ax-when')].every(e => !e.textContent.includes('*'))"), "el resaltado *así* se pinta en negrita, sin asteriscos sueltos")
    page.focus('#ax-route .st[aria-selected="true"]')
    page.keyboard.press("ArrowRight"); page.keyboard.press("ArrowRight")
    check(page.locator('#ax-route .st[aria-selected="true"]').get_attribute("data-ax") == "2" and page.evaluate("document.activeElement.id") == "ax-tab", "las flechas cambian de unidad y el foco va con ellas")
    check("Comida y cocina" in page.locator("#ax-body h2").first.inner_text(), "la unidad 3 es «Comida y cocina»")
    page.click('#ax-body [data-annex="ax-3"]')
    check(page.locator("#v-lesson").is_visible() and page.locator("#l-tier").inner_text().lower() == "anexo", "«Practicar la unidad» abre un lab del Anexo")
    check(page.evaluate("window.__LEMONBYTE__.current().item.unit") == "ax-3", "con las expresiones de la unidad")
    n = play(page)
    check(n == 10, f"la práctica son 10 ejercicios ({n})")
    check(page.locator("#d-h").inner_text() == "Unidad dominada" and page.locator("#d-xp").inner_text() == "+136", f"sin fallos: unidad dominada y +136 XP ({page.locator('#d-xp').inner_text()})")
    st = state(page)
    check(st["annex"]["ax-3"] == {"best": 100, "runs": 1} and any(k.startswith("ax-3:") for k in st["items"]), "guarda el mejor acierto y sus expresiones entran en el repaso")
    page.click("#d-home")
    check(page.locator("#v-annex").is_visible() and page.locator('#ax-route .st[data-ax="2"]').get_attribute("class").count("done") == 1, "«Volver al Anexo» y la unidad queda marcada")
    check(page.locator("#n-annex").inner_text() == "1/14", "el contador del lateral cuenta las unidades practicadas")
    page.click('#ax-route .st[data-ax="0"]')
    page.click('#ax-body [data-annex="ax-1"]')
    page.click("#quit")
    check(page.locator("#v-annex").is_visible() and page.locator("#confirm-dlg").is_hidden(), "salir sin haber respondido nada no pregunta y vuelve al Anexo")
    page.keyboard.press("Control+k"); page.fill("#s-input", "boniato")
    page.wait_for_selector("#s-results .s-item")
    page.keyboard.press("Enter")
    check(page.locator("#v-annex").is_visible() and page.locator('#ax-route .st[aria-selected="true"]').get_attribute("data-ax") == "2", "buscar «boniato» lleva a su unidad del Anexo")
    page.keyboard.press("Control+k"); page.fill("#s-input", "bought a new")
    page.wait_for_selector("#s-results .s-item")
    page.keyboard.press("Enter")
    check(page.locator('#ax-route .st[aria-selected="true"]').get_attribute("data-ax") == "10" and "-ought" in page.locator("#ax-body h2").first.inner_text(), "buscar «bought a new» lleva a la unidad de verbos irregulares en -ought")
    check(page.locator("#ax-body .ax-en", has_text="buy · bought · bought").count() == 1, "cada verbo irregular trae sus tres formas")
    check(page.evaluate("document.querySelector('#ax-route').scrollWidth <= document.querySelector('#ax-route').clientWidth"), "las catorce unidades caben sin desbordar")

    print("== Audio: dictado y «ordena lo que oyes»")
    ac = browser.new_context(viewport={"width": 1280, "height": 900})
    ac.add_init_script("window.__said = []; if (window.speechSynthesis) { window.speechSynthesis.speak = (u) => window.__said.push([u.text, u.rate]); }")
    ap = ac.new_page()
    ap.on("pageerror", lambda e: errores.append(str(e)))
    ap.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    ap.goto(APP + "#labs")
    ap.click('.lab[data-unit="a0-2"]')
    check(ap.locator("#l-name").inner_text() == "Presentarte", "lab de oído del A0")
    seen, n = {}, 0
    while ap.locator("#v-lesson").is_visible() and n < 30:
        ex = ap.evaluate("(() => { const e = window.__LEMONBYTE__.current(); return { type: e.type, correct: e.correct }; })()")
        t = ex["type"]
        if t == "dictation" and "dictation" not in seen:
            seen[t] = True
            ap.wait_for_timeout(350)
            said = ap.evaluate("window.__said.at(-1)")
            check(said and said[0] == ex["correct"], f"el dictado se oye solo al empezar ({said})")
            ap.click(".speak.slow"); slow = ap.evaluate("window.__said.at(-1)")
            check(slow[0] == ex["correct"] and slow[1] < 0.8, f"la tortuga la repite despacio ({slow[1]})")
            check(ap.get_attribute("#typein", "aria-label") == "La frase que oyes, en inglés" and ap.locator("#ex .sent").count() == 0, "el dictado no enseña la frase escrita")
            ap.fill("#typein", ex["correct"].replace("I am", "I'm").lower().rstrip(".?!") + "  ")
            ap.click("#check"); ap.wait_for_selector("#sheet.show")
            check("ok" in ap.get_attribute("#sheet", "class"), "acepta la frase sin mayúsculas ni punto final")
        elif t == "dictation" and "dictation2" not in seen:
            seen["dictation2"] = True
            words = ex["correct"].split(" ")
            ap.fill("#typein", " ".join(words[:-1]))
            ap.click("#check"); ap.wait_for_selector("#sheet.show")
            marks = ap.locator("#s-detail .diff mark").all_inner_texts()
            check(marks == [words[-1]], f"en el fallo marca solo la palabra que falta ({marks})")
        elif t == "listenbuild" and t not in seen:
            seen[t] = True
            ap.wait_for_timeout(350)
            check(ap.evaluate("window.__said.at(-1)[0]") == ex["correct"] and ap.locator("#ex .sent").count() == 0, "«ordena lo que oyes» suena y no enseña la traducción")
            answer(ap)
        else:
            answer(ap)
        ap.click("#s-next"); n += 1
    check("dictation" in seen and "listenbuild" in seen, f"el lab de oído trae dictado y «ordena lo que oyes» ({sorted(seen)})")
    ac.close()

    print("== Bienvenida y perfil")
    wc = browser.new_context(viewport={"width": 1280, "height": 900})
    wp = wc.new_page()
    wp.on("pageerror", lambda e: errores.append(str(e)))
    wp.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    wp.on("request", lambda r: red.append(r.url) if not r.url.startswith(("file:", "data:", "blob:")) else None)
    wp.goto(APP + "&welcome")
    wp.wait_for_selector("#welcome-dlg:not([hidden])")
    check(wp.locator("#wl-roles input[type=radio]").count() == 4 and wp.get_attribute("#welcome-dlg .dlg", "aria-modal") == "true", "la bienvenida es un diálogo modal con cuatro roles")
    check(wp.evaluate("window.__LEMONBYTE__.E.ITEMS.find(i => i.key === 'a0-2:0').exEn") == "My name is Alex.", "sin nombre, los ejercicios usan «Alex»")
    wp.fill("#wl-name", "Ana María <b>")
    wp.click('#wl-roles .wl-role:has(input[value="estudiante"])')
    wp.click("#wl-ok")
    wp.wait_for_selector("#v-annex:not([hidden])")
    prof = wp.evaluate("JSON.parse(localStorage.getItem('lemonbyte-profile'))")
    check(prof == {"name": "Ana María b", "role": "estudiante"}, f"el nombre se guarda limpio, sin símbolos ({prof})")
    check(wp.locator(".toast").first.inner_text().startswith("Ana María b, Empieza por el Anexo"), "a quien estudia le recomienda empezar por el Anexo y lo lleva allí")
    items = wp.evaluate("(() => { const I = window.__LEMONBYTE__.E.ITEM_BY_KEY; return [I['a0-2:0'].exEn, I['a0-2:0'].exEs, I['a2-4:4'].exEn] })()")
    check(items[0] == "My name is Ana María b." and items[1] == "Me llamo Ana María b." and items[2] == "Kind regards, Ana María b", f"los ejercicios usan su nombre ({items})")
    check(wp.evaluate("JSON.stringify(window.__LEMONBYTE__.E.ITEMS).includes('Yoandy')") is False, "ningún ejercicio menciona al autor")
    check(wp.locator("#pf-name").inner_text() == "Hola, Ana María b" and wp.locator("#pf-role").inner_text() == "Estudiante", "el lateral saluda y enseña el rol")
    check("Ana" not in json.dumps(state(wp) or {}), "el perfil no entra en el progreso (que se puede sincronizar con la cuenta)")
    wp.click("#profile-btn")
    wp.wait_for_selector("#v-profile:not([hidden])")
    check(wp.evaluate("location.hash") == "#perfil" and wp.title().startswith("Tu perfil") and wp.locator("#h-profile").inner_text() == "Hola, Ana María b", "«Tu perfil» abre su página (#perfil) y saluda")
    check(wp.locator("#pf-hero .pf-av").inner_text() == "AM" and "Estudiante" in wp.locator("#pf-hero").inner_text() and "Nivel A0" in wp.locator("#pf-hero").inner_text(), "la tarjeta lleva iniciales, rol y nivel")
    check(wp.locator("#pf-stats > div").count() == 7 and wp.locator("#pf-heat .heat i").count() == 105, "siete cifras y 15 semanas de actividad")
    check(wp.input_value("#pf-in-name") == "Ana María b" and wp.locator('#pf-roles input[value="estudiante"]').is_checked(), "el formulario trae sus datos")
    wp.evaluate("""(() => { const k = window.__LEMONBYTE__.E.dayOf(new Date()); const s = JSON.parse(localStorage.getItem('lemonbyte-progress-v1') || '{}'); s.v = 2; s.xp = 140; s.history = { [k]: 120 }; s.badges = { 'first-flag': k }; localStorage.setItem('lemonbyte-progress-v1', JSON.stringify(s)); })()""")
    wp.goto(APP + "#perfil"); wp.wait_for_selector("#v-profile:not([hidden])")
    check(wp.locator("#pf-heat .heat i.l4").count() == 1 and "120 XP en 1 día" in wp.get_attribute("#pf-heat .heat", "aria-label"), "la actividad pinta el día con su XP y lo resume para el lector de pantalla")
    check(wp.locator("#pf-badges li .bd.got").count() == 1 and "140" in wp.locator("#pf-stats").inner_text(), "salen la XP y las últimas insignias")
    b1 = "window.__LEMONBYTE__.E.contentOf(3).map(u => u.id)"
    check("b1-g1" in wp.evaluate(b1) and "b1-1" not in wp.evaluate(b1) and wp.evaluate("document.documentElement.dataset.track") == "general", "quien estudia va por el itinerario general: «Contar un problema» en vez de «Explicar un problema técnico»")
    check("Inglés general" in wp.locator("#pf-track").inner_text(), "el perfil dice qué itinerario sigues")
    wp.evaluate("window.__marca = 1")
    wp.click('#pf-roles .wl-role:has(input[value="otro"])'); wp.click("#pf-save"); wp.wait_for_timeout(200)
    check(wp.locator("#pf-role").inner_text() == "Aprendo por mi cuenta" and "Perfil guardado" in wp.locator("#toasts").inner_text() and wp.evaluate("window.__marca") == 1, "cambiar de rol sin cambiar de itinerario se guarda sin recargar")
    wp.click('#pf-roles .wl-role:has(input[value="it"])'); wp.click("#pf-save"); wp.wait_for_timeout(700)
    check(wp.evaluate("window.__marca") is None and "b1-1" in wp.evaluate(b1) and "b1-g1" not in wp.evaluate(b1) and "Inglés de IT" in wp.locator("#pf-track").inner_text(), "un rol de IT recarga con el itinerario de IT")
    check(wp.locator("#pf-role").inner_text() == "Trabajo en IT o ciberseguridad" and "Perfil guardado" in wp.locator("#toasts").inner_text() and wp.locator("#v-profile").is_visible() and "140" in wp.locator("#pf-stats").inner_text(), "y vuelve al perfil con la XP intacta")
    wp.fill("#pf-in-name", "Leo"); wp.click("#pf-save"); wp.wait_for_timeout(700)
    check(wp.evaluate("window.__LEMONBYTE__.E.ITEM_BY_KEY['a0-2:0'].exEn") == "My name is Leo." and "Perfil guardado" in wp.locator("#toasts").inner_text() and wp.locator("#v-profile").is_visible() and wp.locator("#pf-hero .pf-av").inner_text() == "L", "cambiar el nombre rehace los ejercicios y vuelve al perfil")
    wp.click("#pf-clear")
    check(wp.locator("#confirm-dlg").is_visible() and wp.get_attribute("#confirm-dlg .dlg", "role") == "alertdialog", "vaciar el perfil pide confirmación")
    wp.keyboard.press("Escape")
    check(wp.locator("#confirm-dlg").is_hidden() and wp.evaluate("JSON.parse(localStorage.getItem('lemonbyte-profile')).name") == "Leo", "Escape cancela y no borra nada")
    wp.click("#pf-clear"); wp.click("#cf-ok"); wp.wait_for_timeout(700)
    check(wp.evaluate("JSON.parse(localStorage.getItem('lemonbyte-profile'))") == {"name": "", "role": ""} and wp.evaluate("window.__LEMONBYTE__.E.ITEM_BY_KEY['a0-2:0'].exEn") == "My name is Alex.", "vaciar borra nombre y rol y vuelve a «Alex»")
    check(wp.evaluate("JSON.parse(localStorage.getItem('lemonbyte-progress-v1')).xp") == 140 and "vaciado" in wp.locator("#toasts").inner_text() and wp.locator("#welcome-dlg").is_hidden(), "vaciar el perfil no toca el progreso ni vuelve a preguntar")
    check(wp.locator("#pf-clear").is_disabled(), "con el perfil vacío no hay nada que vaciar")
    wp.click("#open-help"); wp.click("#ht-perfil")
    check(wp.locator("#hp-perfil").is_visible() and "Vaciar perfil" in wp.locator("#hp-perfil").inner_text() and wp.locator('#hp-perfil [data-const="DAILY_GOAL"]').inner_text() == "50", "la ayuda explica el perfil y la privacidad")
    wp.click("#ht-acerca")
    labs = wp.locator("#eco-labs .eco-item b").all_inner_texts()
    check(labs == ["LemonByte", "Megalodon", "Blue-Jr", "WhiteFox", "RiskManager-Jr", "Atlas GRC", "Astrolabio"] and wp.locator("#eco-labs .self").get_attribute("aria-current") == "page", f"«Acerca de» enlaza los laboratorios del autor ({labs})")
    check(wp.locator('#hp-acerca a[href*="linkedin.com"]').count() == 1 and wp.locator('#hp-acerca a[href*="hackthebox"]').count() == 1 and "GPLv2" in wp.locator("#hp-acerca").inner_text(), "autor con LinkedIn y Hack The Box, y licencias")
    check(wp.evaluate("[...document.querySelectorAll('#hp-acerca a[target=_blank]')].every(a => a.rel.includes('noopener') && a.rel.includes('noreferrer'))"), "los enlaces externos no filtran la página de origen")
    wp.evaluate("localStorage.setItem('lemonbyte-profile', JSON.stringify({ name: '<img src=x onerror=alert(1)>', role: '__proto__', extra: 1 }))")
    wp.reload(); wp.wait_for_timeout(300)
    check(wp.locator("#pf-name").inner_text() == "Hola, img srcx onerroralert" and wp.locator("#pf-role").inner_text() == "Nombre y rol" and wp.locator("img[src=x]").count() == 0, "un perfil manipulado se sanea al cargar")
    wp.evaluate("localStorage.setItem('lemonbyte-profile', '{roto')"); wp.reload(); wp.wait_for_timeout(300)
    check(wp.locator("#pf-name").inner_text() == "Tu perfil", "un perfil corrupto no rompe la app")
    wc.close()

    print("== Móvil")
    m = browser.new_page(viewport={"width": 390, "height": 844})
    m.goto(APP)
    check(m.evaluate("document.documentElement.scrollWidth - innerWidth") == 0, "sin scroll horizontal en el inicio")
    check(m.locator(".side").is_hidden() and m.locator(".bottom").is_visible(), "en móvil: sin lateral y con barra inferior")
    # el color de la pestaña tiene una transición de 0,2 s: se espera a que termine antes de medir
    # Espera sondeando con evaluate: wait_for_function sondea con eval y la CSP de la app (sin 'unsafe-eval') lo bloquea
    for _ in range(30):
        if m.evaluate("(() => { const a = document.querySelector('.bottom [aria-current=page]'); return !!a && !a.getAnimations().length; })()"): break
        m.wait_for_timeout(100)
    tab = m.evaluate("(() => { const a = document.querySelector('.bottom [aria-current=page]'), d = document.createElement('i'); d.style.color = 'var(--accent)'; document.body.append(d); const r = [getComputedStyle(a).color, getComputedStyle(d).color]; d.remove(); return r; })()")
    check(tab[0] == tab[1], f"la pestaña activa del móvil va en el color de acento, no en amarillo {tab}")
    m.click("#more-btn")
    check(m.locator("#more-pop").is_visible(), "«Más» abre el resto de secciones")
    check(m.locator("#acc-dots-m [data-acc]").count() == 7 and m.locator("#acc-dots-m").is_visible(), "en móvil, los 7 acentos están en «Más»")
    m.click('#acc-dots-m [data-acc="orquidea"]')
    check(m.evaluate("document.documentElement.dataset.accent") == "orquidea" and m.locator("#more-pop").is_visible(), "elegir un acento en el móvil lo aplica sin cerrar el menú")
    check(m.evaluate("[...document.querySelectorAll('[data-acc=orquidea]')].every(b => b.getAttribute('aria-pressed') === 'true')"), "la paleta del lateral y la del móvil van sincronizadas")
    check(m.locator('#more-pop [data-go="annex"]').is_visible(), "el Anexo también está en «Más»")
    m.click('#more-pop [data-go="profile"]')
    check(m.locator("#v-profile").is_visible() and m.evaluate("document.documentElement.scrollWidth - innerWidth") == 0, "«Tu perfil» desde «Más», sin scroll horizontal")
    m.click("#more-btn")
    m.click('#more-pop [data-go="annex"]')
    check(m.locator("#v-annex").is_visible() and m.evaluate("document.documentElement.scrollWidth - innerWidth") == 0, "Anexo en el móvil sin scroll horizontal")
    m.click("#more-btn")
    m.click('#more-pop [data-go="badges"]')
    check(m.locator("#v-badges").is_visible(), "desde «Más» se llega a Insignias")
    m.click('.bottom [data-go="labs"]')
    m.click('.lab[data-unit="a0-1"]')
    check(m.evaluate("document.documentElement.scrollWidth - innerWidth") == 0, "sin scroll horizontal en el lab")
    m.screenshot(path=str(OUT / "movil-lab.png"))

    print("== Seguridad")
    check(errores == [], f"sin errores en consola ni de CSP {errores[:3]}")
    check(red == [], f"cero peticiones de red {red[:3]}")
    browser.close()

if fallos:
    print(f"\n{len(fallos)} FALLOS")
    sys.exit(1)
print("\nE2E en verde")
