// ---- Muslim Lanka LIVE (phase 1, docs/LIVE-PLAN.md): announcements from official and trusted sources, reviewed before they
// appear. The feed is one cached JSON (?api=live); district, saved items and the last copy stay on this phone only.
// Shared links (?live=<id>) open the item even for people who have never used the app. Nothing here is personal. ----
var liveReady=false; // paint() can run before this file's constants exist; LIVE paints only once liveInit has run
var lv={data:null,loading:null,error:false,offline:false,cat:'all',more:false,q:'',shown:30,shared:null};
const LIVE_STORE='ml.live.v1',LIVE_FEED='ml.live.feed.v1',LIVE_SITE='https://muslim-lanka-live.vercel.app/';
const LIVE_CATS=['official','community','local','education','jobs','halal','alerts','hajj','events','services'];
const LIVE_MAIN=['all','official','community','local','education','jobs','halal'],LIVE_MORE=['alerts','hajj','events','services','saved'];
const LIVE_DISTRICTS={ampara:['Ampara','அம்பாறை','අම්පාර'],anuradhapura:['Anuradhapura','அனுராதபுரம்','අනුරාධපුර'],badulla:['Badulla','பதுளை','බදුල්ල'],batticaloa:['Batticaloa','மட்டக்களப்பு','මඩකලපුව'],colombo:['Colombo','கொழும்பு','කොළඹ'],galle:['Galle','காலி','ගාල්ල'],gampaha:['Gampaha','கம்பஹா','ගම්පහ'],hambantota:['Hambantota','அம்பாந்தோட்டை','හම්බන්තොට'],jaffna:['Jaffna','யாழ்ப்பாணம்','යාපනය'],kalutara:['Kalutara','களுத்துறை','කළුතර'],kandy:['Kandy','கண்டி','මහනුවර'],kegalle:['Kegalle','கேகாலை','කෑගල්ල'],kilinochchi:['Kilinochchi','கிளிநொச்சி','කිලිනොච්චිය'],kurunegala:['Kurunegala','குருநாகல்','කුරුණෑගල'],mannar:['Mannar','மன்னார்','මන්නාරම'],matale:['Matale','மாத்தளை','මාතලේ'],matara:['Matara','மாத்தறை','මාතර'],monaragala:['Monaragala','மொனராகலை','මොණරාගල'],mullaitivu:['Mullaitivu','முல்லைத்தீவு','මුලතිව්'],nuwaraeliya:['Nuwara Eliya','நுவரெலியா','නුවරඑළිය'],polonnaruwa:['Polonnaruwa','பொலன்னறுவை','පොළොන්නරුව'],puttalam:['Puttalam','புத்தளம்','පුත්තලම'],ratnapura:['Ratnapura','இரத்தினபுரி','රත්නපුර'],trincomalee:['Trincomalee','திருகோணமலை','ත්‍රිකුණාමලය'],vavuniya:['Vavuniya','வவுனியா','වව්නියාව']};
Object.assign(UI.en,{liveNav:'LIVE',liveEyebrow:'MUSLIM LANKA',liveSub:'Everything that matters',liveSearch:'Search LIVE',liveAllLk:'All Sri Lanka',liveDistrict:'Your district',liveEmpty:'Nothing here yet. LIVE shows only announcements from official and trusted sources.',liveNoMatch:'No announcements match.',liveLoading:'Loading…',liveOffline:'Showing the copy saved on this phone. Check your connection.',liveUnavailable:'LIVE is not available right now.',liveViewAll:'View all',liveImportant:'Important',liveFrom:'From {src}',liveOpenSource:'Open the original',liveShare:'Share',liveSave:'Save',liveSavedBtn:'Saved',liveReport:'Report a mistake',liveReportWhy:'What is wrong?',live_wrong:'Wrong information',live_outdated:'Out of date',live_offensive:'Offensive',live_other:'Something else',liveReportThanks:'Thank you. We will check it.',liveReportLimit:'Thank you. You have sent several reports today; please try again tomorrow.',liveReportFail:'Could not send. Please try again.',livePublished:'Published',liveUpdated:'Updated',liveEvent:'Date',liveDeadline:'Closing date',liveEnded:'This announcement has ended.',liveNote:'Muslim Lanka summarises announcements and links to the original. Please check the source before you act.',liveCopied:'Link copied',liveGone:'This announcement is no longer available.',liveMore:'More',liveShowMore:'Show more',liveNoSaved:'No saved announcements. Tap Save on one to keep it here, on this phone only.',liveGetApp:'Prayer times, Qibla, halal directory and LIVE in Tamil, Sinhala and English. Free, no ads, no sign-up.',liveOpenApp:'Open Muslim Lanka',
 live_all:'All',live_official:'Official',live_community:'Community',live_local:'Local',live_education:'Education',live_jobs:'Jobs',live_halal:'Halal',live_alerts:'Alerts',live_hajj:'Hajj & Umrah',live_events:'Events',live_services:'Services',live_saved:'Saved'});
Object.assign(UI.ta,{liveNav:'LIVE',liveEyebrow:'முஸ்லிம் லங்கா',liveSub:'முக்கியமான அனைத்தும்',liveSearch:'LIVE இல் தேடுக',liveAllLk:'முழு இலங்கை',liveDistrict:'உங்கள் மாவட்டம்',liveEmpty:'இங்கு இன்னும் எதுவும் இல்லை. LIVE அதிகாரப்பூர்வ மற்றும் நம்பகமான மூலங்களின் அறிவிப்புகளை மட்டுமே காட்டும்.',liveNoMatch:'பொருந்தும் அறிவிப்புகள் இல்லை.',liveLoading:'ஏற்றப்படுகிறது…',liveOffline:'இந்தத் தொலைபேசியில் சேமித்த நகல் காட்டப்படுகிறது. இணைப்பைச் சரிபார்க்கவும்.',liveUnavailable:'LIVE இப்போது கிடைக்கவில்லை.',liveViewAll:'அனைத்தையும் காண்க',liveImportant:'முக்கியம்',liveFrom:'{src} இலிருந்து',liveOpenSource:'மூலத்தைத் திற',liveShare:'பகிர்',liveSave:'சேமி',liveSavedBtn:'சேமிக்கப்பட்டது',liveReport:'தவறைத் தெரிவி',liveReportWhy:'என்ன தவறு?',live_wrong:'தவறான தகவல்',live_outdated:'காலாவதியானது',live_offensive:'புண்படுத்துவது',live_other:'வேறு ஏதாவது',liveReportThanks:'நன்றி. நாங்கள் சரிபார்ப்போம்.',liveReportLimit:'நன்றி. இன்று பல முறை தெரிவித்துள்ளீர்கள்; நாளை மீண்டும் முயற்சிக்கவும்.',liveReportFail:'அனுப்ப முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',livePublished:'வெளியிடப்பட்டது',liveUpdated:'புதுப்பிக்கப்பட்டது',liveEvent:'தேதி',liveDeadline:'இறுதித் தேதி',liveEnded:'இந்த அறிவிப்பு முடிந்துவிட்டது.',liveNote:'முஸ்லிம் லங்கா அறிவிப்புகளைச் சுருக்கி மூலத்துடன் இணைக்கிறது. செயல்படும் முன் மூலத்தைச் சரிபார்க்கவும்.',liveCopied:'இணைப்பு நகலெடுக்கப்பட்டது',liveGone:'இந்த அறிவிப்பு இனி கிடைக்காது.',liveMore:'மேலும்',liveShowMore:'மேலும் காட்டு',liveNoSaved:'சேமித்த அறிவிப்புகள் இல்லை. ஒரு அறிவிப்பில் சேமி என்பதைத் தட்டினால் அது இந்தத் தொலைபேசியில் மட்டும் இருக்கும்.',liveGetApp:'தொழுகை நேரங்கள், கிப்லா, ஹலால் பட்டியல், LIVE — தமிழ், சிங்களம், ஆங்கிலத்தில். இலவசம், விளம்பரம் இல்லை, பதிவு தேவையில்லை.',liveOpenApp:'முஸ்லிம் லங்காவைத் திற',
 live_all:'அனைத்தும்',live_official:'அதிகாரப்பூர்வ',live_community:'சமூகம்',live_local:'உள்ளூர்',live_education:'கல்வி',live_jobs:'வேலைவாய்ப்பு',live_halal:'ஹலால்',live_alerts:'எச்சரிக்கைகள்',live_hajj:'ஹஜ் & உம்ரா',live_events:'நிகழ்வுகள்',live_services:'சேவைகள்',live_saved:'சேமித்தவை'});
Object.assign(UI.si,{liveNav:'LIVE',liveEyebrow:'මුස්ලිම් ලංකා',liveSub:'වැදගත් සියල්ල',liveSearch:'LIVE හි සොයන්න',liveAllLk:'මුළු ශ්‍රී ලංකාව',liveDistrict:'ඔබේ දිස්ත්‍රික්කය',liveEmpty:'මෙහි තවම කිසිවක් නැත. LIVE පෙන්වන්නේ නිල සහ විශ්වාසදායී මූලාශ්‍රවල නිවේදන පමණි.',liveNoMatch:'ගැළපෙන නිවේදන නැත.',liveLoading:'පූරණය වෙමින්…',liveOffline:'මෙම දුරකථනයේ සුරැකි පිටපත පෙන්වයි. සම්බන්ධතාවය පරීක්ෂා කරන්න.',liveUnavailable:'LIVE දැන් ලබා ගත නොහැක.',liveViewAll:'සියල්ල බලන්න',liveImportant:'වැදගත්',liveFrom:'{src} වෙතින්',liveOpenSource:'මුල් පිටපත විවෘත කරන්න',liveShare:'බෙදාගන්න',liveSave:'සුරකින්න',liveSavedBtn:'සුරැකිණි',liveReport:'වැරැද්දක් වාර්තා කරන්න',liveReportWhy:'වැරැද්ද කුමක්ද?',live_wrong:'වැරදි තොරතුරු',live_outdated:'යල් පැන ගිය',live_offensive:'අපහාසාත්මක',live_other:'වෙනත් දෙයක්',liveReportThanks:'ස්තූතියි. අපි එය පරීක්ෂා කරන්නෙමු.',liveReportLimit:'ස්තූතියි. ඔබ අද වාර්තා කිහිපයක් යැවූ බැවින් හෙට නැවත උත්සාහ කරන්න.',liveReportFail:'යැවිය නොහැකි විය. නැවත උත්සාහ කරන්න.',livePublished:'ප්‍රකාශිතයි',liveUpdated:'යාවත්කාලීන කළේ',liveEvent:'දිනය',liveDeadline:'අවසන් දිනය',liveEnded:'මෙම නිවේදනය අවසන් වී ඇත.',liveNote:'මුස්ලිම් ලංකා නිවේදන සාරාංශ කර මුල් පිටපතට සබැඳි ලබා දෙයි. ක්‍රියා කිරීමට පෙර මූලාශ්‍රය පරීක්ෂා කරන්න.',liveCopied:'සබැඳිය පිටපත් කළා',liveGone:'මෙම නිවේදනය තවදුරටත් ලබා ගත නොහැක.',liveMore:'තවත්',liveShowMore:'තවත් පෙන්වන්න',liveNoSaved:'සුරැකි නිවේදන නැත. නිවේදනයක සුරකින්න තට්ටු කළ විට එය මෙම දුරකථනයේ පමණක් තබා ගනී.',liveGetApp:'සලාත් වේලාවන්, කිබ්ලා, හලාල් නාමාවලිය සහ LIVE — දෙමළ, සිංහල සහ ඉංග්‍රීසියෙන්. නොමිලේ, දැන්වීම් නැත, ලියාපදිංචිය අවශ්‍ය නැත.',liveOpenApp:'මුස්ලිම් ලංකා විවෘත කරන්න',
 live_all:'සියල්ල',live_official:'නිල',live_community:'ප්‍රජාව',live_local:'ප්‍රාදේශීය',live_education:'අධ්‍යාපනය',live_jobs:'රැකියා',live_halal:'හලාල්',live_alerts:'අනතුරු ඇඟවීම්',live_hajj:'හජ් සහ උම්රා',live_events:'වැඩසටහන්',live_services:'සේවා',live_saved:'සුරැකි'});

function liveOn(){return mlRemote.live?.enabled===true}
function livePrefs(){let p=null;try{p=JSON.parse(localStorage.getItem(LIVE_STORE)||'null')}catch{}p=p&&typeof p==='object'?p:{};
 return {district:LIVE_DISTRICTS[p.district]?p.district:'',saved:Array.isArray(p.saved)?p.saved.map(liveSane).filter(Boolean).slice(0,50):[]}}
function liveSavePrefs(p){try{localStorage.setItem(LIVE_STORE,JSON.stringify(p))}catch{}}
// Every item is checked again on the phone: only known fields, plain strings, https links.
function liveSane(x){
 if(!x||typeof x!=='object'||!Number.isSafeInteger(x.id)||x.id<1||!LIVE_CATS.includes(x.c)||!x.t||typeof x.t!=='object')return null;
 const t={},s={};for(const l of ['en','ta','si']){const a=cleanText(x.t[l],200);if(a)t[l]=a;const b=cleanText(x.s?.[l],600);if(b)s[l]=b}
 if(!Object.keys(t).length)return null;
 const o={id:x.id,c:x.c,t,s,src:cleanText(x.src,120)||'Muslim Lanka',d:Array.isArray(x.d)?x.d.filter(v=>LIVE_DISTRICTS[v]).slice(0,25):[],p:x.p===1,r:x.r===1||x.r===2?x.r:0,l:['en','ta','si'].includes(x.l)?x.l:''};
 if(typeof x.u==='string'&&/^https:\/\/[^\s<>"]+$/.test(x.u)&&x.u.length<=600)o.u=x.u;
 for(const k of ['at','up','ev','dl','ex'])if(typeof x[k]==='string'&&Number.isFinite(Date.parse(x[k])))o[k]=x[k];
 return o}
function liveLang(it){return it.t[state.lang]?state.lang:(it.l&&it.t[it.l]?it.l:(it.t.en?'en':Object.keys(it.t)[0]))}
function liveTitle(it){return it.t[liveLang(it)]}
function liveSummary(it){const l=liveLang(it);return it.s[l]||''}
function liveDistrictName(k){const n=LIVE_DISTRICTS[k];return n?n[{en:0,ta:1,si:2}[state.lang]||0]:k}
function liveWhen(iso){if(!iso)return '';const t=Date.parse(iso),now=Date.now(),loc={en:'en-LK',ta:'ta-LK',si:'si-LK'}[state.lang]||'en-LK';
 try{const diff=(t-now)/1000,abs=Math.abs(diff),rtf=new Intl.RelativeTimeFormat(loc,{numeric:'auto'});
  if(abs<3600)return rtf.format(Math.round(diff/60),'minute');if(abs<86400)return rtf.format(Math.round(diff/3600),'hour');if(abs<7*86400)return rtf.format(Math.round(diff/86400),'day');
  return new Intl.DateTimeFormat(loc,{day:'numeric',month:'short',year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:'numeric'}).format(new Date(t))}catch{return new Date(t).toISOString().slice(0,10)}}
function liveDate(iso){try{return new Intl.DateTimeFormat({en:'en-LK',ta:'ta-LK',si:'si-LK'}[state.lang]||'en-LK',{weekday:'short',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso))}catch{return iso.slice(0,16).replace('T',' ')}}
function liveEnded(it){return Boolean(it.ex&&Date.parse(it.ex)<Date.now())}

async function liveFetch(path){const r=await fetch('?api=live'+path,{credentials:'omit',signal:AbortSignal.timeout(9000)});if(r.status===404)return null;if(!r.ok)throw Error('live '+r.status);return r.json()}
function liveLoad(force){if(lv.loading&&!force)return lv.loading;
 if(!lv.data){try{const c=JSON.parse(localStorage.getItem(LIVE_FEED)||'null');if(c&&Array.isArray(c.items)){lv.data=c.items.map(liveSane).filter(Boolean);lv.offline=true}}catch{}}
 lv.loading=(async()=>{try{const j=await liveFetch('');if(!j||j.format!==1||!Array.isArray(j.items))throw Error('bad feed');
   lv.data=j.items.map(liveSane).filter(Boolean);lv.error=false;lv.offline=false;try{localStorage.setItem(LIVE_FEED,JSON.stringify({at:Date.now(),items:j.items.slice(0,120)}))}catch{}}
  catch{lv.error=true;if(lv.data)lv.offline=true}
  finally{lv.loading=null;livePaint()}})();return lv.loading}

// v45: a source that publishes in the reader's language (ACJU posts EN, TA and SI separately) shows only those posts;
// a source with nothing in that language (DMC, SLBFE: English only) still shows everything it has.
function liveForLang(list){const has=new Set();for(const x of list)if(x.t[state.lang])has.add(x.src);
 return list.filter(x=>x.t[state.lang]||!has.has(x.src))}
function liveFiltered(){const p=livePrefs();let list=lv.cat==='saved'?p.saved:liveForLang(lv.data||[]);
 if(lv.cat!=='all'&&lv.cat!=='saved')list=list.filter(x=>x.c===lv.cat);
 if(p.district&&lv.cat!=='saved')list=list.filter(x=>!x.d.length||x.d.includes(p.district));
 const q=lv.q.trim().toLowerCase();if(q){const words=q.split(/\s+/).filter(Boolean);list=list.filter(x=>{const hay=[...Object.values(x.t),...Object.values(x.s),x.src,...x.d.map(liveDistrictName)].join(' ').toLowerCase();return words.every(w=>hay.includes(w))})}
 return list}

function liveCard(it,compact){const card=safeElement('button','live-card'+(it.p?' pinned':'')+(compact?' compact':''));card.type='button';
 const meta=safeElement('span','live-meta');const cat=safeElement('span','live-cat live-cat-'+it.c,u('live_'+it.c));meta.append(cat);
 if(it.p)meta.append(safeElement('span','live-imp',u('liveImportant')));
 const when=liveWhen(it.at);if(when)meta.append(safeElement('span','live-when',when));
 if(it.d.length)meta.append(safeElement('span','live-where',it.d.slice(0,2).map(liveDistrictName).join(', ')+(it.d.length>2?' +':'')));
 const lang=liveLang(it);const title=safeElement('strong','live-title',liveTitle(it));if(lang!==state.lang)title.lang=lang;
 card.append(meta,title);
 const sum=liveSummary(it);if(sum&&!compact){const s=safeElement('span','live-sum',sum);if(lang!==state.lang)s.lang=lang;card.append(s)}
 card.append(safeElement('span','live-src',u('liveFrom').replace('{src}',it.src)));
 card.onclick=()=>liveOpenItem(it);return card}

function liveRenderTab(){const root=$('liveBody');if(!root||!liveReady)return;const p=livePrefs();root.replaceChildren();
 const bar=safeElement('div','live-bar');const input=safeElement('input');input.type='search';input.placeholder=u('liveSearch');input.setAttribute('aria-label',u('liveSearch'));input.value=lv.q;input.maxLength=80;input.enterKeyHint='search';
 input.oninput=()=>{lv.q=input.value;lv.shown=30;liveRenderList()};
 const sel=safeElement('select','live-district');sel.setAttribute('aria-label',u('liveDistrict'));sel.append(new Option(u('liveAllLk'),''));
 for(const k of Object.keys(LIVE_DISTRICTS).sort((a,b)=>liveDistrictName(a).localeCompare(liveDistrictName(b))))sel.append(new Option(liveDistrictName(k),k));
 sel.value=p.district;sel.onchange=()=>{const q=livePrefs();q.district=sel.value;liveSavePrefs(q);lv.shown=30;liveRenderList();livePaintPreview()};
 bar.append(input,sel);
 const chips=safeElement('div','live-chips');chips.setAttribute('role','tablist');
 const chip=(c)=>{const b=safeElement('button','live-chip'+(lv.cat===c?' on':''),u('live_'+c));b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(lv.cat===c));b.onclick=()=>{lv.cat=c;lv.shown=30;liveRenderTab()};return b};
 for(const c of LIVE_MAIN)chips.append(chip(c));
 const showMore=lv.more||LIVE_MORE.includes(lv.cat);
 if(!showMore){const m=safeElement('button','live-chip more',u('liveMore')+' ›');m.type='button';m.onclick=()=>{lv.more=true;liveRenderTab()};chips.append(m)}
 else for(const c of LIVE_MORE)chips.append(chip(c));
 const status=safeElement('p','live-status');status.id='liveStatus';status.setAttribute('role','status');
 const list=safeElement('div','live-list');list.id='liveList';
 root.append(bar,chips,status,list);liveRenderList()}
function liveRenderList(){const list=$('liveList'),status=$('liveStatus');if(!list)return;list.replaceChildren();status.textContent='';
 if(!lv.data&&lv.cat!=='saved'){status.textContent=lv.error?u('liveUnavailable'):u('liveLoading');return}
 if(lv.offline&&lv.cat!=='saved')status.textContent=u('liveOffline');
 const items=liveFiltered();
 if(!items.length){list.append(safeElement('p','live-empty',lv.cat==='saved'?u('liveNoSaved'):(lv.q||livePrefs().district||lv.cat!=='all')?u('liveNoMatch'):u('liveEmpty')));return}
 for(const it of items.slice(0,lv.shown))list.append(liveCard(it,false));
 if(items.length>lv.shown){const m=safeElement('button','secondary-button live-more',u('liveShowMore'));m.type='button';m.onclick=()=>{lv.shown+=30;liveRenderList()};list.append(m)}
 list.append(safeElement('p','live-note',u('liveNote')))}

function livePaintPreview(){const box=$('livePreview'),list=$('livePreviewList');if(!box||!list)return;
 const p=livePrefs(),items=liveForLang(lv.data||[]).filter(x=>!p.district||!x.d.length||x.d.includes(p.district)).slice(0,3);
 box.hidden=!liveOn()||!items.length;list.replaceChildren();for(const it of items)list.append(liveCard(it,true))}
function livePaint(){if(!liveReady)return;const on=liveOn(),nav=$('liveNav');if(nav)nav.hidden=!on;
 if(on&&!lv.data&&!lv.loading&&/^https?:$/.test(location.protocol))liveLoad();
 livePaintPreview();
 const tab=$('liveTab');if(tab?.classList.contains('active')){if(on||lv.shared)liveRenderTab();else selectTab('today')}}

function liveShareUrl(it){return LIVE_SITE+'?live='+it.id+'&lang='+liveLang(it)}
function liveShareText(it){const l=liveLang(it),sum=it.s[l]||'',when=it.dl?'\n'+u('liveDeadline')+': '+liveDate(it.dl):it.ev?'\n'+u('liveEvent')+': '+liveDate(it.ev):'';
 return '*'+it.t[l]+'*'+(sum?'\n'+(sum.length>280?sum.slice(0,279)+'…':sum):'')+when+'\n'+u('liveFrom').replace('{src}',it.src)+'\nMuslim Lanka LIVE'}
async function liveShare(it){const url=liveShareUrl(it),text=liveShareText(it);
 if(navigator.share){try{await navigator.share({title:liveTitle(it),text,url});return}catch(e){if(e&&e.name==='AbortError')return}}
 const wa='https://wa.me/?text='+encodeURIComponent(text+'\n'+url);
 try{await navigator.clipboard?.writeText(text+'\n'+url);toast(u('liveCopied'))}catch{}
 window.open(wa,'_blank','noopener')}
function liveToggleSave(it,btn){const p=livePrefs(),i=p.saved.findIndex(x=>x.id===it.id);if(i>=0)p.saved.splice(i,1);else p.saved.unshift(it);p.saved=p.saved.slice(0,50);liveSavePrefs(p);
 const on=i<0;btn.textContent=on?'★ '+u('liveSavedBtn'):'☆ '+u('liveSave');btn.setAttribute('aria-pressed',String(on))}
function liveDevice(){if(typeof facDevice==='function')return facDevice();let t=null;try{t=localStorage.getItem('ml.device.v1')}catch{}
 if(!t||!/^[A-Za-z0-9_-]{22,64}$/.test(t)){const a=new Uint8Array(24);crypto.getRandomValues(a);t=btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');try{localStorage.setItem('ml.device.v1',t)}catch{}}return t}
async function liveReport(it,reason){try{const r=await fetch('?api=live-report',{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',body:JSON.stringify({id:it.id,reason,device:liveDevice()}),signal:AbortSignal.timeout(8000)});
  toast(r.ok?u('liveReportThanks'):r.status===429?u('liveReportLimit'):u('liveReportFail'))}catch{toast(u('liveReportFail'))}}
function liveReportSheet(it){const body=safeElement('div','live-report');body.append(safeElement('p','',u('liveReportWhy')));
 for(const r of ['wrong','outdated','offensive','other']){const b=safeElement('button','secondary-button',u('live_'+r));b.type='button';b.onclick=()=>{closeSheet();liveReport(it,r)};body.append(b)}
 openSheet(u('liveReport'),body)}

function liveOpenItem(it,shared){const lang=liveLang(it),body=safeElement('article','live-item');if(lang!==state.lang)body.lang=lang;
 const meta=safeElement('p','live-meta');meta.append(safeElement('span','live-cat live-cat-'+it.c,u('live_'+it.c)));if(it.p)meta.append(safeElement('span','live-imp',u('liveImportant')));
 if(it.d.length)meta.append(safeElement('span','live-where',it.d.map(liveDistrictName).join(', ')));
 body.append(meta,safeElement('h3','live-item-title',it.t[lang]));
 if(liveEnded(it))body.append(safeElement('p','live-ended',u('liveEnded')));
 if(it.s[lang])body.append(safeElement('p','live-item-sum',it.s[lang]));
 const facts=safeElement('dl','live-facts');const fact=(k,v)=>{facts.append(safeElement('dt','',u(k)),safeElement('dd','',v))};
 if(it.ev)fact('liveEvent',liveDate(it.ev));if(it.dl)fact('liveDeadline',liveDate(it.dl));if(it.at)fact('livePublished',liveDate(it.at));if(it.up)fact('liveUpdated',liveDate(it.up));
 if(facts.childElementCount)body.append(facts);
 const src=safeElement('p','live-item-src',u('liveFrom').replace('{src}',it.src));body.append(src);
 if(it.u){const a=safeElement('a','live-open',u('liveOpenSource')+' ↗');a.href=it.u;a.target='_blank';a.rel='noopener noreferrer';body.append(a)}
 const acts=safeElement('div','live-actions');
 const share=safeElement('button','primary-button live-share',u('liveShare'));share.type='button';share.onclick=()=>liveShare(it);
 const saved=livePrefs().saved.some(x=>x.id===it.id),save=safeElement('button','secondary-button',saved?'★ '+u('liveSavedBtn'):'☆ '+u('liveSave'));save.type='button';save.setAttribute('aria-pressed',String(saved));save.onclick=()=>liveToggleSave(it,save);
 const rep=safeElement('button','link-button live-report-btn',u('liveReport'));rep.type='button';rep.onclick=()=>liveReportSheet(it);
 acts.append(share,save);body.append(acts,rep,safeElement('p','live-note',u('liveNote')));
 if(shared){const get=safeElement('div','live-getapp');get.append(safeElement('p','',u('liveGetApp')));const b=safeElement('button','secondary-button',u('liveOpenApp'));b.type='button';b.onclick=closeSheet;get.append(b);body.append(get)}
 openSheet('LIVE',body)}

// A shared link (?live=<id>&lang=..) opens its item, whatever the LIVE switch says (the item itself is public).
async function liveOpenShared(){let q;try{q=new URLSearchParams(location.search)}catch{return}const raw=q.get('live')||'';if(!/^[1-9][0-9]{0,12}$/.test(raw))return;
 const lang=q.get('lang');if(['en','ta','si'].includes(lang)&&!saved.lang&&state.lang!==lang){state.lang=lang;try{paint()}catch{}}
 lv.shared=Number(raw);try{const j=await liveFetch('&id='+raw);const it=j&&liveSane(j.item);if(it)liveOpenItem(it,true);else toast(u('liveGone'))}catch{toast(u('liveUnavailable'))}
 try{history.replaceState(null,'',location.pathname)}catch{}}

function liveInit(){liveReady=true;const v=$('liveViewAll');if(v)v.onclick=()=>selectTab('live');
 setInterval(()=>{if(!document.hidden&&liveOn())liveLoad(true)},600000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&liveOn()&&lv.data)liveLoad(true)});
 livePaint();liveOpenShared()}
liveInit();
