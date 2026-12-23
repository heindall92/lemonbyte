/* LemonByte · interfaz. La lógica de progreso vive en engine.js; aquí se pinta, se escucha y se suena. */
(function () {
'use strict';
const ENG = window.LemonByteEngine;
/* Perfil (nombre y rol): solo en este navegador, nunca en la cuenta ni en la red. El nombre entra en el contenido
   ({name}) antes de construir el motor; si cambia, la página se recarga para rehacer los ejercicios. */
const PROFILE_KEY = 'lemonbyte-profile';
let PROFILE = null;
try { PROFILE = ENG.cleanProfile(JSON.parse(localStorage.getItem(PROFILE_KEY))); } catch { /* sin almacenamiento o corrupto */ }
const NAME = (PROFILE && PROFILE.name) || ENG.DEFAULT_NAME;
/* Itinerario (0.8.0): inglés general por defecto; inglés de IT con los roles de IT. Cambiarlo recarga la página. */
const TRACK = ENG.trackOf(PROFILE && PROFILE.role);
document.documentElement.dataset.track = TRACK;
const E = ENG.build(ENG.personalize(ENG.forTrack(window.LEMONBYTE_LEVELS, TRACK), NAME), ENG.personalize(window.LEMONBYTE_ANNEX, NAME), window.LEMONBYTE_LEVELS, ENG.forReads(window.LEMONBYTE_READS, TRACK), window.LEMONBYTE_READS);
const { LEVELS, UNITS, BADGES, TIERS, KINDS } = E;
const ICON = window.LEMONBYTE_ICONS;
const I = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;
const $ = (id) => document.getElementById(id);
const rich = (s) => esc(s).replace(/\*([^*]+)\*/g, '<b>$1</b>'); // *así* → negrita, siempre después de escapar
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const today = () => E.dayOf(new Date());
const pref = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } } };
/* Idioma de la interfaz (0.9.0). El curso no cambia: se aprende inglés desde el español. tr() elige entre los dos textos;
   tx() traduce los textos del motor y de body.html con el diccionario de i18n.js. */
const I18N = window.LemonByteI18n;
I18N.capture(document.body); // antes de que ui.js pinte nada
let LANG = document.documentElement.lang === 'en' ? 'en' : 'es';
const tr = (es, en) => (LANG === 'en' ? en : es);
const tx = (s) => (LANG === 'en' && Object.prototype.hasOwnProperty.call(I18N.DICT, s) ? I18N.DICT[s] : s);
const locale = () => tr('es-ES', 'en-GB');
/** Nombre de un lab, unidad o lectura en el idioma de la interfaz, y el otro debajo, marcado con su idioma. */
const uName = (u) => tr(u.es, u.en), uAlt = (u) => tr(u.en, u.es), altLang = () => tr('en', 'es');
const esL = () => (LANG === 'en' ? ' lang="es"' : ''); // el español del curso, dentro de la interfaz en inglés
const bName = (b) => (b.id.startsWith('level-') ? tr(b.t, `Level ${b.id.slice(6)} complete`) : tx(b.t));
const bDesc = (b) => (b.id.startsWith('level-') ? tr(b.d, `Beat the final boss of “${tx(LEVELS.find((L) => L.id === b.id.slice(6)).name)}”.`) : tx(b.d));
const SECRET = new Set(['early', 'night', 'triple', 'combo-10']);

/* ═══ Guardado: navegador siempre; cuenta de claude.ai cuando se abre como artifact ═══ */
const LS_KEY = 'lemonbyte-progress-v1';
let S = E.fresh();
let docRef = null, saveTimer = null, lastSaved = '';
function loadLocal() {
  try {
    const r = localStorage.getItem(LS_KEY) || localStorage.getItem('hermes-progress-v1'); // migra la 0.1
    if (r) S = E.sanitize(JSON.parse(r));
  } catch { /* sin almacenamiento */ }
}
function persist() {
  S.updatedAt = Date.now();
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { /* modo privado */ }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    if (!docRef) return;
    const body = JSON.stringify(S);
    if (body === lastSaved) return;
    try { await docRef.set(JSON.parse(body)); lastSaved = body; setSync(true); } catch { setSync(false); }
  }, 1200);
}
let synced = false;
function setSync(account) {
  const el = $('c-sync');
  synced = account;
  el.innerHTML = account ? `${I('cloud')}<span>${tr('Progreso en tu cuenta', 'Progress in your account')}</span>` : `${I('cloud-off')}<span>${tr('Progreso en este navegador', 'Progress in this browser')}</span>`;
  el.title = account ? tr('Tu progreso se guarda en tu cuenta y te sigue entre dispositivos', 'Your progress is saved in your account and follows you between devices') : tr('Tu progreso se guarda solo en este navegador', 'Your progress is saved only in this browser');
}
async function connect() {
  try {
    const claude = window.claude;
    if (!claude || typeof claude.use !== 'function') return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    docRef = db.doc(`data/users/${id}/progress`);
    const snap = await docRef.get();
    if (snap.exists) {
      const remote = E.sanitize(snap.data());
      if (remote.updatedAt > S.updatedAt) { S = remote; try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { /* */ } render(); }
      else persist();
    } else if (S.updatedAt) persist();
    lastSaved = JSON.stringify(S);
    setSync(true);
  } catch { setSync(false); }
}

/* ═══ Sonido: sintetizado con Web Audio, sin ficheros ni red ═══ */
const Sound = (() => {
  let ctx = null, on = pref.get('lemonbyte-sound', '1') === '1';
  const ac = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  function tone(freq, at, dur, type = 'sine', vol = 0.12) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const play = (notes) => { if (!on) return; try { notes.forEach((n) => tone(...n)); } catch { /* sin audio */ } };
  return {
    get on() { return on; },
    set(v) { on = v; pref.set('lemonbyte-sound', v ? '1' : '0'); },
    ok: () => play([[880, 0, 0.12, 'sine', 0.1], [1318.5, 0.08, 0.2, 'sine', 0.1]]),                 // dos notas que suben: acierto
    ko: () => play([[233, 0, 0.16, 'triangle', 0.13], [174.6, 0.11, 0.24, 'triangle', 0.12]]),        // dos notas que bajan: fallo
    flag: () => play([[523.3, 0, 0.14], [659.3, 0.09, 0.14], [784, 0.18, 0.3]]),                      // arpegio: user flag
    root: () => play([[523.3, 0, 0.12], [659.3, 0.08, 0.12], [784, 0.16, 0.12], [1046.5, 0.24, 0.42], [1568, 0.36, 0.3, 'sine', 0.05]]), // arpegio largo con brillo: root flag
    badge: () => play([[1318.5, 0, 0.1, 'sine', 0.07], [1760, 0.07, 0.22, 'sine', 0.07]]),
  };
})();

/* ═══ Voz: inglés con las voces del propio dispositivo ═══ */
const tts = 'speechSynthesis' in window ? window.speechSynthesis : null;
let voice = null;
function pickVoice() {
  if (!tts) return;
  const all = tts.getVoices().filter((v) => /^en(-|_)/i.test(v.lang)), own = all.filter((v) => v.localService);
  const vs = own.length ? own : all; // primero las del equipo: las de red mandan la frase al servidor del navegador (idea de la versión local)
  voice = vs.find((v) => /en-GB/i.test(v.lang) && /natural|premium|enhanced|google/i.test(v.name)) || vs.find((v) => /en-GB/i.test(v.lang)) || vs.find((v) => /en-US/i.test(v.lang)) || vs[0] || null;
}
if (tts) { pickVoice(); if (tts.addEventListener) tts.addEventListener('voiceschanged', pickVoice); }
const canSpeak = () => !!tts;
function say(text, slow) {
  if (!tts) return;
  stopReading();
  try { tts.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = voice ? voice.lang : 'en-GB'; if (voice) u.voice = voice; u.rate = slow ? 0.7 : 0.95; tts.speak(u); } catch { /* */ }
}
const hush = () => { stopReading(); if (tts) try { tts.cancel(); } catch { /* */ } };

/* ═══ Avisos ═══ */
function toast(html, kind) {
  const box = $('toasts');
  const t = document.createElement('div');
  t.className = 'toast' + (kind ? ' ' + kind : '');
  t.innerHTML = html;
  box.appendChild(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 4000);
}

/* ═══ Barra inferior: iconos animados (AnimateIcons) ═══
 * Se animan una vez al pasar el puntero, al tocar y cuando la pestaña pasa a estar activa; nunca en bucle.
 * Con movimiento reducido no se animan (isAnimated false y sin startAnimation). */
const tabMotion = matchMedia('(prefers-reduced-motion: reduce)');
let tabActive = null;
function playTabIcon(el) {
  if (el === tabActive) return;
  tabActive = el;
  if (el && el._ai && !tabMotion.matches) el._ai.startAnimation();
}
(function animateTabIcons() {
  const AI = window.LemonAnimateIcons;
  if (!AI) return;
  document.querySelectorAll('.bottom [data-ai]').forEach((el) => {
    const def = AI.icons[el.dataset.ai], old = el.querySelector('svg.ico');
    if (!def || !old) return;
    const ico = AI.createIcon(def, { size: 21, isAnimated: false });
    ico.classList.add('ico', 'ai');
    ico.setAttribute('aria-hidden', 'true');
    ico.setAttribute('focusable', 'false');
    old.replaceWith(ico);
    el._ai = ico;
    const play = () => { if (!tabMotion.matches) ico.startAnimation(); };
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') play(); });
    el.addEventListener('pointerdown', play);
  });
})();

/* ═══ Navegación ═══ */
const VIEWS = ['home', 'labs', 'reads', 'reader', 'work', 'goal', 'plan', 'progress', 'badges', 'annex', 'profile', 'lesson', 'done'];
const HASH = { home: 'inicio', labs: 'labs', reads: 'lecturas', work: 'trabajo', goal: 'meta', plan: 'plan', progress: 'progreso', badges: 'insignias', annex: 'anexo', profile: 'perfil' };
const TITLE = { home: 'Inicio', labs: 'Laboratorios', reads: 'Lecturas', reader: 'Lectura', work: 'Trabajo', goal: 'Mi meta', plan: 'Tu plan', progress: 'Progreso', badges: 'Insignias', annex: 'Anexo', profile: 'Tu perfil', lesson: 'Laboratorio', done: 'Resultado' };
let view = 'home', viewLevel = null;
function show(v, { focus = true } = {}) {
  view = v;
  VIEWS.forEach((x) => { $('v-' + x).hidden = x !== v; });
  if (v !== 'lesson') hideSheet();
  if (v !== 'reader') stopReading(true);
  if (v !== 'work') closeMic();
  if (v === 'plan') placeSel(); // oculta no se puede medir
  document.querySelectorAll('[data-go]').forEach((a) => { if (a.tagName === 'A') { if (a.dataset.go === (v === 'reader' ? 'reads' : v)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); } });
  document.title = `${tx(TITLE[v])} · LemonByte`;
  playTabIcon(document.querySelector('.bottom [aria-current="page"]'));
  moveNavPill();
  scrollTo({ top: 0, behavior: 'auto' });
  if (focus) { const h = $('v-' + v).querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
}
function moveNavPill() {
  const a = document.querySelector('.nav a[aria-current="page"]');
  const pill = document.querySelector('.nav-pill');
  pill.style.opacity = a ? '1' : '0';
  if (!a) return;
  pill.style.setProperty('--y', a.offsetTop + 'px');
  // En una ventana baja el menú se desplaza: la sección actual queda siempre a la vista
  const nav = pill.parentElement, over = a.offsetTop + a.offsetHeight + 8 - (nav.scrollTop + nav.clientHeight);
  if (over > 0) nav.scrollTop += over; else if (a.offsetTop < nav.scrollTop) nav.scrollTop = a.offsetTop - 8;
}
function go(target) {
  closeMore();
  if (target === 'review') return startReview();
  if (target === 'placement') return startPlacement();
  if (HASH[target] && location.hash !== '#' + HASH[target]) history.replaceState(null, '', '#' + HASH[target]);
  render(target);
  show(target);
}
function render(v = view) {
  renderChrome();
  if (v === 'home') renderHome();
  if (v === 'labs') renderLabs();
  if (v === 'progress') renderProgress();
  if (v === 'badges') renderBadges();
  if (v === 'annex') renderAnnex();
  if (v === 'reads') renderReads();
  if (v === 'work') renderWork();
  if (v === 'plan') renderPlanView();
  if (v === 'goal') renderGoal();
  if (v === 'profile') renderProfile();
}

/* ═══ Elementos comunes ═══ */
const tierTag = (t) => `<span class="tier-tag" data-t="${t}">${tx(TIERS[t].t)}</span>`;
const kindTag = (k) => `<span class="kind-tag">${I(KINDS[k].icon)}${tx(KINDS[k].t)}</span>`;
const flagHtml = (st, long) => `<span class="flag ${st.user ? 'got-user' : ''}">${I(st.user ? 'check' : 'flag')}user${long ? ' flag' : ''}</span><span class="flag ${st.root ? 'got-root' : ''}">${I(st.root ? 'crown' : 'flag')}root${long ? ' flag' : ''}</span>`;
function renderChrome() {
  $('c-xp').textContent = S.xp;
  $('c-streak').textContent = E.liveStreak(S, today());
  const open = E.maxOpenLevel(S), L = LEVELS[open];
  const units = E.unitsOf(open);
  $('lp-k').textContent = L.id;
  $('lp-name').textContent = tx(L.name);
  $('lp-sub').textContent = `${units.filter((u) => E.unitState(S, u.id).user).length} ${tr('de', 'of')} ${units.length} labs`;
  $('n-labs').textContent = UNITS.filter((u) => E.unitState(S, u.id).user).length + '/100';
  const due = E.dueItems(S, today()).length;
  $('n-due').hidden = !due; $('n-due').textContent = due;
  $('n-badges').textContent = E.BADGES.filter((b) => S.badges[b.id]).length;
  $('n-reads').textContent = E.READS.filter((x) => E.readState(S, x.id).runs).length + '/' + E.READS.length;
  $('n-annex').textContent = E.ANNEX_UNITS.filter((u) => E.annexState(S, u.id).runs).length + '/' + E.ANNEX_UNITS.length;
}
function matrixHtml(interactive) {
  const open = E.maxOpenLevel(S);
  return LEVELS.map((L, li) => `<div class="mx-row"><b>${L.id}</b><div class="mx-cells">${E.unitsOf(li).map((u) => {
    const st = E.unitState(S, u.id), cls = `cell${u.boss ? ' boss' : ''}${st.root ? ' root' : st.user ? ' user' : ''}${li > open ? ' locked' : ''}`;
    const label = `${uName(u)}: ${st.root ? 'root flag' : st.user ? 'user flag' : tr('pendiente', 'to do')}`;
    return interactive && E.canPlay(S, u) ? `<button type="button" class="${cls}" data-unit="${u.id}" title="${esc(label)}" aria-label="${esc(label)}"></button>` : `<span class="${cls}" title="${esc(label)}"></span>`;
  }).join('')}</div></div>`).join('');
}

/* ═══ Inicio ═══ */
function renderHome() {
  const open = E.maxOpenLevel(S), L = LEVELS[open];
  const users = UNITS.filter((u) => E.unitState(S, u.id).user).length, roots = UNITS.filter((u) => E.unitState(S, u.id).root).length;
  const nu = E.nextUnit(S);
  $('home-k').textContent = `${tr('Nivel', 'Level')} ${L.id} · ${tx(L.name)}`;
  const hi = PROFILE && PROFILE.name;
  $('h-home').textContent = users ? `${tr('Siguiente', 'Next')}: ${uName(nu)}.` : hi ? tr(`${hi}, exprime tu inglés.`, `${hi}, squeeze your English.`) : tr('Exprime tu inglés.', 'Squeeze your English.');
  $('home-lede').textContent = users ? tr(`${users} de 100 laboratorios con user flag y ${roots} con root flag. Sigue así.`, `${users} of 100 labs with a user flag and ${roots} with a root flag. Keep going.`) : tr('Cien laboratorios del A0 al C1. Cada uno tiene su user flag y su root flag.', 'One hundred labs from A0 to C1. Each one has its user flag and its root flag.');
  $('continue-t').textContent = users ? tr('Continuar', 'Continue') : tr('Empezar', 'Start');
  $('continue').setAttribute('aria-label', tr(`${users ? 'Continuar' : 'Empezar'} con «${nu.es}»`, `${users ? 'Continue' : 'Start'} with “${nu.en}”`));
  $('nc-tier').outerHTML = `<span class="tier-tag" id="nc-tier" data-t="${nu.tier}">${tx(TIERS[nu.tier].t)}</span>`;
  $('nc-kind').innerHTML = `${I(KINDS[nu.kind].icon)}${tx(KINDS[nu.kind].t)}`;
  $('nc-title').textContent = uName(nu);
  $('nc-en').textContent = `${uAlt(nu)} · ${nu.boss ? tx(KINDS.jefe.d) : `${nu.items.length} ${tr('expresiones', 'expressions')}`}`;
  $('nc-words').innerHTML = nu.boss ? '' : nu.items.slice(0, 5).map((it) => `<span>${esc(it[0])}</span>`).join('');
  renderPlan();
  const days = E.lastDays(S, today(), 7), max = Math.max(E.DAILY_GOAL, ...days.map((d) => d.xp));
  // Estado vacío (heurística 8): sin XP esta semana, una frase en vez de siete barras a cero
  const anyXp = days.some((d) => d.xp);
  $('week').hidden = !anyXp; $('pt-empty').hidden = anyXp;
  const wd = tr('DLMXJVS', 'SMTWTFS');
  $('week').innerHTML = days.map((d, i) => `<div><i class="${d.xp ? 'on' : ''}${i === 6 ? ' today' : ''}" style="--h:${(d.xp / max).toFixed(3)}" title="${d.day}: ${d.xp} XP"></i><span>${wd[new Date(d.day + 'T12:00:00').getDay()]}</span></div>`).join('');
  $('week').setAttribute('aria-label', tr('XP de los últimos 7 días: ', 'XP in the last 7 days: ') + days.map((d) => d.xp).join(', '));
  const due = E.dueItems(S, today()).length;
  $('rev-t').textContent = due ? tr(`Repasar ${Math.min(due, 12)} expresiones`, `Review ${Math.min(due, 12)} expressions`) : tr('Nada pendiente', 'Nothing due');
  $('review').disabled = !due;
  $('rev-p').textContent = due ? tr(`Tienes ${due} ${due === 1 ? 'expresión lista' : 'expresiones listas'} para repasar hoy.`, `You have ${due} ${due === 1 ? 'expression' : 'expressions'} ready to review today.`) : (Object.keys(S.items).length ? tr('Todo al día. Vuelve mañana.', 'All caught up. Come back tomorrow.') : tr('Las expresiones que aprendas volverán justo antes de que se te olviden.', 'The expressions you learn will come back just before you forget them.'));
  $('mx-sum').textContent = `${users} user · ${roots} root`;
  $('matrix-home').innerHTML = matrixHtml(false);
  $('matrix-home').setAttribute('aria-label', tr(`Mapa de los 100 laboratorios: ${users} con user flag y ${roots} con root flag`, `Map of the 100 labs: ${users} with a user flag and ${roots} with a root flag`));
}

/* ═══ Plan de hoy: la task card de Pin UI (MIT, © Rachit Thakur), en vanilla ═══
   Las tareas salen de E.dayPlan y se marcan solas. El árbol de conectores es un SVG con la
   geometría fija de las filas; al marcarse una tarea su círculo se rellena y la marca se dibuja
   (solo transform, opacity y stroke-dashoffset). Lo que ya estaba hecho al cargar aparece hecho. */
const PT_ROW = 52, PT_X = 9, PT_R = 8;
let planSeen = null;
function renderPlan() {
  const p = E.dayPlan(S, today()), nu = E.UNIT_BY_ID[p.tasks.find((t) => t.id === 'lab').unit];
  const info = {
    review: (t) => [t.done ? tr('Repaso al día', 'Review up to date') : tr('Repasa lo pendiente', 'Review what is due'), t.done ? tr('No queda nada para hoy', 'Nothing left for today') : tr(`${t.due} ${t.due === 1 ? 'expresión espera' : 'expresiones esperan'}`, `${t.due} ${t.due === 1 ? 'expression is' : 'expressions are'} waiting`)],
    lab: (t) => [t.done ? (t.labs === 1 ? tr('Un laboratorio hecho', 'One lab done') : tr(`${t.labs} laboratorios hechos`, `${t.labs} labs done`)) : tr('Termina un laboratorio', 'Finish a lab'), t.done ? tr('Puedes seguir con otro', 'You can carry on with another') : `${tr('Siguiente', 'Next')}: ${uName(nu)}`],
    goal: (t) => [t.done ? tr('Meta diaria cumplida', 'Daily goal reached') : tr('Llega a la meta diaria', 'Reach the daily goal'), `${t.xp} / ${t.goal} XP`],
  };
  const prev = planSeen; planSeen = Object.fromEntries(p.tasks.map((t) => [t.id, t.done]));
  const fresh = (t) => t.done && prev && prev[t.id] === false && !reduce.matches;
  $('pt-list').innerHTML = p.tasks.map((t) => {
    const [h, d] = info[t.id](t);
    return `<li><button type="button" class="pt-row press" data-task="${t.id}" data-done="${fresh(t) ? 'false' : t.done}" aria-label="${esc(h)}: ${esc(d)}. ${t.done ? tr('Hecho', 'Done') : tr('Pendiente', 'To do')}">
      <svg class="pt-check" viewBox="0 0 20 20" aria-hidden="true"><circle class="pt-ring" cx="10" cy="10" r="8.9"/><circle class="pt-fill" cx="10" cy="10" r="9.6"/><path class="pt-tick" d="M6.3 10.2l2.45 2.45 5-5.1" pathLength="1"/></svg>
      <span class="pt-t"><b>${esc(h)}</b><small>${esc(d)}</small></span>${I('chevron-right')}</button></li>`;
  }).join('');
  // Árbol: un tronco que baja y se curva hasta la última fila y una rama a cada casilla
  const n = p.tasks.length, ys = p.tasks.map((_, i) => i * PT_ROW + PT_ROW / 2), yl = ys[n - 1], reach = 22;
  const svg = $('pt-lines');
  svg.setAttribute('viewBox', `0 0 ${reach + 2} ${yl + 1}`); svg.style.height = yl + 1 + 'px'; svg.style.width = reach + 2 + 'px';
  svg.innerHTML = `<path d="M${PT_X} 0V${yl - PT_R}A${PT_R} ${PT_R} 0 0 0 ${PT_X + PT_R} ${yl}H${reach}"/>${ys.slice(0, -1).map((y) => `<path d="M${PT_X} ${y}H${reach}"/>`).join('')}`;
  const pct = Math.round((p.done / p.total) * 100);
  $('pt-count').textContent = `${p.done}/${p.total}`;
  $('pt-bar').setAttribute('aria-valuenow', pct);
  $('pt-bar').setAttribute('aria-valuetext', tr(`${p.done} de ${p.total} tareas hechas`, `${p.done} of ${p.total} tasks done`));
  $('pt-bar').style.setProperty('--v', (p.done / p.total).toFixed(3));
  $('pt-bar').dataset.done = p.status === 'done';
  const st = $('pt-status'); st.dataset.s = p.status; st.textContent = { todo: tr('Por hacer', 'To do'), doing: tr('En curso', 'In progress'), done: tr('Hecho', 'Done') }[p.status];
  $('goal-t').textContent = p.xp >= E.DAILY_GOAL ? `${p.xp} XP · ${tr('meta cumplida', 'goal reached')}` : `${p.xp} / ${E.DAILY_GOAL} XP`;
  $('pt-goal').dataset.go = S.plan ? 'goal' : 'plan'; $('pt-goal').setAttribute('href', S.plan ? '#meta' : '#plan');
  $('pt-goal').innerHTML = `${I('calendar-check')}<span>${esc(planLine())}</span>${I('chevron-right')}`;
  // Lo recién hecho se marca un instante después de pintar, para que se vea el relleno y la marca
  const news = [...$('pt-list').querySelectorAll('.pt-row[data-done="false"]')].filter((b) => planSeen[b.dataset.task]);
  if (news.length) requestAnimationFrame(() => requestAnimationFrame(() => news.forEach((b, i) => setTimeout(() => { b.dataset.done = 'true'; }, 120 + i * 90))));
}
$('pt-list').addEventListener('click', (e) => {
  const b = e.target.closest('.pt-row'); if (!b) return;
  if (b.dataset.task === 'review') return startReview();
  startUnit(E.nextUnit(S).id);
});

/* ═══ Laboratorios ═══ */
function renderLabs() {
  const open = E.maxOpenLevel(S);
  if (viewLevel === null || viewLevel > open) viewLevel = open;
  const L = LEVELS[viewLevel], li = viewLevel, locked = li > open;
  $('labs-k').textContent = `${tr('Laboratorios', 'Labs')} · ${L.id}`;
  $('h-labs').textContent = tx(L.name);
  $('labs-lede').textContent = locked ? tr('Nivel bloqueado: derrota al jefe final del nivel anterior o haz la prueba de nivel.', 'Locked level: beat the final boss of the previous level or take the placement test.') : tr(`Juega los labs en el orden que quieras. Con ${E.bossNeed(li)} de ${E.contentOf(li).length} superados se abre el jefe final.`, `Play the labs in any order. Clear ${E.bossNeed(li)} of ${E.contentOf(li).length} to unlock the final boss.`);
  $('route').innerHTML = LEVELS.map((Lv, i) => {
    const units = E.unitsOf(i), got = units.filter((u) => E.unitState(S, u.id).user).length;
    const st = E.levelDone(S, i) ? 'done' : i > open ? 'locked' : 'open';
    return `<button type="button" role="tab" class="st press ${st}" data-level="${i}" aria-selected="${i === li}" tabindex="${i === li ? 0 : -1}" aria-label="${tr('Nivel', 'Level')} ${Lv.id}, ${tx(Lv.name)}: ${got} ${tr('de', 'of')} ${units.length}${st === 'locked' ? tr(', bloqueado', ', locked') : st === 'done' ? tr(', superado', ', complete') : ''}">
      <span class="st-id">${Lv.id}${st === 'locked' ? I('lock') : st === 'done' ? I('check') : ''}</span><span class="st-n">${esc(tx(Lv.name))}</span><span class="st-bar"><i style="--v:${(got / units.length).toFixed(3)}"></i></span></button>`;
  }).join('');
  const groups = ['facil', 'media', 'dificil', 'insane'].map((t) => ({ t, units: E.unitsOf(li).filter((u) => u.tier === t) }));
  $('phases').innerHTML = groups.map(({ t, units }, gi) => `<section class="phase" aria-labelledby="ph-${t}">
    <div class="phase-h">${tierTag(t)}<h2 id="ph-${t}">${t === 'insane' ? tr('Jefe final', 'Final boss') : `${tr('Fase', 'Phase')} ${gi + 1}`}</h2><small>${tx(TIERS[t].d)}</small></div>
    <div class="labs">${units.map((u) => labCard(u, locked)).join('')}</div></section>`).join('');
}
function labCard(u, levelLocked) {
  const st = E.unitState(S, u.id), playable = !levelLocked && E.canPlay(S, u);
  if (u.boss) {
    const need = E.bossNeed(u.li), have = E.contentOf(u.li).filter((x) => E.unitState(S, x.id).user).length;
    return `<button type="button" class="lab boss press" data-unit="${u.id}"${playable ? '' : ' disabled'} aria-label="${esc(uName(u))}. ${playable ? tr('Disponible', 'Available') : tr(`Bloqueado: ${have} de ${need} labs`, `Locked: ${have} of ${need} labs`)}. ${st.user ? tr('User flag conseguida.', 'User flag captured.') : ''} ${st.root ? tr('Root flag conseguida.', 'Root flag captured.') : ''}">
      <span class="boss-ico">${I('skull')}</span>
      <span><span class="lab-id">${u.level} · INSANE</span><h3>${esc(uName(u))}</h3><span class="gate">${playable ? tx(KINDS.jefe.d) : tr(`Se abre con ${need} labs superados · llevas ${have}`, `Opens with ${need} labs cleared · you have ${have}`)}</span></span>
      <span class="flags">${flagHtml(st)}</span></button>`;
  }
  return `<button type="button" class="lab press" data-unit="${u.id}"${playable ? '' : ' disabled'} aria-label="${esc(uName(u))}, ${tx(TIERS[u.tier].t)}, ${tr('tipo', 'type')} ${tx(KINDS[u.kind].t)}. ${st.user ? tr('User flag conseguida', 'User flag captured') : tr('Sin user flag', 'No user flag')}. ${st.root ? tr('Root flag conseguida', 'Root flag captured') : tr('Sin root flag', 'No root flag')}.${playable ? '' : tr(' Bloqueado.', ' Locked.')}">
    <span class="lab-top"><span class="lab-id">${u.level}-${String(u.ui + 1).padStart(2, '0')}</span>${kindTag(u.kind)}</span>
    <span><h3>${esc(uName(u))}</h3><span class="lab-en" lang="${altLang()}">${esc(uAlt(u))}</span></span>
    <span class="flags">${flagHtml(st)}${st.best ? `<span class="best">${st.best} %</span>` : ''}</span></button>`;
}

/* ═══ Progreso ═══ */
function renderProgress() {
  const users = UNITS.filter((u) => E.unitState(S, u.id).user).length, roots = UNITS.filter((u) => E.unitState(S, u.id).root).length;
  const boxes = E.boxCounts(S), learned = E.ITEMS.length - boxes[0];
  $('kpis').innerHTML = [
    [tr('XP total', 'Total XP'), S.xp, 'zest'], [tr('Labs con user flag', 'Labs with a user flag'), `${users}/100`], ['Root flags', roots], [tr('Expresiones vistas', 'Expressions seen'), `${learned}/${E.ITEMS.length}`],
  ].map(([k, v, c]) => `<div class="card kpi ${c || ''}"><span>${k}</span><b>${v}</b></div>`).join('');
  $('matrix-full').innerHTML = matrixHtml(true);
  const days = E.lastDays(S, today(), 14), max = Math.max(E.DAILY_GOAL, ...days.map((d) => d.xp));
  $('bars14').innerHTML = days.map((d, i) => `<div><i class="${d.xp ? 'on' : ''}${i === 13 && d.xp ? ' today' : ''}" style="--h:${(d.xp / max).toFixed(3)}" title="${d.day}: ${d.xp} XP"></i><span>${d.day.slice(8)}</span></div>`).join('');
  $('bars14').setAttribute('role', 'img');
  $('bars14').setAttribute('aria-label', tr('XP de los últimos 14 días: ', 'XP in the last 14 days: ') + days.map((d) => d.xp).join(', '));
  const names = tr(['Sin ver', 'Caja 1 · mañana', 'Caja 2 · 3 días', 'Caja 3 · 7 días', 'Caja 4 · 14 días', 'Caja 5 · 30 días'], ['Not seen', 'Box 1 · tomorrow', 'Box 2 · 3 days', 'Box 3 · 7 days', 'Box 4 · 14 days', 'Box 5 · 30 days']);
  const top = Math.max(1, ...boxes);
  $('boxes').innerHTML = boxes.map((n, i) => `<div class="box-row"><span>${names[i]}</span><span class="box-track"><i style="--v:${(n / top).toFixed(3)}"></i></span><b>${n}</b></div>`).join('');
}

/* ═══ Insignias ═══ */
function renderBadges() {
  const got = BADGES.filter((b) => S.badges[b.id]).length;
  $('b-p').textContent = tr(`${got} de ${BADGES.length} conseguidas. Algunas son evidentes; otras, sorpresa.`, `${got} of ${BADGES.length} earned. Some are obvious; others are a surprise.`);
  $('badge-list').innerHTML = BADGES.map((bd) => {
    const when = S.badges[bd.id], hide = SECRET.has(bd.id) && !when;
    return `<div class="card badge${hide ? ' secret' : ''}"><div class="bd${when ? ' got' : ''}">${I(when ? bd.icon : hide ? 'sparkles' : 'lock')}</div><div><b>${hide ? tr('Insignia secreta', 'Secret badge') : esc(bName(bd))}</b><span>${hide ? tr('Sigue practicando para descubrirla.', 'Keep practising to discover it.') : esc(bDesc(bd))}</span>${when ? `<small>${tr('Conseguida el', 'Earned on')} ${when.split('-').reverse().join('/')}</small>` : ''}</div></div>`;
  }).join('');
}

/* ═══ Perfil ═══ */
const fmtDay = (d) => d.split('-').reverse().join('/');
const avatarHtml = (cls = '') => { const ini = ENG.initials(PROFILE && PROFILE.name); return `<span class="pf-av ${cls}" aria-hidden="true">${ini ? esc(ini) : I('user-round')}</span>`; };
function renderProfile() {
  const n = PROFILE && PROFILE.name, r = PROFILE && ROLES[PROFILE.role], sm = E.summary(S, today());
  $('h-profile').textContent = n ? `${tr('Hola', 'Hello')}, ${n}` : tr('Tu perfil', 'Your profile');
  const tk = ENG.TRACKS[TRACK];
  $('pf-track').textContent = tr(`Itinerario: ${tk.t} (${tk.d.charAt(0).toLowerCase() + tk.d.slice(1)}). Los roles de IT llevan al inglés de IT; el resto, al general. Si cambias de itinerario, la página se recarga y tu progreso de cada lab se guarda.`, `Track: ${tx(tk.t)} (${tx(tk.d)}). IT roles lead to IT English; the rest, to general English. If you change track, the page reloads and your progress in every lab is kept.`);
  $('pf-hero').innerHTML = `${avatarHtml('xl')}<div class="pf-who"><p class="pf-name">${n ? esc(n) : `<span class="muted">${tr('Sin nombre todavía', 'No name yet')}</span>`}</p><p class="pf-line">${r ? esc(tx(r.t)) : `<span class="muted">${tr('Elige tu rol en el formulario', 'Choose your role in the form')}</span>`}</p><p class="pf-lv">${I('graduation-cap')}${tr('Nivel', 'Level')} ${esc(sm.level)} · ${esc(tx(sm.levelName))}</p></div>`;
  $('pf-stats').innerHTML = [
    ['XP', sm.xp], [tr('Racha', 'Streak'), `${sm.streak}<small> ${sm.streak === 1 ? tr('día', 'day') : tr('días', 'days')}</small>`], ['User flags', `${sm.users}<small>/${sm.units}</small>`], ['Root flags', `${sm.roots}<small>/${sm.units}</small>`],
    [tr('Insignias', 'Badges'), `${sm.badges}<small>/${sm.badgesTotal}</small>`], [tr('Anexo dominado', 'Annex mastered'), `${sm.annexDone}<small>/${sm.annexTotal}</small>`], [tr('Lecturas', 'Readings'), `${E.READS.filter((x) => E.readState(S, x.id).runs).length}<small>/${E.READS.length}</small>`], [tr('Expresiones vistas', 'Expressions seen'), `${sm.seen}<small>/${sm.items}</small>`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const a = E.activity(S, today());
  const sumTxt = a.total ? tr(`${a.total} XP en ${a.active} ${a.active === 1 ? 'día' : 'días'} de las últimas ${a.weeks} semanas; ${a.goalDays} con la meta diaria cumplida y una mejor racha de ${a.best}.`, `${a.total} XP on ${a.active} ${a.active === 1 ? 'day' : 'days'} of the last ${a.weeks} weeks; daily goal reached on ${a.goalDays} and a best streak of ${a.best}.`) : tr('Sin actividad en las últimas 15 semanas.', 'No activity in the last 15 weeks.');
  $('pf-heat').innerHTML = `<div class="heat" role="img" aria-label="${esc(sumTxt)}">${a.days.map((d) => `<i class="l${d.lvl}${d.future ? ' fut' : ''}" title="${d.future ? '' : `${fmtDay(d.day)}: ${d.xp} XP`}"></i>`).join('')}</div>
    <div class="heat-leg" aria-hidden="true"><span>${tr('Menos', 'Less')}</span>${[0, 1, 2, 3, 4].map((l) => `<i class="l${l}"></i>`).join('')}<span>${tr('Más', 'More')}</span></div>
    <p class="pf-sum">${a.total ? esc(sumTxt) : tr('Termina tu primer lab y aparecerá aquí.', 'Finish your first lab and it will show up here.')}</p>`;
  const got = BADGES.filter((b) => S.badges[b.id]).sort((x, y) => (S.badges[y.id] > S.badges[x.id] ? 1 : -1)).slice(0, 6);
  $('pf-badges').innerHTML = got.length ? got.map((b) => `<li><span class="bd got">${I(b.icon)}</span><span><b>${esc(bName(b))}</b><small>${fmtDay(S.badges[b.id])}</small></span></li>`).join('') : `<li class="pf-none">${tr('Todavía ninguna. La primera llega con tu primer lab.', 'None yet. The first one comes with your first lab.')}</li>`;
  if (!$('pf-form').contains(document.activeElement)) {
    $('pf-in-name').value = n || '';
    $('pf-form').querySelectorAll('input[name=pfrole]').forEach((i) => { i.checked = !!PROFILE && i.value === PROFILE.role; });
  }
  $('pf-clear').disabled = !(PROFILE && (PROFILE.name || PROFILE.role));
}

/* ═══ Anexo ═══ */
let axSel = Math.max(0, E.ANNEX_UNITS.findIndex((u) => u.id === pref.get('lemonbyte-annex', '')));
function renderAnnex() {
  const u = E.ANNEX_UNITS[axSel];
  $('ax-route').innerHTML = E.ANNEX_UNITS.map((x, i) => {
    const st = E.annexState(S, x.id), on = i === axSel;
    return `<button type="button" role="tab" class="st press ${st.best >= E.USER_FLAG ? 'done' : 'open'}" data-ax="${i}"${on ? ' id="ax-tab"' : ''} aria-selected="${on}" tabindex="${on ? 0 : -1}" aria-controls="ax-body" aria-label="${tr('Unidad', 'Unit')} ${i + 1}, ${esc(uName(x))}${st.runs ? `: ${tr('mejor acierto', 'best score')} ${st.best} %` : ''}">
      <span class="st-id">U${i + 1}${st.best >= E.USER_FLAG ? I('check') : ''}</span><span class="st-n">${esc(uName(x))}</span><span class="st-bar"><i style="--v:${(st.best / 100).toFixed(3)}"></i></span></button>`;
  }).join('');
  const st = E.annexState(S, u.id);
  const sp = (t) => (canSpeak() ? `<button class="speak press sm-sp" type="button" data-say="${esc(t)}" aria-label="${tr('Escuchar', 'Listen to')} «${esc(t)}»">${I('volume-2')}</button>` : '');
  const words = (list) => list.map(([en, es]) => `<li><span class="ax-en" lang="en">${esc(en)}</span><span class="ax-es"${esL()}>${esc(es)}</span>${sp(en.replace(/ → .*/, ''))}</li>`).join('');
  $('ax-body').innerHTML = `
    <article class="card ax-hero">
      <div><div class="nc-k">${tr('Unidad', 'Unit')} ${axSel + 1} · <span lang="${altLang()}">${esc(uAlt(u))}</span></div><h2>${esc(uName(u))}</h2><p${esL()}>${esc(u.sum)}</p></div>
      <div class="ax-go"><button class="btn primary press" type="button" data-annex="${u.id}">${I('play')}${tr('Practicar la unidad', 'Practise this unit')}</button>
        <small>${st.runs ? `${tr('Mejor acierto', 'Best score')}: <b>${st.best} %</b> · ${st.runs} ${st.runs === 1 ? tr('práctica', 'practice') : tr('prácticas', 'practices')}` : tr(`${u.items.length} expresiones · 10 ejercicios`, `${u.items.length} expressions · 10 exercises`)}</small></div>
    </article>
    <h2 class="ax-h">${I('book-a')}${tr('Gramática', 'Grammar')}</h2>${LANG === 'en' ? '<p class="ax-es-note">The grammar notes are part of the course, so they stay in Spanish.</p>' : ''}
    ${u.grammar.map((g) => `<article class="card ax-gram"${esL()}>
      <h3>${esc(g.t)}</h3>
      <ul class="ax-when">${g.when.map((w) => `<li>${rich(w)}</li>`).join('')}</ul>
      <div class="formula ax-form">${g.form.map(([k, v]) => `<div><span>${esc(k)}</span><b>${rich(v)}</b></div>`).join('')}</div>
      <ul class="ax-ex">${g.ex.map(([en, es]) => `<li><span><span lang="en">${rich(en)}</span><small>${esc(es)}</small></span>${sp(en.replace(/\*/g, '').replace(/ \(.*$/, ''))}</li>`).join('')}</ul>
      <p class="note">${I('info')}<span>${rich(g.tip)}</span></p>
    </article>`).join('')}
    <h2 class="ax-h">${I('book-open')}${tr('Vocabulario', 'Vocabulary')}</h2>
    <div class="ax-vocab">${u.vocab.map((v) => `<article class="card"><h3${esL()}>${esc(v.t)}</h3><ul class="ax-words">${words(v.words)}</ul></article>`).join('')}</div>
    <h2 class="ax-h">${I('sparkles')}${tr('Frases útiles', 'Useful phrases')}</h2>
    <article class="card"><ul class="ax-words">${words(u.phrases)}</ul></article>`;
  $('ax-body').querySelectorAll('[data-say]').forEach((b) => b.addEventListener('click', () => say(b.dataset.say, !!b.dataset.slow)));
}
function annexTab(i, focus) {
  axSel = (i + E.ANNEX_UNITS.length) % E.ANNEX_UNITS.length;
  pref.set('lemonbyte-annex', E.ANNEX_UNITS[axSel].id);
  renderAnnex();
  if (focus) $('ax-tab').focus();
}

/* ═══ Lección ═══ */
let L = null;
function startUnit(unitId) {
  const u = E.UNIT_BY_ID[unitId];
  if (!u || !E.canPlay(S, u)) return;
  beginSession({ mode: 'unit', unit: u, queue: E.lessonPlan(unitId, { canSpeak: canSpeak() }) });
}
function startAnnex(id) {
  const u = E.ANNEX_BY_ID[id];
  if (u) beginSession({ mode: 'annex', annex: u, queue: E.annexPlan(id, { canSpeak: canSpeak() }) });
}
function startReview() { const d = E.dueItems(S, today()); if (!d.length) { toast(`${I('check')}${tr('Nada que repasar hoy', 'Nothing to review today')}`); return; } beginSession({ mode: 'review', queue: E.reviewPlan(d, { canSpeak: canSpeak() }) }); }
function startPlacement() { beginSession({ mode: 'placement', queue: E.placementPlan() }); }
const lessonTier = (o) => (o.unit ? tx(TIERS[o.unit.tier].t) : o.mode === 'review' ? tr('Repaso', 'Review') : o.mode === 'annex' ? tr('Anexo', 'Annex') : tr('Prueba', 'Test'));
const lessonName = (o) => (o.unit ? uName(o.unit) : o.mode === 'review' ? tr('Repaso espaciado', 'Spaced review') : o.mode === 'annex' ? uName(o.annex) : tr('Prueba de nivel', 'Placement test'));
function beginSession(o) {
  hush(); closeDialogs();
  L = { results: [], ...o, i: 0, total: o.queue.length, ok: 0, firstWrong: new Set(), xp: 0, combo: 0, best: 0, start: Date.now(), answered: false };
  const tier = o.unit ? o.unit.tier : o.mode === 'review' ? 'media' : 'facil';
  $('l-tier').outerHTML = `<span class="tier-tag" id="l-tier" data-t="${tier}">${lessonTier(o)}</span>`;
  $('l-name').textContent = lessonName(o);
  show('lesson', { focus: false });
  renderEx();
}
function setProgress() {
  const v = Math.min(1, L.ok / L.total);
  $('l-bar').style.setProperty('--v', v);
  $('l-prog').setAttribute('aria-valuenow', Math.round(v * 100));
  $('l-prog').setAttribute('aria-valuetext', tr(`${Math.min(L.ok, L.total)} de ${L.total} ejercicios`, `${Math.min(L.ok, L.total)} of ${L.total} exercises`));
  $('l-count').textContent = `${Math.min(L.ok, L.total)}/${L.total}`;
  $('combo').textContent = L.combo >= 3 ? `×${L.combo}` : '';
}
const KIND_TXT = { meaning: '¿Qué significa?', reverse: '¿Cómo se dice en inglés?', listen: 'Escucha y elige lo que oyes', gap: 'Completa la frase', build: 'Traduce ordenando las palabras', type: 'Escríbelo en inglés', dictation: 'Dictado: escribe la frase que oyes', listenbuild: 'Ordena lo que oyes' };
function renderEx({ quiet = false } = {}) {
  setProgress();
  const ex = L.queue[L.i];
  const { item, type } = ex;
  L.answered = false;
  const box = $('ex');
  box.dataset.type = type;
  const speakBtn = (text, big) => (canSpeak() ? `<button class="speak press${big ? ' big-sp' : ''}" type="button" data-say="${esc(text)}" aria-label="${tr('Escuchar', 'Listen')}">${I('volume-2')}</button>` : '');
  const slowBtn = (text) => (canSpeak() ? `<button class="speak slow press" type="button" data-say="${esc(text)}" data-slow="1" aria-label="${tr('Escuchar despacio', 'Listen slowly')}">${I('turtle')}</button>` : '');
  let html = `<div class="ex-k">${tx(KIND_TXT[type])}${L.mode === 'placement' ? ` · ${LEVELS[ex.li].id}` : ''}</div>`;
  if (type === 'meaning') html += `<div class="prompt"><span class="big" lang="en">${esc(item.en)}</span>${speakBtn(item.en)}</div>`;
  if (type === 'reverse' || type === 'type') html += `<div class="prompt"><span class="big"${esL()}>${esc(item.es)}</span></div>`;
  if (type === 'listen') html += `<div class="prompt">${speakBtn(item.en, true)}${slowBtn(item.en)}</div>`;
  if (type === 'dictation' || type === 'listenbuild') html += `<div class="prompt">${speakBtn(item.exEn, true)}${slowBtn(item.exEn)}</div><div class="hint">${type === 'dictation' ? `${item.exEn.split(' ').length} ${tr('palabras. Mayúsculas, puntos y contracciones dan igual.', 'words. Capitals, full stops and contractions do not matter.')}` : tr('Escúchala las veces que quieras; la tortuga la dice despacio.', 'Listen as many times as you like; the turtle says it slowly.')}</div>`;
  if (type === 'gap') { const g = E.gapOf(item); html += `<div class="prompt"><span class="sent" lang="en">${esc(g.before)}<span class="blank"><span class="sr">${tr('hueco', 'gap')}</span>&nbsp;&nbsp;&nbsp;</span>${esc(g.after)}</span></div><div class="hint"${esL()}>${esc(item.exEs)}</div>`; }
  const opts = E.optionsFor(ex);
  if (opts) html += `<div class="opts" role="group" aria-label="${tr('Opciones', 'Options')}">${opts.map((o, k) => `<button class="opt press" type="button" data-v="${esc(o)}"${type === 'meaning' ? esL() : ' lang="en"'}><span class="key" aria-hidden="true">${k + 1}</span><span>${esc(o)}</span></button>`).join('')}</div>`;
  if (type === 'build' || type === 'listenbuild') html += `${type === 'build' ? `<div class="prompt"><span class="sent"${esL()}>${esc(item.exEs)}</span></div>` : ''}<div class="tray" id="tray" role="group" aria-label="${tr('Tu frase', 'Your sentence')}" aria-live="polite"></div><div class="bank" id="bank" lang="en">${E.tilesFor(ex).map((w, k) => `<button class="tile press" type="button" data-k="${k}">${esc(w)}</button>`).join('')}</div><div class="ex-actions"><button class="btn primary press" id="check" type="button" disabled>${tr('Comprobar', 'Check')}</button></div>`;
  if (type === 'type' || type === 'dictation') html += `<input class="type-in" id="typein" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" lang="en" placeholder="${type === 'dictation' ? tr('Escribe lo que oyes…', 'Type what you hear…') : tr('Escribe en inglés…', 'Type in English…')}" aria-label="${type === 'dictation' ? tr('La frase que oyes, en inglés', 'The sentence you hear, in English') : tr('Tu respuesta en inglés', 'Your answer in English')}"><div class="ex-actions"><button class="btn primary press" id="check" type="button" disabled>${tr('Comprobar', 'Check')}</button></div>`;
  box.innerHTML = html;
  box.querySelectorAll('[data-say]').forEach((b) => b.addEventListener('click', () => say(b.dataset.say, !!b.dataset.slow)));
  box.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => answer(b.dataset.v, b)));
  if (!quiet && type === 'listen') setTimeout(() => say(item.en), 250);
  if (!quiet && (type === 'dictation' || type === 'listenbuild')) setTimeout(() => say(item.exEn), 250);
  if (type === 'build' || type === 'listenbuild') {
    const tray = $('tray'), check = $('check');
    const upd = () => { check.disabled = !tray.children.length; };
    $('bank').querySelectorAll('.tile').forEach((t) => t.addEventListener('click', () => {
      if (L.answered || t.disabled) return;
      t.disabled = true;
      const c = document.createElement('button'); c.type = 'button'; c.className = 'tile press'; c.textContent = t.textContent;
      c.addEventListener('click', () => { if (L.answered) return; c.remove(); t.disabled = false; upd(); });
      tray.appendChild(c); upd();
    }));
    check.addEventListener('click', () => answer([...tray.children].map((c) => c.textContent).join(' ')));
  }
  if (type === 'type' || type === 'dictation') {
    const inp = $('typein'), check = $('check');
    inp.addEventListener('input', () => { check.disabled = !inp.value.trim(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && inp.value.trim() && !L.answered) { e.preventDefault(); answer(inp.value); } });
    check.addEventListener('click', () => answer(inp.value));
    if (!quiet) setTimeout(() => inp.focus(), 60);
  } else if (!quiet) {
    const f = box.querySelector('.opt, .tile, .speak');
    if (f) f.focus({ preventScroll: true });
  }
}
function answer(value, btn) {
  if (L.answered) return;
  L.answered = true;
  const ex = L.queue[L.i];
  const ok = E.isCorrect(ex, value);
  const first = !ex.retried;
  if (first && L.mode !== 'placement') E.recordSkill(S, E.SKILL_OF[ex.type], ok);
  const t = today();
  $('ex').querySelectorAll('.opt').forEach((b) => { b.disabled = true; if (E.norm(b.dataset.v) === E.norm(ex.correct)) b.classList.add('right'); });
  if (btn && !ok) btn.classList.add('wrong');
  if (ex.type === 'gap') { const bl = $('ex').querySelector('.blank'); bl.textContent = E.gapOf(ex.item).word; bl.classList.add(ok ? 'filled-ok' : 'filled-ko'); }
  if (L.mode === 'placement') L.results.push({ li: ex.li, ok });
  if (ok) {
    Sound.ok();
    L.ok++; L.combo++; L.best = Math.max(L.best, L.combo);
    if (L.mode !== 'placement') { const g = E.xpFor(L.combo); L.xp += g; xpPop(g, btn || $('check')); if (first) E.srs(S, ex.item.key, true, t); }
    if (E.AUDIO_TYPES.includes(ex.type)) S.stats.listen++;
    if (ex.type === 'build' || ex.type === 'listenbuild') S.stats.build++;
    if (ex.type === 'type' || ex.type === 'dictation') S.stats.type++;
  } else {
    Sound.ko();
    L.combo = 0;
    if (first) L.firstWrong.add(L.i);
    if (L.mode !== 'placement') { E.srs(S, ex.item.key, false, t); L.queue.push({ ...ex, retried: true }); }
  }
  const whole = ['build', 'listenbuild', 'dictation'].includes(ex.type);
  if (!ok || !E.AUDIO_TYPES.includes(ex.type)) setTimeout(() => say(whole ? ex.item.exEn : ex.item.en), 260);
  setProgress();
  showSheet(ok, ex, value);
}
function xpPop(n, anchor) {
  if (reduce.matches || !anchor) return;
  const r = anchor.getBoundingClientRect();
  const p = document.createElement('div'); p.className = 'xp-pop'; p.setAttribute('aria-hidden', 'true'); p.textContent = `+${n} XP`;
  p.style.left = (r.left + r.width / 2 - 34) + 'px'; p.style.top = (r.top - 8) + 'px';
  document.body.appendChild(p); setTimeout(() => p.remove(), 950);
}
const PRAISE = ['¡Bien!', '¡Exacto!', '¡Perfecto!', '¡Eso es!', '¡Exprimido!'];
function showSheet(ok, ex, value) {
  const s = $('sheet');
  s.className = 'sheet show ' + (ok ? 'ok' : 'ko');
  $('s-verdict').innerHTML = ok ? `${I('check')}${tx(PRAISE[L.i % PRAISE.length])}` : `${I('x')}${tr('Casi', 'Not quite')}`;
  // En el dictado fallado se marca qué palabras faltan o están mal escritas
  const diff = !ok && ex.type === 'dictation' ? `<span class="diff" lang="en">${E.wordDiff(value || '', ex.correct).map((d) => (d.ok ? esc(d.w) : `<mark>${esc(d.w)}</mark>`)).join(' ')}</span><span class="sr"> ${tr('Las palabras marcadas son las que faltan o están mal escritas.', 'The marked words are missing or misspelt.')}</span><br>` : '';
  $('s-detail').innerHTML = (ok ? '' : diff || `${tr('Respuesta', 'Answer')}: <b lang="${ex.type === 'meaning' ? 'es' : 'en'}">${esc(ex.correct)}</b><br>`) + `<span lang="en">${esc(ex.item.exEn)}</span> — <span${esL()}>${esc(ex.item.exEs)}</span>`;
  $('s-next').focus({ preventScroll: true });
}
const hideSheet = () => { $('sheet').className = 'sheet'; };
function next() {
  hideSheet();
  L.i++;
  if (L.mode === 'placement') {
    const lvl = L.queue[L.i - 1].li;
    const res = L.results.filter((r) => r.li === lvl);
    if ((res.length === 2 && res.some((r) => !r.ok)) || L.i >= L.queue.length) return finishPlacement();
  }
  if (L.i >= L.queue.length) return finish();
  renderEx();
}
const clock = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
const badgesHtml = (list) => list.filter(Boolean).map((b) => `<div class="nb">${I(b.icon)}<div><b>${tr('Nueva insignia', 'New badge')}: ${esc(bName(b))}</b><span>${esc(bDesc(b))}</span></div></div>`).join('');
let paintDone = null; // textos del resultado: se repintan al cambiar de idioma
function finish() {
  const t = today();
  const firstTry = L.total - [...L.firstWrong].filter((i) => i < L.total).length;
  const acc = Math.round((firstTry / L.total) * 100);
  let res = { newUser: false, newRoot: false, bonus: 0 };
  if (L.mode === 'unit') res = E.scoreUnit(S, L.unit.id, acc);
  let ax = null;
  if (L.mode === 'annex') { ax = E.scoreAnnex(S, L.annex.id, acc); res.bonus = ax.bonus; }
  L.xp += res.bonus;
  E.grantXp(S, L.xp, t);
  E.touchStreak(S, t);
  S.stats.lessons++;
  S.stats.bestCombo = Math.max(S.stats.bestCombo, L.best);
  if (L.mode === 'unit') S.daily.labs++;
  const nb = E.award(S, t, L.mode === 'review' ? ['review'] : [], { hour: new Date().getHours() });
  persist();
  $('d-xp').textContent = '+' + L.xp;
  $('d-acc').textContent = acc + ' %';
  $('d-time').textContent = clock(Math.round((Date.now() - L.start) / 1000));
  paintDone = (first) => {
  const trophy = $('trophy');
  if (L.mode === 'unit') {
    const st = E.unitState(S, L.unit.id), boss = L.unit.boss;
    const won = acc >= E.USER_FLAG;
    trophy.className = 'trophy' + (won ? '' : ' meh');
    trophy.innerHTML = I(boss && won ? 'skull' : won ? 'trophy' : 'refresh-cw');
    $('d-h').textContent = res.newRoot ? tr('Root flag conseguida', 'Root flag captured') : res.newUser ? (boss ? tr('Jefe derrotado', 'Boss defeated') : tr('User flag conseguida', 'User flag captured')) : won ? tr('Laboratorio repasado', 'Lab reviewed') : tr('Casi: vuelve a intentarlo', 'Not quite: try again');
    $('d-p').textContent = won ? `«${uName(L.unit)}» · ${uAlt(L.unit)}${acc < 100 ? tr(`. Hazlo sin fallos para la root flag (+${boss ? E.XP_ROOT_BOSS : E.XP_ROOT} XP).`, `. Do it without mistakes for the root flag (+${boss ? E.XP_ROOT_BOSS : E.XP_ROOT} XP).`) : ''}` : tr(`Necesitas un ${E.USER_FLAG} % de acierto a la primera para la user flag.`, `You need ${E.USER_FLAG} % right first time for the user flag.`);
    $('d-flags').innerHTML = flagHtml(st, true);
    if (first) { if (res.newRoot) Sound.root(); else if (res.newUser) Sound.flag(); }
  } else if (L.mode === 'annex') {
    trophy.className = 'trophy' + (acc >= E.USER_FLAG ? '' : ' meh');
    trophy.innerHTML = I(acc >= E.USER_FLAG ? 'book-open' : 'refresh-cw');
    $('d-h').textContent = acc === 100 ? tr('Unidad dominada', 'Unit mastered') : acc >= E.USER_FLAG ? tr('Unidad practicada', 'Unit practised') : tr('Casi: repasa la chuleta y vuelve', 'Not quite: go over the notes and come back');
    $('d-p').textContent = `${tr('Anexo', 'Annex')} · «${uName(L.annex)}». ${ax.record ? `${tr('Nuevo récord', 'New record')}: ${acc} %.` : `${tr('Tu mejor acierto', 'Your best score')}: ${E.annexState(S, L.annex.id).best} %.`}${ax.bonus ? ` +${ax.bonus} XP ${tr('por hacerla sin fallos', 'for a perfect run')}.` : ''}`;
    $('d-flags').innerHTML = '';
    if (first && acc >= E.USER_FLAG) Sound.flag();
  } else {
    trophy.className = 'trophy'; trophy.innerHTML = I('refresh-cw');
    $('d-h').textContent = tr('Repaso completado', 'Review complete');
    $('d-p').textContent = tr('Las expresiones acertadas vuelven más tarde; las falladas, mañana.', 'What you got right comes back later; what you missed, tomorrow.');
    $('d-flags').innerHTML = '';
    if (first) Sound.flag();
  }
  $('d-badges').innerHTML = badgesHtml(nb);
  $('d-home').innerHTML = L.mode === 'annex' ? `${I('book-open')}${tr('Volver al Anexo', 'Back to the annex')}` : `${I('flask-conical')}${tr('Ver laboratorios', 'See the labs')}`;
  };
  paintDone(true);
  if (nb.length) setTimeout(Sound.badge, 700);
  const nu = E.nextUnit(S);
  $('d-next').hidden = L.mode !== 'unit';
  $('d-next').onclick = () => startUnit(nu.id);
  renderChrome();
  show('done');
}
function finishPlacement() {
  const t = today();
  const { reached, open } = E.placementLevel(L.results);
  S.unlocked = Math.max(S.unlocked || 0, open);
  S.placed = { day: t, reached };
  const nb = E.award(S, t, ['placement'], { hour: new Date().getHours() });
  persist();
  $('trophy').className = 'trophy'; $('trophy').innerHTML = I('gauge');
  $('d-xp').textContent = '+0';
  $('d-acc').textContent = Math.round((L.results.filter((r) => r.ok).length / L.results.length) * 100) + ' %';
  $('d-time').textContent = clock(Math.round((Date.now() - L.start) / 1000));
  paintDone = () => {
    $('d-h').textContent = `${tr('Tu punto de partida', 'Your starting point')}: ${LEVELS[open].id}`;
    $('d-p').textContent = reached ? tr(`Dominas hasta ${LEVELS[reached - 1].id}. Hemos abierto el nivel ${LEVELS[open].id} · ${LEVELS[open].name}.`, `You are comfortable up to ${LEVELS[reached - 1].id}. We have opened level ${LEVELS[open].id} · ${tx(LEVELS[open].name)}.`) : tr('Empezamos desde A0. En unas pocas lecciones notarás el avance.', 'We start from A0. You will notice the progress in a few lessons.');
    $('d-badges').innerHTML = badgesHtml(nb);
    $('d-home').innerHTML = `${I('flask-conical')}${tr('Ver laboratorios', 'See the labs')}`;
  };
  paintDone();
  $('d-flags').innerHTML = '';
  Sound.flag();
  viewLevel = open;
  $('d-next').hidden = false;
  $('d-next').onclick = () => startUnit(E.contentOf(open)[0].id);
  renderChrome();
  show('done');
}

/* ═══ Diálogos: foco atrapado, Escape y foco devuelto ═══ */
let lastFocus = null;
function openDialog(id) {
  closeMore();
  lastFocus = document.activeElement;
  const w = $(id); w.hidden = false;
  const first = w.querySelector('#s-input') || w.querySelector('[role="tab"][aria-selected="true"]') || w.querySelector('button');
  if (first) first.focus(); // en el mismo instante: una tecla pulsada justo al abrir no se pierde
}
function closeDialog(id) { const w = $(id); if (w.hidden) return; w.hidden = true; if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); }
function closeDialogs() { ['search-dlg', 'help-dlg', 'welcome-dlg', 'confirm-dlg'].forEach((id) => { $(id).hidden = true; }); }
document.querySelectorAll('.dlg-wrap').forEach((w) => {
  w.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeDialog(w.id); });
  w.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeDialog(w.id); return; }
    if (e.key !== 'Tab') return;
    const f = [...w.querySelectorAll('button:not([disabled]),[href],input,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
});

/* Búsqueda (Ctrl K). Adaptada de la Search Card de Pin UI (MIT, © Rachit Thakur, github.com/shadcn-labs/Pin-UI), como en
   Megalodon: la tarjeta nace de la píldora, los recientes llevan su baldosa, una lámina se desliza bajo la fila activa y
   cada reciente se quita con Supr o con su papelera. Movimiento solo de transform, opacity y clip-path; con «reducir
   movimiento», un fundido. */
const RECENT_KEY = 'lemonbyte-recent', RECENT_MAX = 6;
const recents = () => { try { const v = JSON.parse(pref.get(RECENT_KEY, '[]')); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, RECENT_MAX) : []; } catch { return []; } };
const setRecents = (a) => pref.set(RECENT_KEY, JSON.stringify(a.slice(0, RECENT_MAX)));
const QUICK = { home: ['house', 'Inicio'], labs: ['flask-conical', 'Laboratorios'], reads: ['book-text', 'Lecturas'], work: ['briefcase', 'Trabajo'], goal: ['target', 'Mi meta'], plan: ['calendar-check', 'Tu plan'], review: ['refresh-cw', 'Repaso'], progress: ['chart-column', 'Progreso'], badges: ['award', 'Insignias'], placement: ['gauge', 'Prueba de nivel'], annex: ['book-open', 'Anexo'], profile: ['user-round', 'Tu perfil'] };
/** Cada resultado es un objeto con su id estable (para los recientes), su baldosa y su destino. */
function sEntry(id) {
  const [k, v] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  if (k === 'g' && QUICK[v]) return { id, go: v, tile: 'nav', icon: QUICK[v][0], t: tx(QUICK[v][1]), d: tr('Ir a', 'Go to'), k: tr('Página', 'Page') };
  if (k === 'u' && E.UNIT_BY_ID[v]) { const u = E.UNIT_BY_ID[v], ok = E.canPlay(S, u); return { id, unit: v, tile: 'lab', icon: u.boss ? 'skull' : 'flask-conical', t: uName(u), d: `${u.level} · ${tx(TIERS[u.tier].t)} · ${ok ? uAlt(u) : tr('bloqueado', 'locked')}`, k: 'Lab', locked: !ok }; }
  if (k === 'a' && E.ANNEX_BY_ID[v]) { const u = E.ANNEX_BY_ID[v]; return { id, annex: v, tile: 'ax', icon: 'book-open', t: uName(u), d: `${tr('Anexo · Unidad', 'Annex · Unit')} ${u.ai + 1} · ${uAlt(u)}`, k: tr('Anexo', 'Annex') }; }
  if (k === 'r' && Object.prototype.hasOwnProperty.call(E.READ_BY_ID, v)) { const x = E.READ_BY_ID[v]; return { id, read: v, tile: 'rd', icon: RKIND[x.kind][0], t: x.t, en: true, d: `${x.level} · ${tx(RKIND[x.kind][1])} · ${x.es}`, k: tr('Lectura', 'Reading') }; }
  if (k === 'i' && E.ITEM_BY_KEY[v]) {
    const it = E.ITEM_BY_KEY[v];
    if (it.annex) { const u = E.ANNEX_BY_ID[it.unit]; return { id, annex: it.unit, item: it, tile: 'ax', icon: 'volume-2', t: it.en, en: true, d: `${it.es} · ${tr('Anexo', 'Annex')} · ${uName(u)}`, k: tr('Expresión', 'Phrase') }; }
    const u = E.UNIT_BY_ID[it.unit]; return { id, unit: it.unit, item: it, tile: 'ex', icon: 'volume-2', t: it.en, en: true, d: `${it.es} · ${u.level} · ${uName(u)}`, k: tr('Expresión', 'Phrase') };
  }
  if (k === 'h') {
    const [tab, n] = v.split(':'), b = HELP_TABS.includes(tab) && $('ht-' + tab);
    if (!b) return null;
    if (n === undefined) return { id, help: tab, tile: 'help', icon: 'life-buoy', t: b.textContent.trim(), d: tr('Centro de ayuda', 'Help centre'), k: tr('Ayuda', 'Help') };
    const dt = $('hp-glosario').querySelectorAll('dt')[+n];
    return dt && tab === 'glosario' && /^\d+$/.test(n) ? { id, help: tab, term: +n, tile: 'help', icon: 'book-a', t: dt.textContent, d: dt.nextElementSibling.textContent, k: tr('Glosario', 'Glossary') } : null;
  }
  return null;
}
/** La ayuda y el glosario también se buscan con Ctrl K (heurística 10). */
function searchHelp(q) {
  const t = E.fold(q), hit = (x) => E.fold(x).includes(t);
  const tabs = HELP_TABS.filter((h) => hit($('ht-' + h).textContent)).map((h) => sEntry('h:' + h));
  const terms = [...$('hp-glosario').querySelectorAll('dt')].map((dt, i) => (hit(dt.textContent) || hit(dt.nextElementSibling.textContent) ? sEntry('h:glosario:' + i) : null)).filter(Boolean);
  return [...tabs, ...terms].slice(0, 6);
}
let sSel = 0, sList = [], sMode = '', sCleared = null, sSheetOn = false, sRecN = 0;
function renderSearch(stagger) {
  const q = $('s-input').value;
  let groups = [];
  if (q.trim().length < 2) {
    const rec = recents().map(sEntry).filter(Boolean);
    sRecN = rec.length;
    sMode = rec.length ? 'recent' : 'suggest';
    if (rec.length) groups.push([tr('Recientes', 'Recent'), rec]);
    groups.push([tr('Ir a', 'Go to'), Object.keys(QUICK).map((g) => sEntry('g:' + g))]);
  } else {
    sMode = 'results'; sRecN = 0;
    const r = E.search(q);
    // Lo que ya puedes practicar va antes que lo bloqueado (heurística 6: reconocer antes que recordar)
    const units = r.units.map((u) => sEntry('u:' + u.id)).sort((a, b) => a.locked - b.locked);
    const ft = E.fold(q), reads = E.READS.filter((x) => E.fold(x.t).includes(ft) || E.fold(x.es).includes(ft)).map((x) => sEntry('r:' + x.id));
    groups = [[tr('Laboratorios', 'Labs'), units], [tr('Lecturas', 'Readings'), reads], [tr('Anexo', 'Annex'), r.annex.map((u) => sEntry('a:' + u.id))], [tr('Expresiones', 'Expressions'), r.items.map((it) => sEntry('i:' + it.key))], [tr('Ayuda', 'Help'), searchHelp(q)]].filter((g) => g[1].length);
  }
  sList = groups.flatMap((g) => g[1]);
  const n = sList.length;
  $('s-label').textContent = sMode === 'results' ? `${n} ${n === 1 ? tr('resultado', 'result') : tr('resultados', 'results')}` : '';
  $('s-act').innerHTML = sMode === 'recent' ? `<button type="button" class="s-act press" id="s-clear">${I('trash-2')}${tr('Borrar recientes', 'Clear recent')}</button>` : sMode === 'suggest' && sCleared ? `<button type="button" class="s-act press" id="s-restore">${I('rotate-ccw')}${tr('Restaurar', 'Restore')}</button>` : '';
  let i = 0;
  const row = (x) => { const k = i++; return `<button type="button" class="s-item" role="option" id="sr-${k}" data-i="${k}"><span class="s-tile t-${x.tile}" aria-hidden="true">${I(x.icon)}</span><span class="s-t"><b${x.en ? ' lang="en"' : ''}>${esc(x.t)}</b><small>${esc(x.d)}</small></span><span class="s-k">${x.k}</span>${sMode === 'recent' && k < sRecN ? `<span class="s-rm" data-rm="${k}" title="${tr('Quitar de recientes', 'Remove from recent')}" aria-hidden="true">${I('x')}</span>` : ''}</button>`; };
  $('s-results').innerHTML = n ? groups.map(([g, list]) => `<div class="s-group" role="presentation">${g}</div>${list.map(row).join('')}`).join('') : `<div class="s-empty">${tr(`Nada para «${esc(q)}». Prueba en inglés o en español: «meeting», «informe», «phrasal».`, `Nothing for “${esc(q)}”. Try English or Spanish: “meeting”, “informe”, “phrasal”.`)}</div>`;
  sSel = 0; sSheetOn = false; markSel(false);
  if (stagger && !reduce.matches) $('s-results').querySelectorAll('.s-item').forEach((b, k) => { if (k < 10) b.animate({ opacity: [0, 1], transform: ['translateY(6px)', 'none'] }, { duration: 300, delay: 90 + k * 35, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }); });
}
/** La lámina se desliza bajo la fila activa; la primera vez aparece en su sitio. */
function markSel(scroll = true) {
  const box = $('s-results'), sh = $('s-sheet');
  box.querySelectorAll('.s-item').forEach((b, i) => b.setAttribute('aria-selected', i === sSel ? 'true' : 'false'));
  const el = $('sr-' + sSel);
  $('s-input').setAttribute('aria-activedescendant', el ? el.id : '');
  if (!el) { sh.style.opacity = '0'; return; }
  if (scroll) el.scrollIntoView({ block: 'nearest' });
  if (!sSheetOn || reduce.matches) { sh.style.transition = 'none'; requestAnimationFrame(() => { sh.style.transition = ''; }); }
  sh.style.transform = `translateY(${el.offsetTop - box.scrollTop}px)`; sh.style.height = el.offsetHeight + 'px'; sh.style.opacity = '1';
  sSheetOn = true;
}
function pickSearch(i) {
  const r = sList[i]; if (!r) return;
  setRecents([r.id, ...recents().filter((x) => x !== r.id)]);
  closeSearch();
  if (r.go) return go(r.go);
  if (r.read) return openRead(r.read);
  if (r.help) {
    openHelp(r.help);
    if (r.term !== undefined) { const dt = $('hp-glosario').querySelectorAll('dt')[r.term]; dt.scrollIntoView({ block: 'center' }); dt.classList.add('hit'); setTimeout(() => dt.classList.remove('hit'), 1600); }
    return;
  }
  if (r.item) say(r.item.en);
  if (r.annex) { axSel = E.ANNEX_BY_ID[r.annex].ai; pref.set('lemonbyte-annex', r.annex); go('annex'); return; }
  const u = E.UNIT_BY_ID[r.unit];
  viewLevel = u.li; go('labs');
  setTimeout(() => { const b = document.querySelector(`.lab[data-unit="${u.id}"]`); if (b) { b.scrollIntoView({ block: 'center', behavior: reduce.matches ? 'auto' : 'smooth' }); b.focus({ preventScroll: true }); } }, 60);
}
function removeRecent(i) {
  const r = sList[i]; if (!r) return;
  setRecents(recents().filter((x) => x !== r.id));
  renderSearch(); sSel = Math.max(0, Math.min(i, sList.length - 1)); markSel(); $('s-input').focus();
}
$('s-input').addEventListener('input', () => renderSearch());
$('s-input').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); sSel = Math.min(sList.length - 1, sSel + 1); markSel(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); sSel = Math.max(0, sSel - 1); markSel(); }
  if (e.key === 'Enter') { e.preventDefault(); pickSearch(sSel); }
  if (e.key === 'Delete' && sMode === 'recent' && sSel < sRecN) { e.preventDefault(); removeRecent(sSel); }
});
$('s-results').addEventListener('click', (e) => {
  const rm = e.target.closest('[data-rm]'); if (rm) { e.stopPropagation(); removeRecent(+rm.dataset.rm); return; }
  const b = e.target.closest('.s-item'); if (b) pickSearch(+b.dataset.i);
});
$('s-results').addEventListener('pointermove', (e) => { const b = e.target.closest('.s-item'); if (b && +b.dataset.i !== sSel) { sSel = +b.dataset.i; markSel(false); } });
$('s-results').addEventListener('scroll', () => { const el = $('sr-' + sSel); if (el && sSheetOn) { const sh = $('s-sheet'); sh.style.transition = 'none'; sh.style.transform = `translateY(${el.offsetTop - $('s-results').scrollTop}px)`; requestAnimationFrame(() => { sh.style.transition = ''; }); } }, { passive: true });
$('s-act').addEventListener('click', (e) => {
  if (e.target.closest('#s-clear')) { sCleared = recents(); setRecents([]); renderSearch(); $('s-input').focus(); }
  if (e.target.closest('#s-restore')) { setRecents(sCleared || []); sCleared = null; renderSearch(); $('s-input').focus(); }
});
$('s-x').addEventListener('click', () => { if ($('s-input').value) { $('s-input').value = ''; renderSearch(); $('s-input').focus(); } else closeSearch(); });
/** La tarjeta nace de la píldora: recorte que crece desde ella (ease-in-out porque cambia de tamaño) y el contenido entra después. */
function openSearch() {
  $('s-input').value = ''; sCleared = null;
  openDialog('search-dlg');
  renderSearch(true);
  const card = document.querySelector('#search-dlg .dlg'), pill = $('open-search').getBoundingClientRect();
  const anchored = pill.width >= 60 && innerWidth >= 768;
  card.classList.toggle('anchored', anchored);
  if (anchored) { const cw = Math.min(640, innerWidth - 24); card.style.setProperty('--sc-l', Math.min(Math.max(pill.right + 6 - cw, 12), innerWidth - cw - 12) + 'px'); card.style.setProperty('--sc-t', Math.max(8, pill.top - 6) + 'px'); card.style.setProperty('--sc-w', cw + 'px'); }
  if (reduce.matches || !anchored) { if (!reduce.matches) card.animate({ opacity: [0, 1], transform: ['scale(.98)', 'none'] }, { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)' }); return; }
  const cr = card.getBoundingClientRect();
  const from = `inset(${Math.max(0, pill.top - cr.top)}px ${Math.max(0, cr.right - pill.right)}px ${Math.max(0, cr.bottom - pill.bottom)}px ${Math.max(0, pill.left - cr.left)}px round ${pill.height / 2}px)`;
  card.animate({ clipPath: [from, 'inset(0 0 0 0 round 26px)'] }, { duration: 460, easing: 'cubic-bezier(.45,0,.15,1)' });
}
function closeSearch() { closeDialog('search-dlg'); }

/* Ayuda: el método se genera desde las constantes del motor */
const GH = 'https://github.com/heindall92/', PAGES = 'https://heindall92.github.io/';
const ECO_LABS = [
  ['LemonByte', 'Este laboratorio de inglés para IT y ciberseguridad', null, GH + 'lemonbyte', true],
  ['Megalodon', 'Wireshark sin conexión: capturas de un pentest y retos guiados', PAGES + 'megalodon/', GH + 'megalodon'],
  ['Blue-Jr', 'Turnos de SOC de nivel 1 antes de tu primer empleo', PAGES + 'Blue-Jr/', GH + 'Blue-Jr'],
  ['WhiteFox', 'Gestión de vulnerabilidades con un escáner al estilo de Nessus', PAGES + 'WhiteFox/', GH + 'WhiteFox'],
  ['RiskManager-Jr', 'Auditar IA (LLM) y SaaS: OWASP LLM, NIST AI RMF, ISO/IEC 42001', null, GH + 'RiskManager-Jr'],
  ['Atlas GRC', 'ISO/IEC 27001 desde cero, con simulacro de examen', PAGES + 'atlas-grc/', GH + 'atlas-grc'],
  ['Astrolabio', 'Entrevistas con el método STAR', PAGES + 'astrolabio/', GH + 'astrolabio'],
];
const ECO = [
  ['Rosetta Multinorma', '15 normas y leyes sobre 152 controles', 'https://heindall92.github.io/rosetta_multinorma/', 'https://github.com/heindall92/rosetta_multinorma'],
  ['CTEM-Nexus', 'Exposición y rutas de ataque', 'https://heindall92.github.io/ctem-nexus/', 'https://github.com/heindall92/ctem-nexus'],
  ['KAIROS', 'Continuidad: BIA, BCP y DRP', 'https://heindall92.github.io/kairos/dist/index.html', 'https://github.com/heindall92/kairos'],
  ['ENS Compliance Studio', 'Las 73 medidas del ENS', 'https://heindall92.github.io/grc_ens_compliance_studio/app/dist/ens-compliance-studio.html', 'https://github.com/heindall92/grc_ens_compliance_studio'],
  ['ENS AD Auditor', 'Active Directory frente al ENS', 'https://heindall92.github.io/ens_ad-auditor/', 'https://github.com/heindall92/ens_ad-auditor'],
  ['ARGOS', 'Laboratorio de auditoría GRC', 'https://heindall92.github.io/argos-grc/', 'https://github.com/heindall92/argos-grc'],
  ['MCP-Shield', 'Configuraciones MCP de asistentes de IA', 'https://heindall92.github.io/mcp-shield/', 'https://github.com/heindall92/mcp-shield'],
  ['Norvik', 'Gobernanza de seguridad (escritorio)', null, 'https://github.com/heindall92/Norvik_Gobernanza'],
];
function fillHelp() {
  document.querySelectorAll('[data-const="USER_FLAG"]').forEach((e) => { e.textContent = E.USER_FLAG; });
  document.querySelectorAll('[data-const="BOSS_GATE"]').forEach((e) => { e.textContent = Math.round(E.BOSS_GATE * 100); });
  document.querySelectorAll('[data-const="DAILY_GOAL"]').forEach((e) => { e.textContent = E.DAILY_GOAL; });
  $('hp-metodo').innerHTML = `<h3>${tr('Cómo se calcula todo', 'How everything is worked out')}</h3>
    <div class="formula">
      <div><span>${tr('Acierto a la primera', 'Right first time')}</span><b>${E.XP_OK} XP</b></div>
      <div><span>${tr('Combo (desde el tercer acierto seguido)', 'Combo (from the third right answer in a row)')}</span><b>+${E.XP_COMBO} XP</b></div>
      <div><span>${tr('Root flag en un lab', 'Root flag in a lab')}</span><b>+${E.XP_ROOT} XP</b></div>
      <div><span>${tr('Root flag en un jefe final', 'Root flag against a final boss')}</span><b>+${E.XP_ROOT_BOSS} XP</b></div>
      <div><span>${tr('Lectura sin fallos, la primera vez', 'Perfect reading, the first time')}</span><b>+${E.XP_ROOT} XP</b></div>
      <div><span>User flag</span><b>≥ ${E.USER_FLAG} % ${tr('a la primera', 'first time')}</b></div>
      <div><span>${tr('Jefe final disponible', 'Final boss available')}</span><b>${Math.round(E.BOSS_GATE * 100)} % ${tr('de los labs del nivel', 'of the labs in the level')}</b></div>
      <div><span>${tr('Meta diaria', 'Daily goal')}</span><b>${E.DAILY_GOAL} XP</b></div>
    </div>
    <h3>${tr('Repaso espaciado', 'Spaced review')}</h3>
    <p>${tr('Cada expresión vive en una caja. Si la aciertas a la primera sube de caja; si fallas, vuelve a la primera. La caja decide cuándo vuelve:', 'Every expression lives in a box. Get it right first time and it moves up a box; miss it and it goes back to the first. The box decides when it returns:')}</p>
    <div class="formula">${E.BOXES.slice(1).map((d, i) => `<div><span>${tr('Caja', 'Box')} ${i + 1}</span><b>${d === 1 ? tr('mañana', 'tomorrow') : tr(`en ${d} días`, `in ${d} days`)}</b></div>`).join('')}</div>
    <h3>${tr('Plan de estudio', 'Study plan')}</h3>
    <p>${tr(`Cuenta los labs sin user flag desde tu punto de partida hasta el nivel que elijas y los reparte por igual entre tus días de estudio. Hasta ${E.PLAN_PACE[0]} labs por sesión el ritmo es holgado; hasta ${E.PLAN_PACE[1]}, exigente; por encima, poco realista. Si te saltas un día, se reparte de nuevo solo.`, `It counts the labs without a user flag from your starting point to the level you choose and shares them out evenly over your study days. Up to ${E.PLAN_PACE[0]} labs per session is comfortable; up to ${E.PLAN_PACE[1]}, demanding; above that, unrealistic. If you miss a day, it shares them out again by itself.`)}</p>
    <p class="note">${I('info')}<span>${tr('Lo fallado durante un lab se repite al final del mismo lab, pero ya no cuenta para el acierto a la primera.', 'What you miss in a lab is repeated at the end of it, but no longer counts as right first time.')}</span></p>`;
  $('hp-labs').innerHTML = `<h3>${tr('Fases por dificultad', 'Phases by difficulty')}</h3>
    <div class="tier-list">${Object.entries(TIERS).map(([k, v]) => `<div>${tierTag(k)}<span>${tx(v.d)}</span></div>`).join('')}</div>
    <h3>${tr('Tipos de laboratorio', 'Types of lab')}</h3>
    <div class="tier-list">${Object.entries(KINDS).map(([k, v]) => `<div>${kindTag(k)}<span>${tx(v.d)}</span></div>`).join('')}</div>
    <h3>${tr('Los seis niveles', 'The six levels')}</h3>
    <div class="formula">${LEVELS.map((Lv, li) => `<div><span>${Lv.id} · ${esc(tx(Lv.name))}</span><b>${E.unitsOf(li).length} labs</b></div>`).join('')}</div>
    <p class="note">${I('flask-conical')}<span>${tr(`En total, ${UNITS.length} laboratorios y ${E.ITEMS.length} expresiones con su frase de ejemplo. ${TRACK === 'it' ? 'Desde el B1, inglés de IT, ciberseguridad y GRC.' : 'Itinerario general: estudios, viajes, casa, ocio y el día a día. Con un rol de IT, del B1 en adelante pasa a inglés de IT.'}`, `In total, ${UNITS.length} labs and ${E.ITEMS.length} expressions with an example sentence. ${TRACK === 'it' ? 'From B1, English for IT, cybersecurity and GRC.' : 'General track: studies, travel, home, leisure and everyday life. With an IT role, it becomes IT English from B1.'}`)}</span></p>`;
  const eco = ([n, d, app, code, self]) => `<div class="eco-item${self ? ' self' : ''}"${self ? ' aria-current="page"' : ''}><div><b>${n}</b><small>${self ? tr('Estás aquí · ', 'You are here · ') : ''}${tx(d)}</small></div>${app ? `<a href="${app}" target="_blank" rel="noopener noreferrer">${tr('Abrir', 'Open')}<span class="sr"> ${n} ${tr('(se abre en otra pestaña)', '(opens in a new tab)')}</span></a>` : ''}<a href="${code}" target="_blank" rel="noopener noreferrer">${tr('Código', 'Code')}<span class="sr"> ${tr('de', 'of')} ${n} ${tr('(se abre en otra pestaña)', '(opens in a new tab)')}</span></a></div>`;
  $('eco-labs').innerHTML = ECO_LABS.map(eco).join('');
  $('eco').innerHTML = ECO.map(eco).join('');
}
const HELP_TABS = ['guia', 'metodo', 'labs', 'atajos', 'glosario', 'perfil', 'acerca'];
let helpOn = 'guia';
/** La pestaña líquida se desliza bajo la activa. Con teclado, al abrir o con «reducir movimiento», se coloca sin animar. */
function placeBlob(animate) {
  const b = $('ht-' + helpOn), goo = $('lt-goo'), tabs = $('help-tabs');
  if (!b.offsetWidth) return;
  goo.classList.toggle('instant', !animate || reduce.matches);
  goo.style.width = tabs.scrollWidth + 'px';
  $('lt-blob').style.setProperty('--x', b.offsetLeft + 'px');
  $('lt-blob').style.width = b.offsetWidth + 'px';
}
function helpTab(name, focus, animate) {
  const dir = HELP_TABS.indexOf(name) - HELP_TABS.indexOf(helpOn);
  helpOn = name;
  HELP_TABS.forEach((t) => {
    const on = t === name, b = $('ht-' + t);
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('hp-' + t).hidden = !on;
    if (on && focus) b.focus();
    if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  placeBlob(animate);
  // El contenido entra por el lado hacia el que vas, con un desenfoque breve (solo con puntero)
  if (animate && dir && !reduce.matches) $('hp-' + name).animate({ opacity: [0, 1], transform: [`translateX(${Math.sign(dir) * 14}px)`, 'none'], filter: ['blur(3px)', 'blur(0)'] }, { duration: 300, easing: 'cubic-bezier(.23,1,.32,1)' });
}
HELP_TABS.forEach((t, i) => {
  const b = $('ht-' + t);
  b.addEventListener('click', (e) => helpTab(t, false, e.detail > 0));
  b.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); helpTab(HELP_TABS[(i + d + HELP_TABS.length) % HELP_TABS.length], true); }
  });
});
let ltW = 0; // solo si cambia el ancho (girar el móvil, redimensionar): si no, cortaría el deslizamiento
new ResizeObserver(() => { const w = $('help-tabs').clientWidth; if (w !== ltW) { ltW = w; placeBlob(false); } }).observe($('help-tabs'));
function openHelp(tab = 'guia') { helpTab(tab); openDialog('help-dlg'); placeBlob(false); }
$('copy-mail').addEventListener('click', async () => {
  const mail = $('mail').textContent;
  let ok = false;
  try { await navigator.clipboard.writeText(mail); ok = true; } catch {
    const r = document.createRange(); r.selectNodeContents($('mail')); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    try { ok = document.execCommand('copy'); } catch { /* */ }
  }
  toast(`${I(ok ? 'check' : 'mail')}${ok ? tr('Correo copiado', 'Email copied') : tr('Correo seleccionado: pulsa Ctrl+C', 'Email selected: press Ctrl+C')}`);
});

/* ═══ Perfil y bienvenida ═══ */
const ROLES = ENG.ROLES;
function fillRoles() {
  for (const [box, name] of [['wl-roles', 'role'], ['pf-roles', 'pfrole']]) {
    const on = ($(box).querySelector('input:checked') || {}).value;
    $(box).innerHTML = Object.entries(ROLES).map(([id, r]) => `<label class="wl-role"><input type="radio" name="${name}" value="${id}"${on === id ? ' checked' : ''}><b>${esc(tx(r.t))}</b><small>${esc(tx(r.d))}</small></label>`).join('');
  }
}
fillRoles();
$('pf-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const role = ($('pf-form').querySelector('input[name=pfrole]:checked') || {}).value || '';
  if (saveProfile({ name: $('pf-in-name').value, role })) { pref.set('lemonbyte-after-welcome', 'saved'); location.reload(); return; }
  renderProfile(); toast(`${I('check')}${tr('Perfil guardado en este navegador', 'Profile saved in this browser')}`);
});
/** Confirmación para lo que no se puede deshacer: el botón de confirmar es el peligroso y el foco empieza en «Cancelar». */
let onConfirm = null;
function confirmDo({ title, text, ok, icon }, fn) {
  $('cf-h').textContent = title; $('cf-p').textContent = text;
  $('cf-ok').innerHTML = `${I(icon)}${esc(ok)}`;
  onConfirm = fn;
  openDialog('confirm-dlg');
}
$('cf-ok').addEventListener('click', () => { const fn = onConfirm; onConfirm = null; closeDialog('confirm-dlg'); if (fn) fn(); });
$('pf-clear').addEventListener('click', () => confirmDo({ title: tr('¿Vaciar tu perfil?', 'Clear your profile?'), text: tr('Se borran tu nombre y tu rol de este navegador. Tus labs, flags, XP e insignias se mantienen. Los ejercicios volverán a usar «Alex».', 'Your name and role are deleted from this browser. Your labs, flags, XP and badges stay. Exercises go back to using “Alex”.'), ok: tr('Sí, vaciar', 'Yes, clear it'), icon: 'eraser' }, () => {
  if (saveProfile({ name: '', role: '' })) { pref.set('lemonbyte-after-welcome', 'cleared'); location.reload(); return; }
  renderProfile(); toast(`${I('eraser')}${tr('Perfil vaciado. Tu progreso sigue intacto.', 'Profile cleared. Your progress is untouched.')}`);
}));
function profileUI() {
  const n = PROFILE && PROFILE.name, r = PROFILE && ROLES[PROFILE.role];
  $('pf-name').textContent = n ? `${tr('Hola', 'Hello')}, ${n}` : tr('Tu perfil', 'Your profile');
  $('pf-role').textContent = r ? tx(r.t) : tr('Nombre y rol', 'Name and role');
  $('profile-btn').setAttribute('aria-label', `${tr('Tu perfil', 'Your profile')}: ${n || tr('sin nombre', 'no name')}${r ? ', ' + tx(r.t) : ''}`);
}
function openWelcome() {
  $('wl-name').value = (PROFILE && PROFILE.name) || '';
  $('welcome-form').querySelectorAll('input[name=role]').forEach((i) => { i.checked = !!PROFILE && i.value === PROFILE.role; });
  $('wl-h').textContent = PROFILE ? tr('Tu perfil', 'Your profile') : tr('Te damos la bienvenida a LemonByte', 'Welcome to LemonByte');
  $('wl-skip').textContent = PROFILE ? tr('Cancelar', 'Cancel') : tr('Ahora no', 'Not now');
  openDialog('welcome-dlg');
  $('wl-name').focus();
}
function saveProfile(p) {
  const before = NAME;
  PROFILE = ENG.cleanProfile(p);
  pref.set(PROFILE_KEY, JSON.stringify(PROFILE));
  profileUI();
  // Hay que recargar si cambia el nombre (está dentro de los ejercicios) o el itinerario (cambian los labs)
  return ((PROFILE && PROFILE.name) || ENG.DEFAULT_NAME) !== before || ENG.trackOf(PROFILE && PROFILE.role) !== TRACK;
}
$('welcome-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const role = ($('welcome-form').querySelector('input[name=role]:checked') || {}).value || '';
  const first = !PROFILE;
  const renamed = saveProfile({ name: $('wl-name').value, role });
  closeDialog('welcome-dlg');
  if (renamed) { pref.set('lemonbyte-after-welcome', first ? role || 'otro' : 'saved'); location.reload(); return; }
  if (first) afterWelcome(role);
  else { render(); toast(`${I('check')}${tr('Perfil guardado', 'Profile saved')}`); }
});
// «Ahora no», el fondo o Escape: no vuelve a preguntar (se puede rellenar luego desde «Tu perfil»)
$('welcome-dlg').addEventListener('click', (e) => { if (e.target.closest('[data-close]') && !PROFILE) saveProfile({ name: '', role: '' }); }, true);
$('welcome-dlg').addEventListener('keydown', (e) => { if (e.key === 'Escape' && !PROFILE) saveProfile({ name: '', role: '' }); }, true);
/** Primera vez: lleva a cada rol a su mejor punto de partida y se lo explica. */
function afterWelcome(role) {
  const r = ROLES[role] || ROLES.otro;
  const n = PROFILE && PROFILE.name;
  toast(`${I('sparkles')}${n ? `${esc(n)}, ` : ''}${esc(tx(r.tip))}`);
  if (r.start === 'annex' || r.start === 'labs') go(r.start);
  else render();
}

/* ═══ Lateral, tema, acento y sonido ═══ */
const app = $('app');
const narrow = () => matchMedia('(max-width:1100px)').matches;
function sideState() {
  const open = narrow() ? app.classList.contains('expanded') : !app.classList.contains('collapsed');
  $('toggle-side').setAttribute('aria-expanded', open);
  $('toggle-side').setAttribute('aria-label', open ? tr('Contraer la barra lateral', 'Collapse the sidebar') : tr('Abrir la barra lateral', 'Open the sidebar'));
  setTimeout(moveNavPill, 360);
}
function toggleSide() {
  if (narrow()) app.classList.toggle('expanded'); else { app.classList.toggle('collapsed'); pref.set('lemonbyte-side', app.classList.contains('collapsed') ? 'c' : 'o'); }
  sideState();
}
if (pref.get('lemonbyte-side', 'o') === 'c') app.classList.add('collapsed');
$('toggle-side').addEventListener('click', toggleSide);

const themeBtn = $('theme');
const isDark = () => document.documentElement.dataset.theme === 'dark'; // sin elegir nada, claro
{ const t = pref.get('lemonbyte-theme', ''); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; }
const themeUI = () => { themeBtn.setAttribute('aria-checked', isDark()); };
/* El tema cambia con un solo fundido: la clase .theme-anim da a todos los elementos la misma transición de
   color durante el cambio y se quita al acabar. Sin View Transitions: no congelan la barra de cristal ni
   duplican la bola del interruptor. */
let themeTimer = 0;
function switchTheme(apply) {
  const root = document.documentElement;
  clearTimeout(themeTimer);
  root.classList.add('theme-anim');
  apply();
  themeUI();
  themeTimer = setTimeout(() => root.classList.remove('theme-anim'), 420); // después de los .35 s más largos
}
/* Interruptor de tema adaptado del Theme Switch de Pin UI (MIT, © Rachit Thakur, github.com/shadcn-labs/Pin-UI), como en
   Megalodon: la luna y el sol giran un cuarto de vuelta; una gota cae sobre el botón (caída con aceleración, como la
   gravedad), deja una onda y el tema nuevo se abre en círculo desde ahí con View Transitions. Sin soporte o con «reducir
   movimiento», el fundido de siempre. Pulsado con el teclado no hay gota: lo que se repite no se anima. */
const DROP_SVG = '<svg viewBox="0 0 16 22" aria-hidden="true"><path d="M8 0C8 0 0 10 0 14.5a8 8 0 0 0 16 0C16 10 8 0 8 0z" fill="currentColor"/></svg>';
let themeBusy = false;
function themeDrop(apply) {
  const r = themeBtn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const drop = document.createElement('div'); drop.className = 'fx-drop'; drop.innerHTML = DROP_SVG;
  drop.style.left = x + 'px'; drop.style.top = '0px';
  document.body.appendChild(drop);
  const fall = Math.max(60, y - 11);
  themeBusy = true;
  drop.animate({ transform: ['translateY(-30px) scaleY(1)', `translateY(${fall - 4}px) scaleY(1.15)`, `translateY(${fall}px) scale(1.3,.5)`], opacity: [1, 1, 0], offset: [0, .85, 1] }, { duration: 420, easing: 'cubic-bezier(.55,0,1,.45)' }).finished.then(() => {
    drop.remove();
    const ring = document.createElement('div'); ring.className = 'fx-ring'; ring.style.left = x + 'px'; ring.style.top = y + 'px';
    document.body.appendChild(ring);
    ring.animate({ transform: ['scale(.4)', 'scale(2.2)'], opacity: [.9, 0] }, { duration: 520, easing: 'cubic-bezier(.23,1,.32,1)' }).finished.then(() => ring.remove(), () => ring.remove());
    const root = document.documentElement;
    root.classList.add('fx-vt');
    const vt = document.startViewTransition(() => { apply(); themeUI(); });
    vt.ready.then(() => {
      const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.45,0,.15,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    vt.finished.finally(() => { root.classList.remove('fx-vt'); themeBusy = false; });
  }, () => { drop.remove(); themeBusy = false; });
}
themeBtn.addEventListener('click', (e) => {
  if (themeBusy) return;
  const t = isDark() ? 'light' : 'dark';
  const apply = () => { document.documentElement.dataset.theme = t; pref.set('lemonbyte-theme', t); };
  themeBtn.setAttribute('aria-checked', t === 'dark');
  const byKeyboard = e.detail === 0; // un clic de teclado (Enter o Espacio) llega con detail 0
  if (!byKeyboard && !reduce.matches && document.startViewTransition) themeDrop(apply);
  else switchTheme(apply);
});

const ACCENTS = [['azul', 'Azul eléctrico', '#3f7bff'], ['rosa', 'Rosa', '#e3478f'], ['solar', 'Solar', '#e79a12'], ['glaciar', 'Glaciar', '#1fb8cc'], ['orquidea', 'Orquídea', '#8a68ff'], ['verde', 'Verde bosque', '#3d9152'], ['rojo', 'Rojo', '#e04848']];
// La misma paleta en el lateral (escritorio) y en el menú «Más» (móvil, donde no hay lateral)
const accDots = () => ACCENTS.map(([id, n, c]) => `<button type="button" class="press" data-acc="${id}" title="${tx(n)}" aria-label="${tx(n)}" aria-pressed="false" style="background:${c}"></button>`).join('');
const fillAccents = () => { for (const id of ['acc-dots', 'acc-dots-m']) $(id).innerHTML = accDots(); };
fillAccents();
function setAccent(a) {
  if (a === 'azul') delete document.documentElement.dataset.accent; else document.documentElement.dataset.accent = a;
  pref.set('lemonbyte-accent', a);
  markAccent();
}
function markAccent() { const a = document.documentElement.dataset.accent || 'azul'; document.querySelectorAll('[data-acc]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.acc === a)); }
['acc-dots', 'acc-dots-m'].forEach((id) => $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-acc]'); if (b) setAccent(b.dataset.acc); }));
{ const a = pref.get('lemonbyte-accent', 'azul'); setAccent(ACCENTS.some((x) => x[0] === a) ? a : 'azul'); }

const soundBtn = $('sound');
const soundUI = () => { soundBtn.setAttribute('aria-pressed', Sound.on); soundBtn.setAttribute('aria-label', Sound.on ? tr('Sonido activado', 'Sound on') : tr('Sonido desactivado', 'Sound off')); soundBtn.innerHTML = I(Sound.on ? 'volume-2' : 'volume-x'); };
soundBtn.addEventListener('click', () => { Sound.set(!Sound.on); soundUI(); if (Sound.on) Sound.ok(); toast(`${I(Sound.on ? 'volume-2' : 'volume-x')}${Sound.on ? tr('Sonidos activados', 'Sounds on') : tr('Sonidos desactivados', 'Sounds off')}`); });

/* Menú «Más» (móvil) */
const moreBtn = $('more-btn'), morePop = $('more-pop');
function closeMore() { if (!morePop.hidden) { morePop.hidden = true; moreBtn.setAttribute('aria-expanded', 'false'); } }
moreBtn.addEventListener('click', () => { const o = morePop.hidden; morePop.hidden = !o; moreBtn.setAttribute('aria-expanded', o); if (o) morePop.querySelector('button').focus(); });
document.addEventListener('pointerdown', (e) => { if (!morePop.hidden && !e.target.closest('#more-pop, #more-btn')) closeMore(); });

/* ═══ Eventos globales ═══ */
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); go(g.dataset.go); return; }
  const h = e.target.closest('[data-help]');
  if (h) { closeMore(); openHelp(h.dataset.help); return; }
  const ax = e.target.closest('[data-annex]');
  if (ax) { startAnnex(ax.dataset.annex); return; }
  const at = e.target.closest('#ax-route .st');
  if (at) { annexTab(+at.dataset.ax, true); return; }
  const rd = e.target.closest('[data-read]');
  if (rd) { openRead(rd.dataset.read); return; }
  const u = e.target.closest('[data-unit]');
  if (u && !u.disabled) { startUnit(u.dataset.unit); return; }
  const st = e.target.closest('#route .st');
  if (st) { viewLevel = +st.dataset.level; renderLabs(); const nb = document.querySelector(`#route .st[data-level="${viewLevel}"]`); if (nb) nb.focus(); }
});
$('route').addEventListener('keydown', (e) => {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  viewLevel = (viewLevel + d + LEVELS.length) % LEVELS.length; renderLabs();
  document.querySelector(`#route .st[data-level="${viewLevel}"]`).focus();
});
$('ax-route').addEventListener('keydown', (e) => {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  annexTab(axSel + d, true);
});
$('continue').addEventListener('click', () => startUnit(E.nextUnit(S).id));
$('review').addEventListener('click', startReview);
$('open-search').addEventListener('click', openSearch);
$('open-help').addEventListener('click', () => openHelp());
$('s-next').addEventListener('click', next);
const leave = () => go(L && L.mode === 'annex' ? 'annex' : 'labs');
/** Salir a mitad de un lab pierde el intento: si ya has respondido algo, se pide confirmación (heurística 5 de Nielsen). */
function askQuit() {
  if (!L || !(L.i > 0 || L.answered)) { hush(); leave(); return; }
  const what = L.mode === 'review' ? tr('este repaso', 'this review') : L.mode === 'placement' ? tr('la prueba de nivel', 'the placement test') : L.mode === 'annex' ? tr('esta práctica', 'this practice') : tr('este laboratorio', 'this lab');
  confirmDo({ title: tr(`¿Salir de ${what}?`, `Leave ${what}?`), text: tr(`Llevas ${L.ok} de ${L.total} ejercicios. Si sales ahora, pierdes este intento: no suma XP ni flags. Lo que ya está en tu repaso se queda.`, `You have done ${L.ok} of ${L.total} exercises. If you leave now you lose this attempt: no XP and no flags. What is already in your review stays.`), ok: tr('Salir', 'Leave'), icon: 'x' }, () => { hush(); leave(); });
}
$('quit').addEventListener('click', askQuit);
$('d-home').addEventListener('click', () => { if (L && L.unit) viewLevel = L.unit.li; leave(); });
$('kbd-k').textContent = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K';
document.addEventListener('keydown', (e) => {
  if (closeIntro) { if (e.key === 'Escape') { e.preventDefault(); closeIntro(); } else if (e.key === 'Tab') { e.preventDefault(); $('intro-skip').focus(); } return; }
  const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if ($('search-dlg').hidden) openSearch(); else closeDialog('search-dlg'); return; }
  if (!$('search-dlg').hidden || !$('help-dlg').hidden || !$('welcome-dlg').hidden || !$('confirm-dlg').hidden) return; // con un diálogo abierto, las teclas son suyas
  if (e.key === 'Escape') { closeMore(); if (view === 'lesson') askQuit(); else if (view === 'reader') go('reads'); return; }
  if (view === 'lesson' && L) {
    if ($('sheet').classList.contains('show')) { if (e.key === 'Enter' && document.activeElement !== $('s-next')) { e.preventDefault(); next(); } return; }
    if (/^[1-4]$/.test(e.key) && !typing) { const b = $('ex').querySelectorAll('.opt')[+e.key - 1]; if (b && !b.disabled) b.click(); }
    return;
  }
  if (typing) return;
  if (e.key === '?') { e.preventDefault(); openHelp(); }
  if (e.key === '[') { e.preventDefault(); toggleSide(); }
});
addEventListener('resize', () => { moveNavPill(); });
addEventListener('pagehide', () => { if (saveTimer) { clearTimeout(saveTimer); try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { /* */ } } });
addEventListener('hashchange', () => { const v = Object.keys(HASH).find((k) => '#' + HASH[k] === location.hash); if (v && view !== 'lesson') { render(v); show(v); } });

/* Ondas de la tarjeta «Siguiente laboratorio»: solo se animan cuando se ven. Si la tarjeta sale de pantalla,
   la vista de inicio se oculta (display:none no interseca) o la pestaña pasa a segundo plano, se pausan. */
{
  const rip = $('ripples');
  let onScreen = true;
  const sync = () => { rip.dataset.paused = String(!onScreen || document.hidden); };
  if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; sync(); }).observe(rip.parentElement);
  document.addEventListener('visibilitychange', sync);
  sync();
}

/* ═══ Intro ═══
   Vídeo de la marca en la primera visita: horizontal en pantallas apaisadas y vertical en el móvil, WebM (VP9)
   con MP4 (H.264) de respaldo. Se salta con el botón, con un clic, con Escape o al terminar. Si el navegador
   no puede reproducirlo, la intro se cierra sola y la app sigue igual. */
let closeIntro = null;
function playIntro() {
  const w = $('intro'), v = $('intro-video'), bar = $('intro-bar');
  const outside = [$('app'), document.querySelector('.skip'), $('toasts'), $('search-dlg'), $('help-dlg')].filter(Boolean);
  const back = document.activeElement;
  w.hidden = false; w.classList.remove('out');
  outside.forEach((el) => { el.inert = true; });
  document.documentElement.classList.add('intro-on');
  try { localStorage.setItem('lemonbyte-intro', '1'); } catch { /* */ }
  const o = matchMedia('(max-aspect-ratio: 1/1)').matches ? 'v' : 'h';
  v.innerHTML = `<source src="intro/lemonbyte-intro-${o}.webm" type="video/webm"><source src="intro/lemonbyte-intro-${o}.mp4" type="video/mp4">`;
  let timer = 0;
  closeIntro = () => {
    if (!closeIntro) return;
    closeIntro = null; clearTimeout(timer);
    w.classList.add('out');
    outside.forEach((el) => { el.inert = false; });
    document.documentElement.classList.remove('intro-on');
    if (back && back !== document.body && document.contains(back)) back.focus({ preventScroll: true });
    setTimeout(maybeWelcome, 540);
    setTimeout(() => { if (closeIntro) return; w.hidden = true; v.pause(); v.innerHTML = ''; v.load(); bar.style.setProperty('--p', 0); }, 520);
  };
  v.ontimeupdate = () => bar.style.setProperty('--p', v.duration ? v.currentTime / v.duration : 0);
  v.onended = () => { timer = setTimeout(() => closeIntro && closeIntro(), 700); }; // el logo respira un instante
  v.lastElementChild.onerror = () => closeIntro && closeIntro(); // ningún formato se pudo cargar
  timer = setTimeout(() => closeIntro && closeIntro(), 15000);
  $('intro-skip').focus({ preventScroll: true, focusVisible: false }); // el anillo sale si se navega con teclado
  v.load();
  const p = v.play();
  if (p && p.catch) p.catch(() => closeIntro && closeIntro());
}
$('intro').addEventListener('click', () => closeIntro && closeIntro());
$('replay-intro').addEventListener('click', () => { closeDialog('help-dlg'); playIntro(); });

/*__PANTALLAS__*/

/* Gancho solo para las pruebas automáticas (?test): ejercicio en curso y estado. */
if (/[?&]test\b/.test(location.search)) window.__LEMONBYTE__ = { E, current: () => (L ? L.queue[L.i] : null), state: () => S, sound: Sound, reading: () => R, untranslated: () => I18N.missing() };

/* Arranque */
loadLocal();
themeUI();
setSync(false);
applyLang(true);
document.documentElement.classList.remove('i18n-wait');
{
  const start = Object.keys(HASH).find((k) => '#' + HASH[k] === location.hash) || 'home';
  if (location.hash === '#repaso' || location.hash === '#prueba') history.replaceState(null, '', '#inicio');
  render(start); show(start, { focus: false });
}
/* La bienvenida sale una vez (tras la intro, si la hay); en las pruebas automáticas solo con ?welcome. */
function maybeWelcome() {
  const q = location.search;
  if (PROFILE && !/[?&]welcome\b/.test(q)) return;
  if (/[?&]test\b/.test(q) && !/[?&]welcome\b/.test(q)) return;
  if (!$('welcome-dlg').hidden || view === 'lesson') return;
  openWelcome();
}
profileUI();
const welcomed = pref.get('lemonbyte-after-welcome', ''); // recarga tras guardar el nombre: se recomienda, no se vuelve a preguntar
if (welcomed) { pref.set('lemonbyte-after-welcome', ''); if (welcomed === 'saved') toast(`${I('check')}${tr('Perfil guardado en este navegador', 'Profile saved in this browser')}`); else if (welcomed === 'cleared') toast(`${I('eraser')}${tr('Perfil vaciado. Tu progreso sigue intacto.', 'Profile cleared. Your progress is untouched.')}`); else afterWelcome(welcomed); }
if (!$('intro').hidden) playIntro(); else if (!welcomed) maybeWelcome();
connect();
})();
