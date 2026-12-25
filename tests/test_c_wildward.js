// Behaviour tests for wildward/app.js. Usually started by tests/test_c_wildward.py.
// jsc tests/test_c_wildward.js -- [root folder]
const ROOT = (typeof arguments !== 'undefined' && arguments[0]) || '.';
const SOURCE = read(ROOT + '/wildward/app.js');
const KEY = 'wildward-games-v1';

// A small fake browser: just enough DOM, canvas, storage and clock for the game to run.
function boot({ store = {}, failStorage = false, hash = '', sideways = false, reduced = false, stageWidth = 720 } = {}) {
  let now = 0, timers = [], frame = null, nid = 1;
  const ids = {}, listeners = {}, doc = { hidden: false, activeElement: null };
  const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k.startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  class El {
    constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.style = {}; this.on = {}; this._text = ''; this.hidden = false; this.open = false; this.className = ''; this.width = 720; this.height = 432; this.clientWidth = stageWidth;
      const c = new Set(); this.classes = c; this.classList = { add: x => c.add(x), remove: x => c.delete(x), toggle: (x, v) => (v ?? !c.has(x)) ? c.add(x) : c.delete(x), contains: x => c.has(x) }; }
    get textContent() { return this._text; } set textContent(v) { this._text = String(v); }
    get innerHTML() { return this._html || ''; }
    set innerHTML(v) {
      this._html = v; if (this.contains(doc.activeElement) && doc.activeElement !== this) doc.activeElement = doc.body;
      this.children = [];
      for (const m of v.matchAll(/<(button|canvas|div)\b([^>]*)>/g)) {
        const e = new El(m[1]); e.disabled = /\sdisabled/.test(m[2]); e.className = (m[2].match(/class="([^"]*)"/) || [, ''])[1];
        const id = m[2].match(/\bid="([^"]+)"/); if (id) { e.id = id[1]; ids[id[1]] = e; }
        for (const d of m[2].matchAll(/data-(\w+)="([^"]*)"/g)) e.dataset[d[1]] = d[2];
        e.parent = this; this.children.push(e);
      }
    }
    get childElementCount() { return this.children.length; }
    append(e) { e.parent = this; this.children.push(e); }
    contains(e) { for (; e; e = e.parent) if (e === this) return true; return false; }
    querySelectorAll(q) { const k = q.match(/^\[data-(\w+)/); return this.children.filter(e => k ? k[1] in e.dataset : q === 'button' ? e.tag === 'button' : false); }
    querySelector(q) { return this.children.find(e => e.className.split(' ').includes(q.slice(1))) || null; }
    addEventListener(t, f) { (this.on[t] ||= []).push(f); }
    fire(t, e = {}) { e = { type: t, preventDefault() {}, stopPropagation() {}, target: this, detail: 0, ...e }; if (this['on' + t]) this['on' + t](e); (this.on[t] || []).forEach(f => f(e)); }
    click() { this.fire('click'); }
    focus() { doc.activeElement = this; }
    showModal() { this.open = true; } close() { this.open = false; }
    getContext() { return ctx; } getBoundingClientRect() { return { left: 0, top: 0, width: this.width, height: this.height }; }
    closest() { return null; }
  }
  const el = id => ids[id] ||= Object.assign(new El('div'), { id });
  const dpad = ['up', 'left', 'right', 'down'].map(d => { const b = new El('button'); b.dataset.dir = d; return b; });
  const cards = ['island', 'meadow'].map(o => { const b = new El('button'); b.dataset.open = o; return b; });
  doc.body = doc.activeElement = new El('body');
  Object.assign(doc, { getElementById: el, createElement: t => new El(t), querySelectorAll: q => q === '.dpad button' ? dpad : q === '[data-open]' ? cards : [], addEventListener: (t, f) => (listeners[t] ||= []).push(f) });
  el('confirm'); el('sheet'); el('tabs').parent = el('sheet'); el('sheet-body').parent = el('sheet');
  const localStorage = { getItem: k => { if (failStorage) throw Error('blocked'); return k in store ? store[k] : null; }, setItem: (k, v) => { if (failStorage) throw Error('full'); store[k] = String(v); } };
  const env = {
    document: doc, localStorage, location: { hash }, history: { replaceState: (a, b, h) => { env.location.hash = h; } },
    matchMedia: q => ({ matches: q.includes('reduced') ? reduced : sideways }), scrollTo() {},
    addEventListener: (t, f) => (listeners[t] ||= []).push(f),
    setTimeout: (f, ms = 0) => { timers.push({ id: nid, at: now + ms, f }); return nid++; }, clearTimeout: id => { timers = timers.filter(t => t.id !== id); },
    requestAnimationFrame: f => { frame = f; }, window: {},
  };
  const game = { env, store, el, dpad, cards, doc };
  new Function(...Object.keys(env), SOURCE)(...Object.values(env));
  game.ww = env.window.__ww;
  game.emit = (t, e = {}) => (listeners[t] || []).forEach(f => f({ preventDefault() {}, target: {}, ...e }));
  game.run = (seconds, hz = 60) => { for (let i = 0, n = Math.round(seconds * hz); i < n; i++) {
    now += 1000 / hz; const due = timers.filter(t => t.at <= now); timers = timers.filter(t => t.at > now); due.forEach(t => t.f()); drainMicrotasks();
    const f = frame; frame = null; if (!f) throw Error('the game loop stopped'); f(now); drainMicrotasks();
  } };
  game.skipTalk = () => { for (let i = 0; i < 80 && game.ww.DLG.active; i++) { game.ww.pressA(); game.run(.1); } };
  game.saved = () => JSON.parse(store[KEY]);
  return game;
}
const island = (o = {}) => ({ v: 2, map: 'harbor', x: 15, y: 14, dir: 'up', f: { intro: 1, metMira: 1 }, ...o });
const pal = (sp, lv = 5, hp = 20) => ({ sp, lv, xp: 0, hp });
const meadow = (o = {}) => ({ v: 2, map: 'station', x: 8, y: 9, dir: 'down', f: { starter: 1, intro: 1 }, party: [pal('Mosslet')], pen: [], seen: ['Mosslet'], caught: ['Mosslet'], items: { orb: 5, berry: 1, tonic: 2 }, acorns: 10, steps: 0, ribbons: [], wins: 0, ...o });
const withSave = (s, o = {}) => boot({ store: { [KEY]: JSON.stringify(s) }, ...o });
const eq = (a, b, why) => { a = JSON.stringify(a); b = JSON.stringify(b); if (a !== b) throw Error(`${why}: got ${a}, wanted ${b}`); };
const ok = (v, why) => { if (!v) throw Error(why); };

const TESTS = {
  // --- guards: these also pass on the original
  guard_healthy_saves_load_unchanged() {
    const m = meadow({ party: [pal('Puddip', 7, 0), pal('Mosslet')], caught: ['Puddip', 'Mosslet'], seen: ['Puddip', 'Mosslet'], ribbons: ['Brook'], f: { starter: 1, intro: 1, q1: 1, beat_kip: 1 } });
    const g = withSave({ meadow: m, island: island() }, { hash: '#meadow' }); g.run(1);
    eq(g.saved().meadow, m, 'meadow save'); eq(g.saved().island.x, 15, 'island save');
  },
  guard_storage_blocked_still_plays() { const g = boot({ failStorage: true, hash: '#island' }); g.run(1); g.skipTalk(); eq(g.ww.G.map.id, 'harbor', 'map'); },
  guard_every_walkable_spot_keeps_its_position() {
    for (const [mode, key] of [['island', 'ISLAND'], ['meadow', 'MEADOW']]) {
      const base = mode === 'island' ? island() : meadow({ party: [pal('Puddip')], caught: ['Puddip'], seen: ['Puddip'] });
      const g = withSave({ [mode]: base }, { hash: '#' + mode }), W = g.ww;
      for (const id of Object.keys(W[key])) {
        const into = Object.values(W[key]).flatMap(d => d.warps).find(w => w.to === id) || { tx: 8, ty: 11 };
        W.loadMap(id, into.tx, into.ty, 'up');
        const spots = [];
        for (let y = 0; y < W.G.map.h; y++) for (let x = 0; x < W.G.map.w; x++) if (W.findPath(x, y) && !W.G.ents.some(e => e.solid && x >= e.x && x < e.x + (e.w || 1) && y >= e.y && y < e.y + (e.h || 1))) spots.push([x, y]);
        ok(spots.length > 5, id + ' has nowhere to walk');
        for (const [x, y] of spots.filter((_, i) => i % 9 === 0)) { Object.assign(W.G.s, { map: id, x, y }); W.startGame(mode); eq([W.G.map.id, W.G.px, W.G.py], [id, x, y], 'position after loading'); }
      }
    }
  },
  // --- saves
  damaged_json_is_kept() {
    const bad = '{"island":{"v":2,"map":"har', g = boot({ store: { [KEY]: bad }, hash: '#island' }); g.run(1);
    ok(Object.entries(g.store).some(([k, v]) => k !== KEY && v === bad), 'the unreadable save was thrown away'); ok(/could not be read/.test(g.el('save-note').textContent), 'player not told');
  },
  json_of_the_wrong_type_still_saves() {
    for (const raw of ['[]', '5', '"x"']) { const g = boot({ store: { [KEY]: raw }, hash: '#island' }); g.run(1); g.emit('visibilitychange'); g.skipTalk(); eq(g.saved().island && g.saved().island.v, 2, 'saved island for ' + raw); }
  },
  partial_meadow_save_loads() {
    const g = withSave({ meadow: { v: 2, map: 'station', x: 8, y: 9, dir: 'down', f: { starter: 1 }, party: [{ sp: 'Emberoo' }, { sp: 'Nobody', lv: 3 }] } }); g.run(.2);
    g.cards[1].click(); g.run(1); const s = g.ww.G.s; eq(s.party.map(p => [p.sp, p.lv, p.xp]), [['Emberoo', 5, 0]], 'party'); ok(s.party[0].hp > 0 && s.items.orb === 5 && s.caught.includes('Emberoo'), 'missing parts filled in');
  },
  lost_party_gets_a_new_partner() { const g = withSave({ meadow: meadow({ party: 7 }) }, { hash: '#meadow' }); g.run(.5); ok(!g.ww.G.s.f.starter, 'Fern would never offer a partner'); },
  damaged_position_is_repaired() {
    for (const o of [{ x: null }, { x: 0, y: 0 }, { x: 900 }, { map: 'gone', x: 1, y: 1 }]) { const g = withSave({ island: island(o) }, { hash: '#island' }); g.run(.3); const G = g.ww.G; ok(g.ww.findPath(15, 13) || (G.px === 15 && G.py === 13), 'player is stuck for ' + JSON.stringify(o)); }
    const g = withSave({ island: island({ dir: 'north' }) }, { hash: '#island' }); ok(['up', 'down', 'left', 'right'].includes(g.ww.G.dir), 'bad direction');
  },
  cave_reload_does_not_shut_player_in() {
    for (const [x, y] of [[10, 6], [11, 7], [12, 7]]) { const g = withSave({ island: island({ map: 'cave', x, y, f: { intro: 1, metMira: 1, won: 1, lantern: 1, shardCave: 1 } }) }, { hash: '#island' }); eq(g.ww.G.map.id, 'cave', 'map'); ok(g.ww.findPath(4, 14), `no way out from ${x},${y}`); ok(g.ww.G.s.f.shardCave, 'progress kept'); }
  },
  crates_cannot_seal_the_cave() {
    const g = withSave({ island: island({ map: 'cave', x: 19, y: 8, f: { intro: 1, metMira: 1, lantern: 1 } }) }, { hash: '#island' }), W = g.ww;
    W.G.ents.find(e => e.id === 'b').x = 19; W.G.ents.find(e => e.id === 'b').y = 7;
    for (let i = 0; i < 6; i++) { W.tryStep('up'); g.run(.4); }
    ok(W.findPath(4, 14), 'a crate blocks the only way out');
  },
  pickup_is_saved_at_once() { const g = withSave({ island: island({ x: 4, y: 10 }) }, { hash: '#island' }); g.run(.3); g.ww.tryStep('left'); g.run(.3); eq(g.saved().island.glass, ['g1'], 'saved sea glass'); },
  reward_is_saved_when_the_talk_starts() { const g = withSave({ island: island({ x: 15, y: 20, dir: 'right', f: { intro: 1, metMira: 1, shell: 1 } }) }, { hash: '#island' }); g.run(.3); g.ww.pressA(); g.run(.1); ok(g.ww.DLG.active, 'talking'); eq(g.saved().island.f.key, 1, 'saved key'); },
  back_button_saves() { const g = withSave({ island: island() }, { hash: '#island' }); g.run(.3); g.ww.tryStep('down'); g.run(.3); g.el('back').click(); eq(g.saved().island.y, 15, 'saved position'); },
  page_close_saves() { const g = withSave({ island: island() }, { hash: '#island' }); g.run(.3); g.ww.tryStep('down'); g.run(.3); g.emit('pagehide'); eq(g.saved().island.y, 15, 'saved position'); },
  // --- game rules, timing and input
  old_scene_stops_after_leaving() {
    const g = withSave({ meadow: meadow({ map: 'station', x: 8, y: 7 }), island: island() }, { hash: '#meadow' }), W = g.ww; g.run(.3);
    W.travel('brook', 1, 10, 'right'); g.env.location.hash = '#island'; g.emit('hashchange'); g.run(1);
    eq([W.G.mode, W.G.map.id, W.G.lock], ['island', 'harbor', 0], 'state');
  },
  battle_animation_ignores_refresh_rate() {
    const t = hz => { const g = withSave({ meadow: meadow({ map: 'brook', x: 15, y: 3, dir: 'right' }) }, { hash: '#meadow' }); g.run(.3); g.ww.pressA(); g.run(.1); g.skipTalk(); ok(g.ww.B.on, 'battle'); const a = g.ww.B.t; g.run(1, hz); return g.ww.B.t - a; };
    const a = t(60), b = t(120); ok(Math.abs(a - b) < .05, `60 Hz ${a.toFixed(2)}, 120 Hz ${b.toFixed(2)}`);
  },
  tap_while_walking_goes_to_the_tapped_spot() {
    const g = withSave({ island: island({ x: 8, y: 12 }) }, { hash: '#island' }), W = g.ww; g.run(.3); W.tryStep('right'); g.run(.05); const c = g.el('game');
    c.fire('pointerdown', { clientX: 12 * 48 + 24 - W.G.cam.x, clientY: 12 * 48 + 24 - W.G.cam.y }); g.run(2); eq([W.G.px, W.G.py], [12, 12], 'arrived');
  },
  background_releases_held_direction() {
    const g = withSave({ island: island() }, { hash: '#island' }); g.run(.3); g.dpad[3].fire('pointerdown'); g.doc.hidden = true; g.emit('visibilitychange'); g.doc.hidden = false; g.run(.3); const y = g.ww.G.py; g.run(1); eq(g.ww.G.py, y, 'still walking'); ok(!g.dpad[3].classes.has('on'), 'looks pressed');
  },
  buttons_work_without_a_pointer() {
    const g = withSave({ island: island() }, { hash: '#island' }); g.run(.3); g.dpad[3].click(); g.run(.3); eq(g.ww.G.py, 15, 'walk down');
    g.el('btn-b').click(); ok(g.el('sheet').open, 'menu'); g.el('sheet').close();
    const h = withSave({ island: island({ x: 10, y: 10 }) }, { hash: '#island' }); h.run(.3); h.el('btn-a').click(); h.run(.1); ok(h.ww.DLG.active, 'talk');
  },
  small_phone_sideways_keeps_wide_canvas() { const g = withSave({ island: island() }, { hash: '#island', sideways: true, stageWidth: 446 }); eq(g.el('game').width, 720, 'canvas'); eq(withSave({ island: island() }, { hash: '#island', stageWidth: 300 }).el('game').width, 480, 'upright canvas'); },
  tonic_is_not_wasted_on_rested_pals() { const g = withSave({ meadow: meadow({ party: [pal('Mosslet', 5, 40)] }) }, { hash: '#meadow' }); g.run(.3); g.el('menu-btn').click(); g.el('tabs').children.find(b => b.dataset.tab === 'bag').click(); const b = g.el('use-tonic'); if (!b.disabled) b.click(); eq(g.ww.G.s.items.tonic, 2, 'tonics'); },
  // --- accessibility
  talk_and_battle_are_announced() {
    const g = withSave({ meadow: meadow({ map: 'brook', x: 15, y: 3, dir: 'right' }) }, { hash: '#meadow' }); g.run(.3); g.ww.pressA(); g.run(.1); ok(/Trainer Kip: You’re the new trainee/.test(g.el('say').textContent), 'talk'); g.skipTalk(); g.run(5); ok(/What will Mosslet do/.test(g.el('say').textContent), 'battle');
  },
  battle_keeps_keyboard_focus() {
    const g = withSave({ meadow: meadow({ map: 'brook', x: 15, y: 3, dir: 'right' }) }, { hash: '#meadow' }); g.run(.3); g.ww.pressA(); g.run(.1); g.skipTalk(); g.run(5);
    const play = g.el('b-acts').children[0]; play.focus(); play.click(); ok(g.el('b-acts').children.includes(g.doc.activeElement), 'focus lost');
    g.doc.body.focus(); g.el('b-acts').children.at(-1).click(); eq(g.doc.activeElement === g.doc.body, true, 'number keys must not move focus');
  },
  menu_keeps_focus() { const g = withSave({ island: island() }, { hash: '#island' }); g.run(.3); g.el('menu-btn').click(); const t = g.el('tabs').children.find(b => b.dataset.tab === 'settings'); t.focus(); t.click(); eq(g.doc.activeElement.dataset.tab, 'settings', 'tab focus'); g.el('snd').focus(); g.el('snd').click(); eq(g.doc.activeElement.id, 'snd', 'button focus'); },
  no_white_flash_with_reduced_motion() {
    const g = withSave({ meadow: meadow({ x: 17, y: 5 }) }, { hash: '#meadow', reduced: true }), r = Math.random; g.run(.3); let top = 0;
    Math.random = () => 0; try { g.ww.tryStep('right'); for (let i = 0; i < 30; i++) { g.run(1 / 60); top = Math.max(top, g.ww.G.flash || 0); } } finally { Math.random = r; }
    ok(g.ww.G.lock > 0, 'an encounter started'); eq(top, 0, 'flash');
  },
  sound_resumes_after_background() {
    let resumed = 0; class AudioContext { constructor() { this.state = 'running'; this.currentTime = 0; AudioContext.last = this; } createOscillator() { return { frequency: {}, connect: x => x, start() {}, stop() {} }; } createGain() { return { gain: { exponentialRampToValueAtTime() {} }, connect: x => x }; } resume() { resumed++; this.state = 'running'; return Promise.resolve(); } }
    const g = withSave({ island: island({ x: 10, y: 10 }) }, { hash: '#island' }); g.env.window.AudioContext = AudioContext; g.run(.3); g.ww.pressA(); g.run(.5); ok(AudioContext.last, 'sound started'); AudioContext.last.state = 'interrupted'; g.run(.5); ok(resumed, 'sound stays off');
  },
};
let failed = 0;
for (const [name, test] of Object.entries(TESTS)) {
  try { test(); print('PASS ' + name); } catch (e) { failed++; print('FAIL ' + name + ' - ' + e.message); }
}
print(failed ? `${failed} failed` : 'all passed');
quit();
