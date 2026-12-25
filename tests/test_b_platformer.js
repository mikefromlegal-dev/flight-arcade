const SAVE = 'jetpackjo-save-v1', good = { active: 0, players: [{ name: 'A', level: 2, max: 5, tokens: 40, falls: 3 }, { name: 'B', level: 1, max: 1, tokens: 0, falls: 0 }], mode: '1' };
const finish = () => { __plat.pl.x = __plat.goalX; __plat.pl.y = 0; run(.02); };
CASES['guard: a good save loads unchanged'] = { store: { [SAVE]: good }, run() { eq(__plat.save(), good, 'save'); } };
CASES['a damaged save still opens'] = { store: { [SAVE]: { active: 3, players: [{ name: 'A', level: 'x', max: 4, tokens: 9 }] } }, run() { run(.1); eq([__plat.save().players[0].max, __plat.save().players[0].tokens, __plat.save().players[1].level], [4, 9, 1], 'kept'); } };
CASES['a level chosen after winning is not reloaded'] = { run() { finish(); eq(__plat.state, 'won', 'won'); run(.5); click($id('next')); const mine = __plat.grid(); run(2); ok(__plat.grid() === mine, 'the level was loaded a second time'); } };
CASES['choosing a player during the hand-over keeps that player'] = { run() { choose('mode', '2'); finish(); run(.5); click(document.querySelector('.card.p2')); run(2); eq(__plat.save().active, 1, 'player'); } };
CASES['a checkpoint never puts the player on spikes or into a bunny'] = { run() { const bad = []; for (let n = 1; n <= 60; n++) { __plat.save().players[0].level = n; __plat.save().players[0].max = 99; __plat.loadLevel(); __plat.pl.x = __plat.goalX - 40; __plat.pl.y = 0; run(.02); __plat.pl.y = 9999; run(1.1); if (__plat.pl.dead) { bad.push(n); continue; } run(.3); if (__plat.pl.dead) bad.push(n); } eq(bad, [], 'levels with an instant fall'); } };
CASES['leaving the app lets go of the buttons'] = { run() { run(.3); fire($id('tr'), 'pointerdown'); run(.2); leaveApp(); run(.5); const x = __plat.pl.x; run(.2); eq(__plat.pl.x, x, 'position'); } };
CASES['progress is announced and buttons have names'] = { run() { finish(); ok(/complete/.test($id('say') && $id('say').textContent), 'announced'); ok(document.querySelectorAll('.touch button').every(b => b.getAttribute('aria-label')), 'names'); } };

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
