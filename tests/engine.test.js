/* Pruebas del motor y del contenido de LemonByte: node --test tests/engine.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LEVELS, ANNEX } = require('../app/src/content/index.js');
const { build, personalize, cleanName, cleanProfile, initials, ROLES, DEFAULT_NAME, TRACKS, trackOf, forTrack } = require('../app/src/engine.js');

// Las pruebas de siempre usan el itinerario de IT; las del itinerario general están al final
const E = build(forTrack(LEVELS, 'it'), ANNEX, LEVELS);
const EG = build(forTrack(LEVELS, 'general'), ANNEX, LEVELS);
const D = '2026-10-19';
const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const winAll = (S, list, acc = 80) => list.forEach((u) => E.scoreUnit(S, u.id, acc));

/* ── Contenido ── */
test('contenido: 6 niveles del MCER y exactamente 100 laboratorios (94 de contenido y 6 jefes)', () => {
  assert.deepEqual(LEVELS.map((L) => L.id), ['A0', 'A1', 'A2', 'B1', 'B2', 'C1']);
  assert.equal(E.UNITS.length, 100);
  assert.equal(E.UNITS.filter((u) => u.boss).length, 6);
  assert.deepEqual(LEVELS.map((L, li) => E.unitsOf(li).length), [14, 16, 18, 18, 18, 16]);
  for (const u of E.UNITS.filter((x) => !x.boss)) assert.equal(u.items.length, 8, u.id);
  assert.equal(E.ITEMS.length, 752);
});

test('contenido: identificadores únicos y cada expresión completa y sin HTML', () => {
  assert.equal(new Set(E.UNITS.map((u) => u.id)).size, 100);
  for (const it of E.ITEMS) {
    for (const f of ['en', 'es', 'exEn', 'exEs']) assert.ok(typeof it[f] === 'string' && it[f].trim(), `${it.key}.${f}`);
    assert.doesNotMatch(Object.values(it).join(' '), /[<>]/, it.key);
  }
});

test('contenido: sin expresiones repetidas dentro de un nivel, ni en inglés ni en español (las opciones serían ambiguas)', () => {
  for (const L of LEVELS) {
    const items = E.ITEMS.filter((x) => x.level === L.id);
    const en = items.map((x) => E.norm(x.en)), es = items.map((x) => x.es.toLowerCase());
    assert.equal(new Set(en).size, en.length, `${L.id} inglés`);
    assert.equal(new Set(es).size, es.length, `${L.id} español`);
  }
});

test('contenido: cada ejemplo contiene su expresión como palabra completa (para el ejercicio de hueco)', () => {
  assert.deepEqual(E.ITEMS.filter((it) => !E.gapOf(it)).map((it) => `${it.key} «${it.en}»`), []);
  const g = E.gapOf(E.ITEMS.find((x) => x.en === "o'clock"));
  assert.equal(g.before + g.word + g.after, "It is five o'clock.");
});

test('fases: cada nivel tiene labs fáciles, medios y difíciles en ese orden, y termina en un jefe insane', () => {
  LEVELS.forEach((L, li) => {
    const tiers = E.unitsOf(li).map((u) => u.tier);
    assert.equal(tiers.at(-1), 'insane', L.id);
    const order = ['facil', 'media', 'dificil', 'insane'];
    for (let i = 1; i < tiers.length; i++) assert.ok(order.indexOf(tiers[i]) >= order.indexOf(tiers[i - 1]), `${L.id} orden`);
    for (const t of order) assert.ok(tiers.includes(t), `${L.id} tiene ${t}`);
  });
});

test('variedad: los cuatro tipos de lab aparecen en cada nivel y cada tipo cambia los ejercicios', () => {
  LEVELS.forEach((L, li) => assert.deepEqual(new Set(E.contentOf(li).map((u) => u.kind)), new Set(['mixto', 'oido', 'frases', 'escritura']), L.id));
  const count = (id, t) => E.lessonPlan(id, { rng: seeded() }).filter((x) => x.type === t).length;
  const oido = E.contentOf(0).find((u) => u.kind === 'oido').id;
  const frases = E.contentOf(0).find((u) => u.kind === 'frases').id;
  assert.ok(E.lessonPlan(oido, { rng: seeded() }).filter((x) => E.AUDIO_TYPES.includes(x.type)).length >= 6, 'el lab de oído es sobre todo escucha');
  assert.ok(count(oido, 'dictation') >= 1 && count(oido, 'listenbuild') >= 1, 'y trae dictado y «ordena lo que oyes»');
  assert.ok(count(frases, 'build') >= 4, 'el lab de frases es sobre todo ordenar');
});

/* ── Ejercicios ── */
test('gapOf no corta dentro de otra palabra', () => {
  assert.equal(E.gapOf({ en: 'one', exEn: 'Someone has one key.' }).before, 'Someone has ');
  assert.equal(E.gapOf({ en: 'ten', exEn: 'Written often.' }), null);
});

test('norm: mayúsculas, apóstrofos tipográficos y puntuación no penalizan', () => {
  assert.equal(E.norm('  I DON’T understand!! '), "i don't understand");
  assert.equal(E.norm('Kind regards, Yoandy'), E.norm('kind regards yoandy'));
});

test('cada ejercicio de las 752 expresiones tiene exactamente una respuesta correcta entre sus opciones o fichas', () => {
  const rng = seeded();
  for (const it of E.ITEMS) {
    for (const t of ['meaning', 'reverse', 'listen', 'gap', 'build', 'type', 'dictation', 'listenbuild']) {
      const ex = E.makeEx(it, t);
      const opts = E.optionsFor(ex, rng);
      if (opts) {
        assert.equal(opts.length, 4, `${it.key} ${ex.type}`);
        assert.equal(opts.filter((o) => E.isCorrect(ex, o)).length, 1, `${it.key} ${ex.type}`);
      }
      if (ex.type === 'dictation') assert.ok(E.isCorrect(ex, it.exEn) && it.exEn.split(' ').length <= 8, `${it.key}: dictado corto y resoluble`);
      if (ex.type === 'build' || ex.type === 'listenbuild') { const tiles = E.tilesFor(ex, rng); for (const w of it.exEn.split(' ')) assert.ok(tiles.includes(w), `${it.key}: falta «${w}»`); }
    }
  }
});

test('makeEx adapta el ejercicio: sin audio no hay escucha; frases largas no se ordenan; expresiones largas no se escriben', () => {
  assert.equal(E.makeEx(E.ITEMS[0], 'listen', false).type, 'meaning');
  const long = E.ITEMS.find((x) => x.exEn.split(' ').length > 9);
  assert.equal(E.makeEx(long, 'build').type, 'gap');
  assert.equal(E.makeEx(E.ITEMS.find((x) => x.en.split(' ').length > 3), 'type').type, 'reverse');
});

test('un lab normal son 10 ejercicios con sus 8 expresiones; el jefe, 12 retos de todo el nivel', () => {
  const plan = E.lessonPlan('a0-1', { rng: seeded() });
  assert.equal(plan.length, 10);
  assert.equal(new Set(plan.map((x) => x.item.key)).size, 8);
  const boss = E.lessonPlan('a0-jefe', { rng: seeded() });
  assert.equal(boss.length, 12);
  assert.ok(boss.every((x) => x.item.level === 'A0'));
  assert.ok(new Set(boss.map((x) => x.item.unit)).size >= 5, 'mezcla varios labs');
});

/* ── Progreso ── */
test('flags: user con 70 %, root sin fallos; el jefe da más bonificación', () => {
  const S = E.fresh();
  assert.deepEqual(E.scoreUnit(S, 'a0-1', 60), { newUser: false, newRoot: false, bonus: 0 });
  assert.deepEqual(E.scoreUnit(S, 'a0-1', 70), { newUser: true, newRoot: false, bonus: 0 });
  assert.deepEqual(E.scoreUnit(S, 'a0-1', 100), { newUser: false, newRoot: true, bonus: E.XP_ROOT });
  assert.equal(E.scoreUnit(S, 'a0-jefe', 100).bonus, E.XP_ROOT_BOSS);
  E.scoreUnit(S, 'a0-1', 80);
  assert.equal(E.unitState(S, 'a0-1').best, 100, 'el mejor resultado no baja');
});

test('jefe final: se abre con el 75 % de los labs del nivel; el nivel siguiente, al derrotarlo', () => {
  const S = E.fresh();
  const content = E.contentOf(0), boss = E.bossOf(0);
  assert.equal(E.bossNeed(0), Math.ceil(content.length * 0.75));
  assert.equal(E.canPlay(S, content[5]), true, 'los labs del nivel abierto se juegan en cualquier orden');
  winAll(S, content.slice(0, E.bossNeed(0) - 1));
  assert.equal(E.canPlay(S, boss), false);
  E.scoreUnit(S, content[E.bossNeed(0) - 1].id, 80);
  assert.equal(E.canPlay(S, boss), true);
  assert.equal(E.maxOpenLevel(S), 0);
  assert.equal(E.canPlay(S, E.contentOf(1)[0]), false);
  E.scoreUnit(S, boss.id, 75);
  assert.equal(E.maxOpenLevel(S), 1);
  assert.equal(E.canPlay(S, E.contentOf(1)[0]), true);
});

test('siguiente lab: primero los pendientes del nivel, luego el jefe, luego el nivel siguiente', () => {
  const S = E.fresh();
  assert.equal(E.nextUnit(S).id, 'a0-1');
  winAll(S, E.contentOf(0));
  assert.equal(E.nextUnit(S).id, 'a0-jefe');
  E.scoreUnit(S, 'a0-jefe', 80);
  assert.equal(E.nextUnit(S).id, 'a1-1');
});

test('repaso espaciado: acertar sube de caja (1, 3, 7, 14, 30 días) y fallar vuelve a la caja 1', () => {
  const S = E.fresh();
  const k = E.ITEMS[0].key;
  const dues = [];
  for (let i = 0; i < 6; i++) { E.srs(S, k, true, D); dues.push(S.items[k].due); }
  assert.deepEqual(dues, ['2026-10-20', '2026-10-22', '2026-10-26', '2026-11-02', '2026-11-18', '2026-11-18']);
  E.srs(S, k, false, D);
  assert.deepEqual(S.items[k], { box: 1, due: '2026-10-20' });
  assert.deepEqual(E.dueItems(S, '2026-10-20'), [k]);
  const c = E.boxCounts(S);
  assert.equal(c[1], 1);
  assert.equal(c.reduce((a, b) => a + b), 752);
});

test('racha: sube con días seguidos, no cuenta dos veces el mismo día y se reinicia si se salta uno', () => {
  const S = E.fresh();
  E.touchStreak(S, '2026-10-17'); E.touchStreak(S, '2026-10-18'); E.touchStreak(S, '2026-10-18');
  assert.equal(S.streak.count, 2);
  assert.equal(E.liveStreak(S, '2026-10-19'), 2);
  assert.equal(E.liveStreak(S, '2026-10-20'), 0);
  E.touchStreak(S, '2026-10-20');
  assert.equal(S.streak.count, 1);
  assert.equal(E.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(E.addDays('2026-03-01', -1), '2026-02-28');
});

test('meta diaria e historial: la meta se reinicia cada día y el historial guarda la XP por día', () => {
  const S = E.fresh();
  E.grantXp(S, 30, '2026-10-18'); E.grantXp(S, 30, '2026-10-18');
  E.grantXp(S, 10, D);
  assert.deepEqual(S.daily, { day: D, xp: 10, labs: 0 });
  assert.equal(S.xp, 70);
  assert.deepEqual(E.lastDays(S, D, 3), [{ day: '2026-10-17', xp: 0 }, { day: '2026-10-18', xp: 60 }, { day: D, xp: 10 }]);
});

test('XP: 10 por acierto y +2 desde el tercer acierto seguido', () => {
  assert.deepEqual([1, 2, 3, 4].map(E.xpFor), [10, 10, 12, 12]);
});

/* ── Insignias ── */
test('insignias: se conceden una sola vez y devuelven solo las nuevas', () => {
  const S = E.fresh();
  E.scoreUnit(S, 'a0-1', 100);
  S.xp = 600;
  assert.deepEqual(E.award(S, D).map((b) => b.id).sort(), ['first-flag', 'perfect', 'xp-500']);
  assert.deepEqual(E.award(S, D), []);
  assert.deepEqual(E.award(S, D, ['review']).map((b) => b.id), ['review']);
});

test('insignias de hora, combo y triplete', () => {
  const S = E.fresh();
  assert.deepEqual(E.award(S, D, [], { hour: 7 }).map((b) => b.id), ['early']);
  assert.deepEqual(E.award(S, D, [], { hour: 23 }).map((b) => b.id), ['night']);
  assert.deepEqual(E.award(S, D, [], { hour: 12 }), []);
  S.stats.bestCombo = 10; S.daily = { day: D, xp: 0, labs: 3 };
  assert.deepEqual(E.award(S, D).map((b) => b.id).sort(), ['combo-10', 'triple']);
});

test('insignias de laboratorios, jefe y nivel', () => {
  const S = E.fresh();
  winAll(S, E.contentOf(0).slice(0, 10));
  assert.ok(E.award(S, D).some((b) => b.id === 'labs-10'));
  E.scoreUnit(S, 'a0-jefe', 90);
  const ids = E.award(S, D).map((b) => b.id);
  assert.ok(ids.includes('boss') && ids.includes('level-A0'));
  winAll(S, E.UNITS);
  assert.ok(E.award(S, D).some((b) => b.id === 'labs-100'));
});

test('insignias: «Pentester bilingüe» pide root flag en los tres labs de pentest del B2', () => {
  const S = E.fresh();
  E.scoreUnit(S, 'b2-1', 100); E.scoreUnit(S, 'b2-2', 100);
  assert.ok(!E.award(S, D).some((b) => b.id === 'pentester'));
  E.scoreUnit(S, 'b2-17', 100);
  assert.ok(E.award(S, D).some((b) => b.id === 'pentester'));
});

test('insignias: cada una con icono, título y descripción, sin repetir identificador', () => {
  assert.equal(new Set(E.BADGES.map((b) => b.id)).size, E.BADGES.length);
  assert.equal(E.BADGES.length, 29);
  for (const b of E.BADGES) assert.ok(b.icon && b.t && b.d, b.id);
});

/* ── Prueba de nivel y búsqueda ── */
test('prueba de nivel: dos preguntas por nivel; se para en el primer nivel con un fallo', () => {
  assert.equal(E.placementPlan({ rng: seeded() }).length, 12);
  const ok = (li) => [{ li, ok: true }, { li, ok: true }];
  assert.deepEqual(E.placementLevel([...ok(0), ...ok(1), { li: 2, ok: true }, { li: 2, ok: false }]), { reached: 2, open: 2 });
  assert.deepEqual(E.placementLevel([{ li: 0, ok: false }]), { reached: 0, open: 0 });
  assert.deepEqual(E.placementLevel([0, 1, 2, 3, 4, 5].flatMap(ok)), { reached: 6, open: 5 });
});

test('búsqueda: encuentra labs y expresiones sin acentos, en los dos idiomas', () => {
  assert.ok(E.search('informe').units.some((u) => u.id === 'b2-1'));
  assert.ok(E.search('reunion').items.some((it) => it.en === 'meeting'), 'sin tilde encuentra «reunión»');
  assert.ok(E.search('kick').items.some((it) => it.en === 'kick-off'));
  assert.deepEqual(E.search('a'), { units: [], annex: [], items: [] }, 'una letra no busca');
});

/* ── Saneado ── */
test('sanitize: un progreso manipulado o corrupto no rompe la app ni cuela datos', () => {
  const S = E.sanitize({
    xp: -50, updatedAt: 'x', streak: { count: 1e12, last: '2026-10-19' }, unlocked: 99,
    history: { '2026-10-19': 40, hack: 5, '<x>': 1 },
    items: { 'a0-1:0': { box: 99, due: '2026-10-19' }, 'zz:1': { box: 1, due: '2026-10-19' }, 'a0-1:1': { box: 1, due: '<img>' } },
    units: { 'a0-1': { user: 'yes', root: true, best: 900 }, evil: { user: true } },
    badges: { perfect: '2026-10-19', fake: '2026-10-19', 'xp-500': '<script>' },
    stats: { listen: 3, hack: 1 }, __proto__: { polluted: true },
  });
  assert.equal(S.xp, 0);
  assert.equal(S.streak.count, 100000);
  assert.equal(S.unlocked, 5);
  assert.deepEqual(S.history, { '2026-10-19': 40 });
  assert.deepEqual(S.items, { 'a0-1:0': { box: 5, due: '2026-10-19' } });
  assert.deepEqual(S.units, { 'a0-1': { user: false, root: true, best: 100 } });
  assert.deepEqual(S.badges, { perfect: '2026-10-19' });
  assert.deepEqual(S.stats, { listen: 3, build: 0, type: 0, lessons: 0, bestCombo: 0 });
  assert.equal({}.polluted, undefined);
  assert.deepEqual(E.sanitize(null), E.fresh());
});

test('sanitize: el progreso de la versión anterior (HERMES 0.1) se conserva', () => {
  const old = { v: 1, xp: 136, daily: { day: D, xp: 136 }, streak: { count: 1, last: D }, items: { 'a0-1:0': { box: 1, due: D } }, units: { 'a0-1': { user: true, root: true, best: 100 } }, badges: { 'first-flag': D }, unlocked: 0, stats: { listen: 2, build: 1, type: 1, lessons: 1 } };
  const S = E.sanitize(old);
  assert.equal(S.xp, 136);
  assert.deepEqual(S.units['a0-1'], { user: true, root: true, best: 100 });
  assert.equal(S.badges['first-flag'], D);
  assert.equal(S.daily.labs, 0);
});

/* ── Anexo ── */
test('anexo: catorce unidades completas, sin tocar los 100 labs ni las 752 expresiones', () => {
  assert.equal(E.ANNEX_UNITS.length, 14);
  assert.equal(E.UNITS.length, 100);
  assert.equal(E.ITEMS.length, 752);
  assert.deepEqual(E.ANNEX_UNITS.map((u) => u.id), Array.from({ length: 14 }, (_, i) => `ax-${i + 1}`));
  for (const u of E.ANNEX_UNITS) {
    assert.ok(u.es && u.en && u.sum, u.id);
    assert.equal(u.items.length, 10, `${u.id}: diez expresiones para los diez ejercicios`);
    assert.ok(u.grammar.length >= 2, `${u.id}: al menos dos puntos de gramática`);
    for (const g of u.grammar) {
      assert.ok(g.t && g.when.length && g.form.length && g.ex.length && g.tip, `${u.id} · ${g.t}`);
      for (const [k, v] of g.form) assert.ok(k && v, `${u.id} · ${g.t}: fila de forma completa`);
      for (const [en, es] of g.ex) assert.ok(en && es, `${u.id} · ${g.t}: ejemplo con traducción`);
    }
    assert.ok(u.vocab.length >= 3 && u.vocab.every((v) => v.t && v.words.length >= 5), `${u.id}: vocabulario por grupos`);
    assert.ok(u.phrases.length >= 3, `${u.id}: frases útiles`);
  }
});

test('anexo: los 110 verbos irregulares, una vez cada uno y con sus tres formas', () => {
  const irr = E.ANNEX_UNITS.slice(9);
  assert.deepEqual(irr.map((u) => u.id), ['ax-10', 'ax-11', 'ax-12', 'ax-13', 'ax-14']);
  const rows = irr.flatMap((u) => u.vocab.flatMap((v) => v.words)).filter(([en]) => !/^come back /.test(en));
  for (const [en, es] of rows) assert.ok(en.split(' · ').length === 3 && es, `«${en}»: base · pasado · participio y su traducción`);
  const bases = rows.map(([en]) => en.split(' · ')[0]);
  assert.equal(bases.length, 110);
  assert.equal(new Set(bases).size, 110, 'ningún verbo repetido');
  const forms = Object.fromEntries(rows.map(([en]) => [en.split(' · ')[0], en.split(' · ')]));
  assert.deepEqual(forms.go, ['go', 'went', 'gone']);
  assert.deepEqual(forms.put, ['put', 'put', 'put']);
  assert.deepEqual(forms.buy, ['buy', 'bought', 'bought']);
  assert.deepEqual(forms.sing, ['sing', 'sang', 'sung']);
  // Cada práctica usa formas de pasado o de participio de su propia unidad.
  for (const u of irr) {
    const own = new Set(u.vocab.flatMap((v) => v.words).flatMap(([en]) => en.split(' · ').slice(1)).flatMap((f) => f.split(' / ')));
    for (const it of u.items) assert.ok(it[0].split(' ').some((w) => own.has(w)), `${u.id}: «${it[0]}» practica un verbo de la unidad`);
  }
});

test('anexo: ningún texto lleva HTML y los asteriscos de resaltado van por parejas', () => {
  const texts = [];
  const walk = (v) => { if (typeof v === 'string') texts.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(ANNEX);
  for (const t of texts) {
    assert.doesNotMatch(t, /[<>]/, t);
    assert.equal((t.match(/\*/g) || []).length % 2, 0, `asteriscos desparejados: ${t}`);
  }
});

test('anexo: expresiones sin repetir en su unidad, con el ejemplo que las contiene y una sola respuesta correcta', () => {
  for (const u of E.ANNEX_UNITS) {
    const items = E.ANNEX_ITEMS.filter((x) => x.unit === u.id);
    assert.equal(new Set(items.map((x) => E.norm(x.en))).size, items.length, `${u.id} inglés`);
    assert.equal(new Set(items.map((x) => x.es.toLowerCase())).size, items.length, `${u.id} español`);
  }
  assert.deepEqual(E.ANNEX_ITEMS.filter((it) => !E.gapOf(it)).map((it) => `${it.key} «${it.en}»`), []);
  const rng = seeded(3);
  for (const it of E.ANNEX_ITEMS) {
    for (const t of ['meaning', 'reverse', 'listen', 'gap', 'build', 'type']) {
      const ex = E.makeEx(it, t);
      const opts = E.optionsFor(ex, rng);
      if (opts) {
        assert.equal(opts.filter((o) => E.norm(o) === E.norm(ex.correct)).length, 1, `${it.key} ${ex.type}`);
        assert.ok(opts.every((o) => E.ANNEX_ITEMS.some((x) => x.unit === it.unit && (x.en === o || x.es === o))), `${it.key}: los distractores salen de la misma unidad`);
      }
      if (ex.type === 'build') {
        const tiles = E.tilesFor(ex, rng);
        for (const w of ex.correct.split(' ')) assert.ok(tiles.includes(w), `${it.key}: falta la ficha «${w}»`);
      }
    }
  }
});

test('anexo: la práctica son los diez ejercicios del lab mixto con las expresiones de la unidad', () => {
  const plan = E.annexPlan('ax-3', { rng: seeded() });
  assert.equal(plan.length, 10);
  assert.ok(plan.every((x) => x.item.unit === 'ax-3'));
  assert.equal(new Set(plan.map((x) => x.item.key)).size, 10, 'cada expresión sale una vez');
  assert.ok(E.annexPlan('ax-1', { canSpeak: false }).every((x) => x.type !== 'listen'), 'sin voz no hay escucha');
});

test('anexo: guarda el mejor acierto, cuenta las prácticas y da XP extra solo la primera vez sin fallos', () => {
  const S = E.fresh();
  assert.deepEqual(E.annexState(S, 'ax-2'), { best: 0, runs: 0 });
  assert.deepEqual(E.scoreAnnex(S, 'ax-2', 60), { record: true, bonus: 0 });
  assert.deepEqual(E.scoreAnnex(S, 'ax-2', 100), { record: true, bonus: E.XP_ROOT });
  assert.deepEqual(E.scoreAnnex(S, 'ax-2', 100), { record: false, bonus: 0 });
  assert.deepEqual(E.scoreAnnex(S, 'ax-2', 40), { record: false, bonus: 0 });
  assert.deepEqual(E.annexState(S, 'ax-2'), { best: 100, runs: 4 });
  assert.equal(E.unitState(S, 'a0-1').user, false, 'el Anexo no da flags de los labs');
});

test('anexo: sus expresiones entran en el repaso y en la búsqueda; el progreso manipulado se sanea', () => {
  const S = E.fresh();
  E.srs(S, 'ax-3:0', true, D);
  assert.deepEqual(E.dueItems(S, E.addDays(D, 1)), ['ax-3:0']);
  assert.equal(E.reviewPlan(['ax-3:0'])[0].item.unit, 'ax-3');
  assert.equal(E.boxCounts(S).reduce((a, b) => a + b), 752, 'la memoria de Progreso sigue contando las 752 del curso');
  const r = E.search('comida');
  assert.ok(r.annex.some((u) => u.id === 'ax-3'));
  assert.ok(E.search('boniato').items.some((it) => it.key.startsWith('ax-3:')));
  const T = E.sanitize({ items: { 'ax-3:0': { box: 2, due: D }, 'ax-99:0': { box: 1, due: D } }, annex: { 'ax-1': { best: 900, runs: -3 }, 'ax-0': { best: 50 }, __proto__: { best: 1 } } });
  assert.deepEqual(T.items, { 'ax-3:0': { box: 2, due: D } });
  assert.deepEqual(T.annex, { 'ax-1': { best: 100, runs: 0 } });
  assert.deepEqual(E.sanitize({}).annex, {});
});

/* ── Perfil y personalización ── */
test('perfil: el nombre se limpia (solo letras, espacios, guiones y apóstrofos; 24 caracteres)', () => {
  assert.equal(cleanName('  Ana   María '), 'Ana María');
  assert.equal(cleanName("Seán O'Neil-Ruiz"), "Seán O'Neil-Ruiz");
  assert.equal(cleanName('<img src=x onerror=alert(1)>'), 'img srcx onerroralert');
  assert.equal(cleanName('{name}'), 'name', 'no puede volver a meter la marca');
  assert.equal(cleanName('x'.repeat(40)).length, 24);
  assert.equal(cleanName(null), '');
  assert.equal(cleanName(42), '');
});

test('perfil: se sanea como el progreso; un rol inventado o heredado se descarta', () => {
  assert.equal(cleanProfile(null), null);
  assert.equal(cleanProfile('Ana'), null);
  assert.deepEqual(cleanProfile({ name: 'Ana', role: 'estudiante', extra: 1 }), { name: 'Ana', role: 'estudiante' });
  assert.deepEqual(cleanProfile({ name: 'Ana', role: '__proto__' }), { name: 'Ana', role: '' });
  assert.deepEqual(cleanProfile({ name: 'Ana', role: 'toString' }), { name: 'Ana', role: '' });
  assert.deepEqual(Object.keys(ROLES), ['estudiante', 'it', 'empleo', 'otro']);
  for (const r of Object.values(ROLES)) assert.ok(r.t && r.d && r.tip && ['annex', 'placement', 'labs', 'home'].includes(r.start));
});

test('personalización: {name} se cambia por el nombre en todo el contenido y nada menciona al autor', () => {
  const P = build(personalize(LEVELS, 'Ana María'), personalize(ANNEX, 'Ana María'));
  const raw = JSON.stringify([LEVELS, ANNEX]);
  assert.ok(raw.includes('{name}'), 'el contenido usa la marca {name}');
  assert.doesNotMatch(raw, /Yoandy/, 'ningún ejercicio lleva el nombre del autor');
  const all = JSON.stringify([P.ITEMS, P.ANNEX_ITEMS]);
  assert.ok(!all.includes('{name}'));
  const it = P.ITEMS.find((x) => x.en === 'name');
  assert.equal(it.exEn, 'My name is Ana María.');
  assert.equal(it.exEs, 'Me llamo Ana María.');
  assert.equal(P.ITEMS.find((x) => x.en === 'kind regards').exEn, 'Kind regards, Ana María');
  assert.equal(build(personalize(LEVELS, '')).ITEMS.find((x) => x.en === 'name').exEn, `My name is ${DEFAULT_NAME}.`);
  assert.equal(build(personalize(LEVELS, '<b>')).ITEMS.find((x) => x.en === 'name').exEn, 'My name is b.');
  // el ejercicio de ordenar sigue teniendo una sola solución con un nombre de dos palabras
  const ex = P.makeEx(it, 'build');
  const tiles = P.tilesFor(ex, seeded(5));
  for (const w of ex.correct.split(' ')) assert.ok(tiles.includes(w), w);
  assert.equal(P.gapOf(it).word, 'name');
  assert.equal(LEVELS[0].units[1].items[0][2], 'My name is {name}.', 'personalize no modifica el original');
});

/* ── Audio: dictado y «ordena lo que oyes» ── */
test('audio: sin voz en el dispositivo, el dictado y «ordena lo que oyes» pasan a ordenar leyendo', () => {
  const it = E.ITEMS.find((x) => x.exEn.split(' ').length <= 8);
  assert.equal(E.makeEx(it, 'dictation').type, 'dictation');
  assert.equal(E.makeEx(it, 'dictation', false).type, 'build');
  assert.equal(E.makeEx(it, 'listenbuild', false).type, 'build');
  assert.equal(E.makeEx(it, 'dictation').correct, it.exEn);
  const mid = E.ITEMS.find((x) => { const n = x.exEn.split(' ').length; return n > 8 && n <= 9; });
  if (mid) assert.equal(E.makeEx(mid, 'dictation').type, 'listenbuild', 'frase de 9 palabras: se ordena en vez de dictarse');
  const long = E.ITEMS.find((x) => x.exEn.split(' ').length > 9);
  assert.equal(E.makeEx(long, 'dictation').type, 'listen');
  assert.ok(E.lessonPlan(E.contentOf(0).find((u) => u.kind === 'oido').id, { canSpeak: false }).every((x) => !E.AUDIO_TYPES.includes(x.type)), 'sin voz, ningún ejercicio de audio');
});

test('audio: el dictado perdona mayúsculas, puntuación y contracciones, pero no una palabra mal', () => {
  const ex = { type: 'dictation', correct: "Sorry, I don't understand." };
  assert.ok(E.isCorrect(ex, "sorry i don't understand"));
  assert.ok(E.isCorrect(ex, 'Sorry I do not understand!'));
  assert.ok(E.isCorrect(ex, '  SORRY,   I DON’T UNDERSTAND. '));
  assert.ok(!E.isCorrect(ex, 'Sorry I dont understand'));
  assert.ok(!E.isCorrect(ex, 'Sorry I understand'));
  assert.ok(E.isCorrect({ type: 'dictation', correct: "I can't come." }, 'I cannot come'));
  assert.ok(E.isCorrect({ type: 'dictation', correct: "We'll see." }, 'we will see'));
  assert.ok(!E.isCorrect({ type: 'type', correct: "don't" }, 'do not'), 'fuera del dictado no cambia nada');
});

test('audio: wordDiff marca solo las palabras que faltan o están mal, aunque sobre o falte alguna', () => {
  const marks = (v, c) => E.wordDiff(v, c).filter((d) => !d.ok).map((d) => d.w);
  assert.deepEqual(marks("sorry i do not understan", "Sorry, I don't understand."), ['understand.']);
  assert.deepEqual(marks('I really like the plot', 'I like the plot.'), []);
  assert.deepEqual(marks('I the plot', 'I like the plot.'), ['like']);
  assert.deepEqual(marks('', 'Hi there.'), ['Hi', 'there.']);
});

/* ── Página «Tu perfil» ── */
test('perfil: iniciales del avatar, saneadas y de como mucho dos palabras', () => {
  assert.equal(initials('maría josé pérez'), 'MJ');
  assert.equal(initials('Ana-Lucía'), 'AL');
  assert.equal(initials("o'neil"), 'O');
  assert.equal(initials('Ñoño'), 'Ñ');
  assert.equal(initials(''), '');
  assert.equal(initials(null), '');
  assert.equal(initials('<img src=x>'), 'IS', 'los símbolos se descartan antes de sacar iniciales');
});

test('perfil: la actividad son 15 semanas de lunes a domingo, con intensidad según la meta diaria', () => {
  const S = E.fresh(); // 2026-10-19 es lunes
  Object.assign(S.history, { [D]: 2 * E.DAILY_GOAL, '2026-10-18': E.DAILY_GOAL, '2026-10-17': E.DAILY_GOAL - 1, '2026-10-15': 1, '2026-06-01': 999 });
  const a = E.activity(S, D);
  assert.equal(a.days.length, 105);
  assert.equal(new Date(a.days[0].day + 'T00:00:00Z').getUTCDay(), 1, 'empieza en lunes');
  assert.equal(a.days.at(-1).day, '2026-10-25', 'acaba el domingo de esta semana');
  assert.ok(a.days.filter((d) => d.future).every((d) => d.day > D && d.xp === 0), 'los días que faltan de la semana no cuentan');
  const lv = Object.fromEntries(a.days.map((d) => [d.day, d.lvl]));
  assert.deepEqual([lv[D], lv['2026-10-18'], lv['2026-10-17'], lv['2026-10-15'], lv['2026-10-16']], [4, 3, 2, 1, 0]);
  assert.equal(a.active, 4, 'lo de fuera de las 15 semanas no entra');
  assert.equal(a.total, 2 * E.DAILY_GOAL + E.DAILY_GOAL + E.DAILY_GOAL - 1 + 1);
  assert.equal(a.goalDays, 2);
  assert.equal(a.best, 3, 'mejor racha dentro del periodo');
  assert.equal(E.activity(E.fresh(), D).total, 0);
});

test('perfil: el resumen cuenta flags, insignias, Anexo dominado y expresiones vistas', () => {
  const S = E.fresh();
  const z = E.summary(S, D);
  assert.deepEqual([z.xp, z.users, z.roots, z.badges, z.annexDone, z.seen, z.level], [0, 0, 0, 0, 0, 0, 'A0']);
  assert.equal(z.units, 100); assert.equal(z.items, 752); assert.equal(z.annexTotal, 14); assert.equal(z.badgesTotal, E.BADGES.length);
  E.scoreUnit(S, E.unitsOf(0)[0].id, 100);
  E.scoreAnnex(S, 'ax-1', 100); E.scoreAnnex(S, 'ax-2', 90);
  E.srs(S, E.ITEMS[0].key, true, D);
  S.badges['first-flag'] = D;
  const s = E.summary(S, D);
  assert.deepEqual([s.users, s.roots, s.annexDone, s.seen, s.badges], [1, 1, 1, 1, 1]);
});

test('plan de hoy: sin nada visto no hay repaso; las tareas se marcan solas con lo que haces', () => {
  const S = E.fresh();
  let p = E.dayPlan(S, D);
  assert.deepEqual(p.tasks.map((t) => t.id), ['lab', 'goal'], 'sin expresiones vistas no hay nada que repasar');
  assert.deepEqual([p.done, p.total, p.status, p.xp], [0, 2, 'todo', 0]);
  assert.equal(p.tasks[0].unit, E.nextUnit(S).id);
  E.srs(S, E.ITEMS[0].key, true, D);           // vuelve mañana: hoy no hay nada pendiente
  E.grantXp(S, 20, D); S.daily.labs++;
  p = E.dayPlan(S, D);
  assert.deepEqual(p.tasks.map((t) => [t.id, t.done]), [['review', true], ['lab', true], ['goal', false]]);
  assert.deepEqual([p.done, p.total, p.status, p.xp], [2, 3, 'doing', 20]);
  E.grantXp(S, E.DAILY_GOAL, D);
  assert.equal(E.dayPlan(S, D).status, 'done');
  const m = E.dayPlan(S, E.addDays(D, 1));      // mañana empieza de cero y el repaso vuelve
  assert.deepEqual(m.tasks.map((t) => [t.id, t.done]), [['review', false], ['lab', false], ['goal', false]]);
  assert.deepEqual([m.tasks[0].due, m.status, m.xp], [1, 'todo', 0]);
});

/* ── Itinerarios (0.8.0) ── */
test('itinerarios: general por defecto; IT solo con los roles de IT', () => {
  assert.deepEqual(Object.keys(TRACKS), ['general', 'it']);
  assert.deepEqual(['estudiante', 'otro', '', undefined, 'x', 'it', 'empleo'].map(trackOf), ['general', 'general', 'general', 'general', 'general', 'it', 'it']);
  assert.deepEqual(forTrack(LEVELS, 'nope').map((L) => L.units.length), forTrack(LEVELS, 'general').map((L) => L.units.length), 'un itinerario desconocido es el general');
});

test('itinerarios: los dos tienen 100 labs, 752 expresiones y los mismos tamaños por nivel', () => {
  for (const X of [E, EG]) {
    assert.equal(X.UNITS.length, 100);
    assert.deepEqual(X.LEVELS.map((L, li) => X.unitsOf(li).length), [14, 16, 18, 18, 18, 16]);
    assert.equal(X.ITEMS.length, 752);
    assert.equal(new Set(X.UNITS.map((u) => u.id)).size, 100);
  }
  const b1 = (X) => X.contentOf(3).map((u) => u.id);
  assert.ok(b1(E).includes('b1-1') && !b1(E).includes('b1-g1'), 'IT: «Explicar un problema técnico»');
  assert.ok(b1(EG).includes('b1-g1') && !b1(EG).includes('b1-1'), 'general: «Contar un problema»');
  assert.equal(EG.contentOf(3).findIndex((u) => u.id === 'b1-g1'), E.contentOf(3).findIndex((u) => u.id === 'b1-1'), 'la versión general ocupa el mismo sitio, con la misma fase y tipo');
  assert.equal(EG.UNIT_BY_ID['b1-g1'].kind, E.UNIT_BY_ID['b1-1'].kind);
  assert.equal(EG.LEVELS[3].name, 'Defenderse en inglés');
  assert.equal(E.LEVELS[3].name, 'Tecnología y equipo');
  assert.deepEqual([EG.LEVELS[4].name, E.LEVELS[4].name], ['Opinar y contar', 'Pentest y cliente']);
  assert.equal(EG.contentOf(4).filter((u) => u.track === 'general').length, 13, 'B2: 13 labs generales (0.8.1)');
  assert.deepEqual([EG.LEVELS[5].name, EG.contentOf(5).filter((u) => u.track === 'general').length], ['Matices y cultura', 5], 'C1: 5 labs generales (0.8.2)');
  assert.deepEqual(EG.UNITS.filter((u) => u.track === 'general').length, 25, 'en total, 25 labs del itinerario general');
  assert.ok(!EG.BADGES.some((b) => b.id === 'pentester') && E.BADGES.some((b) => b.id === 'pentester'), '«Pentester bilingüe» solo en IT');
});

test('itinerario general: contenido válido (completo, sin HTML, sin repetidos por nivel, hueco, dictado y fichas)', () => {
  const rng = seeded(3);
  for (const it of EG.ITEMS) {
    for (const f of ['en', 'es', 'exEn', 'exEs']) assert.ok(typeof it[f] === 'string' && it[f].trim(), `${it.key}.${f}`);
    assert.doesNotMatch(Object.values(it).join(' '), /[<>]/, it.key);
    assert.ok(EG.gapOf(it), `${it.key}: el ejemplo contiene «${it.en}»`);
    for (const type of ['build', 'listenbuild', 'dictation']) {
      const ex = EG.makeEx(it, type);
      if (ex.type === 'dictation') assert.ok(EG.isCorrect(ex, it.exEn), `${it.key}: dictado resoluble`);
      if (ex.type === 'build' || ex.type === 'listenbuild') { const tiles = EG.tilesFor(ex, rng); for (const w of it.exEn.split(' ')) assert.ok(tiles.includes(w), `${it.key}: falta «${w}»`); }
    }
  }
  for (const L of EG.LEVELS) {
    const items = EG.ITEMS.filter((x) => x.level === L.id);
    const en = items.map((x) => EG.norm(x.en)), es = items.map((x) => x.es.toLowerCase());
    assert.equal(new Set(en).size, en.length, `${L.id} inglés`);
    assert.equal(new Set(es).size, es.length, `${L.id} español`);
  }
});

test('itinerarios: cambiar de rol no borra el progreso del otro itinerario', () => {
  const S = E.fresh();
  E.scoreUnit(S, 'b1-1', 100); E.srs(S, 'b1-1:0', true, D); S.badges.pentester = D;
  const G = EG.sanitize(JSON.parse(JSON.stringify(S)));            // se guarda con el itinerario general
  assert.deepEqual(G.units['b1-1'], { user: true, root: true, best: 100 }, 'el lab de IT sigue ahí');
  assert.ok(G.items['b1-1:0'] && G.badges.pentester, 'su repaso y su insignia también');
  assert.equal(EG.summary(G, D).users, 0, 'pero en el general no cuenta: no está en sus 100 labs');
  // «Pentester bilingüe» solo existe si sus tres labs están en el itinerario (aquí, sin «Redactar hallazgos»)
  const sinB2_17 = build(LEVELS.map((L) => ({ ...L, units: L.units.filter((u) => u.id !== 'b2-17') })), ANNEX, LEVELS);
  assert.ok(!sinB2_17.BADGES.some((b) => b.id === 'pentester') && E.BADGES.some((b) => b.id === 'pentester'));
  assert.equal(sinB2_17.summary(sinB2_17.sanitize(G), D).badges, 0, 'una insignia que no está en el itinerario no infla el contador');
  assert.ok(sinB2_17.sanitize(G).badges.pentester, 'pero se conserva');
  assert.deepEqual(E.sanitize(G).units['b1-1'], { user: true, root: true, best: 100 }, 'y al volver a IT está intacto');
  assert.equal(EG.sanitize({ units: { 'zz-1': { user: true } } }).units['zz-1'], undefined, 'lo desconocido se sigue descartando');
});

/* ── Lecturas ── */
const READS = require('../app/src/content/lecturas.js');
const WORK = require('../app/src/content/trabajo.js');
const { forReads } = require('../app/src/engine.js');
const ER = build(forTrack(LEVELS, 'it'), ANNEX, LEVELS, forReads(READS, 'it'), READS);
const noHtml = (s, where) => assert.doesNotMatch(s, /[<>]/, where);

test('lecturas: 18 en total y 12 por itinerario, dos en cada nivel', () => {
  assert.equal(READS.length, 18);
  assert.equal(new Set(READS.map((x) => x.id)).size, 18);
  for (const tr of ['it', 'general']) {
    const list = forReads(READS, tr);
    assert.deepEqual(LEVELS.map((L) => list.filter((x) => x.level === L.id).length), [2, 2, 2, 2, 2, 2], tr);
  }
  assert.ok(READS.filter((x) => ['A0', 'A1', 'A2'].includes(x.level)).every((x) => !x.track));
});

test('lecturas: la prueba de cada respuesta y el vocabulario están literalmente en el texto', () => {
  for (const x of READS) {
    const paras = x.p.map(([, t]) => t), all = paras.join('\n');
    noHtml(JSON.stringify(x), x.id);
    assert.equal(x.q.length, 4, x.id);
    for (const [q, opts, ev] of x.q) {
      assert.ok(q.endsWith('?'), `${x.id}: ${q}`);
      assert.equal(new Set(opts.map((o) => o.toLowerCase())).size, 3, `${x.id}: ${q}`);
      assert.ok(paras.some((t) => t.includes(ev)), `${x.id}: «${ev}» no está dentro de un párrafo`);
    }
    for (const [en, es] of x.gloss) assert.ok(all.toLowerCase().includes(en.toLowerCase()) && es, `${x.id}: ${en}`);
  }
});

test('lecturas: la respuesta correcta no se adivina por ser siempre la más larga', () => {
  const qs = READS.flatMap((x) => x.q), longest = qs.filter(([, [r, a, b]]) => r.length > a.length && r.length > b.length).length;
  assert.ok(longest / qs.length < 0.5, `${longest} de ${qs.length}`);
});

test('lecturas: los textos crecen con el nivel', () => {
  const words = (id) => { const l = READS.filter((x) => x.level === id); return l.reduce((n, x) => n + x.p.reduce((m, [, t]) => m + t.split(' ').length, 0), 0) / l.length; };
  const w = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'].map(words);
  for (let i = 1; i < w.length; i++) assert.ok(w[i] > w[i - 1], w.map(Math.round).join(' < '));
});

test('lecturas: guarda lo mejor, «de oído» exige la user flag y la bonificación llega una sola vez', () => {
  const S = ER.fresh();
  assert.deepEqual(ER.scoreRead(S, 'r-a0-1', 50, true), { record: true, bonus: 0 });
  assert.equal(ER.readState(S, 'r-a0-1').ear, false);
  assert.equal(ER.scoreRead(S, 'r-a0-1', 100, false).bonus, ER.XP_ROOT);
  assert.equal(ER.scoreRead(S, 'r-a0-1', 100, true).bonus, 0);
  assert.equal(ER.scoreRead(S, 'r-a0-1', 25, false).record, false);
  assert.deepEqual(ER.readState(S, 'r-a0-1'), { best: 100, runs: 4, ear: true });
  const other = READS.find((x) => x.track === 'general').id;
  S.reads[other] = { best: 75, runs: 1, ear: false };
  assert.deepEqual(ER.sanitize(S).reads[other], { best: 75, runs: 1, ear: false }, 'cambiar de rol no borra las del otro itinerario');
});

/* ── Inglés para el trabajo ── */
test('trabajo: 20 preguntas, 50 frases en 6 grupos y 6 correos, completos y sin HTML', () => {
  noHtml(JSON.stringify(WORK), 'trabajo');
  assert.equal(WORK.interview.length, 20);
  for (const q of WORK.interview) for (const f of ['q', 'es', 'a', 'aEs', 'tip']) assert.ok(q[f] && q[f].trim(), `${q.q}: ${f}`);
  assert.equal(WORK.phrases.length, 6);
  const ph = WORK.phrases.flatMap((c) => c.items);
  assert.equal(ph.length, 50);
  assert.equal(new Set(ph.map(([en]) => en)).size, 50);
  assert.ok(ph.every(([en, es]) => en && es));
  assert.equal(WORK.emails.length, 6);
  for (const m of WORK.emails) assert.ok(m.text.startsWith('Subject: ') && m.text.includes('{name}') && m.notes, m.es);
  assert.doesNotMatch(JSON.stringify(personalize(WORK, 'Ana')), /\{name\}/);
});

test('trabajo: la XP de una pregunta cuenta solo la primera vez que sale, y se guarda saneada', () => {
  const S = ER.fresh();
  assert.equal(ER.scoreWork(S, 3, false), 0);
  assert.equal(ER.scoreWork(S, 3, true), ER.XP_OK);
  assert.equal(ER.scoreWork(S, 3, true), 0);
  assert.equal(ER.scoreWork(S, 3, false), 0);
  assert.deepEqual(ER.workState(S, 3), { ok: true, n: 4 });
  const s = ER.sanitize({ v: 2, work: { q19: { ok: true, n: 2 }, q20: { ok: true }, __proto__x: { ok: true }, q1: 'x', q2: { ok: 'sí', n: -4 } } });
  assert.deepEqual(s.work, { q19: { ok: true, n: 2 }, q2: { ok: false, n: 0 } });
});

/* ── Plan de estudio y calendario ── */
test('siguiente lab: tras la prueba de nivel empieza en el nivel que salió y deja los anteriores para después', () => {
  const S = E.fresh(); S.unlocked = 3;
  assert.equal(E.nextUnit(S).level, 'B1');
  winAll(S, E.UNITS.filter((u) => u.li >= 3));
  assert.equal(E.nextUnit(S).level, 'A0');
});

test('plan: reparte todos los labs que faltan, en orden, solo en los días elegidos y sin pasarse del ritmo', () => {
  const S = E.fresh(); S.plan = { target: 'A1', date: '2026-11-30', days: [0, 2, 4] };
  const p = E.studyPlan(S, D), all = Object.values(p.by).flat();
  assert.deepEqual(all, E.UNITS.filter((u) => u.li <= 1).map((u) => u.id));
  for (const d of Object.keys(p.by)) { assert.ok([1, 3, 5].includes(new Date(d + 'T12:00:00').getDay()), d); assert.ok(d >= D && d <= S.plan.date); }
  assert.equal(Math.max(...Object.values(p.by).map((x) => x.length)), p.max);
  assert.equal(p.status, 'ok');
});

test('plan: ritmo, fecha sugerida, fecha pasada y nivel terminado', () => {
  const S = E.fresh();
  assert.equal(E.studyPlan(S, D), null);
  S.plan = { target: 'C1', date: E.addDays(D, 10), days: [0, 1, 2, 3, 4, 5, 6] };
  const hard = E.studyPlan(S, D);
  assert.equal(hard.status, 'hard');
  S.plan = { ...S.plan, date: hard.suggest };
  assert.equal(E.studyPlan(S, D).status, 'ok', 'la fecha sugerida sale a dos labs por sesión');
  S.plan = { target: 'A0', date: E.addDays(D, -1), days: [0] };
  assert.equal(E.studyPlan(S, D).status, 'late');
  assert.ok(E.studyPlan(S, D).suggest > D);
  winAll(S, E.unitsOf(0));
  assert.equal(E.studyPlan(S, D).status, 'done');
});

test('plan: el día en que ya has hecho un lab no te vuelve a pedir otro', () => {
  const S = E.fresh(); S.plan = { target: 'A0', date: E.addDays(D, 20), days: [0, 1, 2, 3, 4, 5, 6] };
  assert.ok(E.studyPlan(S, D).by[D]);
  S.daily = { day: D, xp: 50, labs: 1 };
  assert.equal(E.studyPlan(S, D).by[D], undefined);
});

test('plan: un plan guardado imposible se descarta', () => {
  const ok = { target: 'B1', date: '2026-12-01', days: [6, 0, 0, 9, 'x'] };
  assert.deepEqual(E.sanitize({ v: 2, plan: ok }).plan, { target: 'B1', date: '2026-12-01', days: [0, 6] });
  for (const bad of [{ ...ok, target: 'Z9' }, { ...ok, date: '2026-02-31' }, { ...ok, date: 'mañana' }, { ...ok, days: [] }, { ...ok, days: 'lunes' }, 'x', 7]) assert.equal(E.sanitize({ v: 2, plan: bad }).plan, null, JSON.stringify(bad));
});

test('calendario: semanas de lunes a domingo que cubren el mes, con lo hecho, lo previsto y los repasos', () => {
  const S = E.fresh(); S.plan = { target: 'A0', date: '2026-10-30', days: [0] };
  S.history['2026-10-12'] = 80;
  S.items[E.ITEMS[0].key] = { box: 1, due: '2026-10-10' }; S.items[E.ITEMS[1].key] = { box: 1, due: '2026-10-21' };
  for (const ym of ['2026-10', '2026-02', '2027-02', '2028-02', '2026-12']) {
    const m = E.monthView(S, D, ym);
    assert.equal(m.length % 7, 0); assert.equal(new Date(m[0].day + 'T12:00:00').getDay(), 1);
    assert.equal(m.filter((d) => d.in).length, new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate(), ym);
  }
  const by = Object.fromEntries(E.monthView(S, D, '2026-10').map((d) => [d.day, d]));
  assert.equal(by['2026-10-12'].xp, 80);
  assert.equal(by[D].due, 1, 'lo atrasado se repasa hoy');
  assert.equal(by['2026-10-21'].due, 1);
  assert.ok(by[D].labs.length && by['2026-10-26'].labs.length && !by['2026-10-20'].labs.length);
  assert.ok(by['2026-10-30'].end);
});

test('calendario .ics: líneas CRLF de 75 octetos como mucho, texto escapado y repetición hasta la fecha', () => {
  const S = E.fresh(); assert.equal(E.planIcs(S, D, { summary: 'x', description: 'y' }), '');
  S.plan = { target: 'A2', date: '2026-12-01', days: [1, 3] };
  const ics = E.planIcs(S, D, { summary: 'Inglés; A2, sesión\\diaria', description: 'ñandú '.repeat(40) + '\nfin' });
  assert.ok(ics.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(ics));
  for (const l of ics.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  const flat = ics.replace(/\r\n /g, '');
  assert.match(flat, /SUMMARY:Inglés\\; A2\\, sesión\\\\diaria\r\n/);
  assert.match(flat, /DTSTART;VALUE=DATE:20261020\r\n/);
  assert.match(flat, /RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261201\r\n/);
  assert.match(flat, /\\nfin\r\n/);
});

/* ── Copia del progreso ── */
test('copia: se exporta y se recupera igual, sin nombre ni rol', () => {
  const S = ER.fresh(); winAll(S, ER.unitsOf(0).slice(0, 5)); S.xp = 300; ER.scoreRead(S, 'r-a0-1', 100, true); ER.scoreWork(S, 0, true);
  S.plan = { target: 'A1', date: '2026-12-01', days: [0] };
  const b = ER.makeBackup(S, '0.9.0', '2026-10-19T10:00:00.000Z');
  assert.equal(b.format, 'yrd-ecosistema');
  assert.doesNotMatch(JSON.stringify(b), /"(name|nombre|role|rol)"/);
  const r = ER.readBackup('\uFEFF' + JSON.stringify(b));
  assert.ok(r.ok); assert.equal(r.when, '2026-10-19'); assert.deepEqual(r.state, ER.sanitize(S));
});

test('copia: lo que no es una copia de LemonByte se rechaza diciendo por qué', () => {
  const env = (datos, o = {}) => JSON.stringify({ format: 'yrd-ecosistema', version: 1, origen: { herramienta: 'lemonbyte' }, tipo: 'progreso', datos, ...o });
  const why = (t) => ER.readBackup(t).why;
  assert.equal(why('x'.repeat(1048577)), 'big');
  assert.equal(why('{'), 'json');
  for (const t of ['null', '[]', '"a"', '{}', env([], { origen: { herramienta: 'megalodon' } }), env([], { origen: null })]) assert.equal(why(t), 'other', t);
  for (const t of [env([]), env(null), env([{ v: 2 }]), env([null])]) assert.equal(why(t), 'empty', t);
  assert.ok(ER.readBackup(env([{ v: 2, reads: { 'r-a0-1': { best: 0, runs: 1 } } }])).ok, 'una lectura hecha ya es progreso');
});

test('copia manipulada: ni claves del prototipo, ni textos, ni cifras imposibles', () => {
  const bad = '{"format":"yrd-ecosistema","version":1,"origen":{"herramienta":"lemonbyte","generado":"<b>"},"tipo":"progreso","datos":[{"v":2,"xp":1e99,"items":{"__proto__":{"box":5,"due":"2026-10-19"},"toString":{"box":1,"due":"2026-10-19"},"constructor":{"box":1,"due":"2026-10-19"}},"units":{"a0-1":{"user":true,"best":"<img src=x onerror=alert(1)>"},"__proto__":{"user":true}},"reads":{"r-a0-1":{"best":9999,"runs":"x","ear":"1"}},"badges":{"first-flag":"<script>"},"history":{"<i>":5}}]}';
  const r = ER.readBackup(bad);
  assert.ok(r.ok); assert.equal(r.when, '');
  const s = r.state;
  assert.deepEqual(Object.keys(s.items), []); assert.equal({}.box, undefined); assert.equal({}.user, undefined);
  assert.ok(Number.isFinite(s.xp)); assert.equal(s.units['a0-1'].best, 0);
  assert.deepEqual(s.reads['r-a0-1'], { best: 100, runs: 0, ear: false });
  assert.doesNotMatch(JSON.stringify(s), /[<>]/);
  assert.deepEqual(ER.dueItems(s, '2030-01-01'), []);
});

test('combinar: se queda con lo mejor de cada lado, da igual el orden y repetirlo no infla nada', () => {
  const a = ER.fresh(), b = ER.fresh();
  a.xp = 500; b.xp = 200; a.history[D] = 30; b.history[D] = 50; b.history['2026-10-18'] = 10;
  a.units['a0-1'] = { user: true, root: false, best: 80 }; b.units['a0-1'] = { user: true, root: true, best: 100 }; b.units['a0-2'] = { user: true, root: false, best: 70 };
  a.items['a0-1:0'] = { box: 2, due: '2026-10-20' }; b.items['a0-1:0'] = { box: 4, due: '2026-10-30' };
  a.reads['r-a0-1'] = { best: 50, runs: 3, ear: false }; b.reads['r-a0-1'] = { best: 100, runs: 1, ear: true };
  a.badges['first-flag'] = '2026-10-10'; b.badges['first-flag'] = '2026-10-02'; b.work.q1 = { ok: true, n: 1 };
  const m = ER.mergeProgress(a, b);
  assert.equal(m.xp, 500); assert.equal(m.history[D], 50); assert.equal(m.history['2026-10-18'], 10);
  assert.deepEqual(m.units['a0-1'], { user: true, root: true, best: 100 }); assert.ok(m.units['a0-2'].user);
  assert.equal(m.items['a0-1:0'].box, 4); assert.deepEqual(m.reads['r-a0-1'], { best: 100, runs: 3, ear: true });
  assert.equal(m.badges['first-flag'], '2026-10-02'); assert.ok(m.work.q1.ok);
  assert.deepEqual(ER.mergeProgress(b, a), m); assert.deepEqual(ER.mergeProgress(m, b), m);
});

/* ── Interfaz en inglés ── */
test('idioma: todo lo que el motor enseña en la interfaz tiene su texto en inglés', () => {
  const { DICT } = require('../app/src/i18n.js');
  const need = [
    ...Object.values(E.TIERS).flatMap((t) => [t.t, t.d]), ...Object.values(E.KINDS).flatMap((k) => [k.t, k.d]),
    ...E.BADGES.flatMap((b) => [b.t, b.d]).filter((t) => !/^(Nivel \w\w superado$|Derrota al jefe final de «)/.test(t)), // esas las compone la interfaz con el nombre del nivel ...Object.values(ROLES).flatMap((r) => [r.t, r.d, r.tip]),
    ...E.LEVELS.map((L) => L.name), ...EG.LEVELS.map((L) => L.name),
  ];
  assert.deepEqual([...new Set(need)].filter((k) => !Object.prototype.hasOwnProperty.call(DICT, k)), []);
  for (const [k, v] of Object.entries(DICT)) { assert.ok(v && v.trim(), k); assert.equal((v.match(/\{i\}/g) || []).length, (k.match(/\{i\}/g) || []).length, `iconos: ${k}`); assert.equal((v.match(/<(\w+)/g) || []).length, (k.match(/<(\w+)/g) || []).length, `etiquetas: ${k}`); }
});

/* ── Mi meta ── */
const goalState = (target = 'A2', date = E.addDays(D, 140), weekly = 5) => { const S = E.fresh(); E.setPlan(S, D, { target, date, days: [0, 1, 2, 3, 4] }, weekly); return S; };

test('meta: la escala va de A0 a C2 y sitúa cada nivel en sus horas', () => {
  assert.equal(E.cefrAt(0).cefr, 'A0');
  assert.equal(E.cefrAt(94.9).cefr, 'A0');
  assert.equal(E.cefrAt(95).cefr, 'A1');
  assert.deepEqual([E.cefrAt(282.5).cefr, E.cefrAt(282.5).next, E.cefrAt(282.5).frac], ['A2', 'B1', 0.5]);
  assert.deepEqual([E.cefrAt(2000).cefr, E.cefrAt(2000).next], ['C2', null]);
});

test('meta: los labs solos no completan un nivel; labs y horas juntos, sí', () => {
  const S = E.fresh();
  assert.equal(E.scalePos(S), 0);
  winAll(S, E.unitsOf(0));
  assert.equal(E.scalePos(S), 22.5, 'todos los labs del A0 dan la mitad de sus 45 horas');
  E.logOffline(S, D, 600); E.logOffline(S, E.addDays(D, 1), 750);
  assert.equal(E.scalePos(S), 45);
  E.UNITS.forEach((u) => E.scoreUnit(S, u.id, 100));
  assert.ok(E.cefrAt(E.scalePos(S)).cefr !== 'C1', 'los 100 labs y 22 horas no son un C1');
});

test('meta: la prueba de nivel da por hechos los niveles anteriores', () => {
  const S = E.fresh(); S.placed = { day: D, reached: 3 };
  assert.equal(E.scalePos(S), 190);
  assert.equal(E.cefrAt(E.scalePos(S)).cefr, 'A2');
});

test('meta: la primera semana mira el propósito y después el ritmo real', () => {
  const S = goalState('A2', E.addDays(D, 140), 10); // 190 h en 20 semanas: 9,5 por semana
  let r = E.goalReport(S, D);
  assert.deepEqual([r.required, r.enough, r.basis, r.status], [9.5, false, 10, 'ontrack']);
  for (let i = 0; i < 28; i++) E.logOffline(S, E.addDays(D, i), 30);
  r = E.goalReport(S, E.addDays(D, 27));
  assert.ok(r.enough && Math.abs(r.pace - 3.5) < 1e-9 && r.status === 'behind' && r.extra > 5, JSON.stringify(r));
  assert.equal(r.days, 28);
});

test('meta: por delante, plazo vencido y conseguida', () => {
  assert.equal(E.goalReport(goalState('A1', E.addDays(D, 140), 10), D).status, 'ahead');
  const late = goalState('A1', E.addDays(D, 5));
  assert.equal(E.goalReport(late, E.addDays(D, 6)).status, 'late');
  const done = goalState('A1'); done.placed = { day: D, reached: 2 };
  const r = E.goalReport(done, D);
  assert.deepEqual([r.status, r.left, r.need], ['done', 0, 0]);
});

test('meta: cambiar la fecha conserva lo andado; cambiar de nivel empieza de nuevo; quitar el plan la quita', () => {
  const S = goalState('A2'), later = E.addDays(D, 30);
  E.logOffline(S, D, 600);
  E.setPlan(S, later, { ...S.plan, date: E.addDays(D, 200) });
  assert.deepEqual([S.goal.start, S.goal.pos0, S.goal.weekly], [D, 0, 5]);
  E.setPlan(S, later, { ...S.plan, target: 'B1' }, 8);
  assert.deepEqual([S.goal.start, S.goal.pos0, S.goal.weekly], [later, 10, 8]);
  E.setPlan(S, later, null);
  assert.deepEqual([S.plan, S.goal], [null, null]);
});

test('meta: la velocidad aparece con cinco horas y está acotada', () => {
  const S = goalState('B1');
  E.logOffline(S, D, 240); assert.equal(E.goalReport(S, D).ratio, 1);
  E.logOffline(S, D, 1200);
  for (let i = 1; i < 60; i++) E.logOffline(S, E.addDays(D, i), 600);
  const r = E.goalReport(S, E.addDays(D, 60));
  assert.ok(r.measured && r.ratio > 1 && r.ratio <= 3);
});

test('meta: horas por semana, de lunes a domingo, con lo de dentro y lo de fuera', () => {
  const S = E.fresh(); // D es lunes
  E.addTime(S, D, 1800); E.logOffline(S, E.addDays(D, 6), 30); E.logOffline(S, E.addDays(D, -1), 60);
  const w = E.weekHours(S, E.addDays(D, 2), 8);
  assert.deepEqual([w.length, w[7].from, w[7].hours, w[7].now, w[6].hours], [8, D, 1, true, 1]);
});

test('meta: destrezas, puntos fuertes y débiles, y reparto de la semana', () => {
  const S = E.fresh();
  E.recordSkill(S, 'vocab', true, 0); S.skills = {};
  for (let i = 0; i < 20; i++) { E.recordSkill(S, 'vocab', true); E.recordSkill(S, 'listen', i < 10); }
  E.recordSkill(S, 'inventada', true); E.recordSkill(S, '__proto__', true);
  assert.deepEqual(S.skills, { vocab: { ok: 20, total: 20 }, listen: { ok: 10, total: 20 } });
  const m = E.learnMetrics(S);
  assert.deepEqual([m.strong.map((k) => k.id), m.weak.map((k) => k.id), m.untested.length, m.accuracy], [['vocab'], ['listen'], 4, 75]);
  const w = E.weeklySplit(S, 6), of = (id) => w.find((x) => x.id === id).min;
  assert.ok(of('listen') > of('vocab') && Math.abs(w.reduce((n, x) => n + x.min, 0) - 360) <= 15);
  for (const t of ['meaning', 'reverse', 'listen', 'gap', 'build', 'type', 'dictation', 'listenbuild']) assert.ok(E.SKILL_OF[t], t);
});

test('meta: la lista del examen oficial solo existe del A2 al C1 y se completa entera', () => {
  assert.equal(E.examReady(E.fresh(), D, 'A0'), null);
  assert.equal(E.examReady(E.fresh(), D, 'A1'), null);
  const S = E.fresh();
  assert.deepEqual([E.examReady(S, D, 'B2').name, E.examReady(S, D, 'B2').done], ['B2 First', 0]);
  E.UNITS.forEach((u) => E.scoreUnit(S, u.id, 100));
  S.placed = { day: E.addDays(D, -30), reached: 3 };
  for (const id of ['listen', 'read', 'grammar', 'vocab', 'write', 'speak']) S.skills[id] = { ok: 24, total: 30 };
  for (let i = 0; i < 16; i++) E.logOffline(S, E.addDays(D, -i), 60);
  const x = E.examReady(S, D, 'A2');
  assert.ok(x.ready, JSON.stringify(x.checks));
  S.placed.day = E.addDays(D, -31);
  assert.deepEqual(E.examReady(S, D, 'A2').checks.filter((c) => !c.ok).map((c) => c.id), ['placement']);
});

test('meta: sobrevive a guardar y recargar, y a datos manipulados', () => {
  const S = goalState('B1'); E.addTime(S, D, 90); E.logOffline(S, D, 45); E.recordSkill(S, 'read', true); S.placed = { day: D, reached: 2 };
  const back = E.sanitize(JSON.parse(JSON.stringify(S)));
  for (const k of ['plan', 'goal', 'time', 'off', 'skills', 'placed']) assert.deepEqual(back[k], S[k], k);
  const bad = E.sanitize({ plan: S.plan, goal: { target: 'B1', start: '<img>', weekly: 9999 }, time: { [D]: 1e12, x: 5, '2026-01-01': '<b>' }, off: { [D]: -4 }, skills: { read: { ok: 90, total: 3 }, __proto__: { x: 1 }, raro: { ok: 1, total: 1 } }, placed: { day: 'ayer' } });
  assert.deepEqual([bad.goal, bad.time, bad.off, bad.skills, bad.placed], [null, { [D]: 86400 }, {}, { read: { ok: 3, total: 3 } }, null]);
  assert.equal(E.sanitize({ goal: S.goal }).goal, null, 'sin plan no hay meta');
});

test('meta: al combinar copias no se suman dos veces las mismas horas', () => {
  const a = goalState('B1'), b = E.fresh();
  E.logOffline(a, D, 30); E.logOffline(b, D, 50); E.logOffline(b, E.addDays(D, 1), 20);
  E.recordSkill(a, 'read', true); E.recordSkill(b, 'read', false); E.recordSkill(b, 'read', false); b.placed = { day: D, reached: 1 };
  const m = E.mergeProgress(a, b);
  assert.deepEqual([m.off, m.skills.read, m.placed, m.goal], [{ [D]: 50, [E.addDays(D, 1)]: 20 }, { ok: 0, total: 2 }, b.placed, a.goal]);
  assert.deepEqual(E.mergeProgress(E.fresh(), a).goal, a.goal);
});
