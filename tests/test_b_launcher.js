const SAVE = 'baggageblitz-save-v1', cv = () => $id('cv'), at = (x, y, id = 1) => ({ clientX: x, clientY: y, pointerId: id });
const good = { active: 0, players: [{ name: 'A', stars: { 1: 3 }, unlocked: 2, best: { 1: 9000 } }, { name: 'B', stars: {}, unlocked: 1, best: {} }], mode: '1' };
CASES['guard: a good save loads unchanged'] = { store: { [SAVE]: good }, run() { eq(__bb.save(), good, 'save'); } };
CASES['a damaged save still opens'] = { store: { [SAVE]: { active: 0, players: [{ name: 'A', unlocked: 40, best: { 1: 5 } }] } }, run() { run(.1); __bb.loadLevel(0); eq([__bb.save().players[0].best, __bb.state], [{ 1: 5 }, 'aim'], 'kept'); } };
CASES['a bag rolls as far at 120 frames a second as at 60'] = { run() { const go = hz => { __bb.loadLevel(0); __bb.bodies.forEach(b => { b.alive = b.type === 'g'; b.x = 900; }); __bb.fire(-60, 0); run(1.1, hz); DRAWN = []; run(1 / hz, hz); const x = Math.max(...DRAWN.filter(d => d[0] === 'translate').map(d => d[1])); DRAWN = null; return x; }; const a = go(60), b = go(120); ok(a > 200 && Math.abs(a - b) < 3, `stopped at ${a} and ${b}`); } };
CASES['falling towers still count after the bag has left'] = { run() { __bb.loadLevel(0); __bb.bodies.forEach((b, i) => { if (b.type === 'g') { b.x = 500 + 50 * i; b.y = -1200; b.hp = 1; } else b.alive = false; }); __bb.fire(-78, 78); __bb.bodies.forEach(b => { if (b.type === 'g') b.vy = 0; }); run(5, 60, () => __bb.state === 'fly'); eq([__bb.state, __bb.gremlinsLeft(), __bb.bagsLeft], ['done', 0, 3], 'result'); } };
CASES['a cancelled pull does not fire later'] = { run() { fire(cv(), 'pointerdown', at(160, 360)); fire(cv(), 'pointermove', at(80, 400)); fire(cv(), 'pointercancel', at(0, 0)); fire(cv(), 'pointerdown', at(700, 100)); fire(cv(), 'pointerup', at(700, 100)); eq(__bb.state, 'aim', 'state'); } };
CASES['a second finger does not fire the bag'] = { run() { fire(cv(), 'pointerdown', at(160, 360)); fire(cv(), 'pointermove', at(80, 400)); fire(cv(), 'pointerdown', at(700, 100, 2)); fire(cv(), 'pointerup', at(700, 100, 2)); eq(__bb.state, 'aim', 'state'); fire(cv(), 'pointerup', at(80, 400)); eq(__bb.state, 'fly', 'state'); } };
CASES['level buttons keep focus and have names'] = { store: { [SAVE]: good }, run() { const b = $id('levels').children[1]; b.focus(); click(b, { detail: 0 }); eq(document.activeElement === $id('levels').children[1], true, 'focus'); eq($id('levels').children[0].getAttribute('aria-label'), 'Level 1, 3 of 3 stars', 'name'); } };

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

CASES['accessible: clear the first level entirely by keyboard'] = { run() {
  cv().focus();
  press('ArrowUp', cv()); press('ArrowRight', cv());
  ok(/32 degrees.*95%/.test($id('say').textContent), 'angle and power');
  press('Space', cv());
  eq([__bb.state, __bb.bagsLeft], ['fly', 3], 'one bag');
  run(8, 60, () => __bb.state === 'fly');
  eq([__bb.state, __bb.gremlinsLeft(), __bb.save().players[0].unlocked], ['done', 0, 2], 'cleared');
  press('Enter', cv());
  eq(__bb.state, 'aim', 'advance');
} };
CASES['accessible: controls, repeat and pointer gestures do not launch a bag'] = { run() {
  press('Space', $id('rename1')); press('ArrowDown', $id('mode'));
  fire(cv(), 'keydown', {code: 'Enter', repeat: true});
  fire(cv(), 'pointerdown', at(160,360)); press('Space', cv());
  fire(cv(), 'pointercancel', at(160,360));
  eq([__bb.state, __bb.bagsLeft], ['aim',4], 'no launch');
} };
CASES['game keys never scroll the page while a bag is flying'] = { run() {
  const missed = [], key = (code, repeat) => { if (!fire(cv(), 'keydown', { code, repeat: !!repeat }).defaultPrevented) missed.push(__bb.state + ':' + code); };
  key('Space'); key('Space', true); key('Space'); key('ArrowUp'); key('ArrowDown');
  eq(missed, [], 'scrolls page');
} };

CASES['large text mode menu fits its container'] = { run() {
  ok(HTML.includes('select{min-width:0;max-width:100%}'), 'bound menu width to available space');
} };
