const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app/snapshots/live-v21.mjs','utf8').split("\n$('settingsButton').onclick=")[0];
const ctx=vm.createContext({localStorage:{getItem(){return '{}'}},Intl,Date,Math,console});
vm.runInContext(src+'\nthis.a={state,refEntry,activeEntry,ACJU_REFERENCE,RAMADAN_REFERENCE,ALL_ROWS};',ctx);
const a=ctx.a;let n=0;
function test(s,f){f();console.log('PASS '+s);n++}
const yearly=JSON.parse(fs.readFileSync('data/acju/acju-v20-current.json','utf8')),season=JSON.parse(fs.readFileSync('data/acju/acju-v20-ramadan.json','utf8'));
test('Complete 13 zones for every 2027 date, 403 Dec 2026 dates, no 2027 leap day',()=>{let c=0;for(const [m,zones] of Object.entries(yearly))for(const [z,s] of Object.entries(zones))for(const [d,times] of Object.entries(s.rows)){const date=m+'-'+d.padStart(2,'0');const e=a.refEntry(date,Number(z)),r=season[z]?.rows[date];assert.ok(e);assert.equal(e.ramadan,!!r);assert.deepEqual(Array.from(a.ALL_ROWS,p=>e.times[p]),r||times);assert.equal(e.url,r?season[z].url:s.url);c++}assert.equal(c,5148);assert.equal(a.refEntry('2027-02-29',1),null);assert.equal(a.refEntry('2028-01-01',1),null)});
test('494 published Ramadan dated rows; correct inclusive range; no false moon sighting inference',()=>{let c=0;for(let z=1;z<=13;z++){const s=season[z];for(const date of Object.keys(s.rows)){assert.ok(a.refEntry(date,z).ramadan);c++}assert.ok(!a.refEntry('2027-02-07',z).ramadan);assert.ok(!a.refEntry('2027-03-18',z).ramadan)}assert.equal(c,494)});
test('all five formerly conflicting Kurunegala files now source zone 06',()=>{for(const m of ['02','04','06','09','11']){const e=a.refEntry('2027-'+m+'-01',6);assert.ok(e);assert.match(e.url,/06\.-Kurunegala-/)}});
test('old monthly confirmation with altered times quarantined, same exact times retained',()=>{const d='2027-04-01';a.state.zone=6;const e=a.refEntry(d);a.state.tables[d+':zone6']={confirmed:true,verifiedBy:'user-month-review',times:{...e.times,fajr:'04:51'}};assert.equal(a.activeEntry(d),null);a.state.tables[d+':zone6'].times=e.times;assert.ok(a.activeEntry(d))});
test('no month-wide Ramadan confirmations, manual date confirmation preserved',()=>{const d='2027-02-10';a.state.zone=1;const times=a.refEntry(d).times;const e={confirmed:true,verifiedBy:'user-month-review',times};a.state.tables[d+':zone1']=e;assert.equal(a.activeEntry(d),null);e.verifiedBy='user';assert.equal(a.activeEntry(d),e)});
console.log('TOTAL PASSED '+n)
