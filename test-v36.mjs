import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync('live-v36.html','utf8'),js=fs.readFileSync('live-v36.mjs','utf8'),ts=fs.readFileSync('release/index.ts','utf8');
const base=fs.readFileSync('release/index-v35.ts','utf8'),prev=fs.readFileSync('live-v35.mjs','utf8');
const strip=s=>s.replace(/const salahHtml=".*";\n/,'');
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
test('server unchanged; embedded and extracted app exactly match',()=>{
 assert.equal(strip(ts),strip(base));assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]),html);
 assert.equal([...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].at(-1)[1],js);
});
test('private Fajr and location logic unchanged',()=>{
 for(const name of ['fjRenderTab','reminderEvents','refEntry','loadMosques','usablePosition','closestMosques','mosqueMatches']){
  const pattern=new RegExp('function '+name+'\\([^\\n]*');assert.equal(js.match(pattern)?.[0],prev.match(pattern)?.[0],name);
 }
});
const strings=JSON.parse(fs.readFileSync('v36/masjid-strings.json','utf8'));
test('English, Tamil and Sinhala labels all present',()=>{
 for(const l of ['ta','si'])for(const k of Object.keys(strings.en))assert.ok(strings[l][k],l+' '+k);
 for(const l of ['en','ta','si'])assert.ok(js.includes('Object.assign(UI.'+l+',{"masjidJumuah"'));
});
const source=fs.readFileSync('v36/masjid-facilities.js','utf8').replace('__MASJID_METADATA__','{}');
const ctx=vm.createContext({Date,localDateKey:()=>'2026-12-06'});
vm.runInContext(source+'\nthis.api={masjidCategory,masjidAvailable,masjidEvidence,MASJID_METADATA,MASJID_FACILITIES};',ctx);
const x=ctx.api,row=(name,more={})=>({name,source_url:'https://www.openstreetmap.org/way/123',...more});
test('explicit Jumu’ah or Taqiyah names only; no assumed default',()=>{
 for(const n of ['Jumma Masjid','Jumuah Mosque','Jummah Mosque',"Al-Noor Jum'aah Masjidh",'Jumu’ah Masjid','ஜும்ஆ பள்ளிவாசல்','ජුම්මා පල්ලිය'])assert.equal(x.masjidCategory(row(n)).value,'jumuah',n);
 for(const n of ['Masjid Thakiya','Takkiya Mosque','Thakiyya masjid','Taqiyah','தக்கியா','තකියා'])assert.equal(x.masjidCategory(row(n)).value,'taqiyah',n);
 for(const n of ['Jammiuth Thaqwa','Masjid Al-Noor','A jumaatest','Taqiyah Jumma Masjid'])assert.equal(x.masjidCategory(row(n)),null,n);
 assert.equal(x.masjidCategory(row('Jumma Masjid',{unnamed:true})),null);
});
const evidence={source:'Test evidence only',checked_on:'2026-12-06',available:true};
test('exactly four available icons; unknown and negative never shown',()=>{
 assert.equal(x.MASJID_FACILITIES.length,4);assert.equal(x.masjidAvailable(row('Mosque')).length,0);
 x.MASJID_METADATA[row('Mosque').source_url]={facilities:{ladies_prayer:evidence,vehicle_parking:evidence,wheelchair_access:evidence,ladies_washroom:evidence,unknown:evidence}};
 assert.deepEqual(Array.from(x.masjidAvailable(row('Mosque')),f=>f.id),['ladies_prayer','vehicle_parking','wheelchair_access','ladies_washroom']);
 const f=x.MASJID_METADATA[row('Mosque').source_url].facilities;
 f.ladies_prayer={...evidence,available:false};f.vehicle_parking={...evidence,checked_on:'2026-12-07'};f.wheelchair_access={...evidence,source:''};f.ladies_washroom={...evidence,available:'true'};
 assert.equal(x.masjidAvailable(row('Mosque')).length,0);
});
test('metadata uses exact OSM ID, not similarly named places',()=>{
 x.MASJID_METADATA[row('Mosque').source_url]={category:{...evidence,value:'taqiyah'},facilities:{ladies_prayer:evidence}};
 assert.equal(x.masjidCategory(row('Jumma Mosque')).value,'taqiyah');
 assert.equal(x.masjidAvailable(row('Mosque',{source_url:'https://www.openstreetmap.org/way/124'})).length,0);
 assert.equal(x.masjidCategory(row('Unknown',{source_url:'https://www.openstreetmap.org/way/124'})),null);
});
test('requires real date and source; no future date or invalid leap date',()=>{
 for(const d of ['2026-02-30','2026-12-07','bad','2026-2-1'])assert.equal(x.masjidEvidence({...evidence,checked_on:d}),false);
 assert.equal(x.masjidEvidence({...evidence,source:'   '}),false);assert.equal(x.masjidEvidence(evidence),true);
});
test('production metadata uses the review schema; every available item has evidence',()=>{
 const data=JSON.parse(fs.readFileSync('v36/masjid-facilities.json','utf8'));assert.equal(data.schema,1);
 for(const [url,r] of Object.entries(data.records)){
  assert.match(url,/^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/[1-9][0-9]*$/);
  const valid=e=>e&&typeof e.source==='string'&&e.source.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(e.checked_on);
  if(r.category)assert.ok(valid(r.category)&&['jumuah','taqiyah'].includes(r.category.value));
  for(const [id,e] of Object.entries(r.facilities||{}))assert.ok(x.MASJID_FACILITIES.some(f=>f.id===id)&&typeof e.available==='boolean'&&valid(e));
 }
});
test('only fixed SVG descriptors; evidence text is rendered as text',()=>{
 assert.ok(source.includes('document.createElementNS'));assert.ok(!/innerHTML|fetch\(|localStorage|sessionStorage|sendBeacon/.test(source));
});
test('all four icons have accessible labels, fixed SVG children and tap evidence',()=>{
 const el=tag=>({tag,attrs:{},children:[],dataset:{},append(...a){this.children.push(...a)},setAttribute(k,v){this.attrs[k]=v}});
 let sheet;
 const dom=vm.createContext({Date,localDateKey:()=>'2026-12-06',document:{createElementNS:(ns,tag)=>el(tag)},safeElement:(tag,cls,txt)=>({...el(tag),cls,text:txt}),u:k=>strings.en[k],openSheet:(title,body)=>{sheet={title,body}}});
 vm.runInContext(source+'\nthis.api={masjidFacilityRow,masjidCategoryBadge,MASJID_METADATA,MASJID_FACILITIES};',dom);
 const a=dom.api,m=row('Jumma Masjid');
 a.MASJID_METADATA[m.source_url]={facilities:Object.fromEntries(a.MASJID_FACILITIES.map(f=>[f.id,evidence]))};
 const bar=a.masjidFacilityRow(m);assert.equal(bar.children.length,4);
 for(const [i,b] of bar.children.entries()){
  const f=a.MASJID_FACILITIES[i];assert.equal(b.attrs['aria-label'],strings.en[f.key]);assert.equal(b.children[0].tag,'svg');assert.equal(b.children[0].attrs['aria-hidden'],'true');
  b.onclick();assert.equal(sheet.title,strings.en[f.key]);assert.ok(sheet.body.children.some(e=>e.text?.includes('Test evidence only')));
 }
 const badge=a.masjidCategoryBadge(m);badge.onclick();assert.equal(sheet.title,strings.en.masjidJumuah);assert.equal(sheet.body.children[0].text,strings.en.masjidNameOnly);
});
console.log('TOTAL PASSED '+count);
