// Masjid directory metadata is independent of private Fajr records.
// Reviewed public facility evidence is keyed by the exact OpenStreetMap source URL.
const MASJID_METADATA=__MASJID_METADATA__;
const MASJID_FACILITIES=[
 {id:'ladies_prayer',key:'masjidLadiesPrayer',svg:[['path',{d:'M12 2c-5 0-5.7 6-6.7 10L3 20q9 5 18 0l-2.3-8C17.7 8 17 2 12 2Z',fill:'currentColor'}],['path',{d:'M8.5 8.5q3.5-5 7 0V12a3.5 4.5 0 0 1-7 0Z',fill:'#e5f0e8'}]]},
 {id:'vehicle_parking',key:'masjidParking',svg:[['path',{d:'M5 9 7 4h10l2 5 2 3v7h-3v2h-3v-2H9v2H6v-2H3v-7Z',fill:'currentColor'}],['path',{d:'m8 6-2 4h12l-2-4Z',fill:'#e5f0e8'}],['circle',{cx:6.5,cy:14,r:1.5,fill:'#e5f0e8'}],['circle',{cx:17.5,cy:14,r:1.5,fill:'#e5f0e8'}]]},
 {id:'wheelchair_access',key:'masjidWheelchair',svg:[['circle',{cx:10,cy:3.7,r:2.2,fill:'currentColor'}],['path',{d:'m10 7 1.4 7H17l4 6m-10-9h5.4M7.5 10.5a6 6 0 1 0 7.3 8.8',stroke:'currentColor','stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'}]]},
 {id:'ladies_washroom',key:'masjidLadiesWC',svg:[['path',{d:'M7 1.5C3.6 1.5 3.2 5 2.6 8L1.5 11q5.5 2.8 11 0l-1.1-3C10.8 5 10.4 1.5 7 1.5Z',fill:'currentColor'}],['ellipse',{cx:7,cy:7,rx:2,ry:2.6,fill:'#e5f0e8'}],['path',{d:'M4.6 13h4.8L13 20H9v3H7.8v-3H6.2v3H5v-3H1Z',fill:'currentColor'}],['path',{d:'m13 10 1 6 1.5-3 1.5 3 1-6M23 10.5Q19 8 19 13t4 2.5',stroke:'currentColor','stroke-width':1.45,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'}]]}
];
function masjidEvidence(e){
 if(!e||typeof e!=='object'||typeof e.source!=='string'||!e.source.trim()||e.source.length>240||typeof e.checked_on!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(e.checked_on))return false;
 const d=new Date(e.checked_on+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===e.checked_on&&e.checked_on<=localDateKey();
}
function masjidRecord(m){return Object.hasOwn(MASJID_METADATA,m.source_url)?MASJID_METADATA[m.source_url]:null}
function masjidCategory(m){
 const c=masjidRecord(m)?.category;if(masjidEvidence(c)&&['jumuah','taqiyah'].includes(c.value))return {value:c.value,evidence:c};
 if(m.unnamed||typeof m.name!=='string')return null;
 const n=m.name.normalize('NFKC').toLowerCase().replace(/[’‘ʼ]/g,"'");
 const j=/(?:^|[^a-z])(?:jum(?:u|m)?[\s'-]*a+h?)(?=$|[^a-z])/.test(n)||/(?:ஜும்ஆ|ஜும்மா|ஜுமு[- ]?ஆ|ජුම්මා|ජූමු[- ]?ආ)/.test(n);
 const t=/(?:^|[^a-z])(?:t(?:h)?a(?:q|k|kk|kh)i(?:y|yy)a[h]?)(?=$|[^a-z])/.test(n)||/(?:தக்கியா|තකියා)/.test(n);
 return j===t?null:{value:j?'jumuah':'taqiyah',evidence:null};
}
function masjidAvailable(m){
 const f=masjidRecord(m)?.facilities;
 return MASJID_FACILITIES.filter(x=>f&&Object.hasOwn(f,x.id)&&f[x.id]?.available===true&&masjidEvidence(f[x.id])).map(x=>({...x,evidence:f[x.id]}));
}
function masjidIcon(f){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:24,height:24,'aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,String(v));
 for(const [tag,attrs] of f.svg){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));svg.append(el)}return svg;
}
function masjidEvidenceSheet(title,e){
 const body=safeElement('div','masjid-facility-detail');
 if(e){body.append(safeElement('p','',u('masjidConfirmed')),safeElement('p','',u('masjidChecked')+': '+e.checked_on),safeElement('p','',u('masjidEvidence')+': '+e.source))}
 else body.append(safeElement('p','',u('masjidNameOnly')));
 openSheet(title,body);
}
function masjidCategoryBadge(m){
 const c=masjidCategory(m);if(!c)return null;
 const name=u(c.value==='jumuah'?'masjidJumuah':'masjidTaqiyah'),b=safeElement('button','masjid-category '+c.value,name);
 b.type='button';b.title=c.evidence?u('masjidConfirmed'):u('masjidNameOnly');b.setAttribute('aria-label',name+' · '+b.title);b.onclick=()=>masjidEvidenceSheet(name,c.evidence);return b;
}
function masjidFacilityRow(m){
 const f=masjidAvailable(m);if(!f.length)return null;
 const bar=safeElement('div','masjid-facilities');bar.setAttribute('role','group');bar.setAttribute('aria-label',u('masjidFacilities'));
 for(const item of f){const label=u(item.key),b=safeElement('button','masjid-facility');b.type='button';b.dataset.facility=item.id;b.title=label;b.setAttribute('aria-label',label);b.append(masjidIcon(item));b.onclick=()=>masjidEvidenceSheet(label,item.evidence);bar.append(b)}return bar;
}
function masjidFacilityLegend(){
 const body=safeElement('div','masjid-facility-detail');body.append(safeElement('p','',u('masjidOnlyConfirmed')),safeElement('p','',u('masjidNameOnly')));
 for(const f of MASJID_FACILITIES){const row=safeElement('div','masjid-legend-row'),tile=safeElement('span','masjid-facility');tile.append(masjidIcon(f));row.append(tile,safeElement('span','',u(f.key)));body.append(row)}
 openSheet(u('masjidFacilities'),body);
}
