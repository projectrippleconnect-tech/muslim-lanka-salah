// v53: worker v23 shows pushed notifications and opens the app on tap; page caching is unchanged from the served v22.
import vm from 'node:vm'; import fs from 'node:fs'; import assert from 'node:assert/strict';
const source = fs.readFileSync('app/service-worker/prayer-sw-v23.js', 'utf8');
let n = 0; const test = async (name, f) => { await f(); n++; console.log('PASS ' + name); };
function setup(clients = []) {
  const events = {}, shown = [], opened = [], self = { location: { origin: 'https://muslim-lanka-live.vercel.app' }, addEventListener: (k, f) => events[k] = f,
    registration: { showNotification: async (t, o) => shown.push({ t, o }) }, skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => clients, openWindow: async u => opened.push(u) } };
  vm.runInNewContext(source, { self, caches: {}, fetch: async () => { throw Error('no'); }, Response, URL, AbortSignal, setTimeout, Promise, console });
  const fire = async (name, ev) => { let p = null; await events[name]({ ...ev, waitUntil: x => p = x }); await p; };
  return { fire, shown, opened };
}
await test('push shows the title, body, tag and language sent', async () => {
  const a = setup(); await a.fire('push', { data: { json: () => ({ title: 'அஸர் நேரம்', body: 'Muslim Lanka', tag: 'p:1', lang: 'ta', url: '/?live=12&lang=ta' }) } });
  assert.equal(a.shown[0].t, 'அஸர் நேரம்'); assert.equal(a.shown[0].o.body, 'Muslim Lanka'); assert.equal(a.shown[0].o.tag, 'p:1'); assert.equal(a.shown[0].o.lang, 'ta'); assert.equal(a.shown[0].o.data.url, '/?live=12&lang=ta'); assert.equal(a.shown[0].o.icon, '/?asset=icon');
});
await test('push with no data or bad JSON still shows a plain notification', async () => {
  const a = setup(); await a.fire('push', { data: null }); await a.fire('push', { data: { json: () => { throw Error('x'); } } });
  assert.equal(a.shown.length, 2); assert.equal(a.shown[0].t, 'Muslim Lanka');
});
await test('links can only point inside the app', async () => {
  const a = setup();
  for (const url of ['https://evil.example/', '//evil.example/x', 'javascript:alert(1)', '/ok path']) await a.fire('push', { data: { json: () => ({ title: 'x', url }) } });
  assert.ok(a.shown.every(s => s.o.data.url === '/'));
});
await test('very long text is cut to fit', async () => {
  const a = setup(); await a.fire('push', { data: { json: () => ({ title: 'T'.repeat(200), body: 'B'.repeat(900), tag: 'x'.repeat(200) }) } });
  assert.equal(a.shown[0].t.length, 80); assert.equal(a.shown[0].o.body.length, 240); assert.equal(a.shown[0].o.tag.length, 64);
});
await test('tap: focuses an open app window and moves it to the link', async () => {
  let nav = null, focused = 0; const win = { url: 'https://muslim-lanka-live.vercel.app/', navigate: async u => nav = u, focus: async () => focused++ };
  const a = setup([win]); let closed = 0; await a.fire('notificationclick', { notification: { close: () => closed++, data: { url: '/?live=5' } } });
  assert.equal(closed, 1); assert.equal(nav, 'https://muslim-lanka-live.vercel.app/?live=5'); assert.equal(focused, 1); assert.equal(a.opened.length, 0);
});
await test('tap with the app closed opens it', async () => {
  const a = setup([]); await a.fire('notificationclick', { notification: { close: () => {}, data: { url: '/' } } }); assert.deepEqual(a.opened, ['https://muslim-lanka-live.vercel.app/']);
});
console.log('sw v23: ' + n + ' tests passed');
