/* LemonByte · Lecturas, plan de estudio, copia del progreso e idioma de la interfaz (0.9.0).
   build.js mete este fichero dentro de ui.js, así que comparte su ámbito (S, E, I, $, tr, tx…). */

/* ═══ Lecturas ═══ */
const RKIND = {
  email: ['mail', 'Correo'],
  talk: ['message-circle', 'Conversación'],
  call: ['phone', 'Llamada'],
  post: ['megaphone', 'Publicación'],
  article: ['newspaper', 'Artículo'],
  report: ['clipboard-list', 'Informe'],
  policy: ['file-text', 'Norma interna'],
};
const readTags = (x) => `<span class="lv-tag">${x.level}</span><span class="kind-tag">${I(RKIND[x.kind][0])}${tx(RKIND[x.kind][1])}</span>`;
const minutes = (x) => Math.max(1, Math.round(x.p.reduce((n, [, t]) => n + t.split(' ').length, 0) / 110));
function readBadges(st) {
  if (!st.runs) return `<span class="flag">${tr('Sin leer', 'Not read')}</span>`;
  return `<span class="flag ${st.best >= E.USER_FLAG ? 'got-user' : ''}">${I(st.best >= E.USER_FLAG ? 'check' : 'refresh-cw')}${st.best} %</span>${st.ear ? `<span class="flag got-root">${I('ear')}${tr('De oído', 'By ear')}</span>` : ''}`;
}
function renderReads() {
  $('reads-list').innerHTML = LEVELS.map((Lv) => {
    const list = E.READS.filter((x) => x.level === Lv.id);
    return list.length ? `<section class="phase"><div class="phase-h"><span class="lp-k">${Lv.id}</span><h2>${esc(tx(Lv.name))}</h2></div><div class="labs reads">${list.map((x) => {
      const st = E.readState(S, x.id);
      return `<button type="button" class="lab press" data-read="${x.id}">
        <span class="lab-top"><span class="kind-tag">${I(RKIND[x.kind][0])}${tx(RKIND[x.kind][1])}</span><span class="lab-id">${minutes(x)} min</span></span>
        <h3 lang="en">${esc(x.t)}</h3><span class="lab-en"${esL()}>${esc(x.es)}</span><span class="flags">${readBadges(st)}</span></button>`;
    }).join('')}</div></section>` : '';
  }).join('');
}

/** Lectura abierta. Vive en memoria: si sales a medias y vuelves a abrirla, sigue donde estaba. */
let R = null;
const answered = () => R.ans.filter((a) => a !== null).length;
const finished = () => !!R && R.ans.every((a) => a !== null);
function startRead(id, ear) {
  stopReading();
  const x = E.READ_BY_ID[id];
  R = { x, ear: !!ear && canSpeak(), slow: false, ans: x.q.map(() => null), opts: x.q.map(([, o]) => E.shuffle(o)), segs: segments(x), at: 0, playing: false, token: 0, end: null };
}
function openRead(id, ear = false) {
  if (!R || R.x.id !== id || finished()) startRead(id, ear);
  renderReader();
  show('reader');
}
/** El texto en frases sueltas: así se resalta el párrafo que suena y Chrome no corta las lecturas largas. */
function segments(x) {
  return x.p.flatMap(([, t], pi) => t.split(/(?<=[.!?…]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/).map((s) => ({ pi, s })));
}
const speakers = (x) => [...new Set(x.p.map(([w]) => w).filter(Boolean))];
const hiddenText = () => R.ear && !finished();

function renderReader() {
  const { x } = R;
  $('rd-tags').innerHTML = readTags(x);
  $('h-reader').textContent = x.t;
  $('rd-es').textContent = x.es;
  if (LANG === 'en') $('rd-es').lang = 'es'; else $('rd-es').removeAttribute('lang');
  $('rd-audio').hidden = !canSpeak();
  $('rd-mode').hidden = !canSpeak();
  readerMode(); readerBody(); readerAudio();
  $('rd-gloss').innerHTML = x.gloss.map(([en, es]) => `<li><span class="ax-en" lang="en">${esc(en)}</span><span class="ax-es"${esL()}>${esc(es)}</span>${canSpeak() ? `<button class="speak sm-sp press" type="button" data-rsay="${esc(en)}" aria-label="${tr('Escuchar', 'Listen to')} «${esc(en)}»">${I('volume-2')}</button>` : ''}</li>`).join('');
  $('rd-qs').innerHTML = x.q.map((_, i) => `<article class="card rd-q" id="rd-q${i}" aria-labelledby="rd-qh${i}"></article>`).join('');
  x.q.forEach((_, i) => renderQ(i));
  renderEnd();
}
function readerMode() {
  $('rd-mode').querySelectorAll('[data-m]').forEach((b) => {
    b.setAttribute('aria-pressed', (b.dataset.m === 'ear') === R.ear);
    b.setAttribute('aria-disabled', b.dataset.m === 'ear' && !R.ear && answered() > 0);
  });
}
function readerBody() {
  const { x } = R, box = $('rd-body');
  if (hiddenText()) {
    box.innerHTML = `<div class="rd-hidden"><span class="rd-ear" aria-hidden="true">${I('ear')}</span><p><b>${tr('El texto está tapado', 'The text is hidden')}</b><br>${tr('Escúchalo entero, contesta y al final lo verás.', 'Listen to all of it, answer, and you will see it at the end.')}</p></div>`;
    return;
  }
  // Las pruebas de las preguntas ya contestadas se marcan en el texto
  const marks = x.q.filter((_, i) => R.ans[i] !== null).map(([, , ev]) => esc(ev));
  box.innerHTML = x.p.map(([w, t], pi) => {
    let html = esc(t);
    for (const m of marks) if (html.includes(m)) html = html.replace(m, () => `<mark>${m}</mark>`);
    return `<p class="rd-p${w ? ' talk' : ''}" data-p="${pi}" lang="en">${w ? `<b class="rd-who" data-w="${speakers(x).indexOf(w) % 3}">${esc(w)}</b>` : ''}<span>${html}</span></p>`;
  }).join('');
  markPlaying();
}
function markPlaying() {
  const pi = R.playing && R.segs[R.at] ? R.segs[R.at].pi : -1;
  $('rd-body').querySelectorAll('.rd-p').forEach((p) => p.classList.toggle('on', +p.dataset.p === pi));
}
function readerAudio() {
  const n = R.segs.length;
  $('rd-play').innerHTML = `${I(R.playing ? 'pause' : 'play')}<span>${R.playing ? tr('Parar', 'Stop') : R.at > 0 ? tr('Seguir escuchando', 'Keep listening') : tr('Escuchar todo', 'Listen to it all')}</span>`;
  $('rd-slow').setAttribute('aria-pressed', R.slow);
  $('rd-pos').textContent = R.playing || R.at > 0 ? tr(`Frase ${Math.min(R.at + 1, n)} de ${n}`, `Sentence ${Math.min(R.at + 1, n)} of ${n}`) : '';
}
/** Una voz por persona cuando el dispositivo tiene varias en inglés; si no, la misma con otro tono. */
function voiceFor(who) {
  const i = speakers(R.x).indexOf(who);
  if (i <= 0) return [voice, 1];
  const others = tts.getVoices().filter((v) => /^en(-|_)/i.test(v.lang) && v.localService !== false && (!voice || v.voiceURI !== voice.voiceURI));
  return others.length ? [others[(i - 1) % others.length], 1] : [voice, i % 2 ? 1.25 : 0.8];
}
function playSeg() {
  const seg = R.segs[R.at], token = ++R.token, me = R;
  if (!seg) { R.playing = false; R.at = 0; readerAudio(); markPlaying(); return; }
  const u = new SpeechSynthesisUtterance(seg.s), [v, pitch] = voiceFor(R.x.p[seg.pi][0]);
  u.lang = v ? v.lang : 'en-GB'; if (v) u.voice = v;
  u.pitch = pitch; u.rate = R.slow ? 0.7 : 0.95;
  u.onend = () => { if (R !== me || token !== R.token) return; R.at++; playSeg(); };
  u.onerror = () => { if (R !== me || token !== R.token) return; stopReading(); toast(`${I('volume-x')}${tr('Tu navegador no ha podido leerlo en voz alta', 'Your browser could not read it aloud')}`); };
  R.utter = u; // sin una referencia viva, Chrome puede recogerlo y no avisar del final
  readerAudio(); markPlaying();
  tts.speak(u);
}
function stopReading(leaving) {
  if (!R || !R.playing) return;
  R.playing = false; R.token++;
  try { tts.cancel(); } catch { /* */ }
  if (!leaving) { readerAudio(); markPlaying(); }
}
$('rd-play').addEventListener('click', () => {
  if (R.playing) return stopReading();
  try { tts.cancel(); R.playing = true; playSeg(); } catch { stopReading(); }
});
$('rd-slow').addEventListener('click', () => {
  R.slow = !R.slow;
  if (R.playing) { R.token++; tts.cancel(); playSeg(); } else readerAudio(); // la frase en curso vuelve a empezar a la nueva velocidad
});
$('rd-gloss').addEventListener('click', (e) => { const b = e.target.closest('[data-rsay]'); if (b) say(b.dataset.rsay); });
$('rd-back').addEventListener('click', () => go('reads'));
$('rd-mode').addEventListener('click', (e) => {
  const b = e.target.closest('[data-m]');
  if (!b) return;
  const ear = b.dataset.m === 'ear';
  if (ear === R.ear) return;
  if (ear && answered()) { toast(`${I('ear')}${tr('Ya has visto el texto: repite la lectura para hacerla de oído', 'You have seen the text: do the reading again to do it by ear')}`); return; }
  if (ear) stopReading();
  R.ear = ear;
  readerMode(); readerBody();
});

function renderQ(i) {
  const [q, [right], ev] = R.x.q[i], a = R.ans[i], done = a !== null;
  $('rd-q' + i).innerHTML = `<div class="ex-k">${tr('Pregunta', 'Question')} ${i + 1} ${tr('de', 'of')} ${R.x.q.length}</div><h2 id="rd-qh${i}" lang="en">${esc(q)}</h2>
    <div class="rd-opts" role="group" aria-labelledby="rd-qh${i}">${R.opts[i].map((o, k) => {
    const cls = !done ? '' : o === right ? ' right' : o === a ? ' wrong' : ' off';
    const note = !done ? '' : o === right ? tr(' (correcta)', ' (correct)') : o === a ? tr(' (tu respuesta, incorrecta)', ' (your answer, wrong)') : '';
    return `<button type="button" class="opt press${cls}" data-q="${i}" data-k="${k}" aria-disabled="${done}"><span class="key" aria-hidden="true">${done && o === right ? I('check') : done && o === a ? I('x') : 'ABC'[k]}</span><span lang="en">${esc(o)}</span>${note ? `<span class="sr">${note}</span>` : ''}</button>`;
  }).join('')}</div>${done ? `<p class="rd-ev">${I(a === right ? 'check' : 'info')}<span>${tr('Está en el texto', 'It is in the text')}: <q lang="en">${esc(ev)}</q></span></p>` : ''}`;
}
$('rd-qs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-q]');
  if (!b) return;
  const i = +b.dataset.q, k = +b.dataset.k;
  if (R.ans[i] !== null) return;
  const right = R.x.q[i][1][0], ok = R.opts[i][k] === right;
  R.ans[i] = R.opts[i][k];
  E.recordSkill(S, R.ear ? 'listen' : 'read', ok);
  if (ok) { Sound.ok(); xpPop(E.XP_OK, b); } else Sound.ko();
  if (finished()) endRead();
  renderQ(i);
  // El foco se queda en la opción elegida: con teclado se sigue con Tab a la pregunta siguiente
  $('rd-q' + i).querySelector(`[data-k="${k}"]`).focus({ preventScroll: true });
  $('rd-live').textContent = `${ok ? tr('Correcto', 'Correct') : `${tr('No. La respuesta es', 'No. The answer is')} «${right}»`}.${R.end ? ` ${endTitle()}.` : ''}`;
  readerMode();
  if (!hiddenText()) readerBody();
  renderEnd();
});
function endRead() {
  const t = today(), n = R.x.q.length, ok = R.x.q.filter(([, [right]], i) => R.ans[i] === right).length;
  const acc = Math.round((ok / n) * 100), res = E.scoreRead(S, R.x.id, acc, R.ear);
  const xp = ok * E.XP_OK + res.bonus;
  E.grantXp(S, xp, t);
  E.touchStreak(S, t);
  const nb = E.award(S, t, [], { hour: new Date().getHours(), read: true });
  persist();
  R.end = { ok, n, acc, xp, bonus: res.bonus, nb };
  if (acc === 100) Sound.root(); else if (acc >= E.USER_FLAG) Sound.flag();
  if (nb.length) setTimeout(Sound.badge, 700);
  renderChrome();
}
const endTitle = () => tr(`${R.end.ok} de ${R.end.n} bien`, `${R.end.ok} out of ${R.end.n} right`);
function renderEnd() {
  const box = $('rd-end');
  box.hidden = !R.end;
  if (!R.end) return;
  const { acc, xp, bonus, nb } = R.end, i = E.READS.indexOf(R.x), nx = E.READS[i + 1];
  const tip = R.ear ? (acc >= E.USER_FLAG ? tr('Y sin ver el texto. Ya lo tienes a la vista para repasarlo.', 'And without seeing the text. It is on show now, so you can go over it.') : tr('El texto ya está a la vista: léelo, busca lo marcado y vuelve a probar de oído.', 'The text is on show now: read it, find the marked parts and try again by ear.'))
    : acc >= E.USER_FLAG ? tr('Siguiente paso: hazla de oído, sin mirar el texto.', 'Next step: do it by ear, without looking at the text.') : tr('Mira en el texto lo que está marcado: ahí estaban las respuestas.', 'Look at the marked parts of the text: the answers were there.');
  box.innerHTML = `<div class="rd-end-h"><span class="trophy${acc >= E.USER_FLAG ? '' : ' meh'}" aria-hidden="true">${I(R.ear ? 'ear' : 'book-text')}</span><div><h2>${endTitle()}</h2><p>${tip}</p></div><span class="stat-chip xp">${I('zap')}<b>+${xp}</b><span class="sr"> XP</span></span></div>
    ${bonus ? `<p class="rd-bonus">${tr(`Incluye ${bonus} XP por hacerla sin fallos.`, `Includes ${bonus} XP for a perfect run.`)}</p>` : ''}<div class="new-badges">${badgesHtml(nb)}</div>
    <div class="pf-actions"><button type="button" class="btn press" data-again="${!R.ear && canSpeak() ? 'ear' : 'read'}">${!R.ear && canSpeak() ? `${I('ear')}${tr('Repetir de oído', 'Do it again by ear')}` : `${I('refresh-cw')}${tr('Repetir', 'Do it again')}`}</button>${nx ? `<button type="button" class="btn primary press" data-read="${nx.id}">${I('arrow-right')}${tr('Siguiente lectura', 'Next reading')}</button>` : `<button type="button" class="btn primary press" data-go="reads">${I('book-text')}${tr('Ver las lecturas', 'See the readings')}</button>`}</div>`;
}
$('rd-end').addEventListener('click', (e) => { const b = e.target.closest('[data-again]'); if (b) { startRead(R.x.id, b.dataset.again === 'ear'); renderReader(); show('reader'); } });

/* ═══ Tu plan ═══
   Calendario: Adapted from Pin UI (MIT, © Rachit Thakur), calendar card: el día grande, el mes debajo y un único
   cuadro de selección que se desliza de fecha en fecha. */
const dateOf = (d) => new Date(d + 'T12:00:00');
const longDay = (d) => dateOf(d).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = (d) => dateOf(d).toLocaleDateString(locale(), { day: 'numeric', month: 'long', ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) });
const cap = (s) => s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1);
const WD = () => tr('LMXJVSD', 'MTWTFSS').split('');
const wdName = (i) => dateOf(E.addDays('2024-01-01', i)).toLocaleDateString(locale(), { weekday: 'long' }); // 1-1-2024 fue lunes
const labsN = (n) => `${n} ${n === 1 ? 'lab' : 'labs'}`;
function planLine() {
  const p = E.studyPlan(S, today());
  if (!p) return tr('Ponte una fecha para terminar un nivel', 'Set a date to finish a level');
  if (p.status === 'done') return tr(`Nivel ${S.plan.target} terminado: elige el siguiente objetivo`, `Level ${S.plan.target} finished: choose your next goal`);
  if (p.status === 'late') return tr('La fecha de tu plan ya ha pasado: cámbiala', 'The date in your plan has passed: change it');
  const now = (p.by[today()] || []).length;
  return `${tr(`${S.plan.target} para el ${shortDay(S.plan.date)}`, `${S.plan.target} by ${shortDay(S.plan.date)}`)} · ${now ? tr(`hoy tocan ${labsN(now)}`, `${labsN(now)} today`) : tr(`quedan ${labsN(p.left)}`, `${labsN(p.left)} left`)}`;
}
let calYm = '', calSel = '';
function renderPlanView() {
  if (!calSel) { calSel = today(); calYm = calSel.slice(0, 7); }
  renderCal(); renderPlanSum(); fillPlanForm();
}
const calSelBox = document.createElement('span');
calSelBox.className = 'cal-sel'; calSelBox.setAttribute('aria-hidden', 'true');
function renderCal(focus) {
  const t = today(), days = E.monthView(S, t, calYm);
  const m = dateOf(calYm + '-01');
  $('cal-day').textContent = +calSel.slice(8);
  $('cal-m').textContent = cap(m.toLocaleDateString(locale(), { month: 'long', year: 'numeric' }));
  $('cal-wd').innerHTML = WD().map((d) => `<span>${d}</span>`).join('');
  $('cal-today').disabled = calSel === t && calYm === t.slice(0, 7);
  const grid = $('cal-grid'), inMonth = calSel.slice(0, 7) === calYm;
  const stop = inMonth ? calSel : calYm + '-01';
  grid.innerHTML = days.map((d) => {
    const bits = [d.labs.length && tr(`${labsN(d.labs.length)} por hacer`, `${labsN(d.labs.length)} to do`), d.due && tr(`${d.due} para repasar`, `${d.due} to review`), d.xp && `${d.xp} XP`, d.end && tr('fecha de tu plan', 'your target date')].filter(Boolean);
    return `<button type="button" class="cal-d${d.in ? '' : ' out'}${d.day === t ? ' today' : ''}${d.end ? ' end' : ''}" data-day="${d.day}" tabindex="${d.day === stop ? 0 : -1}" aria-pressed="${d.day === calSel}"${d.day === t ? ' aria-current="date"' : ''} aria-label="${cap(longDay(d.day))}${bits.length ? ': ' + bits.join(', ') : ''}"><b>${+d.day.slice(8)}</b><span class="cal-ms">${d.labs.length ? '<i class="cm todo"></i>' : ''}${d.due ? '<i class="cm due"></i>' : ''}${d.xp ? '<i class="cm xp"></i>' : ''}</span></button>`;
  }).join('');
  grid.prepend(calSelBox);
  placeSel();
  if (focus) { const b = grid.querySelector(`[data-day="${calSel}"]`); if (b) b.focus(); }
  renderDay(days.find((d) => d.day === calSel) || E.monthView(S, t, calSel.slice(0, 7)).find((d) => d.day === calSel));
}
function placeSel() {
  const b = $('cal-grid').querySelector(`[data-day="${calSel}"]`);
  calSelBox.hidden = !b;
  if (b && b.offsetWidth) {
    const first = !calSelBox.style.width; if (first) calSelBox.style.transition = 'none'; // la primera vez aparece en su sitio, sin viajar desde la esquina
    calSelBox.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`; calSelBox.style.width = b.offsetWidth + 'px'; calSelBox.style.height = b.offsetHeight + 'px';
    if (first) { void calSelBox.offsetWidth; calSelBox.style.transition = ''; }
  }
}
addEventListener('resize', () => { if (view === 'plan') placeSel(); });
function renderDay(d) {
  const t = today(), out = [];
  if (d.end) out.push(`<p class="cal-row">${I('target')}<span>${tr(`Fecha para terminar el nivel ${S.plan.target}`, `Date to finish level ${S.plan.target}`)}</span></p>`);
  if (d.labs.length) out.push(`<ul class="cal-labs">${d.labs.map((id) => { const u = E.UNIT_BY_ID[id], ok = E.canPlay(S, u); return `<li>${ok ? `<button type="button" class="cal-lab press" data-unit="${id}">${I(u.boss ? 'skull' : 'flask-conical')}<span><b>${esc(uName(u))}</b><small>${u.level} · ${tx(TIERS[u.tier].t)}</small></span>${I('chevron-right')}</button>` : `<span class="cal-lab off">${I('lock')}<span><b>${esc(uName(u))}</b><small>${u.level} · ${tr('se abre según avances', 'opens as you progress')}</small></span></span>`}</li>`; }).join('')}</ul>`);
  if (d.due) out.push(`<p class="cal-row">${I('refresh-cw')}<span>${tr(`${d.due} ${d.due === 1 ? 'expresión para repasar' : 'expresiones para repasar'}`, `${d.due} ${d.due === 1 ? 'expression' : 'expressions'} to review`)}</span>${d.day === t ? `<button type="button" class="btn sm press" data-go="review">${tr('Repasar', 'Review')}</button>` : ''}</p>`);
  if (d.xp) out.push(`<p class="cal-row">${I('zap')}<span>${tr(`${d.xp} XP ganados`, `${d.xp} XP earned`)}</span></p>`);
  if (!out.length) out.push(`<p class="cal-none">${d.day < t ? tr('Ese día no practicaste.', 'You did not practise that day.') : S.plan ? tr('Día libre: ni labs ni repasos.', 'Day off: no labs and no reviews.') : tr('Nada previsto. Guarda un plan y verás aquí qué toca cada día.', 'Nothing planned. Save a plan and you will see here what to do each day.')}</p>`);
  $('cal-detail').innerHTML = `<h3>${d.day === t ? `${tr('Hoy', 'Today')}, ${longDay(d.day)}` : cap(longDay(d.day))}</h3>${out.join('')}`;
}
function selectDay(day, focus) { calSel = day; calYm = day.slice(0, 7); renderCal(focus); }
$('cal-grid').addEventListener('click', (e) => { const b = e.target.closest('[data-day]'); if (b) selectDay(b.dataset.day, true); });
$('cal-grid').addEventListener('keydown', (e) => {
  const cur = e.target.closest('[data-day]'), step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (!cur || !(step || e.key === 'PageUp' || e.key === 'PageDown')) return;
  e.preventDefault();
  if (step) return selectDay(E.addDays(cur.dataset.day, step), true);
  turnMonth(e.key === 'PageUp' ? -1 : 1, true);
});
function turnMonth(n, focus) {
  const d = dateOf(calYm + '-01'); d.setMonth(d.getMonth() + n);
  const ym = E.dayOf(d).slice(0, 7), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  selectDay(ym === today().slice(0, 7) ? today() : `${ym}-${String(Math.min(+calSel.slice(8), last)).padStart(2, '0')}`, focus);
}
$('cal-prev').addEventListener('click', () => turnMonth(-1));
$('cal-next').addEventListener('click', () => turnMonth(1));
$('cal-today').addEventListener('click', () => { selectDay(today()); $('cal-grid').querySelector(`[data-day="${calSel}"]`).focus(); });

function renderPlanSum() {
  const p = E.studyPlan(S, today()), box = $('pl-sum');
  box.hidden = !p;
  if (!p) return;
  const st = { ok: ['ok', tr('Ritmo holgado', 'Comfortable pace')], tight: ['warn', tr('Ritmo exigente', 'Demanding pace')], hard: ['bad', tr('Poco realista', 'Unrealistic')], late: ['bad', tr('Fecha pasada', 'Date passed')], done: ['ok', tr('Conseguido', 'Done')] }[p.status];
  const target = `${S.plan.target} · ${tx(LEVELS.find((x) => x.id === S.plan.target).name)}`;
  const txt = p.status === 'done' ? tr('Has terminado todos los labs del plan. Elige el siguiente nivel cuando quieras.', 'You have finished all the labs in the plan. Choose the next level whenever you like.')
    : p.status === 'late' ? tr(`Te quedaban ${labsN(p.left)} y ya no hay días de estudio antes de la fecha.`, `You had ${labsN(p.left)} left and there are no study days before the date.`)
      : tr(`${labsN(p.left)} en ${p.sessions} ${p.sessions === 1 ? 'día' : 'días'} de estudio: como mucho ${p.max} por día.`, `${labsN(p.left)} over ${p.sessions} study ${p.sessions === 1 ? 'day' : 'days'}: at most ${p.max} per day.`);
  box.innerHTML = `<div class="pt-head"><h2>${esc(target)}</h2><span class="pl-st ${st[0]}">${st[1]}</span></div><p class="pl-when">${tr('Para el', 'By')} ${longDay(S.plan.date)}</p><p>${txt}</p>
    ${p.suggest ? `<p class="note">${I('info')}<span>${tr(`Con dos labs por día de estudio llegarías el ${shortDay(p.suggest)}.`, `At two labs per study day you would get there on ${shortDay(p.suggest)}.`)}</span></p>` : ''}
    <div class="cp-btns">${p.suggest ? `<button type="button" class="btn sm primary press" data-suggest="${p.suggest}">${I('calendar-check')}${tr('Usar esa fecha', 'Use that date')}</button>` : ''}${p.sessions && p.status !== 'done' ? `<button type="button" class="btn sm press" data-ics>${I('calendar-plus')}${tr('Llevar a mi calendario', 'Add to my calendar')}</button>` : ''}</div>`;
}
$('pl-sum').addEventListener('click', (e) => {
  const s = e.target.closest('[data-suggest]');
  if (s) { E.setPlan(S, today(), { ...S.plan, date: s.dataset.suggest }); planSaved(); return; }
  if (e.target.closest('[data-ics]')) {
    const ics = E.planIcs(S, today(), { summary: tr(`LemonByte: inglés ${S.plan.target}`, `LemonByte: ${S.plan.target} English`), description: tr('Tu sesión de inglés. Abre LemonByte y mira «Tu plan» para ver qué labs tocan.', 'Your English session. Open LemonByte and check “Your plan” to see which labs to do.') });
    download('lemonbyte-plan.ics', ics, 'text/calendar');
    toast(`${I('calendar-plus')}${tr('Fichero descargado: ábrelo con tu calendario', 'File downloaded: open it with your calendar')}`);
  }
});
/** El formulario solo se rellena si nadie lo está editando. */
function fillPlanForm(force) {
  const f = $('pl-form');
  if (!force && f.contains(document.activeElement) && f.querySelector('input')) return;
  const p = S.plan || { target: LEVELS[E.maxOpenLevel(S)].id, date: E.addDays(today(), 42), days: [0, 1, 2, 3, 4] };
  planChips(p.target, p.days);
  $('pl-date').value = p.date;
  $('pl-date').min = today(); $('pl-date').max = E.addDays(today(), 1095);
  $('pl-hours').value = S.goal ? S.goal.weekly : 5; hoursOut();
  $('pl-clear').disabled = !S.plan;
  $('pl-err').hidden = true;
}
function planChips(target, days) {
  $('pl-levels').innerHTML = LEVELS.map((x) => `<label class="chip"><input type="radio" name="pl-level" value="${x.id}"${x.id === target ? ' checked' : ''}><span title="${esc(tx(x.name))}">${x.id}</span></label>`).join('');
  $('pl-days').innerHTML = WD().map((d, i) => `<label class="chip"><input type="checkbox" name="pl-day" value="${i}" aria-label="${wdName(i)}"${days.includes(i) ? ' checked' : ''}><span aria-hidden="true">${d}</span></label>`).join('');
}
const planForm = () => ({ target: ($('pl-form').querySelector('[name=pl-level]:checked') || {}).value, date: $('pl-date').value, days: [...$('pl-form').querySelectorAll('[name=pl-day]:checked')].map((i) => +i.value) });
function planSaved() { persist(); renderCal(); renderPlanSum(); fillPlanForm(true); renderChrome(); }
$('pl-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const p = planForm(), err = $('pl-err');
  const bad = !p.days.length ? [tr('Marca al menos un día de estudio.', 'Tick at least one study day.'), $('pl-days').querySelector('input')]
    : !p.date || p.date < today() || p.date > E.addDays(today(), 1095) ? [tr('Elige una fecha entre hoy y dentro de tres años.', 'Choose a date between today and three years from now.'), $('pl-date')] : null;
  err.hidden = !bad;
  $('pl-date').toggleAttribute('aria-invalid', !!bad && bad[1] === $('pl-date'));
  if (bad) { err.textContent = bad[0]; bad[1].focus(); return; }
  E.setPlan(S, today(), p, Math.min(40, Math.max(1, Math.round(+$('pl-hours').value) || 5)));
  planSaved();
  toast(`${I('calendar-check')}${tr('Plan guardado', 'Plan saved')}`);
});
$('pl-clear').addEventListener('click', () => confirmDo({ title: tr('¿Quitar el plan?', 'Remove the plan?'), text: tr('Se borran el objetivo, la fecha y los días. Tu progreso no cambia.', 'The goal, the date and the days are deleted. Your progress does not change.'), ok: tr('Sí, quitar', 'Yes, remove it'), icon: 'trash-2' }, () => { E.setPlan(S, today(), null); planSaved(); $('pl-levels').querySelector('input').focus(); }));

/* ═══ Copia del progreso ═══ */
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const APP_VERSION = '__VERSION__';
const backupText = () => JSON.stringify(E.makeBackup(S, APP_VERSION, new Date().toISOString()), null, 1);
$('cp-save').addEventListener('click', () => { download(`lemonbyte-progreso-${today()}.json`, backupText(), 'application/json'); toast(`${I('download')}${tr('Copia descargada', 'Copy downloaded')}`); });
$('cp-copy').addEventListener('click', async () => {
  let ok = false;
  try { await navigator.clipboard.writeText(backupText()); ok = true; } catch { /* sin permiso */ }
  toast(ok ? `${I('copy')}${tr('Copia en el portapapeles: pégala en un fichero .json', 'Copied to the clipboard: paste it into a .json file')}` : `${I('x')}${tr('El navegador no deja copiar: usa «Descargar copia»', 'The browser does not allow copying: use “Download copy”')}`);
});
/** Zona para soltar un fichero. Adapted from Pin UI (MIT, © Rachit Thakur), dynamic drop zone: en reposo, una tarjeta con
 *  borde discontinuo; al arrastrar, los anillos se abren en túnel; al soltar, una píldora cuenta qué pasa y cómo acabó. */
function dropZone(host, { accept, active, texts, onFile }) {
  host.innerHTML = `<div class="dz" data-phase="idle"><button class="dz-card" type="button" aria-describedby="dz-h"><span class="dz-rings" aria-hidden="true">${[0, 1, 2, 3, 4].map((k) => `<i style="--k:${k}"></i>`).join('')}</span><span class="dz-ic" aria-hidden="true">${I('upload')}</span><span class="dz-txt"><b></b><small id="dz-h"></small></span></button>
    <p class="dz-pill" role="status" aria-live="polite"><span class="dz-st" aria-hidden="true"></span><span></span></p><input type="file" hidden accept="${accept}"></div>`;
  const z = host.firstElementChild, file = z.querySelector('input'), pill = z.querySelector('.dz-pill > span:last-child'), st = z.querySelector('.dz-st');
  let timer = 0, depth = 0, busy = false;
  const phase = (p) => { z.dataset.phase = p; const t = texts(); z.querySelector('.dz-txt b').textContent = p === 'over' ? t.over : t.idle; z.querySelector('.dz-txt small').textContent = t.hint; };
  phase('idle');
  const run = async (f) => {
    if (busy || !f) return;
    busy = true; clearTimeout(timer);
    pill.textContent = texts().reading; st.innerHTML = ''; phase('busy');
    const res = await onFile(f);
    timer = setTimeout(() => {
      st.innerHTML = I(res.ok ? 'check' : 'x'); pill.textContent = res.text; phase(res.ok ? 'done' : 'fail');
      timer = setTimeout(() => { busy = false; pill.textContent = ''; phase('idle'); if (res.after) res.after(); }, res.ok ? 900 : 3600);
    }, reduce.matches ? 0 : 380);
  };
  z.querySelector('.dz-card').addEventListener('click', () => { if (!busy) file.click(); });
  file.addEventListener('change', () => { run(file.files[0]); file.value = ''; });
  const files = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  document.addEventListener('dragenter', (e) => { if (!files(e)) return; e.preventDefault(); depth++; if (active() && !busy) phase('over'); });
  document.addEventListener('dragover', (e) => { if (files(e)) e.preventDefault(); }); // soltar fuera de la zona no saca de la página
  document.addEventListener('dragleave', (e) => { if (files(e) && --depth <= 0) { depth = 0; if (!busy) phase('idle'); } });
  document.addEventListener('drop', (e) => { if (!files(e)) return; e.preventDefault(); depth = 0; if (active() && e.dataTransfer.files[0]) run(e.dataTransfer.files[0]); else if (!busy) phase('idle'); });
  return () => { if (!busy) phase('idle'); };
}
let incoming = null, undoState = null;
const cpWhy = (why) => ({
  big: tr('Pesa más de 1 MB: no es una copia de LemonByte', 'It is over 1 MB: not a LemonByte copy'),
  json: tr('No es un fichero JSON válido', 'It is not a valid JSON file'),
  other: tr('No es una copia de LemonByte', 'It is not a LemonByte copy'),
  empty: tr('La copia no tiene progreso', 'The copy has no progress in it'),
}[why]);
const refreshDrop = dropZone($('cp-drop'), {
  accept: '.json,application/json', active: () => view === 'profile' && !document.querySelector('.dlg-wrap:not([hidden])'),
  texts: () => ({ idle: tr('Suelta o elige una copia', 'Drop or choose a copy'), over: tr('Suéltala: se lee aquí mismo', 'Let go: it is read right here'), hint: tr('.json · hasta 1 MB · no sale de tu equipo', '.json · up to 1 MB · never leaves your device'), reading: tr('Leyendo la copia', 'Reading the copy') }),
  onFile: async (f) => {
    let r;
    try { r = f.size > 1048576 ? { ok: false, why: 'big' } : E.readBackup(await f.text()); } catch { r = { ok: false, why: 'json' }; }
    if (!r.ok) return { ok: false, text: cpWhy(r.why) };
    return { ok: true, text: tr('Copia leída', 'Copy read'), after: () => /* no «then»: await lo tomaría por una promesa */ { incoming = r; undoState = null; renderCopy(true); } };
  },
});
function copyRow(k, a, b) { return `<tr><th scope="row">${k}</th><td>${a}</td><td>${b}</td></tr>`; }
/** Antes de tocar nada se compara lo que hay con lo que trae la copia. */
function renderCopy(focus) {
  const box = $('cp-prev');
  box.hidden = !incoming && !undoState;
  if (undoState) {
    box.innerHTML = `<p class="cp-done">${I('check')}<span>${tr('Copia aplicada.', 'Copy applied.')}</span></p><div class="cp-btns"><button type="button" class="btn sm press" data-cp="undo">${I('undo-2')}${tr('Deshacer', 'Undo')}</button><button type="button" class="btn sm press" data-cp="close">${tr('Cerrar', 'Close')}</button></div>`;
  } else if (incoming) {
    const a = E.summary(S, today()), b = E.summary(incoming.state, today());
    box.innerHTML = `<h3>${incoming.when ? tr(`Copia del ${shortDay(incoming.when)}`, `Copy from ${shortDay(incoming.when)}`) : tr('Copia leída', 'Copy read')}</h3>
      <table class="cp-tab"><thead><tr><td></td><th scope="col">${tr('Aquí', 'Here')}</th><th scope="col">${tr('Copia', 'Copy')}</th></tr></thead><tbody>${copyRow('XP', a.xp, b.xp)}${copyRow('User flags', a.users, b.users)}${copyRow('Root flags', a.roots, b.roots)}${copyRow(tr('Expresiones', 'Expressions'), a.seen, b.seen)}${copyRow(tr('Insignias', 'Badges'), a.badges, b.badges)}</tbody></table>
      <p>${tr('<b>Combinar</b> se queda con lo mejor de los dos. <b>Sustituir</b> deja solo lo de la copia.', '<b>Merge</b> keeps the best of both. <b>Replace</b> leaves only what is in the copy.')}</p>
      <div class="cp-btns"><button type="button" class="btn sm primary press" data-cp="merge">${I('layers')}${tr('Combinar', 'Merge')}</button><button type="button" class="btn sm press" data-cp="replace">${tr('Sustituir', 'Replace')}</button><button type="button" class="btn sm press" data-cp="close">${tr('Cancelar', 'Cancel')}</button></div>`;
  }
  if (focus && !box.hidden) box.querySelector('button').focus();
}
$('cp-prev').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cp]');
  if (!b) return;
  const act = b.dataset.cp;
  if (act === 'merge' || act === 'replace') {
    undoState = JSON.stringify(S);
    S = act === 'merge' ? E.mergeProgress(S, incoming.state) : incoming.state;
    incoming = null;
  } else if (act === 'undo') { S = E.sanitize(JSON.parse(undoState)); undoState = null; } else { incoming = null; undoState = null; }
  if (act !== 'close') { R = null; viewLevel = null; planSeen = null; persist(); render('profile'); toast(`${I('check')}${act === 'undo' ? tr('Todo como estaba', 'Back to how it was') : tr('Progreso actualizado', 'Progress updated')}`); }
  renderCopy(act === 'merge' || act === 'replace');
  if (box0()) $('cp-save').focus();
});
const box0 = () => $('cp-prev').hidden;

/* ═══ Idioma de la interfaz ═══ */
function langUI() {
  const label = tr('Idioma: español. Cambiar a inglés', 'Language: English. Switch to Spanish');
  $('lang').dataset.on = LANG;
  for (const id of ['lang', 'lang-m']) { $(id).setAttribute('aria-label', label); }
  $('lang').title = tr('Switch to English', 'Cambiar a español');
  $('lang-m').querySelector('span').textContent = tr('English', 'Español');
}
/** Repinta todo en el idioma actual. En un ejercicio a medias se conserva lo escrito y no se vuelve a leer en voz alta. */
function applyLang(first) {
  document.documentElement.lang = LANG;
  I18N.apply(LANG);
  langUI(); fillHelp(); fillRoles(); profileUI(); sideState(); soundUI(); setSync(synced); refreshDrop();
  fillAccents(); markAccent();
  if (first) return;
  document.title = `${tx(TITLE[view])} · LemonByte`;
  renderCopy();
  if (view === 'lesson' && L) {
    $('l-name').textContent = lessonName(L); $('l-tier').textContent = lessonTier(L);
    setProgress();
    if (!L.answered) {
      const typed = $('typein') && $('typein').value, tray = $('tray') && [...$('tray').children].map((c) => c.textContent);
      renderEx({ quiet: true });
      if (typed) { $('typein').value = typed; $('check').disabled = !typed.trim(); }
      if (tray) for (const w of tray) { const t = [...$('bank').querySelectorAll('.tile')].find((x) => !x.disabled && x.textContent === w); if (t) t.click(); }
    }
  } else if (view === 'done' && paintDone) { renderChrome(); paintDone(); }
  else if (view === 'reader') { renderChrome(); renderReader(); }
  else render();
  if (view === 'plan') { const f = planForm(); planChips(f.target, f.days); }
  moveNavPill();
}
function setLang(l) {
  LANG = l === 'en' ? 'en' : 'es';
  pref.set('lemonbyte-lang', LANG);
  applyLang(false);
}
for (const id of ['lang', 'lang-m']) $(id).addEventListener('click', () => { setLang(LANG === 'en' ? 'es' : 'en'); closeMore(); });

/* ═══ Inglés para el trabajo ═══ */
const WORK = ENG.personalize(window.LEMONBYTE_WORK, NAME);
const WTABS = {
  interview: ['message-circle', 'Entrevista'],
  phrases: ['volume-2', 'Frases útiles'],
  emails: ['mail', 'Correos'],
  cv: ['file-text', 'Currículum'],
};
let wTab = 'interview', wQ = null, wShown = false;
const sayBtn = (text) => (canSpeak() ? `<button class="speak sm-sp press" type="button" data-wsay="${esc(text)}" aria-label="${tr('Escuchar', 'Listen to')} «${esc(text.length > 60 ? text.slice(0, 57) + '…' : text)}»">${I('volume-2')}</button>` : '');

/** Grabadora: el audio se queda en la memoria de esta página. Ni se guarda ni se envía, y al salir de «Trabajo» se borra. */
const Mic = { can: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder), takes: new Map(), on: null, src: null, ctx: null, asking: false, visit: 0 };
const MIC_MAX = 120; // segundos
const micHtml = (id) => (Mic.can ? `<span class="mic" data-mic="${id}"></span>` : '');
function paintMic(id) {
  const el = document.querySelector(`[data-mic="${id}"]`);
  if (!el) return;
  const rec = Mic.on && Mic.on.id === id, has = Mic.takes.has(id), had = el.contains(document.activeElement) && document.activeElement.dataset.do;
  el.innerHTML = `<button type="button" class="btn sm press${rec ? ' rec' : ''}" data-do="rec">${I(rec ? 'square' : 'mic')}<span>${rec ? tr('Parar', 'Stop') : has ? tr('Otra vez', 'Again') : tr('Grabarme', 'Record me')}</span></button>${rec ? `<span class="mic-t" aria-hidden="true">${clock(Mic.on.secs)}</span>` : has ? `<button type="button" class="btn sm press" data-do="mine">${I('play')}<span>${tr('Oírme', 'Hear me')}</span></button>` : ''}`;
  if (had) (el.querySelector(`[data-do="${had}"]`) || el.querySelector('button')).focus();
}
function stopMine() { if (Mic.src) { try { Mic.src.stop(); } catch { /* ya había terminado */ } Mic.src = null; } }
async function record(id) {
  if (Mic.asking) return;
  if (Mic.on) { const same = Mic.on.id === id; Mic.on.stop(); if (same) return; }
  hush(); stopMine();
  const visit = Mic.visit;
  let stream;
  Mic.asking = true;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast(`${I('x')}${tr('Sin permiso para usar el micrófono', 'No permission to use the microphone')}`); return; } finally { Mic.asking = false; }
  // Si mientras el navegador pedía permiso te has ido a otra parte, el micrófono no se queda abierto
  if (visit !== Mic.visit || !document.querySelector(`[data-mic="${id}"]`)) { stream.getTracks().forEach((t) => t.stop()); return; }
  const mr = new MediaRecorder(stream), chunks = [], me = { id, secs: 0 };
  const tick = setInterval(() => { me.secs++; const t = document.querySelector(`[data-mic="${id}"] .mic-t`); if (t) t.textContent = clock(me.secs); if (me.secs >= MIC_MAX) me.stop(); }, 1000);
  me.stop = () => { if (mr.state !== 'inactive') mr.stop(); };
  mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  mr.onstop = async () => {
    clearInterval(tick); stream.getTracks().forEach((t) => t.stop());
    if (Mic.on === me) Mic.on = null;
    if (visit === Mic.visit) {
      try {
        Mic.ctx = Mic.ctx || new (window.AudioContext || window.webkitAudioContext)();
        const take = await Mic.ctx.decodeAudioData(await new Blob(chunks, { type: mr.mimeType }).arrayBuffer());
        if (visit === Mic.visit) Mic.takes.set(id, take);
      } catch { toast(`${I('x')}${tr('No se ha podido grabar', 'It could not be recorded')}`); }
    }
    paintMic(id);
  };
  Mic.on = me; mr.start(); paintMic(id);
}
function playMine(id) {
  hush(); stopMine();
  Mic.ctx.resume();
  Mic.src = Mic.ctx.createBufferSource(); Mic.src.buffer = Mic.takes.get(id); Mic.src.connect(Mic.ctx.destination); Mic.src.start();
}
/** Al salir de «Trabajo»: el micrófono se apaga y las grabaciones se olvidan. */
function closeMic() { Mic.visit++; if (Mic.on) Mic.on.stop(); stopMine(); Mic.takes.clear(); }

const pairs = (rows) => `<ul class="ax-words">${rows.map(([en, es]) => `<li><span class="ax-en" lang="en">${esc(en)}</span><span class="ax-es"${esL()}>${esc(es)}</span>${sayBtn(en)}</li>`).join('')}</ul>`;
function renderWork() {
  $('wk-tabs').innerHTML = Object.entries(WTABS).map(([k, [ic, t]]) => `<button type="button" class="press" data-wtab="${k}" aria-pressed="${k === wTab}">${I(ic)}<span>${tx(t)}</span></button>`).join('');
  const box = $('wk-body');
  if (wTab === 'interview') {
    box.innerHTML = wQ === null ? interviewList() : interviewCard(wQ);
  } else if (wTab === 'phrases') {
    box.innerHTML = `<div class="wk-cats">${WORK.phrases.map((c, ci) => `<article class="card"><h2>${I(c.icon)}<span>${esc(uName(c))}</span></h2><ul class="wk-ph">${c.items.map(([en, es], i) => `<li><div><b lang="en">${esc(en)}</b><small${esL()}>${esc(es)}</small></div><span class="wk-act">${sayBtn(en)}${micHtml(`p${ci}-${i}`)}</span></li>`).join('')}</ul></article>`).join('')}</div>`;
  } else if (wTab === 'emails') {
    box.innerHTML = `<div class="wk-cats">${WORK.emails.map((m, i) => `<article class="card wk-mail"><h2>${I('mail')}<span>${esc(uName(m))}</span></h2><p class="wk-text" lang="en">${esc(m.text)}</p><p class="note">${I('lightbulb')}<span${esL()}>${esc(m.notes)}</span></p><div class="cp-btns"><button type="button" class="btn sm press" data-wcopy="${i}">${I('copy')}<span>${tr('Copiar', 'Copy')}</span></button></div></article>`).join('')}</div>`;
  } else {
    const cv = WORK.cv;
    box.innerHTML = `<div class="wk-cats"><article class="card"><h2>${I('list-checks')}<span>${tr('Apartados', 'Sections')}</span></h2>${pairs(cv.sections)}</article>
      <article class="card"><h2>${I('gauge')}<span>${tr('Tu nivel de idiomas', 'Your language level')}</span></h2>${pairs(cv.levels)}</article>
      <article class="card"><h2>${I('zap')}<span>${tr('Verbos para tus logros', 'Verbs for your achievements')}</span></h2>${pairs(cv.verbs)}</article>
      <article class="card"><h2>${I('lightbulb')}<span>${tr('Consejos', 'Tips')}</span></h2><ul class="wk-tips"${esL()}>${cv.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></article></div>`;
  }
  box.querySelectorAll('[data-mic]').forEach((m) => paintMic(m.dataset.mic));
}
function interviewList() {
  const done = WORK.interview.filter((_, i) => E.workState(S, i).ok).length;
  return `<p class="wk-sum">${tr(`${done} de ${WORK.interview.length} preguntas que ya te salen.`, `${done} of ${WORK.interview.length} questions you can already answer.`)}</p><div class="labs">${WORK.interview.map((q, i) => {
    const st = E.workState(S, i);
    return `<button type="button" class="lab press" data-wq="${i}"><span class="lab-top"><span class="lab-id">${tr('Pregunta', 'Question')} ${i + 1}</span>${st.ok ? `<span class="flag got-user">${I('check')}${tr('Me sale', 'Got it')}</span>` : st.n ? `<span class="flag">${I('refresh-cw')}${tr('A repetir', 'Again')}</span>` : ''}</span><h3 lang="en">${esc(q.q)}</h3><span class="lab-en"${esL()}>${esc(q.es)}</span></button>`;
  }).join('')}</div>`;
}
function interviewCard(i) {
  const q = WORK.interview[i];
  return `<article class="card wk-iv"><div class="wk-iv-top"><button type="button" class="btn sm press" data-wback>${I('chevron-left')}<span>${tr('Preguntas', 'Questions')}</span></button><span class="l-count">${i + 1}/${WORK.interview.length}</span></div>
    <div class="wk-q"><h2 id="wk-q" tabindex="-1" lang="en">${esc(q.q)}</h2>${sayBtn(q.q)}</div><p class="wk-es"${esL()}>${esc(q.es)}</p>
    <p class="note">${I('lightbulb')}<span${esL()}>${esc(q.tip)}</span></p>
    <div class="wk-step"><p><b>${tr('Contesta en voz alta.', 'Answer out loud.')}</b> ${Mic.can ? tr('Si te grabas, el audio se queda en esta página y se borra al salir.', 'If you record yourself, the audio stays on this page and is deleted when you leave.') : tr('Este navegador no permite grabar: hazlo sin grabarte.', 'This browser cannot record: do it without recording.')}</p>${micHtml('q' + i)}</div>
    ${wShown ? `<div class="wk-model"><div class="wk-q"><h3>${tr('Una respuesta posible', 'One possible answer')}</h3>${sayBtn(q.a)}</div><p lang="en">${esc(q.a)}</p><p class="wk-es"${esL()}>${esc(q.aEs)}</p>
      <div class="pf-actions"><button type="button" class="btn press" data-wrate="0">${I('refresh-cw')}${tr('La repetiré', 'I will repeat it')}</button><button type="button" class="btn primary press" data-wrate="1">${I('check')}${tr('Me ha salido', 'I did it')}</button></div></div>`
    : `<button type="button" class="btn primary press wk-show" data-wshow>${I('eye')}${tr('Comparar con una respuesta', 'Compare with an answer')}</button>`}</article>`;
}
$('wk-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-wtab]');
  if (!b) return;
  if (Mic.on) Mic.on.stop();
  hush(); wTab = b.dataset.wtab; wQ = null; renderWork();
  $('wk-tabs').querySelector(`[data-wtab="${wTab}"]`).focus();
});
function openQ(i) { if (Mic.on) Mic.on.stop(); hush(); stopMine(); wQ = i; wShown = false; renderWork(); $('wk-q').focus({ preventScroll: true }); $('wk-body').scrollIntoView({ block: 'start' }); }
$('wk-body').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.wsay) return say(d.wsay);
  if (d.do) { const id = b.closest('[data-mic]').dataset.mic; return d.do === 'rec' ? record(id) : playMine(id); }
  if (d.wq) return openQ(+d.wq);
  if ('wback' in d) { const i = wQ; if (Mic.on) Mic.on.stop(); hush(); wQ = null; renderWork(); $('wk-body').querySelector(`[data-wq="${i}"]`).focus(); return; }
  if ('wshow' in d) { wShown = true; renderWork(); $('wk-body').querySelector('.wk-model button').focus({ preventScroll: true }); return; }
  if (d.wrate) {
    const xp = E.scoreWork(S, wQ, d.wrate === '1'), t = today();
    E.recordSkill(S, 'speak', d.wrate === '1');
    if (xp) { E.grantXp(S, xp, t); xpPop(xp, b); Sound.ok(); }
    E.touchStreak(S, t);
    const nb = E.award(S, t, [], {});
    nb.forEach((x) => toast(`${I(x.icon)}${tr('Nueva insignia', 'New badge')}: ${esc(bName(x))}`, 'zest'));
    persist(); renderChrome();
    openQ((wQ + 1) % WORK.interview.length);
    return;
  }
  if (d.wcopy) {
    let ok = false;
    try { await navigator.clipboard.writeText(WORK.emails[+d.wcopy].text); ok = true; } catch { /* sin permiso */ }
    toast(ok ? `${I('copy')}${tr('Correo copiado', 'Email copied')}` : `${I('x')}${tr('El navegador no deja copiar: selecciónalo a mano', 'The browser does not allow copying: select it by hand')}`);
  }
});
