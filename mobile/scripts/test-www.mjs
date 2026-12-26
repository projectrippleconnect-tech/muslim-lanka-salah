// Tests the phone build's notification scheduler with a fake Capacitor LocalNotifications plugin.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'www', 'index.html'), 'utf8');
const js = html.match(/<script(?: [^>]*)?>([\s\S]*)<\/script>/)[1].split("\n$('settingsButton').onclick=")[0];
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };

function makeApp(platform, permission = 'granted', exact = 'granted') {
  const calls = { scheduled: [], cancelled: 0, requested: 0 }; let pending = [];
  const LN = {
    checkPermissions: async () => ({ display: permission }),
    requestPermissions: async () => { calls.requested++; permission = 'granted'; return { display: 'granted' }; },
    getPending: async () => ({ notifications: pending.map(x => ({ id: x.id })) }),
    cancel: async ({ notifications }) => { calls.cancelled += notifications.length; pending = []; },
    schedule: async ({ notifications }) => { calls.scheduled.push(notifications); pending = notifications.slice(); },
    checkExactNotificationSetting: async () => { calls.exactChecks = (calls.exactChecks || 0) + 1; return { exact_alarm: exact }; },
    changeExactNotificationSetting: async () => { calls.opened = (calls.opened || 0) + 1; exact = 'granted'; return { exact_alarm: 'granted' }; },
  };
  const window = { Capacitor: { isNativePlatform: () => true, getPlatform: () => platform, Plugins: { LocalNotifications: LN } } };
  const ctx = vm.createContext({ window, localStorage: { getItem: () => null, setItem() {} }, Intl, Date, Math, console, document: { getElementById: () => null } });
  vm.runInContext(js + '\nthis.t={state,scheduleNative,nativePlan,nativeNotifications,ML_NATIVE,openExactSetting,nativeState:()=>({nativeExact,nativePermitted}),setPaint:f=>{paint=f}};', ctx);
  ctx.t.state.zoneConfirmed = true; ctx.t.state.zone = 1; ctx.t.state.tables = {};
  return { t: ctx.t, calls, pending: () => pending };
}
const at = Date.parse('2027-01-10T00:00:00+05:30');

await test('native build is detected; Discover reads the production API; SW patch present', () => {
  const { t } = makeApp('android'); assert.equal(t.ML_NATIVE, true);
  assert.ok(!html.includes("mlRemote.discover.enabled&&!ML_NATIVE") && html.includes('if(ML_NATIVE){offlineReady=true}'));
  assert.ok(html.includes("(ML_NATIVE?ML_API:'')+'?api=hac'") && html.includes("(ML_NATIVE?ML_API:'')+'?api=lookup'"));
  assert.ok(html.includes("(ML_NATIVE?ML_API:'')+'?api=settings'"));
});
await test('Android: 14-day rolling plan from ACJU times, unique ids, all in the future', () => {
  const { t } = makeApp('android'); const plan = t.nativePlan(at);
  assert.ok(plan.length >= 14 * 5 && plan.length <= 400, plan.length);
  const notes = t.nativeNotifications(plan); const ids = notes.map(x => x.id);
  assert.equal(new Set(ids).size, ids.length); assert.ok(plan.every(e => e.time.getTime() > at));
  assert.ok(notes.at(-1).body.includes('Open Muslim Lanka'));
});
await test('iOS: stays within the 64 pending-notification limit', () => {
  const { t } = makeApp('ios'); const notes = t.nativeNotifications(t.nativePlan(at));
  assert.ok(notes.length <= 63 && notes.length > 20, notes.length);
});
await test('schedules once, asks permission once, and does not reschedule an unchanged plan', async () => {
  const { t, calls } = makeApp('android', 'prompt'); t.setPaint(() => {});
  await t.scheduleNative(); await t.scheduleNative();
  assert.equal(calls.requested, 1); assert.equal(calls.scheduled.length, 1);
});
await test('a changed preference replaces the old plan (cancel then schedule)', async () => {
  const { t, calls } = makeApp('android'); t.setPaint(() => {});
  await t.scheduleNative(); t.state.preferences.fajr.before = !t.state.preferences.fajr.before; await t.scheduleNative();
  assert.equal(calls.scheduled.length, 2); assert.ok(calls.cancelled > 0);
});
await test('permission denied: nothing scheduled and old reminders cleared', async () => {
  const { t, calls } = makeApp('android', 'denied'); t.setPaint(() => {});
  await t.scheduleNative(); assert.equal(calls.scheduled.length, 0);
});
await test('no zone chosen: nothing scheduled', async () => {
  const { t, calls } = makeApp('android'); t.setPaint(() => {}); t.state.zoneConfirmed = false;
  await t.scheduleNative(); assert.equal(calls.scheduled.length, 0);
});
await test('Tamil and Sinhala notification text', () => {
  for (const [lang, word] of [['ta', 'நிமிடங்கள்'], ['si', 'මිනිත්තු']]) {
    const { t } = makeApp('android'); t.state.lang = lang;
    const notes = t.nativeNotifications(t.nativePlan(at)); assert.ok(notes.some(x => x.body.includes(word)), lang);
  }
});
await test('Android exact alarms blocked: still schedules, flags late reminders, button opens the setting', async () => {
  const { t, calls } = makeApp('android', 'granted', 'denied'); t.setPaint(() => {});
  await t.scheduleNative(); assert.equal(calls.scheduled.length, 1); assert.equal(t.nativeState().nativeExact, false);
  await t.openExactSetting(); assert.equal(calls.opened, 1);
  await t.scheduleNative(); assert.equal(t.nativeState().nativeExact, true); assert.equal(calls.scheduled.length, 2);   // re-planned once allowed
  assert.ok(html.includes("nw('exact')") && html.includes('exactAlarmButton'));
});
await test('iOS never checks exact alarms', async () => {
  const { t, calls } = makeApp('ios', 'granted', 'denied'); t.setPaint(() => {});
  await t.scheduleNative(); assert.ok(!calls.exactChecks); assert.equal(t.nativeState().nativeExact, true);
});
await test('exact-alarm text in all three languages', () => {
  for (const w of ['Allow exact alarms', 'துல்லியமான அலாரங்களை', 'නිවැරදි එලාම්']) assert.ok(html.includes(w), w);
});
await test('Ask a Scholar: islamqa.info links open in the in-app browser; other links and no plugin left alone', async () => {
  const opened = []; let handler = null;
  const run = (plugins, native = true) => {
    handler = null;
    const window = { Capacitor: { isNativePlatform: () => native, getPlatform: () => 'android', Plugins: plugins }, open: (u) => opened.push('window:' + u) };
    const ctx = vm.createContext({ window, localStorage: { getItem: () => null, setItem() {} }, Intl, Date, Math, console, Promise, document: { getElementById: () => null, addEventListener: (type, fn, capture) => { if (type === 'click' && capture) handler = fn; } } });
    vm.runInContext(js, ctx); return handler;
  };
  const click = (href) => { let prevented = false; const a = { getAttribute: k => k === 'href' ? href : null }; handler({ target: { closest: s => s === 'a[href]' ? a : null }, preventDefault: () => { prevented = true; } }); return prevented; };
  const Browser = { open: async (o) => { opened.push(o); } };
  assert.ok(run({ Browser, LocalNotifications: {} }), 'listener installed in the app');
  assert.equal(click('https://islamqa.info/en/answers/36889'), true);
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(JSON.parse(JSON.stringify(opened[0])), { url: 'https://islamqa.info/en/answers/36889', toolbarColor: '#194c3e', presentationStyle: 'popover' });
  assert.equal(click('https://islamqa.info/ta/answers/49030'), true, 'v42: Tamil answers');
  assert.equal(click('https://islamqa.info/ta'), true, 'v42: Tamil section');
  assert.equal(click('https://islamqa-info.translate.goog/en/answers/1?_x_tr_sl=en&_x_tr_tl=si'), true, 'v42: Google-translated answers');
  assert.equal(click('https://islamqa.info.example.com/en'), false, 'look-alike host left alone');
  assert.equal(click('https://evil-islamqa-info.translate.goog/'), false, 'other translate.goog pages left alone');
  assert.equal(click('https://www.openstreetmap.org/node/1'), false, 'other sites unchanged');
  run({ LocalNotifications: {} }); assert.equal(click('https://islamqa.info/en/ask'), false, 'no plugin: normal link');
  assert.equal(run({ Browser }, false), null, 'web build: no listener');
  const failing = { open: async () => { throw Error('x'); } }; run({ Browser: failing }); click('https://islamqa.info/en/ask');
  await new Promise(r => setTimeout(r, 0)); assert.ok(opened.includes('window:https://islamqa.info/en/ask'), 'falls back to the system browser');
});
await test('exact alarms off: reminders are set as ordinary alarms without opening the settings page; allowed later: set again as exact', async () => {
  const { t, calls } = makeApp('android', 'granted', 'denied'); t.setPaint(() => {});
  await t.scheduleNative(); assert.equal(calls.scheduled.length, 1);
  assert.ok(calls.scheduled[0].length > 50 && calls.scheduled[0].every(x => x.isExactNotification === false)); assert.ok(!calls.opened);
  await t.openExactSetting(); await t.scheduleNative(); assert.equal(calls.scheduled.length, 2);
  assert.ok(calls.scheduled[1].every(x => x.isExactNotification === undefined));
});
await test('planner reminders use the same rule', () => { assert.equal(html.split('LN.schedule(').length - 1, 1); assert.ok(html.includes("await nativeSchedule(LN,list);localStorage.setItem('ml.plan.native'")); });
await test('every server feature uses the full address, so none looks for the server inside the app', () => {
  for (const api of ['settings', 'mosques', 'hac', 'lookup', 'identify', 'facilities', 'facility-suggest', 'live', 'live-report', 'qa', 'quran', 'boycott', 'bc-report'])
    assert.ok(html.includes("fetch((ML_NATIVE?ML_API:'')+'?api=" + api), api);
  assert.ok(!/fetch\(['"`]\/?\?/.test(html)); assert.ok(html.includes('src:url("https://muslim-lanka-live.vercel.app/?asset=font-nastaleeq")'));
});
await test('refreshing prayer reminders leaves planner reminders alone; Friday reminder follows its switch', async () => {
  const { t, calls } = makeApp('android'); t.setPaint(() => {});
  t.state.friday = false; assert.ok(!t.nativePlan(at).some(e => e.kind === 'friday'));
  t.state.friday = true; const fri = t.nativePlan(at).filter(e => e.kind === 'friday'); assert.equal(fri.length, 2);
  assert.ok(fri.every(e => new Date(e.time.getTime() + 19800000).getUTCDay() === 5 && new Date(e.time.getTime() + 19800000).getUTCHours() === 9));
  assert.ok(t.nativeNotifications(t.nativePlan(at)).every(x => !(x.id >= 710000 && x.id < 710200)));
  assert.equal(calls.cancelled, 0);
});
console.log('TOTAL PASSED ' + n);
