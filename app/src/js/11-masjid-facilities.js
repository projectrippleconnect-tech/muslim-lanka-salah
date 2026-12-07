// v37: masjid facility icons. Only approved facilities show (from ?api=facilities); anyone can suggest, the owner reviews.
// Icon drawings adapted from ChatGPT's PR #37. No account, name or location is sent; a suggestion carries only a random phone token.
const MASJID_FACILITIES=[
 {id:'ladies_prayer',key:'facLadiesPrayer',svg:[['path',{d:'M12 2c-5 0-5.7 6-6.7 10L3 20q9 5 18 0l-2.3-8C17.7 8 17 2 12 2Z',fill:'currentColor'}],['path',{d:'M8.5 8.5q3.5-5 7 0V12a3.5 4.5 0 0 1-7 0Z',fill:'#e5f0e8'}]]},
 {id:'vehicle_parking',key:'facParking',svg:[['path',{d:'M5 9 7 4h10l2 5 2 3v7h-3v2h-3v-2H9v2H6v-2H3v-7Z',fill:'currentColor'}],['path',{d:'m8 6-2 4h12l-2-4Z',fill:'#e5f0e8'}],['circle',{cx:6.5,cy:14,r:1.5,fill:'#e5f0e8'}],['circle',{cx:17.5,cy:14,r:1.5,fill:'#e5f0e8'}]]},
 {id:'wheelchair_access',key:'facWheelchair',svg:[['circle',{cx:10,cy:3.7,r:2.2,fill:'currentColor'}],['path',{d:'m10 7 1.4 7H17l4 6m-10-9h5.4M7.5 10.5a6 6 0 1 0 7.3 8.8',stroke:'currentColor','stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'}]]},
 {id:'ladies_washroom',key:'facLadiesWC',svg:[['circle',{cx:7,cy:4,r:2.6,fill:'currentColor'}],['path',{d:'M4.4 8h5.2L13 17H9.2v5H7.8v-5H6.2v5H4.8v-5H1Z',fill:'currentColor'}],['path',{d:'m13.5 7 1.1 7 1.6-3.6 1.6 3.6 1.1-7M23.2 7.6Q19.7 6 19.7 10.5t3.5 2.9',stroke:'currentColor','stroke-width':1.5,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'}]]}
];
const FAC_STRINGS={
 en:{facLadiesPrayer:'Ladies’ prayer area',facParking:'Vehicle parking',facWheelchair:'Wheelchair access',facLadiesWC:'Ladies’ washroom',facGroup:'Masjid facilities',facSuggest:'Suggest facilities',facAsk:'What does this masjid have?',facYes:'Yes',facNo:'No',facUnsure:'Not sure',facSend:'Send suggestion',facNote:'Suggestions are checked before they appear. No name, account or location is sent.',facNoIcon:'No icon means not yet confirmed, not that the facility is missing.',facThanks:'Thank you! Your suggestion will appear after it is checked.',facFail:'Could not send right now. Please try again later.',facLimit:'You have sent many suggestions today. Please try again tomorrow.',facPick:'Choose Yes or No for at least one facility.',facShown:'Reported by the community and approved on {d}. Please confirm locally.',facOwner:'Added by Muslim Lanka on {d}. Please confirm locally.',facSending:'Sending…'},
 ta:{facLadiesPrayer:'பெண்கள் தொழுகைப் பகுதி',facParking:'வாகனத் தரிப்பிடம்',facWheelchair:'சக்கர நாற்காலி அணுகல்',facLadiesWC:'பெண்கள் கழிப்பறை',facGroup:'பள்ளிவாசல் வசதிகள்',facSuggest:'வசதிகளைப் பரிந்துரைக்கவும்',facAsk:'இந்தப் பள்ளிவாசலில் என்ன வசதிகள் உள்ளன?',facYes:'ஆம்',facNo:'இல்லை',facUnsure:'தெரியாது',facSend:'பரிந்துரையை அனுப்பு',facNote:'பரிந்துரைகள் சரிபார்க்கப்பட்ட பின்னரே காட்டப்படும். பெயர், கணக்கு அல்லது இருப்பிடம் எதுவும் அனுப்பப்படாது.',facNoIcon:'குறியீடு இல்லாதது வசதி இல்லை என்று பொருளல்ல; இன்னும் உறுதிப்படுத்தப்படவில்லை.',facThanks:'நன்றி! சரிபார்த்த பின் உங்கள் பரிந்துரை காட்டப்படும்.',facFail:'இப்போது அனுப்ப முடியவில்லை. பின்னர் மீண்டும் முயற்சிக்கவும்.',facLimit:'இன்று நீங்கள் பல பரிந்துரைகளை அனுப்பியுள்ளீர்கள். நாளை மீண்டும் முயற்சிக்கவும்.',facPick:'குறைந்தது ஒரு வசதிக்கு ஆம் அல்லது இல்லை என்பதைத் தேர்ந்தெடுக்கவும்.',facShown:'சமூகத்தால் தெரிவிக்கப்பட்டு {d} அன்று அங்கீகரிக்கப்பட்டது. நேரில் உறுதிப்படுத்தவும்.',facOwner:'Muslim Lanka {d} அன்று சேர்த்தது. நேரில் உறுதிப்படுத்தவும்.',facSending:'அனுப்புகிறது…'},
 si:{facLadiesPrayer:'කාන්තා යාච්ඤා ස්ථානය',facParking:'වාහන නැවැත්වීම',facWheelchair:'රෝද පුටු ප්‍රවේශය',facLadiesWC:'කාන්තා වැසිකිළිය',facGroup:'පල්ලියේ පහසුකම්',facSuggest:'පහසුකම් යෝජනා කරන්න',facAsk:'මෙම පල්ලියේ ඇති පහසුකම් මොනවාද?',facYes:'ඔව්',facNo:'නැත',facUnsure:'නොදනිමි',facSend:'යෝජනාව යවන්න',facNote:'යෝජනා පෙන්වන්නේ පරීක්ෂා කිරීමෙන් පසුව පමණි. නමක්, ගිණුමක් හෝ ස්ථානයක් නොයවයි.',facNoIcon:'සංකේතයක් නොමැති වීමෙන් පහසුකම නැතැයි අදහස් නොවේ; එය තවම තහවුරු කර නැත.',facThanks:'ස්තූතියි! පරීක්ෂා කළ පසු ඔබේ යෝජනාව පෙන්වනු ඇත.',facFail:'දැන් යැවිය නොහැක. පසුව නැවත උත්සාහ කරන්න.',facLimit:'ඔබ අද යෝජනා බොහොමයක් යවා ඇත. හෙට නැවත උත්සාහ කරන්න.',facPick:'අවම වශයෙන් එක් පහසුකමක් සඳහා ඔව් හෝ නැත තෝරන්න.',facShown:'ප්‍රජාව විසින් දන්වා {d} දින අනුමත කරන ලදී. ස්ථානයෙන් තහවුරු කරගන්න.',facOwner:'Muslim Lanka විසින් {d} දින එක් කරන ලදී. ස්ථානයෙන් තහවුරු කරගන්න.',facSending:'යවමින්…'}
};
for(const l of ['en','ta','si'])Object.assign(UI[l],FAC_STRINGS[l]);
const FAC_IDS=MASJID_FACILITIES.map(f=>f.id);
let facState={map:new Map(),ver:0,pending:false,loaded:false};
function facValid(d){return d&&d.format===1&&Array.isArray(d.items)&&d.items.length<=20000&&d.items.every(x=>x&&typeof x.k==='string'&&/^(node|way|relation)\/\d{1,15}$/.test(x.k)&&FAC_IDS.includes(x.f)&&/^\d{4}-\d{2}-\d{2}$/.test(x.d)&&(x.s==='community'||x.s==='owner'))}
function facApply(d){const m=new Map();for(const x of d.items){if(!m.has(x.k))m.set(x.k,new Map());m.get(x.k).set(x.f,{d:x.d,s:x.s})}facState.map=m;facState.ver++}
function facInit(){if(facState.loaded)return;facState.loaded=true;try{const c=JSON.parse(localStorage.getItem('ml.facilities.v1')||'null');if(facValid(c))facApply(c)}catch{}}
async function loadFacilities(){facInit();if(facState.pending)return;facState.pending=true;
 try{const r=await fetch('?api=facilities',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});if(!r.ok)return;const d=await r.json();if(!facValid(d))return;facApply(d);try{localStorage.setItem('ml.facilities.v1',JSON.stringify(d))}catch{}renderNearby()}
 catch{}finally{facState.pending=false}}
function facKey(m){return m.osm_type+'/'+m.osm_id}
function facFor(m){facInit();const f=facState.map.get(facKey(m));return f?MASJID_FACILITIES.filter(x=>f.has(x.id)).map(x=>({...x,...f.get(x.id)})):[]}
function facIcon(f){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:22,height:22,'aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,String(v));
 for(const [tag,attrs] of f.svg){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));svg.append(el)}return svg;
}
function facDetail(f){const body=safeElement('div','fac-detail');const tile=safeElement('span','fac-icon fac-big');tile.append(facIcon(f));body.append(tile,safeElement('p','',u(f.s==='owner'?'facOwner':'facShown').split('{d}').join(f.d)));openSheet(u(f.key),body)}
function facRow(m,name){
 const have=facFor(m),bar=safeElement('div','fac-row');bar.setAttribute('role','group');bar.setAttribute('aria-label',u('facGroup'));
 for(const f of have){const label=u(f.key),b=safeElement('button','fac-icon');b.type='button';b.dataset.facility=f.id;b.title=label;b.setAttribute('aria-label',label);b.append(facIcon(f));b.onclick=()=>facDetail(f);bar.append(b)}
 const s=safeElement('button','fac-suggest',have.length?'＋':u('facSuggest'));s.type='button';s.dataset.facSuggest=facKey(m);s.setAttribute('aria-label',u('facSuggest')+' · '+name);s.title=u('facSuggest');s.onclick=()=>facSuggestSheet(m,name);bar.append(s);
 return bar;
}
function facDevice(){let t=null;try{t=localStorage.getItem('ml.device.v1')}catch{}if(!t||!/^[A-Za-z0-9_-]{22,64}$/.test(t)){const a=new Uint8Array(24);crypto.getRandomValues(a);t=btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');try{localStorage.setItem('ml.device.v1',t)}catch{}}return t}
function facSuggestSheet(m,name){
 const body=safeElement('div','fac-form'),answers={},have=facFor(m);
 body.append(safeElement('p','fac-ask',u('facAsk')));
 for(const f of MASJID_FACILITIES){
  const row=safeElement('div','fac-q'),head=safeElement('div','fac-qhead'),tile=safeElement('span','fac-icon');tile.append(facIcon(f));head.append(tile,safeElement('span','',u(f.key)));
  const seg=safeElement('div','fac-seg');seg.setAttribute('role','radiogroup');seg.setAttribute('aria-label',u(f.key));
  for(const [v,k] of [[true,'facYes'],[false,'facNo'],[null,'facUnsure']]){const b=safeElement('button','',u(k));b.type='button';b.setAttribute('role','radio');b.dataset.answer=String(v);b.setAttribute('aria-checked',String(v===null));
   b.onclick=()=>{if(v===null)delete answers[f.id];else answers[f.id]=v;for(const o of seg.children)o.setAttribute('aria-checked',String(o===b));msg.textContent=''};seg.append(b)}
  row.dataset.facility=f.id;row.append(head,seg);body.append(row);
 }
 const msg=safeElement('p','fac-msg','');msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');
 const send=safeElement('button','primary-button',u('facSend'));send.type='button';send.id='facSend';
 send.onclick=async()=>{const items=Object.entries(answers).map(([facility,available])=>({facility,available}));if(!items.length){msg.textContent=u('facPick');return}
  send.disabled=true;send.textContent=u('facSending');msg.textContent='';
  try{const r=await fetch('?api=facility-suggest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({osm:facKey(m),items,device:facDevice()}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
   if(r.ok){body.replaceChildren(safeElement('p','fac-thanks',u('facThanks')));return}
   msg.textContent=u(r.status===429?'facLimit':'facFail');
  }catch{msg.textContent=u('facFail')}
  send.disabled=false;send.textContent=u('facSend')};
 body.append(msg,send,safeElement('p','fac-note',u('facNote')));if(!have.length)body.append(safeElement('p','fac-note',u('facNoIcon')));
 openSheet(name,body);
}
