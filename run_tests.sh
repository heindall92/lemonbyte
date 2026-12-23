#!/usr/bin/env bash
# Ejecuta todas las pruebas: construcción, motor y contenido (Node), app en navegador (Playwright) y accesibilidad (axe-core).
# Las del navegador van a la vez; de cada una que falle se enseña la salida entera.
set -euo pipefail
cd "$(dirname "$0")"
echo "== Construcción de la app"; node app/build.js
echo "== Motor y contenido · node --test"; node --test tests/engine.test.js
echo "== Navegador · app, pantallas de la 0.9.0 y accesibilidad (axe-core, WCAG 2.2 AA), a la vez"
logs=$(mktemp -d); trap 'rm -rf "$logs"' EXIT
run() { local name=$1; shift; "$@" >"$logs/$name" 2>&1 & pids+=("$!:$name"); }
pids=(); bad=0
run app python3 tests/e2e_app.py
run pantallas python3 tests/e2e_pantallas.py
run a11y-claro python3 tests/a11y_app.py light
run a11y-oscuro python3 tests/a11y_app.py dark
for p in "${pids[@]}"; do
  if wait "${p%%:*}"; then echo "  ok  ${p#*:}: $(grep -c '^  ok' "$logs/${p#*:}") comprobaciones"; else bad=1; echo "  FALLO ${p#*:}"; cat "$logs/${p#*:}"; fi
done
[ "$bad" = 0 ] || exit 1
echo "== Todo en verde"
