const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app/snapshots/live-v22.mjs','utf8').split("\n$('settingsButton').onclick=")[0];
const context=vm.createContext({localStorage:{getItem(){return null}}, Intl,Date,Math,console,window:{}});
vm.runInContext(src+'\nthis.g={state,live,validFix,usablePosition,fixFromEvent,suggestedZone,expireLocation,reading,qiblaBearing};',context);const g=context.g,now=Date.now(),f={lat:6.9271,lon:79.8612,accuracy:10,at:now};
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
test('fresh real fix accepted, stale/future/missing timestamp rejected',()=>{assert.ok(g.validFix(f,now));for(const x of [{...f,at:now-300001},{...f,at:now+5001},{...f,at:undefined},{...f,lat:91},{...f,lon:181},{...f,accuracy:-1},{...f,accuracy:Infinity}])assert.equal(g.validFix(x,now),false)});
test('geolocation event timestamp preserved, not promoted to receipt time',()=>{const p={coords:{latitude:f.lat,longitude:f.lon,accuracy:10},timestamp:now-1234};assert.equal(g.fixFromEvent(p,now).at,p.timestamp);p.timestamp=now-400000;assert.equal(g.fixFromEvent(p,now),null)});
test('stale fix cannot glow even with exact-heading sensor',()=>{g.live.pos={...f,at:now-300001};g.live.heading=g.qiblaBearing(f.lat,f.lon);g.live.headingAt=Date.now();g.live.quality=true;assert.equal(g.reading().aligned,false);assert.equal(g.reading().personal,false);assert.equal(g.expireLocation(),true);assert.equal(g.live.pos,null)});
test('poor accuracy or a paused location never illuminates alignment',()=>{g.live.pos={...f,accuracy:1001};assert.equal(g.reading().aligned,false);g.live.pos=f;g.live.pause=true;assert.equal(g.reading().personal,false);g.live.pause=false;assert.equal(g.reading().aligned,true)});
test('zone travel prompt is only a suggestion, low quality and overseas give none',()=>{g.state.zone=13;g.state.zoneConfirmed=true;assert.ok(g.suggestedZone(f)>=1);assert.equal(g.suggestedZone({...f,accuracy:5000}),null);assert.equal(g.suggestedZone({...f,lat:51.5,lon:-.1}),null);assert.equal(g.state.zone,13);assert.equal(g.state.zoneConfirmed,true)});
test('future or stale heading cannot glow',()=>{g.live.headingAt=Date.now()+5000;assert.equal(g.reading().heading,null);g.live.headingAt=Date.now()-12001;assert.equal(g.reading().aligned,false)});
console.log('TOTAL PASSED '+n)
