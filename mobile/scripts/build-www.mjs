// Build mobile/www/index.html from the tested web app (the newest app/snapshots/live-vNN.html, NN from app/src/build.json) for Capacitor (Android + iOS).
// Phone-specific changes, each an exact single-occurrence patch (the build fails if an anchor moves):
//  1. Prayer reminders through the phone's own scheduler (Capacitor LocalNotifications): they fire
//     with the app closed. Rolling window: 14 days on Android, 6 days on iOS (iOS allows 64 pending).
//     A final notice asks the user to open the app before the window runs out.
//  2. Live settings and the mosque directory are read from the production API (CORS: *).
//  3. The service worker is skipped (the app is bundled, so it already works offline).
//  4. Android 12+: if the phone blocks exact alarms (default for new installs on Android 14+),
//     the reminder card says reminders may be late and offers a button to the system setting.
//  5. v29: Discover (HAC directory) reads ?api=hac and ?api=lookup from the production API too.
//     v30/v31: My Fajr / Rijal Al-Fajr is device-only (no API), so nothing more to rewrite.
//     v40: masjid facilities read ?api=facilities and send ?api=facility-suggest to the production API too.
//     v44: LIVE reads ?api=live and sends ?api=live-report to the production API too.
//  5b. The rules above are now one general rule: every ?api= call uses the production address.
//  5c. mobile/src/native-extras.js: privacy policy, About, share menu, back button, Friday reminder, barcode reader.
//  6. Ask a Scholar: islamqa.info links (and since v42 their Google-translated pages, islamqa-info.translate.goog) open in an in-app browser (Capacitor Browser: Chrome Custom Tabs on
//     Android, Safari View Controller on iOS) instead of leaving the app. Without the plugin, links work as before.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..', '..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'app/src/build.json'), 'utf8')).version;
const source = process.env.APP_HTML || path.join(root, `app/snapshots/live-v${version}.html`);
let h = fs.readFileSync(source, 'utf8');
const swap = (a, b) => { const n = h.split(a).length - 1; if (n !== 1) throw Error(`anchor x${n}: ${a.slice(0, 80)}`); h = h.replace(a, () => b); };
const API = 'https://muslim-lanka-live.vercel.app/';

const NATIVE = String.raw`const ML_NATIVE=Boolean(window.Capacitor?.isNativePlatform?.());const ML_API='${API}';
const NATIVE_WORDS={en:{now:'It is time for {p}',before:'{m} minutes until {p}',refresh:'Open Muslim Lanka to keep your prayer reminders going.',on:'Prayer reminders are on · they work with the app closed',off:'Allow notifications for Muslim Lanka in phone settings',exact:'Reminders may arrive a few minutes late. Allow exact alarms so they come on time.',exactBtn:'Allow exact alarms'},ta:{now:'{p} தொழுகை நேரம்',before:'{p} க்கு இன்னும் {m} நிமிடங்கள்',refresh:'தொழுகை நினைவூட்டல்கள் தொடர Muslim Lanka-வைத் திறக்கவும்.',on:'தொழுகை நினைவூட்டல்கள் இயக்கத்தில் உள்ளன',off:'தொலைபேசி அமைப்புகளில் Muslim Lanka அறிவிப்புகளை அனுமதிக்கவும்',exact:'நினைவூட்டல்கள் சில நிமிடங்கள் தாமதமாக வரலாம். சரியான நேரத்தில் வர, துல்லியமான அலாரங்களை அனுமதிக்கவும்.',exactBtn:'துல்லியமான அலாரங்களை அனுமதி'},si:{now:'{p} සඳහා වේලාවයි',before:'{p} ට තව මිනිත්තු {m}',refresh:'යාච්ඤා සිහිකැඳවීම් දිගටම ලබා ගැනීමට Muslim Lanka විවෘත කරන්න.',on:'යාච්ඤා සිහිකැඳවීම් ක්‍රියාත්මකයි',off:'දුරකථන සැකසුම් තුළ Muslim Lanka දැනුම්දීම් සක්‍රීය කරන්න',exact:'සිහිකැඳවීම් මිනිත්තු කිහිපයක් ප්‍රමාද විය හැක. නියමිත වේලාවට ලැබීමට නිවැරදි එලාම් සඳහා අවසර දෙන්න.',exactBtn:'නිවැරදි එලාම් සඳහා අවසර දෙන්න'}};
function nw(k){return NATIVE_WORDS[state.lang]?.[k]||NATIVE_WORDS.en[k]}
function nativeId(s){let x=0;for(const c of String(s))x=(x*31+c.charCodeAt(0))|0;return Math.abs(x)%700000+1}
// Android 14+ starts with exact alarms off, and the plugin would then open the phone's settings page and wait. Ask for ordinary
// alarms instead, so reminders are always set; the "Allow exact alarms" button leads to the setting when the reader chooses.
async function nativeSchedule(LN,list){let exact=true;if(window.Capacitor?.getPlatform?.()==='android')try{exact=(await LN.checkExactNotificationSetting())?.exact_alarm!=='denied'}catch{}
 return LN.schedule({notifications:exact?list:list.map(n=>({...n,isExactNotification:false}))})}
let nativeSig='',nativePermitted=false,nativeBusy=false,nativeExact=true;
function nativePlan(now=Date.now()){const ios=window.Capacitor?.getPlatform?.()==='ios',days=ios?6:14,max=ios?62:400,events=[];let d=localDateKey(new Date(now));for(let i=0;i<days;i++){const e=activeEntry(d);if(e)for(const ev of reminderEvents(d,e.times,state.preferences))if(ev.time.getTime()>now+30000)events.push(ev);for(const ev of nativeFriday(d))if(ev.time.getTime()>now+30000)events.push(ev);if(typeof fjNativeEvents==='function')for(const ev of fjNativeEvents(d))if(ev.time.getTime()>now+30000)events.push(ev);d=nextDateKey(d)}events.sort((a,b)=>a.time-b.time);return events.slice(0,max)}
function nativeNotifications(list){const out=list.map(ev=>({id:nativeId(ev.id),title:ev.title||('Salah · '+pn(ev.prayer)),body:ev.body||(ev.kind==='adhan'?nw('now'):nw('before')).replace('{p}',pn(ev.prayer)).replace('{m}',String(ev.minutes)),schedule:{at:ev.time,allowWhileIdle:true},extra:{prayer:ev.prayer||'',kind:ev.kind}}));if(list.length)out.push({id:999999,title:'Muslim Lanka',body:nw('refresh'),schedule:{at:new Date(list[list.length-1].time.getTime()+60000),allowWhileIdle:true}});return out}
async function scheduleNative(){const LN=window.Capacitor?.Plugins?.LocalNotifications;if(!LN||nativeBusy)return;nativeBusy=true;try{const list=nativePlan(),sig=JSON.stringify([state.lang,list.map(e=>e.id+'@'+e.time.getTime())]);let perm=await LN.checkPermissions();if(perm.display==='prompt'&&list.length)perm=await LN.requestPermissions();nativePermitted=perm.display==='granted';if(nativePermitted&&window.Capacitor?.getPlatform?.()==='android'&&typeof LN.checkExactNotificationSetting==='function'){try{const ex=await LN.checkExactNotificationSetting();const was=nativeExact;nativeExact=ex?.exact_alarm!=='denied';if(was!==nativeExact){nativeSig='';if(typeof planNativeSync==='function')planNativeSync()}}catch{nativeExact=true}}else nativeExact=true;if(sig===nativeSig&&nativePermitted)return;const pending=await LN.getPending();const mine=(pending.notifications||[]).filter(n=>!(n.id>=710000&&n.id<710200));if(mine.length)await LN.cancel({notifications:mine.map(n=>({id:n.id}))});nativeSig='';if(nativePermitted&&list.length){await nativeSchedule(LN,nativeNotifications(list));nativeSig=sig}}catch(e){nativeSig=''}finally{nativeBusy=false;try{paint()}catch{}}}
async function openExactSetting(){const LN=window.Capacitor?.Plugins?.LocalNotifications;try{await LN?.changeExactNotificationSetting?.()}catch{}}
function nativeOpenLink(e){const a=e.target?.closest?.('a[href]');if(!a)return;const href=a.getAttribute('href')||'';if(!/^https:\/\/(?:islamqa\.info|islamqa-info\.translate\.goog)(?:[\/?#]|$)/.test(href))return;const B=window.Capacitor?.Plugins?.Browser;if(!ML_NATIVE||!B?.open)return;e.preventDefault();Promise.resolve(B.open({url:href,toolbarColor:'#194c3e',presentationStyle:'popover'})).catch(()=>{window.open(href,'_blank')})}
if(ML_NATIVE&&typeof document.addEventListener==='function')document.addEventListener('click',nativeOpenLink,true);
function paintExact(show){let b=document.getElementById('exactAlarmButton');const s=document.getElementById('alertStatus');if(!s)return;if(!b){b=document.createElement('button');b.id='exactAlarmButton';b.type='button';b.className='secondary-button';b.style.marginTop='8px';b.onclick=openExactSetting;s.after(b)}b.textContent=nw('exactBtn');b.hidden=!show}
`;
const EXTRAS = fs.readFileSync(path.join(here, '..', 'src/native-extras.js'), 'utf8')
  .replace('@@POLICY@@', () => JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, 'data/privacy-policy.json'), 'utf8'))).replace(/</g, '\\u003c'))
  .replace('@@VERSION@@', JSON.parse(fs.readFileSync(path.join(here, '..', 'package.json'), 'utf8')).version + ' (' + version + ')');
swap("function viewData(){", NATIVE + EXTRAS + "function viewData(){");
swap("loadRemoteSettings();setInterval(()=>{if(!document.hidden)loadRemoteSettings()},900000);",
  "loadRemoteSettings();setInterval(()=>{if(!document.hidden)loadRemoteSettings()},900000);if(ML_NATIVE){scheduleNative();setInterval(scheduleNative,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleNative()})}");
// Reminder status line reflects the phone's notification permission, not the browser's.
swap("$('alertDot').classList.toggle('good',confirmed&&permitted);$('alertStatus').textContent=!state.zoneConfirmed?u('chooseZoneFirst'):!confirmed?u('noAlarm'):permitted?u('webAlerts'):u('notificationsOff');",
  "const okN=ML_NATIVE?nativePermitted:permitted;$('alertDot').classList.toggle('good',confirmed&&okN);$('alertStatus').textContent=!state.zoneConfirmed?u('chooseZoneFirst'):!confirmed?u('noAlarm'):ML_NATIVE?(okN?(nativeExact?nw('on'):nw('exact')):nw('off')):permitted?u('webAlerts'):u('notificationsOff');if(ML_NATIVE)paintExact(Boolean(state.zoneConfirmed&&confirmed&&okN&&!nativeExact));");
// Every server call must use the full address inside the app (a relative address would look inside the app itself).
// Generic on purpose: a feature added later cannot be forgotten, as the Quran, Ask a Scholar and boycott calls once were.
const calls = (h.match(/fetch\('\/?\?api=/g) || []).length;
h = h.replace(/fetch\('\/?\?api=([a-z-]+)/g, (_, api) => "fetch((ML_NATIVE?ML_API:'')+'?api=" + api);
if (calls < 14 || /fetch\((['"`])\/?\?/.test(h)) throw Error('a server call was not rewritten for the app (' + calls + ' rewritten)');
swap('src:url("/?asset=font-nastaleeq")', 'src:url("' + API + '?asset=font-nastaleeq")');
swap("await LN.schedule({notifications:list});localStorage.setItem('ml.plan.native'", "await nativeSchedule(LN,list);localStorage.setItem('ml.plan.native'");
swap("await LN.schedule({notifications:[{id:999990,title:n.title,body:n.body,schedule:{at:new Date(Date.now()+3000),allowWhileIdle:true}}]})", "await nativeSchedule(LN,[{id:999990,title:n.title,body:n.body,schedule:{at:new Date(Date.now()+3000),allowWhileIdle:true}}])");
// The camera scanner uses the barcode reader bundled with the app.
swap("async function hacScan(){hacStopCamera();", "async function hacScan(){if(ML_NATIVE)await nativeBarcode();hacStopCamera();");
swap("if('serviceWorker' in navigator && window.isSecureContext && location.hostname!=='appassets.androidplatform.net'){",
  "if(ML_NATIVE){offlineReady=true}else if('serviceWorker' in navigator && window.isSecureContext && location.hostname!=='appassets.androidplatform.net'){");
// Location-pause flag and Android-WebView hooks keep working; remote fetches above are the only network use.

// Privacy policy, About, sharing, back button and Friday reminder (mobile/src/native-extras.js), started after everything else.
swap("\nplanInit();</script>", "\nplanInit();if(ML_NATIVE)nativeStart();</script>");

const out = path.join(here, '..', 'www'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), h);
// The barcode reader (ZXing, MIT licence) ships inside the app. npm install provides it; store builds must have it.
const mods = path.join(here, '..', 'node_modules'), vendor = [['barcode-detector/dist/iife/ponyfill.js', 'barcode.js'], ['zxing-wasm/dist/reader/zxing_reader.wasm', 'zxing_reader.wasm']];
fs.rmSync(path.join(out, 'vendor'), { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
for (const [from, to] of vendor) { const f = path.join(mods, from);
  if (fs.existsSync(f)) fs.copyFileSync(f, path.join(out, 'vendor', to)); else if (process.env.ML_REQUIRE_VENDOR) throw Error('missing ' + from + ': run npm install in mobile/'); else console.log('note: ' + to + ' not bundled (npm install not run)'); }
console.log('mobile www/index.html written from', path.basename(source), Math.round(h.length / 1024) + ' KB');
