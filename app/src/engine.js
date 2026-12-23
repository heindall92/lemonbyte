/* LemonByte · motor: lógica pura, sin DOM. La usa la interfaz y la prueban tests/engine.test.js.
 * Todo lo que depende de la fecha, la hora o el azar lo recibe como parámetro (`today`, `hour`, `rng`). */
(function (root) {
'use strict';

const BOXES = [0, 1, 3, 7, 14, 30];  // días hasta el siguiente repaso según la caja (Leitner)
const USER_FLAG = 70;                // % de acierto a la primera para la user flag
const BOSS_GATE = 0.75;              // fracción de labs del nivel con user flag para abrir el jefe final
const DAILY_GOAL = 50;               // XP de la meta diaria
const XP_OK = 10, XP_COMBO = 2, XP_ROOT = 20, XP_ROOT_BOSS = 50;
const HISTORY_DAYS = 120;
const PLAN_PACE = [2, 4];            // labs por sesión: hasta 2, holgado; hasta 4, exigente; más, poco realista
const BACKUP = { format: 'yrd-ecosistema', tool: 'lemonbyte', type: 'progreso', max: 1048576 }; // copia de seguridad: sobre común del ecosistema
/** Propiedad propia: las claves de un progreso importado («__proto__», «toString»…) no pueden colarse por el prototipo. */
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* Meta: horas de estudio acumuladas, de media, para alcanzar cada nivel. Son las «guided learning hours» que publica
   Cambridge English (A1 90-100, A2 180-200, B1 350-400, B2 500-600, C1 700-800, C2 1000-1200), por su punto medio.
   https://support.cambridgeenglish.org/hc/en-gb/articles/202838506-Guided-learning-hours · Es una media, no una regla. */
const CEFR = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const CEFR_HOURS = { A0: 0, A1: 95, A2: 190, B1: 375, B2: 550, C1: 750, C2: 1100 };
/** Hora de la escala a la que se termina cada nivel de la app. El A0 es la primera mitad del camino al A1. */
const LEVEL_END = { A0: 45, A1: 95, A2: 190, B1: 375, B2: 550, C1: 750 };
const TIME_DAYS = 800, TIME_MAX = 86400;
/** Las seis destrezas de los exámenes, con su peso en la semana ideal. */
const SKILLS = { listen: 0.2, read: 0.15, grammar: 0.2, vocab: 0.2, write: 0.1, speak: 0.15 };
const SKILL_OF = { meaning: 'vocab', reverse: 'vocab', listen: 'listen', listenbuild: 'listen', dictation: 'write', type: 'write', gap: 'grammar', build: 'grammar' };
const SKILL_MIN = 15;                // respuestas que hacen falta para valorar una destreza
/** Examen de Cambridge de cada nivel objetivo; `page` es su página oficial de preparación, con modelos gratuitos. */
const EXAMS = { A2: { name: 'A2 Key', page: 'key', use: false }, B1: { name: 'B1 Preliminary', page: 'preliminary', use: false }, B2: { name: 'B2 First', page: 'first', use: true }, C1: { name: 'C1 Advanced', page: 'advanced', use: true } };

/** Dificultad dentro de cada nivel: el primer tercio es fácil, el segundo medio, el resto difícil; el jefe, insane. */
const TIERS = {
  facil: { t: 'Fácil', d: 'Para entrar en calor' },
  media: { t: 'Media', d: 'Frases más largas' },
  dificil: { t: 'Difícil', d: 'Vocabulario de trabajo' },
  insane: { t: 'Insane', d: 'Jefe final: todo el nivel mezclado' },
};
/** Tipo de laboratorio: decide qué ejercicios predominan. */
const KINDS = {
  mixto: { t: 'Mixto', icon: 'shuffle', d: 'De todo un poco', plan: ['meaning', 'listen', 'reverse', 'gap', 'build', 'meaning', 'type', 'gap', 'listenbuild', 'reverse'] },
  oido: { t: 'Oído', icon: 'headphones', d: 'Sobre todo escuchar: elegir, ordenar y escribir lo que oyes', plan: ['listen', 'meaning', 'dictation', 'gap', 'listen', 'listenbuild', 'listen', 'reverse', 'dictation', 'listenbuild'] },
  frases: { t: 'Frases', icon: 'blocks', d: 'Sobre todo ordenar frases', plan: ['build', 'gap', 'build', 'meaning', 'build', 'reverse', 'build', 'gap', 'build', 'type'] },
  escritura: { t: 'Escritura', icon: 'keyboard', d: 'Sobre todo escribir', plan: ['type', 'reverse', 'type', 'gap', 'type', 'meaning', 'type', 'build', 'type', 'reverse'] },
  jefe: { t: 'Jefe final', icon: 'skull', d: '12 retos de todo el nivel', plan: ['gap', 'type', 'build', 'listen', 'reverse', 'gap', 'build', 'type', 'listen', 'reverse', 'gap', 'build'] },
};
const KIND_CYCLE = ['mixto', 'oido', 'frases', 'escritura'];
/** Ejercicios que se resuelven de oído (sin voz en el dispositivo se cambian por su versión leída). */
const AUDIO_TYPES = ['listen', 'dictation', 'listenbuild'];
const DICTATION_MAX = 8;  // palabras como mucho para el dictado
/** Contracciones: en el dictado da igual escribir «I'm» o «I am». */
const CONTRACTIONS = [[/\bcan't\b/g, 'can not'], [/\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/\bshan't\b/g, 'shall not'], [/n't\b/g, ' not'], [/'m\b/g, ' am'], [/'re\b/g, ' are'], [/'ve\b/g, ' have'], [/'ll\b/g, ' will'], [/'d\b/g, ' would']];

/** `ALL` son los niveles con los dos itinerarios: sanitize() conserva el progreso de los labs del otro
 *  itinerario aunque no se jueguen ahora, para que cambiar de rol no borre nada. */
function build(LEVELS, ANNEX = { units: [] }, ALL = LEVELS, READS = [], ALL_READS = READS) {
  /* ── Labs: los del contenido más un jefe final por nivel ── */
  const UNITS = [];
  LEVELS.forEach((L, li) => {
    const n = L.units.length;
    L.units.forEach((u, ui) => {
      const tier = ui < Math.ceil(n / 3) ? 'facil' : ui < Math.ceil((2 * n) / 3) ? 'media' : 'dificil';
      UNITS.push({ ...u, level: L.id, li, ui, tier, kind: u.kind || KIND_CYCLE[ui % KIND_CYCLE.length], boss: false });
    });
    UNITS.push({ id: `${L.id.toLowerCase()}-jefe`, es: `Jefe final ${L.id}`, en: `${L.name}: final boss`, items: [], level: L.id, li, ui: n, tier: 'insane', kind: 'jefe', boss: true });
  });
  const UNIT_BY_ID = Object.fromEntries(UNITS.map((u) => [u.id, u]));
  const ITEMS = UNITS.flatMap((u) => u.items.map((it, k) => ({ key: `${u.id}:${k}`, en: it[0], es: it[1], exEn: it[2], exEs: it[3], unit: u.id, level: u.level })));
  /* ── Anexo: inglés general por unidades. No cuenta como laboratorio (los 100 labs no cambian), pero sus
   *    expresiones entran en el repaso y en la búsqueda, y cada unidad guarda su mejor acierto. ── */
  const ANNEX_UNITS = (ANNEX.units || []).map((u, ai) => ({ ...u, ai, level: u.id, kind: 'mixto', tier: 'media', annex: true }));
  const ANNEX_BY_ID = Object.fromEntries(ANNEX_UNITS.map((u) => [u.id, u]));
  const ANNEX_ITEMS = ANNEX_UNITS.flatMap((u) => u.items.map((it, k) => ({ key: `${u.id}:${k}`, en: it[0], es: it[1], exEn: it[2], exEs: it[3], unit: u.id, level: u.id, annex: true })));
  const ITEM_BY_KEY = Object.fromEntries([...ITEMS, ...ANNEX_ITEMS].map((x) => [x.key, x]));
  /* ── Lecturas: un texto y una conversación por nivel. Tampoco cuentan como laboratorio. ── */
  const READ_BY_ID = Object.fromEntries(READS.map((x) => [x.id, x]));
  const KEEP_READS = new Set(ALL_READS.map((x) => x.id));
  const unitsOf = (li) => UNITS.filter((u) => u.li === li);
  const contentOf = (li) => UNITS.filter((u) => u.li === li && !u.boss);
  const bossOf = (li) => UNITS.find((u) => u.li === li && u.boss);

  const PENTEST = ['b2-1', 'b2-2', 'b2-17'];
  const BADGES = [
    { id: 'first-flag', icon: 'flag', t: 'Primera flag', d: 'Consigue tu primera user flag.' },
    { id: 'perfect', icon: 'target', t: 'Sin fallos', d: 'Termina un lab sin fallar ninguna.' },
    { id: 'labs-10', icon: 'flask-conical', t: '10 labs', d: 'User flag en 10 laboratorios.' },
    { id: 'labs-50', icon: 'flask-conical', t: '50 labs', d: 'User flag en 50 laboratorios.' },
    { id: 'labs-100', icon: 'citrus', t: 'Exprimido entero', d: 'User flag en los 100 laboratorios.' },
    { id: 'boss', icon: 'skull', t: 'Jefe derrotado', d: 'Supera tu primer jefe final.' },
    { id: 'root-level', icon: 'crown', t: 'Root total', d: 'Todas las root flags de un nivel, jefe incluido.' },
    { id: 'streak-3', icon: 'flame', t: 'Racha de 3 días', d: 'Practica tres días seguidos.' },
    { id: 'streak-7', icon: 'flame', t: 'Racha de 7 días', d: 'Una semana entera sin parar.' },
    { id: 'streak-30', icon: 'flame', t: 'Racha de 30 días', d: 'Un mes seguido. Esto ya es hábito.' },
    { id: 'xp-500', icon: 'zap', t: '500 XP', d: 'Suma 500 puntos de experiencia.' },
    { id: 'xp-2000', icon: 'zap', t: '2000 XP', d: 'Suma 2000 puntos de experiencia.' },
    { id: 'combo-10', icon: 'rocket', t: 'Imparable', d: 'Encadena 10 aciertos seguidos.' },
    { id: 'triple', icon: 'layers', t: 'Triplete', d: 'Termina 3 labs en un mismo día.' },
    { id: 'early', icon: 'sunrise', t: 'Madrugador', d: 'Termina un lab antes de las 8:00.' },
    { id: 'night', icon: 'moon-star', t: 'Noctámbulo', d: 'Termina un lab después de las 23:00.' },
    { id: 'ear', icon: 'headphones', t: 'Oído fino', d: 'Acierta 25 ejercicios de escucha.' },
    { id: 'builder', icon: 'blocks', t: 'Constructor de frases', d: 'Ordena bien 25 frases.' },
    { id: 'typist', icon: 'keyboard', t: 'Teclado bilingüe', d: 'Escribe bien 25 respuestas.' },
    { id: 'vocab-50', icon: 'book-open', t: '50 expresiones dominadas', d: 'Lleva 50 expresiones a la caja 4 del repaso.' },
    { id: 'review', icon: 'refresh-cw', t: 'Repaso al día', d: 'Completa una sesión de repaso.' },
    { id: 'placement', icon: 'gauge', t: 'Nivel medido', d: 'Haz la prueba de nivel.' },
    { id: 'pentester', icon: 'shield-check', t: 'Pentester bilingüe', d: 'Root flag en «El informe», «Hablar con el cliente» y «Redactar hallazgos».', needs: PENTEST },
    ...LEVELS.map((L) => ({ id: 'level-' + L.id, icon: 'graduation-cap', t: 'Nivel ' + L.id + ' superado', d: 'Derrota al jefe final de «' + L.name + '».' })),
  ].filter((b) => !b.needs || b.needs.every((id) => UNIT_BY_ID[id])); // una insignia de labs que no están en tu itinerario no se puede ganar
  const BADGE_IDS = new Set(BADGES.map((b) => b.id));
  const KEEP_UNITS = new Set(ALL.flatMap((L) => [...L.units.map((u) => u.id), `${L.id.toLowerCase()}-jefe`]));
  const KEEP_ITEMS = new Set(ALL.flatMap((L) => L.units.flatMap((u) => u.items.map((_, k) => `${u.id}:${k}`))));
  const KEEP_BADGES = new Set([...BADGE_IDS, 'pentester']);

  /* ── Fechas (día local, AAAA-MM-DD) ── */
  const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return dayOf(d); };
  const num = (v, max = 1e9) => (Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), max) : 0);
  const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

  /* ── Estado ── */
  const fresh = () => ({ v: 2, updatedAt: 0, xp: 0, daily: { day: '', xp: 0, labs: 0 }, streak: { count: 0, last: '' }, history: {}, items: {}, units: {}, badges: {}, annex: {}, reads: {}, work: {}, plan: null, goal: null, time: {}, off: {}, skills: {}, placed: null, unlocked: 0, stats: { listen: 0, build: 0, type: 0, lessons: 0, bestCombo: 0 } });
  /** Acepta lo que venga del almacenamiento o de la cuenta y devuelve un estado válido (lo desconocido se descarta). */
  function sanitize(raw) {
    const s = fresh();
    if (!raw || typeof raw !== 'object') return s;
    s.updatedAt = num(raw.updatedAt, 8.64e15);
    s.xp = num(raw.xp);
    if (raw.daily && isDay(raw.daily.day)) s.daily = { day: raw.daily.day, xp: num(raw.daily.xp), labs: num(raw.daily.labs, 1000) };
    if (raw.streak && isDay(raw.streak.last)) s.streak = { count: num(raw.streak.count, 100000), last: raw.streak.last };
    const days = Object.keys(raw.history && typeof raw.history === 'object' ? raw.history : {}).filter(isDay).sort().slice(-HISTORY_DAYS);
    for (const d of days) s.history[d] = num(raw.history[d], 100000);
    for (const [k, v] of Object.entries(raw.items || {})) if ((has(ITEM_BY_KEY, k) || KEEP_ITEMS.has(k)) && v && isDay(v.due)) s.items[k] = { box: Math.min(5, num(v.box)), due: v.due };
    for (const id of KEEP_UNITS) { const v = raw.units && raw.units[id]; if (v && typeof v === 'object') s.units[id] = { user: v.user === true, root: v.root === true, best: Math.min(100, num(v.best)) }; }
    for (const u of ANNEX_UNITS) { const v = raw.annex && raw.annex[u.id]; if (v && typeof v === 'object') s.annex[u.id] = { best: Math.min(100, num(v.best)), runs: num(v.runs, 100000) }; }
    for (const id of KEEP_READS) { const v = raw.reads && raw.reads[id]; if (v && typeof v === 'object') s.reads[id] = { best: Math.min(100, num(v.best)), runs: num(v.runs, 100000), ear: v.ear === true }; }
    for (const [k, v] of Object.entries(raw.work || {})) if (/^q1?\d$/.test(k) && v && typeof v === 'object') s.work[k] = { ok: v.ok === true, n: num(v.n, 100000) };
    s.plan = cleanPlan(raw.plan);
    s.goal = s.plan && cleanGoal(raw.goal, s.plan.target);
    for (const [k, max] of [['time', TIME_MAX], ['off', 1440]]) for (const d of Object.keys(raw[k] && typeof raw[k] === 'object' ? raw[k] : {}).filter(isDay).sort().slice(-TIME_DAYS)) { const v = num(raw[k][d], max); if (v) s[k][d] = v; }
    for (const id of Object.keys(SKILLS)) { const v = raw.skills && raw.skills[id]; if (v && typeof v === 'object') { const total = num(v.total); if (total) s.skills[id] = { ok: Math.min(total, num(v.ok)), total }; } }
    if (raw.placed && isDay(raw.placed.day)) s.placed = { day: raw.placed.day, reached: num(raw.placed.reached, LEVELS.length) };
    for (const id of KEEP_BADGES) { const v = raw.badges && raw.badges[id]; if (isDay(v)) s.badges[id] = v; }
    s.unlocked = Math.min(num(raw.unlocked), LEVELS.length - 1);
    for (const k of Object.keys(s.stats)) s.stats[k] = num(raw.stats && raw.stats[k]);
    return s;
  }

  /** Plan de estudio válido o null: nivel que se quiere terminar, fecha y días de la semana (0 = lunes). */
  function cleanPlan(p) {
    if (!p || typeof p !== 'object' || !isDay(p.date) || addDays(p.date, 0) !== p.date || !Array.isArray(p.days)) return null;
    const target = ALL.findIndex((L) => L.id === p.target);
    const days = [...new Set(p.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
    return target < 0 || !days.length ? null : { target: ALL[target].id, date: p.date, days };
  }

  /** Desde cuándo cuenta la meta, dónde estabas y cuántas horas por semana te propones. Va siempre con un plan. */
  function cleanGoal(g, target) {
    if (!g || typeof g !== 'object' || g.target !== target || !isDay(g.start) || addDays(g.start, 0) !== g.start) return null;
    return { target, start: g.start, pos0: num(g.pos0, 2000), weekly: Math.min(40, Math.max(1, num(g.weekly) || 5)) };
  }

  /* ── Progreso y desbloqueo ── */
  const unitState = (S, id) => S.units[id] || { user: false, root: false, best: 0 };
  const userCount = (S, list) => list.filter((u) => unitState(S, u.id).user).length;
  /** Nivel superado: jefe final con user flag. */
  const levelDone = (S, li) => unitState(S, bossOf(li).id).user;
  const bossNeed = (li) => Math.ceil(contentOf(li).length * BOSS_GATE);
  const bossOpen = (S, li) => userCount(S, contentOf(li)) >= bossNeed(li);
  function maxOpenLevel(S) {
    let m = S.unlocked || 0;
    for (let i = 0; i < LEVELS.length - 1; i++) if (levelDone(S, i)) m = Math.max(m, i + 1);
    return Math.min(m, LEVELS.length - 1);
  }
  /** Un lab se puede jugar si su nivel está abierto y, si es el jefe, si se ha ganado el acceso. */
  const canPlay = (S, u) => u.li <= maxOpenLevel(S) && (!u.boss || bossOpen(S, u.li) || u.li < maxOpenLevel(S));
  const dueItems = (S, today) => Object.entries(S.items).filter(([k, v]) => has(ITEM_BY_KEY, k) && v.due <= today).map(([k]) => k);
  function nextUnit(S) {
    const open = maxOpenLevel(S), base = Math.min(S.unlocked || 0, open);
    // Quien ha hecho la prueba de nivel empieza en el nivel que le salió; los anteriores quedan para después
    const order = [...LEVELS.keys()].filter((li) => li >= base && li <= open).concat([...LEVELS.keys()].filter((li) => li < base));
    for (const li of order) {
      const c = contentOf(li).find((u) => !unitState(S, u.id).user);
      if (c && !levelDone(S, li)) return c;
      const b = bossOf(li);
      if (!unitState(S, b.id).user && canPlay(S, b)) return b;
    }
    for (let li = 0; li <= open; li++) { const r = unitsOf(li).find((u) => !unitState(S, u.id).root && canPlay(S, u)); if (r) return r; }
    return contentOf(open)[0];
  }
  function grantXp(S, n, today) {
    S.xp += n;
    if (S.daily.day !== today) S.daily = { day: today, xp: 0, labs: 0 };
    S.daily.xp += n;
    S.history[today] = (S.history[today] || 0) + n;
    const keep = Object.keys(S.history).sort().slice(-HISTORY_DAYS);
    for (const d of Object.keys(S.history)) if (!keep.includes(d)) delete S.history[d];
  }
  function touchStreak(S, today) {
    if (S.streak.last === today) return;
    S.streak.count = S.streak.last === addDays(today, -1) ? S.streak.count + 1 : 1;
    S.streak.last = today;
  }
  const liveStreak = (S, today) => (S.streak.last === today || S.streak.last === addDays(today, -1) ? S.streak.count : 0);
  /** XP de los últimos `n` días, del más antiguo al de hoy. */
  const lastDays = (S, today, n = 14) => Array.from({ length: n }, (_, i) => { const d = addDays(today, i - n + 1); return { day: d, xp: S.history[d] || 0 }; });
  function srs(S, key, ok, today) {
    const it = S.items[key] || { box: 0, due: today };
    it.box = ok ? Math.min(5, it.box + 1) : 1;
    it.due = addDays(today, BOXES[it.box]);
    S.items[key] = it;
  }
  /** Cajas del repaso: cuántas expresiones hay en cada una (0 = sin ver). */
  function boxCounts(S) {
    const c = [0, 0, 0, 0, 0, 0];
    for (const it of ITEMS) c[S.items[it.key] ? S.items[it.key].box : 0]++;
    return c;
  }
  /** Resultado de un lab: actualiza su estado y devuelve qué flags se han conseguido y la bonificación. */
  function scoreUnit(S, unitId, accuracy) {
    const u = UNIT_BY_ID[unitId];
    const before = unitState(S, unitId);
    const st = { ...before };
    if (accuracy >= USER_FLAG) st.user = true;
    if (accuracy === 100) st.root = true;
    st.best = Math.max(st.best || 0, accuracy);
    S.units[unitId] = st;
    return { newUser: st.user && !before.user, newRoot: st.root && !before.root, bonus: accuracy === 100 ? (u && u.boss ? XP_ROOT_BOSS : XP_ROOT) : 0 };
  }
  /** Resultado de una práctica del Anexo: guarda el mejor acierto y cuántas veces se ha practicado. */
  function scoreAnnex(S, id, accuracy) {
    const before = S.annex[id] || { best: 0, runs: 0 };
    const st = { best: Math.max(before.best, accuracy), runs: before.runs + 1 };
    S.annex[id] = st;
    return { record: accuracy > before.best, bonus: accuracy === 100 && before.best < 100 ? XP_ROOT : 0 };
  }
  const annexState = (S, id) => S.annex[id] || { best: 0, runs: 0 };
  /** Concede las insignias que se cumplen y devuelve las nuevas. `ctx`: hora del día y mejor combo de la sesión. */
  function award(S, today, extra = [], ctx = {}) {
    const got = [];
    const give = (id) => { if (!S.badges[id]) { S.badges[id] = today; got.push(BADGES.find((b) => b.id === id)); } };
    const flags = Object.values(S.units);
    const users = UNITS.filter((u) => unitState(S, u.id).user).length;
    if (flags.some((f) => f.user)) give('first-flag');
    if (flags.some((f) => f.root)) give('perfect');
    if (users >= 10) give('labs-10');
    if (users >= 50) give('labs-50');
    if (users >= UNITS.length) give('labs-100');
    if (UNITS.some((u) => u.boss && unitState(S, u.id).user)) give('boss');
    if (S.streak.count >= 3) give('streak-3');
    if (S.streak.count >= 7) give('streak-7');
    if (S.streak.count >= 30) give('streak-30');
    if (S.xp >= 500) give('xp-500');
    if (S.xp >= 2000) give('xp-2000');
    if (S.stats.bestCombo >= 10) give('combo-10');
    if (S.daily.day === today && S.daily.labs >= 3) give('triple');
    if (Number.isInteger(ctx.hour) && ctx.hour < 8) give('early');
    if (Number.isInteger(ctx.hour) && ctx.hour >= 23) give('night');
    if (S.stats.listen >= 25) give('ear');
    if (S.stats.build >= 25) give('builder');
    if (S.stats.type >= 25) give('typist');
    if (Object.values(S.items).filter((i) => i.box >= 4).length >= 50) give('vocab-50');
    if (BADGE_IDS.has('pentester') && PENTEST.every((id) => unitState(S, id).root)) give('pentester');
    LEVELS.forEach((L, li) => {
      if (levelDone(S, li)) give('level-' + L.id);
      if (unitsOf(li).every((u) => unitState(S, u.id).root)) give('root-level');
    });
    extra.forEach(give);
    return got;
  }
  /** Prueba de nivel: se supera un nivel acertando sus dos preguntas; se para en el primero que falla. */
  function placementLevel(results) {
    let reached = 0;
    for (let li = 0; li < LEVELS.length; li++) {
      const r = results.filter((x) => x.li === li);
      if (r.length === 2 && r.every((x) => x.ok)) reached = li + 1; else break;
    }
    return { reached, open: Math.min(reached, LEVELS.length - 1) };
  }

  /* ── Texto y búsqueda ── */
  const norm = (s) => String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim();
  const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function gapOf(item) {
    const m = item.exEn.match(new RegExp(`(^|[^A-Za-z'])(${reEsc(item.en)})(?=$|[^A-Za-z'])`, 'i'));
    if (!m) return null;
    const start = m.index + m[1].length;
    return { before: item.exEn.slice(0, start), word: m[2], after: item.exEn.slice(start + m[2].length) };
  }
  /** Búsqueda sin acentos en labs (nombre en español e inglés) y expresiones (inglés y español). */
  function search(q, limit = 8) {
    const t = fold(q);
    if (t.length < 2) return { units: [], annex: [], items: [] };
    const score = (s) => { const f = fold(s); return f.startsWith(t) ? 2 : f.includes(t) ? 1 : 0; };
    const units = UNITS.map((u) => ({ u, s: Math.max(score(u.es), score(u.en)) })).filter((x) => x.s).sort((a, b) => b.s - a.s || a.u.li - b.u.li).slice(0, limit).map((x) => x.u);
    const annex = ANNEX_UNITS.map((u) => ({ u, s: Math.max(score(u.es), score(u.en)) })).filter((x) => x.s).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.u);
    const items = [...ITEMS, ...ANNEX_ITEMS].map((it) => ({ it, s: Math.max(score(it.en), score(it.es)) })).filter((x) => x.s).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.it);
    return { units, annex, items };
  }

  /* ── Ejercicios ── */
  function shuffle(a, rng = Math.random) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  function distractors(item, field, n = 3, rng = Math.random) {
    const out = [], seen = new Set([norm(item[field])]);
    for (const x of shuffle((item.annex ? ANNEX_ITEMS : ITEMS).filter((x) => x.key !== item.key && x.level === item.level), rng)) {
      const v = norm(x[field]);
      if (!seen.has(v)) { seen.add(v); out.push(x[field]); }
      if (out.length === n) break;
    }
    return out;
  }
  /** Ajusta el tipo si el ítem no lo admite (sin audio, sin hueco, frase larga…). */
  function makeEx(item, type, canSpeak = true) {
    if (type === 'listen' && !canSpeak) type = 'meaning';
    if (type === 'dictation' && !canSpeak) type = 'build';
    if (type === 'listenbuild' && !canSpeak) type = 'build';
    if (type === 'dictation' && item.exEn.split(' ').length > DICTATION_MAX) type = 'listenbuild';
    if (type === 'listenbuild' && item.exEn.split(' ').length > 9) type = canSpeak ? 'listen' : 'gap';
    if (type === 'gap' && !gapOf(item)) type = 'reverse';
    if (type === 'build' && item.exEn.split(' ').length > 9) type = 'gap';
    if (type === 'type' && item.en.split(' ').length > 3) type = 'reverse';
    const correct = { meaning: item.es, build: item.exEn, listenbuild: item.exEn, dictation: item.exEn }[type] ?? item.en;
    return { item, type, correct };
  }
  function lessonPlan(unitId, { rng = Math.random, canSpeak = true } = {}) {
    const u = UNIT_BY_ID[unitId];
    const pool = u.boss ? shuffle(ITEMS.filter((x) => x.level === u.level), rng) : shuffle(ITEMS.filter((x) => x.unit === unitId), rng);
    return KINDS[u.kind].plan.map((t, i) => makeEx(pool[i % pool.length], t, canSpeak));
  }
  /** Práctica de una unidad del Anexo: los diez ejercicios del lab mixto con las expresiones de la unidad. */
  function annexPlan(id, { rng = Math.random, canSpeak = true } = {}) {
    const pool = shuffle(ANNEX_ITEMS.filter((x) => x.unit === id), rng);
    return KINDS.mixto.plan.map((t, i) => makeEx(pool[i % pool.length], t, canSpeak));
  }
  function reviewPlan(keys, { rng = Math.random, canSpeak = true } = {}) {
    const types = ['reverse', 'gap', 'listen', 'type', 'build', 'meaning', 'dictation', 'listenbuild'];
    return shuffle(keys, rng).slice(0, 12).map((k, i) => makeEx(ITEM_BY_KEY[k], types[i % types.length], canSpeak));
  }
  function placementPlan({ rng = Math.random } = {}) {
    return LEVELS.flatMap((L, li) => shuffle(ITEMS.filter((x) => x.level === L.id), rng).slice(0, 2).map((it) => ({ ...makeEx(it, li < 2 ? 'meaning' : 'gap'), li })));
  }
  function optionsFor(ex, rng = Math.random) {
    if (ex.type === 'meaning') return shuffle([ex.item.es, ...distractors(ex.item, 'es', 3, rng)], rng);
    if (['reverse', 'listen', 'gap'].includes(ex.type)) return shuffle([ex.item.en, ...distractors(ex.item, 'en', 3, rng)], rng);
    return null;
  }
  function tilesFor(ex, rng = Math.random) {
    const words = ex.item.exEn.split(' ');
    const extra = shuffle((ex.item.annex ? ANNEX_ITEMS : ITEMS).filter((x) => x.level === ex.item.level && x.key !== ex.item.key).flatMap((x) => x.exEn.split(' ')), rng).filter((w) => !words.includes(w)).slice(0, 2);
    return shuffle([...words, ...extra], rng);
  }
  const unContract = (s) => CONTRACTIONS.reduce((t, [re, to]) => t.replace(re, to), norm(s)).replace(/\s+/g, ' ').trim();
  /** En el dictado se perdonan mayúsculas, puntuación y contracciones; en el resto, mayúsculas y puntuación. */
  const isCorrect = (ex, value) => (ex.type === 'dictation' ? unContract(value) === unContract(ex.correct) : norm(value) === norm(ex.correct));
  /** Compara palabra a palabra lo escrito con la frase (para señalar dónde está el fallo del dictado). */
  function wordDiff(value, correct) {
    const a = unContract(value).split(' ').filter(Boolean);
    const words = String(correct).split(' ');
    const toks = words.flatMap((w, i) => unContract(w).split(' ').filter(Boolean).map((t) => ({ t, i })));
    // Subsecuencia común más larga: las palabras bien escritas cuentan aunque falte o sobre alguna
    const L = Array.from({ length: a.length + 1 }, () => new Array(toks.length + 1).fill(0));
    for (let x = a.length - 1; x >= 0; x--) for (let y = toks.length - 1; y >= 0; y--) L[x][y] = a[x] === toks[y].t ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
    const hit = new Set();
    for (let x = 0, y = 0; x < a.length && y < toks.length;) {
      if (a[x] === toks[y].t) { hit.add(y); x++; y++; } else if (L[x + 1][y] >= L[x][y + 1]) x++; else y++;
    }
    return words.map((w, i) => ({ w, ok: toks.every((k, y) => k.i !== i || hit.has(y)) }));
  }
  const xpFor = (combo) => XP_OK + (combo >= 3 ? XP_COMBO : 0);
  /** Actividad para el perfil: `weeks` semanas completas (de lunes a domingo) que acaban en la de hoy.
      Cada día lleva su XP y una intensidad 0–4 medida contra la meta diaria; los días futuros de esta semana van aparte. */
  function activity(S, today, weeks = 15) {
    const t = new Date(today + 'T00:00:00Z'), dow = (t.getUTCDay() + 6) % 7; // lunes = 0
    const start = addDays(today, -dow - (weeks - 1) * 7);
    const lvl = (xp) => (!xp ? 0 : xp < DAILY_GOAL / 2 ? 1 : xp < DAILY_GOAL ? 2 : xp < DAILY_GOAL * 2 ? 3 : 4);
    const days = Array.from({ length: weeks * 7 }, (_, i) => { const day = addDays(start, i), xp = day > today ? 0 : S.history[day] || 0; return { day, xp, lvl: lvl(xp), future: day > today }; });
    const past = days.filter((d) => !d.future);
    let best = 0, run = 0;
    for (const d of past) { run = d.xp ? run + 1 : 0; best = Math.max(best, run); }
    return { days, weeks, active: past.filter((d) => d.xp).length, total: past.reduce((n, d) => n + d.xp, 0), goalDays: past.filter((d) => d.xp >= DAILY_GOAL).length, best };
  }
  /** Plan de hoy (la task card de la portada): tareas que se marcan solas con lo que haces, nunca a mano.
   *  El repaso solo aparece cuando ya hay expresiones vistas; antes no hay nada que repasar. */
  function dayPlan(S, today) {
    const d = S.daily.day === today ? S.daily : { xp: 0, labs: 0 };
    const due = dueItems(S, today).length, nu = nextUnit(S);
    const tasks = [];
    if (Object.keys(S.items).length) tasks.push({ id: 'review', done: due === 0, due });
    tasks.push({ id: 'lab', done: d.labs > 0, labs: d.labs, unit: nu.id });
    tasks.push({ id: 'goal', done: d.xp >= DAILY_GOAL, xp: d.xp, goal: DAILY_GOAL });
    const done = tasks.filter((t) => t.done).length;
    return { tasks, done, total: tasks.length, xp: d.xp, status: done === tasks.length ? 'done' : done || d.xp ? 'doing' : 'todo' };
  }
  /** Resultado de una lectura: guarda el mejor acierto, cuántas veces y si alguna fue solo escuchando (con la user flag). */
  function scoreRead(S, id, accuracy, ear) {
    const before = readState(S, id);
    S.reads[id] = { best: Math.max(before.best, accuracy), runs: before.runs + 1, ear: before.ear || (!!ear && accuracy >= USER_FLAG) };
    return { record: accuracy > before.best, bonus: accuracy === 100 && before.best < 100 ? XP_ROOT : 0 };
  }
  const readState = (S, id) => S.reads[id] || { best: 0, runs: 0, ear: false };

  /* ── Preguntas de entrevista: te evalúas tú, así que la XP solo cuenta la primera vez que te sale ── */
  const workState = (S, i) => S.work['q' + i] || { ok: false, n: 0 };
  function scoreWork(S, i, ok) {
    const b = workState(S, i);
    S.work['q' + i] = { ok: b.ok || !!ok, n: b.n + 1 };
    return ok && !b.ok ? XP_OK : 0;
  }

  /* ── Plan de estudio: reparte los labs que faltan entre los días que has elegido ── */
  const weekday = (iso) => (new Date(iso + 'T12:00:00').getDay() + 6) % 7; // lunes = 0
  function studyDays(plan, from, to) {
    const out = [];
    for (let d = from; d <= to && out.length < 1500; d = addDays(d, 1)) if (plan.days.includes(weekday(d))) out.push(d);
    return out;
  }
  /** Labs sin user flag desde tu punto de partida (la prueba de nivel) hasta el nivel objetivo, en orden. */
  function pendingUnits(S, target) {
    const to = LEVELS.findIndex((L) => L.id === target), base = Math.min(S.unlocked || 0, to);
    return UNITS.filter((u) => u.li >= base && u.li <= to && !levelDone(S, u.li) && !unitState(S, u.id).user);
  }
  function studyPlan(S, today) {
    const plan = S.plan;
    if (!plan) return null;
    const left = pendingUnits(S, plan.target);
    // El día en que ya has terminado un lab no se vuelve a contar: su trabajo está hecho
    const doneToday = S.daily.day === today && S.daily.labs > 0;
    const dates = studyDays(plan, doneToday ? addDays(today, 1) : today, plan.date);
    const n = left.length, k = dates.length, by = {};
    dates.forEach((d, i) => { const part = left.slice(Math.round((i * n) / k), Math.round(((i + 1) * n) / k)).map((u) => u.id); if (part.length) by[d] = part; });
    const pace = k ? n / k : Infinity;
    const status = !n ? 'done' : !k ? 'late' : pace <= PLAN_PACE[0] ? 'ok' : pace <= PLAN_PACE[1] ? 'tight' : 'hard';
    // Fecha con la que saldría a dos labs por sesión
    let suggest = null;
    if (status === 'hard' || status === 'late') { let need = Math.ceil(n / PLAN_PACE[0]), d = doneToday ? addDays(today, 1) : today; while (need) { if (plan.days.includes(weekday(d)) && !--need) break; d = addDays(d, 1); } suggest = d; }
    return { left: n, sessions: k, max: k ? Math.ceil(pace) : 0, status, by, dates, suggest };
  }
  /** Mes para el calendario: semanas de lunes a domingo con la XP, lo planificado y los repasos que vencen cada día. */
  function monthView(S, today, ym) {
    const first = ym + '-01', start = addDays(first, -weekday(first)), by = (studyPlan(S, today) || { by: {} }).by, due = {};
    for (const [k, v] of Object.entries(S.items)) if (has(ITEM_BY_KEY, k)) { const d = v.due < today ? today : v.due; due[d] = (due[d] || 0) + 1; }
    const days = [];
    for (let i = 0; i < 42; i++) { const day = addDays(start, i); if (i >= 28 && i % 7 === 0 && day.slice(0, 7) !== ym) break; days.push({ day, in: day.slice(0, 7) === ym, xp: S.history[day] || 0, due: day >= today ? due[day] || 0 : 0, labs: by[day] || [], end: !!S.plan && S.plan.date === day }); }
    return days;
  }
  /** Recordatorio para el calendario del dispositivo (iCalendar, RFC 5545): un aviso de día completo, repetido hasta la fecha. */
  function planIcs(S, today, { summary, description }) {
    const dates = S.plan ? studyDays(S.plan, today, S.plan.date) : [];
    if (!dates.length) return '';
    const flat = (d) => d.replace(/-/g, ''), txt = (v) => String(v).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
    const BY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
    // Líneas de 75 octetos como mucho: se pliegan sin partir un carácter
    const fold = (l) => { const out = []; let cur = '', n = 0; for (const c of l) { const b = c.codePointAt(0) < 128 ? 1 : c.codePointAt(0) < 2048 ? 2 : c.codePointAt(0) < 65536 ? 3 : 4; if (n + b > 74) { out.push(cur); cur = ' '; n = 1; } cur += c; n += b; } out.push(cur); return out.join('\r\n'); };
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LemonByte//Plan//ES', 'BEGIN:VEVENT', `UID:lemonbyte-plan-${flat(S.plan.date)}@lemonbyte`, `DTSTAMP:${flat(today)}T000000Z`, `DTSTART;VALUE=DATE:${flat(dates[0])}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${S.plan.days.map((d) => BY[d]).join(',')};UNTIL=${flat(S.plan.date)}`, `SUMMARY:${txt(summary)}`, `DESCRIPTION:${txt(description)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
  }

  /* ── Mi meta: horas de estudio, nivel estimado, ritmo y destrezas. Todo sale de datos medidos, con reglas que se pueden explicar ── */
  const diffDays = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const weekOf = (d) => addDays(d, -weekday(d));
  const addTime = (S, today, secs) => { S.time[today] = Math.min(TIME_MAX, (S.time[today] || 0) + Math.round(secs)); };
  const logOffline = (S, today, min) => { if (min > 0) S.off[today] = Math.min(1440, (S.off[today] || 0) + Math.round(min)); };
  function recordSkill(S, id, ok, total = 1) {
    if (!has(SKILLS, id)) return;
    const t = S.skills[id] || { ok: 0, total: 0 };
    S.skills[id] = { ok: t.ok + (ok === true ? 1 : +ok), total: t.total + total };
  }
  const dayMinutes = (S, d) => (S.time[d] || 0) / 60 + (S.off[d] || 0);
  const hoursBetween = (S, from, to) => [...new Set([...Object.keys(S.time), ...Object.keys(S.off)])].filter((d) => d >= from && d <= to).reduce((n, d) => n + dayMinutes(S, d), 0) / 60;
  const studiedDays = (S, today, n = 28) => Array.from({ length: n }, (_, i) => addDays(today, -i)).filter((d) => dayMinutes(S, d) >= 5).length;
  /** Las últimas n semanas, de lunes a domingo; la última es la actual. */
  const weekHours = (S, today, n = 8) => Array.from({ length: n }, (_, i) => { const from = addDays(weekOf(today), (i - n + 1) * 7); return { from, hours: hoursBetween(S, from, addDays(from, 6)), now: i === n - 1 }; });
  /** Posición en la escala de horas. Los niveles que saltó la prueba cuentan enteros. En los demás, la mitad la dan los labs
   *  (sin vencer al jefe, como mucho nueve décimas partes de esa mitad) y la otra mitad, las horas estudiadas: cien labs
   *  cortos no equivalen por sí solos a cientos de horas de inglés. */
  function scalePos(S) {
    const base = Math.max(S.unlocked || 0, S.placed ? S.placed.reached : 0);
    let hours = hoursBetween(S, '0000-00-00', '9999-99-99'), pos = 0, from = 0;
    LEVELS.forEach((L, li) => {
      const span = LEVEL_END[L.id] - from; from = LEVEL_END[L.id];
      if (li < base) { pos += span; return; }
      const list = contentOf(li), labs = levelDone(S, li) ? 1 : 0.9 * (userCount(S, list) / list.length), used = Math.min(span / 2, hours);
      hours -= used;
      pos += (span / 2) * labs + used;
    });
    return Math.round(pos * 10) / 10;
  }
  function cefrAt(pos) {
    let i = 0;
    CEFR.forEach((c, k) => { if (pos >= CEFR_HOURS[c]) i = k; });
    const next = CEFR[i + 1] || null, a = CEFR_HOURS[CEFR[i]];
    return { cefr: CEFR[i], next, frac: next ? (pos - a) / (CEFR_HOURS[next] - a) : 1, toNext: next ? CEFR_HOURS[next] - pos : 0 };
  }
  /** Guarda el plan. La meta empieza hoy si es nueva o cambia el nivel; cambiar solo la fecha o los días no borra lo andado. */
  function setPlan(S, today, plan, weekly) {
    S.plan = plan;
    if (!plan) { S.goal = null; return; }
    const same = S.goal && S.goal.target === plan.target;
    S.goal = { target: plan.target, start: same ? S.goal.start : today, pos0: same ? S.goal.pos0 : scalePos(S), weekly: weekly || (S.goal ? S.goal.weekly : 5) };
  }
  /** Informe de la meta. `ratio` es lo que te cuesta cada hora de la escala, suavizado con 30 h «de media» para que no salte. */
  function goalReport(S, today) {
    const pos = scalePos(S), cur = cefrAt(pos);
    const days = studiedDays(S, today);
    if (!S.plan || !S.goal) return { pos, cur, days, goal: null };
    const g = { ...S.goal, date: S.plan.date }, target = LEVEL_END[g.target], left = Math.max(0, target - pos);
    const studied = hoursBetween(S, g.start, today), gained = Math.max(0, pos - g.pos0), measured = studied >= 5;
    const ratio = measured ? Math.min(3, Math.max(0.5, (studied + 30) / (gained + 30))) : 1;
    const need = left * ratio, daysLeft = diffDays(today, g.date), required = need / Math.max(1, daysLeft / 7);
    const since = diffDays(g.start, today) + 1, win = Math.min(28, Math.max(1, since)), enough = since >= 7;
    const pace = (hoursBetween(S, addDays(today, 1 - win), today) / win) * 7, basis = enough ? pace : g.weekly; // la primera semana se valora tu propósito
    const weeks = basis > 0 ? need / basis : Infinity, finish = weeks < 520 ? addDays(today, Math.ceil(weeks * 7)) : '';
    const status = !left ? 'done' : daysLeft < 0 ? 'late' : basis >= required * 1.15 ? 'ahead' : basis >= required * 0.9 ? 'ontrack' : 'behind';
    return { pos, cur, goal: g, target, left, studied, gained, measured, ratio, need, daysLeft, required, enough, pace, basis, finish, status, extra: Math.max(0, required - basis), days, hard: required > 25 };
  }
  function learnMetrics(S) {
    const skills = Object.keys(SKILLS).map((id) => { const v = S.skills[id] || { ok: 0, total: 0 }; return { id, ...v, pct: v.total ? Math.round((v.ok / v.total) * 100) : null }; });
    const all = skills.reduce((a, k) => [a[0] + k.ok, a[1] + k.total], [0, 0]), boxes = Object.entries(S.items).filter(([k]) => has(ITEM_BY_KEY, k)).map(([, v]) => v.box);
    const rated = skills.filter((k) => k.total >= SKILL_MIN);
    return { skills, accuracy: all[1] >= 20 ? Math.round((all[0] / all[1]) * 100) : null, retention: boxes.length >= 10 ? Math.round((boxes.filter((b) => b >= 3).length / boxes.length) * 100) : null, shaky: boxes.filter((b) => b <= 1).length, seen: boxes.length,
      strong: rated.filter((k) => k.pct >= 80).sort((a, b) => b.pct - a.pct), weak: rated.filter((k) => k.pct < 70).sort((a, b) => a.pct - b.pct), untested: skills.filter((k) => k.total < SKILL_MIN) };
  }
  /** Minutos por destreza para una semana: más para lo flojo, menos para lo dominado. */
  function weeklySplit(S, hours) {
    const w = learnMetrics(S).skills.map((k) => [k.id, SKILLS[k.id] * (k.total < SKILL_MIN ? 1 : k.pct < 60 ? 1.6 : k.pct < 70 ? 1.3 : k.pct >= 85 ? 0.8 : 1)]), sum = w.reduce((n, x) => n + x[1], 0);
    return w.map(([id, x]) => ({ id, min: Math.round(((x / sum) * hours * 60) / 5) * 5 }));
  }
  /** Lista de comprobación antes del examen oficial del nivel objetivo (null si ese nivel no tiene). */
  function examReady(S, today, target) {
    if (!has(EXAMS, target)) return null;
    const m = learnMetrics(S), li = LEVELS.findIndex((L) => L.id === target), days = studiedDays(S, today);
    const checks = [['level', scalePos(S) >= CEFR_HOURS[target]], ['boss', levelDone(S, li)], ['placement', !!S.placed && diffDays(S.placed.day, today) <= 30], ['skills', m.skills.every((k) => k.total >= 30 && k.pct >= 75)], ['days', days >= 16]].map(([id, ok]) => ({ id, ok }));
    return { ...EXAMS[target], target, li, checks, done: checks.filter((c) => c.ok).length, ready: checks.every((c) => c.ok) };
  }

  /* ── Copia de seguridad ── */
  /** El sobre lleva solo el progreso: el nombre y el rol no salen del navegador ni siquiera aquí. */
  const makeBackup = (S, version, now) => ({ format: BACKUP.format, version: 1, origen: { herramienta: BACKUP.tool, version, generado: now }, tipo: BACKUP.type, proyecto: 'LemonByte', datos: [JSON.parse(JSON.stringify(S))] });
  /** Lee una copia. Devuelve { ok, state, when } o { ok: false, why } con why: 'big', 'json', 'other' (otra herramienta) o 'empty'. */
  function readBackup(text) {
    if (String(text).length > BACKUP.max) return { ok: false, why: 'big' };
    let raw;
    try { raw = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch { return { ok: false, why: 'json' }; }
    if (!raw || typeof raw !== 'object' || raw.format !== BACKUP.format || !raw.origen || raw.origen.herramienta !== BACKUP.tool || raw.tipo !== BACKUP.type) return { ok: false, why: 'other' };
    const state = sanitize(Array.isArray(raw.datos) ? raw.datos[0] : null);
    if (!state.xp && !state.plan && !state.unlocked && !['items', 'units', 'annex', 'reads', 'work', 'time', 'off'].some((k) => Object.keys(state[k]).length)) return { ok: false, why: 'empty' };
    const when = String(raw.origen.generado || '').slice(0, 10);
    return { ok: true, state, when: isDay(when) ? when : '' };
  }
  /** Une dos progresos quedándose con lo mejor de cada uno. La XP no se suma: dos copias del mismo progreso la contarían dos veces. */
  function mergeProgress(a, b) {
    const s = sanitize(a), o = sanitize(b), max = Math.max;
    s.xp = max(s.xp, o.xp); s.unlocked = max(s.unlocked, o.unlocked); s.updatedAt = max(s.updatedAt, o.updatedAt);
    if (o.daily.day > s.daily.day) s.daily = o.daily;
    else if (o.daily.day === s.daily.day) s.daily = { day: s.daily.day, xp: max(s.daily.xp, o.daily.xp), labs: max(s.daily.labs, o.daily.labs) };
    if (o.streak.last > s.streak.last || (o.streak.last === s.streak.last && o.streak.count > s.streak.count)) s.streak = o.streak;
    for (const [d, xp] of Object.entries(o.history)) s.history[d] = max(s.history[d] || 0, xp);
    for (const [k, v] of Object.entries(o.items)) { const c = s.items[k]; if (!c || v.box > c.box || (v.box === c.box && v.due > c.due)) s.items[k] = v; }
    for (const [k, v] of Object.entries(o.units)) { const c = s.units[k] || { best: 0 }; s.units[k] = { user: !!c.user || v.user, root: !!c.root || v.root, best: max(c.best, v.best) }; }
    for (const [k, v] of Object.entries(o.annex)) { const c = s.annex[k] || { best: 0, runs: 0 }; s.annex[k] = { best: max(c.best, v.best), runs: max(c.runs, v.runs) }; }
    for (const [k, v] of Object.entries(o.reads)) { const c = readState(s, k); s.reads[k] = { best: max(c.best, v.best), runs: max(c.runs, v.runs), ear: c.ear || v.ear }; }
    for (const [k, v] of Object.entries(o.work)) { const c = s.work[k] || { ok: false, n: 0 }; s.work[k] = { ok: c.ok || v.ok, n: max(c.n, v.n) }; }
    for (const [k, d] of Object.entries(o.badges)) if (!s.badges[k] || d < s.badges[k]) s.badges[k] = d;
    for (const k of Object.keys(s.stats)) s.stats[k] = max(s.stats[k], o.stats[k]);
    if (!s.plan) { s.plan = o.plan; s.goal = o.goal; }
    for (const k of ['time', 'off']) for (const [d, v] of Object.entries(o[k])) s[k][d] = max(s[k][d] || 0, v);
    for (const [k, v] of Object.entries(o.skills)) if (!s.skills[k] || v.total > s.skills[k].total) s.skills[k] = v;
    if (o.placed && (!s.placed || o.placed.day > s.placed.day)) s.placed = o.placed;
    return sanitize(s);
  }

  /** Resumen del perfil: lo conseguido en todo el curso, en números. */
  function summary(S, today) {
    const st = UNITS.map((u) => unitState(S, u.id)), open = maxOpenLevel(S);
    return {
      xp: S.xp, streak: liveStreak(S, today), level: LEVELS[open].id, levelName: LEVELS[open].name,
      users: st.filter((x) => x.user).length, roots: st.filter((x) => x.root).length, units: UNITS.length,
      badges: BADGES.filter((b) => S.badges[b.id]).length, badgesTotal: BADGES.length,
      annexDone: ANNEX_UNITS.filter((u) => annexState(S, u.id).best >= 100).length, annexTotal: ANNEX_UNITS.length,
      seen: ITEMS.length - boxCounts(S)[0], items: ITEMS.length,
    };
  }

  return { LEVELS, UNITS, UNIT_BY_ID, ITEMS, ITEM_BY_KEY, ANNEX_UNITS, ANNEX_BY_ID, ANNEX_ITEMS, scoreAnnex, annexState, annexPlan, READS, READ_BY_ID, scoreRead, readState, scoreWork, workState, BADGES, TIERS, KINDS, AUDIO_TYPES, BOXES, USER_FLAG, BOSS_GATE, DAILY_GOAL, PLAN_PACE, XP_OK, XP_COMBO, XP_ROOT, XP_ROOT_BOSS,
    dayOf, addDays, fresh, sanitize, unitState, unitsOf, contentOf, bossOf, bossNeed, bossOpen, canPlay, levelDone, maxOpenLevel, dueItems, nextUnit,
    grantXp, touchStreak, liveStreak, lastDays, srs, boxCounts, scoreUnit, award, placementLevel,
    norm, fold, gapOf, search, shuffle, distractors, makeEx, lessonPlan, reviewPlan, placementPlan, optionsFor, tilesFor, isCorrect, wordDiff, xpFor, activity, summary, dayPlan,
    CEFR, CEFR_HOURS, LEVEL_END, SKILL_OF, SKILL_MIN, EXAMS, diffDays, addTime, logOffline, recordSkill, dayMinutes, weekHours, scalePos, cefrAt, setPlan, goalReport, learnMetrics, weeklySplit, examReady,
    studyPlan, monthView, planIcs, makeBackup, readBackup, mergeProgress };
}

/* ── Perfil: nombre y rol de quien usa la app. Se guarda solo en su navegador y nunca se sincroniza. ── */
const DEFAULT_NAME = 'Alex';
const ROLES = {
  estudiante: { t: 'Estudiante', d: 'Instituto, FP o universidad', start: 'annex', tip: 'Empieza por el Anexo: gramática y vocabulario de inglés general, unidad a unidad.' },
  it: { t: 'Trabajo en IT o ciberseguridad', d: 'Sistemas, redes, desarrollo, pentest, GRC…', start: 'placement', tip: 'Haz la prueba de nivel: abre los niveles que ya dominas y vas directo al inglés de trabajo.' },
  empleo: { t: 'Busco trabajo en IT', d: 'Preparo entrevistas y el día a día en inglés', start: 'labs', tip: 'Sigue los laboratorios en orden: del B1 en adelante es inglés de IT y del cliente.' },
  otro: { t: 'Aprendo por mi cuenta', d: 'Por gusto, viajes o curiosidad', start: 'home', tip: 'Ve a tu ritmo: un lab al día y el repaso hacen el resto.' },
};
/** Nombre limpio: solo letras (con tildes), espacios, guiones y apóstrofos; como mucho 24 caracteres. */
const cleanName = (v) => String(v == null ? '' : v).normalize('NFC').replace(/[^\p{L}\p{M}' -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24).trim();
/** Perfil válido o null: lo desconocido se descarta, como en sanitize(). */
function cleanProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return { name: cleanName(raw.name), role: Object.prototype.hasOwnProperty.call(ROLES, raw.role) ? raw.role : '' };
}
/** Iniciales para el avatar: la primera letra de las dos primeras palabras del nombre. */
const initials = (name) => cleanName(name).split(/[\s-]+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w.replace(/^'+/, ''))[0] || '').join('').toUpperCase();
/** Sustituye {name} en todo el contenido (textos de niveles y del Anexo) por el nombre de quien estudia. */
function personalize(content, name) {
  const n = cleanName(name) || DEFAULT_NAME;
  const fill = (v) => (typeof v === 'string' ? v.split('{name}').join(n) : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)])) : v);
  return fill(content);
}

/* ── Itinerarios (0.8.0, «Inglés para todos»): el contenido es general por defecto y pasa a inglés de IT
 *    con los roles de IT. Un lab con `track` solo sale en su itinerario; sin `track`, en los dos. Cada
 *    itinerario tiene sus 100 labs y el progreso se guarda por lab, así que cambiar de rol no borra nada. ── */
const TRACKS = {
  general: { t: 'Inglés general', d: 'Estudios, viajes, casa, ocio y el día a día' },
  it: { t: 'Inglés de IT', d: 'Del B1 en adelante: incidencias, redes, ciberseguridad, GRC y el cliente' },
};
const trackOf = (role) => (role === 'it' || role === 'empleo' ? 'it' : 'general');
function forTrack(levels, track) {
  const t = Object.prototype.hasOwnProperty.call(TRACKS, track) ? track : 'general';
  return levels.map((L) => ({ ...L, name: t === 'general' && L.nameGeneral ? L.nameGeneral : L.name, units: L.units.filter((u) => !u.track || u.track === t) }));
}

/** Lecturas del itinerario: las comunes (A0–A2) y, desde el B1, las suyas. */
const forReads = (reads, track) => reads.filter((x) => !x.track || x.track === (track === 'it' ? 'it' : 'general'));

const API = { build, forReads, personalize, cleanName, cleanProfile, initials, ROLES, DEFAULT_NAME, TRACKS, trackOf, forTrack };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else root.LemonByteEngine = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
