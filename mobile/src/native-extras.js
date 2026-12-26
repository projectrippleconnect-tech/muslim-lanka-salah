// Phone app only (added by mobile/scripts/build-www.mjs; the website does not contain this file).
const ML_POLICY=@@POLICY@@,ML_APP_VERSION='@@VERSION@@';
const NX={
en:{privacy:'Privacy policy',privacySub:'What stays on your phone and what is sent',about:'About & contact',aboutSub:'Sources, independence, contact',
 ind:'Muslim Lanka is an independent community app. It is not a government app, and it does not represent or act for any government body, ACJU, HAC, IslamQA or the BDS movement.',
 src:'Prayer times: ACJU timetables. Halal status: Halal Assessment Council (hac.lk). Notices and news: the publisher named on each card; open the card to check the original. Boycott labels: the named source on each card.',
 gov:'Government information comes from public government websites:',check:'Please confirm prayer times with your local masjid, and important notices with the original source.',
 rules:'When you send a suggestion or report, keep it true and respectful, and leave out personal information. By sending it you agree to this. We check reports and remove abuse. To report something in the app, use its Report button or email us.',
 contact:'Contact',web:'Open on the website',ver:'Version',
 liveSub:'Notices and news, each with its source',liveNote:'Independent app, not a government service. Open each card to check the original source.',
 rem:'Prayer reminders are phone notifications and arrive even when the app is closed. They use your phone’s own notification sound; the adhan chosen below plays while the app is open.',
 remNote:'If reminders come late, allow “Alarms & reminders” for Muslim Lanka in your phone settings, and turn off battery restrictions for the app. Use only audio you have permission to use.',
 fri:'You will get a phone notification every Friday at 9:00 am.',friT:'Surah Al-Kahf',friB:'It is Friday: a gentle reminder to recite Surah Al-Kahf.',shareFail:'Could not open the share menu. Please try again.'},
ta:{privacy:'தனியுரிமைக் கொள்கை',privacySub:'எது உங்கள் தொலைபேசியில் இருக்கும், எது அனுப்பப்படும்',about:'செயலி பற்றி & தொடர்பு',aboutSub:'மூலங்கள், சுயாதீனம், தொடர்பு',
 ind:'Muslim Lanka ஒரு சுயாதீன சமூகச் செயலி. இது அரசாங்கச் செயலி அல்ல; எந்த அரசாங்க நிறுவனத்தையோ, ACJU, HAC, IslamQA அல்லது BDS இயக்கத்தையோ பிரதிநிதித்துவப்படுத்தாது.',
 src:'தொழுகை நேரங்கள்: ACJU அட்டவணைகள். ஹலால் நிலை: Halal Assessment Council (hac.lk). அறிவிப்புகளும் செய்திகளும்: ஒவ்வொரு அட்டையிலும் குறிப்பிடப்பட்ட வெளியீட்டாளர். புறக்கணிப்புக் குறிப்புகள்: அட்டையில் குறிப்பிடப்பட்ட மூலம்.',
 gov:'அரசாங்கத் தகவல்கள் பொது அரசாங்க இணையதளங்களிலிருந்து பெறப்படுகின்றன:',check:'தொழுகை நேரங்களை உங்கள் பள்ளிவாசலிலும், முக்கிய அறிவிப்புகளை மூல இணையதளத்திலும் உறுதிப்படுத்திக்கொள்ளுங்கள்.',
 rules:'பரிந்துரை அல்லது முறைப்பாடு அனுப்பும்போது உண்மையாகவும் மரியாதையாகவும் எழுதுங்கள்; தனிப்பட்ட தகவல்களைச் சேர்க்க வேண்டாம். அனுப்புவதன் மூலம் இதற்கு உடன்படுகிறீர்கள்.',
 contact:'தொடர்பு',web:'இணையதளத்தில் திற',ver:'பதிப்பு',liveSub:'அறிவிப்புகளும் செய்திகளும், மூலத்துடன்',liveNote:'சுயாதீன செயலி; அரசாங்கச் சேவை அல்ல. மூலத்தைச் சரிபார்க்க அட்டையைத் திறக்கவும்.',
 rem:'தொழுகை நினைவூட்டல்கள் தொலைபேசி அறிவிப்புகளாக, செயலி மூடியிருந்தாலும் வரும். அவை தொலைபேசியின் சொந்த அறிவிப்பு ஒலியைப் பயன்படுத்தும்; கீழே தேர்ந்தெடுக்கும் அதான் செயலி திறந்திருக்கும்போது ஒலிக்கும்.',
 remNote:'நினைவூட்டல்கள் தாமதமானால், தொலைபேசி அமைப்புகளில் Muslim Lanka-க்கு “Alarms & reminders” அனுமதியை வழங்குங்கள்.',
 fri:'ஒவ்வொரு வெள்ளிக்கிழமையும் காலை 9:00 மணிக்கு அறிவிப்பு வரும்.',friT:'சூரா அல்-கஹ்ஃப்',friB:'இன்று வெள்ளிக்கிழமை: சூரா அல்-கஹ்ஃப் ஓத ஒரு நினைவூட்டல்.',shareFail:'பகிர்வு பட்டியலைத் திறக்க முடியவில்லை. மீண்டும் முயலுங்கள்.'},
si:{privacy:'පෞද්ගලිකත්ව ප්‍රතිපත්තිය',privacySub:'දුරකථනයේ රැඳෙන දේ සහ යවන දේ',about:'යෙදුම ගැන සහ සම්බන්ධතා',aboutSub:'මූලාශ්‍ර, ස්වාධීනත්වය, සම්බන්ධතා',
 ind:'Muslim Lanka යනු ස්වාධීන ප්‍රජා යෙදුමකි. මෙය රජයේ යෙදුමක් නොවේ; කිසිදු රාජ්‍ය ආයතනයක්, ACJU, HAC, IslamQA හෝ BDS ව්‍යාපාරය නියෝජනය නොකරයි.',
 src:'සලාත් වේලාවන්: ACJU කාලසටහන්. හලාල් තත්ත්වය: Halal Assessment Council (hac.lk). නිවේදන සහ පුවත්: එක් එක් කාඩ්පතේ නම් කළ ප්‍රකාශකයා. වර්ජන ලේබල්: කාඩ්පතේ නම් කළ මූලාශ්‍රය.',
 gov:'රාජ්‍ය තොරතුරු ලබා ගන්නේ පොදු රාජ්‍ය වෙබ් අඩවිවලිනි:',check:'සලාත් වේලාවන් ඔබේ පල්ලියෙන්ද, වැදගත් නිවේදන මුල් මූලාශ්‍රයෙන්ද තහවුරු කරගන්න.',
 rules:'යෝජනාවක් හෝ වාර්තාවක් යවන විට එය සත්‍ය හා ගෞරවනීය විය යුතුය; පෞද්ගලික තොරතුරු ඇතුළත් නොකරන්න. යැවීමෙන් ඔබ මෙයට එකඟ වේ.',
 contact:'සම්බන්ධතා',web:'වෙබ් අඩවියේ විවෘත කරන්න',ver:'අනුවාදය',liveSub:'නිවේදන සහ පුවත්, මූලාශ්‍රය සමඟ',liveNote:'ස්වාධීන යෙදුමකි; රාජ්‍ය සේවාවක් නොවේ. මුල් මූලාශ්‍රය බැලීමට කාඩ්පත විවෘත කරන්න.',
 rem:'සලාත් සිහිකැඳවීම් දුරකථන දැනුම්දීම් ලෙස, යෙදුම වසා තිබුණත් පැමිණේ. ඒවා දුරකථනයේම දැනුම්දීම් හඬ භාවිත කරයි; පහත තෝරන අදාන් හඬ යෙදුම විවෘතව ඇති විට වාදනය වේ.',
 remNote:'සිහිකැඳවීම් ප්‍රමාද වේ නම්, දුරකථන සැකසුම්වල Muslim Lanka සඳහා “Alarms & reminders” අවසර දෙන්න.',
 fri:'සෑම සිකුරාදාම පෙ.ව. 9:00 ට දැනුම්දීමක් ලැබේ.',friT:'සූරා අල්-කහ්ෆ්',friB:'අද සිකුරාදායි: සූරා අල්-කහ්ෆ් පාරායනය කිරීමට සිහිකැඳවීමක්.',shareFail:'බෙදාගැනීමේ මෙනුව විවෘත කළ නොහැකි විය. නැවත උත්සාහ කරන්න.'}};
const ML_GOV_SITES=[['Department of Muslim Religious and Cultural Affairs','https://muslimaffairs.gov.lk/'],['Disaster Management Centre','https://www.dmc.gov.lk/'],['Ministry of Health','https://www.health.gov.lk/'],['National Blood Transfusion Service','https://nbts.health.gov.lk/'],['Department of Immigration and Emigration','https://www.immigration.gov.lk/'],['Department of Labour','https://labourdept.gov.lk/'],['Inland Revenue Department','https://www.ird.gov.lk/'],['Sri Lanka Customs','https://www.customs.gov.lk/'],['Public Utilities Commission','https://www.pucsl.gov.lk/'],['National Transport Commission','https://www.ntc.gov.lk/'],['Northern Provincial Council','https://np.gov.lk/'],['Colombo Municipal Council','https://www.colombo.mc.gov.lk/']];
function nx(k){return (NX[state.lang]||NX.en)[k]||NX.en[k]}
function nxLink(text,href){const a=safeElement('a','source-link',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a}
function openNativePrivacy(){const box=safeElement('div','ml-policy');box.lang='en';box.append(safeElement('p','settings-intro','Effective '+ML_POLICY.effective),safeElement('p','',ML_POLICY.intro));
 for(const s of ML_POLICY.sections){box.append(safeElement('h3','',s.h));for(const t of s.p)box.append(safeElement('p','',t.replace('{contact}',ML_POLICY.contact)))}
 box.append(nxLink(nx('web'),ML_POLICY.url));openSheet(nx('privacy'),box)}
function openNativeAbout(){const box=safeElement('div','ml-policy');box.append(safeElement('p','',nx('ind')),safeElement('p','',nx('src')),safeElement('p','',nx('gov')));
 const ul=safeElement('ul','');for(const [t,h] of ML_GOV_SITES){const li=safeElement('li','');li.append(nxLink(t,h));ul.append(li)}
 const p=safeElement('button','secondary-button',nx('privacy'));p.type='button';p.onclick=openNativePrivacy;
 box.append(ul,safeElement('p','',nx('check')),safeElement('p','',nx('rules')),safeElement('h3','',nx('contact')),nxLink(ML_POLICY.contact,'mailto:'+ML_POLICY.contact),p,safeElement('p','settings-intro',nx('ver')+' '+ML_APP_VERSION));openSheet(nx('about'),box)}
// Friday reminder: the next two Fridays at 9:00 are scheduled with the prayer reminders.
function nativeFriday(d){if(!state.friday||new Date(d+'T12:00:00Z').getUTCDay()!==5)return [];const t=atLocalDate(d,'09:00');return t?[{id:d+':friday',kind:'friday',time:t,title:nx('friT'),body:nx('friB')}]:[]}
// Barcode reading inside the app: Android's WebView has no dependable BarcodeDetector, so the bundled ZXing reader is used.
let nxBarcode=null;
function nativeBarcode(){return nxBarcode||(nxBarcode=new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/barcode.js';s.onload=()=>{try{const A=window.BarcodeDetectionAPI;A.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith('.wasm')?new URL('vendor/zxing_reader.wasm',location.href).href:pre+p}});Object.defineProperty(window,'BarcodeDetector',{value:A.BarcodeDetector,configurable:true,writable:true});res(true)}catch(e){rej(e)}};s.onerror=()=>rej(Error('barcode reader'));document.head.append(s)}).catch(()=>{nxBarcode=null;return false}))}
// Android's WebView cannot share or download by itself: use the phone's share menu for both.
async function nativeShareBlob(url,name){const P=window.Capacitor.Plugins,b=await (await fetch(url)).blob();
 const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]||'');r.onerror=()=>rej(r.error);r.readAsDataURL(b)});
 try{await P.Filesystem.rmdir({path:'share',directory:'CACHE',recursive:true})}catch{}
 const f=await P.Filesystem.writeFile({path:'share/'+(String(name||'file').replace(/[^\p{L}\p{N}._ -]+/gu,'_').slice(-100)||'file'),data,directory:'CACHE',recursive:true});await P.Share.share({files:[f.uri]})}
function nativeDownload(e){const a=e.target?.closest?.('a[download]');if(!a||!/^blob:/.test(a.href))return;const P=window.Capacitor?.Plugins;if(!P?.Filesystem||!P?.Share)return;e.preventDefault();e.stopPropagation();
 nativeShareBlob(a.href,a.download).catch(x=>{if(!/cancel/i.test(String(x&&x.message||x)))toast(nx('shareFail'))})}
// Android back button: close what is open, then go to Today, then leave the app.
function nativeBack(){if(typeof arState!=='undefined'&&arState){closeArQibla();return 'camera'}if(!$('overlay').hidden){closeSheet();return 'sheet'}
 if(typeof hac!=='undefined'&&hac&&hac.cam){$('dscScanStop').click();return 'scanner'}if(!$('todayTab').classList.contains('active')){selectTab('today');return 'today'}window.Capacitor.Plugins.App?.exitApp?.();return 'exit'}
function nativeStart(){if(!ML_NATIVE)return;const P=window.Capacitor.Plugins||{};
 for(const l of ['en','ta','si'])UI[l].liveSub=NX[l].liveSub;
 const st=document.createElement('style');st.textContent=':root{--ml-top:var(--safe-area-inset-top,env(safe-area-inset-top,0px));--ml-bottom:var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px))}#app{padding-top:var(--ml-top)}.bottom-nav{box-sizing:content-box;padding-bottom:max(5px,var(--ml-bottom))}.sheet{padding-bottom:var(--ml-bottom);max-height:calc(100dvh - var(--ml-top) - 12px)}.arq-top{padding-top:calc(var(--ml-top) + 12px)}.arq-panel{bottom:calc(var(--ml-bottom) + 18px)}#toast{bottom:calc(90px + var(--ml-bottom))}.ml-policy{font-size:14px;line-height:1.6;overflow-wrap:anywhere}.ml-policy h3{font-size:15px;margin:18px 0 4px}.ml-policy p{margin:0 0 10px}.alert-strip:has(#exactAlarmButton:not([hidden])){display:flex;flex-wrap:wrap;align-items:center;height:auto}.alert-strip #alertStatus{flex:1 1 0;min-width:0}#exactAlarmButton{order:9;flex:1 0 100%;min-height:44px}.live-indep{font-size:11.5px;line-height:1.5;color:#5d7669;margin:4px 0 0}';document.head.append(st);
 if(typeof navigator.share!=='function'&&P.Share)Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{try{await P.Share.share({title:d.title,text:d.text,url:d.url})}catch(e){const x=Error('share');x.name=/cancel/i.test(String(e&&e.message||e))?'AbortError':'Error';throw x}}});
 document.addEventListener('click',nativeDownload,true);P.App?.addListener?.('backButton',nativeBack);
 const list=$('moreDisplay').parentElement;for(const [id,k,ico,fn] of [['morePrivacy','privacy','⚿',openNativePrivacy],['moreAbout','about','ⓘ',openNativeAbout]]){const b=$('moreDisplay').cloneNode(true);b.id=id;b.querySelector('.more-icon').textContent=ico;const s=b.querySelector('strong'),m=b.querySelector('small');s.removeAttribute('data-ui');m.removeAttribute('data-ui');s.dataset.nx=k;m.dataset.nx=k+'Sub';b.onclick=fn;list.append(b)}
 const note=safeElement('p','live-indep','');note.dataset.nx='liveNote';$('liveTab').querySelector('.section-header').append(note);
 const words=()=>document.querySelectorAll('[data-nx]').forEach(e=>{const t=nx(e.dataset.nx);if(e.textContent!==t)e.textContent=t});
 const p0=paint;paint=function(){const r=p0.apply(this,arguments);words();return r};
 const r0=openReminders;openReminders=function(){const r=r0.apply(this,arguments),b=$('sheetBody'),i=b.querySelector('.settings-intro'),n=b.querySelector('.notice.warning'),q=b.querySelector('#pushPanel');if(i)i.textContent=nx('rem');if(n)n.textContent=nx('remNote');if(q)q.hidden=true;return r};
 const f0=openFriday;openFriday=function(){const r=f0.apply(this,arguments),n=$('sheetBody').querySelector('.notice');if(n)n.textContent=nx('fri');const s=$('sheetBody').querySelector('#saveFriday'),h=s.onclick;s.onclick=e=>{h.call(s,e);scheduleNative()};return r};
 $('moreFriday').onclick=()=>openFriday();paint();nativeSettings(0)}
// First open on a slow connection: ask again for the server settings (they switch LIVE on) instead of waiting 15 minutes.
function nativeSettings(n){let have=false;try{have=Boolean(localStorage.getItem('ml.settings.v1'))}catch{}if(have||n>20)return;setTimeout(async()=>{await loadRemoteSettings();nativeSettings(n+1)},Math.min(60000,7000+n*5000))}
