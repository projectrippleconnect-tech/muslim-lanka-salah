// Compact ACJU zone picker: behaviour and artifact consistency, no browser needed.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('app/snapshots/live-v32.html','utf8'), mjs=fs.readFileSync('app/snapshots/live-v32.mjs','utf8'), ts=fs.readFileSync(fs.existsSync('release/index-v32.ts')?'release/index-v32.ts':'release/index.ts','utf8');  // after v32 ships, check its own copy
assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]),html);
assert.equal([...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].at(-1)[1],mjs);
const zones=Function(mjs.match(/const ZONES=\[[\s\S]*?\n\];/)[0]+';return ZONES')();
const source=mjs.match(/function openZonesNew\(\)\{[^\n]+/)[0]+'\n'+mjs.match(/function locationSheet\(\)\{[^\n]+/)[0];
assert.ok(!mjs.includes("const zoneHint=$('zoneHint')"));
for (const lang of ['en','ta','si']){
  const state={zone:7,zoneConfirmed:false}, labels=Object.fromEntries(['selectZone','useZone','again'].map(k=>[k,lang+':'+k]));
  let sheet=null,saved=null,closed=false,painted=false,scheduled=false;
  const safeElement=(tag,cls,text)=>({tag,cls,text,children:[],attrs:{},append(...els){this.children.push(...els)},setAttribute(k,v){this.attrs[k]=v}});
  const {locationSheet,openZonesNew}=Function('state','ZONES','safeElement','u','openSheet','persist','closeSheet','paint','scheduleForeground','toast',source+'\nreturn {locationSheet,openZonesNew}')(
    state,zones,safeElement,k=>labels[k],(title,box)=>{sheet={title,box}},()=>{saved={...state}},()=>{closed=true},()=>{painted=true},()=>{scheduled=true},()=>{});
  locationSheet();
  assert.equal(sheet.title,labels.selectZone);
  assert.deepEqual(sheet.box.children.map(el=>[el.tag,el.cls]),[['div','field'],['button','primary-button']]);
  const [field,button]=sheet.box.children, select=field.children[0];
  assert.equal(select.tag,'select'); assert.equal(select.id,'zoneSelect'); assert.equal(select.attrs['aria-label'],labels.selectZone);
  assert.deepEqual(select.children.map(opt=>opt.value),Array.from({length:13},(_,i)=>String(i+1)));
  assert.equal(select.value,'7'); assert.equal(button.text,labels.useZone);
  select.value='2'; assert.equal(state.zone,7); assert.equal(state.zoneConfirmed,false);
  button.onclick(); assert.deepEqual(saved,{zone:2,zoneConfirmed:true}); assert.ok(closed&&painted&&scheduled);
  openZonesNew(); assert.equal(sheet.box.children[0].children[0].value,'2');
  console.log('PASS',lang,'compact picker, explicit confirmation, persistence and accessibility');
}
