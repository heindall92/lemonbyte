# Seguridad

LemonByte guarda poco y no envía nada: el progreso de aprendizaje (XP, flags, insignias, fechas de repaso) en el almacenamiento local del navegador. Aun así se trata como si fuera hostil todo lo que se lee de ahí.

## Modelo de amenazas

| Vector | Ejemplo | Defensa |
|---|---|---|
| `localStorage` manipulado | Otra pestaña del mismo origen escribe `"xp":"<img onerror=…>"` o unidades inventadas | `sanitize()` reconstruye el estado campo a campo: números finitos y acotados, fechas `AAAA-MM-DD`, solo unidades, expresiones e insignias que existen. Lo demás se descarta. |
| Perfil manipulado | `{"name":"<img onerror=…>","role":"__proto__"}` en `lemonbyte-profile` | `cleanProfile()` deja en el nombre solo letras, espacios, guiones y apóstrofos (24 como mucho) y descarta un rol que no sea uno de los cuatro propios. El perfil nunca se sincroniza ni sale del navegador. |
| Copia del progreso manipulada | Un `.json` con `__proto__`, HTML o cifras imposibles | `readBackup()` rechaza lo que pesa más de 1 MB, no es JSON o no es de LemonByte, y pasa lo demás por `sanitize()`. Se lee en el propio navegador y no se aplica hasta que eliges combinar o sustituir. |
| Micrófono | Una grabación que se queda abierta o que sale del equipo | Solo se pide al pulsar «Grabarme», con 120 segundos como mucho. El audio vive en memoria, no se guarda ni se envía, y al salir de «Trabajo» se borra y el micrófono se cierra, aunque salgas mientras el navegador pedía permiso. |
| Voces del sistema | Algunos navegadores ofrecen voces que sintetizan en sus servidores | La app elige primero una voz instalada en el dispositivo. Si solo hay voces de red, el navegador puede enviar el texto que se lee (contenido del curso y, si lo has puesto, tu nombre). |
| Prototype pollution | Claves `__proto__` en el progreso guardado | El estado se reconstruye desde un objeto nuevo copiando solo claves conocidas; nunca se fusiona el JSON leído. |
| XSS | Un texto del contenido o del progreso pintado como HTML | Todo texto pasa por `esc()` antes de entrar en el DOM; el contenido del curso no admite `<` ni `>` (lo comprueba `engine.test.js`). |
| Ejecución de código inyectado | Un fallo de escapado | CSP por hashes generada en el build: solo se ejecutan los bloques de `app/build.js`, sin `'unsafe-inline'` ni `'unsafe-eval'` para código. |
| Exfiltración | Código que intenta enviar datos fuera | `default-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'`. La app no hace ninguna petición de red. |
| Vídeo de la intro | Un `src` a un vídeo de otro sitio | `media-src 'self'`: solo se reproducen los vídeos de `dist/intro/`, que se piden al mostrar la intro y nunca más. |
| Acceso al estado desde la página | Una extensión que lee `window` | El estado solo se expone en `window.__LemonByte__` cuando la URL lleva `?test` (pruebas automáticas). |

## Verificación automática

- `tests/engine.test.js` alimenta `sanitize()` con un progreso manipulado (`__proto__`, tipos imposibles, unidades e insignias inventadas) y comprueba que no pasa nada.
- `tests/e2e_app.py` recarga la app con un `localStorage` corrupto, y comprueba que no hay errores de consola ni de CSP y que no sale ninguna petición de red fuera del propio sitio.
- `tests/e2e_pantallas.py` comprueba que el micrófono queda cerrado al salir (también a mitad del permiso), que las grabaciones se borran, que la copia no lleva el nombre y que una copia ajena o rota se rechaza.
- `tests/a11y_app.py` pasa axe-core (WCAG 2.2 A/AA) por unos 210 estados (la intro, cada vista en español y varias en inglés, ejercicio, pestaña de ayuda y la búsqueda) en claro y oscuro, a 1280 y 390 px.

## Informar de una vulnerabilidad

Escribe a **yoandyramirezdelgado@gmail.com** con el asunto `LemonByte · seguridad`. Respuesta en un máximo de 7 días.
