# Evaluación heurística de LemonByte (0.6 → 0.7)

Revisión de la app publicada en la 0.6.0 con las diez heurísticas de usabilidad de Nielsen y con la lista de revisión de interfaz de Emil Kowalski (`emil-design-eng`). Se miró en escritorio (1280 px) y en móvil (390 px y 320 px), en claro y en oscuro, siguiendo el recorrido de una persona nueva: inicio, laboratorios, un lab, la hoja de respuesta, la búsqueda, el Anexo y el perfil.

Gravedad: **3** = impide o hace perder trabajo, **2** = confunde o frena, **1** = detalle.

## Arreglado en la 0.7.0

| Heurística | Gravedad | Antes | Después | Por qué |
| --- | --- | --- | --- | --- |
| 3 · Control y libertad / 5 · Prevención de errores | 3 | La ✕ o **Escape** a mitad de un lab salían sin avisar y se perdía el intento (sin XP ni flags). | Si ya has respondido algo, se pide confirmación («¿Salir de este laboratorio? Llevas 4 de 10…»). El foco empieza en **Cancelar** y Escape cancela. Si no has respondido nada, sale directamente. | Escape es la tecla de «cerrar este diálogo»: con una pulsación accidental se tiraba un lab entero. |
| 1 · Visibilidad del estado | 2 | La barra del lab no decía cuántos ejercicios quedaban, y el lector de pantalla solo oía un porcentaje. | Contador `4/10` junto a la barra y `aria-valuetext="4 de 10 ejercicios"`. | Saber cuánto falta ayuda a decidir si seguir o salir. |
| 4 · Consistencia / 8 · Estética | 2 | En el móvil, el botón de búsqueda se encogía hasta ser una raya de unos 12 px, casi imposible de tocar. | Botón cuadrado de 38 px. Por debajo de 420 px la barra enseña solo el limón, como Megalodon. | El destino táctil mínimo es de 24 px (WCAG 2.2) y lo recomendable, 44 px. |
| 5 · Prevención de errores | 2 | Con un diálogo de confirmación abierto, las teclas 1–4 y Enter seguían respondiendo al ejercicio de detrás. | Con cualquier diálogo abierto, las teclas son del diálogo. | Una respuesta dada sin ver el ejercicio cuenta como fallo. |
| Emil · hover en táctil | 1 | Las celdas del mapa crecían al pasar el ratón también en el móvil, y al tocar se quedaban grandes. | `@media (hover: hover) and (pointer: fine)` y una transición de 160 ms con `--ease-out`. | En pantallas táctiles el «hover» se dispara al tocar y no se va. |

Cada arreglo tiene su prueba e2e. axe-core sigue sin infracciones (ahora también en la confirmación de salida).

## Pendiente, con propuesta

| Heurística | Gravedad | Qué pasa | Propuesta | Fase |
| --- | --- | --- | --- | --- |
| 4 · Consistencia (regla de estilo propia) | 2 | Las ondas de la tarjeta «Siguiente laboratorio» y la pestaña activa de la barra inferior del móvil usan el amarillo. La regla de `CLAUDE.md` lo reserva para lo que se gana, siempre de relleno y con texto oscuro. | Pasar las ondas y la pestaña activa al color de acento. | Lo decides tú: es identidad visual. |
| 2 · Relación con el mundo real | 2 | Del B1 en adelante todo es inglés de IT. A un estudiante de instituto los labs le dejan de servir. | Contenido general o de IT según el rol. | 0.8.0 |
| 6 · Reconocer antes que recordar | 1 | La búsqueda pone los labs bloqueados por delante de expresiones que ya puedes practicar. | Ordenar primero lo que está abierto y después lo bloqueado. | 0.7.1, con la nueva búsqueda |
| 8 · Diseño minimalista | 1 | La tarjeta «Meta diaria» queda medio vacía al empezar (barras a cero). | Estado vacío con una sola frase y la meta, sin el gráfico, hasta el primer día con XP. | 0.7.1 |
| 7 · Flexibilidad y eficiencia | 1 | El buscador no recuerda las búsquedas recientes. | La *search card* de Pin UI, con las búsquedas recientes, como en Megalodon. | 0.7.1 |
| 10 · Ayuda y documentación | 1 | La ayuda no tiene buscador. | Indexar la ayuda y el glosario en Ctrl K. | 0.7.1 |

## Lo que ya estaba bien

- **Visibilidad del estado**: la hoja de respuesta dice si has acertado, cuál era la respuesta y, en el dictado, la palabra exacta que falla.
- **Control**: hay atajos para todo (1–4, Enter, Ctrl K, `[`, `?`), hay foco atrapado en los diálogos y el foco vuelve a su sitio al cerrarlos.
- **Prevención de errores**: el progreso y el perfil se sanean al cargar, así que un `localStorage` roto no rompe la app.
- **Movimiento** (lista de Emil): solo se animan `transform` y `opacity`, con curvas propias (`--ease-out`, `--ease-drawer`). Ninguna animación entra desde `scale(0)`. Los botones responden con `scale(.97)` al pulsarlos, no hay `transition: all` y con «reducir movimiento» se quita el desplazamiento.
- **Accesibilidad**: axe-core WCAG 2.2 AA sin infracciones en más de 130 estados, en claro y en oscuro, en escritorio y en móvil.
