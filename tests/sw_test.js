// Runs sw.js against fake caches and a fake network. jsc tests/sw_test.js -- [folder]
const root = arguments[0] || '.';
const handlers = {}, stores = new Map();
let online = true, server = {}, failures = 0;
function URLish(u) { return String(u.url || u).replace(/^\.\//, '').split('?')[0]; }
globalThis.Request = class { constructor(url, o = {}) { this.url = url; this.method = 'GET'; this.cache = o.cache; } };
globalThis.Response = class { constructor(body, o = {}) { this.body = body; this.status = o.status || 200; this.ok = this.status < 400; } clone() { return this; } };
globalThis.fetch = async r => { if (!online) throw Error('offline'); const k = URLish(r); return k in server ? new Response(server[k]) : new Response('missing', {status: 404}); };
class Cache {
  constructor() { this.m = new Map(); }
  async match(r) { return this.m.get(URLish(r)); }
  async put(r, v) { this.m.set(URLish(r), v); }
  async addAll(rs) { const got = await Promise.all(rs.map(r => fetch(r))); if (got.some(g => !g.ok)) throw Error('addAll'); rs.forEach((r, i) => this.m.set(URLish(r), got[i])); }
}
globalThis.caches = {
  async open(n) { if (!stores.has(n)) stores.set(n, new Cache()); return stores.get(n); },
  async keys() { return [...stores.keys()]; },
  async delete(n) { return stores.delete(n); },
};
globalThis.self = {addEventListener: (t, f) => handlers[t] = f, skipWaiting: async () => {}, clients: {claim: async () => {}}};
const src = readFile(root + '/sw.js');
const files = [...src.split('FILES = [')[1].split('];')[0].matchAll(/'([^']+)'/g)].map(m => m[1].replace(/^\.\//, ''));
const publish = tag => { server = {}; for (const f of files.concat('wildward/')) server[f] = tag; };
const fire = async type => { let p; handlers[type]({waitUntil: x => p = x}); await p; };
const get = async url => { let p; handlers.fetch({request: new Request(url), respondWith: x => p = x}); const r = await p; for (let i = 0; i < 20; i++) await null; return r; };
const check = (ok, text) => { print((ok ? 'ok    ' : 'FAIL  ') + text); if (!ok) failures++; };
(async () => {
  stores.set('another-site-v1', new Cache()); stores.set('flight-arcade-v1', new Cache());
  publish('v1'); (0, eval)(src.replace(/^const /gm, 'var '));
  await fire('install'); await fire('activate');
  check(stores.has('another-site-v1'), "an update leaves other sites' saved files alone");
  check(!stores.has('flight-arcade-v1'), "an update removes the arcade's own old files");
  publish('v2');
  await get('wordsmith.html');
  check((await get('wordsmith.html')).body === (await get('words.js')).body, 'a page and its script always come from the same version');
  online = false;
  check((await get('wildward/')).body === 'v1', "Wildward's own Home Screen address opens offline");
  check((await get('maze.html?x=1')).body === 'v1', 'a game opens offline with a query in the address');
  check((await get('nothing.html')).status === 503, 'an unknown page says it is offline');
  if (failures) throw Error(failures + ' failed');  // jsc exits with an error
})();
