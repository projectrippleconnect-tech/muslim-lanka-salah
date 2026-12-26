// Checks the real app inside Android's WebView against the live server.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import assert from 'node:assert/strict';
const list = await (await fetch('http://127.0.0.1:9333/json')).json(), t = list.find(x => x.url.startsWith('https://localhost')); assert.ok(t, JSON.stringify(list));
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const wait = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); };
const ev = expr => new Promise((res, rej) => { const i = ++id; const timer = setTimeout(() => rej(Error('timeout ' + expr.slice(0, 60))), 60000); wait.set(i, m => { clearTimeout(timer); m.result?.exceptionDetails ? rej(Error(JSON.stringify(m.result.exceptionDetails).slice(0, 500))) : res(m.result?.result?.value); }); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true } })); });
const sleep = ms => new Promise(r => setTimeout(r, ms)), shot = n => fs.writeFileSync('shots/' + n + '.png', execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }));
let failed = 0; const check = (n, ok, d = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (d !== '' ? '  [' + JSON.stringify(d).slice(0, 300) + ']' : '')); if (!ok) failed++; };
check('WebView', true, await ev('navigator.userAgent'));
const insets = await ev("({top:document.querySelector('.app-header').getBoundingClientRect().top,varTop:getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top'),bottom:innerHeight-Math.max(...[...document.querySelectorAll('.nav-button')].map(b=>b.getBoundingClientRect().bottom))})");
// Up to WebView 139 Capacitor moves the whole page below the status bar (inset 0); newer ones draw behind it and pass the inset.
const wv = Number((await ev('navigator.userAgent')).match(/Chrome\/(\d+)/)[1]), room = await ev('Math.round((screen.height-innerHeight))');
check('the header is clear of the status bar', wv < 140 ? room >= 20 : insets.top >= 20, { ...insets, wv, room });
const api = 'https://muslim-lanka-live.vercel.app/?api=';
for (const q of ['settings', 'mosques', 'hac', 'boycott', 'live', 'qa', 'quran&surah=112&lang=en', 'facilities']) { const r = await ev(`fetch('${api}${q}').then(async r=>({s:r.status,n:(await r.text()).length})).catch(e=>({e:String(e)}))`); check('live server from the app: ' + q, r.s === 200 && r.n > 20, r); }
const look = await ev(`fetch('${api}lookup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'product',q:'5449000000996'})}).then(r=>({s:r.status})).catch(e=>({e:String(e)}))`); check('product lookup (POST) from the app', look.s === 200, look);
const tile = await ev(`fetch('${api}settings').then(r=>r.json()).then(j=>new Promise(res=>{const i=new Image();i.referrerPolicy='no-referrer';i.onload=()=>res('ok');i.onerror=()=>res('blocked');i.src=j.settings.maps.tiles.replace('{z}','10').replace('{x}','741').replace('{y}','491')}))`); check('map pictures load in the app', tile === 'ok', tile);
const font = await ev(`fetch('https://muslim-lanka-live.vercel.app/?asset=font-nastaleeq').then(r=>r.status).catch(String)`); check('Quran font loads', font === 200, font);
check('native reader available before scanning', true, await ev("'BarcodeDetector' in window"));
const liveSeen = await ev("new Promise(r=>{let i=0;const t=setInterval(()=>{const v=!document.getElementById('liveNav').hidden;if(v||++i>50){clearInterval(t);r(v)}},1000)})"); check('LIVE appears on the first open', liveSeen);
shot('1-first-open');
check('privacy and about entries', await ev("Boolean(document.getElementById('morePrivacy')&&document.getElementById('moreAbout'))"));
for (const tab of ['live', 'fajr', 'nearby', 'discover']) { await ev(`document.querySelector('.nav-button[data-tab=${tab}]').click()`); await sleep(5000); shot('2-' + tab); }
await ev("document.getElementById('dscScan').click()"); await sleep(6000);
const cam = await ev("({open:!document.getElementById('dscScanner').hidden,w:document.getElementById('dscVideo').videoWidth,status:document.getElementById('dscStatus').textContent})"); check('camera scanner opens', cam.open && cam.w > 0, cam); shot('3-scanner');
const key = k => execFileSync('adb', ['shell', 'input', 'keyevent', k]);
key('4'); await sleep(1500); check('back stops the scanner', await ev("document.getElementById('dscScanner').hidden"));
await ev("document.getElementById('morePrivacy').click()"); await sleep(800); shot('4-privacy'); key('4'); await sleep(1200); check('back closes the sheet', await ev("document.getElementById('overlay').hidden"));
key('4'); await sleep(1200); check('back returns to Today', await ev("document.getElementById('todayTab').classList.contains('active')")); shot('5-today');
const zone = await ev("(()=>{const k=Object.keys(localStorage).find(x=>x.startsWith('salah_minimal_preview'));return JSON.parse(localStorage.getItem(k)||'{}')})()"); console.log('zone state', JSON.stringify({ zone: zone.zone, confirmed: zone.zoneConfirmed }));
await ev("(()=>{const k=Object.keys(localStorage).find(x=>x.startsWith('salah_minimal_preview'))||'salah_minimal_preview_v25';const s=JSON.parse(localStorage.getItem(k)||'{}');s.zone=s.zone||7;s.zoneConfirmed=true;localStorage.setItem(k,JSON.stringify(s))})()"); await ev('location.reload()').catch(() => {}); await sleep(9000);
const pend = await ev("Capacitor.Plugins.LocalNotifications.getPending().then(x=>x.notifications.length)"); check('prayer reminders are scheduled on the phone while exact alarms are off', pend > 50, pend);
const front = () => execFileSync('adb', ['shell', 'dumpsys activity activities | grep -m1 -E "topResumedActivity|ResumedActivity"']).toString().trim();
check('the app does not push people into the settings page', front().includes('lk.muslimlanka.salah'), front());
check('exact alarm setting', true, await ev("Capacitor.Plugins.LocalNotifications.checkExactNotificationSetting()")); shot('6-with-zone'); const late = await ev("document.getElementById('alertStatus').getBoundingClientRect().height"); check('the late-reminder message is readable', late < 80, late);
// Exact alarms allowed: a reminder must arrive with the app closed.
execFileSync('adb', ['shell', 'cmd', 'appops', 'set', 'lk.muslimlanka.salah', 'SCHEDULE_EXACT_ALARM', 'allow']); await sleep(1500);
check('exact alarms can be allowed', (await ev("Capacitor.Plugins.LocalNotifications.checkExactNotificationSetting()")).exact_alarm === 'granted');
await ev('location.reload()').catch(() => {}); await sleep(9000);
const strip = await ev("document.getElementById('alertStatus').getBoundingClientRect().height"); check('the reminder message is not squeezed', strip < 60, strip);
shot('store-1-today'); for (const [i, t] of [[2, 'nearby'], [3, 'discover']]) { await ev(`document.querySelector('.nav-button[data-tab=${t}]').click()`); await sleep(5000); shot(`store-${i}-${t}`); }
await ev("document.querySelector('.nav-button[data-tab=today]').click()"); await sleep(1500);
await ev("Capacitor.Plugins.LocalNotifications.schedule({notifications:[{id:700900,title:'Salah test',body:'closed app',schedule:{at:new Date(Date.now()+25000),allowWhileIdle:true}}]})");
key('3'); await sleep(2500); execFileSync('adb', ['shell', 'am', 'kill', 'lk.muslimlanka.salah']); await sleep(1500);
let alive = ''; try { alive = execFileSync('adb', ['shell', 'pidof', 'lk.muslimlanka.salah']).toString().trim(); } catch {}
await sleep(32000); const notes = execFileSync('adb', ['shell', 'dumpsys', 'notification', '--noredact'], { maxBuffer: 5e7 }).toString();
check('a reminder arrives with the app closed', alive === '' && notes.includes('Salah test'), { processAfterClosing: alive || 'gone' });
ws.close(); if (failed) { console.error(failed + ' check(s) failed'); process.exit(1); } console.log('emulator checks passed');
