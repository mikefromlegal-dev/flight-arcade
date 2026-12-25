const SAVE = 'wordsmith-save-v1', put = (w, i, d = 1) => [...w].map((l, k) => ({ i: i + k * d, l: l.toUpperCase(), blank: l !== l.toUpperCase() })), empty = () => Array(225).fill(null);
const on = (b, w, i, d) => { put(w, i, d).forEach(p => b[p.i] = { l: p.l, blank: p.blank }); return b; };
const rack = s => { __ws.S.players[__ws.S.turn].rack = [...s].map((ch, i) => ({ id: 900 + i, ch })); choose('level', '2'); };
CASES['guard: placement and scoring'] = { run() { const a = __ws.analyze; ok(!a(empty(), put('CAT', 0)).ok, 'must cover the star'); eq(a(empty(), put('CAT', 112)).total, 12, 'double word'); eq(a(empty(), put('CaT', 112)).total, 10, 'blank is worth 0'); ok(!a(on(empty(), 'CAT', 112), put('DOG', 0)).ok, 'must connect'); ok(!a(empty(), [{ i: 112, l: 'C' }, { i: 114, l: 'T' }]).ok, 'gap'); const c = a(on(empty(), 'CAT', 112), put('S', 115)); eq([c.ok, c.words.map(w => w.word)], [true, ['CATS']], 'extend'); const x = a(on(empty(), 'CAT', 112), put('XX', 127)); ok(!x.ok, 'cross-words are checked'); } };
CASES['guard: every computer move is legal'] = { run() { const b = on(empty(), 'STONE', 110); const ms = __ws.findMoves(b, [...'AERTDI?'].slice(0, 5), 1e9); ok(ms.length > 50, 'found moves'); ok(ms.every(m => __ws.analyze(b, m.placed).ok), 'legal'); } };
CASES['guard: tiles are never lost'] = { run() { const n = () => __ws.S.bag.length + __ws.S.players.reduce((a, p) => a + p.rack.length, 0) + __ws.S.board.filter(Boolean).length; const t = n(); for (let i = 0; i < 3 && !__ws.S.over; i++) { click($id('pass')); click($id('yes')); run(.5); eq(n(), t, 'tiles'); } } };
CASES['the computer does not play in a new two-player game'] = { run() { click($id('pass')); click($id('yes')); __ws.S.log.length = 0; choose('mode', '2'); if ($id('yes') && $id('ov').classList.contains('show')) click($id('yes')); run(1); eq([__ws.S.log.length, __ws.S.players[1].ai], [0, false], 'moves made'); } };
CASES['a damaged save still opens'] = { store: { [SAVE]: { level: 9, record: { best: 30, bestWord: 'QUIZ' }, game: { players: [{}], board: 5 } } }, run() { eq([__ws.S.players.length, __ws.save().record.best, __ws.save().level], [2, 30, 2], 'new game, record kept'); } };
CASES['changing the mode asks before dropping a game'] = { run() { click($id('pass')); click($id('yes')); run(1); const g = __ws.S; choose('mode', '2'); ok(__ws.S === g, 'the game was dropped'); click($id('no')); eq($id('mode').value, '1', 'mode'); } };
CASES['guard: a saved game is resumed'] = { run() { const g = JSON.parse(ENV.store[SAVE]).game; ok(typeof goodGame !== 'function' || goodGame(g), 'accepted'); } };
CASES['a cancelled drag places nothing'] = { run() { rack('CATSEEN'); const t = $id('rack').children[0]; fire(t, 'pointerdown'); fire($id('rack'), 'pointermove', { clientX: 90 }); ENV.at = $id('board').children[112]; fire($id('rack'), 'pointercancel'); eq(__ws.pending.length, 0, 'placed'); } };
CASES['a second finger leaves no tile hanging'] = { run() { rack('CATSEEN'); const r = $id('rack'); fire(r.children[0], 'pointerdown'); fire(r, 'pointermove', { clientX: 90 }); fire(r.children[1], 'pointerdown', { pointerId: 2 }); fire(r, 'pointerup', { pointerId: 2 }); fire(r, 'pointerup'); eq(document.querySelectorAll('.ghost').length, 0, 'tiles hanging'); } };
CASES['a zoomed board can be scrolled with a finger'] = { run() { ok(/\.zoom \.board\{[^}]*touch-action:pan-x pan-y/.test(HTML), 'touch-action'); } };
CASES['keyboard play, names and announcements'] = { run() { rack('CATSEEN'); [0, 1, 2].forEach(k => { press('Enter', $id('rack').children[k]); const c = $id('board').children[112 + k]; c.focus(); press('Enter', c); }); eq($id('play').textContent, 'Play · 12', 'score'); eq(document.activeElement.getAttribute('aria-label'), 'Row 8, column 10, T, just placed', 'focus'); click($id('play')); ok(/played CAT/.test($id('say').textContent), 'announced'); } };

CASES['accessible: resume interrupted audio on the next sound'] = { run() {
  let resumed = 0, made = 0;
  window.AudioContext = class {
    constructor() { made++; this.state = 'running'; }
    resume() { resumed++; this.state = 'running'; return Promise.resolve(); }
  };
  sound('move'); leaveApp();
  AC.state = 'interrupted'; sound('move');
  AC.state = 'suspended'; sound('move');
  sound('move');
  eq([made, resumed], [1, 2], 'reuse and resume');
} };

CASES['large text mode menu fits its container'] = { run() {
  ok(HTML.includes('select{min-width:0;max-width:100%}'), 'bound menu width to available space');
} };
