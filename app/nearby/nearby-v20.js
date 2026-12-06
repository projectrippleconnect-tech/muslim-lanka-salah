const MOSQUE_SNAPSHOT=__SNAPSHOT__;
const mosqueWords={en:{directory:'Saved island-wide map directory',coverage:'Mapped locations, not a complete or official register.',search:'Search mosque names across Sri Lanka',refresh:'Update map directory',empty:'No matching mapped mosques. Check Maps or the official register.',near:'Showing mapped mosques within 25 km',named:'Mosque (unnamed on map)',failed:'Update unavailable; saved directory remains available.',updating:'Checking for a newer directory…',browse:'Search or browse without location; enable location for nearby results.',source:'© OpenStreetMap contributors · ODbL 1.0 · Geofabrik country extract. Distances are straight-line estimates. Confirm access and prayer arrangements locally.'},ta:{directory:'சேமித்த இலங்கை வரைபடப் பட்டியல்',coverage:'வரைபட இடங்கள்; முழுமையான அல்லது அதிகாரப்பூர்வ பதிவேடு அல்ல.',search:'இலங்கையில் பள்ளிவாசல் பெயர்களைத் தேடுங்கள்',refresh:'வரைபடப் பட்டியலைப் புதுப்பி',empty:'பொருந்தும் பள்ளிவாசல் இல்லை. Maps அல்லது அதிகாரப்பூர்வ பதிவேட்டைப் பார்க்கவும்.',near:'25 கி.மீ. சுற்றளவில் உள்ள பள்ளிவாசல்கள்',named:'பள்ளிவாசல் (வரைபடத்தில் பெயரில்லை)',failed:'புதுப்பிப்பு கிடைக்கவில்லை; சேமித்த பட்டியல் உள்ளது.',updating:'புதிய பட்டியலைச் சரிபார்க்கிறது…',browse:'இருப்பிடமின்றித் தேடவும்; அருகிலுள்ள இடங்களுக்கு இருப்பிடத்தை இயக்கவும்.',source:'© OpenStreetMap contributors · ODbL 1.0 · Geofabrik. தூரங்கள் நேர்கோட்டு மதிப்பீடுகள்.'},si:{directory:'සුරැකි දිවයින පුරා සිතියම් නාමාවලිය',coverage:'සිතියම්ගත ස්ථාන; සම්පූර්ණ හෝ නිල ලේඛනයක් නොවේ.',search:'ශ්‍රී ලංකාවේ මුස්ලිම් පල්ලි නම් සොයන්න',refresh:'සිතියම් නාමාවලිය යාවත්කාලීන කරන්න',empty:'ගැළපෙන සිතියම්ගත පල්ලි නැත. Maps හෝ නිල ලේඛනය බලන්න.',near:'කි.මී. 25 ඇතුළත සිතියම්ගත පල්ලි',named:'මුස්ලිම් පල්ලිය (සිතියමේ නම නැත)',failed:'යාවත්කාලීන කිරීම නොහැක; සුරැකි නාමාවලිය ඇත.',updating:'නව නාමාවලියක් පරීක්ෂා කරමින්…',browse:'ස්ථානය නොමැතිව සොයන්න; අසල ප්‍රතිඵල සඳහා ස්ථානය සක්‍රිය කරන්න.',source:'© OpenStreetMap contributors · ODbL 1.0 · Geofabrik. දුර සෘජු රේඛා ඇස්තමේන්තු වේ.'}};
function mosqueDataValid(data){
 if(!data||data.countrywide_extract!==true||data.partial!==true||data.license!=='ODbL 1.0'||data.source_url!=='https://www.openstreetmap.org/copyright'||!/^\d{4}-\d{2}-\d{2}$/.test(data.as_of)||data.as_of<MOSQUE_SNAPSHOT.as_of||!Array.isArray(data.items)||data.items.length<Math.floor(MOSQUE_SNAPSHOT.items.length*.8)||data.items.length>15000)return false;
 const ids=new Set();
 return data.items.every(x=>{if(!x||typeof x.name!=='string'||!x.name.trim()||x.name.length>200||!Number.isFinite(x.lat)||!Number.isFinite(x.lon)||x.lat<5.7||x.lat>10.1||x.lon<79.5||x.lon>82.2||!['node','way','relation'].includes(x.osm_type)||!Number.isSafeInteger(x.osm_id)||x.osm_id<=0||x.source_url!=='https://www.openstreetmap.org/'+x.osm_type+'/'+x.osm_id||x.license!=='ODbL 1.0'||ids.has(x.source_url))return false;ids.add(x.source_url);return true})
}
function mosqueQuery(s){return String(s||'').normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/g,' ')}
function mosqueMatches(items,pos,query){
 const q=mosqueQuery(query); const valid=pos&&Number.isFinite(pos.lat)&&Number.isFinite(pos.lon)&&pos.lat>=5.7&&pos.lat<=10.1&&pos.lon>=79.5&&pos.lon<=82.2;
 if(!q&&valid)return closestMosques(items,pos);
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
function renderNearby(){
 const list=$('mosqueResults');if(!list)return;
 initMosques();
 const status=$('mosqueStatus'),p=live.pos,words=mosqueWords[state.lang]||mosqueWords.en,data=live.mosques,search=$('mosqueSearchInput'),refresh=$('mosqueRefresh');
 const q=mosqueQuery(search?.value),items=mosqueMatches(data.items,p,q),valid=p&&p.lat>=5.7&&p.lat<=10.1&&p.lon>=79.5&&p.lon<=82.2;
 if(search){search.placeholder=words.search;search.setAttribute('aria-label',words.search)}
 if(refresh){refresh.textContent=words.refresh;refresh.disabled=!!live.mosquePending}
 let msg=words.directory+' · '+data.items.length+' · '+data.as_of+'. '+words.coverage;
 msg+=' '+(!items.length?words.empty:q?'':valid?words.near:words.browse);
 if(live.mosquePending)msg+=' '+words.updating;else if(live.mosqueError)msg+=' '+words.failed;
 status.textContent=msg;
 const source=$('mosqueSourceNote');if(source)source.textContent=words.source;
 const key=JSON.stringify(items.map(m=>[m.osm_id,m.osm_type,m.name,m.lat,m.lon,m.d===null?null:m.d.toFixed(1)]))+state.lang;if(list.dataset.key===key)return;
 list.dataset.key=key;list.replaceChildren();
 for(const m of items){
  const row=safeElement('div','mosque-row'),body=safeElement('div','mosque-name'),name=m.unnamed?words.named:m.name;
  body.append(safeElement('strong','',name));
  if(m.d!==null)body.append(safeElement('small','',m.d.toFixed(1)+' '+u('mosqueDistance')));
  const link=safeElement('a','mosque-attribution','OSM ↗');link.href='https://www.openstreetmap.org/'+m.osm_type+'/'+m.osm_id;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label',name+' · OpenStreetMap');body.append(link);
  row.append(safeElement('span','mosque-marker','⌖'),body,safeMapLink(name,m.lat,m.lon));list.append(row);
 }
}
