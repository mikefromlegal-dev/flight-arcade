const SAVE = 'chess-save-v1';
const fen = f => { const [b, t, c, ep] = f.split(' '), B = []; for (const ch of b.replace(/\//g, '')) if (+ch) for (let i = 0; i < +ch; i++) B.push(''); else B.push(ch); return { b: B, t, c: c === '-' ? '' : c, ep: ep === '-' ? -1 : 'abcdefgh'.indexOf(ep[0]) + (8 - ep[1]) * 8, h: 0, n: 1 }; };
const perft = (st, d) => { const ms = __chess.E.legal(st); if (d === 1) return ms.length; return ms.reduce((n, m) => n + perft(__chess.E.make(st, m), d - 1), 0); };
const sq = n => 'abcdefgh'.indexOf(n[0]) + (8 - n[1]) * 8, mv = (a, b, promo) => __chess.play({ from: sq(a), to: sq(b), promo });
const line = s => s.split(' ').forEach(m => ok(mv(m.slice(0, 2), m.slice(2, 4)), 'move ' + m));
const game = (f, o = {}) => ({ [SAVE]: { mode: '2', ...o, game: { states: [fen(f)], sans: [], moves: [], humanColor: 'w', over: false, result: '' } } });
const down = (n, o) => { ENV.at = $id('board').querySelector(`[data-s="${sq(n)}"]`); return fire(ENV.at, 'pointerdown', o); }, up = (n, o, t = 'pointerup') => { ENV.at = $id('board').querySelector(`[data-s="${sq(n)}"]`); fire($id('board'), t, o); }, tap = n => { down(n); up(n); };
const answer = () => { while (ENV.workers[0].answer()); run(1); };
for (const [name, f, d, n] of [['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', 3, 8902], ['castling and pins', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 2, 2039], ['en passant pins', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', 4, 43238], ['promotion', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', 3, 9467], ['mixed', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', 3, 62379]])
  CASES['guard: move count, ' + name] = { run() { eq(perft(fen(f), d), n, 'moves'); } };
CASES['guard: mate and stalemate'] = { store: { [SAVE]: { mode: '2' } }, run() { line('f2f3 e7e5 g2g4 d8h4'); eq([__chess.G.over, __chess.G.result, __chess.G.sans[3]], [true, 'b', 'Qh4#'], 'end'); } };
CASES['a move made while a hint is worked out still gets a reply'] = { run() { click($id('hint')); line('e2e4'); answer(); eq(__chess.G.moves.length, 2, 'moves'); } };
CASES['a new game ignores the reply meant for the old one'] = { store: { [SAVE]: { color: 'b' } }, run() { answer(); line('e7e5'); click($id('new')); answer(); const m = __chess.G.moves; eq([m.length, m[0].from >= 48], [1, true], 'first move of the new game'); eq($id('undo').disabled, false, 'ready'); } };
CASES['the same position three times is a draw after a double pawn step'] = { store: { [SAVE]: { mode: '2' } }, run() { line('e2e4 e7e5 g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'); eq(__chess.G.result, 'repetition', 'result'); } };
CASES['bishops on one colour cannot mate'] = { store: game('5b1k/8/8/8/8/8/4p3/B4K2 w - -'), run() { eq(__chess.G.states[0].b[5], 'b', 'set up'); line('f1e2'); eq(__chess.G.result, 'material', 'result'); } };
CASES['undoing a finished game takes back its result'] = { store: { [SAVE]: { mode: '2' } }, run() { line('f2f3 e7e5 g2g4 d8h4'); click($id('undo')); run(1); ok(!$id('ov').classList.contains('show'), 'no end card for a game that goes on'); line('d8h4'); eq(__chess.save().stats.h2h, [0, 1, 0], 'record'); } };
CASES['a damaged save still opens'] = { store: { [SAVE]: { level: 99, names: null, stats: null, game: { states: [{}] } } }, run() { eq([__chess.G.states.length, __chess.save().level], [1, 2], 'new game'); } };
CASES['guard: a saved game is resumed'] = { store: game('8/8/8/8/8/8/4R3/K6k w - -', { names: ['A', 'B'] }), run() { eq([__chess.G.states[0].b.filter(Boolean).length, __chess.save().names], [3, ['A', 'B']], 'game'); } };
CASES['changing the mode asks before dropping a game'] = { store: { [SAVE]: { mode: '2' } }, env: { confirm: false }, run() { line('e2e4'); choose('mode', '1'); eq([__chess.G.moves.length, __chess.save().mode, $id('mode').value], [1, '2', '2'], 'game kept'); } };
CASES['a cancelled drag is not a move'] = { store: { [SAVE]: { mode: '2' } }, run() { down('e2', { clientX: 0 }); fire($id('board'), 'pointermove', { clientX: 90 }); up('e4', {}, 'pointercancel'); eq(__chess.G.moves.length, 0, 'moves'); } };
CASES['a second finger leaves no piece hanging'] = { store: { [SAVE]: { mode: '2' } }, run() { down('e2'); fire($id('board'), 'pointermove', { clientX: 90 }); down('d2', { pointerId: 2 }); up('d2', { pointerId: 2 }); up('e4'); eq([document.querySelectorAll('.drag').length, __chess.G.moves.length], [0, 1], 'pieces hanging, moves'); } };
CASES['guard: tap to move'] = { store: { [SAVE]: { mode: '2' } }, run() { tap('e2'); tap('e4'); eq(__chess.G.sans, ['e4'], 'moves'); } };
CASES['keyboard play, names and announcements'] = { store: { [SAVE]: { mode: '2' } }, run() { let c = $id('board').querySelector(`[data-s="${sq('e1')}"]`); c.focus(); eq(c.getAttribute('aria-label'), 'e1, white king', 'name'); press('ArrowUp', document.activeElement); press('Enter', document.activeElement); press('ArrowUp', document.activeElement); press('ArrowUp', document.activeElement); press('Enter', document.activeElement); eq(__chess.G.sans, ['e4'], 'moves'); ok(/pawn e2 to e4/.test($id('say').textContent), 'announced'); eq(document.activeElement.dataset.s, String(sq('e4')), 'focus'); } };

CASES['accessible: rename the other player without switching'] = { run() {
  const edit = $id('rename1');
  ok(edit && edit.tagName === 'BUTTON' && edit.tabIndex === 0, 'focusable rename');
  ok(/rename/i.test(edit.textContent) && /Player 2/.test(edit.getAttribute('aria-label')), 'named');
  ENV.prompt = '  Sky  ';
  edit.focus(); click(edit, { detail: 0 });
  const saved = JSON.parse(ENV.store[SAVE]);
  eq(saved.names || saved.players.map(p => p.name), ['Player 1', 'Sky'], 'renamed only second player');
  ok(!saved.active && /Sky/.test(edit.getAttribute('aria-label')), 'selection and accessible name');
  ENV.prompt = null; click(edit);
  eq(JSON.parse(ENV.store[SAVE]), saved, 'cancel');
} };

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
CASES['a name of only removed characters keeps the old one'] = { run() {
  ENV.prompt = '< >'; click($id('rename1'));
  eq(JSON.parse(ENV.store[SAVE] || '{"names":["Player 1","Player 2"]}').names, ['Player 1', 'Player 2'], 'names');
} };

CASES['large text mode menu fits its container'] = { run() {
  ok(HTML.includes('select{min-width:0;max-width:100%}'), 'bound menu width to available space');
} };
