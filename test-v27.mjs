// v27: Qibla heading maths (tilt compensated), and the compass starting with no button on Chrome-style browsers.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const src = fs.readFileSync(process.env.APP_MJS || 'live-v27.mjs', 'utf8').split("\n$('settingsButton').onclick=")[0];
function boot(requestPermission) {
  const listeners = {}, doc = {};
  const window = { addEventListener: (t, f) => { (listeners[t] ||= []).push(f) }, removeEventListener: (t, f) => { listeners[t] = (listeners[t] || []).filter(x => x !== f) }, DeviceOrientationEvent: function () {} };
  if (requestPermission) window.DeviceOrientationEvent.requestPermission = requestPermission;
  const document = { hidden: false, addEventListener: (t, f) => { (doc[t] ||= []).push(f) }, removeEventListener: (t, f) => { doc[t] = (doc[t] || []).filter(x => x !== f) }, querySelectorAll: () => [] };
  const ctx = vm.createContext({ localStorage: { getItem: () => null, setItem() {} }, Intl, Date, Math, console, window, document, DeviceOrientationEvent: window.DeviceOrientationEvent, setTimeout: () => 0 });
  vm.runInContext(src + '\nthis.t={orientationReading,startSensor,onOrientation:typeof onOrientation==="function"?onOrientation:null,live,setUpdate:f=>{updateCompass=f}};', ctx);
  ctx.t.setUpdate(() => {});
  return { t: ctx.t, listeners, doc };
}
const H = (e, p) => boot().t.orientationReading(e, p);
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(((a - b + 540) % 360) - 180) <= tol, a + ' vs ' + b);

await test('flat phone: heading is the top edge (360 - alpha), unchanged from v21', () => {
  near(H({ absolute: true, alpha: 64, beta: 0, gamma: 0 }).heading, 296);
  near(H({ type: 'deviceorientationabsolute', alpha: 0, beta: 0, gamma: 0 }).heading, 0);
});
await test('tilted towards you while reading the screen (30-60 deg) still gives the same heading', () => {
  for (const beta of [20, 45, 60]) for (const gamma of [-10, 0, 10]) { const r = H({ absolute: true, alpha: 64, beta, gamma }); assert.equal(r.tilted, false); near(r.heading, 296); }
});
await test('phone held upright: the back camera direction is used, and agrees with the flat reading', () => {
  for (const beta of [70, 85, 90, 110]) { const r = H({ absolute: true, alpha: 64, beta, gamma: 0 }); assert.equal(r.tilted, false, String(beta)); near(r.heading, 296, 0.01); }
});
await test('upside down, face down or landscape cannot give a heading', () => {
  assert.equal(H({ absolute: true, alpha: 64, beta: -80, gamma: 0 }).tilted, true);
  assert.equal(H({ absolute: true, alpha: 64, beta: 175, gamma: 0 }).tilted, true);
  assert.equal(H({ absolute: true, alpha: 64, beta: 0 }, false).tilted, true);
});
await test('iPhone compass heading and accuracy rules kept; relative (non-absolute) data ignored', () => {
  assert.equal(H({ webkitCompassHeading: 296, webkitCompassAccuracy: 5, beta: 70 }).heading, 296);
  assert.equal(H({ webkitCompassHeading: 296, webkitCompassAccuracy: 30 }).quality, false);
  assert.equal(H({ alpha: 64 }), null);
});
await test('Chrome (requestPermission present, grants silently): listens and starts with no tap', async () => {
  const { t, listeners, doc } = boot(async () => 'granted');
  await t.startSensor(false);
  assert.ok(listeners.deviceorientationabsolute?.length === 1, 'listening'); assert.equal(t.live.sensorAllowed, true);
  assert.notEqual(t.live.sensor, 'permission'); assert.ok(!(doc.click || []).length, 'no tap needed');
});
await test('Android with no permission API at all: listens immediately', async () => {
  const { t, listeners } = boot(null); await t.startSensor(false); assert.equal(listeners.deviceorientationabsolute.length, 1); assert.equal(t.live.sensor, 'waiting');
});
await test('iPhone (needs a gesture): still listening, and the first tap anywhere asks', async () => {
  let calls = 0; const { t, listeners, doc } = boot(async () => { calls++; if (calls === 1) throw Error('NotAllowedError'); return 'granted'; });
  await t.startSensor(false);
  assert.equal(listeners.deviceorientation.length, 1); assert.equal(doc.click.length, 1); assert.equal(doc.touchend.length, 1);
  doc.click[0](); await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(calls, 2); assert.equal(t.live.sensorAllowed, true); assert.equal((doc.click || []).length, 0, 'tap handler removed');
});
await test('silent permission request is made only once per page (no repeated prompts)', async () => {
  let calls = 0; const { t } = boot(async () => { calls++; throw Error('NotAllowedError'); });
  await t.startSensor(false); await t.startSensor(false); await t.startSensor(false); assert.equal(calls, 1);
});
console.log(`v27: ${n} checks passed`);
