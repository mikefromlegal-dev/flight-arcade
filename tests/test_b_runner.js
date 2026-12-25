const SAVE = 'carryon-save-v1', cv = () => $id('cv'), pts = () => __runner.score;
const good = { active: 1, players: [{ name: 'A', best: 900, miles: 2000, skin: 2, runs: 4 }, { name: 'B', best: 10, miles: 10, skin: 0, runs: 1 }], mode: '1', h2h: [3, 1] };
const playerTop = () => { DRAWN = []; run(1 / 60); const d = DRAWN.filter(x => x[0] === 'roundRect' && x[1] === 70).pop(); DRAWN = null; return d[4]; }; // suitcase height
CASES['guard: a good save loads unchanged'] = { store: { [SAVE]: good }, run() { eq(__runner.save(), good, 'save'); } };
CASES['guard: plays when storage is blocked'] = { env: { storageThrows: true }, run() { press('Space'); run(6); eq(__runner.state, 'over', 'state'); } };
CASES['a damaged save still opens'] = { store: { [SAVE]: { active: 7, players: [{ name: 'A', best: 50, miles: null, skin: 99 }] } }, run() { run(.1); eq([__runner.save().players[0].best, __runner.save().players.length], [50, 2], 'kept'); press('Space'); run(.2); eq(__runner.state, 'run', 'state'); } };
CASES['a cancelled touch does not leave the runner ducking'] = { run() { press('Space'); fire(cv(), 'pointerdown', { clientY: 10 }); fire(cv(), 'pointermove', { clientY: 60 }); eq(playerTop(), 24, 'ducking'); fire(cv(), 'pointercancel'); eq(playerTop(), 42, 'standing'); } };
CASES['leaving the app lets go of duck'] = { run() { press('Space'); press('ArrowDown'); eq(playerTop(), 24, 'ducking'); leaveApp(); eq(playerTop(), 42, 'standing'); } };
CASES['road marks move at the speed of the game'] = { run() { Math.random = () => .99; run(600, 2); press('Space'); const x = () => { DRAWN = []; run(1 / 60); const v = DRAWN.find(d => d[0] === 'fillRect' && d[2] === 234 && d[3] === 26)[1]; DRAWN = null; return v; }; x(); const a = x(), b = x(), moved = ((a - b) % 60 + 60) % 60; ok(moved > 5 && moved < 8, 'moved ' + moved + ' px in a frame, wanted about 6.4'); } };
CASES['the result is announced and controls are buttons'] = { run() { press('Space'); run(6); ok(/Score \d+/.test($id('say') && $id('say').textContent), 'announced'); ok(document.querySelectorAll('.card,.sw').every(e => e.tagName === 'BUTTON'), 'buttons'); ok(!/user-scalable=no/.test(HTML), 'zoom'); } };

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

CASES['large text mode menu fits its container'] = { run() {
  ok(HTML.includes('select{min-width:0;max-width:100%}'), 'bound menu width to available space');
} };
