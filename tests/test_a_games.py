"""Behaviour tests for Cloud Orchard, Brick Burst, Sky Puck, Last Gate, Maze Race, Dots & Boxes and
Us, Obviously. Each case runs the page's own script in JavaScriptCore against a small stand-in browser.

python3 tests/test_a_games.py [site folder]     checks another copy of the site when a folder is given
"""
import concurrent.futures, json, os, pathlib, re, subprocess, sys, tempfile

ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent)
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'

BROWSER = r'''
const T = globalThis.T = {now:1000, timers:[], frames:[], ids:0, focus:null, win:{}, doc:{}, prompt:null};
class El {
  constructor(tag, attrs = {}){ this.tag = tag; this.a = attrs; this.kids = []; this.parent = null; this.h = {}; this.style = {};
    this.disabled = 'disabled' in attrs; this._value = attrs.value;
    const list = () => (this.a.class || '').split(/\s+/).filter(Boolean);
    this.classList = {contains: c => list().includes(c), toggle: (c, on = !list().includes(c)) => {
      this.a.class = list().filter(x => x !== c).concat(on ? c : []).join(' '); return on; }};
    this.classList.add = c => this.classList.toggle(c, true); this.classList.remove = c => this.classList.toggle(c, false);
    this.dataset = new Proxy({}, {get: (_, k) => this.a['data-' + String(k)]}); }
  get id(){ return this.a.id; } set className(v){ this.a.class = v; }
  get value(){ if (this._value !== undefined || this.tag !== 'select') return this._value;
    const o = this.kids.filter(k => k.a); return (o.find(k => 'selected' in k.a) || o[0]).a.value; }
  set value(v){ this._value = String(v); }
  get textContent(){ return this.kids.map(k => typeof k === 'string' ? k : k.textContent).join(''); }
  set textContent(v){ this.clear(); this.kids = [String(v)]; }
  set innerHTML(v){ this.clear(); T.parse(v, this); }
  clear(){ this.kids.forEach(k => { if (k.parent) k.parent = null; }); this.kids = []; }
  append(...n){ n.forEach(k => { k.parent = this; this.kids.push(k); }); } appendChild(n){ this.append(n); return n; }
  replaceChildren(...n){ this.clear(); this.append(...n); }
  insertRow(){ return this.appendChild(new El('tr')); } insertCell(){ return this.appendChild(new El('td')); }
  setAttribute(k, v){ this.a[k] = String(v); } getAttribute(k){ return this.a[k] ?? null; }
  contains(e){ for (; e; e = e.parent) if (e === this) return true; return false; }
  all(){ return this.kids.flatMap(k => typeof k === 'string' ? [] : [k, ...k.all()]); }
  is(sel){ return sel.split(',').some(s => { const p = s.trim().split(/\s+/); let e = this;
    const one = (e, q) => q.match(/^[\w-]+|[.#][\w-]+|\[[^\]]+\]/g).every(m => m[0] === '.' ? e.classList.contains(m.slice(1)) :
      m[0] === '#' ? e.id === m.slice(1) : m[0] === '[' ? (([k, v]) => k in e.a && (v === undefined || e.a[k] === v.replace(/"/g, '')))(m.slice(1, -1).split('=')) : e.tag === m);
    if (!one(e, p.pop())) return false;
    while (p.length){ e = e.parent; if (!e) return false; if (one(e, p[p.length - 1])) p.pop(); } return true; }); }
  closest(s){ for (let e = this; e; e = e.parent) if (e.is(s)) return e; return null; }
  querySelectorAll(s){ return this.all().filter(e => e.is(s)); } querySelector(s){ return this.querySelectorAll(s)[0] || null; }
  addEventListener(t, f){ (this.h[t] ||= []).push(f); } focus(){ T.focus = this; } blur(){ T.focus = null; }
  setPointerCapture(){} getBoundingClientRect(){ return {left:0, top:0, width:+this.a.width || 300, height:+this.a.height || 300}; }
  getContext(){ return new Proxy({}, {get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; }}); }
}
T.parse = (html, root) => { const stack = [root], re = /<!--[^]*?-->|<\/([\w-]+)>|<([\w-]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>|([^<]+)/g; let m;
  while ((m = re.exec(html))){ const top = stack[stack.length - 1];
    if (m[1]){ if (stack.length > 1) stack.pop(); }
    else if (m[2]){ const a = {}; for (const x of m[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) a[x[1]] = x[2] ?? '';
      const e = new El(m[2], a); top.append(e); if (!/^(input|br|img)$/.test(m[2])) stack.push(e); }
    else if (m[4]) top.kids.push(m[4]); } };
T.body = new El('body');
const live = () => T.focus && T.body.contains(T.focus) ? T.focus : T.body;
Object.assign(globalThis, {
  document: {hidden:false, body:T.body, get activeElement(){ return live(); }, getElementById: id => T.body.all().find(e => e.id === id) || null,
    querySelector: s => T.body.querySelector(s), querySelectorAll: s => T.body.querySelectorAll(s),
    createElement: t => new El(t), createElementNS: (_, t) => new El(t), addEventListener: (t, f) => (T.doc[t] ||= []).push(f)},
  window: globalThis, navigator: {}, location: {protocol:'https:'}, performance: {now: () => T.now},
  addEventListener: (t, f) => (T.win[t] ||= []).push(f), prompt: () => T.prompt, confirm: () => true,
  setTimeout: (f, ms = 0) => { T.timers.push({id:++T.ids, at:T.now + ms, f}); return T.ids; },
  clearTimeout: id => { T.timers = T.timers.filter(t => t.id !== id); },
  requestAnimationFrame: f => { T.frames.push({id:++T.ids, f}); return T.ids; },
  cancelAnimationFrame: id => { T.frames = T.frames.filter(t => t.id !== id); },
  localStorage: {getItem: k => { if (T.locked) throw Error('locked'); return T.store[k] ?? null; }, setItem: (k, v) => { if (T.locked) throw Error('full'); T.store[k] = String(v); }}
});
T.fire = (el, type, props = {}) => { const e = {type, target:el, pointerId:1, buttons:1, detail:1, clientX:0, clientY:0, preventDefault(){}, ...props};
  if (type === 'click' && el.disabled) return;
  for (let n = el; n; n = n.parent){ if (n['on' + type]) n['on' + type](e); (n.h[type] || []).forEach(f => f(e)); }
  if (globalThis['on' + type]) globalThis['on' + type](e); (T.win[type] || []).forEach(f => f(e)); };
T.click = id => T.fire(document.getElementById(id), 'click');
T.key = (key, type = 'keydown', code = key) => T.fire(live(), type, {key, code});
T.pick = (id, v) => { const e = document.getElementById(id); e.value = v; T.fire(e, 'change'); };
T.wait = ms => { T.now += ms; T.timers.filter(t => t.at <= T.now).forEach(t => { T.timers = T.timers.filter(x => x !== t); t.f(); }); };
T.frame = (ms = 1000 / 60) => { T.wait(ms); const f = T.frames; T.frames = []; f.forEach(x => x.f(T.now)); };
T.hide = on => { document.hidden = on; (T.doc.visibilitychange || []).forEach(f => f({}));
  if (on) ['blur', 'pagehide'].forEach(t => (T.win[t] || []).forEach(f => f({}))); };
T.text = id => document.getElementById(id).textContent;
T.saved = k => JSON.parse(T.store[k] || 'null');
globalThis.eq = (got, want, why) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw Error(why + ': got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want)); };
globalThis.ok = (v, why) => { if (!v) throw Error(why); };
'''

# Walks the first player to the gate by the shortest route.
SOLVE = '''
   const solve = () => { const m = __maze.maze(), n = __maze.size(), seen = new Set(['0,0']), q = [[0, 0, []]];
     while (q.length){ const [x, y, path] = q.shift(); if (x === n - 1 && y === n - 1) return path.forEach(d => __maze.move(0, ...d));
       for (const [k, dx, dy] of [['e',1,0],['w',-1,0],['s',0,1],['n',0,-1]]) if (!m[y][x][k] && !seen.has([x+dx, y+dy].join())){ seen.add([x+dx, y+dy].join()); q.push([x+dx, y+dy, [...path, [dx, dy]]]); } } };
   const step = () => ['e','s'].forEach((k, i) => { const [x, y] = __maze.pos[0]; if (!__maze.maze()[y][x][k]) __maze.move(0, i ? 0 : 1, i); });
   '''
# Draws every line in order on the smallest board.
FILL = '''
   const id = i => document.getElementById(i), fill = () => { for (let h; (h = document.querySelector('.hit'));) T.fire(h, 'click'); };
   T.pick('size', '3'); '''

# name: (page, saved data, steps). Steps share the page script's scope.
CASES = {
 'cloud_reload_records': ('cloud-orchard', {'cloud-orchard-save-v1':'{"mode":"2","best":[13,17],"flights":[2,4]}'}, '''
   ok(T.text('stats').includes('best 13 (2 flights)') && T.text('stats').includes('best 17 (4 flights)'), 'both saved records shown');'''),
 'maze_reload_wins': ('maze', {'mazerace-save-v1':'{"mode":"2","wins":[3,8]}'}, '''
   eq([+T.text('w1'),+T.text('w2')], [3,8], 'both saved win totals');'''),
 'maze_keyboard_after_restart': ('maze', {}, '''
   T.click('restart'); document.getElementById('restart').focus();
   const east = !__maze.maze()[0][0].e, code = east ? 'KeyD' : 'KeyS';
   T.fire(document.getElementById('mode'), 'keydown', {code});
   T.fire(document.getElementById('restart'), 'keydown', {code,metaKey:true});
   eq(__maze.pos[0], [0,0], 'selector and shortcuts ignored');
   T.key(east ? 'd' : 's', 'keydown', code);
   eq(__maze.pos[0], east ? [1,0] : [0,1], 'movement with restart focused');'''),
 'quiz_unique_questions': ('know-us', {}, '''
   T.pick('rounds','26'); T.click('start');
   const shown = new Set();
   for(let i=0;i<26;i++){
     const question = T.text('question');
     shown.add(question);
     T.wait(400); T.fire($('choices').kids[1],'click');
     eq(T.text('question'),question,'same prompt for guesser');
     T.wait(400); T.fire($('choices').kids[0],'click');
     T.wait(400); T.fire($('buttons').kids[0],'click');
   }
   eq(shown.size,26,'full deck without repeats');
   eq(document.activeElement.id,'finalscore','results reached');
   eq(T.saved('know-us-save-v1').played,1,'completed round counted once');'''),
 # Cloud Orchard
 'cloud_damaged_save': ('cloud-orchard', {'cloud-orchard-save-v1': '{"mode":"2","levels":null,"names":7,"best":null,"flights":[3]}'}, '''
   T.click('east'); ok(/Player 1 · 1 points/.test(T.text('status')), 'plays: ' + T.text('status')); ok(/3 flights/.test(T.text('stats')), 'good values kept');'''),
 # Brick Burst
 'brick_launch_keeps_run': ('brick-burst', {}, '''
   c.onpointerdown(); score = 50; ball.y = 800; T.frame(); eq(lives, 2, 'one life lost');
   T.click('start'); eq([live, lives, score], [true, 2, 50], 'Launch continues the run');'''),
 'brick_player_two_gets_a_turn': ('brick-burst', {}, '''
   $('mode').value = '2'; start(); launch(); lives = 1; score = 30; ball.y = 800; T.frame(); eq(who, 1, 'second player is up');
   T.click('start'); eq([live, who, lives], [true, 1, 3], 'their Launch button works');'''),
 'brick_winner_is_this_match_and_shown': ('brick-burst', {'brick-burst-save-v1': '{"best":900,"players":[{"name":"Player 1","level":1,"score":900},{"name":"Player 2","level":1,"score":0}]}'}, '''
   $('mode').value = '2'; start(); launch(); lives = 1; score = 10; ball.y = 800; T.frame();
   ok(/pass the phone/.test(T.text('who')), 'handover shown: ' + T.text('who'));
   launch(); lives = 1; score = 70; ball.y = 800; T.frame(); eq(T.text('who'), 'Player 2 wins!', 'result');'''),
 'brick_after_run_over': ('brick-burst', {}, '''
   launch(); lives = 1; score = 10; ball.y = 800; T.frame(); ok(/Run over/.test(T.text('who')), 'end shown: ' + T.text('who'));
   c.onpointerdown(); eq([live, lives, score], [true, 3, 0], 'tapping the board starts a new run');'''),
 'brick_score_saved_when_app_closes': ('brick-burst', {}, '''
   launch(); score = 440; T.hide(true); eq(T.saved('brick-burst-save-v1')?.best, 440, 'best');'''),
 'brick_restart_keeps_best': ('brick-burst', {}, '''
   launch(); score = 440; start(); eq(T.saved('brick-burst-save-v1')?.best, 440, 'best');'''),
 'brick_ball_leaves_wall': ('brick-burst', {}, '''
   launch(); bricks = [{hp:1,x:0,y:0,w:1,h:1}]; Object.assign(ball, {x:581.2, y:400, vx:400, vy:-1});
   T.frame(32); for (let i = 0; i < 12; i++) T.frame(16); ok(ball.x < 560, 'ball left the wall after a slow frame, x ' + ball.x);'''),
 'brick_two_thumbs': ('brick-burst', {}, '''
   launch(); const l = $('left'), r = $('right'); l.onpointerdown({}); r.onpointerdown({}); l.onpointerup({});
   const x = paddle.x; T.frame(); ok(paddle.x > x, 'right is still held');'''),
 'brick_background_releases_buttons': ('brick-burst', {}, '''
   launch(); $('right').onpointerdown({}); T.key('d'); T.hide(true); T.hide(false); const x = paddle.x; T.frame(); eq(paddle.x, x, 'paddle rests');'''),
 'brick_space_launches': ('brick-burst', {}, '''T.key(' '); ok(live, 'launched from the keyboard');'''),
 'brick_damaged_save': ('brick-burst', {'brick-burst-save-v1': '{"best":120,"players":[null]}'}, '''launch(); T.frame(); eq(T.text('best'), 'Best: 120', 'best kept');'''),
 # Sky Puck
 'puck_new_match_resets_score': ('sky-puck', {}, '''score = [4, 2]; scoreGoal(1); T.click('start'); eq([T.text('s1'), T.text('s2')], ['0', '0'], 'shown score');'''),
 'puck_drag_keeps_its_paddle': ('sky-puck', {}, '''
   c.onpointerdown({clientX:300, clientY:700, pointerId:1, buttons:1}); const comet = {...p[1]};
   c.onpointermove({clientX:200, clientY:300, pointerId:1, buttons:1}); eq([p[1].x, p[1].y], [comet.x, comet.y], 'Comet is not dragged'); eq(p[0].x, 200, 'orange follows');'''),
 'puck_two_players_cross_midline': ('sky-puck', {}, '''
   T.pick('mode', '2'); c.onpointerdown({clientX:300, clientY:700, pointerId:1, buttons:1}); c.onpointerdown({clientX:300, clientY:100, pointerId:2, buttons:1});
   c.onpointermove({clientX:100, clientY:380, pointerId:1, buttons:1}); eq([p[0].x, p[1].x], [100, 300], 'each finger keeps its paddle');'''),
 'puck_pad_moves_by_drag': ('sky-puck', {}, '''
   T.pick('mode', '2'); const d = $('pad2'), y = p[1].y = 200; p[1].x = 300; d.onpointerdown({clientX:500, clientY:850, pointerId:3, buttons:1});
   d.onpointermove({clientX:480, clientY:820, pointerId:3, buttons:1}); eq([p[1].x, p[1].y], [280, y - 30], 'blue pad');'''),
 'puck_same_speed_at_120hz': ('sky-puck', {}, '''
   const glide = hz => { p[0].x = p[1].x = 555; p[0].y = 730; p[1].y = 45; $('mode').value = '2'; active = true; T.frame(1); T.frame(1); b = {x:100, y:390, r:17, vx:300, vy:0}; for (let i = 0; i < hz; i++) T.frame(1000 / hz); return Math.abs(b.vx); };
   const a = glide(60), z = glide(120); ok(Math.abs(a - z) < 5, 'speed after a second: ' + a + ' and ' + z);'''),
 'puck_solo_wins_stay_out_of_duel_tally': ('sky-puck', {}, '''score = [4, 0]; scoreGoal(0); eq([save.wins, save.level], [[0, 0], 2], 'tally and Comet level');'''),
 'puck_background_releases_keys': ('sky-puck', {}, '''T.key('d'); T.hide(true); T.hide(false); const x = p[0].x; T.frame(); eq(p[0].x, x, 'paddle rests');'''),
 'puck_damaged_save': ('sky-puck', {'sky-puck-save-v1': '{"level":3,"names":null,"wins":null}'}, '''eq(T.text('best'), 'Comet Lv 3', 'level kept'); T.pick('mode', '2'); T.frame();'''),
 'puck_rename_by_tap': ('sky-puck', {}, '''T.prompt = 'Ace'; T.click('n1'); eq(T.saved('sky-puck-save-v1')?.names[0], 'Ace', 'name');'''),
 'puck_goal_announced': ('sky-puck', {}, '''scoreGoal(1); const s = document.querySelectorAll('[role="status"]').map(e => e.textContent).join(); ok(/Comet scores. 0 to 1/.test(s), 'spoken: ' + s);'''),
 # Last Gate
 'gate_one_loop_after_restart': ('last-gate', {}, '''drop(); T.frame(); drop(); drop(); eq(T.frames.length, 1, 'game loops');'''),
 'gate_dash_moves': ('last-gate', {}, '''
   drop(); bots.forEach(q => q.cd = 99); const q = players[0]; Object.assign(q, {x:360, y:330, ang:0}); $('dash').onpointerdown(); for (let i = 0; i < 12; i++) T.frame(); ok(q.x > 400, 'dashed to ' + q.x);'''),
 'gate_pad_two_fingers': ('last-gate', {}, '''
   drop(); const [up, right] = ['0,-1', '1,0'].map(v => document.querySelector('#move').querySelectorAll('button').find(q => q.dataset.v === v));
   T.fire(up, 'pointerdown', {pointerId:1}); T.fire(right, 'pointerdown', {pointerId:2}); T.fire(up, 'pointerup', {pointerId:1}); eq(touchV, [1, 0], 'second finger still steers');'''),
 'gate_background_releases_controls': ('last-gate', {}, '''
   drop(); T.key('d'); T.fire(document.querySelector('#move').querySelectorAll('button')[0], 'pointerdown'); T.hide(true); T.hide(false); eq([!!keys.d, touchV], [false, null], 'released');'''),
 'gate_shift_does_not_jam_slash': ('last-gate', {}, '''T.key('/'); T.key('?', 'keyup'); ok(!keys['/'], 'blue dash released');'''),
 'gate_damaged_save': ('last-gate', {'last-gate-save-v1': '{"best":6,"wins":null,"names":null}'}, '''
   eq(T.text('best'), '6', 'best kept'); drop(); bots.forEach(q => q.alive = false); T.frame(); ok(/cleared/.test(T.text('state')), 'round ends');'''),
 'gate_rename_by_tap': ('last-gate', {}, '''T.prompt = 'Ace'; T.click('name1'); eq(T.saved('last-gate-save-v1')?.names[0], 'Ace', 'name');'''),
 'gate_fire_by_keyboard': ('last-gate', {}, '''drop(); T.fire($('fire'), 'click', {detail:0}); eq(shots.length, 1, 'shots');'''),
 # Maze Race
 'maze_restart_cancels_next_level_timer': ('maze', {}, SOLVE + '''solve(); T.wait(1000); T.click('restart'); step(); const at = __maze.pos[0]; ok(at.join() !== '0,0', 'moved'); T.wait(1000); eq(__maze.pos[0], at, 'maze not restarted under the player');'''),
 'maze_clock_stops_in_background': ('maze', {'mazerace-save-v1': '{"mode":"1"}'}, SOLVE + '''
   T.wait(2000); T.hide(true); T.wait(60000); T.hide(false); T.wait(1000); solve(); eq(T.saved('mazerace-save-v1').best['1'], 3, 'best time');'''),
 'maze_damaged_save': ('maze', {'mazerace-save-v1': '{"level":5,"wins":null,"best":null,"names":null}'}, '''T.frame(); eq(__maze.level, 5, 'level kept'); ok(/Level 5/.test(T.text('status')), 'draws');'''),
 'maze_rename_by_tap': ('maze', {}, '''T.prompt = 'Ace'; T.click('n1'); eq(T.saved('mazerace-save-v1')?.names[0], 'Ace', 'name');'''),
 'maze_result_announced': ('maze', {}, SOLVE + '''
   solve(); const s = document.querySelectorAll('[role="status"]').map(e => e.textContent).join(); ok(/Player 1 wins level 1/.test(s), 'spoken: ' + s);'''),
 # Dots & Boxes
 'dots_new_game_cancels_result': ('dots', {}, FILL + '''fill(); T.click('new'); T.wait(500); ok(!id('ov').classList.contains('show'), 'no result box over the new game');'''),
 'dots_undo_takes_back_win': ('dots', {}, FILL + '''
   const total = () => { const w = T.saved('dab-wins'); return w[1] + w[2] + w.tie; };
   fill(); eq(total(), 1, 'counted'); T.click('undo'); fill(); eq(total(), 1, 'counted once');'''),
 'dots_computer_does_not_replace_name': ('dots', {'dab-names': '["Ace","Bee"]'}, FILL + '''
   T.pick('mode', '1'); id('n1').value = 'Ada'; T.fire(id('n1'), 'input'); eq(T.saved('dab-names'), ['Ada', 'Bee'], 'names');'''),
 'dots_damaged_wins_keep_names': ('dots', {'dab-wins': '{"1":4', 'dab-names': '["Ace","Bee"]'}, FILL + '''fill(); eq(T.saved('dab-names'), ['Ace', 'Bee'], 'names'); ok(!JSON.stringify(T.saved('dab-wins')).includes('null'), 'wins');'''),
 'dots_partial_wins': ('dots', {'dab-wins': '{"1":4}'}, FILL + '''fill(); ok(!/NaN|undefined/.test(T.text('tally')), T.text('tally'));'''),
 'dots_lines_work_by_keyboard': ('dots', {}, FILL + '''
   const n = document.querySelectorAll('.hit').length, h = document.querySelectorAll('.hit')[3]; ok(h.getAttribute('aria-label') && h.getAttribute('role') === 'button', 'line is a named button');
   h.focus(); T.key('Enter'); eq(document.querySelectorAll('.hit').length, n - 1, 'line drawn'); ok(document.activeElement.is('.hit'), 'focus stays on the board');'''),
 'dots_result_takes_focus': ('dots', {}, FILL + '''fill(); T.wait(500); ok(id('ov').contains(document.activeElement), 'focus in the result'); T.click('again'); ok(!id('ov').contains(document.activeElement) && document.activeElement !== document.body, 'focus back on the page');'''),
 'dots_emoji_initial': ('dots', {'dab-names': '["\\ud83d\\ude80","\\ud83d\\ude80"]'}, FILL + '''fill(); eq(document.querySelector('.lbl').textContent, '\\u{1F680}', 'box label');'''),
 # Us, Obviously
 'quiz_double_tap': ('know-us', {}, '''begin(); T.wait(1000); $('choices').kids[2].onclick(); $('choices').kids[2].onclick(); eq(scores, [0, 0], 'the second tap is not a guess');
   T.wait(1000); $('choices').kids[2].onclick(); eq(scores, [0, 1], 'the real guess counts');'''),
 'quiz_streak_is_per_round': ('know-us', {}, '''begin(); best = 5; begin(); idx = qs.length; finish(); ok(/streak: 0/.test(T.text('resulttext')) || /tie/.test(T.text('resulttext')) && best === 0, 'streak ' + best);'''),
 'quiz_damaged_save': ('know-us', {'know-us-save-v1': '{"best":"x","played":4}'}, '''begin(); finish(); eq([save.best, save.played], [0, 5], 'numbers');'''),
 'quiz_focus_follows_steps': ('know-us', {}, '''begin(); T.wait(1000); const q = $('choices').kids[0]; q.focus(); q.onclick(); eq(document.activeElement.id, 'kind', 'focus');'''),
}
PAGES = ['cloud-orchard', 'brick-burst', 'sky-puck', 'last-gate', 'maze', 'dots', 'know-us']


def run(name):
    page, store, steps = CASES[name]
    html = (ROOT / f'{page}.html').read_text()
    body = html[html.index('<body'):]
    body = body[body.index('>') + 1:]
    start = body.rindex('<script>')
    script = body[start + 8:body.index('</script>', start)]
    program = (BROWSER + f'T.store = {json.dumps(store)}; T.parse({json.dumps(body[:start])}, T.body);\n'
               f'try {{ (function(){{\n{script}\n;(() => {{ {steps} }})(); }})(); print("ok"); }} catch (e) {{ print("no: " + e.message); }}\n')
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as f:
        f.write(program)
    try:
        r = subprocess.run([JSC, f.name], capture_output=True, text=True, timeout=20)
        return name, (r.stdout + r.stderr).strip()
    finally:
        os.unlink(f.name)


def rules(css, name):
    """Problems a stand-in browser cannot see: markup and style faults, checked as text."""
    want = {'zoom is allowed': not re.search('user-scalable=no|maximum-scale', css),
            'double tap does not zoom': 'touch-action:manipulation' in css}
    if name != 'cloud-orchard':
        want['44px buttons'] = 'min-height:44px' in css
        want['named menus'] = all('aria-label=' in tag for tag in re.findall('<select[^>]*>', css))
    if name in ('brick-burst', 'sky-puck', 'last-gate', 'maze'):
        want['named canvas'] = bool(re.search('<canvas[^>]*aria-label=', css))
    if name in ('brick-burst', 'sky-puck', 'maze'):
        want['board and touch controls share a small upright screen'] = bool(re.search(r'orientation:portrait\)[^@]*canvas\{[^}]*max-height', css))
    if name == 'last-gate':
        want['fire and dash both fit 320px'] = bool(re.search(r'max-width:480px\)\{[^@]*\.act button\{width:62px', css))
    if name in ('maze', 'dots', 'know-us'):
        want['large text menus fit the controls'] = '.controls select{min-width:0;max-width:100%}' in css
    if name == 'maze':
        want['both pads fit 320px'] = 'repeat(3,44px)' in css
    if name in ('maze', 'dots'):
        want['menus do not zoom the page'] = 'select{font-size:16px}' in css
    return [what for what, good in want.items() if not good]


failed = 0
with concurrent.futures.ThreadPoolExecutor(2) as pool:
    for name, result in pool.map(run, CASES):
        failed += result != 'ok'
        print('ok  ' if result == 'ok' else 'FAIL', name, '' if result == 'ok' else result)
for page in PAGES:
    wrong = rules((ROOT / f'{page}.html').read_text(), page)
    failed += bool(wrong)
    print('FAIL' if wrong else 'ok  ', page + ' markup', '; '.join(wrong))
print(f'{len(CASES) + len(PAGES)} checks, {failed} failed')
sys.exit(bool(failed))
