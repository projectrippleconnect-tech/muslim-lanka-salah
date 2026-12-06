const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('native/android-v21/native-app.mjs','utf8').split("\n$('settingsButton').onclick=")[0];
let submissions=[],enabled=true;
const ctx=vm.createContext({window:{},document:{addEventListener(){},getElementById(){return null}},localStorage:{getItem(){return null}},Intl,Date,Math,console,SalahNative:{enabled:()=>enabled,replacePlan:p=>{submissions.push(JSON.parse(p));return 'installed'},clearPlan:()=>{submissions.push(null);return 'clear'},status:()=> 'status'}});
vm.runInContext(src+'\nthis.a={state,nativePlan,nativeRefresh,refEntry,localDateKey,nextDateKey,activeEntry};',ctx);const a=ctx.a;
function check(n,f){f();console.log('PASS '+n)}
check('unconfirmed zone never schedules',()=>{a.state.zoneConfirmed=false;assert.equal(a.nativePlan(),null);a.nativeRefresh();assert.equal(submissions.at(-1),null)});
const today=a.localDateKey();a.state.zone=1;a.state.zoneConfirmed=true;
const times={fajr:'04:45',sunrise:'06:05',dhuhr:'12:00',asr:'15:15',maghrib:'18:00',isha:'19:15'};
check('unconfirmed and unrelated zone excluded',()=>{a.state.tables[today+':zone1']={times,confirmed:false};a.state.tables[today+':zone2']={times,confirmed:true,verifiedBy:'user'};assert.equal(a.nativePlan().days.length,0)});
check('only user-confirmed dated records supplied to local bridge',()=>{a.state.tables[today+':zone1']={times,confirmed:true,verifiedBy:'user'};const p=a.nativePlan();assert.equal(p.zone,1);assert.equal(p.days.length,1);assert.equal(p.days[0].date,today);assert.equal(p.days[0].userConfirmed,true);assert.ok(p.days[0].source.includes('acju.lk'));a.nativeRefresh();assert.equal(submissions.at(-1).days.length,1)});
check('same plan not rescheduled on each UI repaint',()=>{const n=submissions.length;a.nativeRefresh();assert.equal(submissions.length,n)});
check('change preferences replaces plan',()=>{a.state.preferences.fajr.before=false;a.nativeRefresh();assert.equal(submissions.at(-1).prefs.fajr.before,false)});
check('zone switch cancels old plan, opt out clears stored plan',()=>{a.state.zone=3;a.nativeRefresh();assert.equal(submissions.at(-1).days.length,0);enabled=false;a.nativeRefresh();assert.equal(submissions.at(-1),null)});
console.log('TOTAL PASSED 6');
