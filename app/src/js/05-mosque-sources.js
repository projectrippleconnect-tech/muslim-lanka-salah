// v60: more mosques. The OSM snapshot stays the base; two more sources are added to the same list:
//  'ovt' Overture Maps Places (open data, CDLA-Permissive-2.0): mosques OSM lacks, from public place listings. Positions can be approximate.
//  'ml'  added by people at the masjid and checked by Muslim Lanka before they appear (?api=community-mosques).
// Each source keeps its own label, so nothing is presented as more certain than it is. Not an official register.
const OVERTURE_MOSQUES=@@OVERTURE_MOSQUES@@;
const srcWords={
 en:{ovt:'From public place listings · position may be approximate',ml:'✓ Added at the masjid, checked by Muslim Lanka',add:'+ Add a missing masjid',addTitle:'Add a missing masjid',addIntro:'Standing at a masjid that is not listed? Add it here. Muslim Lanka checks every masjid before it appears.',addName:'Masjid name',addHere:'Your phone puts you here (within {n} m). This position is sent as the masjid’s location.',addNeedFix:'Waiting for your location… Turn on location and stand at the masjid.',addAcc:'Location is not precise yet (±{n} m). Step outside or wait a moment.',addNear:'Already listed {n} m away: {t}. Only add it if it is a different masjid.',addSend:'Send for checking',addSending:'Sending…',addThanks:'Thank you! The masjid will appear after Muslim Lanka checks it.',addFail:'Could not send right now. Please try again later.',addLimit:'You have added several masjids today. Please try again tomorrow.',addNoName:'Type the masjid’s name.',addNote:'Only the name and this one position are sent, with a random code that limits repeats. No account, phone number or location history.',sources:'Sources: OpenStreetMap contributors (ODbL), Overture Maps Foundation (CDLA-Permissive-2.0), and masjids added by the community and checked by Muslim Lanka. Not a complete or official register; confirm locally.'},
 ta:{ovt:'பொது இட பட்டியல்களிலிருந்து · இருப்பிடம் தோராயமாக இருக்கலாம்',ml:'✓ பள்ளிவாசலில் இருந்து சேர்க்கப்பட்டது, Muslim Lanka சரிபார்த்தது',add:'+ விடுபட்ட பள்ளிவாசலைச் சேர்க்கவும்',addTitle:'விடுபட்ட பள்ளிவாசலைச் சேர்க்கவும்',addIntro:'பட்டியலில் இல்லாத பள்ளிவாசலில் நிற்கிறீர்களா? இங்கே சேர்க்கவும். ஒவ்வொரு பள்ளிவாசலும் காட்டப்படுவதற்கு முன் Muslim Lanka சரிபார்க்கும்.',addName:'பள்ளிவாசலின் பெயர்',addHere:'உங்கள் தொலைபேசி உங்களை இங்கே காட்டுகிறது ({n} மீ. துல்லியம்). இந்த இடமே பள்ளிவாசலின் இருப்பிடமாக அனுப்பப்படும்.',addNeedFix:'இருப்பிடத்திற்காகக் காத்திருக்கிறது… இருப்பிடத்தை இயக்கி பள்ளிவாசலில் நிற்கவும்.',addAcc:'இருப்பிடம் இன்னும் துல்லியமாக இல்லை (±{n} மீ.). வெளியே வந்து சற்றுக் காத்திருக்கவும்.',addNear:'{n} மீ. தொலைவில் ஏற்கனவே உள்ளது: {t}. வேறு பள்ளிவாசல் என்றால் மட்டும் சேர்க்கவும்.',addSend:'சரிபார்க்க அனுப்பு',addSending:'அனுப்புகிறது…',addThanks:'நன்றி! Muslim Lanka சரிபார்த்த பின் பள்ளிவாசல் காட்டப்படும்.',addFail:'இப்போது அனுப்ப முடியவில்லை. பின்னர் மீண்டும் முயற்சிக்கவும்.',addLimit:'இன்று பல பள்ளிவாசல்களைச் சேர்த்துள்ளீர்கள். நாளை மீண்டும் முயற்சிக்கவும்.',addNoName:'பள்ளிவாசலின் பெயரைத் தட்டச்சு செய்யவும்.',addNote:'பெயரும் இந்த ஒரு இருப்பிடமும் மட்டுமே அனுப்பப்படும்; மீண்டும் மீண்டும் அனுப்புவதைக் கட்டுப்படுத்த ஒரு சீரற்ற குறியீடும். கணக்கு, தொலைபேசி எண் அல்லது இருப்பிட வரலாறு இல்லை.',sources:'ஆதாரங்கள்: OpenStreetMap contributors (ODbL), Overture Maps Foundation (CDLA-Permissive-2.0), சமூகம் சேர்த்து Muslim Lanka சரிபார்த்த பள்ளிவாசல்கள். முழுமையான அல்லது அதிகாரப்பூர்வ பதிவேடு அல்ல; நேரில் உறுதிப்படுத்தவும்.'},
 si:{ovt:'පොදු ස්ථාන ලැයිස්තුවලින් · පිහිටීම ආසන්න අගයක් විය හැක',ml:'✓ පල්ලියේ සිට එක් කළා, Muslim Lanka පරීක්ෂා කළා',add:'+ නැති පල්ලියක් එක් කරන්න',addTitle:'නැති පල්ලියක් එක් කරන්න',addIntro:'ලැයිස්තුවේ නැති පල්ලියක සිටිනවාද? මෙතැනින් එක් කරන්න. සෑම පල්ලියක්ම පෙන්වීමට පෙර Muslim Lanka පරීක්ෂා කරයි.',addName:'පල්ලියේ නම',addHere:'ඔබේ දුරකථනය ඔබ මෙහි සිටින බව පෙන්වයි (මී. {n} ඇතුළත). මෙම ස්ථානය පල්ලියේ පිහිටීම ලෙස යවයි.',addNeedFix:'ඔබේ ස්ථානය එනතුරු රැඳී සිටී… ස්ථානය සක්‍රිය කර පල්ලිය අසල සිටින්න.',addAcc:'ස්ථානය තවම නිවැරදි නැත (±මී. {n}). එළියට ගොස් මොහොතක් රැඳී සිටින්න.',addNear:'මී. {n} දුරින් දැනටමත් ඇත: {t}. වෙනත් පල්ලියක් නම් පමණක් එක් කරන්න.',addSend:'පරීක්ෂාවට යවන්න',addSending:'යවමින්…',addThanks:'ස්තූතියි! Muslim Lanka පරීක්ෂා කළ පසු පල්ලිය පෙන්වනු ඇත.',addFail:'දැන් යැවිය නොහැක. පසුව නැවත උත්සාහ කරන්න.',addLimit:'ඔබ අද පල්ලි කිහිපයක් එක් කර ඇත. හෙට නැවත උත්සාහ කරන්න.',addNoName:'පල්ලියේ නම ටයිප් කරන්න.',addNote:'යවන්නේ නම සහ මෙම එක් ස්ථානය පමණි, නැවත නැවත යැවීම සීමා කිරීමට අහඹු කේතයක් සමඟ. ගිණුමක්, දුරකථන අංකයක් හෝ ස්ථාන ඉතිහාසයක් නැත.',sources:'මූලාශ්‍ර: OpenStreetMap contributors (ODbL), Overture Maps Foundation (CDLA-Permissive-2.0), සහ ප්‍රජාව එක් කර Muslim Lanka පරීක්ෂා කළ පල්ලි. සම්පූර්ණ හෝ නිල ලේඛනයක් නොවේ; ප්‍රදේශයේදී තහවුරු කරන්න.'}
};
function sw(k){return (srcWords[state.lang]||srcWords.en)[k]||srcWords.en[k]}
function mosqueKey(m){return m.src==='ovt'||m.src==='ml'?m.key:m.osm_type+'/'+m.osm_id}
const COMMUNITY_DUP_M=80;
function communityValid(d){return Boolean(d&&d.format===1&&Array.isArray(d.items)&&d.items.length<=20000&&d.items.every(x=>x&&Number.isSafeInteger(x.id)&&x.id>0&&typeof x.name==='string'&&x.name.trim()&&x.name.length<=120&&Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.lat>=5.7&&x.lat<=10.1&&x.lon>=79.5&&x.lon<=82.2&&/^\d{4}-\d{2}-\d{2}$/.test(x.checked_on)))}
function communityInit(){if(live.community!==undefined)return;live.community=null;try{const c=JSON.parse(localStorage.getItem('ml.community.v1')||'null');if(communityValid(c))live.community=c}catch{}}
async function loadCommunityMosques(){communityInit();if(live.communityPending)return;live.communityPending=true;
 try{const base=typeof ML_NATIVE!=='undefined'&&ML_NATIVE?ML_API:'';const r=await fetch(base+'?api=community-mosques',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});if(!r.ok)return;const d=await r.json();if(!communityValid(d))return;live.community=d;live.mosqueAllCache=null;try{localStorage.setItem('ml.community.v1',JSON.stringify(d))}catch{}renderNearby()}
 catch{}finally{live.communityPending=false}}
/** Every mosque from every source, one list. OSM first; Overture rows hidden where a checked community masjid sits within 80 m. */
function allMosques(){communityInit();const osm=live.mosques?.items||MOSQUE_SNAPSHOT.items,comm=live.community?.items||[];
 const c=live.mosqueAllCache;if(c&&c.osm===osm&&c.comm===comm)return c.list;
 const ml=comm.map(x=>({src:'ml',key:'ml/'+x.id,name:x.name.trim(),lat:x.lat,lon:x.lon,checked:x.checked_on}));
 const ovt=OVERTURE_MOSQUES.items.map(([id,name,lat,lon,conf])=>({src:'ovt',key:'ovt/'+id,name,lat,lon,conf})).filter(o=>!ml.some(m=>Math.abs(m.lat-o.lat)<.002&&Math.abs(m.lon-o.lon)<.002&&geoKm(m.lat,m.lon,o.lat,o.lon)*1000<=COMMUNITY_DUP_M));
 const list=osm.concat(ovt,ml);live.mosqueAllCache={osm,comm,list};return list}
function mosqueSourceTag(m){if(m.src==='ovt')return safeElement('small','mosque-src mosque-src-ovt',sw('ovt'));if(m.src==='ml'){const t=safeElement('small','mosque-src mosque-src-ml',sw('ml'));t.title=m.checked;return t}
 const link=safeElement('a','mosque-attribution','OSM ↗');link.href='https://www.openstreetmap.org/'+m.osm_type+'/'+m.osm_id;link.target='_blank';link.rel='noopener noreferrer';return link}
function masjidAddDevice(){return typeof facDevice==='function'?facDevice():''}
function masjidAddSheet(){
 const body=safeElement('div','fac-form mosque-add');body.append(safeElement('p','fac-ask',sw('addIntro')));
 const lab=safeElement('label','mosque-add-label',sw('addName')),inp=document.createElement('input');inp.type='text';inp.maxLength=120;inp.autocomplete='off';inp.id='masjidAddName';inp.className='mosque-add-name';lab.append(inp);
 const where=safeElement('p','mosque-add-where',''),msg=safeElement('p','fac-msg','');msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');
 const send=safeElement('button','primary-button',sw('addSend'));send.type='button';send.id='masjidAddSend';inp.oninput=()=>{msg.textContent=''};
 let fix=null;
 const refresh=()=>{const p=usablePosition();fix=null;
  if(!p){where.textContent=sw('addNeedFix');send.disabled=true;return}
  if(!(p.accuracy<=50)){where.textContent=mFmt(sw('addAcc'),Math.round(p.accuracy));send.disabled=true;return}
  fix={lat:p.lat,lon:p.lon,accuracy:p.accuracy};let near=null;
  for(const m of allMosques()){if(Math.abs(m.lat-p.lat)>.001||Math.abs(m.lon-p.lon)>.001)continue;const d=geoKm(p.lat,p.lon,m.lat,m.lon)*1000;if(d<=80&&(!near||d<near.d))near={m,d}}
  where.textContent=mFmt(sw('addHere'),Math.round(p.accuracy))+(near?' '+mFmt(sw('addNear'),Math.round(near.d),0,near.m.unnamed?(mosqueWords[state.lang]||mosqueWords.en).named:near.m.name):'');
  if(send.textContent!==sw('addSending'))send.disabled=false};
 if(!usablePosition()&&!live.pause)startGps(true);
 const timer=setInterval(()=>{if(!body.isConnected){clearInterval(timer);return}refresh()},1500);refresh();
 send.onclick=async()=>{const name=inp.value.normalize('NFKC').replace(/\s+/g,' ').trim();if(!name){msg.textContent=sw('addNoName');inp.focus();return}if(!fix)return;
  send.disabled=true;send.textContent=sw('addSending');msg.textContent='';
  try{const base=typeof ML_NATIVE!=='undefined'&&ML_NATIVE?ML_API:'';const r=await fetch(base+'?api=masjid-add',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name,lat:Math.round(fix.lat*1e6)/1e6,lon:Math.round(fix.lon*1e6)/1e6,accuracy:Math.round(fix.accuracy),device:masjidAddDevice()}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
   if(r.ok){clearInterval(timer);body.replaceChildren(safeElement('p','fac-thanks',sw('addThanks')));return}
   msg.textContent=sw(r.status===429?'addLimit':'addFail')}catch{msg.textContent=sw('addFail')}
  send.textContent=sw('addSend');refresh()};
 body.append(lab,where,msg,send,safeElement('p','fac-note',sw('addNote')));
 openSheet(sw('addTitle'),body)}
