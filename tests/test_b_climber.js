const SAVE = 'gantryclimb-save-v1', win = () => { const p = __gc.players[0]; p.g = 0; p.x = 470; p.air = false; p.climb = null; p.y = __gc.G[0].y1 + 10; run(.02); };
const good = { mode: '1', who: 1, names: ['A', 'B'], best: [500, 1200], bestLevel: [1, 2], raceWins: [4, 5] };
CASES['guard: a good save loads unchanged'] = { store: { [SAVE]: good }, run() { eq(__gc.save(), good, 'save'); } };
CASES['a damaged save still opens'] = { store: { [SAVE]: { mode: '1', who: 5, best: null, names: ['A'], bestLevel: [3] } }, run() { run(.5); eq([__gc.save().names, __gc.save().bestLevel, __gc.state], [['A', 'Player 2'], [3, 1], 'play'], 'save'); } };
CASES['a new run is not restarted by the old level change'] = { run() { win(); eq(__gc.state, 'between', 'won'); run(.5); click($id('restart')); __gc.keys.KeyD = true; run(.9); const x = __gc.players[0].x; run(.4); ok(__gc.players[0].x > x, 'the player was sent back to the start'); } };
CASES['a best score is saved in the middle of a level'] = { run() { Math.random = () => .9; const p = __gc.players[0]; run(1.6); let box; for (let i = 0; i < 40 && !p.score; i++) { box = __gc.boxes[0]; if (box) { p.air = true; p.vy = 0; p.x = box.x; p.y = box.y - 45; } run(.05); } ok(p.score >= 100, 'jumped a box'); leaveApp(); eq(JSON.parse(ENV.store[SAVE]).best[0] >= 100, true, 'saved'); } };
CASES['leaving the app lets go of the buttons'] = { run() { fire(document.querySelector('[data-k=right]'), 'pointerdown'); run(.3); leaveApp(); const x = __gc.players[0].x; run(.3); eq(__gc.players[0].x, x, 'position'); } };
CASES['game over is announced and buttons have names'] = { run() { __gc.players[0].lives = 1; __gc.players[0].inv = 0; __gc.players[0].y = 9999; __gc.players[0].air = true; run(1.5); eq(__gc.state, 'over', 'state'); ok(/Game over/.test($id('say') && $id('say').textContent), 'announced'); ok(document.querySelectorAll('.dpad button').every(b => b.getAttribute('aria-label')), 'names'); } };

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
CASES['rename buttons sit below the touch controls'] = { run() {
  const parts = document.querySelector('.wrap').children, at = name => parts.findIndex(e => e.classList.contains(name));
  ok(at('rename') > at('touch') && at('touch') >= 0, 'rename pushes the touch buttons down');
} };
CASES['a name of only removed characters keeps the old one'] = { run() {
  ENV.prompt = '< >'; click($id('rename1'));
  eq(JSON.parse(ENV.store[SAVE] || '{"names":["Player 1","Player 2"]}').names, ['Player 1', 'Player 2'], 'names');
} };
