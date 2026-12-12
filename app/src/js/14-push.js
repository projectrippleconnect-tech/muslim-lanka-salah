// v53: notifications while the app is closed (Web Push). The phone works out its own reminders for the next two weeks from
// the ACJU timetable and the user's reminder settings and hands them to the server, which sends each one at its time.
// Important official LIVE notices for the user's areas come the same way. Nothing personal is sent: only this browser's
// push address and keys, the language, LIVE areas and topics, and the reminder texts.
var pushReady=false;
const PUSH_STORE='ml.push.v1';
const PUSH_TOPICS=['jobs','education','hajj','events','halal','community','welfare','health','utilities','transport'];
const PUSH_T={
en:{title:'Notifications when the app is closed',intro:'Get prayer reminders and important official notices even when the app is closed. Only this browser’s push address and your choices are stored; no name or number.',
 on:'Turn on notifications',off:'Turn off',isOn:'On. Reminders for the next two weeks are set; opening the app now and then keeps them going.',test:'Send a test notification',testSent:'Test sent. It should arrive in a few seconds.',testWait:'Please wait 30 seconds before another test.',
 denied:'Notifications are blocked for this site. Allow them in your browser’s site settings (Notifications), then try again.',noSupport:'This browser cannot receive notifications while the app is closed. Try Chrome on Android.',
 ios:'On iPhone: tap Share, then Add to Home Screen. Open Muslim Lanka from the Home Screen and turn notifications on here.',native:'The Android app sets its own alarms. These settings are for the web app.',serverOff:'Notifications are not available right now. Please try again later.',failed:'Could not turn on notifications. Check your connection and try again.',working:'Turning on…',
 live:'Important official notices for my LIVE areas (moon sighting, Eid, warnings)',topics:'Also tell me about',cap:'At most 3 a day, and none from 10 pm to 5:30 am except urgent warnings.',ramadan:'Suhoor and iftar reminders during Ramadan',prayersNote:'Prayer reminders follow your settings below.',zoneFirst:'Choose your ACJU zone first so prayer reminders use the right times.',
 remindMe:'Remind me',reminded:'Reminder set',remindOff:'Reminder removed',remindOn:'You will get a reminder two days before and on the day.',
 before:'{n} minutes until {p}',adhan:'It’s time for {p}',prayerBody:'Muslim Lanka · ACJU times for your zone',suhoor:'Suhoor ends in 30 minutes',suhoorBody:'Fajr at {t}',iftar:'Iftar time',iftarBody:'Maghrib at {t}',
 dl2:'Closes in 2 days',dl0:'Closes today',ev1:'Tomorrow',ev0:'Today'},
ta:{title:'செயலி மூடியிருக்கும்போது அறிவிப்புகள்',intro:'செயலி மூடியிருந்தாலும் தொழுகை நினைவூட்டல்களையும் முக்கிய அதிகாரபூர்வ அறிவிப்புகளையும் பெறுங்கள். இந்த உலாவியின் push முகவரியும் உங்கள் தேர்வுகளும் மட்டுமே சேமிக்கப்படும்; பெயர் அல்லது எண் இல்லை.',
 on:'அறிவிப்புகளை இயக்கு',off:'நிறுத்து',isOn:'இயக்கத்தில். அடுத்த இரண்டு வாரங்களுக்கான நினைவூட்டல்கள் அமைக்கப்பட்டுள்ளன; அவ்வப்போது செயலியைத் திறந்தால் தொடரும்.',test:'சோதனை அறிவிப்பு அனுப்பு',testSent:'சோதனை அனுப்பப்பட்டது. சில விநாடிகளில் வரும்.',testWait:'இன்னொரு சோதனைக்கு 30 விநாடிகள் காத்திருங்கள்.',
 denied:'இந்தத் தளத்துக்கு அறிவிப்புகள் தடுக்கப்பட்டுள்ளன. உலாவியின் தள அமைப்புகளில் (Notifications) அனுமதித்து மீண்டும் முயலுங்கள்.',noSupport:'செயலி மூடியிருக்கும்போது இந்த உலாவியால் அறிவிப்புகளைப் பெற முடியாது. Android இல் Chrome ஐ முயலுங்கள்.',
 ios:'iPhone இல்: Share, பின் Add to Home Screen அழுத்துங்கள். Home Screen இலிருந்து Muslim Lanka வைத் திறந்து இங்கே அறிவிப்புகளை இயக்குங்கள்.',native:'Android செயலி தனது சொந்த அலாரங்களை அமைக்கிறது. இந்த அமைப்புகள் இணையச் செயலிக்கானவை.',serverOff:'அறிவிப்புகள் இப்போது கிடைக்கவில்லை. பின்னர் முயலுங்கள்.',failed:'அறிவிப்புகளை இயக்க முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயலுங்கள்.',working:'இயக்குகிறது…',
 live:'எனது LIVE பகுதிகளுக்கான முக்கிய அதிகாரபூர்வ அறிவிப்புகள் (பிறை, பெருநாள், எச்சரிக்கைகள்)',topics:'இவை பற்றியும் அறிவி',cap:'நாளொன்றுக்கு அதிகபட்சம் 3; இரவு 10 முதல் காலை 5:30 வரை இல்லை (அவசர எச்சரிக்கைகள் தவிர).',ramadan:'ரமலானில் ஸஹர், இஃப்தார் நினைவூட்டல்கள்',prayersNote:'தொழுகை நினைவூட்டல்கள் கீழே உள்ள உங்கள் அமைப்புகளைப் பின்பற்றும்.',zoneFirst:'சரியான நேரங்களுக்கு முதலில் உங்கள் ACJU வலயத்தைத் தேர்ந்தெடுங்கள்.',
 remindMe:'நினைவூட்டு',reminded:'நினைவூட்டல் அமைக்கப்பட்டது',remindOff:'நினைவூட்டல் நீக்கப்பட்டது',remindOn:'இரண்டு நாட்களுக்கு முன்பும் அன்றும் நினைவூட்டல் வரும்.',
 before:'{p} க்கு இன்னும் {n} நிமிடங்கள்',adhan:'{p} நேரம்',prayerBody:'முஸ்லிம் லங்கா · உங்கள் வலயத்துக்கான ACJU நேரங்கள்',suhoor:'ஸஹர் முடிய 30 நிமிடங்கள்',suhoorBody:'ஃபஜ்ர் {t}',iftar:'இஃப்தார் நேரம்',iftarBody:'மஃரிப் {t}',
 dl2:'2 நாட்களில் முடிவடைகிறது',dl0:'இன்று முடிவடைகிறது',ev1:'நாளை',ev0:'இன்று'},
si:{title:'යෙදුම වසා ඇති විට දැනුම්දීම්',intro:'යෙදුම වසා තිබුණත් සලාත් සිහිකැඳවීම් සහ වැදගත් නිල නිවේදන ලබා ගන්න. මෙම බ්‍රවුසරයේ push ලිපිනය සහ ඔබේ තේරීම් පමණක් ගබඩා වේ; නමක් හෝ අංකයක් නැත.',
 on:'දැනුම්දීම් සක්‍රිය කරන්න',off:'නවත්වන්න',isOn:'සක්‍රියයි. ඉදිරි සති දෙක සඳහා සිහිකැඳවීම් සකසා ඇත; වරින් වර යෙදුම විවෘත කිරීමෙන් ඒවා දිගටම පවතී.',test:'පරීක්ෂණ දැනුම්දීමක් යවන්න',testSent:'පරීක්ෂණය යවන ලදී. තත්පර කිහිපයකින් ලැබෙනු ඇත.',testWait:'තවත් පරීක්ෂණයකට තත්පර 30ක් රැඳී සිටින්න.',
 denied:'මෙම වෙබ් අඩවියට දැනුම්දීම් අවහිර කර ඇත. බ්‍රවුසරයේ අඩවි සැකසුම්වල (Notifications) ඉඩ දී නැවත උත්සාහ කරන්න.',noSupport:'යෙදුම වසා ඇති විට මෙම බ්‍රවුසරයට දැනුම්දීම් ලබා ගත නොහැක. Android හි Chrome උත්සාහ කරන්න.',
 ios:'iPhone හි: Share, ඉන්පසු Add to Home Screen ඔබන්න. Home Screen එකෙන් Muslim Lanka විවෘත කර මෙහි දැනුම්දීම් සක්‍රිය කරන්න.',native:'Android යෙදුම තමන්ගේම එලාම් සකසයි. මෙම සැකසුම් වෙබ් යෙදුම සඳහාය.',serverOff:'දැනුම්දීම් දැනට ලබා ගත නොහැක. පසුව උත්සාහ කරන්න.',failed:'දැනුම්දීම් සක්‍රිය කළ නොහැකි විය. සම්බන්ධතාවය පරීක්ෂා කර නැවත උත්සාහ කරන්න.',working:'සක්‍රිය කරමින්…',
 live:'මගේ LIVE ප්‍රදේශ සඳහා වැදගත් නිල නිවේදන (සඳ දර්ශනය, පෙරුනාල්, අනතුරු ඇඟවීම්)',topics:'මේවා ගැනද දන්වන්න',cap:'දිනකට උපරිම 3ක්; රාත්‍රී 10 සිට උදේ 5:30 දක්වා නැත (හදිසි අනතුරු ඇඟවීම් හැර).',ramadan:'රමළාන් කාලයේ සහර් සහ ඉෆ්තාර් සිහිකැඳවීම්',prayersNote:'සලාත් සිහිකැඳවීම් පහත ඔබේ සැකසුම් අනුගමනය කරයි.',zoneFirst:'නිවැරදි වේලාවන් සඳහා පළමුව ඔබේ ACJU කලාපය තෝරන්න.',
 remindMe:'සිහිකැඳවන්න',reminded:'සිහිකැඳවීම සකසා ඇත',remindOff:'සිහිකැඳවීම ඉවත් කළා',remindOn:'දින දෙකකට පෙර සහ එදින සිහිකැඳවීමක් ලැබේ.',
 before:'{p} ට තව මිනිත්තු {n}',adhan:'{p} වේලාව',prayerBody:'මුස්ලිම් ලංකා · ඔබේ කලාපයට ACJU වේලාවන්',suhoor:'සහර් අවසන් වීමට මිනිත්තු 30',suhoorBody:'ෆජ්ර් {t}',iftar:'ඉෆ්තාර් වේලාව',iftarBody:'මග්රිබ් {t}',
 dl2:'දින 2කින් අවසන් වේ',dl0:'අද අවසන් වේ',ev1:'හෙට',ev0:'අද'}};
function pt(k,vars){let s=(PUSH_T[state.lang]||PUSH_T.en)[k]??PUSH_T.en[k]??k;if(vars)for(const [a,b] of Object.entries(vars))s=s.split('{'+a+'}').join(String(b));return s}
function pushPrefs(){let p=null;try{p=JSON.parse(localStorage.getItem(PUSH_STORE)||'null')}catch{}p=p&&typeof p==='object'?p:{};
 return {on:p.on===true,live:p.live!==false,ramadan:p.ramadan!==false,topics:Array.isArray(p.topics)?p.topics.filter(x=>PUSH_TOPICS.includes(x)):[],
  remind:Array.isArray(p.remind)?p.remind.filter(r=>r&&/^[1-9][0-9]{0,12}$/.test(String(r.id))&&typeof r.t==='string'&&(r.dl||r.ev)).slice(0,20):[],sig:typeof p.sig==='string'?p.sig:'',at:Number(p.at)||0}}
function pushSave(p){try{localStorage.setItem(PUSH_STORE,JSON.stringify(p))}catch{}}
function pushNative(){try{return Boolean(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())}catch{return false}}
function pushIos(){return /iPhone|iPad|iPod/.test(navigator.userAgent)&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches)}
function pushSupported(){return !pushNative()&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window}
function pushKey(s){s=s.replace(/-/g,'+').replace(/_/g,'/');s+='==='.slice((s.length+3)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
function pushDay(iso,add=0){const d=new Date(Date.parse(iso)+19800000+add*86400000);return d.toISOString().slice(0,10)}

// The reminders this phone wants in the next 15 days, soonest first, at most 150 (deadline reminders always kept).
function pushSchedule(now=new Date(),p=pushPrefs()){const out=[],lim=now.getTime()+15.5*86400000,soon=t=>t&&t.getTime()>now.getTime()+30000&&t.getTime()<lim;
 const nm=x=>(names[state.lang]||names.en)[x]||names.en[x];
 if(state.zoneConfirmed){let d=localDateKey(now);for(let i=0;i<16;i++,d=nextDateKey(d)){const e=activeEntry(d);if(!e)continue;
  for(const r of reminderEvents(d,e.times,state.preferences))if(soon(r.time))out.push({at:r.time.toISOString(),kind:'prayer',tag:('p:'+r.id).slice(0,64),title:pt(r.kind==='before'?'before':'adhan',{n:r.minutes,p:nm(r.prayer)}),body:pt('prayerBody'),url:'/'});
  if(p.ramadan&&typeof hijriAt==='function'&&hijriAt(d).m===9){const f=atLocalDate(d,e.times.fajr),m=atLocalDate(d,e.times.maghrib);
   if(f&&soon(new Date(f-1800000)))out.push({at:new Date(f-1800000).toISOString(),kind:'ramadan',tag:'r:'+d+':suhoor',title:pt('suhoor'),body:pt('suhoorBody',{t:displayClock(f)}),url:'/'});
   if(m&&soon(m))out.push({at:m.toISOString(),kind:'ramadan',tag:'r:'+d+':iftar',title:pt('iftar'),body:pt('iftarBody',{t:displayClock(m)}),url:'/'})}}}
 const dls=[];for(const r of p.remind){const url='/?live='+r.id,t=r.t.slice(0,60);
  if(r.dl){const a=atLocalDate(pushDay(r.dl,-2),'09:00'),b=atLocalDate(pushDay(r.dl),'08:00');if(soon(a))dls.push({at:a.toISOString(),kind:'deadline',tag:'d:'+r.id+':2',title:pt('dl2'),body:t,url});if(soon(b)&&b.getTime()<Date.parse(r.dl))dls.push({at:b.toISOString(),kind:'deadline',tag:'d:'+r.id+':0',title:pt('dl0'),body:t,url})}
  else if(r.ev){const a=atLocalDate(pushDay(r.ev,-1),'18:00'),b=atLocalDate(pushDay(r.ev),'07:00');if(soon(a))dls.push({at:a.toISOString(),kind:'deadline',tag:'e:'+r.id+':1',title:pt('ev1'),body:t,url});if(soon(b)&&b.getTime()<Date.parse(r.ev))dls.push({at:b.toISOString(),kind:'deadline',tag:'e:'+r.id+':0',title:pt('ev0'),body:t,url})}}
 // v58: planner task reminders (at most 60), kept before prayer reminders when the 150 limit is reached.
 const tks=typeof planPushItems==='function'?planPushItems(now,lim).slice(0,60):[];
 out.sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:0);return [...dls,...tks,...out.slice(0,Math.max(0,150-dls.length-tks.length))].sort((a,b)=>a.at<b.at?-1:1)}

async function pushReg(){if(!navigator.serviceWorker)throw Error('no sw');const r=await Promise.race([navigator.serviceWorker.ready,new Promise((_,j)=>setTimeout(()=>j(Error('sw timeout')),10000))]);return r}
async function pushPost(body){const r=await fetch('/?api=push',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});let j=null;try{j=await r.json()}catch{}if(!r.ok)throw Object.assign(Error(j&&j.error||'push '+r.status),{status:r.status});return j}
// Make sure this browser is subscribed and the server has today's schedule. force: send even if nothing changed.
async function pushSync(force=false,test=false){const p=pushPrefs();if(!p.on||!pushSupported()||Notification.permission!=='granted')return null;
 const reg=await pushReg();let sub=await reg.pushManager.getSubscription();
 if(!sub){const k=await (await fetch('/?api=push')).json();if(!k.enabled)throw Object.assign(Error('off'),{status:503});sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKey(k.key)})}
 const lp=typeof livePrefs==='function'?livePrefs():{areas:[]},schedule=pushSchedule(new Date(),p);
 const body={action:'subscribe',subscription:sub.toJSON(),lang:state.lang,districts:lp.areas||[],topics:p.topics,live:p.live,schedule};
 const sig=JSON.stringify([sub.endpoint,state.lang,lp.areas,p.topics,p.live,schedule.map(x=>x.tag+x.at+x.title)]);
 if(!force&&!test&&sig===p.sig&&Date.now()-p.at<6*3600000)return {skipped:true};
 const j=await pushPost({...body,test});const q=pushPrefs();q.sig=sig;q.at=Date.now();pushSave(q);return j}
async function pushEnable(){const p=pushPrefs();if(!pushSupported())return 'noSupport';
 let perm=Notification.permission;if(perm==='default')perm=await Notification.requestPermission();if(perm!=='granted')return 'denied';
 p.on=true;pushSave(p);try{await pushSync(true,true);return 'ok'}catch(e){p.on=false;pushSave(p);return e&&e.status===503?'serverOff':'failed'}}
async function pushDisable(){const p=pushPrefs();p.on=false;p.sig='';pushSave(p);try{const reg=await pushReg(),sub=await reg.pushManager.getSubscription();if(sub){const j=sub.toJSON();await sub.unsubscribe();await pushPost({action:'unsubscribe',subscription:j})}}catch{}}

/* Settings, shown at the top of "Adhan & prayer reminders". */
function pushPanel(el){if(!el)return;const p=pushPrefs();el.replaceChildren();el.className='push-panel';
 const h=document.createElement('h3');h.textContent=pt('title');const intro=document.createElement('p');intro.className='push-intro';intro.textContent=pt('intro');el.append(h,intro);
 const note=t=>{const n=document.createElement('p');n.className='push-note';n.textContent=t;el.append(n);return n};
 if(pushNative()){note(pt('native'));return}
 if(!pushSupported()){note(pushIos()?pt('ios'):pt('noSupport'));return}
 if(Notification.permission==='denied'){note(pt('denied'));return}
 const status=document.createElement('p');status.className='push-status';status.setAttribute('role','status');
 const main=document.createElement('button');main.type='button';main.className=p.on?'secondary-button':'primary-button';main.id='pushToggle';main.textContent=p.on?pt('off'):pt('on');
 main.onclick=async()=>{main.disabled=true;if(pushPrefs().on){await pushDisable();pushPanel(el)}else{status.textContent=pt('working');const r=await pushEnable();pushPanel(el);if(r!=='ok')$('pushStatus')&&($('pushStatus').textContent=pt(r));else $('pushStatus')&&($('pushStatus').textContent=pt('testSent'))}};
 status.id='pushStatus';
 if(!p.on){el.append(main,status);return}
 status.textContent=pt('isOn');if(!state.zoneConfirmed)note(pt('zoneFirst'));
 const test=document.createElement('button');test.type='button';test.className='link-button push-test';test.textContent=pt('test');
 test.onclick=async()=>{test.disabled=true;try{const j=await pushSync(true,true);status.textContent=j&&j.test==='wait'?pt('testWait'):pt('testSent')}catch(e){status.textContent=pt(e&&e.status===503?'serverOff':'failed')}test.disabled=false};
 const box=(id,checked,label,on)=>{const l=document.createElement('label');l.className='push-check';const i=document.createElement('input');i.type='checkbox';i.id=id;i.checked=checked;i.onchange=()=>{on(i.checked);pushSync(true).catch(()=>{})};l.append(i,' '+label);return l};
 const live=box('pushLive',p.live,pt('live'),v=>{const q=pushPrefs();q.live=v;pushSave(q);pushPanel(el)});
 el.append(main,test,status,live);
 if(p.live){const t=document.createElement('div');t.className='push-topics';const lab=document.createElement('p');lab.className='push-sub';lab.textContent=pt('topics');t.append(lab);
  for(const c of PUSH_TOPICS){const b=document.createElement('button');b.type='button';b.className='push-chip'+(p.topics.includes(c)?' on':'');b.dataset.topic=c;b.setAttribute('aria-pressed',String(p.topics.includes(c)));b.textContent=u('live_'+c);
   b.onclick=()=>{const q=pushPrefs();q.topics=q.topics.includes(c)?q.topics.filter(x=>x!==c):[...q.topics,c];pushSave(q);b.classList.toggle('on');b.setAttribute('aria-pressed',String(q.topics.includes(c)));pushSync(true).catch(()=>{})};t.append(b)}
  el.append(t);note(pt('cap'))}
 el.append(box('pushRamadan',p.ramadan,pt('ramadan'),v=>{const q=pushPrefs();q.ramadan=v;pushSave(q)}));note(pt('prayersNote'))}

/* "Remind me" on a LIVE notice with a closing date or an event date. */
function pushHasRemind(id){return pushPrefs().remind.some(r=>String(r.id)===String(id))}
async function pushToggleRemind(it,btn){const p=pushPrefs();
 if(pushHasRemind(it.id)){p.remind=p.remind.filter(r=>String(r.id)!==String(it.id));pushSave(p);btn.textContent='🔔 '+pt('remindMe');btn.setAttribute('aria-pressed','false');toast(pt('remindOff'));pushSync(true).catch(()=>{});return}
 if(!p.on){const r=await pushEnable();if(r!=='ok'){toast(pt(r));return}}
 const q=pushPrefs();q.remind=[...q.remind.filter(r=>Date.parse(r.dl||r.ev)>Date.now()),{id:it.id,t:String(liveTitle(it)).slice(0,120),dl:it.dl||null,ev:it.dl?null:it.ev||null}].slice(-20);pushSave(q);
 btn.textContent='🔔 '+pt('reminded');btn.setAttribute('aria-pressed','true');toast(pt('remindOn'));pushSync(true).catch(()=>{})}
function pushRemindButton(it){if(!pushSupported()&&!pushIos())return null;const when=Date.parse(it.dl||it.ev||'');if(!(when>Date.now()+3600000))return null;
 const on=pushHasRemind(it.id),b=document.createElement('button');b.type='button';b.className='secondary-button live-remind';b.textContent='🔔 '+pt(on?'reminded':'remindMe');b.setAttribute('aria-pressed',String(on));
 b.onclick=()=>pushSupported()?pushToggleRemind(it,b):toast(pt('ios'));return b}

function pushPaint(){if(!pushReady)return;clearTimeout(pushPaint.t);pushPaint.t=setTimeout(()=>pushSync().catch(()=>{}),1500)}
function pushInit(){pushReady=true;document.addEventListener('visibilitychange',()=>{if(!document.hidden)pushPaint()});pushPaint()}
pushInit();
