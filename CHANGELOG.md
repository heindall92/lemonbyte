# Cambios

## 0.10.0 · 2026-12-23 · Mi meta, y siempre en claro al empezar

- **Mi meta**: responde a la pregunta de si vas a llegar. Con el nivel y la fecha de «Tu plan» calcula las horas que faltan, las que necesitas por semana y las que estudias de verdad, y te dice cuánto añadir. Trae la escala de A0 a C2, el seguimiento de ocho semanas, cómo aprendes, puntos fuertes y débiles por destreza, una semana ideal y la lista para el examen oficial (A2 Key, B1 Preliminary, B2 First o C1 Advanced), con enlace a los modelos gratuitos de Cambridge.
- **Horas reales**: el tiempo en labs, lecturas y «Trabajo» se cuenta solo mientras lo usas; una pestaña olvidada no suma. Lo que estudias fuera se apunta a mano.
- **Estimación prudente**: en cada nivel, la mitad la dan los labs y la otra mitad las horas. Cien labs cortos no equivalen a las 750 horas que Cambridge calcula para un C1. El apartado «¿Cómo se calcula?» lo explica entero.
- **Siempre en claro al empezar**, aunque el sistema esté en oscuro, también en la bienvenida que pide el nombre. Si eliges oscuro, se recuerda.
- **Arreglado**: en la ventana de ayuda, las pestañas de arriba salían cortadas cuando el contenido era largo.
- La copia del progreso incluye la meta, las horas y las destrezas. Al combinar dos copias, las horas de un mismo día no se suman dos veces.
- **Pruebas**: 79 del motor (12 nuevas), 186 comprobaciones de la app, 121 de las pantallas (28 nuevas, entre ellas el arranque en claro con el sistema en oscuro y las pestañas de la ayuda) y axe en 226 estados sin infracciones.

## 0.9.0 · 2026-12-23 · Leer, hablar y planificar, en español o en inglés

- **Lecturas**: 18 textos y conversaciones propios (12 por itinerario, dos por nivel, de A0 a C1), con cuatro preguntas cada uno. Al contestar, la prueba de cada respuesta se marca en el texto. Se pueden hacer **solo escuchando**: el texto se tapa hasta el final. En las conversaciones habla una voz distinta por persona si el dispositivo tiene varias.
- **Inglés para el trabajo**: 20 preguntas de entrevista con consejo y respuesta modelo, 50 frases para reuniones, llamadas y soporte, 6 correos listos para copiar (con tu nombre) y el vocabulario del currículum. Puedes **grabarte y oírte** en las preguntas y las frases: el audio se queda en la memoria de la página y se borra al salir.
- **Tu plan**: eliges nivel, fecha y días, y LemonByte reparte los labs que faltan. El calendario enseña lo hecho, lo que toca y los repasos que vencen; avisa si el ritmo es poco realista y propone una fecha; y se lleva a tu calendario como `.ics`. Adaptado de la Calendar Card de [Pin UI](https://www.pinui.xyz) (MIT).
- **Copia del progreso**: se descarga en JSON (sobre `yrd-ecosistema`), sin tu nombre ni tu rol. Al recuperarla se compara con lo que hay antes de tocar nada, y se puede combinar, sustituir y deshacer. La zona para soltar el fichero se adapta de la Dynamic Drop Zone de Pin UI (MIT).
- **Interfaz en español y en inglés**, con un interruptor en la barra (en el móvil, en «Más»). Se recuerda, y cambiarla a mitad de un ejercicio no borra lo escrito.
- **Arreglado**: tras la prueba de nivel, el siguiente lab propuesto es del nivel que te salió, no del A0. Un progreso manipulado ya no puede colar claves heredadas como `toString` en el repaso. Tres expresiones del curso, corregidas.
- **Menú lateral** en dos grupos. En ventanas bajas, la sección actual queda siempre a la vista.
- **Pruebas**: 67 del motor (19 nuevas), 186 comprobaciones de la app y 93 de las pantallas nuevas (`tests/e2e_pantallas.py`), y axe en unos 210 estados sin infracciones. `run_tests.sh` lanza las del navegador a la vez.

## 0.8.3 · 2026-12-14 · Los 110 verbos irregulares

- **Cinco unidades nuevas en el Anexo (10 a 14)** con los 110 verbos irregulares de tu lista, agrupados por cómo cambian sus tres formas:
  - tres iguales (put, put, put) y las que vuelven a la forma base (come, came, come);
  - pasado igual al participio en -ought, -aught y -t (bought, taught, slept, sent);
  - pasado igual al participio, el resto (said, made, won), con cuándo usar pasado simple y cuándo presente perfecto;
  - participio en -en (taken, written, broken);
  - i → a → u (sing, sang, sung), -ew y -own (knew, known), -orn y los rebeldes (be, do, go, see).
- Cada unidad trae dos puntos de gramática en español, tablas «base · pasado · participio» que la voz lee enteras, frases útiles y un lab de 10 ejercicios con frases propias. Lo que practiques entra en tu repaso y en la búsqueda (Ctrl K).
- Pruebas: una prueba de motor nueva (48) comprueba que están los 110 verbos, sin repetir y con sus tres formas. Hay 3 comprobaciones e2e nuevas (186) y un estado más para axe.

## 0.8.2 · 2026-12-14 · C1 general: el itinerario general, completo

- **C1 general: «Matices y cultura»**. Son 5 labs nuevos con frases propias en el sitio de Presentar a dirección, Phrasal verbs técnicos, Regulación europea, Gobierno de la IA y Redactar políticas: Argumentar por escrito, Phrasal verbs del día a día, Sociedad y política, Ciencia y ética, y Expresiones idiomáticas.
- Con esto el itinerario general queda completo: 25 labs propios sustituyen a los de IT del B1, el B2 y el C1.

## 0.8.1 · 2026-12-14 · B2 general

- **B2 general: «Opinar y contar»**. Son 13 labs nuevos con frases propias en el sitio de los de pentest y GRC: Debatir la actualidad, Relaciones personales, La ley y el delito, Salud y bienestar, Dinero y ahorro, Contar anécdotas, Naturaleza y animales, Vivir en otro país, La tecnología en tu día a día, Cambios en la vida, Salir por ahí, Ganarse la vida y Lo inexplicable. Los temas siguen el temario habitual de un B2; las frases son nuevas.
- Se quedan en los dos itinerarios: Negociar plazos, Hablar en público, Feedback y evaluación, y Liderar un equipo.
- «Pentester bilingüe» deja de aparecer en el itinerario general, porque sus tres labs son de IT.

## 0.8.0 · 2026-12-14 · Inglés para todos: dos itinerarios

- **Itinerario general por defecto**. Quien estudia o aprende por su cuenta (o no ha elegido rol) sigue el inglés general. Los roles «Trabajo en IT o ciberseguridad» y «Busco trabajo en IT» siguen el inglés de IT. Cada itinerario tiene sus 100 labs.
- **B1 general**: 7 labs nuevos con frases propias (Contar un problema, Estudiar y exámenes, Medio ambiente, Cine, series y música, Viajar por tu cuenta, Compartir piso y Planes de futuro). Sustituyen a los 7 labs de IT del B1 en el mismo sitio, con la misma fase y el mismo tipo. El nivel se llama «Defenderse en inglés».
- **Cambiar de rol no borra nada**: el progreso, el repaso y las insignias de los labs del otro itinerario se guardan, aunque no cuenten mientras sigues este. Si el rol nuevo cambia de itinerario, la página se recarga; si no, se guarda al momento.
- «Tu perfil» dice qué itinerario sigues y la ayuda lo explica.
- «Pentester bilingüe» solo existe en el itinerario de IT, y los contadores de insignias cuentan solo las de tu itinerario.
- El enlace «Código abierto» del pie ya no arranca su fundido a destiempo al cambiar de tema (una comprobación e2e fallaba a veces por esto).
- Pruebas: 4 pruebas de motor nuevas (47) y 4 comprobaciones e2e nuevas (183).

## 0.7.3 · 2026-12-14 · Prueba del móvil estable

- La prueba del color de la pestaña activa del móvil medía el color a mitad de su transición de 0,2 s y fallaba en la CI de `main`. Ahora espera a que la transición termine. La app no cambia.
- Las esperas de las pruebas ya no usan `wait_for_function`: en Playwright 1.56, el de la CI, sondea con `eval` y la CSP de la app (sin `'unsafe-eval'`) lo bloquea. Ahora sondean con `evaluate`. Comprobado con Playwright 1.56 en local.

## 0.7.2 · 2026-12-14 · Pin UI: plan de hoy y pestañas líquidas

- **Plan de hoy** en la portada, adaptado de la Task Card de [Pin UI](https://www.pinui.xyz/components/task-card) (MIT). Sustituye a «Meta diaria»: repasa lo pendiente, termina un laboratorio y llega a la meta diaria. Las tareas cuelgan de un árbol de conectores y **se marcan solas** con lo que haces (nunca a mano, así que no se puede marcar algo que no has hecho). Al volver de un lab, lo recién hecho se rellena y la marca se dibuja. Cada fila lleva a su tarea. El repaso solo aparece cuando ya hay expresiones vistas. La barra de progreso pasa a amarillo cuando lo completas, porque eso sí se gana.
- **Estado vacío** (heurística 8): sin XP esta semana, una frase en lugar de siete barras a cero.
- **Pestañas líquidas** en el centro de ayuda, adaptadas de las Liquid Tabs de [Pin UI](https://www.pinui.xyz/components/liquid-tabs) (MIT): la pestaña activa y el contenido son una sola forma (filtro *goo*), como la pestaña de una carpeta. Con el ratón se desliza a la siguiente y el contenido entra por ese lado; con el teclado se coloca sin animar. Con alto contraste de Windows se marca con un contorno.
- **La ayuda y el glosario se buscan con Ctrl K** (heurística 10): «leitner» encuentra «Repaso espaciado», lo abre en el glosario y lo resalta; «atajos» abre la pestaña Atajos.
- **El amarillo, solo para lo que se gana** (decisión de Yoandy sobre la evaluación heurística): las ondas de «Siguiente laboratorio» y la pestaña activa de la barra inferior del móvil pasan al color de acento, y siguen al acento que elijas.
- Pruebas: 1 prueba de motor nueva (43), 14 comprobaciones e2e nuevas (179 en total) y axe-core sin infracciones en 134 estados.

## 0.7.1 · 2026-12-14 · Pin UI: tema y búsqueda

- **Interruptor de tema** adaptado del Theme Switch de [Pin UI](https://www.pinui.xyz/components/theme-switch) (MIT), como en Megalodon. Es un botón cuadrado: la luna y el sol giran un cuarto de vuelta. Con el ratón, una gota cae sobre el botón, deja una onda y el tema nuevo se abre en círculo desde ahí (View Transitions). Con el teclado, con «reducir movimiento» o en navegadores sin View Transitions, el fundido de siempre: lo que se repite no se anima.
- **Búsqueda** adaptada de la Search Card de [Pin UI](https://www.pinui.xyz/components/search-card) (MIT). En escritorio la tarjeta nace de la píldora de búsqueda. Cada resultado lleva su baldosa de color (lab, Anexo, expresión o página), una lámina se desliza bajo la fila activa y se cuenta cuántos resultados hay, también para el lector de pantalla.
- **Recientes**: lo último que abres desde la búsqueda vuelve arriba (6 como mucho). Cada reciente se quita con Supr o con su ✕, y «Borrar recientes» los vacía con opción de «Restaurar». Se guardan solo en este navegador y se sanean al cargar.
- Los labs que puedes jugar salen antes que los bloqueados (pendiente de la evaluación heurística).
- La ✕ de la búsqueda borra lo escrito y, con el campo vacío, cierra.
- «Acerca de» y el README citan Pin UI.
- Pruebas: 13 comprobaciones e2e nuevas (165 en total) y axe-core sin infracciones en unos 134 estados.

## 0.7.0 · 2026-12-14 · Evaluación heurística

- **Evaluación heurística** de toda la app con las diez heurísticas de Nielsen y la lista de revisión de Emil Kowalski. Está en [`docs/heuristica.md`](docs/heuristica.md), con la gravedad de cada problema, lo arreglado y lo que queda con su fase.
- **Salir de un lab ya no tira el intento sin avisar**: si has respondido algo, la ✕ o Escape piden confirmación (el foco empieza en «Cancelar» y Escape cancela). Sin respuestas, se sale directamente.
- **Contador de ejercicios** junto a la barra del lab (`4/10`), también para el lector de pantalla.
- Con un diálogo abierto, las teclas 1–4 y Enter ya no responden al ejercicio de detrás.
- **Móvil**: el botón de búsqueda vuelve a ser un botón de 38 px (antes se encogía hasta ser una raya). Por debajo de 420 px la barra enseña solo el limón.
- Las celdas del mapa solo crecen con el ratón, no al tocar en el móvil.
- La confirmación de «Vaciar perfil» y la de salir comparten el mismo diálogo.
- Pruebas: 5 comprobaciones e2e nuevas (152 en total) y axe-core sin infracciones en 134 estados (también en la confirmación de salida).

## 0.6.0 · 2026-12-14 · Tu perfil

- **Página «Tu perfil»** (`#perfil`), como en Megalodon: tarjeta con tu avatar (tus iniciales), tu rol y el nivel que tienes abierto, siete cifras (XP, racha, user flags, root flags, insignias, unidades del Anexo dominadas y expresiones vistas), quince semanas de actividad con intensidad según la meta diaria y tus últimas insignias.
- Desde la misma página se **editan el nombre y el rol**. Cambiar solo el rol se guarda al momento; cambiar el nombre recarga la página para rehacer los ejercicios y vuelve al perfil. **Vaciar perfil** pide confirmación y borra solo el nombre y el rol: labs, flags, XP e insignias se quedan.
- El botón del lateral y la entrada «Tu perfil» de «Más» llevan ahora a esta página. La bienvenida de la primera visita no cambia.
- **Centro de ayuda**: nueva pestaña **Perfil** (qué se guarda, para qué sirve el nombre y el rol, qué hace vaciarlo y la privacidad). La guía explica también el Anexo y los ejercicios de audio.
- **Acerca de**, alineado con el resto de herramientas del autor: enlaces a GitHub, LinkedIn, portafolio y Hack The Box; privacidad; licencias (GPLv2, Lucide, AnimateIcons y las fuentes); y el ecosistema separado en **laboratorios** (Megalodon, Blue-Jr, WhiteFox, RiskManager-Jr, Atlas GRC y Astrolabio, que faltaban) y **herramientas GRC y de seguridad**.
- Pruebas: 3 nuevas del motor (42 en total), 15 comprobaciones e2e nuevas (147 en total) y axe-core sin infracciones en 130 estados (perfil, perfil con nombre, confirmación de vaciado y la nueva pestaña de ayuda, en claro, oscuro, escritorio y móvil).

## 0.5.0 · 2026-12-14 · Escuchar más

- **Dictado**: escuchas una frase de ejemplo y la escribes. Se perdonan las mayúsculas, la puntuación y las contracciones (*I'm* o *I am*, *don't* o *do not*), pero no una palabra mal escrita. Si fallas, la hoja marca solo las palabras que faltan o están mal, aunque sobre o falte alguna.
- **Ordena lo que oyes**: escuchas la frase y la montas con las fichas, sin traducción delante.
- Los dos se pueden oír las veces que quieras y **despacio** con la tortuga, como la escucha de siempre. Solo se dictan frases de hasta ocho palabras; las más largas se ordenan.
- Los labs de **Oído** traen ahora dos dictados y dos «ordena lo que oyes» (siete de diez ejercicios son de escucha). Los **Mixtos** y la práctica del Anexo, un «ordena lo que oyes». El repaso también los usa.
- Sin voz en el dispositivo, los dos ejercicios pasan a «ordena leyendo», como ya hacía la escucha.
- Cuentan para las insignias «Oído fino», «Constructor de frases» y «Teclado bilingüe».
- Audio: se mantiene la voz del propio dispositivo, sin ficheros. Así la app sigue siendo un HTML único, funciona sin red y no hay que licenciar ninguna voz.
- Pruebas: 3 nuevas del motor (39 en total), 8 comprobaciones e2e nuevas (132 en total) y axe-core sin infracciones en 113 estados (dictado y su hoja de fallo incluidos).

## 0.4.0 · 2026-12-14 · Para cualquiera

- **Bienvenida** en la primera visita (después de la intro): pide el nombre (opcional) y qué te trae por aquí: estudiante, trabajo en IT o ciberseguridad, busco trabajo en IT o aprendo por mi cuenta. Según el rol recomienda por dónde empezar: el Anexo, la prueba de nivel o los laboratorios. «Ahora no» o Escape la cierran y no vuelve a preguntar.
- **Ejercicios con tu nombre**: el contenido ya no menciona al autor. Las frases con nombre (*My name is…*, *Kind regards, …*) usan el de quien estudia, o «Alex» si no lo da.
- **Tu perfil** en el lateral (y en «Más» en el móvil) para cambiar el nombre o el rol en cualquier momento.
- **Privacidad**: el perfil se guarda solo en este navegador, aparte del progreso, así que nunca se sincroniza con la cuenta ni sale a la red. Se sanea al cargar, como el progreso: un nombre solo admite letras, espacios, guiones y apóstrofos, y un rol inventado se descarta.
- Pruebas: 3 nuevas del motor (36 en total), 16 comprobaciones e2e nuevas (124 en total) y axe-core sin infracciones en 100 estados (incluida la bienvenida).

## 0.3.0 · 2026-12-14 · Anexo

- **Anexo en el lateral** (y en «Más» en el móvil): inglés general en nueve unidades que siguen el temario de un curso de secundaria: tecnología y rutinas, el tiempo, comida, cine, deporte, delitos, familia, viajes y estudios. Cada unidad tiene su chuleta de gramática en español (cuándo se usa, la forma, ejemplos con voz y el error típico), vocabulario por grupos con su voz, frases útiles y un lab de práctica de diez ejercicios.
- Todo el contenido es propio de LemonByte: no reproduce textos, ejercicios ni imágenes de ningún libro.
- El Anexo no cambia los 100 laboratorios ni las flags: cada unidad guarda su mejor acierto y cuántas veces se ha practicado (+20 XP la primera vez sin fallos). Sus expresiones entran en el repaso espaciado y en la búsqueda Ctrl K.
- Pestañas de unidad con flechas, como los niveles. El progreso del Anexo se sanea al cargar, igual que el resto.
- CI: el runner pasa de `ubuntu-latest` a `ubuntu-24.04`. `ubuntu-latest` ya es Ubuntu 26.04, donde Playwright 1.56 no instala Chromium, y la CI fallaba antes de llegar a las pruebas.
- Pruebas: 6 nuevas del motor y del contenido (33 en total), 17 comprobaciones e2e nuevas (108 en total) y axe-core sin infracciones en 97 estados.

## 0.2.4 · 2026-10-19

- **El cambio de tema vuelve a ser fluido.** La 0.2.3 lo hacía con View Transitions, que congelan la página en una captura y funden la vieja con la nueva: la barra de cristal perdía el desenfoque en vivo durante el fundido, se veían dos bolas en el interruptor y la barra parecía brincar. Además, el botón pulsado volvía de golpe de la escala 0,97. Ahora es un fundido CSS en vivo, como al principio, pero coordinado: durante el cambio todos los elementos (749 transiciones, con el fondo y la barra incluidos) pasan al tema nuevo a la vez, con la misma duración (0,32 s) y la misma curva, así que no reaparece el «cajón» de la 0.2.2. La bola se desliza con su muelle y el botón rebota al soltarlo. Con movimiento reducido el cambio es instantáneo.
- La prueba e2e del tema exige ahora que todas las transiciones de color tengan la misma duración y arranquen en el mismo instante, y que al acabar no quede ningún cambio pendiente. Falla con la 0.2.2 (43 transiciones a dos ritmos) y con la 0.2.3 (ninguna: era una captura).

## 0.2.3 · 2026-10-19

- **Intro de la marca** en la primera visita: el limón se corta en espiral y aparece el logo de LemonByte. En pantallas apaisadas sale el vídeo horizontal y en el móvil el vertical, en WebM (VP9) con MP4 (H.264) de respaldo y sin sonido. Se salta con «Saltar intro», con un clic, con Escape o al terminar; mientras dura, la app queda inerte detrás y el foco no se escapa. No sale con movimiento reducido ni en visitas posteriores, y se puede repetir desde Ayuda › Acerca de › «Ver la intro». Los vídeos son ficheros aparte (unos 450 KB cada uno), así que solo se descargan la primera vez.
- **Corregido el «cajón» al cambiar de tema.** El fondo de la página, los botones y las tarjetas cambiaban de color a ritmos distintos (0,35 s, 0,2 s y al instante), y durante esa fracción de segundo se veían rectángulos a medio color, el más visible el del propio interruptor. Ahora todo cambia en el mismo fotograma y, donde hay View Transitions, la página entera funde de un tema a otro mientras la bola se desliza. Una prueba e2e comprueba que no queda ninguna transición de color suelta (antes había más de 40).
- **Acentos en el móvil.** En el móvil no hay barra lateral y la paleta de los siete acentos no aparecía en ningún sitio. Ahora está en el menú «Más», en una fila de puntos de 28 px, sincronizada con la del lateral.
- `aria-checked` del interruptor de tema se actualiza al instante.
- CSP: `media-src 'self'` para los vídeos de la intro.

## 0.2.2 · 2026-10-19

- La tarjeta **«Siguiente laboratorio»** tiene ondas de limón: cinco anillos amarillos que nacen en su esquina superior derecha y se expanden y se desvanecen antes de llegar al texto. Sustituyen al halo fijo. En tema claro el anillo usa un amarillo algo más hondo (`#f5c400`) para que se vea sobre blanco, y en oscuro el amarillo eléctrico (`#ffe01a`).
- Solo se animan cuando se ven: se pausan si la tarjeta sale de pantalla, al cambiar de vista o con la pestaña en segundo plano. Con movimiento reducido quedan tres anillos quietos.
- Pruebas e2e nuevas: hay cinco ondas decorativas (`aria-hidden`), son amarillas, el texto queda por encima, se pausan fuera del inicio y quedan quietas con movimiento reducido.

## 0.2.1 · 2026-10-19

- La dirección de GitHub Pages (`heindall92.github.io/lemonbyte/`) abría el README en vez de la app: se añade un `index.html` en la raíz que abre `dist/index.html`, como en KAIROS y ARGOS. Una prueba e2e lo comprueba.

## 0.2.0 · 2026-10-19 · LemonByte

El proyecto pasa a llamarse **LemonByte · Cyber English**, con su logo del limón.

- **100 laboratorios** (antes 24): 94 de contenido y un jefe final por nivel. **752 expresiones** (antes 192), con inglés de IT, redes, sistemas, nube, Active Directory, aplicaciones web, respuesta a incidentes, ingeniería social, RGPD, NIS2, DORA y gobierno de la IA.
- **Fases por dificultad** en cada nivel (Fácil, Media, Difícil) y **jefe final Insane** con doce retos de todo el nivel; se abre con el 75 % de los labs y, al vencerlo, se abre el nivel siguiente.
- **Cuatro tipos de laboratorio**: Mixto, Oído, Frases y Escritura.
- **Sonidos** de acierto, fallo, user flag, root flag e insignia, sintetizados con Web Audio y con botón para silenciarlos.
- **Interfaz nueva** con la guía de Emil Kowalski: barra lateral flotante con pastilla deslizante, barra superior de vidrio, interruptor de tema, siete acentos, barra inferior en móvil, transiciones con muelle y movimiento reducido.
- **Búsqueda Ctrl K**, **centro de ayuda** (guía, método generado desde el código, laboratorios, atajos, glosario y acerca de con el ecosistema) y vista de **Progreso** con el mapa de los 100 laboratorios, la XP por día y la memoria por cajas.
- **Amarillo eléctrico** para lo que se gana (XP, root flags, insignias, meta), en claro y oscuro.
- 29 insignias (antes 21), cuatro secretas.
- El progreso de la 0.1 se conserva.
- Corregido: los diálogos cerrados podían bloquear los clics; el foco llegaba tarde al abrir un diálogo; contraste de los niveles bloqueados y de las etiquetas de dificultad.
- Pruebas: 27 del motor y del contenido, 63 comprobaciones e2e (incluidos los sonidos) y axe-core sin infracciones en más de 80 estados.

## 0.1.0 · 2026-10-19

Primera versión (como HERMES): 6 niveles, 24 laboratorios y 192 expresiones, flags, XP, rachas, 21 insignias, repaso espaciado y prueba de nivel.
