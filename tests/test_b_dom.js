// A very small stand-in for a browser page: elements, events, canvas, storage and a clock the
// test controls. Loaded by jsc before a page's own script. See test_b_games.py.
var window = globalThis;
var ENV = { store: {}, storageThrows: false, now: 1000, timers: [], raf: null, at: null, reduced: false, confirm: true, asked: 0, workers: [], docs: {} };
class Style { setProperty(k, v) { this[k] = v; } getPropertyValue(k) { return this[k] || ''; } }
class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.childNodes = []; this.parentNode = null; this.attrs = {}; this.handlers = {};
    this.style = new Style(); this.disabled = false; this.captured = [];
    const el = this;
    this.dataset = new Proxy({}, {
      get: (_, k) => el.attrs['data-' + String(k)], has: (_, k) => ('data-' + String(k)) in el.attrs,
      set: (_, k, v) => { el.attrs['data-' + k] = String(v); return true; } });
    this.classList = {
      list: () => (el.attrs.class || '').split(/\s+/).filter(Boolean),
      contains: c => this.classList.list().includes(c),
      add: c => { if (!this.classList.contains(c)) el.attrs.class = this.classList.list().concat(c).join(' '); },
      remove: c => { el.attrs.class = this.classList.list().filter(x => x !== c).join(' '); },
      toggle: (c, on) => { on = on === undefined ? !this.classList.contains(c) : on; this.classList[on ? 'add' : 'remove'](c); return on; } };
  }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
  get title() { return this.attrs.title || ''; } set title(v) { this.attrs.title = v; }
  get tabIndex() { return 'tabindex' in this.attrs ? +this.attrs.tabindex : this.tagName === 'BUTTON' ? 0 : -1; } set tabIndex(v) { this.attrs.tabindex = String(v); }
  get children() { return this.childNodes.filter(n => n instanceof El); }
  get options() { return this.children; }
  get text() { return this.textContent; } set text(v) { this.textContent = v; }
  get value() { return this._v !== undefined ? this._v : this.tagName === 'SELECT' && this.children[0] ? this.children[0].attrs.value : ''; } set value(v) { this._v = String(v); }
  get textContent() { return this.childNodes.map(n => n instanceof El ? n.textContent : n).join(''); }
  set textContent(v) { this.drop(); this.childNodes = v === '' ? [] : [String(v)]; }
  get innerHTML() { return this._html || ''; }
  set innerHTML(v) { this.drop(); this.childNodes = []; this._html = v; parse(v, this); }
  get isConnected() { let e = this; while (e.parentNode) e = e.parentNode; return e === document.documentElement; }
  get firstElementChild() { return this.children[0] || null; }
  drop() { for (const c of this.children) c.parentNode = null; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; } removeAttribute(k) { delete this.attrs[k]; }
  append(...ns) { for (const n of ns) { if (n instanceof El) { n.remove(); n.parentNode = this; } this.childNodes.push(n); } }
  appendChild(n) { this.append(n); return n; }
  replaceChildren(...ns) { this.drop(); this.childNodes = []; this.append(...ns); }
  insertAdjacentHTML(_, h) { parse(h, this); }
  remove() { if (!this.parentNode) return; const p = this.parentNode; p.childNodes = p.childNodes.filter(n => n !== this); this.parentNode = null; }
  contains(o) { for (; o; o = o.parentNode) if (o === this) return true; return false; }
  matches(s) { return s.split(',').some(x => matchOne(this, x.trim())); }
  closest(s) { let e = this; while (e) { if (e.matches(s)) return e; e = e.parentNode; } return null; }
  all() { return this.children.flatMap(c => [c, ...c.all()]); }
  querySelectorAll(s) { return this.all().filter(e => e.matches(s)); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  addEventListener(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); }
  dispatchEvent(ev) { return fire(this, ev.type, ev); }
  setPointerCapture(id) { this.captured.push(id); } releasePointerCapture() {} hasPointerCapture() { return false; }
  getBoundingClientRect() { return { left: 0, top: 0, width: +this.attrs.width || 300, height: +this.attrs.height || 300 }; }
  focus() { if (this.isConnected) document.focused = this; } blur() { if (document.focused === this) document.focused = null; }
  scrollIntoView() {}
  getContext() { return this.ctx = this.ctx || makeCtx(); }
}
function matchOne(el, sel) {
  const parts = sel.split(/\s+/).filter(p => p !== '>');
  const simple = (e, s) => {
    const m = s.match(/^([a-z0-9]+)?((?:[.#][\w-]+|\[[^\]]+\]|:not\([^)]*\))*)$/i); if (!m) return false;
    if (m[1] && e.tagName !== m[1].toUpperCase()) return false;
    for (const q of m[2].match(/[.#][\w-]+|\[[^\]]+\]|:not\([^)]*\)/g) || []) {
      if (q[0] === '.') { if (!e.classList.contains(q.slice(1))) return false; }
      else if (q[0] === '#') { if (e.id !== q.slice(1)) return false; }
      else if (q[0] === ':') { if (matchOne(e, q.slice(5, -1))) return false; }
      else { const [, k, , v] = q.match(/^\[([\w-]+)(="?([^"\]]*)"?)?\]$/); if (!(k in e.attrs) || (v !== undefined && e.attrs[k] !== v)) return false; }
    }
    return true;
  };
  if (!simple(el, parts[parts.length - 1])) return false;
  let i = parts.length - 2, e = el.parentNode;
  while (i >= 0 && e) { if (simple(e, parts[i])) i--; e = e.parentNode; }
  return i < 0;
}
function parse(html, root) {
  const VOID = /^(meta|link|input|br|img|hr)$/i, stack = [root], re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/gi;
  let m; while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[1]) { for (let i = stack.length - 1; i > 0; i--) if (stack[i].tagName === m[1].toUpperCase()) { stack.length = i; break; } }
    else if (m[2]) {
      const e = new El(m[2]);
      for (const a of (m[3] || '').matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) e.attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? '';
      if ('disabled' in e.attrs) e.disabled = true;
      top.append(e); if (!m[4] && !VOID.test(m[2])) stack.push(e);
    } else if (m[5] && m[5].trim()) top.childNodes.push(m[5]);
  }
}
// Drawing is thrown away unless a test sets DRAWN to a list.
var DRAWN = null;
function makeCtx() {
  const fns = {}, make = (t, k) => k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : (...a) => { if (DRAWN) DRAWN.push([k, ...a]); };
  return new Proxy({}, { get: (t, k) => k in t ? t[k] : fns[k] || (fns[k] = make(t, k)), set: (t, k, v) => { t[k] = v; return true; } });
}
var document = {
  documentElement: new El('html'), focused: null, handlers: {}, hidden: false, visibilityState: 'visible', title: '',
  get activeElement() { return this.focused && this.focused.isConnected ? this.focused : this.body; },
  get body() { return this.documentElement.querySelector('body'); },
  getElementById(id) { return this.documentElement.all().find(e => e.id === id) || null; },
  querySelector(s) { return this.documentElement.querySelector(s); }, querySelectorAll(s) { return this.documentElement.querySelectorAll(s); },
  createElement(t) { return new El(t); }, elementFromPoint() { return ENV.at; },
  addEventListener(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); },
};
var winHandlers = {};
function addEventListener(t, f) { (winHandlers[t] = winHandlers[t] || []).push(f); }
function mkEvent(type, props) { return Object.assign({ type, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, pointerId: 1, clientX: 0, clientY: 0, detail: 1, button: 0, isPrimary: true }, props); }
// Send an event to an element (bubbling to the window), document or window.
function fire(el, type, props) {
  const ev = mkEvent(type, props); ev.target = el === window ? document.body : el;
  if (el instanceof El) for (let e = el; e && !ev.stopped; e = e.parentNode) {
    ev.currentTarget = e;
    if (typeof e['on' + type] === 'function' && !(e.disabled && type === 'click')) e['on' + type](ev);
    for (const f of (e.handlers[type] || []).slice()) f.call(e, ev);
  }
  if (el !== window && !ev.stopped) for (const f of document.handlers[type] || []) f(ev);
  if (!ev.stopped || el === window) for (const f of winHandlers[type] || []) f(ev);
  drainMicrotasks(); return ev;
}
const click = (el, props) => fire(el, 'click', props);
const press = (code, el) => fire(el || document.body, 'keydown', { code, key: { Space: ' ' }[code] || code.replace(/^Key/, '').toLowerCase().replace(/^arrow(.)/, (_, c) => 'Arrow' + c.toUpperCase()).replace(/^enter$/, 'Enter') });
const choose = (id, v) => { const e = document.getElementById(id); e.value = v; fire(e, 'change'); };
// What iOS does when the player leaves the app mid-press.
function leaveApp() { document.hidden = true; document.visibilityState = 'hidden'; fire(window, 'blur'); for (const f of document.handlers.visibilitychange || []) f(mkEvent('visibilitychange')); fire(window, 'pagehide'); document.hidden = false; document.visibilityState = 'visible'; }
var performance = { now: () => ENV.now };
var setTimeout = (f, ms = 0) => { const id = ++setTimeout.n; ENV.timers.push({ id, at: ENV.now + ms, f }); return id; }; setTimeout.n = 0;
var clearTimeout = id => { ENV.timers = ENV.timers.filter(t => t.id !== id); };
var requestAnimationFrame = f => { (ENV.raf = ENV.raf || []).push(f); return 1; };
// Let time pass, drawing `hz` frames a second.
function run(seconds, hz = 60, each) {
  const end = ENV.now + seconds * 1000, dt = 1000 / hz;
  while (ENV.now < end - 1e-6) {
    ENV.now += dt;
    for (;;) { const due = ENV.timers.filter(t => t.at <= ENV.now).sort((a, b) => a.at - b.at)[0]; if (!due) break; ENV.timers = ENV.timers.filter(t => t !== due); due.f(); drainMicrotasks(); }
    const fs = ENV.raf || []; ENV.raf = null; fs.forEach(f => f(ENV.now)); drainMicrotasks();
    if (each && each() === false) return;
  }
}
var localStorage = {
  getItem(k) { if (ENV.storageThrows) throw new Error('SecurityError'); return k in ENV.store ? ENV.store[k] : null; },
  setItem(k, v) { if (ENV.storageThrows) throw new Error('QuotaExceededError'); ENV.store[k] = String(v); }, removeItem(k) { delete ENV.store[k]; } };
var navigator = {}, location = { protocol: 'https:' };
var matchMedia = q => ({ matches: ENV.reduced && /reduce/.test(q), addEventListener() {} });
var getComputedStyle = e => e.style, confirm = () => { ENV.asked++; return ENV.confirm; }, prompt = () => ENV.prompt || null;
var PointerEvent = function (type) { Object.assign(this, mkEvent(type), { pointerId: 0 }); };
var Blob = function (parts) { this.src = parts.join(''); }, URL = { createObjectURL: b => b };
// Worker: replies are held until the test calls ENV.workers[i].answer(), one job at a time in order.
var Worker = class {
  constructor(blob) { this.jobs = []; this.subs = []; const self = this; this.run = new Function('postMessage', 'let onmessage;' + blob.src + ';return d => onmessage({data:d});')(d => { const ev = { data: d }; if (self.onmessage) self.onmessage(ev); self.subs.slice().forEach(f => f(ev)); }); ENV.workers.push(this); }
  addEventListener(t, f) { if (t === 'message') this.subs.push(f); } removeEventListener(t, f) { this.subs = this.subs.filter(x => x !== f); }
  postMessage(d) { this.jobs.push(JSON.parse(JSON.stringify(d))); }
  answer() { const d = this.jobs.shift(); if (!d) return false; if ('opts' in d) d.opts = { ...d.opts, depth: Math.min(2, d.opts.depth) }; this.run(d); drainMicrotasks(); return true; }
  terminate() { this.jobs = []; }
};
const $id = id => document.getElementById(id);
function ok(c, why) { if (!c) throw new Error(why); }
function eq(a, b, why) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${why}: got ${x}, wanted ${y}`); }
var CASES = {};
