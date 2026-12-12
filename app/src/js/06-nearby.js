const mosqueWords={en:{directory:'Saved island-wide map directory',coverage:'Mapped locations, not a complete or official register.',search:'Search mosque names across Sri Lanka',refresh:'Update map directory',empty:'No matching mapped mosques. Check Maps or the official register.',near:'Showing mapped mosques within 25 km',named:'Mosque (unnamed on map)',failed:'Update unavailable; saved directory remains available.',updating:'Checking for a newer directory…',browse:'Search or browse without location; enable location for nearby results.',source:'© OpenStreetMap contributors · ODbL 1.0 · Geofabrik country extract. Distances are straight-line estimates. Confirm access and prayer arrangements locally.'},ta:{directory:'சேமித்த இலங்கை வரைபடப் பட்டியல்',coverage:'வரைபட இடங்கள்; முழுமையான அல்லது அதிகாரப்பூர்வ பதிவேடு அல்ல.',search:'இலங்கையில் பள்ளிவாசல் பெயர்களைத் தேடுங்கள்',refresh:'வரைபடப் பட்டியலைப் புதுப்பி',empty:'பொருந்தும் பள்ளிவாசல் இல்லை. Maps அல்லது அதிகாரப்பூர்வ பதிவேட்டைப் பார்க்கவும்.',near:'25 கி.மீ. சுற்றளவில் உள்ள பள்ளிவாசல்கள்',named:'பள்ளிவாசல் (வரைபடத்தில் பெயரில்லை)',failed:'புதுப்பிப்பு கிடைக்கவில்லை; சேமித்த பட்டியல் உள்ளது.',updating:'புதிய பட்டியலைச் சரிபார்க்கிறது…',browse:'இருப்பிடமின்றித் தேடவும்; அருகிலுள்ள இடங்களுக்கு இருப்பிடத்தை இயக்கவும்.',source:'© OpenStreetMap contributors · ODbL 1.0 · Geofabrik. தூரங்கள் நேர்கோட்டு மதிப்பீடுகள்.'},si:{directory:'සුරැකි දිවයින පුරා සිතියම් නාමාවලිය',coverage:'සිතියම්ගත ස්ථාන; සම්පූර්ණ හෝ නිල ලේඛනයක් නොවේ.',search:'ශ්‍රී ලංකාවේ මුස්ලිම් පල්ලි නම් සොයන්න',refresh:'සිතියම් නාමාවලිය යාවත්කාලීන කරන්න',empty:'ගැළපෙන සිතියම්ගත පල්ලි නැත. Maps හෝ නිල ලේඛනය බලන්න.',near:'කි.මී. 25 ඇතුළත සිතියම්ගත පල්ලි',named:'මුස්ලිම් පල්ලිය (සිතියමේ නම නැත)',failed:'යාවත්කාලීන කිරීම නොහැක; සුරැකි නාමාවලිය ඇත.',updating:'නව නාමාවලියක් පරීක්ෂා කරමින්…',browse:'ස්ථානය නොමැතිව සොයන්න; අසල ප්‍රතිඵල සඳහා ස්ථානය සක්‍රිය කරන්න.',source:'© OpenStreetMap contributors · ODbL 1.0 · Geofabrik. දුර සෘජු රේඛා ඇස්තමේන්තු වේ.'}};
function mosqueDataValid(data){
 if(!data||data.countrywide_extract!==true||data.partial!==true||data.license!=='ODbL 1.0'||data.source_url!=='https://www.openstreetmap.org/copyright'||!/^\d{4}-\d{2}-\d{2}$/.test(data.as_of)||data.as_of<MOSQUE_SNAPSHOT.as_of||!Array.isArray(data.items)||data.items.length<Math.floor(MOSQUE_SNAPSHOT.items.length*.8)||data.items.length>15000)return false;
 const ids=new Set();
 return data.items.every(x=>{if(!x||typeof x.name!=='string'||!x.name.trim()||x.name.length>200||!Number.isFinite(x.lat)||!Number.isFinite(x.lon)||x.lat<5.7||x.lat>10.1||x.lon<79.5||x.lon>82.2||!['node','way','relation'].includes(x.osm_type)||!Number.isSafeInteger(x.osm_id)||x.osm_id<=0||x.source_url!=='https://www.openstreetmap.org/'+x.osm_type+'/'+x.osm_id||x.license!=='ODbL 1.0'||ids.has(x.source_url))return false;ids.add(x.source_url);return true})
}
function mosqueQuery(s){return String(s||'').normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/g,' ')}
function mosqueMatches(items,pos,query){
 const q=mosqueQuery(query); const valid=pos&&Number.isFinite(pos.lat)&&Number.isFinite(pos.lon)&&pos.lat>=5.7&&pos.lat<=10.1&&pos.lon>=79.5&&pos.lon<=82.2;
 if(!q&&valid){const all=closestAllMosques(items,pos);live.mosqueTotal=all.length;live.mosqueAll=all;return all.slice(0,live.mosqueShow||25)}
 live.mosqueTotal=0;live.mosqueAll=null;
 return items.filter(m=>!q||mosqueQuery(m.name).includes(q)).map(m=>({...m,d:valid?geoKm(pos.lat,pos.lon,m.lat,m.lon):null})).sort((a,b)=>valid?a.d-b.d:a.name.localeCompare(b.name)).slice(0,20);
}
function initMosques(){
 if(live.mosques)return;
 live.mosques=MOSQUE_SNAPSHOT;
 try{const c=JSON.parse(localStorage.getItem('ml.mosques.v2')||'null');if(c&&mosqueDataValid(c.data))live.mosques=c.data}catch{}
}
async function loadMosques(force=false){
 initMosques();renderNearby();if(!force||live.mosquePending)return;
 live.mosquePending=true;live.mosqueError=false;renderNearby();
 try{const res=await fetch('?api=mosques',{signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error('map unavailable');const data=await res.json();if(!mosqueDataValid(data)||data.as_of<live.mosques.as_of)throw Error('invalid data');live.mosques=data;try{localStorage.setItem('ml.mosques.v2',JSON.stringify({data}))}catch{}}
 catch{live.mosqueError=true}finally{live.mosquePending=false;renderNearby()}
}
/** Radius slider (1-50 km). Built once per language so dragging never loses the thumb; moves update the list live. */
function mosqueSlider(box,r){if(box.dataset.lang!==state.lang){box.dataset.lang=state.lang;const lab=safeElement('label','mosque-rlabel'),txt=safeElement('span','',''),inp=document.createElement('input');txt.id='mosqueRadiusText';inp.type='range';inp.id='mosqueRadiusRange';inp.min=String(MOSQUE_RMIN);inp.max=String(MOSQUE_RMAX);inp.step='1';inp.className='mosque-range';inp.oninput=()=>{const v=Math.round(Number(inp.value));if(!(v>=MOSQUE_RMIN&&v<=MOSQUE_RMAX))return;try{localStorage.setItem('ml.mosqueRadius',String(v))}catch{}live.mosqueShow=25;renderNearby()};lab.append(txt,inp);box.replaceChildren(lab)}const inp=$('mosqueRadiusRange'),txt=$('mosqueRadiusText');if(inp&&document.activeElement!==inp)inp.value=String(r);if(inp){inp.setAttribute('aria-valuetext',r+' km');inp.setAttribute('aria-label',u('mosqueRadiusL'))}if(txt)txt.textContent=mFmt(u('mosqueWithinR'),0,r)}
function mFmt(s,n,r,t){return s.split('{n}').join(String(n)).split('{r}').join(String(r)).split('{t}').join(String(t??n))}
function renderNearby(){
 const list=$('mosqueResults');if(!list)return;
 initMosques();
 const status=$('mosqueStatus'),p=usablePosition(),words=mosqueWords[state.lang]||mosqueWords.en,data=live.mosques,search=$('mosqueSearchInput'),refresh=$('mosqueRefresh');
 const q=mosqueQuery(search?.value),items=mosqueMatches(allMosques(),p,q),valid=p&&p.lat>=5.7&&p.lat<=10.1&&p.lon>=79.5&&p.lon<=82.2;
 if(search){search.placeholder=u('mosqueSearch');search.setAttribute('aria-label',u('mosqueSearch'))}
 const rad=$('mosqueRadius'),r=mosqueRadius();if(rad){rad.hidden=!valid||!!q;mosqueSlider(rad,r)}
 const total=live.mosqueTotal||items.length;
 status.textContent=q?(items.length?'':u('mosqueNoMatch')):valid?(items.length?(total>items.length?mFmt(u('mosqueShowing'),items.length,r,total):mFmt(u('mosqueFound'),items.length,r)):mFmt(u('mosqueNoneR'),0,r)):u('mosqueNoLoc');status.hidden=!status.textContent;
 const source=$('mosqueSourceNote');if(source)source.textContent=sw('sources');const cred=$('mosqueCredit');if(cred)cred.textContent='© OpenStreetMap contributors · ODbL · © Overture Maps Foundation · '+u('mosqueNotOfficial');
 const key=JSON.stringify(items.map(m=>[mosqueKey(m),m.name,m.lat,m.lon,m.d===null?null:m.d.toFixed(1)]))+state.lang+mlRemote.maps.enabled+mlRemote.photos.enabled+(mosqueMapState?.open?1:0)+'f'+facState.ver+'t'+total+'r'+r;if(list.dataset.key===key)return;
 list.dataset.key=key;list.replaceChildren();renderMosqueMap(valid&&!q&&live.mosqueAll?live.mosqueAll:items,valid?p:null,valid&&!q?r:null);
 for(const m of items){
  const row=safeElement('div','mosque-row'),body=safeElement('div','mosque-name'),name=m.unnamed?words.named:m.name;
  body.append(safeElement('strong','',name));
  if(m.d!==null)body.append(safeElement('small','',m.d.toFixed(1)+' '+u('mosqueDistance')));
  // v60: facility suggestions and photos are keyed to OSM objects, so other sources show their source label only.
  const tag=mosqueSourceTag(m);if(m.src)body.append(tag);else{tag.setAttribute('aria-label',name+' · OpenStreetMap');body.append(facRow(m,name),tag)}
  row.dataset.src=m.src||'osm';
  row.append(mosqueThumb(m),body,safeMapLink(name,m.lat,m.lon,m.d));list.append(row);
 }
 // More within the distance than listed: show the next 25.
 if(!q&&valid&&total>items.length){const more=safeElement('button','secondary-button mosque-more',mFmt(u('mosqueMore'),Math.min(25,total-items.length),r));more.type='button';
  more.onclick=()=>{live.mosqueShow=(live.mosqueShow||25)+25;renderNearby()};list.append(more)}
 // v60: someone at an unlisted masjid can add it; Muslim Lanka checks it before it appears.
 if(!q){const add=safeElement('button','secondary-button mosque-add-button',sw('add'));add.type='button';add.id='masjidAddOpen';add.onclick=masjidAddSheet;list.append(add)}
}
function openNearby(){selectTab('nearby');if(!live.pause&&live.geo!=='denied')startGps();loadMosques();loadFacilities();loadCommunityMosques();renderNearby()}
function initLive(){$('mosqueSearchInput').addEventListener('input',renderNearby);initMosqueMap();for(const el of document.querySelectorAll('[data-live-dial]'))el.innerHTML=compassSVG();$('stickyCompass').onclick=startQiblaNew;$('stickyPrayerButton').onclick=()=>{selectTab('today');$('todayTab').scrollTop=0};$('heroQibla').onclick=startQiblaNew;$('gpsState').onclick=locationSheet;$('locationButton').onclick=locationSheet;$('mosqueLink').onclick=()=>{if(!live.pos)startGps(true);loadMosques();renderNearby();$('mosqueResults').scrollIntoView({block:'nearest'})};$('mosqueMaps').onclick=()=>mapsSearch(live.pos?'mosque near '+live.pos.lat.toFixed(3)+','+live.pos.lon.toFixed(3):'mosque near me Sri Lanka');$('nearbyGps').onclick=()=>{startGps(true);loadMosques()};document.querySelectorAll('.nav-button[data-tab="nearby"]').forEach(b=>b.onclick=openNearby);$('locationStop').onclick=()=>{if(!live.pause)stopGps(true);else startGps(true);$('locationStop').textContent=u(live.pause?'resumeLocation':'stopLocation')};document.addEventListener('visibilitychange',()=>{if(document.hidden){stopGps();live.pos=null;live.aligned=false;detachOrientation()}else{if(!live.pause&&live.geo!=='denied')startGps();startSensor();updateCompass()}});window.addEventListener('pagehide',()=>{stopGps();live.pos=null;live.aligned=false;detachOrientation()});window.addEventListener('pageshow',()=>{if(!document.hidden){if(!live.pause&&live.geo!=='denied')startGps();startSensor()}});setInterval(()=>{if(!document.hidden){expireLocation();updateCompass()}},1000);startSensor();if(!live.pause)startGps();updateCompass();}

