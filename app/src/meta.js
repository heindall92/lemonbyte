
/* ═══ Mi meta (0.10.0) ═══
   Traída de la versión local del autor: horas de estudio, nivel estimado, ritmo, destrezas y examen oficial. El objetivo y
   la fecha son los de «Tu plan», para que solo haya una meta. Los cálculos están en engine.js (goalReport y compañía). */
const SKILL_UI = {
  listen: ['headphones', 'Comprensión auditiva', 'Listening', 'Haz labs de tipo Oído y lecturas en «Solo escuchar».', 'Do Listening labs and readings in “Listen only”.', 'reads'],
  read: ['book-open-text', 'Comprensión lectora', 'Reading', 'Haz una lectura cada semana y busca en el texto la prueba de cada respuesta.', 'Do one reading a week and find the evidence for each answer in the text.', 'reads'],
  grammar: ['blocks', 'Gramática', 'Grammar', 'Lee la chuleta del Anexo y haz labs de tipo Frases.', 'Read the notes in the Annex and do Sentences labs.', 'annex'],
  vocab: ['book-a', 'Vocabulario', 'Vocabulary', 'Repasa todos los días: cinco minutos diarios rinden más que una hora el domingo.', 'Review every day: five minutes a day beats an hour on Sunday.', 'labs'],
  write: ['notebook-pen', 'Expresión escrita', 'Writing', 'Haz labs de Escritura y adapta los correos de «Trabajo».', 'Do Writing labs and adapt the emails in “Work”.', 'work'],
  speak: ['mic', 'Expresión oral', 'Speaking', 'Contesta en voz alta las preguntas de entrevista, grábate y compara.', 'Answer the interview questions out loud, record yourself and compare.', 'work'],
};
const skName = (id) => tr(SKILL_UI[id][1], SKILL_UI[id][2]);
const fmtH = (x) => (Math.round(x * 10) / 10).toLocaleString(locale(), { maximumFractionDigits: 1 });
const perDay = (h) => Math.round((h * 60) / 7);
const span = (days) => { const d = Math.abs(days), n = d < 14 ? d : d < 60 ? Math.round(d / 7) : Math.round(d / 30.4); return d < 14 ? tr(`${n} ${n === 1 ? 'día' : 'días'}`, `${n} ${n === 1 ? 'day' : 'days'}`) : d < 60 ? tr(`${n} semanas`, `${n} weeks`) : tr(`${n} meses`, `${n} months`); };
const GOAL_ST = {
  done: ['trophy', 'ok', 'Has llegado a tu nivel objetivo', 'You have reached your target level'],
  ahead: ['trending-up', 'ok', 'Vas por delante', 'You are ahead'],
  ontrack: ['circle-check', 'ok', 'Vas en tiempo', 'You are on track'],
  behind: ['trending-down', 'bad', 'Necesitas más horas', 'You need more hours'],
  late: ['hourglass', 'bad', 'El plazo ha terminado', 'Your deadline has passed'],
};
function goalText(r) {
  const g = r.goal, plan = r.enough ? '' : tr(' (son las que te has propuesto; a partir del séptimo día se mira lo que estudias de verdad)', ' (what you set yourself; from day seven it looks at what you really study)');
  if (r.status === 'done') return tr('Has superado todos los labs del nivel y le has dedicado las horas. Elige el siguiente objetivo cuando quieras.', 'You have cleared every lab in the level and put in the hours. Choose your next goal whenever you like.');
  if (r.status === 'late') return tr(`La fecha era el ${shortDay(g.date)} y faltan unas ${Math.ceil(r.need)} horas. Pon una fecha nueva.`, `The date was ${shortDay(g.date)} and about ${Math.ceil(r.need)} hours are left. Set a new date.`);
  const both = tr(`Necesitas ${fmtH(r.required)} h por semana y estudias ${fmtH(r.basis)} h${plan}.`, `You need ${fmtH(r.required)} h a week and you study ${fmtH(r.basis)} h${plan}.`);
  if (r.status === 'ahead') return `${both} ${tr(`A este ritmo llegarías hacia el ${shortDay(r.finish)}, ${span(E.diffDays(r.finish, g.date))} antes.`, `At this pace you would get there around ${shortDay(r.finish)}, ${span(E.diffDays(r.finish, g.date))} early.`)}`;
  if (r.status === 'ontrack') return `${both} ${tr(`Sigue así para llegar el ${shortDay(g.date)}.`, `Keep it up to get there by ${shortDay(g.date)}.`)}`;
  return `${both} ${tr(`Añade unas ${fmtH(r.extra)} h por semana, unos ${perDay(r.extra)} minutos más al día.`, `Add about ${fmtH(r.extra)} h a week, some ${perDay(r.extra)} more minutes a day.`)}${r.hard ? ` ${tr('Más de 25 horas por semana cuesta mantenerlas: es mejor alargar la fecha.', 'More than 25 hours a week is hard to keep up: a later date is better.')}` : ''}`;
}
const goalHead = (t, small) => `<div class="pt-head"><h2>${t}</h2>${small ? `<small>${small}</small>` : ''}</div>`;
function scaleCard(r) {
  const max = E.CEFR_HOURS.C2, x = (h) => `${((h / max) * 100).toFixed(2)}%`, c = r.cur, tgt = r.goal && r.goal.target;
  const where = c.next ? tr(`<b>${c.cefr}</b> · llevas el ${Math.floor(c.frac * 100)} % del camino hacia ${c.next}.`, `<b>${c.cefr}</b> · you are ${Math.floor(c.frac * 100)}% of the way to ${c.next}.`) : `<b>${c.cefr}</b>`;
  return `<article class="card gl-scale">${goalHead(tr('Tu nivel estimado', 'Your estimated level'), tr(`${Math.round(r.pos)} de ${max} horas de la escala`, `${Math.round(r.pos)} of ${max} hours on the scale`))}<p>${where}</p>
    <div class="gs" role="img" aria-label="${tr(`Escala de A0 a C2: estás en ${c.cefr}`, `Scale from A0 to C2: you are at ${c.cefr}`)}${tgt ? tr(` y tu objetivo es ${tgt}`, ` and your goal is ${tgt}`) : ''}"><div class="gs-ticks">${E.CEFR.slice(1).map((k) => `<b class="${k === tgt ? 'tg' : ''}" style="left:${x(E.CEFR_HOURS[k])}">${k}</b>`).join('')}</div><div class="gs-track"><i style="width:${x(r.pos)}"></i><span class="gs-me" style="left:${x(r.pos)}"></span></div></div>
    ${S.placed ? '' : `<p class="note">${I('gauge')}<span>${tr('¿Ya sabías inglés? Haz la prueba de nivel y la estimación empezará desde ahí.', 'Did you already know some English? Take the placement test and the estimate will start from there.')} <button type="button" class="linkish" data-go="placement">${tr('Hacer la prueba', 'Take the test')}</button></span></p>`}</article>`;
}
function weekCard(r) {
  const weeks = E.weekHours(S, today(), 8), req = r.goal ? r.required : 0, top = Math.max(req, 1, ...weeks.map((w) => w.hours)), now = weeks[7].hours, last = weeks[6];
  const short = (d) => `${d.slice(8)}/${d.slice(5, 7)}`;
  const msg = !r.goal || E.addDays(last.from, 6) < r.goal.start ? '' : last.hours >= req * 0.9 ? tr(`La semana pasada estudiaste ${fmtH(last.hours)} h: cumpliste. `, `Last week you studied ${fmtH(last.hours)} h: you made it. `) : tr(`La semana pasada estudiaste ${fmtH(last.hours)} h de ${fmtH(req)}. `, `Last week you studied ${fmtH(last.hours)} h of ${fmtH(req)}. `);
  return `<article class="card gl-week">${goalHead(tr('Seguimiento semanal', 'Week by week'), r.goal ? tr(`esta semana: ${fmtH(now)} de ${fmtH(req)} h`, `this week: ${fmtH(now)} of ${fmtH(req)} h`) : '')}
    <p>${msg}${tr(`Has estudiado ${r.days} de los últimos 28 días.`, `You have studied on ${r.days} of the last 28 days.`)}</p>
    ${weeks.some((w) => w.hours) ? `<div class="gw" role="img" aria-label="${tr('Horas por semana, de la más antigua a la actual: ', 'Hours a week, oldest to current: ')}${weeks.map((w) => fmtH(w.hours)).join('; ')}">${req ? `<span class="gw-line" style="--y:${(req / top).toFixed(3)}"><em>${tr(`${fmtH(req)} h necesarias`, `${fmtH(req)} h needed`)}</em></span>` : ''}${weeks.map((w) => `<div><span class="gw-c"><i class="${!w.hours ? '' : w.hours >= req * 0.9 ? 'met' : w.now ? 'now' : 'low'}" style="--h:${(w.hours / top).toFixed(3)}" title="${fmtH(w.hours)} h"></i></span><small>${w.now ? tr('Esta', 'Now') : short(w.from)}</small></div>`).join('')}</div>` : ''}
    <form class="gl-off" id="gl-off"><label for="gl-min">${tr('¿Has estudiado fuera de aquí (clases, libros, series en inglés)? Apúntalo:', 'Have you studied elsewhere (classes, books, series in English)? Write it down:')}</label><div><input class="type-in" id="gl-min" type="number" inputmode="numeric" min="5" max="600" step="5" value="30"><span>${tr('minutos hoy', 'minutes today')}</span><button type="submit" class="btn sm press">${I('plus')}${tr('Añadir', 'Add')}</button></div></form>
    <p class="gl-small">${S.off[today()] ? tr(`Hoy llevas ${S.off[today()]} minutos apuntados. `, `You have written down ${S.off[today()]} minutes today. `) : ''}${tr('El tiempo en labs, lecturas y «Trabajo» se cuenta solo mientras lo usas.', 'Time in labs, readings and “Work” is counted automatically while you use them.')}</p></article>`;
}
function metricsCard(r, m) {
  const box = ([k, v, d]) => `<div><dt>${k}</dt><dd>${v === null ? '—' : v}</dd><dd class="d">${d}</dd></div>`;
  return `<article class="card">${goalHead(tr('Cómo aprendes', 'How you learn'))}<dl class="gl-met">${[
    [tr('Acierto', 'Accuracy'), m.accuracy === null ? null : `${m.accuracy} %`, m.accuracy === null ? tr('aparece con 20 respuestas', 'shows up after 20 answers') : tr('a la primera', 'first time')],
    [tr('Constancia', 'Consistency'), `${Math.round((r.days / 28) * 100)} %`, tr(`${r.days} de 28 días con estudio`, `${r.days} of 28 days with study`)],
    [tr('Retención', 'Retention'), m.retention === null ? null : `${m.retention} %`, tr('expresiones en la caja 3 o más', 'expressions in box 3 or higher')],
    [tr('Por afianzar', 'Still shaky'), m.shaky, tr(`de ${m.seen} expresiones vistas`, `of ${m.seen} expressions seen`)],
    [tr('Velocidad', 'Speed'), r.measured ? `${Math.round(100 / r.ratio)} %` : null, r.measured ? tr('de la velocidad media', 'of the average speed') : tr('aparece con 5 h de estudio', 'shows up after 5 h of study')],
    [tr('Horas con la meta', 'Hours on this goal'), fmtH(r.studied || 0), r.goal ? tr(`desde el ${shortDay(r.goal.start)}`, `since ${shortDay(r.goal.start)}`) : tr('sin meta todavía', 'no goal yet')],
  ].map(box).join('')}</dl></article>`;
}
const goLink = (id) => `<button type="button" class="linkish" data-go="${SKILL_UI[id][5]}" aria-label="${tr('Practicar', 'Practise')}: ${skName(id)}">${tr('Practicar', 'Practise')}</button>`;
const skillBars = (m, li) => `<div class="gk">${m.skills.map((k) => `<div class="gk-r${k.total >= E.SKILL_MIN && k.pct < 70 ? ' weak' : ''}"><span>${skName(k.id)}</span><span class="gk-t"><i style="--v:${((k.pct || 0) / 100).toFixed(2)}"></i></span><b>${k.total ? `${k.pct} % · ${k.total}` : tr('sin datos', 'no data')}</b></div>`).join('')}</div>
    <div class="gl-sw"><div class="ok"><h3>${I('trending-up')}${tr('Fuertes', 'Strong')}</h3>${m.strong.length ? `<ul>${m.strong.map((k) => `<li><b>${skName(k.id)}</b> · ${k.pct} %</li>`).join('')}</ul>` : `<p>${tr('Todavía ninguna destreza pasa del 80 %.', 'No skill is above 80% yet.')}</p>`}</div>
      <div class="bad"><h3>${I('trending-down')}${tr('A mejorar', 'To improve')}</h3>${m.weak.length || m.untested.length ? `<ul>${m.weak.map((k) => li(k)).join('')}${m.untested.map((k) => li(k, true)).join('')}</ul>` : `<p>${tr('Ninguna destreza por debajo del 70 %.', 'No skill is below 70%.')}</p>`}</div></div>`;
function skillsCard(m) {
  const li = (k, few) => `<li><b>${skName(k.id)}</b> · ${few ? tr(`poca práctica (${k.total} ${k.total === 1 ? 'respuesta' : 'respuestas'})`, `little practice (${k.total} ${k.total === 1 ? 'answer' : 'answers'})`) : `${k.pct} %`}. ${tr(SKILL_UI[k.id][3], SKILL_UI[k.id][4])} ${goLink(k.id)}</li>`;
  return `<article class="card gl-skills">${goalHead(tr('Puntos fuertes y débiles', 'Strengths and weaknesses'), tr('% de acierto · respuestas', '% right · answers'))}
    ${m.skills.some((k) => k.total) ? skillBars(m, li) : `<p>${tr('Haz un lab o una lectura y aquí verás en qué vas bien y qué te conviene reforzar.', 'Do a lab or a reading and you will see here what you are good at and what to work on.')}</p>`}</article>`;
}
function idealCard(r) {
  const hrs = Math.max(r.status === 'late' ? 0 : r.required, r.goal.weekly), n = S.plan.days.length;
  return `<article class="card">${goalHead(tr('Tu semana ideal', 'Your ideal week'), tr(`${fmtH(hrs)} h en ${n} ${n === 1 ? 'día' : 'días'}`, `${fmtH(hrs)} h over ${n} ${n === 1 ? 'day' : 'days'}`))}<p>${tr(`Unos ${Math.round((hrs * 60) / n)} minutos cada día que estudias. Lo más flojo recibe más tiempo.`, `About ${Math.round((hrs * 60) / n)} minutes each study day. Weaker skills get more time.`)}</p>
    <div class="gl-split">${E.weeklySplit(S, hrs).map((k) => `<button type="button" class="press" data-go="${SKILL_UI[k.id][5]}">${I(SKILL_UI[k.id][0])}<span>${skName(k.id)}</span><b>${k.min} min</b></button>`).join('')}</div></article>`;
}
function examCard(r, m) {
  const x = E.examReady(S, today(), r.goal.target);
  if (!x) return `<article class="card">${goalHead(tr('Examen oficial', 'Official exam'))}<p>${tr('El primer examen de Cambridge para adultos es el del A2. Cuando tu objetivo sea A2 o más, aquí verás qué te falta para presentarte.', 'The first Cambridge exam for adults is the A2 one. When your goal is A2 or higher, you will see here what you still need.')}</p></article>`;
  const c = r.cur, txt = {
    level: [tr(`Tu nivel estimado llega a ${x.target}`, `Your estimated level reaches ${x.target}`), tr(`Ahora: ${c.cefr}`, `Now: ${c.cefr}`), 'labs'],
    boss: [tr(`Vencer al jefe final del ${x.target}`, `Beat the final boss of ${x.target}`), tr('Es el nivel que prepara este examen', 'This is the level that prepares you for the exam'), 'labs'],
    placement: [tr('Hacer la prueba de nivel en los últimos 30 días', 'Take the placement test in the last 30 days'), S.placed ? tr(`Última: ${shortDay(S.placed.day)}`, `Last one: ${shortDay(S.placed.day)}`) : tr('Todavía no la has hecho', 'You have not taken it yet'), 'placement'],
    skills: [tr('Las seis destrezas al 75 % o más', 'All six skills at 75% or more'), tr(`${m.skills.filter((k) => k.total >= 30 && k.pct >= 75).length} de 6, con 30 respuestas en cada una`, `${m.skills.filter((k) => k.total >= 30 && k.pct >= 75).length} of 6, with 30 answers in each`), ''],
    days: [tr('Estudiar 4 días por semana durante un mes', 'Study 4 days a week for a month'), tr(`${r.days} días en las últimas 4 semanas`, `${r.days} days in the last 4 weeks`), ''],
  };
  const parts = x.target === 'A2' ? tr('lectura y escritura, comprensión auditiva y expresión oral', 'reading and writing, listening and speaking') : x.use ? tr('lectura y uso del inglés, escritura, comprensión auditiva y expresión oral', 'reading and use of English, writing, listening and speaking') : tr('lectura, escritura, comprensión auditiva y expresión oral', 'reading, writing, listening and speaking');
  return `<article class="card gl-exam">${goalHead(`${tr('Examen oficial', 'Official exam')}: ${x.name}`, tr(`${x.done} de ${x.checks.length} listos`, `${x.done} of ${x.checks.length} ready`))}<p>${tr('Partes', 'Papers')}: ${parts}.</p>
    <ul class="gl-checks">${x.checks.map(({ id, ok }) => `<li class="${ok ? 'ok' : ''}">${I(ok ? 'circle-check' : 'circle')}<div><b>${txt[id][0]}<span class="sr">${ok ? tr(' (listo)', ' (ready)') : tr(' (pendiente)', ' (to do)')}</span></b><small>${txt[id][1]}</small></div>${!ok && txt[id][2] ? `<button type="button" class="btn sm press" data-go="${txt[id][2]}" aria-label="${tr('Ir', 'Go')}: ${txt[id][0]}">${tr('Ir', 'Go')}</button>` : ''}</li>`).join('')}</ul>
    <div class="gl-how"><h3>${I(x.ready ? 'trophy' : 'compass')}${x.ready ? tr('Estás listo para probar un examen de muestra', 'You are ready to try a sample test') : tr('Cómo llegar al certificado', 'How to get the certificate')}</h3><p>${tr('Completa la lista, haz un examen de muestra oficial con el tiempo real y, si lo apruebas con holgura, reserva en un centro autorizado. Cambridge publica modelos gratuitos.', 'Complete the list, do an official sample test against the clock and, if you pass comfortably, book at an authorised centre. Cambridge publishes free samples.')}</p>
      <a class="btn sm press" href="https://www.cambridgeenglish.org/exams-and-tests/qualifications/${x.page}/preparation/" target="_blank" rel="noopener noreferrer">${I('external-link')}${tr('Modelos oficiales', 'Official samples')}</a></div></article>`;
}
const howCard = () => `<details class="card gl-det"><summary>${I('calculator')}${tr('¿Cómo se calcula?', 'How is this worked out?')}</summary><div>
  <p>${tr('Cambridge publica cuántas horas de estudio hacen falta, de media y desde cero: A1 unas 95, A2 190, B1 375, B2 550, C1 750 y C2 1100. Cada persona va a su ritmo.', 'Cambridge publishes how many hours of study it takes on average, from scratch: A1 about 95, A2 190, B1 375, B2 550, C1 750 and C2 1100. Everyone has their own pace.')}</p>
  <p>${tr('<b>Tu posición.</b> En cada nivel, la mitad la dan los labs superados y la otra mitad las horas que estudias, aquí o fuera. Los cien labs de LemonByte solos no equivalen a 750 horas de inglés: por eso conviene apuntar las clases, los libros y las series. La prueba de nivel da por hechos los niveles anteriores.', '<b>Your position.</b> In each level, half comes from the labs you clear and half from the hours you study, here or elsewhere. LemonByte’s hundred labs are not worth 750 hours of English on their own, so it pays to write down classes, books and series. The placement test counts earlier levels as done.')}</p>
  <p>${tr('<b>Tu velocidad.</b> Con 5 horas de estudio se compara lo que avanzas en la escala con lo que estudias, y las horas que faltan se ajustan.', '<b>Your speed.</b> After 5 hours of study, your progress on the scale is compared with the time you put in, and the hours left are adjusted.')}</p>
  <p>${tr('<b>El ritmo.</b> La primera semana se valoran las horas que te propones; después, la media de las últimas cuatro semanas. Vas en tiempo si llegas al 90 % de lo necesario.', '<b>Your pace.</b> In the first week it looks at the hours you set yourself; after that, at the average of the last four weeks. You are on track at 90% of what you need.')}</p>
  <p>${tr(`<b>Las destrezas.</b> Cuenta el primer intento de cada ejercicio, y hacen falta ${E.SKILL_MIN} respuestas para valorar una. En expresión oral te evalúas tú. Es una orientación, no un diagnóstico oficial.`, `<b>Skills.</b> Only your first try at each exercise counts, and it takes ${E.SKILL_MIN} answers to rate one. For speaking, you rate yourself. This is guidance, not an official assessment.`)}</p></div></details>`;

function renderGoal() {
  // Quien ya tenía un plan de la 0.9.0 empieza a contar la meta el día en que la abre
  if (S.plan && !S.goal) { E.setPlan(S, today(), S.plan); persist(); }
  const r = E.goalReport(S, today()), m = E.learnMetrics(S), g = r.goal;
  $('h-goal').textContent = g ? tr(`${g.target} antes del ${shortDay(g.date)}`, `${g.target} by ${shortDay(g.date)}`) : tr('Ponte una meta de inglés', 'Set yourself an English goal');
  $('gl-lede').textContent = g ? `${tr(`Empezaste el ${shortDay(g.start)} en ${E.cefrAt(g.pos0).cefr}.`, `You started on ${shortDay(g.start)} at ${E.cefrAt(g.pos0).cefr}.`)} ${r.daysLeft >= 0 ? tr(`${r.daysLeft === 1 ? 'Queda 1 día' : `Quedan ${r.daysLeft} días`}.`, `${r.daysLeft === 1 ? '1 day' : `${r.daysLeft} days`} left.`) : ''}`
    : tr('Elige a qué nivel quieres llegar y cuándo. LemonByte calcula las horas que necesitas cada semana y te dice si vas bien.', 'Choose the level you want and when. LemonByte works out the hours you need each week and tells you if you are doing well.');
  const edit = `<button type="button" class="btn ${g ? '' : 'primary '}press" data-gl-edit>${I('target')}${g ? tr('Cambiar la meta', 'Change the goal') : tr('Poner mi meta', 'Set my goal')}</button>`;
  let head = '';
  if (g) {
    const [ic, cls, es, en] = GOAL_ST[r.status], kpi = (k, v, d, z) => `<div class="card kpi${z ? ' zest' : ''}"><span>${k}</span><b>${v}</b><span>${d}</span></div>`;
    head = `<article class="card gl-hero ${cls}"><span class="gl-ico" aria-hidden="true">${I(ic)}</span><div><h2>${tr(es, en)}</h2><p>${goalText(r)}</p></div>${edit}</article>
      <div class="kpis">${kpi(tr('Nivel estimado', 'Estimated level'), r.cur.cefr, r.cur.next ? tr(`${Math.floor(r.cur.frac * 100)} % hacia ${r.cur.next}`, `${Math.floor(r.cur.frac * 100)}% towards ${r.cur.next}`) : '', true)}${kpi(tr('Horas que faltan', 'Hours left'), Math.ceil(r.need), tr(`para terminar el ${g.target}`, `to finish ${g.target}`))}${kpi(tr('Necesitas', 'You need'), fmtH(r.status === 'late' ? 0 : r.required), tr('h por semana', 'h a week'))}${kpi(r.enough ? tr('Tu ritmo real', 'Your real pace') : tr('Te has propuesto', 'You set yourself'), fmtH(r.basis), r.enough ? tr(`h por semana (propósito: ${g.weekly})`, `h a week (you set: ${g.weekly})`) : tr('h por semana', 'h a week'))}</div>`;
  } else head = `<div class="gl-start">${edit}</div>`;
  $('gl-body').innerHTML = `${head}${scaleCard(r)}<div class="gl-2">${weekCard(r)}${metricsCard(r, m)}</div>${skillsCard(m)}${g ? `<div class="gl-2">${idealCard(r)}${examCard(r, m)}</div>` : ''}${howCard()}`;
}
$('gl-body').addEventListener('click', (e) => { if (e.target.closest('[data-gl-edit]')) { go('plan'); $('pl-form').scrollIntoView({ block: 'center' }); $('pl-levels').querySelector('input:checked').focus({ preventScroll: true }); } });
$('gl-body').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = Math.min(600, Math.round(+$('gl-min').value) || 0);
  if (v < 1) { $('gl-min').focus(); return; }
  E.logOffline(S, today(), v); persist(); renderGoal();
  $('gl-min').focus();
  toast(`${I('timer')}${tr(`${v} minutos apuntados`, `${v} minutes written down`)}`);
});
function hoursOut() { const h = +$('pl-hours').value; $('pl-hours-d').textContent = tr(`${h} h · unos ${perDay(h)} min al día`, `${h} h · about ${perDay(h)} min a day`); }
$('pl-hours').addEventListener('input', hoursOut);

/* Tiempo de estudio: cada 15 s, si la página está a la vista en un ejercicio, una lectura o «Trabajo» y ha habido actividad
   en el último minuto y medio (o está sonando o grabando). Una pestaña olvidada no suma. */
const TICK = 15;
let lastAct = Date.now();
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true });
function studyTick() {
  if (document.hidden || !['lesson', 'reader', 'work'].includes(view)) return;
  if (Date.now() - lastAct > 90000 && !(R && R.playing) && !Mic.on) return;
  E.addTime(S, today(), TICK); persist();
}
setInterval(studyTick, TICK * 1000);
