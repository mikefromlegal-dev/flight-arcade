'use strict';
/* Wildward Games — Lantern Island & Meadow Pals.
   Original characters, art, names and mechanics. Everything is drawn in code; no image files. */

const $ = id => document.getElementById(id);
const cv = $('game'), g = cv.getContext('2d');
const T = 48, CH = 432;
let CW = 720;
const STORE = 'wildward-games-v1';
let saved = {}, damaged = false;
{
  let raw = null;
  try { raw = localStorage.getItem(STORE); } catch { /* storage is blocked: play without saving */ }
  if (raw) {
    try { saved = JSON.parse(raw); } catch { saved = null; }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
      // unreadable: keep a copy, because the next save writes over the original
      saved = {}; damaged = true;
      try { localStorage.setItem(STORE + '-damaged', raw); } catch { /* no room for a copy */ }
    }
  }
}
let saveWarned = false;
function writeSave() {
  try { localStorage.setItem(STORE, JSON.stringify(saved)); }
  catch { if (!saveWarned) toast("This browser can't save — keep the tab open."); saveWarned = true; }
}

const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Leaving or restarting a game starts a new session; scenes still waiting in the old one never continue.
let session = 0;
const sleep = ms => { const n = session; return new Promise(r => setTimeout(() => { if (n === session) r(); }, ms)); };
function hash(x, y, s = 0) {
  let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 211, 668265263) ^ Math.imul(s + 7, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

/* ---------------------------------------------------------------- sound */
let AC = null;
function tone(f, d = .08, type = 'square', v = .035) {
  if (saved.muted) return;
  try {
    if (AC && AC.state !== 'running') { AC.resume().catch(() => {}); return; } // iOS stops audio when you switch apps
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), gn = AC.createGain();
    o.type = type; o.frequency.value = f; gn.gain.value = v;
    gn.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + d);
    o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime + d + .02);
  } catch { /* audio is optional */ }
}
const SFX = {
  blip: () => tone(700, .025, 'square', .015),
  pick: () => { tone(880, .08, 'triangle', .05); setTimeout(() => tone(1320, .12, 'triangle', .05), 80); },
  bump: () => tone(110, .06, 'square', .025),
  door: () => tone(330, .08, 'triangle', .04),
  hit: () => tone(150, .12, 'sawtooth', .045),
  heal: () => [660, 880].forEach((f, i) => setTimeout(() => tone(f, .12, 'sine', .05), i * 90)),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .14, 'triangle', .05), i * 110)),
  chime: f => tone(f, .7, 'sine', .08),
  wrong: () => [300, 220].forEach((f, i) => setTimeout(() => tone(f, .16, 'square', .03), i * 120)),
};

/* ---------------------------------------------------------------- map building */
const grid = (w, h, c) => Array.from({ length: h }, () => Array(w).fill(c));
function fill(m, x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (m[j] && i >= 0 && i < m[0].length) m[j][i] = c; }
function put(m, list, c) { for (const [x, y] of list) if (m[y] && x >= 0 && x < m[0].length) m[y][x] = c; }
function blob(m, cx, cy, rx, ry, c) { for (let j = 0; j < m.length; j++) for (let i = 0; i < m[0].length; i++) if (((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1) m[j][i] = c; }
function border(m, c, t = 2) { const h = m.length, w = m[0].length; fill(m, 0, 0, w, t, c); fill(m, 0, h - t, w, t, c); fill(m, 0, 0, t, h, c); fill(m, w - t, 0, t, h, c); }

/* ---------------------------------------------------------------- characters */
const LOOK = {
  hero: { skin: '#f1c9a0', hair: '#4a3426', shirt: '#e4a45e', pants: '#4f6d7a' },
  ranger: { skin: '#f1c9a0', hair: '#4a3426', shirt: '#e4a45e', pants: '#4f6d7a', hat: '#7a8f4e' },
  mira: { skin: '#f3cfa8', hair: '#7b4a2e', shirt: '#dc8368', pants: '#5b6b8c', bun: 1 },
  bo: { skin: '#e8b98f', hair: '#d9d4c7', shirt: '#6c91b5', pants: '#3f5568', hat: '#e2c06b', beard: '#d9d4c7' },
  tamsin: { skin: '#f1d2b5', hair: '#f0f0f0', shirt: '#456b69', pants: '#384b4a', bun: 1 },
  fern: { skin: '#e6b48f', hair: '#2f2a2a', shirt: '#b7788d', pants: '#4b5a3a', hat: '#7a8f4e' },
  sprig: { skin: '#f1c9a0', hair: '#c96f3b', shirt: '#8fb3d9', pants: '#45556b' },
  pip: { skin: '#d9a77f', hair: '#2a2a2a', shirt: '#7a8f4e', pants: '#4b5a3a', hat: '#7a8f4e' },
  tilly: { skin: '#f3cfa8', hair: '#e8c35a', shirt: '#f59ab0', pants: '#6b7bb5', bun: 1, small: 1 },
  kip: { skin: '#e8b98f', hair: '#3b2a20', shirt: '#5cc8ff', pants: '#3d4f6b', hat: '#2f7fb5' },
  juniper: { skin: '#f1d2b5', hair: '#6b3f8a', shirt: '#a78bd4', pants: '#4a3f5e', bun: 1 },
  wren: { skin: '#e8b98f', hair: '#b5652d', shirt: '#7fa65a', pants: '#6b5a3e', hat: '#e9cf7a' },
  pell: { skin: '#f3cfa8', hair: '#5b3a28', shirt: '#f7f2e6', pants: '#c7a27a', hat: '#ffffff' },
  lio: { skin: '#c98e62', hair: '#1f1a2e', shirt: '#3f4f9a', pants: '#2d3557', small: 1 },
  oak: { skin: '#d9a77f', hair: '#8a8a8a', shirt: '#6b5a3e', pants: '#3e3a2e', hat: '#4e6b3a', beard: '#9a9a9a' },
};

function drawPerson(px, py, dir, frame, L) {
  const s = L.small ? 2.6 : 3, ox = L.small ? 3 : 0, oy = L.small ? 6 : 0;
  const P = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(px + ox + x * s, py + oy + y * s - 6, w * s, h * s); };
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(px + 24, py + 44, 14, 5, 0, 0, 7); g.fill();
  const l1 = frame === 1 ? 1 : 0, l2 = frame === 2 ? 1 : 0;
  P(5, 13, 2, 3 - l1, L.pants); P(9, 13, 2, 3 - l2, L.pants);
  P(5, 16 - l1, 2, 1, '#3a2e28'); P(9, 16 - l2, 2, 1, '#3a2e28');
  P(4, 8, 8, 6, L.shirt);
  const sw = frame ? (frame === 1 ? -1 : 1) : 0;
  if (dir === 'left' || dir === 'right') { P(7, 9 + sw, 2, 4, L.shirt); P(7, 12 + sw, 2, 1, L.skin); }
  else { P(3, 9 + sw, 1, 4, L.shirt); P(12, 9 - sw, 1, 4, L.shirt); P(3, 12 + sw, 1, 1, L.skin); P(12, 12 - sw, 1, 1, L.skin); }
  P(4, 2, 8, 7, L.skin);
  if (dir === 'up') { P(4, 1, 8, 7, L.hair); if (L.bun) P(6, 0, 4, 2, L.hair); }
  else {
    P(4, 1, 8, 3, L.hair);
    if (dir === 'down') {
      P(4, 4, 1, 2, L.hair); P(11, 4, 1, 2, L.hair);
      P(6, 5, 1, 2, '#2b2b2b'); P(9, 5, 1, 2, '#2b2b2b'); P(5, 7, 1, 1, '#f2a49a'); P(10, 7, 1, 1, '#f2a49a');
      if (L.beard) P(5, 7, 6, 2, L.beard);
    } else if (dir === 'left') { P(8, 4, 4, 3, L.hair); P(5, 5, 1, 2, '#2b2b2b'); if (L.beard) P(4, 7, 4, 2, L.beard); }
    else { P(4, 4, 4, 3, L.hair); P(10, 5, 1, 2, '#2b2b2b'); if (L.beard) P(8, 7, 4, 2, L.beard); }
    if (L.bun) P(6, 0, 4, 2, L.hair);
  }
  if (L.hat) { P(3, 1, 10, 2, L.hat); P(4, 0, 8, 1, L.hat); if (dir === 'down') P(2, 2, 12, 1, L.hat); }
  if (L.crown) { P(4, -1, 8, 2, '#f2c94c'); P(4, -2, 1, 1, '#f2c94c'); P(7, -2, 2, 1, '#f2c94c'); P(11, -2, 1, 1, '#f2c94c'); P(7, -1, 2, 1, '#e86a5a'); }
}

/* ---------------------------------------------------------------- Pals */
const TYPE_COL = { Leaf: '#5daa62', Ember: '#e47c4f', Tide: '#4f9fcc', Breeze: '#79aec4', Stone: '#8f8678', Glow: '#9a7fd1', Plain: '#a39d8e' };
const SP = {
  Mosslet: { type: 'Leaf', shape: 'round', ears: 'leaf', tail: 'leaf', c1: '#9fd48e', c2: '#e9f6d8', hp: 24, atk: 5, def: 6, spd: 5, rare: 0, evo: ['Fernbloom', 9], hab: 'Ranger Station meadow', desc: 'Naps in sunbeams and smells like fresh rain.' },
  Fernbloom: { type: 'Leaf', shape: 'tall', ears: 'leaf', tail: 'leaf', c1: '#6fbf73', c2: '#f4f0c8', hp: 30, atk: 8, def: 8, spd: 6, rare: 2, hab: 'Grows from Mosslet (Lv 9)', desc: 'Its crown of fronds opens wide when it feels proud of a friend.' },
  Emberoo: { type: 'Ember', shape: 'tall', ears: 'long', tail: 'flame', c1: '#f5ad7d', c2: '#fde3c8', hp: 20, atk: 7, def: 5, spd: 7, rare: 1, evo: ['Kindlaroo', 10], hab: 'Brookside, Glowburrow', desc: 'Hops in little arcs. Its tail glows warmer when it is happy.' },
  Kindlaroo: { type: 'Ember', shape: 'tall', ears: 'long', tail: 'flame', c1: '#e8784f', c2: '#ffe0b5', hp: 27, atk: 10, def: 7, spd: 9, rare: 2, hab: 'Grows from Emberoo (Lv 10)', desc: 'Leaps over whole hedges and lands without a sound.' },
  Puddip: { type: 'Tide', shape: 'round', ears: 'fin', tail: 'fin', c1: '#9bd2dc', c2: '#e3f6f8', hp: 23, atk: 6, def: 6, spd: 5, rare: 0, evo: ['Burblefin', 10], hab: 'Station pond, Brookside', desc: 'Grows lily pads wherever it splashes. Great for crossing streams.' },
  Burblefin: { type: 'Tide', shape: 'long', ears: 'fin', tail: 'fin', c1: '#5fa9c9', c2: '#d5f0f6', hp: 31, atk: 8, def: 8, spd: 6, rare: 2, hab: 'Grows from Puddip (Lv 10)', desc: 'Hums low songs that make the brook ripple in rings.' },
  Moonmoth: { type: 'Glow', shape: 'bird', ears: 'antenna', tail: 'none', c1: '#d3b6df', c2: '#f6ecfb', hp: 22, atk: 6, def: 5, spd: 8, rare: 1, night: 1, hab: 'Anywhere, at night', desc: 'Follows lanterns. Its wings leave a faint sparkle trail.' },
  Sunbun: { type: 'Breeze', shape: 'round', ears: 'long', tail: 'fluff', c1: '#f3d684', c2: '#fff6dc', hp: 26, atk: 5, def: 5, spd: 8, rare: 0, hab: 'Ranger Station meadow, Grove', desc: 'Sits perfectly still in warm patches, then zooms off.' },
  Pebblit: { type: 'Stone', shape: 'round', ears: 'rock', tail: 'none', c1: '#a9a39a', c2: '#d8d3ca', hp: 25, atk: 6, def: 9, spd: 3, rare: 1, hab: 'Station meadow, Glowburrow', desc: 'Rolls instead of walking. Very hard to startle.' },
  Thistlepup: { type: 'Leaf', shape: 'long', ears: 'pointy', tail: 'leaf', c1: '#b8c97a', c2: '#f1f2d8', hp: 24, atk: 7, def: 5, spd: 7, rare: 0, hab: 'Ranger Station meadow, Grove', desc: 'Its fluffy ears catch seeds, which it plants by accident.' },
  Cindermouse: { type: 'Ember', shape: 'round', ears: 'round', tail: 'flame', c1: '#d9886b', c2: '#f7d6c4', hp: 20, atk: 7, def: 5, spd: 8, rare: 0, hab: 'Brookside, Glowburrow', desc: 'Keeps its burrow toasty. Loves dropped crumbs.' },
  Ripplet: { type: 'Tide', shape: 'fish', ears: 'fin', tail: 'fin', c1: '#7ec4e8', c2: '#e6f6ff', hp: 22, atk: 6, def: 6, spd: 7, rare: 0, hab: 'Brookside, Grove', desc: 'Leaps out of the brook to see what is going on.' },
  Gustling: { type: 'Breeze', shape: 'bird', ears: 'tuft', tail: 'fluff', c1: '#b9dbe9', c2: '#ffffff', hp: 21, atk: 7, def: 5, spd: 9, rare: 0, hab: 'Brookside, Grove', desc: 'Rides little whirlwinds and giggles the whole way.' },
  Glimmerfox: { type: 'Glow', shape: 'long', ears: 'pointy', tail: 'fluff', c1: '#8f7fd6', c2: '#f1e9ff', hp: 26, atk: 9, def: 7, spd: 10, rare: 2, night: 1, hab: 'Moonlit Grove, at night', desc: 'Its tail tip glows like a tiny lantern on dark paths.' },
  Bouldorm: { type: 'Stone', shape: 'long', ears: 'rock', tail: 'none', c1: '#857b70', c2: '#c8beb1', hp: 30, atk: 8, def: 10, spd: 3, rare: 1, hab: 'Glowburrow', desc: 'Sleeps for days. Snores like distant thunder.' },
  Aurorel: { type: 'Glow', shape: 'bird', ears: 'antenna', tail: 'fluff', c1: '#9fe3d5', c2: '#fff4d6', hp: 34, atk: 11, def: 9, spd: 11, rare: 3, hab: 'The shrine, on a starry night', desc: 'A legend of the grove. Said to paint the dawn sky.' },
};
const ORDER = ['Mosslet', 'Fernbloom', 'Emberoo', 'Kindlaroo', 'Puddip', 'Burblefin', 'Sunbun', 'Thistlepup', 'Pebblit', 'Cindermouse', 'Ripplet', 'Gustling', 'Moonmoth', 'Bouldorm', 'Glimmerfox', 'Aurorel'];

function paintPal(c, name, cx, cy, s, t = 0, o = {}) {
  const sp = SP[name]; if (!sp) return;
  const sil = o.sil, c1 = sil ? '#56635f' : sp.c1, c2 = sil ? '#56635f' : sp.c2, ink = sil ? '#56635f' : '#2b3b39';
  const bob = Math.sin(t * 3 + (o.phase || 0)) * 1.4;
  c.save(); c.translate(cx, cy);
  c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.ellipse(0, 19 * s, 16 * s, 4 * s, 0, 0, 7); c.fill();
  c.translate(0, bob * s); if (o.flip) c.scale(-1, 1);
  const E = (x, y, rx, ry, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x * s, y * s, rx * s, ry * s, r, 0, 7); c.fill(); };
  const TRI = (pts, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0] * s, pts[1] * s); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] * s, pts[i + 1] * s); c.closePath(); c.fill(); };
  const dark = sil ? c1 : shade(c1, -.18);
  const flick = Math.sin(t * 9) * 1.5;
  // tail
  if (sp.tail === 'flame') { TRI([12, 8, 24, -6 + flick, 20, 10], sil ? c1 : '#f6b14a'); TRI([14, 8, 21, -1 + flick, 19, 9], sil ? c1 : '#fde68a'); }
  if (sp.tail === 'leaf') E(15, 6, 8, 4, sil ? c1 : '#6fae63', -.6);
  if (sp.tail === 'fluff') E(15, 8, 6, 6, c2);
  if (sp.tail === 'fin') TRI([12, 6, 22, 0, 22, 14], dark);
  // body & head
  let hx = 0, hy = -2, hr = 12;
  if (sp.shape === 'round') { E(0, 4, 16, 14, c1); E(0, 8, 10, 8, c2); }
  else if (sp.shape === 'tall') { E(0, 3, 13, 16, c1); E(0, 7, 8, 10, c2); hy = -7; hr = 11; E(-7, 16, 5, 3, dark); E(7, 16, 5, 3, dark); }
  else if (sp.shape === 'long') { E(4, 7, 17, 10, c1); E(4, 10, 11, 6, c2); E(-11, -2, 11, 10, c1); hx = -11; hy = -2; hr = 10; E(-2, 16, 4, 3, dark); E(12, 16, 4, 3, dark); }
  else if (sp.shape === 'bird') { const fl = Math.sin(t * 8) * .25; E(-15, 2, 7, 11, c2, .5 + fl); E(15, 2, 7, 11, c2, -.5 - fl); E(0, 4, 14, 13, c1); E(0, 8, 9, 7, c2); }
  else if (sp.shape === 'fish') { E(0, 4, 17, 11, c1); E(0, 8, 11, 6, c2); TRI([-4, -6, 6, -16, 8, -4], dark); hx = -6; hy = 2; }
  // ears
  const top = hy - hr;
  if (sp.ears === 'leaf') { E(hx - 7, top + 1, 4, 8, sil ? c1 : '#6fae63', -.5); E(hx + 7, top + 1, 4, 8, sil ? c1 : '#6fae63', .5); }
  if (sp.ears === 'long') { E(hx - 5, top - 5, 3.5, 10, c1, -.15); E(hx + 5, top - 5, 3.5, 10, c1, .15); E(hx - 5, top - 4, 1.8, 7, c2, -.15); E(hx + 5, top - 4, 1.8, 7, c2, .15); }
  if (sp.ears === 'pointy') { TRI([hx - 10, top + 5, hx - 7, top - 7, hx - 2, top + 3], c1); TRI([hx + 10, top + 5, hx + 7, top - 7, hx + 2, top + 3], c1); }
  if (sp.ears === 'round') { E(hx - 9, top + 2, 5, 5, c1); E(hx + 9, top + 2, 5, 5, c1); E(hx - 9, top + 2, 2.5, 2.5, c2); E(hx + 9, top + 2, 2.5, 2.5, c2); }
  if (sp.ears === 'fin') { TRI([hx - 12, hy, hx - 20, hy - 6, hx - 14, hy + 5], dark); TRI([hx + 12, hy, hx + 20, hy - 6, hx + 14, hy + 5], dark); }
  if (sp.ears === 'antenna') { c.strokeStyle = ink; c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo((hx - 4) * s, (top + 3) * s); c.lineTo((hx - 8) * s, (top - 7) * s); c.moveTo((hx + 4) * s, (top + 3) * s); c.lineTo((hx + 8) * s, (top - 7) * s); c.stroke(); E(hx - 8, top - 8, 2.4, 2.4, sil ? c1 : '#fff3a6'); E(hx + 8, top - 8, 2.4, 2.4, sil ? c1 : '#fff3a6'); }
  if (sp.ears === 'rock') { E(hx - 7, top + 3, 4, 3, dark); E(hx + 6, top + 2, 5, 3, dark); E(hx, top + 1, 3, 2, dark); }
  if (sp.ears === 'tuft') { E(hx - 3, top, 2, 5, c2, -.4); E(hx, top - 1, 2, 6, c2); E(hx + 3, top, 2, 5, c2, .4); }
  // face
  if (!sil) {
    const ex = hx, ey = hy + 1, blink = (Math.sin(t * .9 + (o.phase || 0) * 3) > .985);
    if (blink) { c.fillStyle = ink; c.fillRect((ex - 7) * s, ey * s, 4 * s, 1.2 * s); c.fillRect((ex + 3) * s, ey * s, 4 * s, 1.2 * s); }
    else { E(ex - 5, ey, 2.3, 2.6, ink); E(ex + 5, ey, 2.3, 2.6, ink); E(ex - 4.3, ey - 1, .8, .8, '#fff'); E(ex + 5.7, ey - 1, .8, .8, '#fff'); }
    E(ex - 9, ey + 4, 2.4, 1.5, '#f4a3a3aa'); E(ex + 9, ey + 4, 2.4, 1.5, '#f4a3a3aa');
    c.strokeStyle = ink; c.lineWidth = 1.2 * s; c.beginPath(); c.arc(ex * s, (ey + 3) * s, 2 * s, .2, Math.PI - .2); c.stroke();
  }
  if (o.flash) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(255,255,255,${o.flash})`; c.fillRect(-40 * s, -40 * s, 80 * s, 80 * s); }
  c.restore();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1, 7), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  const f = v => clamp(Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt)), 0, 255);
  return '#' + [f(r), f(gg), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}

/* ---------------------------------------------------------------- tiles */
const SOLID = new Set(['T', 't', 'r', 'f', 'R', 'H', 'W', 'x', 'c', '~', 'L', 'S']);
const GRASSY = new Set(['.', ',', '"']);
function drawGround(b, kind, px, py, x, y) {
  if (kind === 'sand') {
    b.fillStyle = '#efdcaa'; b.fillRect(px, py, T, T); b.fillStyle = '#e2cb93';
    for (let i = 0; i < 5; i++) b.fillRect(px + 3 + Math.floor(hash(x, y, i) * 40), py + 3 + Math.floor(hash(x, y, i + 9) * 40), 3, 3);
  } else if (kind === 'cave') {
    b.fillStyle = '#4d4b58'; b.fillRect(px, py, T, T); b.fillStyle = '#5a5866';
    for (let i = 0; i < 4; i++) b.fillRect(px + 3 + Math.floor(hash(x, y, i) * 40), py + 3 + Math.floor(hash(x, y, i + 9) * 40), 4, 3);
  } else if (kind === 'floor') {
    b.fillStyle = '#d8b386'; b.fillRect(px, py, T, T); b.fillStyle = '#c59f72';
    for (let i = 1; i < 4; i++) b.fillRect(px, py + i * 12, T, 1);
    b.fillRect(px + (y % 2 ? 14 : 34), py, 1, T);
  } else {
    const grove = kind === 'grove';
    b.fillStyle = grove ? '#6fae76' : '#93d27f'; b.fillRect(px, py, T, T);
    for (let i = 0; i < 6; i++) {
      const bx = px + 3 + Math.floor(hash(x, y, i) * 40), by = py + 6 + Math.floor(hash(x, y, i + 5) * 34);
      b.fillStyle = i % 2 ? (grove ? '#5f9e68' : '#80c46d') : (grove ? '#82bf86' : '#a5dc8f');
      b.fillRect(bx, by, 3, 6); b.fillRect(bx + 3, by + 2, 3, 4);
    }
  }
}
function baseKind(m, x, y) {
  let grassy = 0, sandy = 0;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const c = m.tiles[y + dy] && m.tiles[y + dy][x + dx];
    if (GRASSY.has(c) || c === 'T' || c === 't') grassy++; if (c === 's' || c === 'D' || c === '~') sandy++;
  }
  if (m.ground === 'cave' || m.ground === 'floor') return m.ground;
  if (grassy >= 2) return m.ground === 'grove' ? 'grove' : 'grass';
  if (sandy >= 1) return 'sand';
  return m.ground;
}
function E2(b, x, y, rx, ry, col) { b.fillStyle = col; b.beginPath(); b.ellipse(x, y, rx, ry, 0, 0, 7); b.fill(); }
function drawTile(b, m, x, y) {
  const ch = m.tiles[y][x], px = x * T, py = y * T;
  const at = (i, j) => (m.tiles[j] && m.tiles[j][i]) || '#';
  const grassKind = m.ground === 'grove' ? 'grove' : 'grass';
  switch (ch) {
    case '.': drawGround(b, grassKind, px, py, x, y); break;
    case ',': drawGround(b, grassKind, px, py, x, y);
      for (let i = 0; i < 3; i++) {
        const fx = px + 8 + Math.floor(hash(x, y, i + 20) * 30), fy = py + 8 + Math.floor(hash(x, y, i + 30) * 30);
        b.fillStyle = ['#ffffff', '#ffd36e', '#f59ab0', '#b9a6f0'][Math.floor(hash(x, y, i + 40) * 4)];
        b.fillRect(fx - 3, fy, 3, 3); b.fillRect(fx + 3, fy, 3, 3); b.fillRect(fx, fy - 3, 3, 3); b.fillRect(fx, fy + 3, 3, 3);
        b.fillStyle = '#f2b33d'; b.fillRect(fx, fy, 3, 3);
      } break;
    case '"': b.fillStyle = m.ground === 'grove' ? '#4f8f5a' : (m.ground === 'cave' ? '#3e4f52' : '#5ea95c'); b.fillRect(px, py, T, T); break;
    case 'M': drawGround(b, 'cave', px, py, x, y); break;
    case 's': drawGround(b, 'sand', px, py, x, y); break;
    case '=': {
      const cave = m.ground === 'cave';
      b.fillStyle = cave ? '#5b5966' : '#dcc391'; b.fillRect(px, py, T, T);
      b.fillStyle = cave ? '#67657a' : '#cdb17b';
      for (let i = 0; i < 4; i++) b.fillRect(px + 4 + Math.floor(hash(x, y, i) * 38), py + 4 + Math.floor(hash(x, y, i + 3) * 38), 4, 3);
      if (!cave) {
        b.fillStyle = m.ground === 'grove' ? '#6fae76' : '#93d27f';
        if (GRASSY.has(at(x - 1, y))) for (let i = 0; i < T; i += 8) b.fillRect(px, py + i, 3 + (i % 16 ? 2 : 0), 4);
        if (GRASSY.has(at(x + 1, y))) for (let i = 0; i < T; i += 8) b.fillRect(px + T - 3 - (i % 16 ? 2 : 0), py + i, 5, 4);
        if (GRASSY.has(at(x, y - 1))) for (let i = 0; i < T; i += 8) b.fillRect(px + i, py, 4, 3 + (i % 16 ? 2 : 0));
        if (GRASSY.has(at(x, y + 1))) for (let i = 0; i < T; i += 8) b.fillRect(px + i, py + T - 3 - (i % 16 ? 2 : 0), 4, 5);
      }
    } break;
    case '~': b.fillStyle = '#5db1d6'; b.fillRect(px, py, T, T); break;
    case 'o': b.fillStyle = '#5db1d6'; b.fillRect(px, py, T, T);
      E2(b, px + 24, py + 25, 17, 13, '#5c9e4f'); E2(b, px + 24, py + 23, 16, 12, '#76bd64');
      b.fillStyle = '#5db1d6'; b.beginPath(); b.moveTo(px + 24, py + 23); b.lineTo(px + 40, py + 16); b.lineTo(px + 40, py + 28); b.fill();
      E2(b, px + 17, py + 20, 3, 3, '#f7b6c8'); break;
    case 'D': b.fillStyle = '#b98d5d'; b.fillRect(px, py, T, T); b.fillStyle = '#9a7246';
      for (let i = 0; i < 4; i++) b.fillRect(px, py + i * 12 + 11, T, 2);
      b.fillStyle = '#6d5236'; b.fillRect(px + 6, py + 4, 2, 2); b.fillRect(px + 40, py + 4, 2, 2); break;
    case 'B': {
      b.fillStyle = '#5db1d6'; b.fillRect(px, py, T, T);
      const vertical = !(at(x - 1, y) === '~' && at(x + 1, y) === '~') || at(x, y - 1) === 'B' || at(x, y + 1) === 'B';
      b.fillStyle = '#c49a68'; b.fillRect(px + 4, py, T - 8, T); b.fillStyle = '#a57c4c';
      if (vertical) for (let i = 0; i < 4; i++) b.fillRect(px + 4, py + i * 12 + 10, T - 8, 2);
      b.fillStyle = '#7d5a35'; b.fillRect(px + 2, py, 4, T); b.fillRect(px + T - 6, py, 4, T);
    } break;
    case 'T': drawGround(b, baseKind(m, x, y), px, py, x, y);
      b.fillStyle = 'rgba(0,0,0,.15)'; b.beginPath(); b.ellipse(px + 24, py + 42, 18, 6, 0, 0, 7); b.fill();
      b.fillStyle = '#8a6243'; b.fillRect(px + 19, py + 20, 10, 24);
      { const dark = m.ground === 'grove'; const c1 = dark ? '#3f7d4f' : '#4f9a5e', c2 = dark ? '#4e925c' : '#63b06c', c3 = dark ? '#62a56d' : '#7cc47e';
        E2(b, px + 24, py + 8, 23, 20, c1); E2(b, px + 14, py + 12, 13, 12, c2); E2(b, px + 33, py + 13, 12, 11, c2); E2(b, px + 20, py, 10, 8, c3);
        if (hash(x, y, 3) < .3 && !dark) { E2(b, px + 14, py + 8, 3, 3, '#f06b5a'); E2(b, px + 31, py + 14, 3, 3, '#f06b5a'); } }
      break;
    case 't': drawGround(b, baseKind(m, x, y), px, py, x, y);
      E2(b, px + 24, py + 30, 20, 15, '#4e9258'); E2(b, px + 18, py + 25, 11, 10, '#63a86b'); E2(b, px + 31, py + 26, 10, 9, '#63a86b');
      if (hash(x, y) < .5) { E2(b, px + 15, py + 31, 3, 3, '#b7e1f5'); E2(b, px + 29, py + 34, 3, 3, '#b7e1f5'); } break;
    case 'r': drawGround(b, baseKind(m, x, y), px, py, x, y);
      E2(b, px + 24, py + 36, 19, 8, 'rgba(0,0,0,.15)'); E2(b, px + 24, py + 27, 19, 15, '#a7a39b'); E2(b, px + 20, py + 22, 11, 8, '#c1bdb4'); E2(b, px + 30, py + 33, 9, 5, '#8d8980'); break;
    case 'f': drawGround(b, baseKind(m, x, y), px, py, x, y);
      b.fillStyle = '#c49a6c'; b.fillRect(px, py + 18, T, 5); b.fillRect(px, py + 30, T, 5); b.fillStyle = '#a57c4c'; b.fillRect(px + 6, py + 12, 6, 30); b.fillRect(px + 36, py + 12, 6, 30); break;
    case 'R': { const col = m.roof || '#c76b5a'; b.fillStyle = col; b.fillRect(px, py, T, T); b.fillStyle = shade(col, -.15);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) b.fillRect(px + k * 12 + (i % 2 ? 6 : 0), py + i * 12 + 9, 8, 3);
      if (at(x, y - 1) !== 'R') { b.fillStyle = shade(col, .25); b.fillRect(px, py, T, 5); }
      if (at(x, y + 1) !== 'R') { b.fillStyle = 'rgba(0,0,0,.2)'; b.fillRect(px, py + T - 6, T, 6); } } break;
    case 'H': case 'd': b.fillStyle = '#f4e7cb'; b.fillRect(px, py, T, T); b.fillStyle = '#d9c7a3'; b.fillRect(px, py + T - 5, T, 5); b.fillRect(px, py, 3, T);
      if (ch === 'd') { b.fillStyle = '#8b5e3c'; b.fillRect(px + 12, py + 8, 24, 40); b.fillStyle = '#6e4a2f'; b.fillRect(px + 12, py + 8, 24, 4); E2(b, px + 31, py + 30, 2, 2, '#f2c94c'); }
      else if (hash(x, y, 2) < .55) { b.fillStyle = '#7a5a3a'; b.fillRect(px + 11, py + 11, 26, 22); b.fillStyle = '#9fd3ea'; b.fillRect(px + 14, py + 14, 9, 7); b.fillRect(px + 25, py + 14, 9, 7); b.fillRect(px + 14, py + 23, 9, 7); b.fillRect(px + 25, py + 23, 9, 7); }
      break;
    case 'c': case 'e': { const cave = m.ground === 'cave'; b.fillStyle = cave ? '#2f2d36' : '#9a8a74'; b.fillRect(px, py, T, T);
      b.fillStyle = cave ? '#3b3944' : '#ae9d85';
      for (let i = 0; i < 3; i++) E2(b, px + 8 + hash(x, y, i) * 32, py + 8 + hash(x, y, i + 4) * 32, 8, 5, b.fillStyle);
      if (at(x, y - 1) !== 'c' && at(x, y - 1) !== 'e' && !cave) { b.fillStyle = '#6fa564'; b.fillRect(px, py, T, 6); }
      if (ch === 'e') { b.fillStyle = '#1b1a21'; b.beginPath(); b.moveTo(px + 8, py + T); b.lineTo(px + 8, py + 20); b.quadraticCurveTo(px + 24, py + 2, px + 40, py + 20); b.lineTo(px + 40, py + T); b.fill(); }
    } break;
    case 'C': drawGround(b, 'cave', px, py, x, y); break;
    case 'P': b.fillStyle = '#c9c2b0'; b.fillRect(px, py, T, T); b.fillStyle = '#b3ab97'; b.fillRect(px, py + 23, T, 2); b.fillRect(px + (y % 2 ? 12 : 30), py, 2, 23); b.fillRect(px + (y % 2 ? 34 : 8), py + 25, 2, 23);
      if (hash(x, y) < .3) { b.fillStyle = '#7fae6e'; b.fillRect(px + 4 + hash(x, y, 1) * 36, py + 20, 6, 4); } break;
    case 'F': drawGround(b, 'floor', px, py, x, y); break;
    case 'W': b.fillStyle = '#e8d5b5'; b.fillRect(px, py, T, T); b.fillStyle = '#dcc7a2'; for (let i = 0; i < T; i += 12) b.fillRect(px + i, py, 5, T);
      if (at(x, y + 1) === 'F' || at(x, y + 1) === 'x') { b.fillStyle = '#9c7350'; b.fillRect(px, py + T - 8, T, 8); } break;
    case 'x': drawGround(b, 'floor', px, py, x, y); b.fillStyle = '#a4744c'; b.fillRect(px, py + 8, T, 34); b.fillStyle = '#c4925f'; b.fillRect(px, py + 8, T, 9); break;
    case 'L': drawGround(b, baseKind(m, x, y), px, py, x, y); break;
    case 'S': drawGround(b, baseKind(m, x, y) === 'cave' ? 'cave' : (m.ground === 'grove' ? 'grove' : 'grass'), px, py, x, y);
      E2(b, px + 24, py + 42, 14, 5, 'rgba(0,0,0,.18)'); b.fillStyle = '#9aa0a8'; b.fillRect(px + 13, py + 4, 22, 38); b.fillStyle = '#b8bec6'; b.fillRect(px + 13, py + 4, 22, 6);
      b.fillStyle = '#6fa564'; b.fillRect(px + 13, py + 34, 8, 8); b.fillStyle = '#7fd6e8'; b.fillRect(px + 21, py + 16, 6, 10); break;
    default: drawGround(b, m.ground, px, py, x, y);
  }
}
function renderBase(m) {
  const b = document.createElement('canvas'); b.width = m.w * T; b.height = m.h * T;
  const c = b.getContext('2d');
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) drawTile(c, m, x, y);
  // shoreline foam
  c.fillStyle = 'rgba(240,252,255,.75)';
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (m.tiles[y][x] !== '~') continue;
    const land = (i, j) => { const ch = m.tiles[j] && m.tiles[j][i]; return ch && ch !== '~' && ch !== 'o' && ch !== 'B' && ch !== 'D'; };
    const px = x * T, py = y * T;
    if (land(x, y - 1)) for (let i = 2; i < T; i += 10) c.fillRect(px + i, py, 6, 3);
    if (land(x, y + 1)) for (let i = 4; i < T; i += 10) c.fillRect(px + i, py + T - 3, 6, 3);
    if (land(x - 1, y)) for (let i = 2; i < T; i += 10) c.fillRect(px, py + i, 3, 6);
    if (land(x + 1, y)) for (let i = 4; i < T; i += 10) c.fillRect(px + T - 3, py + i, 3, 6);
  }
  return b;
}

/* ---------------------------------------------------------------- world state */
const G = { mode: '', s: null, map: null, def: null, base: null, ents: [], px: 0, py: 0, dir: 'down', moving: null, frame: 0,
  prev: { x: 0, y: 0 }, path: [], hold: null, lock: 0, t: 0, fade: 0, cam: { x: 0, y: 0 }, cache: {}, fx: [], cut: null, chimeGlow: {} };
const busy = () => DLG.active || B.on || G.lock > 0 || $('sheet').open || $('confirm').open || G.fade > .3;
const F = () => G.s.f;

/* ---------------------------------------------------------------- entities */
const npc = (id, x, y, dir, name, look, act, when) => ({ kind: 'npc', id, x, y, dir, name, look, act, when, solid: 1 });
const sign = (x, y, text) => ({ kind: 'sign', x, y, solid: 1, act: () => talk([['Sign', text]]) });
const pickup = (id, x, y, icon, when, take) => ({ kind: 'pickup', id, x, y, icon, when, take });

function entsFor() { return G.def.ents().filter(e => e && (!e.when || e.when())); }
function refreshEnts() {
  const old = G.ents;
  G.ents = entsFor().map(e => {
    if (e.kind === 'crate') { const o = old.find(c => c.kind === 'crate' && c.id === e.id); return o || e; }
    if (e.kind === 'npc') { const o = old.find(c => c.kind === 'npc' && c.id === e.id); if (o && o.x === e.x && o.y === e.y) e.dir = o.dir; }
    return e;
  });
}
const occupies = (e, x, y) => x >= e.x && x < e.x + (e.w || 1) && y >= e.y && y < e.y + (e.h || 1);
const entAt = (x, y) => G.ents.find(e => occupies(e, x, y));
const tileAt = (x, y) => (G.map.tiles[y] && G.map.tiles[y][x]) || null;

/* ---------------------------------------------------------------- dialog */
const DLG = { active: false, q: [], cur: null, shown: 0, sel: 0 };
function say(text) { $('say').textContent = text; } // read out by screen readers
function showLine(l) {
  DLG.cur = l; DLG.shown = 0; DLG.sel = 0; DLG.active = true;
  $('dialog').hidden = false; $('dlg-who').textContent = l.who || ''; $('dlg-text').textContent = '';
  const box = $('dlg-choices'); box.innerHTML = '';
  $('dlg-more').hidden = !!l.choices; $('dialog').scrollTop = 0;
  say((l.who ? l.who + ': ' : '') + l.text + (l.choices ? ' Choices: ' + l.choices.join(', ') : ''));
}
function revealChoices() {
  const l = DLG.cur, box = $('dlg-choices');
  if (!l || !l.choices || box.childElementCount) return;
  l.choices.forEach((c, i) => {
    const b = document.createElement('button'); b.textContent = c; if (i === DLG.sel) b.className = 'sel';
    b.onclick = e => { e.stopPropagation(); finishLine(i); }; box.append(b);
  });
  $('dialog').scrollTop = $('dialog').scrollHeight;
}
function finishLine(val) {
  const c = DLG.cur; if (!c) return;
  DLG.cur = null; $('dlg-choices').innerHTML = '';
  if (DLG.q.length) showLine(DLG.q.shift());
  else { DLG.active = false; setTimeout(() => { if (!DLG.active) $('dialog').hidden = true; }, 40); }
  if (c.done) c.done(val);
}
function dlgAdvance() {
  const c = DLG.cur; if (!c) return;
  if (DLG.shown < c.text.length) { DLG.shown = c.text.length; $('dlg-text').textContent = c.text; revealChoices(); return; }
  if (c.choices) { finishLine(DLG.sel); return; }
  finishLine();
}
function dlgTick(dt) {
  const c = DLG.cur; if (!c || DLG.shown >= c.text.length) return;
  const before = Math.floor(DLG.shown); DLG.shown = Math.min(c.text.length, reducedMotion.matches ? c.text.length : DLG.shown + dt * 55);
  if (Math.floor(DLG.shown) !== before) { $('dlg-text').textContent = c.text.slice(0, Math.floor(DLG.shown)); if (before % 3 === 0) SFX.blip(); }
  if (DLG.shown >= c.text.length) revealChoices();
}
function talk(lines) {
  saveNow(); // rewards are given just before the talk that announces them
  return new Promise(res => {
    const list = lines.map(l => typeof l === 'string' ? { who: '', text: l } : { who: l[0], text: l[1] });
    if (!list.length) return res();
    list[list.length - 1].done = res;
    DLG.q.push(...list); if (!DLG.active) showLine(DLG.q.shift());
  });
}
function choose(who, text, choices) {
  return new Promise(res => { DLG.q.push({ who, text, choices, done: res }); if (!DLG.active) showLine(DLG.q.shift()); });
}
$('dialog').addEventListener('click', () => dlgAdvance());

let toastTimer = 0;
function toast(text, ms = 2200) { const el = $('toast'); el.textContent = text; say(text); el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms); }
function areaBanner(name) { const el = $('area'); el.hidden = true; void el.offsetWidth; el.textContent = name; say(name); el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(areaBanner.t); areaBanner.t = setTimeout(() => { el.hidden = true; }, 2400); }

/* ================================================================ LANTERN ISLAND */
const STARFISH = ['h1', 'h2', 'h3', 'm1', 'p1', 'p2', 'c1', 'k1', 'w1', 's1', 'o1', 't1'];
const CRITTERS = { slug: 'Sea slug', shrimp: 'Glow shrimp', hermit: 'Hermit crab', anemone: 'Sunset anemone', puffling: 'Puffling', seastar: 'Sea star' };
const CRAB_SPOTS = { r0: 0, r1: 1, r2: 0, r3: 1, r4: 1 };
const CHIME_ORDER = ['blue', 'gold', 'red', 'green'];
const CHIME_NOTE = { blue: 523, gold: 659, red: 784, green: 988 };
const SYMBOLS = ['sun', 'star', 'moon', 'shell'], SYMBOL_ANSWER = ['star', 'moon', 'shell'];
const SYMBOL_ICON = { sun: '☀', star: '★', moon: '☾', shell: '🐚' };
const APPLES_ON = [0, 2, 4, 7, 9, 11];
const ISLANDERS = { mira: 'Mira', bo: 'Fisher Bo', pell: 'Baker Pell', wren: 'Farmer Wren', hoot: 'Professor Hoot', lio: 'Stargazer Lio', pinch: 'Captain Pinch', squawk: 'Captain Squawk' };

function islandNew() { return islandFix({ v: 2, map: 'harbor', x: 15, y: 14, dir: 'up', f: {} }); }
function islandFix(s) {
  for (const k of ['glass', 'star', 'crabs', 'chime', 'caps', 'apples', 'pieces', 'crit', 'invites']) if (!Array.isArray(s[k])) s[k] = [];
  if (!Array.isArray(s.sym) || s.sym.length !== 3 || !s.sym.every(i => SYMBOLS[i])) s.sym = [0, 0, 0];
  if (!s.f || typeof s.f !== 'object') s.f = {};
  return s;
}
function islandMigrate(old) {
  const s = islandNew();
  if (old && typeof old === 'object') { s.f.shell = !!old.shell; s.f.trade = !!old.trade; s.f.key = !!old.key; s.f.won = !!old.won; if (old.shell || old.won) s.f.metMira = 1; }
  return s;
}
function shardCount() { const f = F(); return (f.shardCave ? 1 : 0) + (f.shardChime ? 1 : 0) + (f.shardRock ? 1 : 0); }
const gearCount = () => { const f = F(); return (f.gearHoot ? 1 : 0) + (f.gearDig ? 1 : 0) + (f.gearPell ? 1 : 0); };
const festivalOpen = () => { const f = F(); return !!(f.lens && f.mill); };
const festivalReady = () => { const f = F(), s = G.s; return f.drum && f.skylanterns && f.signal && s.invites.length >= 8; };

/* progress: every section of the island has its own checklist */
function islandSections(s) {
  s = islandFix(s); const f = s.f, st = id => s.star.includes(id) ? 1 : 0, cr = id => s.crit.includes(id) ? 1 : 0, b = v => v ? 1 : 0;
  return [
    { id: 'harbor', name: 'Harbor Village', maps: ['harbor', 'shop', 'bakery'], tasks: [['Meet Mira', b(f.metMira)], ['Trade with Fisher Bo', b(f.trade)], ['Sea glass', s.glass.length, 3], ['Mira’s lantern', b(f.lantern)], ['Starfish', st('h1') + st('h2') + st('h3') + st('m1'), 4], ['Baker Pell’s gear', b(f.gearPell)], ['Tide pool: sea slug', cr('slug')], ['Sky lanterns', b(f.skylanterns)]] },
    { id: 'point', name: 'Lighthouse Point', maps: ['point'], tasks: [['Light the lighthouse', b(f.won)], ['Meet Keeper Tamsin', b(f.metTamsin)], ['Chime stones', b(f.shardChime)], ['Starfish', st('p1') + st('p2'), 2], ['Fix the great lens', b(f.lens)], ['Lantern Festival', b(f.festival)], ['Starfish Crown', b(f.crown)]] },
    { id: 'cave', name: 'Tide Cave', maps: ['cave'], tasks: [['Light the way in', b(f.caveIn)], ['Crate puzzle shard', b(f.shardCave)], ['Starfish', st('c1')], ['Tide pool: glow shrimp', cr('shrimp')]] },
    { id: 'rock', name: 'Gull Rock', maps: ['rock'], tasks: [['Row out', b(f.rockIn)], ['Crablets', s.crabs.length, 3], ['Pinch’s shard', b(f.shardRock)], ['Starfish', st('k1')], ['Tide pool: hermit crab', cr('hermit')]] },
    { id: 'woods', name: 'Whisperwood', maps: ['woods'], tasks: [['Meet Professor Hoot', b(f.metHoot)], ['Hoot’s riddles', b(f.gearHoot)], ['Glowcaps', s.caps.length, 4], ['Starfish', st('w1')], ['Critter notes for Hoot', b(f.spyglass)]] },
    { id: 'wreck', name: 'Shipwreck Beach', maps: ['wreck'], tasks: [['Meet Captain Squawk', b(f.metSquawk)], ['Map pieces', s.pieces.length, 3], ['Dig up the treasure', b(f.gearDig)], ['Starfish', st('s1')], ['Tide pool: anemone', cr('anemone')]] },
    { id: 'ruins', name: 'Sunken Ruins', maps: ['ruins'], tasks: [['Explore the ruins', b(f.ruinsIn)], ['Open the sealed door', b(f.ruinsOpen)], ['Festival drum', b(f.drum)], ['Tide pools', cr('puffling') + cr('seastar'), 2]] },
    { id: 'orchard', name: 'Wren’s Orchard', maps: ['orchard'], tasks: [['Meet Farmer Wren', b(f.metWren)], ['Apples', Math.min(6, s.apples.length), 6], ['Fix the windmill', b(f.mill)], ['Starfish', st('o1')]] },
    { id: 'hill', name: 'Cloudtop Hill', maps: ['hill'], tasks: [['Reach the summit', b(f.hillIn)], ['Meet Stargazer Lio', b(f.metLio)], ['Light the signal fire', b(f.signal)], ['Starfish', st('t1')]] },
    { id: 'festival', name: 'Festival invitations', maps: [], tasks: [['Islanders invited', s.invites.length, 8]] },
  ].map(sec => {
    let d = 0, t = 0;
    const tasks = sec.tasks.map(([label, done, total = 1]) => { done = Math.min(done, total); d += done; t += total; return { label, done, total }; });
    return { ...sec, tasks, done: d, total: t };
  });
}
function islandOverall(s) { const ss = islandSections(s); const d = ss.reduce((a, x) => a + x.done, 0), t = ss.reduce((a, x) => a + x.total, 0); return { d, t, pct: Math.round(d / t * 100) }; }
function sectionOf(mapId) { return islandSections(G.s).find(x => x.maps.includes(mapId)); }

const ISLAND = {
  harbor: {
    name: 'Harbor Village', ground: 'sand', roof: '#4f8f8c',
    build() {
      const W = 32, H = 22, m = grid(W, H, '~');
      blob(m, 15.5, 10.5, 15, 10.2, 's'); blob(m, 15.5, 10, 12.5, 8.3, '.');
      blob(m, 11, 15, 2.2, 1.2, ','); blob(m, 20, 4, 2.2, 1.1, ','); blob(m, 6, 9, 1.4, 1.2, ',');
      fill(m, 15, 0, 2, 3, 'B'); fill(m, 15, 3, 2, 10, '='); fill(m, 6, 12, 20, 1, '='); fill(m, 15, 13, 2, 5, '='); fill(m, 15, 18, 2, 4, 'D');
      fill(m, 6, 5, 5, 2, 'R'); fill(m, 6, 7, 5, 1, 'H'); m[7][8] = 'd';
      fill(m, 21, 5, 5, 2, 'R'); fill(m, 21, 7, 5, 1, 'H'); m[7][23] = 'd';
      fill(m, 8, 8, 1, 4, '='); fill(m, 23, 8, 1, 4, '=');
      fill(m, 24, 13, 5, 3, 'c'); m[15][26] = 'e';
      m[10][0] = 'B'; fill(m, 29, 6, 3, 1, 'B');
      put(m, [[5, 6], [12, 4], [19, 3], [13, 9], [20, 9], [27, 8], [10, 15], [21, 16], [6, 14], [3, 8]], 'T');
      put(m, [[11, 8], [20, 8], [25, 10], [12, 13]], 't');
      put(m, [[3, 12], [28, 9], [22, 19]], 'r');
      return m;
    },
    warps: [
      { x: 15, y: 0, to: 'point', tx: 12, ty: 16, dir: 'up' }, { x: 16, y: 0, to: 'point', tx: 13, ty: 16, dir: 'up' },
      { x: 8, y: 7, to: 'shop', tx: 4, ty: 6, dir: 'up' }, { x: 23, y: 7, to: 'bakery', tx: 4, ty: 6, dir: 'up' },
      { x: 0, y: 10, to: 'woods', tx: 26, ty: 10, dir: 'left' }, { x: 31, y: 6, to: 'orchard', tx: 1, ty: 8, dir: 'right' },
      { x: 26, y: 15, to: 'cave', tx: 4, ty: 13, dir: 'up', need: () => F().lantern, deny: "It's pitch-black in Tide Cave. Mira might know how to light the way." },
    ],
    ents() {
      const s = G.s, f = s.f;
      return [
        npc('mira', 10, 9, 'down', 'Mira', LOOK.mira, talkMira),
        npc('bo', 16, 20, 'left', 'Fisher Bo', LOOK.bo, talkBo),
        { kind: 'boat', x: 17, y: 21, solid: 1, act: rowOut },
        sign(17, 3, '↑ Lighthouse Point'), sign(23, 16, '→ Tide Cave. Mind the dark!'), sign(13, 11, 'Welcome to Lantern Island · Harbor Village'),
        sign(24, 8, 'Pell’s Bakery — fresh every morning'), sign(2, 11, '← Whisperwood'), sign(28, 7, '→ Wren’s Orchard'),
        pool('slug', 5, 16),
        pickup('shell', 7, 17, 'shell', () => !f.shell && !f.trade, () => { f.shell = 1; return 'You found a shimmer shell! Fisher Bo might like it.'; }),
        pickup('g1', 3, 10, 'glass', () => !s.glass.includes('g1'), () => takeGlass('g1')),
        pickup('g2', 29, 13, 'glass', () => !s.glass.includes('g2'), () => takeGlass('g2')),
        pickup('g3', 11, 19, 'glass', () => !s.glass.includes('g3'), () => takeGlass('g3')),
        pickup('h1', 5, 4, 'star', () => !s.star.includes('h1'), () => takeStar('h1')),
        pickup('h2', 2, 13, 'star', () => !s.star.includes('h2'), () => takeStar('h2')),
        pickup('h3', 23, 4, 'star', () => !s.star.includes('h3'), () => takeStar('h3')),
        f.lens && { kind: 'fishboat', x: 5, y: 19, solid: 1, act: () => talk(['The fishing boats are home safe, rocking gently in the harbor.']) },
        f.lens && { kind: 'fishboat', x: 26, y: 20, solid: 1, act: () => talk(['A fisher waves from the boat: “Thank you for the light!”']) },
        f.festival && { kind: 'garland', x: 13, y: 11, w: 6, act: null },
      ];
    },
  },
  point: {
    name: 'Lighthouse Point', ground: 'sand',
    build() {
      const W = 26, H = 18, m = grid(W, H, '~');
      blob(m, 12.5, 8.5, 12, 8, 's'); blob(m, 12.5, 8, 10, 6.5, '.'); blob(m, 6, 4, 2, 1.3, ',');
      fill(m, 12, 17, 2, 1, 'B'); fill(m, 12, 9, 2, 8, '='); fill(m, 12, 7, 6, 2, '=');
      fill(m, 16, 2, 3, 5, 'L');
      put(m, [[3, 7], [21, 9], [20, 12], [5, 13], [9, 4], [11, 3], [21, 5]], 'T');
      put(m, [[19, 14], [6, 15]], 'r');
      return m;
    },
    warps: [{ x: 12, y: 17, to: 'harbor', tx: 15, ty: 1, dir: 'down' }, { x: 13, y: 17, to: 'harbor', tx: 16, ty: 1, dir: 'down' }],
    ents() {
      const s = G.s, f = s.f;
      return [
        { kind: 'lighthouse', x: 16, y: 2, w: 3, h: 5, solid: 1, act: lighthouseDoor },
        npc('tamsin', 15, 9, 'down', 'Keeper Tamsin', LOOK.tamsin, talkTamsin, () => f.won),
        { kind: 'mural', x: 7, y: 7, solid: 1, act: () => talk([['Old stone tablet', 'Carved letters, worn by the wind:\n“The sea before the sun, the sun before the fire, the fire before the forest.”'], 'Four chime stones stand nearby: blue, red, green and gold.']) },
        ...[['green', 4], ['red', 6], ['blue', 8], ['gold', 10]].map(([c, x]) => ({ kind: 'chime', id: c, color: c, x, y: 10, solid: 1, act: () => ringChime(c) })),
        pickup('p1', 2, 9, 'star', () => !s.star.includes('p1'), () => takeStar('p1')),
        pickup('p2', 22, 6, 'star', () => !s.star.includes('p2'), () => takeStar('p2')),
        !f.shardChime && pickup('chimeshard', 7, 12, 'shard', () => f.chimeOpen, () => { f.shardChime = 1; return 'You picked up a prism shard! (' + shardCount() + '/3)'; }),
      ];
    },
  },
  shop: {
    name: "Mira's Lamp Shop", ground: 'floor', indoor: 1,
    build() { const m = grid(10, 8, 'F'); fill(m, 0, 0, 10, 2, 'W'); fill(m, 0, 7, 10, 1, 'W'); m[7][4] = 'd'; fill(m, 1, 3, 4, 1, 'x'); put(m, [[8, 2], [1, 2]], 't'); return m; },
    warps: [{ x: 4, y: 7, to: 'harbor', tx: 8, ty: 8, dir: 'down' }],
    ents() {
      const s = G.s;
      return [
        { kind: 'cat', id: 'biscuit', x: 7, y: 5, solid: 1, act: () => talk([['Biscuit', 'Mrrrp.'], 'The shop cat stretches, then stares meaningfully at the bottom-left corner.']) },
        { kind: 'lamps', x: 2, y: 3, w: 2, solid: 1, act: () => talk(['Shelves of brass lanterns glimmer. Each one is labeled in Mira’s neat handwriting.']) },
        pickup('m1', 1, 6, 'star', () => !s.star.includes('m1'), () => takeStar('m1')),
      ];
    },
  },
  bakery: {
    name: "Pell's Bakery", ground: 'floor', indoor: 1,
    build() { const m = grid(10, 8, 'F'); fill(m, 0, 0, 10, 2, 'W'); fill(m, 0, 7, 10, 1, 'W'); m[7][4] = 'd'; fill(m, 2, 3, 6, 1, 'x'); put(m, [[1, 6], [8, 6]], 't'); return m; },
    warps: [{ x: 4, y: 7, to: 'harbor', tx: 23, ty: 8, dir: 'down' }],
    ents() { return [npc('pell', 4, 2, 'down', 'Baker Pell', LOOK.pell, talkPell), { kind: 'oven', x: 7, y: 1, solid: 1, act: () => talk([F().mill ? 'The oven glows. Something smells like honey and cinnamon.' : 'The big brick oven is cold. No flour, no bread.']) }, { kind: 'board', x: 1, y: 2, solid: 1, act: () => talk([['Menu', 'Sea-salt rolls · Apple pie (when apples are in) · Lantern cakes (festival only!)']]) }]; },
  },
  cave: {
    name: 'Tide Cave', ground: 'cave', dark: 1, onEnter: () => { F().caveIn = 1; },
    build() {
      const m = grid(24, 15, 'c');
      fill(m, 3, 10, 3, 4, 'C'); m[14][4] = 'e';
      fill(m, 4, 3, 1, 7, 'C'); fill(m, 4, 3, 16, 1, 'C'); fill(m, 19, 3, 1, 4, 'C');
      fill(m, 13, 6, 8, 6, 'C'); fill(m, 10, 6, 2, 3, 'C'); m[7][12] = 'C';
      put(m, [[16, 10], [18, 8]], 'r'); fill(m, 8, 5, 4, 1, '~'); fill(m, 6, 11, 3, 2, '~');
      return m;
    },
    warps: [{ x: 4, y: 14, to: 'harbor', tx: 26, ty: 16, dir: 'down' }],
    ents() {
      const s = G.s, f = s.f;
      return [
        { kind: 'crate', id: 'a', x: 12, y: 7, solid: 1 }, { kind: 'crate', id: 'b', x: 13, y: 7, solid: 1 },
        pickup('caveshard', 10, 6, 'shard', () => !f.shardCave, () => { f.shardCave = 1; return 'A prism shard, glittering in your lantern light! (' + shardCount() + '/3)'; }),
        pickup('c1', 20, 11, 'star', () => !s.star.includes('c1'), () => takeStar('c1')),
        pool('shrimp', 3, 11),
        sign(5, 12, 'Scratched on the wall: “Crates slide when pushed. If you get stuck, step outside and come back — the tide resets them.”'),
      ];
    },
  },
  rock: {
    name: 'Gull Rock', ground: 'sand', onEnter: () => { F().rockIn = 1; },
    build() { const m = grid(18, 14, '~'); blob(m, 8.5, 6.5, 7, 5, 's'); blob(m, 8.5, 6, 3.5, 2.5, '.'); fill(m, 8, 11, 1, 2, 'D'); return m; },
    warps: [],
    ents() {
      const s = G.s;
      return [
        { kind: 'crab', id: 'pinch', x: 9, y: 4, solid: 1, act: talkPinch },
        { kind: 'boat', x: 9, y: 12, solid: 1, act: rowHome },
        ...[[3, 5], [13, 4], [5, 9], [12, 9], [7, 7]].map(([x, y], i) => ({ kind: 'rockspot', id: 'r' + i, x, y, solid: 1, act: () => checkRock('r' + i) })),
        pickup('k1', 14, 7, 'star', () => !s.star.includes('k1'), () => takeStar('k1')),
        pool('hermit', 11, 6),
      ];
    },
  },
  woods: {
    name: 'Whisperwood', ground: 'grove', tint: 'rgba(20,60,50,.16)',
    build() {
      const m = grid(28, 20, '.');
      blob(m, 13, 4, 3.4, 2.2, ','); blob(m, 22, 11, 2, 1.2, ',');
      border(m, 'T');
      fill(m, 14, 10, 14, 1, '='); fill(m, 14, 5, 1, 6, '='); fill(m, 6, 10, 8, 1, '='); fill(m, 6, 10, 1, 10, '=');
      blob(m, 5, 6.5, 2, 1.4, 'T'); blob(m, 20, 6.5, 2.4, 1.4, 'T'); blob(m, 22, 14.5, 2, 1.4, 'T'); blob(m, 11, 14, 2, 1.3, 'T'); blob(m, 18, 17, 2, 1, 'T');
      blob(m, 24, 17, 1.6, 1.1, '~');
      put(m, [[9, 6], [17, 3], [25, 7], [3, 15], [15, 13]], 'T'); put(m, [[8, 3], [19, 12], [3, 9]], 't');
      return m;
    },
    warps: [{ x: 27, y: 10, to: 'harbor', tx: 1, ty: 10, dir: 'right' }, { x: 6, y: 19, to: 'wreck', tx: 5, ty: 1, dir: 'down' }],
    ents() {
      const s = G.s;
      return [
        { kind: 'owltree', x: 12, y: 2, w: 2, h: 2, solid: 1, act: talkHoot },
        sign(25, 9, 'Whisperwood · ↓ Shipwreck Beach'),
        ...[['u1', 4, 4], ['u2', 22, 4], ['u3', 20, 15], ['u4', 10, 16]].map(([id, x, y]) => pickup(id, x, y, 'cap', () => !s.caps.includes(id), () => { s.caps.push(id); return `A glowcap mushroom, softly shining! (${s.caps.length}/4)`; })),
        pickup('w1', 25, 3, 'star', () => !s.star.includes('w1'), () => takeStar('w1')),
        ...[[9, 9], [18, 8], [16, 15], [4, 12], [23, 2]].map(([x, y]) => ({ kind: 'firefly', x, y })),
      ];
    },
  },
  wreck: {
    name: 'Shipwreck Beach', ground: 'sand',
    build() {
      const m = grid(28, 18, 's');
      fill(m, 0, 0, 24, 4, '.'); blob(m, 12, 3, 4, 1, 's');
      fill(m, 0, 15, 28, 3, '~'); fill(m, 24, 0, 4, 18, '~'); blob(m, 22, 15, 3, 1.4, '~');
      fill(m, 0, 0, 24, 1, 'T'); fill(m, 0, 0, 1, 4, 'T');
      fill(m, 5, 0, 1, 5, '='); fill(m, 22, 6, 6, 1, 'P');
      put(m, [[2, 2], [9, 1], [12, 2], [15, 1], [19, 2], [22, 1]], 'T'); put(m, [[2, 8], [11, 5], [20, 12]], 'r');
      return m;
    },
    warps: [{ x: 5, y: 0, to: 'woods', tx: 6, ty: 18, dir: 'up' }, { x: 27, y: 6, to: 'ruins', tx: 1, ty: 8, dir: 'right' }],
    ents() {
      const s = G.s, f = s.f;
      return [
        { kind: 'wreck', x: 14, y: 8, w: 5, h: 3, solid: 1, act: talkSquawk },
        ...[['barrel', 'm_a', 11, 10], ['chest', 'm_b', 21, 11], ['log', 'm_c', 6, 7]].map(([kind, id, x, y]) => ({ kind, id, x, y, solid: 1, act: () => searchPiece(id, kind) })),
        { kind: 'digx', x: 8, y: 12, act: dig, when: () => s.pieces.length >= 3 && !f.gearDig },
        pool('anemone', 22, 12),
        pickup('s1', 3, 13, 'star', () => !s.star.includes('s1'), () => takeStar('s1')),
        sign(21, 5, '→ Sunken Ruins (stone causeway)'),
      ];
    },
  },
  ruins: {
    name: 'Sunken Ruins', ground: 'sand', onEnter: () => { F().ruinsIn = 1; },
    build() {
      const m = grid(24, 16, '~');
      blob(m, 12, 8.5, 11.5, 7.2, 's');
      fill(m, 6, 4, 13, 7, 'P'); fill(m, 0, 8, 7, 1, 'P');
      fill(m, 6, 2, 13, 2, 'S'); fill(m, 11, 2, 3, 2, 'P'); fill(m, 9, 0, 7, 2, 'S'); fill(m, 10, 0, 5, 2, 'P');
      put(m, [[6, 10], [18, 10], [6, 4], [18, 4]], 'S'); put(m, [[3, 6], [21, 6], [20, 13]], 'r');
      return m;
    },
    warps: [{ x: 0, y: 8, to: 'wreck', tx: 26, ty: 6, dir: 'left' }],
    ents() {
      const s = G.s, f = s.f;
      return [
        !f.ruinsOpen && { kind: 'ruindoor', x: 11, y: 2, w: 3, h: 2, solid: 1, act: () => talk(['A great stone door, carved with a sun, a star, a moon and a shell.', 'Three pillars in the courtyard face it, each one turnable.']) },
        ...[0, 1, 2].map(i => ({ kind: 'pillar', i, x: 9 + i * 3, y: 7, solid: 1, act: () => turnPillar(i) })),
        { kind: 'mural', x: 3, y: 4, solid: 1, act: () => talk([['Old carving', '“The door remembers the night sky and the sea. Ask the one who never stops talking.”']]) },
        pickup('drum', 12, 0, 'drum', () => f.ruinsOpen && !f.drum, () => { f.drum = 1; return 'The old festival drum! Tamsin will be thrilled.'; }),
        pool('puffling', 4, 12), pool('seastar', 19, 12),
      ];
    },
  },
  orchard: {
    name: 'Wren’s Orchard', ground: 'grass', roof: '#c76b5a',
    build() {
      const m = grid(30, 20, '.');
      blob(m, 18, 13, 3, 1.5, ','); blob(m, 6, 18, 3, .9, ',');
      border(m, 'T');
      fill(m, 0, 8, 26, 1, '='); fill(m, 26, 0, 1, 9, '=');
      blob(m, 23, 15, 3, 2, '~');
      fill(m, 2, 10, 5, 1, 'f'); fill(m, 9, 10, 6, 1, 'f');
      put(m, [[28, 4], [17, 17]], 't');
      return m;
    },
    warps: [{ x: 0, y: 8, to: 'harbor', tx: 30, ty: 6, dir: 'left' }, { x: 26, y: 0, to: 'hill', tx: 8, ty: 18, dir: 'up' }],
    ents() {
      const s = G.s;
      const trees = [[4, 4], [7, 4], [10, 4], [13, 4], [4, 12], [7, 12], [10, 12], [13, 12], [4, 15], [7, 15], [10, 15], [13, 15]];
      return [
        npc('wren', 17, 7, 'down', 'Farmer Wren', LOOK.wren, talkWren),
        { kind: 'windmill', x: 19, y: 2, w: 3, h: 4, solid: 1, act: windmill },
        ...trees.map(([x, y], i) => ({ kind: 'appletree', i, x, y, solid: 1, act: () => pickApple(i) })),
        pickup('o1', 27, 17, 'star', () => !s.star.includes('o1'), () => takeStar('o1')),
        sign(2, 7, 'Wren’s Orchard'), sign(25, 9, '↑ Cloudtop Hill'),
      ];
    },
  },
  hill: {
    name: 'Cloudtop Hill', ground: 'grass', onEnter: () => { F().hillIn = 1; },
    build() {
      const m = grid(20, 20, '.');
      blob(m, 4, 10, 2, 1, ','); blob(m, 15, 16, 2, 1, ',');
      border(m, 'T');
      fill(m, 2, 13, 16, 1, 'c'); fill(m, 2, 8, 16, 1, 'c');
      fill(m, 8, 13, 1, 7, '='); fill(m, 8, 12, 6, 1, '='); fill(m, 13, 7, 1, 6, '='); fill(m, 9, 6, 5, 1, '=');
      put(m, [[4, 16], [15, 10], [5, 6], [16, 4]], 't');
      return m;
    },
    warps: [{ x: 8, y: 19, to: 'orchard', tx: 26, ty: 1, dir: 'down' }],
    ents() {
      const s = G.s;
      return [
        { kind: 'observatory', x: 6, y: 2, w: 3, h: 3, solid: 1, act: () => talk(['A little stone observatory with a copper dome, green with age.']) },
        npc('lio', 12, 5, 'down', 'Stargazer Lio', LOOK.lio, talkLio),
        { kind: 'telescope', x: 10, y: 4, solid: 1, act: telescope },
        { kind: 'beacon', x: 15, y: 5, solid: 1, act: () => talk([F().signal ? 'The signal fire crackles brightly. Ships for miles can see it.' : 'A stone brazier stacked with dry driftwood, ready for a signal fire.']) },
        pickup('t1', 3, 4, 'star', () => !s.star.includes('t1'), () => takeStar('t1')),
        sign(9, 17, 'Cloudtop Hill · the island’s highest point'),
      ];
    },
  },
};
const pool = (id, x, y) => ({ kind: 'pool', id, x, y, solid: 1, act: () => checkPool(id) });

function takeGlass(id) { G.s.glass.push(id); return 'Sea glass! (' + G.s.glass.length + '/3) — Mira said she could use this.'; }
function takeStar(id) { G.s.star.push(id); return `A little wooden starfish! (${G.s.star.length}/${STARFISH.length})`; }
function invite(id) {
  const s = G.s;
  if (!festivalOpen() || s.invites.includes(id)) return [];
  s.invites.push(id); SFX.pick();
  return [`✦ You invited ${ISLANDERS[id]} to the Lantern Festival! (${s.invites.length}/8)`];
}
async function checkPool(id) {
  const s = G.s;
  if (s.crit.includes(id)) return talk([`The ${CRITTERS[id].toLowerCase()} is still here, doing its thing.`]);
  s.crit.push(id); SFX.pick();
  const blurb = { slug: 'A bright purple sea slug, slowly gliding over a pebble.', shrimp: 'Tiny shrimp that glow blue when you breathe near them!', hermit: 'A hermit crab wearing a bottle cap as a hat.', anemone: 'A sunset-orange anemone, waving its arms hello.', puffling: 'A baby pufferfish puffs up, then un-puffs, embarrassed.', seastar: 'A real sea star — it has eleven arms!' }[id];
  return talk(['You crouch by the tide pool…', blurb, `✦ Critter noted: ${CRITTERS[id]} (${s.crit.length}/6)`]);
}

async function talkMira() {
  const f = F(), s = G.s, inv = invite('mira');
  if (!f.won) {
    if (!f.metMira) {
      f.metMira = 1;
      return talk([['Mira', 'Oh! A visitor — and on such a strange day.'], ['Mira', 'The lighthouse went dark last night, and the fishing boats are still out past the reef.'], ['Mira', 'Fisher Bo found something near the lighthouse, but you know Bo… he only trades for shiny things.'], ['Mira', 'Try the beach south of the flowers. Shells wash up there all the time.']]);
    }
    if (f.key) return talk([['Mira', 'Bo gave you the key? Then hurry up the north path to the lighthouse!']]);
    if (f.shell) return talk([['Mira', 'What a pretty shell! Bo is on the dock, south of the village.']]);
    return talk([['Mira', 'Shells wash up on the south beach. Bo can’t resist anything that sparkles.']]);
  }
  if (!f.metTamsin) return talk([['Mira', 'You lit the lighthouse! Keeper Tamsin is up at the Point asking for you.']]);
  if (!f.lantern) {
    if (s.glass.length >= 3) {
      f.lantern = 1; SFX.pick();
      return talk([['Mira', 'Three pieces of sea glass! Hold still…'], 'Mira fits the glass into a little brass frame and lights the wick.', ['Mira', 'There. A lantern that never blows out. Tide Cave is east of the village — the entrance is in the cliffs.'], '✦ You got Mira’s Lantern!']);
    }
    return talk([['Mira', 'Tide Cave is pitch-black. If you bring me three pieces of sea glass from the beaches, I can make you a lantern.'], ['Mira', `You have ${s.glass.length} of 3 so far. Try the west, east and south shores.`]]);
  }
  if (festivalOpen() && !f.skylanterns) {
    if (s.caps.length >= 4) {
      f.skylanterns = 1; SFX.win();
      return talk([...inv, ['Mira', 'Glowcaps! Four of them!'], 'Mira grinds the mushrooms into a shimmering paste and paints it inside paper lanterns.', ['Mira', 'Twelve sky lanterns for the festival. They’ll float all the way to the stars!'], '✦ Sky lanterns ready!']);
    }
    return talk([...inv, ['Mira', 'For the festival we need sky lanterns, and for those I need glowcaps — little shining mushrooms from Whisperwood.'], ['Mira', `Bring me four. (${s.caps.length}/4) Whisperwood is across the little bridge on the west shore.`]]);
  }
  if (!f.lens) return talk([['Mira', 'Keep that lantern close. The island is full of hidden corners!']]);
  return talk([...inv, ['Mira', f.festival ? 'Best festival ever. I still have paint on my hands!' : 'The harbor has never looked so bright. Thank you, friend.'], ['Mira', s.star.includes('m1') ? 'Biscuit says hi.' : 'Psst — Biscuit keeps staring at a corner of my shop. Maybe there’s a starfish?']]);
}
async function talkBo() {
  const f = F(), s = G.s, inv = invite('bo');
  if (!f.trade) {
    if (f.shell) {
      f.trade = 1; f.key = 1; SFX.pick();
      return talk([['Fisher Bo', 'Is that… a shimmer shell? Oh, she sparkles!'], ['Fisher Bo', 'A deal’s a deal. Here’s the brass key I found by the lighthouse steps.'], '✦ You got the brass key!']);
    }
    return talk([['Fisher Bo', 'Ahoy. I found a brass key by the lighthouse, but I’d only trade it for something shiny.'], ['Fisher Bo', 'Something that catches the light, you know?']]);
  }
  if (!f.shovel && (s.pieces.length || f.metWren || f.lens)) {
    f.shovel = 1; SFX.pick();
    return talk([...inv, ['Fisher Bo', 'Treasure hunting, are we? You’ll want this.'], '✦ Bo lends you his old shovel!', ['Fisher Bo', 'Shipwreck Beach is south of Whisperwood. Mind the parrot. He never. Stops. Talking.']]);
  }
  if (!f.won) return talk([['Fisher Bo', 'That key should open the lighthouse door. North path, past the bridge!']]);
  if (!f.metTamsin) return talk([['Fisher Bo', 'You did it! Go see Keeper Tamsin — she’ll want to thank you.']]);
  if (!f.boat) {
    f.boat = 1;
    return talk([['Fisher Bo', 'Cracked lens, eh? I saw gulls carry something sparkly off to Gull Rock.'], ['Fisher Bo', 'Take my rowboat at the end of the dock. Captain Pinch lives out there — a crab with very strong opinions.']]);
  }
  return talk([...inv, ['Fisher Bo', f.lens ? 'Best catch of the year, thanks to that light!' : 'The rowboat’s yours whenever you need it.']]);
}
async function rowOut() {
  if (!F().boat) return talk(['Bo’s little rowboat. Better ask before borrowing it.']);
  const i = await choose('', 'Row out to Gull Rock?', ['Row!', 'Not yet']);
  if (i === 0) await travel('rock', 8, 11, 'up');
}
async function rowHome() {
  const i = await choose('', 'Row back to the harbor?', ['Row home', 'Stay']);
  if (i === 0) await travel('harbor', 16, 21, 'up');
}
async function lighthouseDoor() {
  const f = F();
  if (G.dir !== 'up' || G.px !== 17) return talk(['The lighthouse towers above you, painted red and white. The door is on the south side.']);
  if (!f.won) {
    if (!f.key) return talk(['The lighthouse door is locked tight. Someone on the island must have the key.']);
    f.won = 1; SFX.win(); G.cut = { kind: 'glow', t: 0 };
    await talk(['You turn the brass key. The door creaks open, and you climb the spiral stairs…', 'At the top, you strike a match. The great lamp flickers… and blazes to life!']);
    return talk([['', '✦ Chapter 1 complete — the lighthouse is lit!'], 'A voice calls from below — someone is climbing the hill.']);
  }
  if (!f.lens) return talk(['The lamp burns brightly, but the light scatters through the cracked lens.']);
  return talk(['The beam sweeps steadily across the sea. Somewhere out there, boats are finding their way.']);
}
async function talkTamsin() {
  const f = F(), s = G.s;
  if (!f.metTamsin) {
    f.metTamsin = 1;
    return talk([['Keeper Tamsin', 'So you’re the one who lit my lamp! I’m Tamsin, keeper of this light.'], ['Keeper Tamsin', 'But look — the beam just scatters. The storm cracked the great lens and knocked out three prism shards.'], ['Keeper Tamsin', 'One rolled down into Tide Cave. One is locked inside the old chime stones by that tablet. And the gulls carried one off to Gull Rock.'], ['Keeper Tamsin', 'Bring me all three, and the boats will see us from miles away.']]);
  }
  if (!f.lens) {
    if (shardCount() < 3) {
      return talk([['Keeper Tamsin', `Shards found: ${shardCount()} of 3.`], ['Keeper Tamsin', [!f.shardCave && '• Tide Cave — Mira can make you a lantern from sea glass.', !f.shardChime && '• The chime stones — read the tablet.', !f.shardRock && '• Gull Rock — Fisher Bo has a rowboat.'].filter(Boolean).join('\n')]]);
    }
    f.lens = 1; G.lock++;
    await talk([['Keeper Tamsin', 'All three! Let’s fit them in, quick now.'], 'Tamsin climbs the tower. One… two… three shards click into place.']);
    G.cut = { kind: 'beam', t: 0 }; SFX.win();
    await sleep(2600);
    await talk(['Night falls. A clear, bright beam sweeps across the dark water…', 'Far out past the reef, lantern after lantern turns toward the island.', 'One by one, the fishing boats come home.', ['Keeper Tamsin', 'You did that. Lantern Island will remember you.'], ['', '✦ Chapter 2 complete — the fishing boats are home!']]);
    G.lock--; G.cut = null; refreshEnts();
  }
  if (!f.ch3) {
    f.ch3 = 1;
    return talk([['Keeper Tamsin', 'When the boats come home safe, Lantern Island holds a festival. Sky lanterns, drums, cakes… the works!'], ['Keeper Tamsin', 'But Farmer Wren says the windmill has stopped. No flour means no festival cakes — and no festival.'], ['Keeper Tamsin', 'Wren’s orchard is across the east bridge from the village. And if you need answers, Professor Hoot lives in Whisperwood, over the west bridge.'], ['', '✦ Chapter 3: The Silent Windmill']]);
  }
  if (!f.mill) return talk([['Keeper Tamsin', `How is Wren’s windmill? Gears found: ${gearCount()} of 3.`], ['Keeper Tamsin', 'Hoot knows riddles, Pell trades for apples, and that noisy parrot on Shipwreck Beach talks about treasure.']]);
  if (!f.festIntro) {
    f.festIntro = 1;
    return talk([['Keeper Tamsin', 'The windmill is turning! Pell is already baking. Let’s throw the Lantern Festival!'], ['Keeper Tamsin', 'We need four things: the old festival drum — lost in the Sunken Ruins past Shipwreck Beach. Sky lanterns — ask Mira. A signal fire on Cloudtop Hill — Lio will help. And everyone on the island invited!'], ['', '✦ Chapter 4: The Lantern Festival']]);
  }
  if (!f.festival) {
    if (!festivalReady()) {
      return talk([['Keeper Tamsin', 'Festival checklist:'], ['Keeper Tamsin', [`${f.drum ? '✓' : '•'} Festival drum (Sunken Ruins)`, `${f.skylanterns ? '✓' : '•'} Sky lanterns (Mira)`, `${f.signal ? '✓' : '•'} Signal fire (Cloudtop Hill)`, `${s.invites.length >= 8 ? '✓' : '•'} Invitations ${s.invites.length}/8 — talk to everyone!`].join('\n')]]);
    }
    f.festival = 1; G.lock++;
    await talk([['Keeper Tamsin', 'Everything’s ready. Light the lanterns!']]);
    G.cut = { kind: 'festival', t: 0, lanterns: Array.from({ length: 26 }, () => ({ x: Math.random(), d: Math.random() * 3, s: .6 + Math.random() * .6 })) }; SFX.win();
    await sleep(2200);
    await talk(['Boom — boom — boom! The festival drum echoes over the water.', 'Twelve sky lanterns lift off the Point, glowing like little moons.', 'Up on Cloudtop Hill, Lio’s signal fire answers. Out at sea, every boat rings its bell.', ['Mira', 'This is the most beautiful night the island has ever had.'], ['Captain Squawk', 'SQUAWK! Best! Party! Ever!'], ['Keeper Tamsin', 'Thank you, explorer. You brought the light back — all of it.'], ['', '✦ Chapter 4 complete — the Lantern Festival!']]);
    await sleep(1200); G.lock--; G.cut = null; refreshEnts();
    return talk([['Keeper Tamsin', `There’s more to find if you like: ${STARFISH.length} wooden starfish for the Starfish Crown, and Hoot wants tide-pool notes. Check your journal for the island map!`]]);
  }
  if (s.star.length >= STARFISH.length && !f.crown) {
    f.crown = 1; SFX.win();
    return talk([['Keeper Tamsin', `All ${STARFISH.length} starfish! My grandmother would be so proud.`], ['Keeper Tamsin', 'Here — the Starfish Crown. It was always meant for the island’s best explorer.'], '✦ You got the Starfish Crown! (You’re wearing it.)']);
  }
  return talk([['Keeper Tamsin', f.crown ? 'Looking very regal, explorer.' : `Starfish found: ${s.star.length} of ${STARFISH.length}. Check every corner — even indoors!`]]);
}
async function ringChime(color) {
  const f = F(), s = G.s;
  G.chimeGlow[color] = 1; SFX.chime(CHIME_NOTE[color]);
  if (f.chimeOpen) return talk(['The chime hums softly.']);
  s.chime.push(color);
  const n = s.chime.length;
  if (s.chime[n - 1] !== CHIME_ORDER[n - 1]) { s.chime = []; await sleep(300); SFX.wrong(); return talk(['…The chimes clash and fall silent. Maybe the tablet holds a clue.']); }
  if (n === 4) { f.chimeOpen = 1; s.chime = []; await sleep(500); SFX.win(); refreshEnts(); return talk(['The four chimes ring together in a perfect chord!', 'The tablet’s base slides open, and something glitters on the grass.']); }
}
async function talkPinch() {
  const f = F(), s = G.s, inv = invite('pinch');
  if (f.shardRock) return talk([...inv, ['Captain Pinch', inv.length ? 'A festival? Snip snap, the crablets will dance!' : 'Snip snap! The crablets say hello. Visit anytime!']]);
  if (s.crabs.length >= 3) {
    f.shardRock = 1; SFX.pick();
    return talk([['Captain Pinch', 'All three crablets, home safe! Snip-snap, you have my thanks.'], ['Captain Pinch', 'The gulls dropped this sparkly thing on my rock. Take it — it’s too pointy for a hat.'], `✦ You got a prism shard! (${shardCount()}/3)`]);
  }
  return talk([['Captain Pinch', 'Snip snap! Who goes there?'], ['Captain Pinch', 'The gulls swooped in and scared my three crablets into hiding under the rocks!'], ['Captain Pinch', `Find them and I’ll trade you the sparkly thing they dropped. (${s.crabs.length}/3 found)`]]);
}
async function checkRock(id) {
  const s = G.s;
  if (s.crabs.includes(id)) return talk(['The crablet waves a tiny claw at you.']);
  if (CRAB_SPOTS[id]) { s.crabs.push(id); SFX.pick(); return talk([`You peek under the rock… a crablet! It scuttles off to Captain Pinch. (${s.crabs.length}/3)`]); }
  return talk(['Just damp sand and a very surprised snail.']);
}
async function talkHoot() {
  const f = F(), s = G.s, inv = invite('hoot');
  if (!f.metHoot) {
    f.metHoot = 1;
    await talk([['Professor Hoot', 'Hoo! A visitor in Whisperwood. I am Professor Hoot, scholar of all things island.'], ['Professor Hoot', 'I collect knowledge. And riddles. And — when I can get them — notes on tide-pool critters.']]);
  }
  if (!f.gearHoot) {
    if (!f.metWren) return talk([...inv, ['Professor Hoot', 'Farmer Wren’s windmill has stopped, I hear. If she needs a gear, I just might have one in my nest…']]);
    const go = await choose('Professor Hoot', 'Wren needs a gear? I have one! Answer three riddles about our island and it’s yours. Ready?', ['Ready!', 'Not yet']);
    if (go !== 0) return talk(inv);
    const qs = [
      ['What color are the stripes on the lighthouse?', ['Blue', 'Red', 'Green'], 1],
      ['What does Captain Pinch call his little ones?', ['Pinchlings', 'Shellies', 'Crablets'], 2],
      ['Which chime stone rings first?', ['Blue', 'Gold', 'Green'], 0],
    ];
    for (const [q, opts, ans] of qs) {
      const a = await choose('Professor Hoot', q, opts);
      if (a !== ans) { SFX.wrong(); return talk([...inv, ['Professor Hoot', 'Hoo-hoo! Not quite. Explore a little more and come back — there’s no rush.']]); }
      SFX.blip();
    }
    f.gearHoot = 1; SFX.win();
    return talk([...inv, ['Professor Hoot', 'Correct, correct and correct! A true scholar.'], `✦ You got a brass gear! (${gearCount()}/3)`]);
  }
  if (!f.spyglass) {
    if (s.crit.length >= 6) { f.spyglass = 1; SFX.win(); return talk([...inv, ['Professor Hoot', 'Six critters, beautifully observed! Take my old explorer’s spyglass.'], '✦ You got Hoot’s spyglass!']); }
    return talk([...inv, ['Professor Hoot', `My tide-pool book has empty pages. Bring me notes on six different critters from the island’s tide pools. (${s.crit.length}/6)`]]);
  }
  return talk([...inv, ['Professor Hoot', 'Knowledge is like starlight — it travels a long way.']]);
}
async function talkSquawk() {
  const f = F(), s = G.s, inv = invite('squawk');
  f.metSquawk = 1;
  const lines = [['Captain Squawk', 'SQUAWK! Welcome aboard! Mind the barnacles!']];
  if (s.pieces.length < 3) lines.push(['Captain Squawk', 'Treasure map! Torn in three! Barrel! Chest! Driftwood! SQUAWK!']);
  else if (!f.gearDig) lines.push(['Captain Squawk', f.shovel ? 'X marks the spot! Dig! Dig! DIG!' : 'X marks the spot! Need a shovel! Fisher Bo! SQUAWK!']);
  lines.push(['Captain Squawk', 'Star! Moon! Shell! Star! Moon! Shell! …Nobody ever asks what that means. SQUAWK.']);
  return talk([...inv, ...lines]);
}
async function searchPiece(id, kind) {
  const s = G.s, label = { barrel: 'the old barrel', chest: 'the barnacled chest', log: 'the hollow driftwood' }[kind];
  if (s.pieces.includes(id)) return talk([`Nothing else in ${label}.`]);
  s.pieces.push(id); SFX.pick(); refreshEnts();
  return talk([`You search ${label}… a torn piece of a treasure map! (${s.pieces.length}/3)`, ...(s.pieces.length === 3 ? ['The three pieces fit together. A red X marks a spot on this very beach!'] : [])]);
}
async function dig() {
  const f = F();
  if (!f.shovel) return talk(['The sand here is marked with an X, but you need something to dig with. Fisher Bo has tools.']);
  f.gearDig = 1; SFX.win(); refreshEnts();
  return talk(['You dig… and dig… CLUNK!', 'A rusty little chest. Inside: old coins, a seashell button, and a big brass gear!', `✦ You got a brass gear! (${gearCount()}/3)`]);
}
async function turnPillar(i) {
  const s = G.s, f = F();
  if (f.ruinsOpen) return talk([`The pillar shows a ${SYMBOLS[s.sym[i]]}. The door stands open.`]);
  s.sym[i] = (s.sym[i] + 1) % SYMBOLS.length; SFX.blip();
  const now = s.sym.map(k => SYMBOLS[k]);
  if (now.every((v, k) => v === SYMBOL_ANSWER[k])) {
    f.ruinsOpen = 1; await sleep(250); SFX.win(); refreshEnts();
    return talk(['The pillars click into place: star, moon, shell.', 'With a deep rumble, the great stone door slides open!']);
  }
  toast(`Pillar ${i + 1}: ${SYMBOL_ICON[now[i]]} ${now[i]}`);
}
async function talkWren() {
  const f = F(), s = G.s, inv = invite('wren');
  if (!f.metWren) {
    f.metWren = 1;
    return talk([['Farmer Wren', 'Oh, hello! Sorry — I’m a bit flustered. My windmill stopped in the storm.'], ['Farmer Wren', 'Three brass gears shook loose and went who-knows-where. Without the mill, there’s no flour for anyone.'], ['Farmer Wren', 'Professor Hoot in Whisperwood might know something. Pell’s been using an old gear as a doorstop, I think! And maybe… the beach?'], ['Farmer Wren', 'Help yourself to apples while you look — the trees with red fruit are ready.']]);
  }
  if (!f.mill) {
    if (gearCount() >= 3) return windmill();
    return talk([...inv, ['Farmer Wren', `Gears found: ${gearCount()} of 3.`], ['Farmer Wren', [!f.gearHoot && '• Professor Hoot, Whisperwood', !f.gearPell && '• Baker Pell’s doorstop (Pell loves apples)', !f.gearDig && '• Somewhere on Shipwreck Beach?'].filter(Boolean).join('\n')]]);
  }
  return talk([...inv, ['Farmer Wren', f.festival ? 'Flour for days! The festival cakes were perfect.' : 'Listen to her spin! Pell’s ovens are roaring again.']]);
}
async function windmill() {
  const f = F();
  if (f.mill) return talk(['The windmill’s sails turn steadily, creaking happily in the breeze.']);
  if (gearCount() < 3) return talk([`The windmill’s sails hang still. There are three empty gear slots inside. (${gearCount()}/3 gears)`]);
  f.mill = 1; G.cut = { kind: 'mill', t: 0 }; SFX.win();
  await talk(['You and Wren fit the three brass gears into place…', 'Clunk. Click. Whirrrr! The great sails begin to turn!', ['Farmer Wren', 'You did it! I’ll take the first sacks of flour to Pell right away.'], ['', '✦ Chapter 3 complete — the windmill is turning!']]);
  G.cut = null;
  return talk([['Farmer Wren', f.lens ? 'Tamsin will want to hear about this — festival time!' : 'Once the boats are home, we can have a real celebration.']]);
}
async function pickApple(i) {
  const s = G.s;
  if (!APPLES_ON.includes(i)) return talk(['This tree’s apples are still small and green.']);
  if (s.apples.includes(i)) return talk(['You already picked this tree’s ripe apple.']);
  s.apples.push(i); SFX.pick(); refreshEnts();
  return talk([`You pick a shiny red apple. (${Math.min(6, s.apples.length)}/6)`]);
}
async function talkPell() {
  const f = F(), s = G.s, inv = invite('pell');
  if (!f.metPell) { f.metPell = 1; await talk([['Baker Pell', 'Welcome, welcome! Mind the flour. Well — there isn’t any flour. That’s the problem.']]); }
  if (!f.gearPell) {
    if (!f.metWren) return talk([...inv, ['Baker Pell', 'The windmill stopped, so my oven’s cold. If you see Farmer Wren, tell her I miss her flour!']]);
    if (s.apples.length >= 6) { f.gearPell = 1; SFX.win(); return talk([...inv, ['Baker Pell', 'Six apples! Pie time! Here — take that old gear holding my door open. I’ll use a pie tin instead.'], `✦ You got a brass gear! (${gearCount()}/3)`]); }
    return talk([...inv, ['Baker Pell', 'This old gear under my door? Wren’s, you say? I’d trade it for six apples for my pies.'], ['Baker Pell', `(${Math.min(6, s.apples.length)}/6 apples — Wren’s orchard is over the east bridge.)`]]);
  }
  if (!f.mill) return talk([...inv, ['Baker Pell', 'Pies are in the oven! Now we just need flour from Wren’s windmill for bread.']]);
  return talk([...inv, ['Baker Pell', f.festival ? 'Every last lantern cake got eaten. Best review I’ve ever had!' : 'Lantern cakes for the festival — coming right up!']]);
}
async function talkLio() {
  const f = F(), inv = invite('lio');
  if (!f.metLio) { f.metLio = 1; await talk([['Stargazer Lio', 'Hi! You climbed all the way up here? Welcome to my observatory!'], ['Stargazer Lio', 'I map the stars. And when the island has something to celebrate, I light the signal fire.']]); }
  if (f.signal) return talk([...inv, ['Stargazer Lio', 'See it burning? Every ship for miles knows Lantern Island is celebrating!']]);
  if (!festivalOpen()) return talk([...inv, ['Stargazer Lio', 'When there’s a festival, come find me. We’ll light the fire together!']]);
  return talk([...inv, ['Stargazer Lio', 'Festival?! Then we need the signal fire. Tradition says you light it when the Lantern constellation rises.'], ['Stargazer Lio', 'Find it in my telescope — it looks like a lantern: a square body with one star on top.']]);
}
async function telescope() {
  const f = F();
  if (f.signal) return talk(['Through the telescope, the Lantern constellation glows right above the harbor.']);
  if (!festivalOpen()) return talk(['You peek through the telescope. The harbor looks tiny from up here! Lio might know what to look for.']);
  const i = await choose('', 'You look through the telescope. Which group of stars is the Lantern?', ['Five stars in a zigzag', 'Four stars in a square, one on top', 'Three stars in a straight line']);
  if (i !== 1) { SFX.wrong(); return talk(['Hmm, that one looks more like a snake. Or a stick. Try again!']); }
  f.signal = 1; SFX.win(); G.cut = { kind: 'glow', t: 0 };
  await talk(['There it is — the Lantern constellation, rising over the sea!', ['Stargazer Lio', 'Now! Light it!'], 'You and Lio light the signal fire. Flames leap up into the night.', '✦ The signal fire is lit!']);
  G.cut = null;
}

/* ================================================================ MEADOW PALS */
function stats(p) { const s = SP[p.sp]; return { max: Math.round(s.hp + p.lv * 3.2), atk: s.atk + p.lv * .9, def: s.def + p.lv * .8, spd: s.spd + p.lv * .7 }; }
function mkPal(sp, lv) { const p = { sp, lv, xp: 0, hp: 0 }; p.hp = stats(p).max; return p; }
const xpNeed = lv => 10 + lv * 8;
function meadowNew() {
  return { v: 2, map: 'station_in', x: 4, y: 5, dir: 'up', f: {}, party: [], pen: [], seen: [], caught: [], items: { orb: 5, berry: 1, tonic: 2 }, acorns: 10, steps: 0, ribbons: [], wins: 0 };
}
// Repairs a partly damaged save; a healthy one is left exactly as it is.
function meadowFix(s) {
  const d = meadowNew(), num = (o, k, v) => { if (!Number.isFinite(o[k]) || o[k] < 0) o[k] = v; };
  for (const k of ['party', 'pen', 'seen', 'caught', 'ribbons']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['f', 'items']) if (!s[k] || typeof s[k] !== 'object') s[k] = d[k];
  for (const k of ['acorns', 'steps', 'wins']) num(s, k, d[k]);
  for (const k in d.items) num(s.items, k, d.items[k]);
  for (const k of ['party', 'pen']) s[k] = s[k].filter(p => p && SP[p.sp]);
  for (const p of [...s.party, ...s.pen]) {
    if (!(p.lv >= 1)) p.lv = 5;
    num(p, 'xp', 0); num(p, 'hp', stats(p).max);
    for (const k of ['seen', 'caught']) if (!s[k].includes(p.sp)) s[k].push(p.sp);
  }
  if (!s.party.length && s.pen.length) s.party.push(s.pen.shift());
  if (!s.f.starter !== !s.party.length) s.f.starter = s.party.length ? 1 : 0; // without a Pal, Fern offers one again
  for (const id of ['kip', 'juniper']) if (s.f['beat_' + id] && !s.ribbons.includes(TRAINERS[id].ribbon)) s.ribbons.push(TRAINERS[id].ribbon);
  return s;
}
function meadowMigrate(old) {
  const s = meadowNew();
  if (!old || typeof old !== 'object') return s;
  const names = (Array.isArray(old.caught) ? old.caught : []).filter(n => SP[n]);
  if (!names.includes('Mosslet')) names.unshift('Mosslet');
  const lv = 5 + Math.min(4, Math.floor((old.wins || 0) / 2) + Math.floor(names.length / 2));
  const pals = names.map(n => mkPal(n, lv));
  s.party = pals.slice(0, 4); s.pen = pals.slice(4);
  s.caught = [...names]; s.seen = [...names];
  s.items.orb = Math.max(3, old.orbs | 0); s.acorns = 10 + names.length * 6; s.wins = old.wins | 0;
  s.f.starter = 1; s.map = 'station'; s.x = 8; s.y = 8; s.dir = 'down';
  if (names.length >= 3) s.f.q1 = 0;
  return s;
}
const hasType = t => G.s.party.some(p => SP[p.sp].type === t);
const caughtN = () => G.s.caught.length;
function seen(sp) { if (!G.s.seen.includes(sp)) G.s.seen.push(sp); }
function caught(sp) { seen(sp); if (!G.s.caught.includes(sp)) G.s.caught.push(sp); }
function phase() { const c = G.s.steps % 260; return c < 150 ? 'day' : c < 185 ? 'dusk' : 'night'; }
function healAll() { for (const p of [...G.s.party, ...G.s.pen]) p.hp = stats(p).max; }

const ENC = {
  station: [['Mosslet', 3, 2, 4], ['Sunbun', 3, 2, 4], ['Thistlepup', 3, 2, 4], ['Puddip', 3, 2, 4], ['Pebblit', 1, 3, 5], ['Moonmoth', 3, 3, 5, 'night']],
  brook: [['Puddip', 2, 4, 6], ['Ripplet', 3, 4, 7], ['Gustling', 3, 4, 7], ['Cindermouse', 3, 5, 7], ['Emberoo', 1, 5, 7], ['Moonmoth', 3, 5, 7, 'night']],
  burrow: [['Pebblit', 3, 6, 8], ['Bouldorm', 2, 7, 9], ['Cindermouse', 2, 6, 8], ['Emberoo', 1, 6, 9]],
  grove: [['Thistlepup', 2, 7, 9], ['Gustling', 2, 7, 10], ['Sunbun', 2, 7, 9], ['Ripplet', 1, 7, 9], ['Moonmoth', 3, 8, 10, 'night'], ['Glimmerfox', 2, 9, 11, 'night']],
};
const TRAINERS = {
  kip: { name: 'Trainer Kip', team: [['Ripplet', 6], ['Cindermouse', 7]], ribbon: 'Brook', acorns: 25 },
  juniper: { name: 'Trainer Juniper', team: [['Gustling', 9], ['Thistlepup', 9], ['Pebblit', 10]], ribbon: 'Grove', acorns: 35 },
  oak: { name: 'Warden Oak', team: [['Kindlaroo', 12], ['Burblefin', 12], ['Glimmerfox', 13]], ribbon: 'Crest', acorns: 60 },
};

const MEADOW = {
  station: {
    name: 'Ranger Station Meadow', ground: 'grass', outdoor: 1,
    build() {
      const m = grid(32, 24, '.');
      blob(m, 13, 17, 2.2, 1.5, ','); blob(m, 22, 2.8, 2, 1, ',');
      fill(m, 17, 4, 6, 6, '"'); fill(m, 4, 15, 7, 5, '"');
      blob(m, 19, 18, 3, 2.2, '~');
      border(m, 'T');
      fill(m, 26, 0, 2, 24, '~'); put(m, [[26, 12], [27, 12]], 'o');
      fill(m, 5, 3, 7, 2, 'R'); fill(m, 5, 5, 7, 2, 'H'); m[6][8] = 'd';
      fill(m, 8, 7, 1, 5, '='); fill(m, 3, 12, 23, 1, '='); fill(m, 15, 0, 1, 12, '='); fill(m, 28, 12, 4, 1, '=');
      put(m, [[3, 8], [12, 3], [13, 9], [24, 4], [24, 9], [12, 20], [23, 21], [3, 21]], 'T');
      put(m, [[4, 10], [11, 15], [14, 14], [20, 2]], 't');
      return m;
    },
    warps: [
      { x: 8, y: 6, to: 'station_in', tx: 5, ty: 6, dir: 'up' },
      { x: 31, y: 12, to: 'brook', tx: 1, ty: 10, dir: 'right' },
      { x: 15, y: 0, to: 'grove', tx: 13, ty: 20, dir: 'up' },
    ],
    ents() {
      const s = G.s, brook = s.ribbons.includes('Brook');
      return [
        npc('pip', brook ? 14 : 15, 2, 'down', 'Ranger Pip', LOOK.pip, talkPip),
        npc('tilly', 6, 13, 'down', 'Tilly', LOOK.tilly, talkTilly),
        sign(16, 11, '↑ Moonlit Grove — rangers with a ribbon only'), sign(25, 11, '→ Brookside. A Tide Pal can grow lily pads on the stream!'), sign(9, 8, 'Ranger Station · Healing & supplies inside'),
      ];
    },
  },
  station_in: {
    name: 'Ranger Station', ground: 'floor', indoor: 1,
    build() { const m = grid(11, 8, 'F'); fill(m, 0, 0, 11, 2, 'W'); fill(m, 0, 7, 11, 1, 'W'); m[7][5] = 'd'; fill(m, 2, 3, 7, 1, 'x'); put(m, [[1, 2], [9, 2], [1, 6], [9, 6]], 't'); return m; },
    warps: [{ x: 5, y: 7, to: 'station', tx: 8, ty: 7, dir: 'down' }],
    ents() { return [npc('fern', 4, 2, 'down', 'Ranger Fern', LOOK.fern, talkFern), npc('sprig', 7, 2, 'down', 'Sprig', LOOK.sprig, talkSprig), { kind: 'board', x: 2, y: 2, solid: 1, act: () => talk([['Notice board', 'TYPE TIPS: Leaf beats Tide & Stone. Tide beats Ember & Stone. Ember beats Leaf & Breeze. Breeze beats Leaf & Glow. Stone beats Ember & Breeze. Glow beats Stone & Tide.']]) }]; },
  },
  brook: {
    name: 'Brookside', ground: 'grass', outdoor: 1,
    build() {
      const m = grid(30, 20, '.');
      fill(m, 4, 12, 7, 5, '"'); fill(m, 18, 11, 6, 3, '"'); fill(m, 4, 2, 6, 3, '"'); fill(m, 19, 2, 6, 3, '"');
      blob(m, 12, 15, 1.8, 1, ',');
      border(m, 'T');
      fill(m, 0, 6, 30, 2, '~'); fill(m, 14, 6, 2, 2, 'B'); fill(m, 14, 8, 2, 3, '='); fill(m, 14, 3, 2, 3, '='); fill(m, 0, 10, 14, 1, '=');
      fill(m, 23, 13, 5, 4, 'c'); m[16][25] = 'e';
      put(m, [[12, 13], [16, 15], [8, 9], [22, 9], [26, 4]], 'T'); put(m, [[11, 3], [17, 12]], 't'); put(m, [[20, 16], [6, 9]], 'r');
      return m;
    },
    warps: [
      { x: 0, y: 10, to: 'station', tx: 30, ty: 12, dir: 'left' },
      { x: 25, y: 16, to: 'burrow', tx: 3, ty: 11, dir: 'up', need: () => hasType('Ember'), deny: 'Glowburrow is pitch-dark. An Ember Pal in your team could light the way.' },
    ],
    ents() { return [npc('kip', 16, 3, 'down', 'Trainer Kip', LOOK.kip, () => trainerTalk('kip')), sign(2, 9, 'Brookside'), sign(24, 17, 'Glowburrow — bring a warm light')]; },
  },
  burrow: {
    name: 'Glowburrow', ground: 'cave', dark: 1,
    build() { const m = grid(20, 14, 'c'); fill(m, 2, 2, 16, 10, 'C'); fill(m, 4, 3, 5, 3, '"'); fill(m, 11, 6, 6, 4, '"'); put(m, [[9, 4], [7, 9], [15, 3], [3, 7]], 'r'); m[12][3] = 'e'; return m; },
    warps: [{ x: 3, y: 12, to: 'brook', tx: 25, ty: 17, dir: 'down' }],
    ents() { return [{ kind: 'crystal', x: 16, y: 10, solid: 1, act: () => talk(['A cluster of glowing crystals hums quietly.']) }, { kind: 'crystal', x: 5, y: 9, solid: 1, act: () => talk(['The crystals are warm to the touch.']) }]; },
  },
  grove: {
    name: 'Moonlit Grove', ground: 'grove', outdoor: 1, dim: 1,
    build() {
      const m = grid(28, 22, '.');
      fill(m, 3, 6, 6, 6, '"'); fill(m, 18, 7, 7, 6, '"'); fill(m, 5, 15, 6, 4, '"'); fill(m, 17, 15, 6, 4, '"');
      border(m, 'T');
      blob(m, 13.5, 4, 4.2, 2.3, '='); fill(m, 13, 4, 1, 18, '=');
      put(m, [[10, 3], [17, 3], [10, 5], [17, 5]], 'S'); m[2][13] = 'S';
      put(m, [[10, 8], [16, 10], [9, 13], [20, 4], [6, 4], [22, 14], [15, 17], [11, 18], [24, 18]], 'T');
      blob(m, 21, 19, 1.6, .9, ','); blob(m, 5, 13, 1.4, .8, ',');
      return m;
    },
    warps: [{ x: 13, y: 21, to: 'station', tx: 15, ty: 1, dir: 'down' }],
    ents() {
      return [
        npc('juniper', 8, 13, 'right', 'Trainer Juniper', LOOK.juniper, () => trainerTalk('juniper')),
        npc('oak', 14, 4, 'down', 'Warden Oak', LOOK.oak, talkOak),
        { kind: 'altar', x: 13, y: 2, solid: 1, act: shrine },
      ];
    },
  },
};

async function talkFern() {
  const s = G.s, f = s.f;
  if (!f.starter) {
    await talk([['Ranger Fern', 'Welcome to the Ranger Station! You must be our new trainee.'], ['Ranger Fern', 'Rangers don’t catch Pals — we befriend them. Every ranger starts with a partner.'], ['Ranger Fern', 'These three are looking for a friend. Who will you walk with?']]);
    const i = await choose('Ranger Fern', 'Mosslet (Leaf) is calm and sturdy. Emberoo (Ember) is quick and bold. Puddip (Tide) can grow lily pads.', ['Mosslet 🌱', 'Emberoo 🔥', 'Puddip 💧']);
    const sp = ['Mosslet', 'Emberoo', 'Puddip'][i];
    s.party.push(mkPal(sp, 5)); caught(sp); f.starter = 1; SFX.win();
    return talk([`✦ ${sp} joined your team!`, ['Ranger Fern', `${sp} already likes you, I can tell.`], ['Ranger Fern', 'Wild Pals live in the tall grass. Weaken them gently in a friendly match, then toss a friendship orb.'], ['Ranger Fern', 'First research task: befriend three different kinds of Pal. Come back to me whenever your team needs rest!'], ['Ranger Fern', 'Sprig at the counter sells orbs, berries and tonics for acorns.']]);
  }
  healAll(); SFX.heal();
  const lines = [['Ranger Fern', 'Your Pals are rested and happy!']];
  if (!f.q1) {
    if (caughtN() >= 3) { f.q1 = 1; s.items.orb += 3; s.items.berry += 2; lines.push(['Ranger Fern', 'Three kinds of Pal already! Here — three orbs and two berries for your research.'], ['Ranger Fern', 'Next: Brookside, east past the stream. Trainer Kip wants a friendly match. A Tide Pal like Puddip can grow lily pads to cross.']); }
    else lines.push(['Ranger Fern', `Research task: befriend three different kinds of Pal. (${caughtN()}/3)`]);
  } else if (!s.ribbons.includes('Brook')) lines.push(['Ranger Fern', 'Trainer Kip is waiting in Brookside. Need a Tide Pal to cross the stream? Puddip splashes around the pond south of here.']);
  else if (!f.q3) {
    if (s.caught.includes('Bouldorm') || s.caught.includes('Pebblit') && f.burrow) { f.q3 = 1; s.acorns += 40; lines.push(['Ranger Fern', 'A Stone Pal from Glowburrow! Wonderful research. Here are 40 acorns.'], ['Ranger Fern', 'Ranger Pip will let you into the Moonlit Grove now. Trainer Juniper and Warden Oak are there.']); }
    else lines.push(['Ranger Fern', 'Research task: explore Glowburrow in Brookside and befriend a Stone Pal there. It’s dark — bring an Ember Pal to light the way.']);
  } else if (!s.ribbons.includes('Grove')) lines.push(['Ranger Fern', 'Trainer Juniper waits in the Moonlit Grove, north of the station.']);
  else if (!f.champion) lines.push(['Ranger Fern', 'Two ribbons! Warden Oak will see you at the shrine in the Grove. Good luck!']);
  else if (caughtN() < 15) lines.push(['Ranger Fern', `Our champion! Can you complete the field journal? (${caughtN()}/16) Some Pals only appear at night, and some grow into new forms.`]);
  else if (!s.caught.includes('Aurorel')) lines.push(['Ranger Fern', 'Fifteen Pals… they say Aurorel visits the grove shrine on starry nights for rangers like you.']);
  else lines.push(['Ranger Fern', 'Every Pal in the meadow calls you a friend. You’re a true Wildward ranger.']);
  await talk(lines);
  const night = phase() === 'night';
  const i = await choose('Ranger Fern', 'Anything else?', ['All good!', night ? 'Rest until morning ☀' : 'Rest until nightfall 🌙']);
  if (i === 1) { s.steps = night ? 0 : 190; await talk([night ? 'You nap on the station bench. Good morning!' : 'You rest until the stars come out. Night Pals are waking up…']); }
}
async function talkSprig() {
  const s = G.s;
  const PRICES = { orb: 5, berry: 8, tonic: 6 };
  for (;;) {
    const i = await choose('Sprig', `What can I get you? You have ${s.acorns} acorns.`, ['Friendship orb · 5', 'Berry · 8', 'Tonic · 6', 'That’s all']);
    if (i === 3) return talk([['Sprig', 'Happy rangering!']]);
    const it = ['orb', 'berry', 'tonic'][i];
    if (s.acorns < PRICES[it]) { await talk([['Sprig', 'Not quite enough acorns. Friendly matches earn more!']]); continue; }
    s.acorns -= PRICES[it]; s.items[it]++; SFX.pick();
    await talk([['Sprig', ({ orb: 'One friendship orb!', berry: 'A sweet berry — it makes the next orb more likely to work.', tonic: 'A tonic — restores 20 energy to a Pal.' })[it]]]);
  }
}
function talkPip() {
  const s = G.s;
  if (!s.ribbons.includes('Brook')) return talk([['Ranger Pip', 'The Moonlit Grove is for rangers with a ribbon. Win Trainer Kip’s Brook Ribbon first!']]);
  if (!s.party.length) return talk([['Ranger Pip', 'Hey!']]);
  return talk([['Ranger Pip', 'A Brook Ribbon! Go on ahead — the Grove gets darker at night, and rarer Pals come out.']]);
}
function talkTilly() {
  const s = G.s;
  if (!s.party.length) return talk([['Tilly', 'Wild Pals live in the tall grass! Ranger Fern gives every trainee a partner first.']]);
  const tips = ['If a Pal has low energy, your orb works way better!', 'Berries from Sprig make the next orb extra likely to work.', 'At night, Moonmoths come out. I saw a glowing fox in the grove once!', 'Mosslet, Emberoo and Puddip grow into new forms when they get strong.', 'You can swap Pals in and out of your team from the ☰ menu.'];
  return talk([['Tilly', tips[(s.steps >> 3) % tips.length]]]);
}
async function trainerTalk(id) {
  const tr = TRAINERS[id], s = G.s;
  if (s.f['beat_' + id]) return talk([[tr.name, id === 'kip' ? 'Good match! The Grove is north of the station — Pip will let you through now.' : 'Your Pals really trust you. That’s the best kind of strength.']]);
  if (!s.party.some(p => p.hp > 0)) return talk([[tr.name, 'Your Pals look tired. Rest at the Ranger Station first!']]);
  await talk([[tr.name, id === 'kip' ? 'You’re the new trainee? Let’s have a friendly match! Loser buys the berries.' : 'The grove is quiet tonight. Shall we make some noise? A friendly match!']]);
  const r = await battle({ trainer: tr });
  if (r === 'won') {
    s.f['beat_' + id] = 1; s.ribbons.push(tr.ribbon); s.acorns += tr.acorns; SFX.win(); refreshEnts();
    await talk([[tr.name, 'Wow, great teamwork!'], `✦ You earned the ${tr.ribbon} Ribbon and ${tr.acorns} acorns!`]);
  }
}
async function talkOak() {
  const s = G.s;
  if (s.f.champion) return talk([['Warden Oak', 'Champion. The shrine stone remembers every friendship formed in this grove.']]);
  if (!(s.ribbons.includes('Brook') && s.ribbons.includes('Grove'))) return talk([['Warden Oak', 'I am Warden Oak, keeper of the grove. Return with the Brook and Grove ribbons, young ranger.']]);
  if (!s.party.some(p => p.hp > 0)) return talk([['Warden Oak', 'Rest your Pals first.']]);
  await talk([['Warden Oak', 'Two ribbons. Then let us see what your friendships have grown into.']]);
  const r = await battle({ trainer: TRAINERS.oak });
  if (r === 'won') {
    s.f.champion = 1; s.ribbons.push('Crest'); s.acorns += 60; SFX.win();
    await talk([['Warden Oak', 'Splendid. You are the Meadow Champion.'], '✦ You earned the Warden’s Crest and 60 acorns!', ['Warden Oak', 'There is a legend: when a ranger befriends fifteen kinds of Pal, Aurorel visits this shrine on a starry night.']]);
  }
}
async function shrine() {
  const s = G.s;
  if (s.caught.includes('Aurorel')) return talk(['The shrine stone glows softly, the way the sky looks right before dawn.']);
  if (s.f.champion && caughtN() >= 15 && phase() === 'night') {
    await talk(['The shrine stone shimmers. Ribbons of color spill across the starry sky…', 'Aurorel descends!']);
    G.lock++; const r = await battle({ wild: mkPal('Aurorel', 15), legend: 1 }); G.lock--;
    if (r !== 'caught') await talk(['Aurorel drifts back into the stars. Perhaps it will return another night.']);
    return;
  }
  return talk(['An old shrine stone, carved with spirals. It feels like it’s waiting for something.', s.f.champion ? `Legend says Aurorel comes at night for a ranger who has befriended fifteen kinds of Pal. (${caughtN()}/15)` : 'Warden Oak watches over it.']);
}

/* ---------------------------------------------------------------- battle */
const EFF = { Leaf: { Tide: 1.5, Stone: 1.5, Ember: .67, Breeze: .67 }, Ember: { Leaf: 1.5, Breeze: 1.5, Tide: .67, Stone: .67 }, Tide: { Ember: 1.5, Stone: 1.5, Leaf: .67 }, Breeze: { Leaf: 1.5, Glow: 1.5, Stone: .67 }, Stone: { Ember: 1.5, Breeze: 1.5, Leaf: .67, Tide: .67 }, Glow: { Stone: 1.5, Tide: 1.5, Glow: .67 } };
const eff = (a, d) => (EFF[a] && EFF[a][d]) || 1;
const MOVES = {
  Bump: { t: 'Plain', pow: 6, acc: 1, lv: 1 },
  'Leaf Swipe': { t: 'Leaf', pow: 9, acc: .95, lv: 1 }, Soothe: { t: 'Leaf', heal: .35, lv: 5 }, 'Bramble Burst': { t: 'Leaf', pow: 14, acc: .85, lv: 8 },
  'Ember Flick': { t: 'Ember', pow: 9, acc: .95, lv: 1 }, 'Warm Up': { t: 'Ember', buff: 'atk', lv: 5 }, 'Cinder Burst': { t: 'Ember', pow: 14, acc: .85, lv: 8 },
  'Bubble Pop': { t: 'Tide', pow: 9, acc: .95, lv: 1 }, Rinse: { t: 'Tide', heal: .3, lv: 5 }, 'Wave Crash': { t: 'Tide', pow: 14, acc: .85, lv: 8 },
  Gust: { t: 'Breeze', pow: 9, acc: .95, lv: 1 }, Tailwind: { t: 'Breeze', buff: 'spd', lv: 5 }, Cyclone: { t: 'Breeze', pow: 14, acc: .85, lv: 8 },
  'Pebble Toss': { t: 'Stone', pow: 9, acc: .95, lv: 1 }, Brace: { t: 'Stone', buff: 'def', lv: 5 }, Rockslide: { t: 'Stone', pow: 14, acc: .85, lv: 8 },
  Shimmer: { t: 'Glow', pow: 9, acc: .95, lv: 1 }, Dazzle: { t: 'Glow', debuff: 'acc', lv: 5 }, Starlight: { t: 'Glow', pow: 14, acc: .85, lv: 8 },
};
const TYPE_MOVES = { Leaf: ['Leaf Swipe', 'Soothe', 'Bramble Burst'], Ember: ['Ember Flick', 'Warm Up', 'Cinder Burst'], Tide: ['Bubble Pop', 'Rinse', 'Wave Crash'], Breeze: ['Gust', 'Tailwind', 'Cyclone'], Stone: ['Pebble Toss', 'Brace', 'Rockslide'], Glow: ['Shimmer', 'Dazzle', 'Starlight'] };
const movesOf = p => ['Bump', ...TYPE_MOVES[SP[p.sp].type].filter(m => MOVES[m].lv <= p.lv)];

const B = { on: false };
function battle(opts) {
  return new Promise(res => {
    const s = G.s;
    Object.assign(B, { on: true, res, trainer: opts.trainer || null, legend: !!opts.legend, berry: false, t: 0, shake: { me: 0, foe: 0 }, orb: 0, ended: false, next: null, refocus: false });
    B.foes = opts.trainer ? opts.trainer.team.map(([sp, lv]) => mkPal(sp, lv)) : [opts.wild];
    B.fi = 0; B.foe = B.foes[0]; B.me = s.party.find(p => p.hp > 0);
    B.mm = { atk: 1, def: 1, spd: 1, acc: 1 }; B.fm = { atk: 1, def: 1, spd: 1, acc: 1 };
    seen(B.foe.sp);
    const el = $('battle'); el.hidden = false; el.classList.toggle('night', G.def.outdoor && phase() === 'night' || G.mode === 'meadow' && !!G.def.dark);
    el.innerHTML = `<div class="b-row"><div class="b-card" id="foe-card"></div><canvas id="foe-cv" aria-hidden="true" width="200" height="150"></canvas></div>
      <div class="b-row"><canvas id="me-cv" aria-hidden="true" width="200" height="150"></canvas><div class="b-card" id="me-card"></div></div>
      <div class="b-msg" id="b-msg"></div><div class="b-acts" id="b-acts"></div>`;
    $('b-msg').onclick = () => { if (B.next) { const n = B.next; B.next = null; n(); } };
    cards();
    (async () => {
      await bsay(B.trainer ? `${B.trainer.name} wants a friendly match!` : B.legend ? 'The legendary Aurorel shimmers before you!' : `A wild ${B.foe.sp} appeared!`);
      if (B.trainer) await bsay(`${B.trainer.name} sends out ${B.foe.sp}!`);
      await bsay(`Go, ${B.me.sp}!`);
      mainMenu();
    })();
  });
}
function bsay(text, ms = 1100) {
  $('b-msg').textContent = text; say(text);
  const n = session;
  return new Promise(r => { let done = false; const fin = () => { if (!done && n === session) { done = true; r(); } }; B.next = fin; setTimeout(fin, ms); });
}
function hpBar(p) { const st = stats(p), pc = clamp(p.hp / st.max, 0, 1); return `<div class="hp" role="img" aria-label="Energy ${Math.ceil(pc * 100)}%"><i class="${pc < .25 ? 'low' : pc < .5 ? 'mid' : ''}" style="width:${pc * 100}%"></i></div>`; }
function chip(t) { return `<span class="chip" style="background:${TYPE_COL[t]}">${t}</span>`; }
function cards() {
  const f = B.foe, m = B.me;
  $('foe-card').innerHTML = `<b>${f.sp}</b> <small>Lv ${f.lv}</small>${chip(SP[f.sp].type)}${G.s.caught.includes(f.sp) ? ' <small>★</small>' : ''}${hpBar(f)}`;
  $('me-card').innerHTML = `<b>${m.sp}</b> <small>Lv ${m.lv}</small>${chip(SP[m.sp].type)}${hpBar(m)}<small>${Math.ceil(m.hp)}/${stats(m).max}</small><div class="xp"><i style="width:${(m.xp / xpNeed(m.lv)) * 100}%"></i></div>`;
}
function acts(list) {
  const box = $('b-acts'); box.innerHTML = '';
  for (const a of list) {
    const b = document.createElement('button'); b.innerHTML = a.label + (a.sub ? `<small>${a.sub}</small>` : '');
    if (a.alt) b.className = 'alt'; b.disabled = !!a.disabled; b.onclick = e => { if (B.busy) return; if (!e.detail && document.activeElement === b) B.refocus = true; a.fn(); }; box.append(b);
  }
  // the pressed button is gone, so give keyboard and screen-reader focus to its replacement
  const first = B.refocus && [...box.children].find(b => !b.disabled);
  if (first) { B.refocus = false; first.focus(); }
}
function mainMenu() {
  B.busy = false;
  if (!B.on) return;
  say($('b-msg').textContent = `What will ${B.me.sp} do?`);
  const s = G.s;
  acts([
    { label: 'Play', sub: 'choose a move', fn: moveMenu },
    { label: 'Befriend', sub: B.trainer ? 'trainer’s Pal' : `${s.items.orb} orbs${B.berry ? ' · 🍓' : ''}`, fn: () => turn({ kind: 'orb' }), disabled: !!B.trainer || !s.items.orb },
    { label: 'Bag', sub: `🍓${s.items.berry} · 🧃${s.items.tonic}`, fn: bagMenu, alt: 1 },
    { label: 'Swap', sub: 'change Pal', fn: () => swapMenu(false), alt: 1, disabled: s.party.filter(p => p.hp > 0).length < 2 },
    { label: B.trainer ? 'Forfeit' : 'Leave', sub: B.trainer ? 'end match' : 'walk away', fn: () => turn({ kind: 'run' }), alt: 1 },
  ]);
}
function moveMenu() {
  acts([...movesOf(B.me).map(m => { const mv = MOVES[m]; return { label: m, sub: mv.pow ? `${mv.t} · power ${mv.pow}` : `${mv.t} · ${mv.heal ? 'heal' : mv.buff ? mv.buff + ' up' : 'lower accuracy'}`, fn: () => turn({ kind: 'move', m }) }; }), { label: 'Back', fn: mainMenu, alt: 1 }]);
}
function bagMenu() {
  const s = G.s;
  acts([
    { label: 'Tonic', sub: `+20 energy · ${s.items.tonic} left`, disabled: !s.items.tonic || B.me.hp >= stats(B.me).max, fn: () => turn({ kind: 'item', it: 'tonic' }) },
    { label: 'Berry', sub: B.trainer ? 'for wild Pals' : `orb boost · ${s.items.berry} left`, disabled: !s.items.berry || !!B.trainer || B.berry, fn: () => turn({ kind: 'item', it: 'berry' }) },
    { label: 'Back', fn: mainMenu, alt: 1 },
  ]);
}
function swapMenu(forced) {
  const list = G.s.party.map((p, i) => ({ label: p.sp, sub: `Lv ${p.lv} · ${Math.ceil(p.hp)}/${stats(p).max}`, disabled: p.hp <= 0 || p === B.me, fn: () => forced ? forcedSwap(i) : turn({ kind: 'swap', i }) }));
  if (!forced) list.push({ label: 'Back', fn: mainMenu, alt: 1 });
  acts(list);
}
async function forcedSwap(i) { B.busy = true; B.me = G.s.party[i]; B.mm = { atk: 1, def: 1, spd: 1, acc: 1 }; cards(); await bsay(`Go, ${B.me.sp}!`); mainMenu(); }
function pickFoeMove() {
  const ms = movesOf(B.foe), foeHurt = B.foe.hp < stats(B.foe).max * .45;
  const scored = ms.map(m => { const mv = MOVES[m]; let sc = mv.pow ? mv.pow * eff(mv.t, SP[B.me.sp].type) : (mv.heal ? (foeHurt ? 14 : 1) : 6); return [m, sc * rand(.7, 1.3)]; });
  scored.sort((a, b) => b[1] - a[1]); return scored[0][0];
}
async function turn(a) {
  if (B.busy) return; B.busy = true; acts([]);
  const s = G.s;
  if (a.kind === 'run') {
    if (B.trainer) { await bsay('You thank them for the match and step back.'); return finish('lost', true); }
    if (Math.random() < .92 || B.legend) { await bsay('You give the Pal some space and walk away.'); return finish('ran'); }
    await bsay(`${B.foe.sp} is curious and follows you!`);
  } else if (a.kind === 'orb') {
    if (await throwOrb()) return finish('caught');
  } else if (a.kind === 'item') {
    s.items[a.it]--;
    if (a.it === 'tonic') { B.me.hp = Math.min(stats(B.me).max, B.me.hp + 20); SFX.heal(); cards(); await bsay(`${B.me.sp} sips the tonic. Energy restored!`); }
    else { B.berry = true; await bsay(`You offer a berry. ${B.foe.sp} looks interested…`); }
  } else if (a.kind === 'swap') {
    B.me = s.party[a.i]; B.mm = { atk: 1, def: 1, spd: 1, acc: 1 }; cards(); await bsay(`Come back! Go, ${B.me.sp}!`);
  }
  const fm = pickFoeMove();
  if (a.kind === 'move') {
    const meFirst = stats(B.me).spd * B.mm.spd >= stats(B.foe).spd * B.fm.spd;
    const order = meFirst ? [['me', a.m], ['foe', fm]] : [['foe', fm], ['me', a.m]];
    for (const [who, m] of order) { await useMove(who, m); if (await afterHit()) return; }
  } else { await useMove('foe', fm); if (await afterHit()) return; }
  mainMenu();
}
async function useMove(side, name) {
  const me = side === 'me', a = me ? B.me : B.foe, d = me ? B.foe : B.me, am = me ? B.mm : B.fm, dm = me ? B.fm : B.mm;
  const mv = MOVES[name], who = me ? a.sp : (B.trainer ? `${B.trainer.name.split(' ').pop()}'s ${a.sp}` : `Wild ${a.sp}`);
  await bsay(`${who} used ${name}!`, 900);
  if (mv.heal) { a.hp = Math.min(stats(a).max, a.hp + Math.round(stats(a).max * mv.heal)); SFX.heal(); cards(); return bsay(`${a.sp} feels refreshed.`, 900); }
  if (mv.buff) { am[mv.buff] = Math.min(2, am[mv.buff] + .25); return bsay(`${a.sp}’s ${({ atk: 'power', def: 'toughness', spd: 'speed' })[mv.buff]} rose!`, 900); }
  if (mv.debuff) { dm.acc = Math.max(.55, dm.acc - .15); return bsay(`${d.sp} is dazzled by the sparkles!`, 900); }
  if (Math.random() > mv.acc * am.acc) return bsay('It missed!', 900);
  const sa = stats(a), sd = stats(d), e = eff(mv.t, SP[d.sp].type), stab = mv.t === SP[a.sp].type ? 1.15 : 1;
  const gentle = !me && !B.trainer && !B.legend ? .7 : 1; // wild Pals play softly
  const dmg = Math.max(1, Math.round(mv.pow * (sa.atk * am.atk) / (sd.def * dm.def) * (.7 + a.lv * .06) * e * stab * gentle * rand(.88, 1)));
  d.hp = Math.max(0, d.hp - dmg); B.shake[me ? 'foe' : 'me'] = .45; SFX.hit(); cards();
  if (e > 1) await bsay('It’s super effective!', 900); else if (e < 1) await bsay('It’s not very effective…', 900);
}
async function afterHit() {
  if (B.foe.hp <= 0) {
    await bsay(B.trainer || B.legend ? `${B.foe.sp} is too tired to continue!` : `${B.foe.sp} is too tired to play. It wanders off happily.`);
    const gain = Math.round(B.foe.lv * 7 * (B.trainer ? 1.4 : 1));
    await giveXP(B.me, gain, false);
    for (const p of G.s.party) if (p !== B.me && p.hp > 0) await giveXP(p, Math.round(gain * .4), true);
    if (!B.trainer) G.s.acorns += randi(2, 4);
    if (B.trainer && B.fi < B.foes.length - 1) {
      B.fi++; B.foe = B.foes[B.fi]; seen(B.foe.sp); B.fm = { atk: 1, def: 1, spd: 1, acc: 1 }; cards();
      await bsay(`${B.trainer.name} sends out ${B.foe.sp}!`); mainMenu(); return true;
    }
    finish(B.trainer ? 'won' : 'won'); return true;
  }
  if (B.me.hp <= 0) {
    await bsay(`${B.me.sp} is too tired to continue!`);
    if (G.s.party.some(p => p.hp > 0)) { say($('b-msg').textContent = 'Choose your next Pal.'); swapMenu(true); B.busy = false; return true; }
    await bsay('All your Pals need a rest…'); finish('lost'); return true;
  }
  return false;
}
async function giveXP(p, n, quiet) {
  p.xp += n;
  while (p.xp >= xpNeed(p.lv) && p.lv < 30) {
    p.xp -= xpNeed(p.lv); const before = stats(p).max; p.lv++; p.hp += stats(p).max - before;
    if (!quiet) { SFX.pick(); cards(); await bsay(`${p.sp} grew to level ${p.lv}!`); const nm = TYPE_MOVES[SP[p.sp].type].find(m => MOVES[m].lv === p.lv); if (nm) await bsay(`${p.sp} learned ${nm}!`); }
  }
  if (!quiet) cards();
}
async function throwOrb() {
  const s = G.s;
  s.items.orb--; const st = stats(B.foe);
  const base = [.62, .46, .3, .2][SP[B.foe.sp].rare];
  const top = Math.max(...s.party.map(p => p.lv));
  let ch = base * (1.3 - B.foe.hp / st.max) * (B.berry ? 1.6 : 1) * (B.foe.lv > top + 3 ? .7 : 1);
  ch = clamp(ch, .06, .95);
  const ok = Math.random() < ch, wiggles = ok ? 3 : randi(1, 2);
  await bsay('You toss a friendship orb…', 700);
  for (let i = 0; i < wiggles; i++) { B.orb = 1; SFX.blip(); await sleep(520); }
  B.orb = 0; B.berry = false;
  if (!ok) { await bsay(['Almost! It hopped back out.', 'So close! It wants to play a little more.', 'It peeks out of the orb… not yet!'][randi(0, 2)]); return false; }
  SFX.win(); caught(B.foe.sp);
  const p = B.foe; p.xp = 0;
  if (s.party.length < 4) { s.party.push(p); saveNow(); await bsay(`${p.sp} wants to be friends! It joined your team.`); }
  else { s.pen.push(p); saveNow(); await bsay(`${p.sp} wants to be friends! It went to the Meadow Pen.`); }
  if (caughtN() === 16) await bsay('Your field journal is complete!');
  return true;
}
async function finish(result, forfeit) {
  B.on = false; $('battle').hidden = true; B.next = null;
  const s = G.s;
  if (result === 'won' && B.trainer) s.wins = (s.wins || 0) + 1;
  if (result === 'lost' && !forfeit) {
    healAll();
    await travel('station_in', 4, 4, 'up', true);
    await talk([['Ranger Fern', 'There you are! Your Pals gave it their all. They’re rested now — try again when you’re ready.']]);
  }
  for (const p of [...s.party]) {
    const evo = SP[p.sp].evo;
    if (evo && p.lv >= evo[1]) {
      const from = p.sp; await talk([`What’s this? ${from} is glowing…`]);
      const before = stats(p).max; p.sp = evo[0]; p.hp += stats(p).max - before; caught(p.sp); SFX.win();
      await talk([`✦ ${from} grew into ${p.sp}!`]);
    }
  }
  updateHud(); saveNow();
  B.res(result);
}

/* ---------------------------------------------------------------- movement */
function canEnter(x, y, quiet) {
  const ch = tileAt(x, y);
  if (ch === null) return false;
  if (ch === 'o') { if (G.mode === 'meadow' && hasType('Tide')) return true; if (!quiet) note('The stream is too wide to cross. A Tide Pal could grow lily pads here!'); return false; }
  if (SOLID.has(ch)) return false;
  const e = entAt(x, y); if (e && e.solid) return false;
  if (G.mode === 'meadow' && ch === '"' && !G.s.party.length) { if (!quiet) note('Wild Pals live in the tall grass! Ranger Fern, inside the station, gives every trainee a partner.'); return false; }
  return true;
}
let noteCool = 0;
function note(text) { if (noteCool > 0) return; noteCool = 1.5; talk([text]); }
function tryStep(d) {
  G.dir = d; const [dx, dy] = DIRS[d], nx = G.px + dx, ny = G.py + dy;
  const w = G.def.warps.find(w => w.x === nx && w.y === ny);
  if (w && w.need && !w.need()) { G.path = []; note(w.deny); return; }
  const e = entAt(nx, ny);
  if (e && e.kind === 'crate') {
    const cx = nx + dx, cy = ny + dy, ch = tileAt(cx, cy);
    if (ch && !SOLID.has(ch) && ch !== 'e' && !entAt(cx, cy) && !(cx === G.px && cy === G.py) && !(cx === 19 && cy < 7)) /* never seal the cave's only way out */ { e.x = cx; e.y = cy; SFX.bump(); G.moving = { fx: G.px, fy: G.py, tx: nx, ty: ny, t: 0 }; }
    else { SFX.bump(); G.path = []; }
    return;
  }
  if (!canEnter(nx, ny)) { G.path = []; return; }
  G.moving = { fx: G.px, fy: G.py, tx: nx, ty: ny, t: 0 };
}
async function afterStep() {
  const s = G.s;
  G.prev = { x: G.moving ? G.moving.fx : G.px, y: G.moving ? G.moving.fy : G.py };
  s.x = G.px; s.y = G.py; s.dir = G.dir;
  if (G.mode === 'meadow') {
    s.steps++;
    if (s.steps % 3 === 0) for (const p of s.party) if (p.hp > 0) p.hp = Math.min(stats(p).max, p.hp + 1); // Pals perk up as you walk
  }
  const pk = G.ents.find(e => e.kind === 'pickup' && e.x === G.px && e.y === G.py);
  if (pk) { const text = pk.take(); SFX.pick(); refreshEnts(); toast('✦ ' + text, 2800); updateHud(); saveNow(); }
  const w = G.def.warps.find(w => w.x === G.px && w.y === G.py);
  if (w) { SFX.door(); await travel(w.to, w.tx, w.ty, w.dir); return; }
  if (G.mode === 'meadow' && G.map.id === 'burrow') s.f.burrow = 1;
  if (G.mode === 'meadow' && tileAt(G.px, G.py) === '"' && s.party.some(p => p.hp > 0)) {
    G.grace = (G.grace || 0) - 1;
    if (G.grace <= 0 && Math.random() < .14) { G.grace = 3; G.path = []; await wildEncounter(); }
  }
  if (++G.saveTick % 4 === 0) saveNow();
}
async function wildEncounter() {
  const table = ENC[G.map.id]; if (!table) return;
  const night = phase() === 'night' || G.map.id === 'burrow';
  const opts = table.filter(r => !r[4] || (r[4] === 'night' && night));
  const total = opts.reduce((a, r) => a + r[1], 0); let roll = Math.random() * total, pickR = opts[0];
  for (const r of opts) { roll -= r[1]; if (roll <= 0) { pickR = r; break; } }
  G.lock++; G.flash = reducedMotion.matches ? 0 : 1; SFX.hit(); await sleep(450);
  await battle({ wild: mkPal(pickR[0], randi(pickR[2], pickR[3])) });
  G.lock--;
}
async function travel(to, x, y, dir, instant) {
  G.lock++; G.fade = .01; G.path = [];
  if (!instant) await sleep(180);
  loadMap(to, x, y, dir);
  G.lock--;
}
function loadMap(id, x, y, dir) {
  const defs = G.mode === 'island' ? ISLAND : MEADOW;
  G.def = defs[id];
  if (!G.cache[G.mode + id]) {
    const tiles = G.def.build();
    const m = { id, w: tiles[0].length, h: tiles.length, tiles, ground: G.def.ground, roof: G.def.roof };
    G.cache[G.mode + id] = { map: m, base: renderBase(m) };
  }
  G.map = G.cache[G.mode + id].map; G.base = G.cache[G.mode + id].base;
  G.ents = []; G.ents = entsFor();
  G.px = x; G.py = y; G.dir = dir || G.dir; G.moving = null; G.prev = { x, y }; G.path = [];
  Object.assign(G.s, { map: id, x, y, dir: G.dir });
  if (G.def.onEnter) G.def.onEnter();
  const sec = G.mode === 'island' && sectionOf(id);
  areaBanner(sec ? `${G.def.name} · ${sec.done}/${sec.total}` : G.def.name); updateHud(); saveNow();
}

/* ---------------------------------------------------------------- input */
const keyDir = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const held = [];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
addEventListener('keydown', e => {
  if (!G.mode || $('confirm').open) return;
  if ($('sheet').open) { if (e.code === 'Escape' || e.code === 'KeyM') { $('sheet').close(); e.preventDefault(); } return; }
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input,select,textarea,button,a,[contenteditable]')) return;
  const d = keyDir[e.code];
  if (DLG.active && DLG.cur && DLG.cur.choices && d && DLG.shown >= DLG.cur.text.length) {
    e.preventDefault(); const n = DLG.cur.choices.length; DLG.sel = (DLG.sel + (d === 'up' || d === 'left' ? n - 1 : 1)) % n;
    [...$('dlg-choices').children].forEach((b, i) => b.classList.toggle('sel', i === DLG.sel)); return;
  }
  if (B.on && /^Digit[1-6]$/.test(e.code)) { const b = $('b-acts').children[+e.code.slice(5) - 1]; if (b && !b.disabled) b.click(); return; }
  if (d) { e.preventDefault(); if (!held.includes(d)) held.push(d); G.path = []; }
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) pressA(); }
  if ((e.code === 'KeyM' || e.code === 'Escape') && !e.repeat && !busy()) { e.preventDefault(); openSheet(); }
});
addEventListener('keyup', e => { const d = keyDir[e.code]; if (d) { const i = held.indexOf(d); if (i >= 0) held.splice(i, 1); } });
function releaseAll() { held.length = 0; document.querySelectorAll('.dpad button').forEach(b => b.classList.remove('on')); }
addEventListener('blur', releaseAll);
document.querySelectorAll('.dpad button').forEach(b => {
  const d = b.dataset.dir;
  const on = e => { e.preventDefault(); b.classList.add('on'); G.path = []; if (!held.includes(d)) held.push(d); if (DLG.active) keyDispatch(d); };
  const off = () => { b.classList.remove('on'); const i = held.indexOf(d); if (i >= 0) held.splice(i, 1); };
  b.addEventListener('pointerdown', on); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, off));
  onKeyClick(b, () => { if (DLG.active) keyDispatch(d); else if (!busy() && !G.moving) { G.path = []; tryStep(d); } });
});
// Keyboards and screen readers press a button with a click and no pointer event (detail 0).
function onKeyClick(b, fn) { b.addEventListener('click', e => { if (!e.detail) fn(); }); }
function keyDispatch(d) { if (DLG.cur && DLG.cur.choices) { const n = DLG.cur.choices.length; DLG.sel = (DLG.sel + (d === 'up' || d === 'left' ? n - 1 : 1)) % n; [...$('dlg-choices').children].forEach((b, i) => b.classList.toggle('sel', i === DLG.sel)); } }
$('btn-a').addEventListener('pointerdown', e => { e.preventDefault(); pressA(); });
$('btn-b').addEventListener('pointerdown', e => { e.preventDefault(); if (!busy()) openSheet(); });
onKeyClick($('btn-a'), pressA);
onKeyClick($('btn-b'), () => { if (!busy()) openSheet(); });
$('menu-btn').onclick = () => { if (!busy()) openSheet(); };
function pressA() {
  if (DLG.active) { dlgAdvance(); return; }
  if (B.on) { if (B.next) { const n = B.next; B.next = null; n(); } return; }
  interact();
}
async function interact() {
  if (busy() || G.moving) return;
  const [dx, dy] = DIRS[G.dir]; let x = G.px + dx, y = G.py + dy;
  let e = entAt(x, y);
  if (!e && tileAt(x, y) === 'x') e = entAt(x + dx, y + dy);
  if (!e || !e.act) {
    const ch = tileAt(x, y);
    if (ch === '~' || ch === 'o') note(G.mode === 'island' ? 'The water is clear and cold. Little fish dart away.' : 'Ripples spread across the water.');
    return;
  }
  if (e.kind === 'npc') e.dir = OPP[G.dir];
  G.lock++;
  try { await e.act(e); } finally { G.lock--; }
  refreshEnts(); updateHud(); saveNow();
}
cv.addEventListener('pointerdown', e => {
  if (busy() || !G.map) return;
  const r = cv.getBoundingClientRect(), sx = (e.clientX - r.left) * cv.width / r.width, sy = (e.clientY - r.top) * cv.height / r.height;
  const tx = Math.floor((sx + G.cam.x) / T), ty = Math.floor((sy + G.cam.y) / T);
  if (!G.moving && Math.abs(tx - G.px) + Math.abs(ty - G.py) === 1) {
    const d = Object.keys(DIRS).find(k => DIRS[k][0] === tx - G.px && DIRS[k][1] === ty - G.py);
    const ent = entAt(tx, ty);
    if (ent && ent.act) { G.dir = d; interact(); return; }
  }
  const p = findPath(tx, ty); if (p) G.path = p;
});
function findPath(tx, ty) {
  const sx = G.moving ? G.moving.tx : G.px, sy = G.moving ? G.moving.ty : G.py; // mid-step, plan from where the step ends
  if (tx === sx && ty === sy) return null;
  const key = (x, y) => y * 1000 + x, prev = new Map([[key(sx, sy), null]]), q = [[sx, sy]];
  const target = entAt(tx, ty);
  while (q.length && prev.size < 1500) {
    const [x, y] = q.shift();
    for (const d of ['up', 'down', 'left', 'right']) {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1], k = key(nx, ny);
      if (prev.has(k)) continue;
      const goal = nx === tx && ny === ty;
      if (goal && target && target.solid) { prev.set(k, [x, y, d]); return unwind(prev, key, x, y).concat([d]); }
      if (!canEnter(nx, ny, true) || (G.def.warps.some(w => w.x === nx && w.y === ny) && !goal)) continue;
      prev.set(k, [x, y, d]);
      if (goal) return unwind(prev, key, nx, ny);
      q.push([nx, ny]);
    }
  }
  return null;
}
function unwind(prev, key, x, y) { const out = []; let c = prev.get(key(x, y)); while (c) { out.unshift(c[2]); c = prev.get(key(c[0], c[1])); } return out; }

/* ---------------------------------------------------------------- loop */
function update(dt) {
  noteCool = Math.max(0, noteCool - dt);
  if (G.fade > 0) G.fade = Math.max(0, G.fade - dt * 2.4);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2);
  for (const k in G.chimeGlow) G.chimeGlow[k] = Math.max(0, G.chimeGlow[k] - dt);
  if (G.cut) G.cut.t += dt;
  if (G.moving) {
    G.moving.t += dt / .18; G.frame = G.moving.t < .5 ? 1 : 2;
    if (G.moving.t >= 1) { G.px = G.moving.tx; G.py = G.moving.ty; afterStep(); G.moving = null; G.frame = 0; }
  }
  if (!G.moving && !busy()) {
    const want = held.length ? held[held.length - 1] : null;
    if (want) tryStep(want);
    else if (G.path.length) {
      const d = G.path.shift(); const [dx, dy] = DIRS[d], tx = G.px + dx, ty = G.py + dy, t = entAt(tx, ty);
      if (!G.path.length && t && t.solid) { G.dir = d; if (t.act) interact(); } else tryStep(d);
    }
  }
}
function camera() {
  const mx = G.map.w * T, my = G.map.h * T;
  let x = G.px, y = G.py;
  if (G.moving) { x = G.moving.fx + (G.moving.tx - G.moving.fx) * G.moving.t; y = G.moving.fy + (G.moving.ty - G.moving.fy) * G.moving.t; }
  const px = x * T + T / 2, py = y * T + T / 2;
  G.cam.x = mx <= CW ? (mx - CW) / 2 : clamp(px - CW / 2, 0, mx - CW);
  G.cam.y = my <= CH ? (my - CH) / 2 : clamp(py - CH / 2, 0, my - CH);
  return { x, y };
}
function render() {
  const pos = camera(), cx = Math.round(G.cam.x), cy = Math.round(G.cam.y), t = G.t, m = G.map;
  g.fillStyle = G.mode === 'island' && !G.def.indoor ? '#5db1d6' : '#1f2a2a'; g.fillRect(0, 0, CW, CH);
  g.drawImage(G.base, -cx, -cy);
  const x0 = Math.max(0, Math.floor(cx / T)), y0 = Math.max(0, Math.floor(cy / T)), x1 = Math.min(m.w - 1, x0 + Math.ceil(CW / T) + 1), y1 = Math.min(m.h - 1, y0 + Math.ceil(CH / T) + 1);
  // animated water and tall grass
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const ch = m.tiles[y][x], px = x * T - cx, py = y * T - cy;
    if (ch === '~') {
      g.fillStyle = 'rgba(255,255,255,.35)';
      const o = (t * 14 + hash(x, y) * 48) % 48;
      g.fillRect(px + o - 10, py + 12 + hash(x, y, 1) * 8, 12, 2); g.fillRect(px + ((o + 24) % 48) - 8, py + 32 + hash(x, y, 2) * 6, 9, 2);
    } else if (ch === '"') grassBlades(px, py, x, y, t, m.ground === 'cave');
  }
  // sprites, sorted by y
  const list = G.ents.map(e => ({ y: e.y + (e.h || 1) - 1, e }));
  if (G.mode === 'meadow' && G.s.party.length && !G.def.indoor) {
    const lead = G.s.party.find(p => p.hp > 0) || G.s.party[0];
    let fx = G.prev.x, fy = G.prev.y;
    if (G.moving) { fx = G.prev.x + (G.moving.fx - G.prev.x) * G.moving.t; fy = G.prev.y + (G.moving.fy - G.prev.y) * G.moving.t; }
    if (!(fx === pos.x && fy === pos.y)) list.push({ y: fy - .01, pal: lead, x: fx, fy });
  }
  list.push({ y: pos.y, hero: 1 });
  list.sort((a, b) => a.y - b.y);
  for (const it of list) {
    if (it.hero) {
      const L = Object.assign({}, G.mode === 'meadow' ? LOOK.ranger : LOOK.hero, G.mode === 'island' && G.s.f.crown ? { crown: 1 } : {});
      drawPerson(pos.x * T - cx, pos.y * T - cy, G.dir, G.moving ? G.frame : 0, L);
      if (tileAt(G.px, G.py) === '"' && !G.moving) grassBlades(G.px * T - cx, G.py * T - cy + 18, G.px, G.py, t, m.ground === 'cave', true);
    } else if (it.pal) paintPal(g, it.pal.sp, it.x * T - cx + 24, it.fy * T - cy + 26, .78, t, { flip: G.dir === 'right' });
    else drawEnt(it.e, it.e.x * T - cx, it.e.y * T - cy, t);
  }
  // lighting
  const night = G.mode === 'meadow' && G.def.outdoor ? phase() : 'day';
  if (G.def.dark) lighting(pos, cx, cy, G.mode === 'island' ? 3.6 : (hasType('Ember') ? 3.2 : 1.3), .93);
  else if (night === 'night' || (G.def.dim && night !== 'day')) lighting(pos, cx, cy, 3.4, .5, '#101a3a');
  else if (night === 'dusk' || G.def.dim) { g.fillStyle = 'rgba(255,140,90,.12)'; g.fillRect(0, 0, CW, CH); }
  if (G.def.tint) { g.fillStyle = G.def.tint; g.fillRect(0, 0, CW, CH); }
  if (G.cut && G.cut.kind === 'beam') beam(cx, cy, t);
  if (G.cut && G.cut.kind === 'festival') festival(t);
  if (G.flash > 0) { g.fillStyle = `rgba(255,255,255,${G.flash})`; g.fillRect(0, 0, CW, CH); }
  if (G.fade > 0) { g.fillStyle = `rgba(20,30,28,${G.fade})`; g.fillRect(0, 0, CW, CH); }
}
function grassBlades(px, py, x, y, t, cave, front) {
  for (let i = 0; i < (front ? 5 : 6); i++) {
    const bx = px + 3 + hash(x, y, i + 50) * 40, by = py + 10 + hash(x, y, i + 60) * (front ? 10 : 30), sway = Math.sin(t * 2.2 + x * .7 + i) * 2.5;
    g.fillStyle = cave ? (i % 2 ? '#4fc3a1' : '#6fe0bd') : (i % 2 ? '#4c9a4e' : '#6fbf63');
    g.beginPath(); g.moveTo(bx, by + 14); g.lineTo(bx + 3 + sway, by); g.lineTo(bx + 7, by + 14); g.fill();
  }
}
let lightCv = null;
function lighting(pos, cx, cy, r, alpha, col = '#06070c') {
  lightCv = lightCv || document.createElement('canvas');
  if (lightCv.width !== CW) { lightCv.width = CW; lightCv.height = CH; }
  const l = lightCv.getContext('2d');
  l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, CW, CH); l.globalAlpha = alpha; l.fillStyle = col; l.fillRect(0, 0, CW, CH); l.globalAlpha = 1;
  l.globalCompositeOperation = 'destination-out';
  const hole = (x, y, rad) => { const gr = l.createRadialGradient(x, y, rad * .25, x, y, rad); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); l.fillStyle = gr; l.beginPath(); l.arc(x, y, rad, 0, 7); l.fill(); };
  hole(pos.x * T - cx + 24, pos.y * T - cy + 24, r * T * (1 + Math.sin(G.t * 3) * .02));
  for (const e of G.ents) if (e.kind === 'crystal' || e.kind === 'pickup' && e.icon === 'shard') hole(e.x * T - cx + 24, e.y * T - cy + 24, T * 1.4);
  if (G.mode === 'island' && G.s.f.won) for (const e of G.ents) if (e.kind === 'lighthouse') hole(e.x * T - cx + 72, e.y * T - cy - 10, T * 2.5);
  g.drawImage(lightCv, 0, 0);
}
function festival(t) {
  const c = G.cut; g.fillStyle = `rgba(10,14,40,${Math.min(.6, c.t * .35)})`; g.fillRect(0, 0, CW, CH);
  for (const l of c.lanterns) {
    const age = c.t - l.d; if (age < 0) continue;
    const x = l.x * CW + Math.sin(age * 1.3 + l.x * 9) * 14, y = CH + 20 - age * 46 * l.s;
    const gr = g.createRadialGradient(x, y, 2, x, y, 22 * l.s); gr.addColorStop(0, 'rgba(255,220,140,.8)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 22 * l.s, 0, 7); g.fill();
    g.fillStyle = '#ffcf7a'; g.fillRect(x - 6 * l.s, y - 8 * l.s, 12 * l.s, 16 * l.s);
  }
  for (let k = 0; k < 3; k++) {
    const ph = (c.t * .7 + k / 3) % 1, bx = (CW * (.2 + .3 * k)) + Math.sin(k * 5) * 40, by = CH * (.22 + .1 * k), col = ['#ff7aa8', '#7ad0ff', '#ffe27a'][k];
    if (ph < .65) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = ph * 110; g.fillStyle = col; g.globalAlpha = 1 - ph / .65; g.fillRect(bx + Math.cos(a) * r, by + Math.sin(a) * r + ph * ph * 30, 3, 3); }
    g.globalAlpha = 1;
  }
}
function beam(cx, cy, t) {
  const lh = G.ents.find(e => e.kind === 'lighthouse');
  g.fillStyle = `rgba(8,16,40,${Math.min(.55, G.cut.t * .3)})`; g.fillRect(0, 0, CW, CH);
  if (!lh) return;
  const ox = lh.x * T - cx + 72, oy = lh.y * T - cy - 14, a = t * 1.3;
  g.save(); g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(ox, oy, 4, ox, oy, 520); gr.addColorStop(0, 'rgba(255,240,170,.75)'); gr.addColorStop(1, 'rgba(255,240,170,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(ox, oy); g.arc(ox, oy, 520, a - .18, a + .18); g.fill();
  g.beginPath(); g.moveTo(ox, oy); g.arc(ox, oy, 520, a + Math.PI - .18, a + Math.PI + .18); g.fill();
  g.restore();
}
function drawEnt(e, px, py, t) {
  if (e.kind === 'npc') { drawPerson(px, py, e.dir, 0, e.look); return; }
  const E = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(px + x, py + y, rx, ry, 0, 0, 7); g.fill(); };
  switch (e.kind) {
    case 'sign': g.fillStyle = '#8a6243'; g.fillRect(px + 21, py + 22, 6, 22); g.fillStyle = '#c99a62'; g.fillRect(px + 8, py + 8, 32, 18); g.fillStyle = '#a77a45'; g.fillRect(px + 12, py + 13, 24, 2); g.fillRect(px + 12, py + 18, 18, 2); break;
    case 'mural': g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(px + 6, py + 38, 38, 6); g.fillStyle = '#9aa0a8'; g.fillRect(px + 6, py + 4, 36, 38); g.fillStyle = '#b8bec6'; g.fillRect(px + 6, py + 4, 36, 5);
      ['#5aaed6', '#f2c94c', '#e86a5a', '#6fbf73'].forEach((c, i) => { g.fillStyle = c; g.fillRect(px + 10 + i * 8, py + 18, 6, 6); }); g.fillStyle = '#7e848c'; g.fillRect(px + 10, py + 30, 28, 2); break;
    case 'chime': { const col = { blue: '#5aaed6', gold: '#f2c94c', red: '#e86a5a', green: '#6fbf73' }[e.color], gl = G.chimeGlow[e.color] || 0;
      E(24, 42, 13, 4, 'rgba(0,0,0,.18)'); g.fillStyle = '#8f949c'; g.fillRect(px + 16, py + 16, 16, 26); g.fillStyle = '#a9aeb6'; g.fillRect(px + 12, py + 10, 24, 7);
      if (gl) E(24, 22, 16 + gl * 6, 16 + gl * 6, col + '66'); E(24, 24, 9, 9, col); E(21, 21, 3, 3, '#ffffff88'); } break;
    case 'pickup': { const b = Math.sin(t * 3 + e.x) * 3;
      E(24, 40, 10, 3, 'rgba(0,0,0,.15)');
      if (e.icon === 'shell') { E(24, 30 + b, 10, 8, '#f6c1cf'); g.strokeStyle = '#d987a0'; g.lineWidth = 2; g.beginPath(); g.arc(px + 24, py + 30 + b, 5, 0, 5); g.stroke(); }
      if (e.icon === 'glass') { g.fillStyle = '#7fd6c8'; g.beginPath(); g.moveTo(px + 24, py + 18 + b); g.lineTo(px + 32, py + 28 + b); g.lineTo(px + 24, py + 38 + b); g.lineTo(px + 16, py + 28 + b); g.fill(); E(21, 25 + b, 2, 2, '#e8fffb'); }
      if (e.icon === 'star') { g.fillStyle = '#e39a52'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5 : 12; g.lineTo(px + 24 + Math.cos(a) * r, py + 28 + b + Math.sin(a) * r); } g.fill(); E(22, 27 + b, 1.5, 1.5, '#5b3e1d'); E(26, 27 + b, 1.5, 1.5, '#5b3e1d'); }
      if (e.icon === 'shard') { E(24, 28 + b, 14, 14, 'rgba(255,240,170,.35)'); g.fillStyle = '#e9f6ff'; g.beginPath(); g.moveTo(px + 24, py + 14 + b); g.lineTo(px + 33, py + 36 + b); g.lineTo(px + 15, py + 36 + b); g.fill(); g.fillStyle = '#b7a6f0'; g.beginPath(); g.moveTo(px + 24, py + 14 + b); g.lineTo(px + 28, py + 36 + b); g.lineTo(px + 24, py + 36 + b); g.fill(); }
      if (Math.sin(t * 4 + e.y) > .6) { g.fillStyle = '#fff'; g.fillRect(px + 34, py + 14, 3, 3); }
    } break;
    case 'crate': g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(px + 5, py + 38, 40, 6); g.fillStyle = '#b07d4b'; g.fillRect(px + 4, py + 6, 40, 36); g.fillStyle = '#8a5f35'; g.fillRect(px + 4, py + 6, 40, 4); g.fillRect(px + 4, py + 38, 40, 4); g.fillRect(px + 4, py + 6, 4, 36); g.fillRect(px + 40, py + 6, 4, 36);
      g.strokeStyle = '#8a5f35'; g.lineWidth = 4; g.beginPath(); g.moveTo(px + 8, py + 10); g.lineTo(px + 40, py + 38); g.moveTo(px + 40, py + 10); g.lineTo(px + 8, py + 38); g.stroke(); break;
    case 'boat': E(24, 30, 22, 10, '#7b5a3a'); E(24, 27, 18, 7, '#a77a4c'); g.fillStyle = '#6b4a2f'; g.fillRect(px + 8, py + 26, 32, 3); g.save(); g.translate(px + 24, py + 28); g.rotate(Math.sin(t) * .1); g.fillStyle = '#c9a26b'; g.fillRect(-26, -2, 52, 3); g.restore(); break;
    case 'fishboat': { const bob = Math.sin(t * 1.5 + e.x) * 2; E(24, 34 + bob, 22, 8, '#c76b5a'); E(24, 31 + bob, 19, 5, '#f4e7cb'); g.fillStyle = '#7b5a3a'; g.fillRect(px + 23, py - 6 + bob, 3, 36); g.fillStyle = '#fff8e8'; g.beginPath(); g.moveTo(px + 26, py - 4 + bob); g.lineTo(px + 42, py + 24 + bob); g.lineTo(px + 26, py + 24 + bob); g.fill(); E(24, -4 + bob, 4, 4, '#ffe9a6'); } break;
    case 'crab': { const cl = Math.sin(t * 5) * 3; E(24, 40, 16, 4, 'rgba(0,0,0,.15)'); E(24, 30, 16, 11, '#e0614e'); E(8, 22 + cl, 7, 6, '#e0614e'); E(40, 22 - cl, 7, 6, '#e0614e'); g.fillStyle = '#c24c3c'; for (let i = 0; i < 3; i++) { g.fillRect(px + 6 + i * 4, py + 36, 3, 7); g.fillRect(px + 34 + i * 4, py + 36, 3, 7); }
      g.fillStyle = '#c24c3c'; g.fillRect(px + 18, py + 12, 3, 9); g.fillRect(px + 27, py + 12, 3, 9); E(19, 11, 4, 4, '#fff'); E(28, 11, 4, 4, '#fff'); E(19, 11, 2, 2, '#222'); E(28, 11, 2, 2, '#222'); g.fillStyle = '#3a2a6b'; g.fillRect(px + 14, py + 4, 20, 4); g.fillRect(px + 18, py - 2, 12, 6); } break;
    case 'rockspot': { const found = G.s.crabs.includes(e.id); E(24, 40, 18, 5, 'rgba(0,0,0,.15)'); E(24, 30, 19, 13, '#9d978d'); E(19, 25, 10, 6, '#b6b0a6'); if (found) { E(38, 38, 5, 4, '#e0614e'); } } break;
    case 'door': break;
    case 'lamps': for (let i = 0; i < 2; i++) { g.fillStyle = '#c9a24a'; g.fillRect(px + 10 + i * 48, py + 4, 14, 18); E(17 + i * 48, 12, 4, 5, Math.sin(t * 3 + i) > 0 ? '#fff1a3' : '#ffe07a'); } break;
    case 'cat': { const tail = Math.sin(t * 2) * 5; E(24, 40, 12, 4, 'rgba(0,0,0,.15)'); E(24, 32, 12, 9, '#e3a25a'); E(17, 22, 9, 8, '#e3a25a'); g.fillStyle = '#e3a25a'; g.beginPath(); g.moveTo(px + 10, py + 18); g.lineTo(px + 12, py + 9); g.lineTo(px + 16, py + 16); g.moveTo(px + 18, py + 16); g.lineTo(px + 22, py + 9); g.lineTo(px + 24, py + 18); g.fill(); g.strokeStyle = '#e3a25a'; g.lineWidth = 4; g.beginPath(); g.moveTo(px + 34, py + 34); g.quadraticCurveTo(px + 44, py + 30, px + 40 + tail, py + 18); g.stroke(); E(14, 21, 1.5, 2, '#2b2b2b'); E(20, 21, 1.5, 2, '#2b2b2b'); } break;
    case 'board': g.fillStyle = '#8a6243'; g.fillRect(px + 6, py + 2, 36, 30); g.fillStyle = '#e9dcbc'; g.fillRect(px + 9, py + 5, 30, 24); g.fillStyle = '#c76b5a'; g.fillRect(px + 12, py + 9, 10, 7); g.fillStyle = '#5aaed6'; g.fillRect(px + 25, py + 12, 11, 9); break;
    case 'crystal': { const p = .7 + Math.sin(t * 2 + e.x) * .3; E(24, 30, 20 * p, 16 * p, 'rgba(120,230,210,.25)'); g.fillStyle = '#7fe3d0'; [[14, 40, 8, 26], [24, 40, 10, 34], [34, 40, 8, 22]].forEach(([x, y, w, h]) => { g.beginPath(); g.moveTo(px + x - w / 2, py + y); g.lineTo(px + x, py + y - h); g.lineTo(px + x + w / 2, py + y); g.fill(); }); } break;
    case 'altar': { const p = .6 + Math.sin(t * 1.5) * .4; E(24, 22, 22 * p, 22 * p, 'rgba(159,227,213,.25)'); g.fillStyle = '#b0b6be'; g.fillRect(px + 10, py + 14, 28, 28); g.fillStyle = '#c9ced5'; g.fillRect(px + 8, py + 10, 32, 6); g.strokeStyle = '#7fd6e8'; g.lineWidth = 2; g.beginPath(); g.arc(px + 24, py + 28, 7, 0, 5.5); g.stroke(); } break;
    case 'owltree': { E(48, 92, 40, 8, 'rgba(0,0,0,.18)'); g.fillStyle = '#7a5a3c'; g.fillRect(px + 30, py + 30, 36, 62); g.fillStyle = '#5e432c'; g.fillRect(px + 40, py + 40, 4, 50);
      E(48, 18, 50, 34, '#3f7d4f'); E(26, 30, 26, 20, '#4e925c'); E(72, 28, 26, 20, '#4e925c'); E(48, 2, 26, 16, '#62a56d');
      E(48, 56, 13, 16, '#3a2a1c'); const blink = Math.sin(t * .8) > .97;
      E(48, 56, 11, 12, '#b98a5a'); E(48, 62, 7, 6, '#e8d2a8'); g.fillStyle = '#b98a5a'; g.beginPath(); g.moveTo(px + 38, py + 46); g.lineTo(px + 40, py + 38); g.lineTo(px + 44, py + 46); g.moveTo(px + 52, py + 46); g.lineTo(px + 56, py + 38); g.lineTo(px + 58, py + 46); g.fill();
      if (blink) { g.fillStyle = '#3a2a1c'; g.fillRect(px + 40, py + 53, 6, 2); g.fillRect(px + 50, py + 53, 6, 2); } else { E(43, 53, 4, 4, '#fff8d8'); E(53, 53, 4, 4, '#fff8d8'); E(43, 53, 2, 2.4, '#222'); E(53, 53, 2, 2.4, '#222'); }
      g.strokeStyle = '#c9a24a'; g.lineWidth = 1.5; g.beginPath(); g.arc(px + 43, py + 53, 5, 0, 7); g.moveTo(px + 58, py + 53); g.arc(px + 53, py + 53, 5, 0, 7); g.stroke(); g.fillStyle = '#e8a33a'; g.beginPath(); g.moveTo(px + 46, py + 58); g.lineTo(px + 50, py + 58); g.lineTo(px + 48, py + 62); g.fill(); } break;
    case 'firefly': for (let i = 0; i < 3; i++) { const a = t * (1 + i * .3) + e.x * 3 + i * 2; const on = Math.sin(t * 3 + i * 2 + e.y) > 0; if (on) { E(24 + Math.cos(a) * 16, 20 + Math.sin(a * 1.3) * 12, 4, 4, 'rgba(255,240,140,.35)'); E(24 + Math.cos(a) * 16, 20 + Math.sin(a * 1.3) * 12, 1.8, 1.8, '#fff6a8'); } } break;
    case 'wreck': { const W5 = 5 * T; E(W5 / 2, 3 * T - 6, W5 / 2, 12, 'rgba(0,0,0,.18)'); g.save(); g.translate(px + W5 / 2, py + 2 * T); g.rotate(-.08);
      g.fillStyle = '#6e4c2f'; g.beginPath(); g.moveTo(-W5 / 2 + 6, -10); g.lineTo(W5 / 2, -24); g.lineTo(W5 / 2 - 24, 40); g.lineTo(-W5 / 2 + 30, 44); g.closePath(); g.fill();
      g.fillStyle = '#8a6243'; for (let i = 0; i < 4; i++) g.fillRect(-W5 / 2 + 22, -6 + i * 12, W5 - 54, 3);
      g.fillStyle = '#3a2a1c'; g.fillRect(-20, 6, 16, 14); g.fillStyle = '#5e432c'; g.fillRect(8, -96, 6, 104);
      g.fillStyle = '#efe6cf'; g.beginPath(); g.moveTo(14, -90); g.lineTo(60, -60); g.lineTo(40, -48); g.lineTo(52, -30); g.lineTo(14, -24); g.fill();
      const hop = Math.abs(Math.sin(t * 2)) * 3; E(11, -100 - hop, 8, 9, '#e8483a'); E(11, -108 - hop, 6, 6, '#e8483a'); E(14, -109 - hop, 2, 2, '#fff'); E(14.5, -109 - hop, 1, 1, '#111');
      g.fillStyle = '#f2c94c'; g.beginPath(); g.moveTo(16, -107 - hop); g.lineTo(22, -105 - hop); g.lineTo(16, -103 - hop); g.fill(); E(6, -97 - hop, 4, 8, '#3a8ad6');
      g.restore(); } break;
    case 'barrel': case 'chest': case 'log': { const open = G.s.pieces.includes(e.id); E(24, 42, 16, 4, 'rgba(0,0,0,.15)');
      if (e.kind === 'barrel') { g.fillStyle = '#9a6a3c'; g.fillRect(px + 10, py + 10, 28, 32); g.fillStyle = '#5e5e66'; g.fillRect(px + 10, py + 16, 28, 3); g.fillRect(px + 10, py + 34, 28, 3); if (open) E(24, 11, 13, 4, '#3a2a1c'); }
      else if (e.kind === 'chest') { g.fillStyle = '#7b5a3a'; g.fillRect(px + 8, py + 20, 32, 22); g.fillStyle = open ? '#3a2a1c' : '#8f6a45'; g.fillRect(px + 8, py + 12, 32, 10); g.fillStyle = '#c9a24a'; g.fillRect(px + 21, py + 22, 6, 6); E(14, 38, 3, 2, '#e8f3f0'); E(34, 26, 2, 2, '#e8f3f0'); }
      else { E(24, 32, 21, 9, '#a07a52'); E(42, 32, 6, 8, '#d9b98a'); E(42, 32, 3, 4, '#a07a52'); }
      if (!open && Math.sin(t * 4 + e.x) > .7) { g.fillStyle = '#fff'; g.fillRect(px + 36, py + 8, 3, 3); } } break;
    case 'digx': { g.strokeStyle = '#d9534f'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(px + 12, py + 14); g.lineTo(px + 36, py + 36); g.moveTo(px + 36, py + 14); g.lineTo(px + 12, py + 36); g.stroke(); g.lineCap = 'butt'; } break;
    case 'pool': { const seen = G.s.crit.includes(e.id); E(24, 30, 21, 14, '#9d978d'); E(24, 29, 16, 10, '#4fa7c9'); E(19, 26, 5, 2, 'rgba(255,255,255,.5)');
      if (!seen && Math.sin(t * 3 + e.x) > .2) E(28 + Math.sin(t * 2) * 4, 31, 3, 2, '#f7b6c8'); if (seen) E(29, 31, 3, 3, { slug: '#9a5ad6', shrimp: '#7fe3f0', hermit: '#e0614e', anemone: '#f2944a', puffling: '#f2d14a', seastar: '#e86a5a' }[e.id]); } break;
    case 'pillar': { const sym = SYMBOLS[G.s.sym[e.i]]; E(24, 42, 14, 5, 'rgba(0,0,0,.18)'); g.fillStyle = '#a9a294'; g.fillRect(px + 12, py + 2, 24, 40); g.fillStyle = '#c4bdae'; g.fillRect(px + 9, py, 30, 6); g.fillRect(px + 9, py + 38, 30, 5);
      g.fillStyle = F().ruinsOpen ? '#f2c94c' : '#4b5560'; g.font = '700 20px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SYMBOL_ICON[sym], px + 24, py + 22); } break;
    case 'ruindoor': { g.fillStyle = '#8f8878'; g.fillRect(px, py, 3 * T, 2 * T); g.fillStyle = '#7a7364'; g.fillRect(px + 70, py, 4, 2 * T);
      g.fillStyle = '#c9c2b0'; g.font = '700 22px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['☀', '★', '☾', '🐚'].forEach((c, i) => g.fillText(c, px + 24 + i * 32, py + 30 + (i % 2) * 34)); } break;
    case 'appletree': { const ripe = APPLES_ON.includes(e.i) && !G.s.apples.includes(e.i); E(24, 44, 18, 6, 'rgba(0,0,0,.15)'); g.fillStyle = '#8a6243'; g.fillRect(px + 20, py + 22, 8, 22);
      E(24, 12, 22, 18, '#5aa25e'); E(14, 16, 12, 10, '#6db86f'); E(33, 17, 11, 10, '#6db86f');
      for (const [ax, ay] of [[14, 10], [30, 6], [24, 20], [36, 18]]) E(ax, ay, 4, 4, ripe ? '#e0473c' : '#b6d77a'); } break;
    case 'windmill': { const cxm = px + 72, base = py + 4 * T - 4; E(72, 4 * T - 4, 50, 9, 'rgba(0,0,0,.18)');
      g.fillStyle = '#e9dcc0'; g.beginPath(); g.moveTo(cxm - 40, base); g.lineTo(cxm - 26, py + 40); g.lineTo(cxm + 26, py + 40); g.lineTo(cxm + 40, base); g.fill();
      g.fillStyle = '#c76b5a'; g.beginPath(); g.moveTo(cxm - 32, py + 42); g.lineTo(cxm, py + 6); g.lineTo(cxm + 32, py + 42); g.fill();
      g.fillStyle = '#7b5a3a'; g.fillRect(cxm - 10, base - 32, 20, 32); g.fillStyle = '#9fd3ea'; g.fillRect(cxm - 7, py + 70, 14, 12);
      const a = F().mill ? t * 1.6 : .35; g.save(); g.translate(cxm, py + 34); g.rotate(a);
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillStyle = '#7b5a3a'; g.fillRect(-2, 0, 4, 62); g.fillStyle = '#fff8ea'; g.fillRect(3, 12, 14, 48); g.strokeStyle = '#c9b48f'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(3, 18 + k * 11); g.lineTo(17, 18 + k * 11); g.stroke(); } }
      g.restore(); E(72, 34, 6, 6, '#5e432c'); } break;
    case 'observatory': { E(72, 3 * T - 4, 52, 9, 'rgba(0,0,0,.18)'); g.fillStyle = '#d6cdb8'; g.fillRect(px + 20, py + 60, 104, 80); g.fillStyle = '#5a9a86'; g.beginPath(); g.arc(px + 72, py + 62, 54, Math.PI, 0); g.fill();
      g.fillStyle = '#3a6f60'; g.fillRect(px + 66, py + 10, 12, 52); g.fillStyle = '#7b5a3a'; g.fillRect(px + 60, py + 104, 24, 36); g.fillStyle = '#9fd3ea'; g.fillRect(px + 30, py + 80, 18, 14); g.fillRect(px + 96, py + 80, 18, 14); } break;
    case 'telescope': { g.strokeStyle = '#6b5a3e'; g.lineWidth = 3; g.beginPath(); g.moveTo(px + 24, py + 26); g.lineTo(px + 14, py + 44); g.moveTo(px + 24, py + 26); g.lineTo(px + 34, py + 44); g.moveTo(px + 24, py + 26); g.lineTo(px + 24, py + 44); g.stroke();
      g.save(); g.translate(px + 24, py + 24); g.rotate(-.6); g.fillStyle = '#c9a24a'; g.fillRect(-16, -5, 32, 10); g.fillStyle = '#8a6c2a'; g.fillRect(12, -6, 6, 12); g.restore(); } break;
    case 'beacon': { E(24, 42, 18, 5, 'rgba(0,0,0,.18)'); g.fillStyle = '#9a9488'; g.fillRect(px + 8, py + 26, 32, 16); g.fillStyle = '#b5afa2'; g.fillRect(px + 6, py + 22, 36, 6); g.fillStyle = '#7b5a3a'; g.fillRect(px + 14, py + 18, 20, 6);
      if (F().signal) { const fl = Math.sin(t * 12) * 3; E(24, 10, 18, 18, 'rgba(255,170,60,.25)'); g.fillStyle = '#f6a33a'; g.beginPath(); g.moveTo(px + 12, py + 22); g.lineTo(px + 24 + fl, py - 8); g.lineTo(px + 36, py + 22); g.fill(); g.fillStyle = '#fde68a'; g.beginPath(); g.moveTo(px + 17, py + 22); g.lineTo(px + 24 - fl, py + 2); g.lineTo(px + 31, py + 22); g.fill(); } } break;
    case 'oven': { g.fillStyle = '#b5563f'; g.fillRect(px + 2, py + 6, 44, 40); g.fillStyle = '#8e3f2d'; for (let i = 0; i < 4; i++) g.fillRect(px + 2, py + 10 + i * 10, 44, 2); g.fillStyle = F().mill ? '#f6a33a' : '#3a2a1c'; g.beginPath(); g.arc(px + 24, py + 36, 12, Math.PI, 0); g.fill(); g.fillRect(px + 12, py + 36, 24, 8); } break;
    case 'garland': { for (let i = 0; i < 12; i++) { const gx = px + i * 24 + 12, gy = py + 6 + Math.sin(i * .9) * 4; g.strokeStyle = '#7b5a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(gx - 12, gy - 4); g.lineTo(gx + 12, gy - 4); g.stroke(); E(gx - px, gy - py + 4, 6, 8, ['#f2c94c', '#e86a5a', '#5aaed6', '#6fbf73'][i % 4]); E(gx - px, gy - py + 4, 3, 4, 'rgba(255,255,220,.7)'); } } break;
    case 'lighthouse': drawLighthouse(px, py, t); break;
  }
}
function drawLighthouse(px, py, t) {
  const f = G.s.f, cx = px + 72, base = py + 5 * T - 2, top = py - 30;
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(cx, base, 60, 10, 0, 0, 7); g.fill();
  const W0 = 92, W1 = 60, H = base - top - 40;
  for (let i = 0; i < 6; i++) {
    const y0 = base - (H * i) / 6, y1 = base - (H * (i + 1)) / 6, w0 = W0 - (W0 - W1) * i / 6, w1 = W0 - (W0 - W1) * (i + 1) / 6;
    g.fillStyle = i % 2 ? '#d9534f' : '#fff8ea';
    g.beginPath(); g.moveTo(cx - w0 / 2, y0); g.lineTo(cx + w0 / 2, y0); g.lineTo(cx + w1 / 2, y1); g.lineTo(cx - w1 / 2, y1); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.moveTo(cx + 10, base); g.lineTo(cx + W0 / 2, base); g.lineTo(cx + W1 / 2, base - H); g.lineTo(cx + 8, base - H); g.fill();
  g.fillStyle = '#5b6b6a'; g.fillRect(cx - 40, top + 36, 80, 8);
  const lit = f.won, glow = lit ? .7 + Math.sin(t * 4) * .2 : 0;
  g.fillStyle = lit ? `rgba(255,236,150,${glow})` : '#9cc4cf'; g.fillRect(cx - 24, top + 8, 48, 28);
  g.strokeStyle = '#456b69'; g.lineWidth = 3; g.strokeRect(cx - 24, top + 8, 48, 28); g.beginPath(); g.moveTo(cx, top + 8); g.lineTo(cx, top + 36); g.stroke();
  if (f.won && !f.lens) { g.strokeStyle = '#ffffffaa'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 18, top + 12); g.lineTo(cx - 6, top + 24); g.lineTo(cx - 12, top + 34); g.stroke(); }
  g.fillStyle = '#456b69'; g.beginPath(); g.moveTo(cx - 30, top + 9); g.lineTo(cx, top - 14); g.lineTo(cx + 30, top + 9); g.fill();
  if (lit) { const gr = g.createRadialGradient(cx, top + 22, 4, cx, top + 22, 70); gr.addColorStop(0, 'rgba(255,240,170,.55)'); gr.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, top + 22, 70, 0, 7); g.fill(); }
  g.fillStyle = '#5a3d27'; g.beginPath(); g.moveTo(cx - 13, base); g.lineTo(cx - 13, base - 30); g.quadraticCurveTo(cx, base - 42, cx + 13, base - 30); g.lineTo(cx + 13, base); g.fill();
  if (G.cut && G.cut.kind === 'glow') { const a = Math.max(0, 1 - G.cut.t / 2.5); g.fillStyle = `rgba(255,240,170,${a * .5})`; g.beginPath(); g.arc(cx, top + 22, 140 * (1 - a) + 30, 0, 7); g.fill(); }
}

/* ---------------------------------------------------------------- battle canvases */
function drawBattle(dt) {
  if (!B.on) return;
  B.t += dt;
  for (const [id, pal, side] of [['foe-cv', B.foe, 'foe'], ['me-cv', B.me, 'me']]) {
    const c = $(id); if (!c) continue; const x = c.getContext('2d');
    x.clearRect(0, 0, 200, 150);
    x.fillStyle = 'rgba(60,110,60,.25)'; x.beginPath(); x.ellipse(100, 128, 76, 16, 0, 0, 7); x.fill();
    B.shake[side] = Math.max(0, B.shake[side] - dt);
    const sh = reducedMotion.matches ? 0 : B.shake[side];
    const orbOffset = reducedMotion.matches ? 0 : Math.sin(B.t * 20) * 8;
    if (side === 'foe' && B.orb) { x.fillStyle = '#f2c94c'; x.beginPath(); x.arc(100 + orbOffset, 100, 22, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(80 + orbOffset, 97, 40, 6); continue; }
    if (pal.hp <= 0 && side === 'foe') x.globalAlpha = .35;
    paintPal(x, pal.sp, 100 + (sh ? Math.sin(B.t * 60) * 6 : 0), 82, 2.6, B.t, { flip: side === 'me', flash: sh > .3 ? .6 : 0, phase: side === 'me' ? 1 : 0 });
    x.globalAlpha = 1;
  }
}

/* ---------------------------------------------------------------- HUD, menu, saving */
function saveNow() { if (!G.mode) return; saved[G.mode] = G.s; writeSave(); }
G.saveTick = 0;
function updateHud() {
  if (!G.mode) return;
  const s = G.s, f = s.f; let h = [];
  if (G.mode === 'island') {
    const o = islandOverall(s), sec = sectionOf(G.map.id);
    h.push(`<b class="pbar"><em>🏝 Island ${o.pct}%</em><i style="width:${o.pct}%"></i></b>`);
    if (sec) h.push(`<b class="pbar small"><em>${sec.name} ${sec.done}/${sec.total}</em><i style="width:${Math.round(sec.done / sec.total * 100)}%"></i></b>`);
    if (f.lantern) h.push('🏮');
  } else {
    h.push(`🌰 ${s.acorns}`, `◎ ${s.items.orb}`, `📖 ${caughtN()}/16`);
    if (G.def.outdoor) h.push(phase() === 'night' ? '🌙 night' : phase() === 'dusk' ? '🌇 dusk' : '☀️ day');
  }
  $('hud').innerHTML = h.map(x => x.startsWith('<b') ? x : `<span>${x}</span>`).join('');
}
function questsIsland() {
  const s = G.s, f = s.f, q = [];
  q.push({ t: 'Chapter 1 · Light the lighthouse', d: f.won ? 'The lamp is lit!' : f.key ? 'Take the brass key to the lighthouse door at Lighthouse Point.' : f.shell ? 'Bring the shimmer shell to Fisher Bo on the dock.' : f.metMira ? 'Find something shiny on the south beach for Fisher Bo.' : 'Talk to Mira in Harbor Village.', done: f.won });
  if (f.won) q.push({ t: 'Chapter 2 · The cracked lens', d: f.lens ? 'The boats are home!' : !f.metTamsin ? 'Talk to Keeper Tamsin at the Point.' : `Shards ${shardCount()}/3 — ${[!f.shardCave && (f.lantern ? 'explore Tide Cave' : `bring Mira sea glass (${s.glass.length}/3) for a lantern`), !f.shardChime && 'solve the chime stones', !f.shardRock && (f.boat ? 'help Captain Pinch on Gull Rock' : 'ask Bo about Gull Rock')].filter(Boolean).join(' · ')}`, done: f.lens });
  if (f.ch3 || f.metWren) q.push({ t: 'Chapter 3 · The silent windmill', d: f.mill ? 'The windmill is turning!' : !f.metWren ? 'Visit Farmer Wren across the east bridge.' : `Gears ${gearCount()}/3 — ${[!f.gearHoot && 'answer Professor Hoot’s riddles (Whisperwood)', !f.gearPell && `trade Baker Pell six apples (${Math.min(6, s.apples.length)}/6)`, !f.gearDig && (s.pieces.length < 3 ? `find map pieces on Shipwreck Beach (${s.pieces.length}/3)` : f.shovel ? 'dig at the X on Shipwreck Beach' : 'borrow a shovel from Fisher Bo')].filter(Boolean).join(' · ')}`, done: f.mill });
  if (f.lens && f.mill) q.push({ t: 'Chapter 4 · The Lantern Festival', d: f.festival ? 'The best night the island has ever had!' : !f.festIntro ? 'Talk to Keeper Tamsin.' : [`${f.drum ? '✓' : '•'} festival drum (Sunken Ruins)`, `${f.skylanterns ? '✓' : '•'} sky lanterns — Mira needs glowcaps (${s.caps.length}/4)`, `${f.signal ? '✓' : '•'} signal fire with Lio (Cloudtop Hill)`, `${s.invites.length >= 8 ? '✓' : '•'} invite everyone (${s.invites.length}/8)`, festivalReady() ? '→ Talk to Tamsin!' : ''].filter(Boolean).join('<br>'), done: f.festival });
  q.push({ t: `Collect · Wooden starfish ${s.star.length}/${STARFISH.length}`, d: f.crown ? 'You wear the Starfish Crown!' : 'Hidden all over the island — even indoors. Show Tamsin when you have them all.', done: f.crown });
  q.push({ t: `Collect · Tide-pool critters ${s.crit.length}/6`, d: f.spyglass ? 'Hoot gave you his spyglass!' : 'Peek into tide pools, then report to Professor Hoot.', done: f.spyglass });
  return q;
}
function questsMeadow() {
  const s = G.s, f = s.f, q = [];
  q.push({ t: 'Meet your partner', d: f.starter ? `${s.party[0] ? s.party[0].sp : ''} is with you.` : 'Talk to Ranger Fern inside the Ranger Station.', done: f.starter });
  if (f.starter) q.push({ t: 'Research #1 · Three friends', d: f.q1 ? 'Done!' : `Befriend 3 kinds of Pal (${caughtN()}/3), then tell Fern.`, done: f.q1 });
  if (f.q1) q.push({ t: 'Brook Ribbon', d: s.ribbons.includes('Brook') ? 'Earned!' : 'Beat Trainer Kip in Brookside (cross the stream with a Tide Pal).', done: s.ribbons.includes('Brook') });
  if (s.ribbons.includes('Brook')) q.push({ t: 'Research #2 · Glowburrow', d: f.q3 ? 'Done!' : 'Explore Glowburrow with an Ember Pal, befriend a Stone Pal, then tell Fern.', done: f.q3 });
  if (s.ribbons.includes('Brook')) q.push({ t: 'Grove Ribbon', d: s.ribbons.includes('Grove') ? 'Earned!' : 'Beat Trainer Juniper in the Moonlit Grove.', done: s.ribbons.includes('Grove') });
  if (s.ribbons.includes('Grove')) q.push({ t: 'Warden’s Crest', d: f.champion ? 'You are the Meadow Champion!' : 'Challenge Warden Oak at the grove shrine.', done: f.champion });
  if (f.champion) q.push({ t: 'Legend of the shrine', d: s.caught.includes('Aurorel') ? 'Aurorel is your friend!' : `Befriend 15 kinds of Pal (${caughtN()}/15), then visit the shrine at night.`, done: s.caught.includes('Aurorel') });
  return q;
}
let sheetTab = '';
function openSheet(tab) {
  if (!G.mode) return;
  held.length = 0;
  sheetTab = tab || sheetTab || (G.mode === 'island' ? 'map' : 'quests');
  const tabs = G.mode === 'island' ? [['map', 'Island map'], ['quests', 'Quests'], ['bag', 'Bag'], ['settings', 'Settings']] : [['quests', 'Quests'], ['party', 'Team'], ['journal', 'Journal'], ['bag', 'Bag'], ['settings', 'Settings']];
  if (!tabs.some(t => t[0] === sheetTab)) sheetTab = 'quests';
  const old = document.activeElement, had = $('sheet').open && $('sheet').contains(old), oldId = had && old.id;
  $('tabs').innerHTML = tabs.map(([k, l]) => `<button data-tab="${k}" aria-pressed="${k === sheetTab}" class="${k === sheetTab ? 'on' : ''}">${l}</button>`).join('');
  $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => openSheet(b.dataset.tab));
  const body = $('sheet-body'), s = G.s;
  if (sheetTab === 'map') {
    const o = islandOverall(s), here = G.map.id;
    body.innerHTML = `<div class="overall"><b>Lantern Island · ${o.pct}% explored</b><div class="bigbar"><i style="width:${o.pct}%"></i></div><small>${o.d} of ${o.t} things found and done</small></div>` +
      islandSections(s).map(sec => { const pc = Math.round(sec.done / sec.total * 100); return `<details class="sec ${sec.maps.includes(here) ? 'here' : ''}" ${sec.maps.includes(here) ? 'open' : ''}><summary><span>${sec.done === sec.total ? '✓ ' : ''}${sec.name}${sec.maps.includes(here) ? ' · you are here' : ''}</span><em>${sec.done}/${sec.total}</em><div class="bar"><i style="width:${pc}%"></i></div></summary>${sec.tasks.map(tk => `<div class="task ${tk.done >= tk.total ? 'ok' : ''}">${tk.done >= tk.total ? '✓' : '○'} ${tk.label}${tk.total > 1 ? ` <small>${tk.done}/${tk.total}</small>` : ''}</div>`).join('')}</details>`; }).join('');
  } else if (sheetTab === 'quests') {
    body.innerHTML = (G.mode === 'island' ? questsIsland() : questsMeadow()).map(q => `<div class="quest ${q.done ? 'done' : ''}"><b>${q.done ? '✓ ' : '◆ '}${q.t}</b>${q.d}</div>`).join('');
  } else if (sheetTab === 'bag') {
    if (G.mode === 'island') {
      const f = s.f, it = [];
      if (f.shell && !f.trade) it.push(['🐚', 'Shimmer shell', 'Bo would love this.']); if (f.shovel) it.push(['⛏', 'Bo’s shovel', 'For digging up treasure.']); if (gearCount() && !f.mill) it.push(['⚙️', `Brass gears ×${gearCount()}`, 'For Wren’s windmill.']); if (s.apples.length && !f.gearPell) it.push(['🍎', `Apples ×${Math.min(6, s.apples.length)}`, 'Pell wants six.']); if (s.caps.length && !f.skylanterns) it.push(['🍄', `Glowcaps ×${s.caps.length}`, 'Mira needs four.']); if (s.pieces.length && !f.gearDig) it.push(['🗺', `Map pieces ×${s.pieces.length}`, 'Three make a treasure map.']); if (f.drum) it.push(['🥁', 'Festival drum', 'Boom boom!']); if (f.spyglass) it.push(['🔭', 'Hoot’s spyglass', 'For a true scholar.']); if (f.key && !f.won) it.push(['🗝', 'Brass key', 'Opens the lighthouse.']);
      if (f.lantern) it.push(['🏮', 'Mira’s lantern', 'Lights up dark places.']);
      if (!f.lantern && s.glass.length) it.push(['🔹', `Sea glass ×${s.glass.length}`, 'Mira can use three of these.']);
      if (shardCount() && !f.lens) it.push(['💎', `Prism shards ×${shardCount()}`, 'For the lighthouse lens.']);
      it.push(['⭐', `Wooden starfish ${s.star.length}/${STARFISH.length}`, 'Hidden all over the island.']); it.push(['🦀', `Critters noted ${s.crit.length}/6`, s.crit.map(c => CRITTERS[c]).join(', ') || 'Peek into tide pools.']); if (f.crown) it.push(['👑', 'Starfish Crown', 'Very regal.']);
      body.innerHTML = `<div class="items">${it.map(([i, n, d]) => `<div class="item"><b>${i}</b>${n}<p>${d}</p></div>`).join('')}</div>`;
    } else {
      body.innerHTML = `<div class="items">
        <div class="item"><b>🌰</b>${s.acorns} acorns<p>Spend them with Sprig.</p></div>
        <div class="item"><b>◎</b>${s.items.orb} friendship orbs<p>Befriend wild Pals.</p></div>
        <div class="item"><b>🍓</b>${s.items.berry} berries<p>Next orb works better.</p></div>
        <div class="item"><b>🧃</b>${s.items.tonic} tonics<p>+20 energy.</p><button id="use-tonic" ${!s.items.tonic || !s.party.some(p => p.hp < stats(p).max) ? 'disabled' : ''}>Use on lead Pal</button></div>
        <div class="item"><b>🎀</b>Ribbons<p>${s.ribbons.length ? s.ribbons.join(' · ') : 'None yet'}</p></div></div>`;
      const ut = $('use-tonic'); if (ut) ut.onclick = () => { const p = s.party.find(p => p.hp < stats(p).max) ; if (!p) return; s.items.tonic--; p.hp = Math.min(stats(p).max, p.hp + 20); SFX.heal(); saveNow(); openSheet('bag'); };
    }
  } else if (sheetTab === 'party') {
    const row = (p, i, pen) => `<div class="row"><canvas data-pal="${p.sp}" width="128" height="96"></canvas><div class="grow"><b>${p.sp}</b> <small>Lv ${p.lv}</small>${chip(SP[p.sp].type)}${hpBar(p)}<small>${Math.ceil(p.hp)}/${stats(p).max} energy · ${movesOf(p).slice(1).join(', ')}</small></div>
      ${pen ? `<button data-join="${i}" ${s.party.length >= 4 ? 'disabled' : ''}>Join team</button>` : `${i ? `<button data-lead="${i}">Lead</button>` : '<small>Lead</small>'}${s.party.length > 1 ? `<button data-pen="${i}">To pen</button>` : ''}`}</div>`;
    body.innerHTML = `<h3>Your team (${s.party.length}/4)</h3>${s.party.map((p, i) => row(p, i, false)).join('') || '<p>No Pals yet — talk to Ranger Fern.</p>'}
      <h3>Meadow Pen (${s.pen.length})</h3>${s.pen.map((p, i) => row(p, i, true)).join('') || '<p>Extra Pals rest here when your team is full.</p>'}`;
    body.querySelectorAll('[data-lead]').forEach(b => b.onclick = () => { const i = +b.dataset.lead; s.party.unshift(...s.party.splice(i, 1)); saveNow(); openSheet('party'); });
    body.querySelectorAll('[data-pen]').forEach(b => b.onclick = () => { s.pen.push(...s.party.splice(+b.dataset.pen, 1)); saveNow(); openSheet('party'); });
    body.querySelectorAll('[data-join]').forEach(b => b.onclick = () => { if (s.party.length < 4) { s.party.push(...s.pen.splice(+b.dataset.join, 1)); saveNow(); openSheet('party'); } });
  } else if (sheetTab === 'journal') {
    body.innerHTML = `<p>Befriended <b>${caughtN()}</b> of 16 · Seen ${s.seen.length}</p><div class="grid">${ORDER.map(n => {
      const se = s.seen.includes(n), ca = s.caught.includes(n);
      return `<div class="entry ${se ? '' : 'unk'}"><canvas data-pal="${n}" data-sil="${se ? 0 : 1}" width="128" height="96"></canvas><b>${se ? n : '???'}${ca ? ' ★' : ''}</b>${se ? chip(SP[n].type) : ''}<div>${se ? SP[n].hab : 'Not seen yet'}</div>${ca ? `<p style="font-size:11px;margin:4px 0 0">${SP[n].desc}</p>` : ''}</div>`;
    }).join('')}</div>`;
  } else {
    body.innerHTML = `<div class="toggle"><span>Sound</span><button id="snd" aria-label="Sound ${saved.muted ? 'off' : 'on'}">${saved.muted ? 'Off' : 'On'}</button></div>
      <div class="toggle"><span>Restart ${G.mode === 'island' ? 'Lantern Island' : 'Meadow Pals'} from the beginning</span><button id="reset" class="danger">Restart</button></div>
      <p>Progress saves automatically on this device.</p>`;
    $('snd').onclick = () => { saved.muted = !saved.muted; writeSave(); openSheet('settings'); };
    $('reset').onclick = () => { $('sheet').close(); $('confirm').showModal(); };
  }
  body.querySelectorAll('canvas[data-pal]').forEach(c => { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); paintPal(x, c.dataset.pal, 64, 50, 1.55, 0, { sil: c.dataset.sil === '1' }); });
  if (!$('sheet').open) $('sheet').showModal();
  else if (had) { const same = oldId && $(oldId); (same && !same.disabled ? same : $('tabs').querySelector('.on')).focus(); } // the pressed button was just redrawn
}
$('sheet-close').onclick = () => $('sheet').close();
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });
$('cancel-reset').onclick = () => $('confirm').close();
$('confirm-reset').onclick = () => {
  $('confirm').close();
  saved[G.mode] = G.mode === 'island' ? islandNew() : meadowNew(); writeSave();
  startGame(G.mode); toast('A fresh adventure awaits!');
};

/* ---------------------------------------------------------------- start & navigation */
function loadSave(mode) {
  const raw = saved[mode];
  if (raw && raw.v === 2) return mode === 'island' ? islandFix(raw) : meadowFix(raw);
  if (raw) { saved.legacy = saved.legacy || {}; if (!saved.legacy[mode]) saved.legacy[mode] = raw; }
  const s = mode === 'island' ? islandMigrate(raw) : meadowMigrate(raw);
  saved[mode] = s; writeSave(); return s;
}
const sideways = matchMedia('(orientation:landscape) and (max-height:540px)'); // same test as style.css, which sizes the stage for 720 x 432
function fitCanvas() {
  const w = $('stage').clientWidth || 720, want = w < 560 && !sideways.matches ? 480 : 720;
  if (cv.width !== want) { cv.width = want; CW = want; }
}
function canLeave() {
  const ch = tileAt(G.px, G.py), here = e => occupies(e, G.px, G.py);
  if (ch === null || SOLID.has(ch) || G.ents.some(e => e.solid && here(e))) return false;
  return [...G.def.warps, ...G.ents.filter(e => e.kind === 'boat')].some(w => here(w) || findPath(w.x, w.y));
}
// The cave crates go back to their places on every load and can shut you in; damaged saves can point anywhere.
function placePlayer(defs, s) {
  const id = s.map, dir = DIRS[s.dir] ? s.dir : 'down';
  if (defs[id] && Number.isInteger(s.x) && Number.isInteger(s.y)) {
    loadMap(id, s.x, s.y, dir); if (canLeave()) return;
    const w = Object.values(defs).flatMap(d => d.warps).find(w => w.to === id);
    if (w) { loadMap(id, w.tx, w.ty, w.dir); if (canLeave()) return; }
  }
  const start = G.mode === 'island' ? islandNew() : meadowNew();
  loadMap(start.map, start.x, start.y, start.dir);
}
function startGame(mode) {
  session++;
  G.mode = mode; G.s = loadSave(mode); G.cut = null; G.lock = 0; G.fade = 0; held.length = 0;
  DLG.q = []; DLG.cur = null; DLG.active = false; $('dialog').hidden = true; B.on = false; $('battle').hidden = true;
  $('home').hidden = true; $('play').hidden = false; $('menu-btn').hidden = false;
  $('game-title').textContent = mode === 'island' ? 'Lantern Island' : 'Meadow Pals';
  $('game-label').textContent = mode === 'island' ? 'A LITTLE ISLAND ADVENTURE' : 'YOUR FIELD JOURNAL';
  if (location.hash !== '#' + mode) history.replaceState(null, '', '#' + mode);
  fitCanvas();
  const defs = mode === 'island' ? ISLAND : MEADOW, s = G.s;
  placePlayer(defs, s);
  scrollTo(0, 0);
  if (mode === 'island' && !s.f.metMira && !s.f.intro) { s.f.intro = 1; talk(['You step off the morning ferry onto Lantern Island.', 'Strange — the lighthouse on the hill is dark, and the harbor is half empty.', 'Mira, the lamp-maker, is waving from her shop.']); }
  if (mode === 'meadow' && !s.f.starter && !s.f.intro) { s.f.intro = 1; talk(['Your first day as a trainee ranger at the Wildward Ranger Station!', 'Ranger Fern is waiting behind the counter.']); }
}
function home() {
  saveNow(); session++;
  G.mode = ''; held.length = 0; B.on = false; $('battle').hidden = true; DLG.q = []; DLG.active = false; DLG.cur = null; $('dialog').hidden = true;
  $('play').hidden = true; $('home').hidden = false; if (location.hash !== '#home') history.replaceState(null, '', '#home');
  homeProgress();
}
function homeProgress() {
  const i = saved.island, m = saved.meadow;
  if (i && i.v === 2) { const o = islandOverall(i), f = i.f, ch = f.festival ? 'All 4 chapters done' : f.mill && f.lens ? 'Chapter 4' : f.lens ? 'Chapter 3' : f.won ? 'Chapter 2' : 'Chapter 1'; $('prog-island').textContent = `${o.pct}% explored · ${ch}${f.crown ? ' · 👑' : ''}`; }
  else $('prog-island').textContent = i && i.won ? 'Chapter 1 complete — Chapter 2 awaits!' : '';
  if (m && m.v === 2) { meadowFix(m); $('prog-meadow').textContent = `Journal ${m.caught.length}/16 · ${m.ribbons.length} ribbon${m.ribbons.length === 1 ? '' : 's'}${m.f.champion ? ' · Champion' : ''}`; }
  else $('prog-meadow').textContent = m && m.caught ? `Journal ${m.caught.length} Pals — new areas to explore!` : '';
}
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', e => { startGame(b.dataset.open); if (!e.detail) cv.focus({ preventScroll: true }); }));
$('back').onclick = home;
addEventListener('hashchange', () => { const h = location.hash.slice(1); if ((h === 'island' || h === 'meadow') && G.mode !== h) { saveNow(); startGame(h); } else if ((h === 'home' || !h) && G.mode) home(); });
addEventListener('resize', () => { if (G.mode) fitCanvas(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); saveNow(); } });
addEventListener('pagehide', saveNow);

let last = 0;
function loop(ts) {
  const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
  G.t += dt;
  dlgTick(dt);
  if (G.mode && G.map) { update(dt); render(); }
  if (B.on) drawBattle(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
if (damaged) $('save-note').textContent = 'Your saved progress could not be read. A copy of it was kept on this device.';
homeProgress();
{ const h = location.hash.slice(1); if (h === 'island' || h === 'meadow') startGame(h); }

// Small hook used by automated playtests.
window.__ww = { G, B, DLG, SP, MOVES, ISLAND, MEADOW, startGame, loadMap, travel, tryStep, pressA, interact, findPath, stats, mkPal, phase, saved: () => saved };
