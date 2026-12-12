// ---- v58: My Day planner. Tasks, a calendar with Hijri dates, prayer-anchored times ("10 min after Fajr"), repeats (daily,
// weekdays, monthly, Hijri days), checklists, attachments, reminders and one-tap Islamic routines.
// Everything is kept on this device: tasks in localStorage (ml.plan.v1), attachments in IndexedDB (ml-plan). A reminder's
// title and time go to the server only when web notifications are on, and only to deliver that reminder.
var planReady=false;
const PLAN_STORE='ml.plan.v1',PLAN_ANCHORS=['fajr','sunrise','duha','dhuhr','asr','maghrib','isha','lastThird'],PLAN_FILE_MAX=10*1024*1024;
const PLAN_T={
en:{plTitle:'My day',plAdd:'Add task',plCal:'Calendar',plRoutines:'Islamic routines',plAnytime:'Any time',plEmpty:'Nothing planned. Add a task or an Islamic routine.',plDone:'Done',
 plNew:'New task',plEdit:'Edit task',plName:'Title',plNotes:'Notes',plDate:'Date',plWhen:'When',plW_none:'Any time',plW_time:'At a time',plW_prayer:'Around a prayer',plTime:'Time',
 plAfter:'after',plBefore:'before',plMins:'minutes',plRepeat:'Repeat',plR_none:'Does not repeat',plR_daily:'Every day',plR_weekly:'On chosen days',plR_monthly:'Every month (same date)',plR_hijri:'Hijri dates each month',
 plHdays:'Hijri days (e.g. 13, 14, 15)',plChecklist:'Checklist',plAddItem:'Add item',plRemind:'Remind me',plRemindAt:'at the time',plRemindBefore:'{n} min before',plAlarm:'Alarm sound while the app is open',
 plSound:'Sound',plS_chime:'Chime',plS_beep:'Beep',plS_none:'Silent',plFiles:'Attachments',plAddFile:'Add photo or file',plFileBig:'Files must be under 10 MB.',plFileFail:'Could not save the file on this phone.',
 plSave:'Save',plDelete:'Delete task',plDeleteQ:'Delete this task and its attachments?',plSaved:'Saved',plDeleted:'Deleted',plNeedTitle:'Give the task a title.',
 plNotifyOff:'Reminders need notifications. Turn them on?',plNotifyOn:'Turn on notifications',plNotifyWeb:'On the website, reminders arrive as notifications with your phone\'s normal sound. The alarm sound plays when the app is open.',
 plNotifyIos:'On iPhone, add the app to your Home Screen first to get reminders.',plPrivacy:'Your tasks and attachments stay on this phone. A reminder\'s title and time are sent to our server only to deliver it.',
 plBackup:'Back up',plRestore:'Restore from backup',plBackupNote:'The backup file has your tasks, not attachments.',plRestored:'Restored {n} tasks',plBadFile:'That is not a planner backup.',
 plRoutinesNote:'Reminders, not rulings. Times follow your ACJU zone; Duha and the last third of the night are estimates.',plAdded:'Added',plAddedAlready:'Already in your planner',
 r_morning:'Morning adhkar',r_morningD:'After Fajr, before sunrise',r_duha:'Duha prayer',r_duhaD:'From about 20 minutes after sunrise',r_evening:'Evening adhkar',r_eveningD:'After Asr, before Maghrib',
 r_mulk:'Surah Al-Mulk',r_mulkD:'At night, before sleep',r_tahajjud:'Tahajjud',r_tahajjudD:'Last third of the night',r_monthu:'Monday & Thursday fast',r_monthuD:'Reminder before Fajr for suhoor',
 r_bid:'Ayyam al-Bid fast',r_bidD:'13th, 14th and 15th of each Hijri month',r_kahf:'Surah Al-Kahf',r_kahfD:'Every Friday',
 a_fajr:'Fajr',a_sunrise:'Sunrise',a_duha:'Duha',a_dhuhr:'Dhuhr',a_asr:'Asr',a_maghrib:'Maghrib',a_isha:'Isha',a_lastThird:'Last third of night',
 mk_fri:'Jumuʻah',mk_monthu:'Mon/Thu',mk_bid:'Ayyam al-Bid',mk_ram:'Ramadan',plToday:'Today',plPrev:'Previous month',plNext:'Next month',plDue:'Reminder',plOk:'OK',plTasksOn:'{n} tasks',plChooseZone:'Choose your ACJU zone for prayer-linked times.',
 wd:['Sun','Mon','Tue','Wed','Thu','Fri','Sat']},
ta:{plTitle:'என் நாள்',plAdd:'பணி சேர்',plCal:'நாட்காட்டி',plRoutines:'இஸ்லாமிய வழக்கங்கள்',plAnytime:'எந்த நேரமும்',plEmpty:'திட்டம் இல்லை. ஒரு பணியோ இஸ்லாமிய வழக்கமோ சேர்க்கவும்.',plDone:'முடிந்தது',
 plNew:'புதிய பணி',plEdit:'பணியைத் திருத்து',plName:'தலைப்பு',plNotes:'குறிப்புகள்',plDate:'தேதி',plWhen:'எப்போது',plW_none:'எந்த நேரமும்',plW_time:'குறித்த நேரத்தில்',plW_prayer:'தொழுகையை ஒட்டி',plTime:'நேரம்',
 plAfter:'பின்',plBefore:'முன்',plMins:'நிமிடங்கள்',plRepeat:'மீண்டும்',plR_none:'மீண்டும் இல்லை',plR_daily:'தினமும்',plR_weekly:'தேர்ந்த நாட்களில்',plR_monthly:'ஒவ்வொரு மாதமும் (அதே தேதி)',plR_hijri:'ஒவ்வொரு ஹிஜ்ரி மாதத்தின் தேதிகளில்',
 plHdays:'ஹிஜ்ரி நாட்கள் (எ.கா. 13, 14, 15)',plChecklist:'சரிபார்ப்புப் பட்டியல்',plAddItem:'உருப்படி சேர்',plRemind:'நினைவூட்டு',plRemindAt:'அந்த நேரத்தில்',plRemindBefore:'{n} நிமிடம் முன்',plAlarm:'செயலி திறந்திருக்கும்போது அலார ஒலி',
 plSound:'ஒலி',plS_chime:'மணியோசை',plS_beep:'பீப்',plS_none:'ஒலியின்றி',plFiles:'இணைப்புகள்',plAddFile:'படம் அல்லது கோப்பு சேர்',plFileBig:'கோப்புகள் 10 MB க்குள் இருக்க வேண்டும்.',plFileFail:'கோப்பை இந்த தொலைபேசியில் சேமிக்க முடியவில்லை.',
 plSave:'சேமி',plDelete:'பணியை நீக்கு',plDeleteQ:'இந்தப் பணியையும் இணைப்புகளையும் நீக்கவா?',plSaved:'சேமிக்கப்பட்டது',plDeleted:'நீக்கப்பட்டது',plNeedTitle:'பணிக்கு ஒரு தலைப்பு கொடுக்கவும்.',
 plNotifyOff:'நினைவூட்டலுக்கு அறிவிப்புகள் தேவை. இயக்கவா?',plNotifyOn:'அறிவிப்புகளை இயக்கு',plNotifyWeb:'இணையதளத்தில் நினைவூட்டல்கள் தொலைபேசியின் வழக்கமான ஒலியுடன் அறிவிப்பாக வரும். செயலி திறந்திருக்கும்போது அலார ஒலி ஒலிக்கும்.',
 plNotifyIos:'iPhone இல் நினைவூட்டல்களுக்கு முதலில் செயலியை Home Screen இல் சேர்க்கவும்.',plPrivacy:'உங்கள் பணிகளும் இணைப்புகளும் இந்தத் தொலைபேசியிலேயே இருக்கும். நினைவூட்டலை அனுப்ப மட்டுமே அதன் தலைப்பும் நேரமும் எமது சேவையகத்துக்குச் செல்லும்.',
 plBackup:'காப்புப்பிரதி',plRestore:'காப்புப்பிரதியிலிருந்து மீட்டெடு',plBackupNote:'காப்புக் கோப்பில் பணிகள் உள்ளன, இணைப்புகள் இல்லை.',plRestored:'{n} பணிகள் மீட்டெடுக்கப்பட்டன',plBadFile:'இது திட்டமிடல் காப்புக் கோப்பு அல்ல.',
 plRoutinesNote:'இவை நினைவூட்டல்கள், மார்க்கத் தீர்ப்புகள் அல்ல. நேரங்கள் உங்கள் ACJU வலயத்தைப் பின்பற்றும்; ளுஹா மற்றும் இரவின் கடைசி மூன்றிலொரு பகுதி மதிப்பீடுகள்.',plAdded:'சேர்க்கப்பட்டது',plAddedAlready:'ஏற்கனவே உள்ளது',
 r_morning:'காலை திக்ர்',r_morningD:'ஃபஜ்ருக்குப் பின், சூரிய உதயத்துக்கு முன்',r_duha:'ளுஹா தொழுகை',r_duhaD:'சூரிய உதயத்திலிருந்து சுமார் 20 நிமிடங்களுக்குப் பின்',r_evening:'மாலை திக்ர்',r_eveningD:'அஸருக்குப் பின், மஃரிபுக்கு முன்',
 r_mulk:'ஸூரத்துல் முல்க்',r_mulkD:'இரவில், உறங்கும் முன்',r_tahajjud:'தஹஜ்ஜுத்',r_tahajjudD:'இரவின் கடைசி மூன்றிலொரு பகுதி',r_monthu:'திங்கள், வியாழன் நோன்பு',r_monthuD:'ஸஹருக்காக ஃபஜ்ருக்கு முன் நினைவூட்டல்',
 r_bid:'அய்யாமுல் பீழ் நோன்பு',r_bidD:'ஒவ்வொரு ஹிஜ்ரி மாதத்தின் 13, 14, 15',r_kahf:'ஸூரத்துல் கஹ்ஃப்',r_kahfD:'ஒவ்வொரு வெள்ளியும்',
 a_fajr:'ஃபஜ்ர்',a_sunrise:'சூரிய உதயம்',a_duha:'ளுஹா',a_dhuhr:'ளுஹ்ர்',a_asr:'அஸர்',a_maghrib:'மஃரிப்',a_isha:'இஷா',a_lastThird:'இரவின் கடைசி மூன்றில்',
 mk_fri:'ஜுமுஆ',mk_monthu:'திங்/வியா',mk_bid:'அய்யாமுல் பீழ்',mk_ram:'ரமலான்',plToday:'இன்று',plPrev:'முந்தைய மாதம்',plNext:'அடுத்த மாதம்',plDue:'நினைவூட்டல்',plOk:'சரி',plTasksOn:'{n} பணிகள்',plChooseZone:'தொழுகையை ஒட்டிய நேரங்களுக்கு உங்கள் ACJU வலயத்தைத் தேர்ந்தெடுக்கவும்.',
 wd:['ஞா','தி','செ','பு','வி','வெ','ச']},
si:{plTitle:'මගේ දවස',plAdd:'කාර්යයක් එක් කරන්න',plCal:'දින දර්ශනය',plRoutines:'ඉස්ලාමීය චර්යා',plAnytime:'ඕනෑම වේලාවක',plEmpty:'සැලසුම් කිසිවක් නැත. කාර්යයක් හෝ ඉස්ලාමීය චර්යාවක් එක් කරන්න.',plDone:'අවසන්',
 plNew:'නව කාර්යය',plEdit:'කාර්යය සංස්කරණය',plName:'මාතෘකාව',plNotes:'සටහන්',plDate:'දිනය',plWhen:'කවදාද',plW_none:'ඕනෑම වේලාවක',plW_time:'නියමිත වේලාවක',plW_prayer:'නැමදුමකට අනුව',plTime:'වේලාව',
 plAfter:'පසු',plBefore:'පෙර',plMins:'මිනිත්තු',plRepeat:'පුනරාවර්තනය',plR_none:'නැවත නොවේ',plR_daily:'දිනපතා',plR_weekly:'තෝරාගත් දිනවල',plR_monthly:'සෑම මසකම (එම දිනයේ)',plR_hijri:'සෑම හිජ්රි මසකම දිනවල',
 plHdays:'හිජ්රි දින (උදා. 13, 14, 15)',plChecklist:'පිරික්සුම් ලැයිස්තුව',plAddItem:'අයිතමයක් එක් කරන්න',plRemind:'මතක් කරන්න',plRemindAt:'එම වේලාවේ',plRemindBefore:'මිනිත්තු {n}කට පෙර',plAlarm:'යෙදුම විවෘතව ඇති විට එලාම් හඬ',
 plSound:'හඬ',plS_chime:'සීනුව',plS_beep:'බීප්',plS_none:'නිහඬ',plFiles:'ඇමුණුම්',plAddFile:'ඡායාරූපයක් හෝ ගොනුවක් එක් කරන්න',plFileBig:'ගොනු 10 MB ට අඩු විය යුතුය.',plFileFail:'ගොනුව මෙම දුරකථනයේ සුරැකිය නොහැකි විය.',
 plSave:'සුරකින්න',plDelete:'කාර්යය මකන්න',plDeleteQ:'මෙම කාර්යය සහ ඇමුණුම් මකන්නද?',plSaved:'සුරකින ලදී',plDeleted:'මකා දමන ලදී',plNeedTitle:'කාර්යයට මාතෘකාවක් දෙන්න.',
 plNotifyOff:'මතක් කිරීම්වලට දැනුම්දීම් අවශ්‍යයි. සක්‍රිය කරන්නද?',plNotifyOn:'දැනුම්දීම් සක්‍රිය කරන්න',plNotifyWeb:'වෙබ් අඩවියේ මතක් කිරීම් දුරකථනයේ සාමාන්‍ය හඬින් දැනුම්දීම් ලෙස ලැබේ. යෙදුම විවෘතව ඇති විට එලාම් හඬ වාදනය වේ.',
 plNotifyIos:'iPhone හි මතක් කිරීම් ලැබීමට පළමුව යෙදුම Home Screen වෙත එක් කරන්න.',plPrivacy:'ඔබේ කාර්ය සහ ඇමුණුම් මෙම දුරකථනයේම පවතී. මතක් කිරීමක මාතෘකාව සහ වේලාව අපගේ සේවාදායකයට යවන්නේ එය ලබා දීමට පමණි.',
 plBackup:'උපස්ථ කරන්න',plRestore:'උපස්ථයෙන් ප්‍රතිසාධනය',plBackupNote:'උපස්ථ ගොනුවේ ඔබේ කාර්ය ඇත, ඇමුණුම් නැත.',plRestored:'කාර්ය {n}ක් ප්‍රතිසාධනය කළා',plBadFile:'එය සැලසුම් උපස්ථයක් නොවේ.',
 plRoutinesNote:'මේවා මතක් කිරීම් මිස ආගමික තීන්දු නොවේ. වේලාවන් ඔබේ ACJU කලාපය අනුගමනය කරයි; දුහා සහ රාත්‍රියේ අවසන් තුනෙන් එක ඇස්තමේන්තු වේ.',plAdded:'එක් කළා',plAddedAlready:'දැනටමත් ඇත',
 r_morning:'උදෑසන අද්කාර්',r_morningD:'ෆජ්ර් පසු, හිරු උදාවට පෙර',r_duha:'දුහා නැමදුම',r_duhaD:'හිරු උදාවෙන් මිනිත්තු 20කට පමණ පසු',r_evening:'සවස අද්කාර්',r_eveningD:'අසර් පසු, මග්රිබ් පෙර',
 r_mulk:'සූරා අල්-මුල්ක්',r_mulkD:'රාත්‍රියේ, නින්දට පෙර',r_tahajjud:'තහජ්ජුද්',r_tahajjudD:'රාත්‍රියේ අවසන් තුනෙන් එක',r_monthu:'සඳුදා සහ බ්‍රහස්පතින්දා උපවාසය',r_monthuD:'සහූර් සඳහා ෆජ්ර් පෙර මතක් කිරීම',
 r_bid:'අය්යාමුල් බීද් උපවාසය',r_bidD:'සෑම හිජ්රි මසකම 13, 14, 15',r_kahf:'සූරා අල්-කහ්ෆ්',r_kahfD:'සෑම සිකුරාදාවකම',
 a_fajr:'ෆජ්ර්',a_sunrise:'හිරු උදාව',a_duha:'දුහා',a_dhuhr:'ළුහ්ර්',a_asr:'අසර්',a_maghrib:'මග්රිබ්',a_isha:'ඉෂා',a_lastThird:'රාත්‍රියේ අවසන් තුනෙන් එක',
 mk_fri:'ජුමුආ',mk_monthu:'සඳු/බ්‍රහස්',mk_bid:'අය්යාමුල් බීද්',mk_ram:'රාමසාන්',plToday:'අද',plPrev:'පෙර මාසය',plNext:'ඊළඟ මාසය',plDue:'මතක් කිරීම',plOk:'හරි',plTasksOn:'කාර්ය {n}',plChooseZone:'නැමදුම්වලට අනුව වේලාවන් සඳහා ඔබේ ACJU කලාපය තෝරන්න.',
 wd:['ඉරි','සඳු','අඟ','බදා','බ්‍රහ','සිකු','සෙන']}};
function pl(k,vars){let s=(PLAN_T[state.lang]||PLAN_T.en)[k]??PLAN_T.en[k]??k;if(vars&&typeof s==='string')for(const [a,b] of Object.entries(vars))s=s.split('{'+a+'}').join(String(b));return s}

/* ---------------- data ---------------- */
function planId(){const a=new Uint8Array(9);crypto.getRandomValues(a);return Array.from(a,x=>x.toString(36).padStart(2,'0')).join('').slice(0,14)}
function planClean(t){if(!t||typeof t!=='object'||typeof t.id!=='string'||!/^[a-z0-9]{6,20}$/.test(t.id))return null;
 const str=(v,n)=>typeof v==='string'?v.slice(0,n):'',dk=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
 const w=t.when&&typeof t.when==='object'?t.when:{},r=t.repeat&&typeof t.repeat==='object'?t.repeat:{};
 const when={type:['none','time','prayer'].includes(w.type)?w.type:'none',time:/^\d{2}:\d{2}$/.test(w.time||'')?w.time:'09:00',prayer:PLAN_ANCHORS.includes(w.prayer)?w.prayer:'fajr',offset:Math.max(-240,Math.min(240,Math.round(Number(w.offset)||0)))};
 const repeat={type:['none','daily','weekly','monthly','hijri'].includes(r.type)?r.type:'none',days:Array.isArray(r.days)?[...new Set(r.days.filter(x=>Number.isInteger(x)&&x>=0&&x<=6))]:[],hdays:Array.isArray(r.hdays)?[...new Set(r.hdays.filter(x=>Number.isInteger(x)&&x>=1&&x<=30))]:[]};
 const done={};if(t.done&&typeof t.done==='object')for(const [k,v] of Object.entries(t.done))if(dk(k)&&v===true)done[k]=true;
 const check=Array.isArray(t.check)?t.check.slice(0,50).map(c=>({t:str(c&&c.t,200),ok:c&&typeof c.ok==='object'&&c.ok?Object.fromEntries(Object.entries(c.ok).filter(([k,v])=>dk(k)&&v===true)):{}})).filter(c=>c.t):[];
 const files=Array.isArray(t.files)?t.files.slice(0,20).filter(f=>f&&typeof f.id==='string'&&/^[a-z0-9]{6,20}$/.test(f.id)).map(f=>({id:f.id,name:str(f.name,120)||'file',type:str(f.type,80),size:Number(f.size)||0})):[];
 return {id:t.id,title:str(t.title,120),notes:str(t.notes,2000),date:dk(t.date)||localDateKey(),when,repeat,check,files,done,
  remind:t.remind!==false&&when.type!=='none',before:[0,5,10,15,30,60].includes(t.before)?t.before:0,sound:['chime','beep','none'].includes(t.sound)?t.sound:'chime',routine:str(t.routine,20)||null,created:Number(t.created)||Date.now()}}
function planLoad(){let d=null;try{d=JSON.parse(localStorage.getItem(PLAN_STORE)||'null')}catch{}const tasks=d&&Array.isArray(d.tasks)?d.tasks.map(planClean).filter(Boolean):[];return {v:1,tasks}}
let planData=null;
function planGet(){if(!planData)planData=planLoad();return planData}
function planSave(){const d=planGet();try{localStorage.setItem(PLAN_STORE,JSON.stringify(d))}catch{toast(pl('plFileFail'))}planChanged()}
function planChanged(){planPaint();if(typeof pushPaint==='function')pushPaint();planNativeSync()}

/* ---------------- dates and times ---------------- */
function planWeekday(k){return new Date(k+'T12:00:00Z').getUTCDay()}
function planAddDays(k,n){const d=new Date(k+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function planHijri(k){try{return typeof hijriAt==='function'?hijriAt(k):hijriCivil(atLocalDate(k,'12:00').getTime()+hijriOffset()*86400000)}catch{return null}}
function planOccurs(t,k){if(k<t.date)return false;const r=t.repeat;
 if(r.type==='none')return k===t.date;if(r.type==='daily')return true;if(r.type==='weekly')return r.days.includes(planWeekday(k));
 if(r.type==='monthly'){const want=Number(t.date.slice(8)),last=new Date(Date.UTC(Number(k.slice(0,4)),Number(k.slice(5,7)),0)).getUTCDate();return Number(k.slice(8))===Math.min(want,last)}
 if(r.type==='hijri'){const h=planHijri(k);return !!h&&r.hdays.includes(h.d)}return false}
function planAnchor(k,a){const e=displayEntry(k);if(!e)return null;if(a==='duha'||a==='lastThird'){const x=additionalTimes(k,e,displayEntry(nextDateKey(k)));return x[a]||null}return atLocalDate(k,e.times[a])||null}
function planTimeOn(t,k){if(t.when.type==='time')return atLocalDate(k,t.when.time);if(t.when.type==='prayer'){const a=planAnchor(k,t.when.prayer);return a?new Date(a.getTime()+t.when.offset*60000):null}return null}
function planWhenText(t,k){if(t.when.type==='none')return pl('plAnytime');const at=planTimeOn(t,k),clock=at?displayClock(at):'—';
 if(t.when.type==='time')return clock;const o=t.when.offset,name=pl('a_'+t.when.prayer);return (o===0?name:Math.abs(o)+' '+pl('plMins')+' '+(o>0?pl('plAfter'):pl('plBefore'))+' '+name)+' · '+clock}
function planDay(k){return planGet().tasks.filter(t=>planOccurs(t,k)).map(t=>({t,at:planTimeOn(t,k)})).sort((a,b)=>(a.at?a.at.getTime():-1)-(b.at?b.at.getTime():-1)||a.t.title.localeCompare(b.t.title))}
// Reminders due between now and the limit, soonest first. Used for web push, Android notifications and the in-app alarm.
function planDue(from,to,max=60){const out=[],last=localDateKey(to);let k=localDateKey(new Date(from.getTime()-86400000));for(let i=0;i<20&&out.length<max*2&&k<=last;i++,k=nextDateKey(k)){
  for(const {t,at} of planDay(k)){if(!t.remind||!at||t.done[k])continue;const when=new Date(at.getTime()-t.before*60000);if(when>from&&when<to)out.push({t,k,at,when})}}
 return out.sort((a,b)=>a.when-b.when).slice(0,max)}
function planPushItems(now,lim){return planDue(new Date(now.getTime()+30000),new Date(lim),60).map(x=>({at:x.when.toISOString(),kind:'task',tag:('t:'+x.t.id+':'+x.k).slice(0,64),title:x.t.title.slice(0,80)||pl('plDue'),body:planWhenText(x.t,x.k).slice(0,240),url:'/?plan='+x.k}))}

/* ---------------- attachments (IndexedDB, this phone only) ---------------- */
let planDbP=null;
function planDb(){if(planDbP)return planDbP;planDbP=new Promise((res,rej)=>{try{const r=indexedDB.open('ml-plan',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}});planDbP.catch(()=>{planDbP=null});return planDbP}
async function planFile(op,id,blob){const db=await planDb();return new Promise((res,rej)=>{const tx=db.transaction('files',op==='get'?'readonly':'readwrite'),st=tx.objectStore('files');
 const r=op==='get'?st.get(id):op==='put'?st.put(blob,id):st.delete(id);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}

/* ---------------- My Day (Today tab) ---------------- */
function planDone(t,k){return !!t.done[k]}
function planToggle(t,k){const x=planGet().tasks.find(y=>y.id===t.id);if(!x)return;if(x.done[k])delete x.done[k];else x.done[k]=true;planSave()}
function planRow(t,k,at){const row=safeElement('div','pl-row'+(planDone(t,k)?' done':''));row.dataset.id=t.id;
 const cb=document.createElement('input');cb.type='checkbox';cb.className='pl-check';cb.checked=planDone(t,k);cb.setAttribute('aria-label',pl('plDone')+': '+t.title);cb.onchange=()=>planToggle(t,k);
 const body=safeElement('button','pl-body');body.type='button';body.append(safeElement('strong','',t.title));
 const meta=[t.when.type==='none'?'':planWhenText(t,k)];if(t.check.length)meta.push('☑ '+t.check.filter(c=>c.ok[k]).length+'/'+t.check.length);if(t.files.length)meta.push('📎 '+t.files.length);if(t.repeat.type!=='none')meta.push('↻');
 const m=meta.filter(Boolean).join(' · ');if(m)body.append(safeElement('small','',m));body.onclick=()=>planEditor(t.id,k);row.append(cb,body);return row}
function planDayNodes(k){const items=planDay(k),wrap=safeElement('div','pl-day');const e=displayEntry(k);
 const any=items.filter(x=>!x.at);if(any.length){wrap.append(safeElement('h3','pl-sub',pl('plAnytime')));for(const x of any)wrap.append(planRow(x.t,k))}
 const timed=items.filter(x=>x.at);const slots=e?['fajr','sunrise','dhuhr','asr','maghrib','isha'].map(p=>({p,at:atLocalDate(k,e.times[p])})).filter(x=>x.at):[];
 let i=0;for(const s of slots){while(i<timed.length&&timed[i].at<s.at){wrap.append(planRow(timed[i].t,k));i++}const pr=safeElement('div','pl-prayer');pr.append(safeElement('span','',pl('a_'+s.p)),safeElement('span','',displayClock(s.at)));wrap.append(pr)}
 while(i<timed.length){wrap.append(planRow(timed[i].t,k));i++}
 if(!items.length)wrap.append(safeElement('p','pl-empty',pl('plEmpty')));return wrap}
function planPaint(){if(!planReady)return;const box=$('planBlock');if(!box)return;const k=localDateKey(),h=planHijri(k);
 const head=safeElement('div','pl-head');const t=safeElement('div','');t.append(safeElement('h2','',pl('plTitle')));const n=planDay(k),left=n.filter(x=>!planDone(x.t,k)).length;
 t.append(safeElement('small','',(h&&mlRemote.hijri.enabled&&state.display?.hijri!==false?hijriText(h,state.lang)+' · ':'')+pl('plTasksOn',{n:left})));head.append(t);
 const add=safeElement('button','pl-add','+');add.type='button';add.setAttribute('aria-label',pl('plAdd'));add.onclick=()=>planEditor(null,k);head.append(add);
 const acts=safeElement('div','pl-acts');for(const [key,fn] of [['plCal',()=>planCalendar()],['plRoutines',()=>planRoutines()]]){const b=safeElement('button','pl-act',pl(key));b.type='button';b.onclick=fn;acts.append(b)}
 box.replaceChildren(head,planDayNodes(k),acts)}

/* ---------------- editor ---------------- */
function planEditor(id,k=localDateKey()){const ex=id?planGet().tasks.find(t=>t.id===id):null;const t=ex?JSON.parse(JSON.stringify(ex)):planClean({id:planId(),date:k,title:'',when:{type:'none'},remind:true,created:Date.now()});
 const box=safeElement('div','pl-edit');const lab=(txt,el)=>{const l=safeElement('label','pl-field');l.append(safeElement('span','',txt),el);return l};
 const title=document.createElement('input');title.className='tl-input';title.maxLength=120;title.value=t.title;title.id='plTitleIn';
 const notes=document.createElement('textarea');notes.className='tl-input pl-notes';notes.maxLength=2000;notes.rows=3;notes.value=t.notes;
 const date=document.createElement('input');date.type='date';date.className='tl-input';date.value=t.date;
 const whenSel=document.createElement('select');whenSel.className='tl-input';whenSel.id='plWhenSel';for(const w of ['none','time','prayer']){const o=document.createElement('option');o.value=w;o.textContent=pl('plW_'+w);whenSel.append(o)}whenSel.value=t.when.type;
 const time=document.createElement('input');time.type='time';time.className='tl-input';time.value=t.when.time;
 const pr=document.createElement('select');pr.className='tl-input';pr.id='plPrayerSel';for(const a of PLAN_ANCHORS){const o=document.createElement('option');o.value=a;o.textContent=pl('a_'+a);pr.append(o)}pr.value=t.when.prayer;
 const dir=document.createElement('select');dir.className='tl-input';for(const [v,s] of [['1','plAfter'],['-1','plBefore']]){const o=document.createElement('option');o.value=v;o.textContent=pl(s);dir.append(o)}dir.value=t.when.offset<0?'-1':'1';
 const mins=document.createElement('input');mins.type='number';mins.min='0';mins.max='240';mins.className='tl-input';mins.value=String(Math.abs(t.when.offset));mins.id='plMinsIn';
 const prBox=safeElement('div','pl-inline');prBox.append(mins,safeElement('span','',pl('plMins')),dir,pr);
 const rep=document.createElement('select');rep.className='tl-input';rep.id='plRepeatSel';for(const r of ['none','daily','weekly','monthly','hijri']){const o=document.createElement('option');o.value=r;o.textContent=pl('plR_'+r);rep.append(o)}rep.value=t.repeat.type;
 const days=safeElement('div','pl-days');pl('wd').forEach((w,i)=>{const b=safeElement('button','pl-day-chip',w);b.type='button';b.setAttribute('aria-pressed',String(t.repeat.days.includes(i)));b.dataset.d=i;b.onclick=()=>b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));days.append(b)});
 const hd=document.createElement('input');hd.className='tl-input';hd.inputMode='numeric';hd.value=t.repeat.hdays.join(', ');hd.placeholder='13, 14, 15';
 const checkBox=safeElement('div','pl-checklist');const drawCheck=()=>{checkBox.replaceChildren();t.check.forEach((c,i)=>{const r=safeElement('div','pl-citem');const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!c.ok[k];cb.onchange=()=>{if(cb.checked)c.ok[k]=true;else delete c.ok[k]};
   const tx=document.createElement('input');tx.className='tl-input';tx.value=c.t;tx.maxLength=200;tx.oninput=()=>{c.t=tx.value};const del=safeElement('button','pl-x','×');del.type='button';del.setAttribute('aria-label',pl('plDelete'));del.onclick=()=>{t.check.splice(i,1);drawCheck()};r.append(cb,tx,del);checkBox.append(r)});
  const add=safeElement('button','tl-link',pl('plAddItem'));add.type='button';add.onclick=()=>{if(t.check.length<50){t.check.push({t:'',ok:{}});drawCheck();checkBox.querySelectorAll('input.tl-input')[t.check.length-1]?.focus()}};checkBox.append(add)};drawCheck();
 const remind=document.createElement('input');remind.type='checkbox';remind.checked=ex?t.remind:true;remind.id='plRemindCb';
 const before=document.createElement('select');before.className='tl-input';for(const n of [0,5,10,15,30,60]){const o=document.createElement('option');o.value=String(n);o.textContent=n?pl('plRemindBefore',{n}):pl('plRemindAt');before.append(o)}before.value=String(t.before);
 const sound=document.createElement('select');sound.className='tl-input';for(const s of ['chime','beep','none']){const o=document.createElement('option');o.value=s;o.textContent=pl('plS_'+s);sound.append(o)}sound.value=t.sound;
 const test=safeElement('button','tl-link','▶');test.type='button';test.setAttribute('aria-label',pl('plSound'));test.onclick=()=>planBeep(sound.value);
 const remBox=safeElement('div','pl-remind');const rl=safeElement('label','pl-inline');rl.append(remind,safeElement('span','',pl('plRemind')),before);const sl=safeElement('div','pl-inline');sl.append(safeElement('span','',pl('plAlarm')),sound,test);remBox.append(rl,sl);
 const hint=safeElement('div','pl-hint');remBox.append(hint);
 const files=safeElement('div','pl-files');const drawFiles=()=>{files.replaceChildren();for(const f of t.files){const r=safeElement('div','pl-file');const open=safeElement('button','tl-link',f.name);open.type='button';open.onclick=()=>planOpenFile(f);
   const del=safeElement('button','pl-x','×');del.type='button';del.setAttribute('aria-label',pl('plDelete')+': '+f.name);del.onclick=()=>{t.files=t.files.filter(x=>x.id!==f.id);t._drop=(t._drop||[]).concat(f.id);drawFiles()};r.append(open,del);files.append(r)}
  const inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.accept='image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt';inp.id='plFileIn';inp.className='pl-filein';
  const lb=safeElement('label','pl-act',pl('plAddFile'));lb.htmlFor='plFileIn';inp.onchange=async()=>{for(const f of [...inp.files]){if(f.size>PLAN_FILE_MAX){toast(pl('plFileBig'));continue}if(t.files.length>=20)break;const fid=planId();
    try{await planFile('put',fid,f);t.files.push({id:fid,name:f.name.slice(0,120),type:f.type.slice(0,80),size:f.size});t._new=(t._new||[]).concat(fid)}catch{toast(pl('plFileFail'))}}drawFiles()};files.append(inp,lb)};drawFiles();
 const sync=()=>{const w=whenSel.value;time.parentElement.hidden=w!=='time';prBox.parentElement.hidden=w!=='prayer';remBox.hidden=w==='none';days.parentElement.hidden=rep.value!=='weekly';hd.parentElement.hidden=rep.value!=='hijri';planNotifyHint(hint)};
 whenSel.onchange=sync;rep.onchange=sync;
 box.append(lab(pl('plName'),title),lab(pl('plDate'),date),lab(pl('plWhen'),whenSel),lab(pl('plTime'),time),lab('',prBox),lab(pl('plRepeat'),rep),lab('',days),lab(pl('plHdays'),hd),remBox,
  safeElement('h3','pl-sub',pl('plChecklist')),checkBox,lab(pl('plNotes'),notes),safeElement('h3','pl-sub',pl('plFiles')),files);
 if(t.when.type==='prayer'&&!state.zoneConfirmed)box.append(safeElement('p','pl-hintline',pl('plChooseZone')));
 const save=safeElement('button','primary-button pl-save',pl('plSave'));save.type='button';save.id='plSaveBtn';
 save.onclick=()=>{if(!title.value.trim()){toast(pl('plNeedTitle'));title.focus();return}
  t.title=title.value.trim();t.notes=notes.value;t.date=/^\d{4}-\d{2}-\d{2}$/.test(date.value)?date.value:t.date;
  t.when={type:whenSel.value,time:time.value||'09:00',prayer:pr.value,offset:Number(dir.value)*Math.min(240,Math.abs(Math.round(Number(mins.value)||0)))};
  t.repeat={type:rep.value,days:[...days.querySelectorAll('[aria-pressed=true]')].map(b=>Number(b.dataset.d)),hdays:String(hd.value).split(/[^0-9]+/).map(Number).filter(n=>n>=1&&n<=30)};
  if(t.repeat.type==='weekly'&&!t.repeat.days.length)t.repeat.days=[planWeekday(t.date)];if(t.repeat.type==='hijri'&&!t.repeat.hdays.length){const h=planHijri(t.date);if(h)t.repeat.hdays=[h.d]}
  t.remind=remind.checked;t.before=Number(before.value);t.sound=sound.value;t.check=t.check.filter(c=>c.t.trim());
  for(const fid of t._drop||[])planFile('del',fid).catch(()=>{});delete t._drop;delete t._new;
  const clean=planClean(t);const d=planGet();const i=d.tasks.findIndex(x=>x.id===clean.id);if(i>=0)d.tasks[i]=clean;else d.tasks.push(clean);planSave();closeSheet();toast(pl('plSaved'));
  if(clean.remind&&clean.when.type!=='none')planEnsureNotify()};
 box.append(save);
 if(ex){const del=safeElement('button','secondary-button pl-del',pl('plDelete'));del.type='button';del.onclick=()=>{if(!confirm(pl('plDeleteQ')))return;for(const f of ex.files)planFile('del',f.id).catch(()=>{});const d=planGet();d.tasks=d.tasks.filter(x=>x.id!==ex.id);planSave();closeSheet();toast(pl('plDeleted'))};box.append(del)}
 openSheet(ex?pl('plEdit'):pl('plNew'),box);sync();if(!ex)setTimeout(()=>title.focus(),50)}
async function planOpenFile(f){try{const b=await planFile('get',f.id);if(!b){toast(pl('plFileFail'));return}const url=URL.createObjectURL(b);
  if(/^image\//.test(f.type)){const box=safeElement('div','pl-preview');const img=document.createElement('img');img.src=url;img.alt=f.name;img.onload=()=>{};box.append(img);openSheet(f.name,box);setTimeout(()=>URL.revokeObjectURL(url),60000);return}
  const a=document.createElement('a');a.href=url;a.download=f.name;a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch{toast(pl('plFileFail'))}}

/* ---------------- reminders: permission, Android, in-app alarm ---------------- */
function planNative(){return !!window.Capacitor?.Plugins?.LocalNotifications&&typeof pushNative==='function'&&pushNative()}
function planNotifyHint(el){if(!el)return;el.replaceChildren();if(planNative())return;
 if(typeof pushIos==='function'&&pushIos()){el.append(safeElement('p','pl-hintline',pl('plNotifyIos')));return}
 el.append(safeElement('p','pl-hintline',pl('plNotifyWeb')));
 const on=typeof pushPrefs==='function'&&pushPrefs().on&&'Notification'in window&&Notification.permission==='granted';
 if(!on&&typeof pushSupported==='function'&&pushSupported()){el.append(safeElement('p','pl-hintline',pl('plNotifyOff')));const b=safeElement('button','tl-link pl-notify',pl('plNotifyOn'));b.type='button';b.onclick=async()=>{try{await pushEnable();pushPaint()}catch{}planNotifyHint(el)};el.append(b)}}
async function planEnsureNotify(){if(planNative()){try{const LN=window.Capacitor.Plugins.LocalNotifications;let p=await LN.checkPermissions();if(p.display==='prompt')p=await LN.requestPermissions()}catch{}planNativeSync();return}}
// Android app: schedule the next 14 days of task reminders as local notifications (ids 710000-710199).
async function planNativeSync(){if(!planNative())return;const LN=window.Capacitor.Plugins.LocalNotifications;clearTimeout(planNativeSync.t);planNativeSync.t=setTimeout(async()=>{
 try{const p=await LN.checkPermissions();if(p.display!=='granted')return;let old=[];try{old=JSON.parse(localStorage.getItem('ml.plan.native')||'[]')}catch{}
  if(old.length)await LN.cancel({notifications:old.map(id=>({id}))});const now=new Date(),due=planDue(now,new Date(now.getTime()+14*86400000),60);
  const list=due.map((x,i)=>({id:710000+i,title:x.t.title.slice(0,80),body:planWhenText(x.t,x.k),schedule:{at:x.when,allowWhileIdle:true},extra:{url:'/?plan='+x.k}}));
  if(list.length)await LN.schedule({notifications:list});localStorage.setItem('ml.plan.native',JSON.stringify(list.map(x=>x.id)))}catch{}},800)}
let planAudio=null;
function planBeep(kind){if(kind==='none')return;try{planAudio=planAudio||new (window.AudioContext||window.webkitAudioContext)();const c=planAudio;if(c.state==='suspended')c.resume();
 const notes=kind==='beep'?[[880,0,.18],[880,.3,.18],[880,.6,.18]]:[[659,0,.5],[784,.25,.5],[988,.5,.9]];
 for(const [f,s,d] of notes){const o=c.createOscillator(),g=c.createGain();o.type=kind==='beep'?'square':'sine';o.frequency.value=f;g.gain.setValueAtTime(0,c.currentTime+s);g.gain.linearRampToValueAtTime(kind==='beep'?.08:.2,c.currentTime+s+.02);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+s+d);o.connect(g).connect(c.destination);o.start(c.currentTime+s);o.stop(c.currentTime+s+d+.05)}}catch{}}
const planFired=new Set();
function planTick(){if(document.hidden)return;const now=new Date();for(const x of planDue(new Date(now.getTime()-90000),new Date(now.getTime()+1000),10)){const tag=x.t.id+':'+x.k+':'+x.when.getTime();if(planFired.has(tag))continue;planFired.add(tag);
  planBeep(x.t.sound);
  // Never replace a sheet the person is using (e.g. an unsaved task): show a toast instead.
  if(!$('overlay').hidden){toast('⏰ '+x.t.title+' · '+planWhenText(x.t,x.k));break}
  const box=safeElement('div','pl-alarm');box.append(safeElement('p','pl-alarm-when',planWhenText(x.t,x.k)));if(x.t.notes)box.append(safeElement('p','',x.t.notes.slice(0,300)));
  const ok=safeElement('button','primary-button',pl('plDone'));ok.type='button';ok.onclick=()=>{const y=planGet().tasks.find(z=>z.id===x.t.id);if(y){y.done[x.k]=true;planSave()}closeSheet()};
  const later=safeElement('button','secondary-button',pl('plOk'));later.type='button';later.onclick=()=>closeSheet();box.append(ok,later);openSheet('⏰ '+x.t.title,box);break}}

/* ---------------- calendar ---------------- */
function planMarks(k){const out=[],w=planWeekday(k),h=planHijri(k);if(w===5)out.push('fri');if(w===1||w===4)out.push('monthu');if(h&&h.d>=13&&h.d<=15)out.push('bid');if(h&&h.m===9)out.push('ram');return out}
function planCalendar(month=localDateKey().slice(0,7),sel=localDateKey()){const box=safeElement('div','pl-cal');const head=safeElement('div','pl-cal-head');
 const prev=safeElement('button','pl-nav','‹');prev.type='button';prev.setAttribute('aria-label',pl('plPrev'));const next=safeElement('button','pl-nav','›');next.type='button';next.setAttribute('aria-label',pl('plNext'));
 const first=month+'-01',y=Number(month.slice(0,4)),m=Number(month.slice(5,7));const shift=n=>{const d=new Date(Date.UTC(y,m-1+n,1));return d.toISOString().slice(0,7)};
 prev.onclick=()=>planCalendar(shift(-1),sel);next.onclick=()=>planCalendar(shift(1),sel);
 const title=new Intl.DateTimeFormat(state.lang==='en'?'en-GB':state.lang+'-LK',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(first+'T12:00:00Z'));
 const h1=planHijri(first),hl=planHijri(planAddDays(shift(1)+'-01',-1));const ht=h1&&hl?(HIJRI_MONTHS[state.lang==='ta'?'ta':'en'][h1.m-1]+(h1.m!==hl.m?' – '+HIJRI_MONTHS[state.lang==='ta'?'ta':'en'][hl.m-1]:'')+' '+hl.y):'';
 const tl=safeElement('div','pl-cal-title');tl.append(safeElement('strong','',title),safeElement('small','',ht));head.append(prev,tl,next);
 const grid=safeElement('div','pl-grid');grid.setAttribute('role','grid');pl('wd').forEach(w=>grid.append(safeElement('span','pl-wd',w)));
 const startW=planWeekday(first),days=new Date(Date.UTC(y,m,0)).getUTCDate(),today=localDateKey();for(let i=0;i<startW;i++)grid.append(safeElement('span',''));
 for(let d=1;d<=days;d++){const k=month+'-'+String(d).padStart(2,'0'),h=planHijri(k),n=planDay(k).length,marks=planMarks(k);
  const c=safeElement('button','pl-cell'+(k===today?' today':'')+(k===sel?' sel':'')+(marks.includes('fri')?' fri':''));c.type='button';c.dataset.date=k;
  c.append(safeElement('span','pl-g',String(d)),safeElement('span','pl-h',h?String(h.d):''));const dots=safeElement('span','pl-dots');if(n)dots.append(safeElement('i','pl-dot-task'));if(marks.includes('bid')||marks.includes('ram'))dots.append(safeElement('i','pl-dot-isl'));c.append(dots);
  c.setAttribute('aria-label',k+(h?' · '+hijriText(h,state.lang):'')+(n?' · '+pl('plTasksOn',{n}):''));c.onclick=()=>planCalendar(month,k);grid.append(c)}
 const legend=safeElement('p','pl-legend',[pl('mk_fri'),pl('mk_bid'),pl('mk_ram')].join(' · '));
 const dayHead=safeElement('div','pl-head');const h=planHijri(sel);const dl=safeElement('div','');dl.append(safeElement('h3','',new Intl.DateTimeFormat(state.lang==='en'?'en-GB':state.lang+'-LK',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(sel+'T12:00:00Z'))),
  safeElement('small','',[h?hijriText(h,state.lang):'',...planMarks(sel).map(x=>pl('mk_'+x))].filter(Boolean).join(' · ')));
 const add=safeElement('button','pl-add','+');add.type='button';add.setAttribute('aria-label',pl('plAdd'));add.onclick=()=>planEditor(null,sel);dayHead.append(dl,add);
 const tools=safeElement('div','pl-acts');const bk=safeElement('button','pl-act',pl('plBackup'));bk.type='button';bk.onclick=planBackup;const rs=safeElement('label','pl-act',pl('plRestore'));const ri=document.createElement('input');ri.type='file';ri.accept='application/json,.json';ri.className='pl-filein';ri.id='plRestoreIn';rs.htmlFor='plRestoreIn';ri.onchange=()=>planRestore(ri.files[0]);tools.append(bk,rs,ri);
 box.append(head,grid,legend,dayHead,planDayNodes(sel),tools,safeElement('p','pl-hintline',pl('plBackupNote')),safeElement('p','pl-hintline',pl('plPrivacy')));openSheet(pl('plCal'),box)}

/* ---------------- Islamic routines ---------------- */
const PLAN_ROUTINES=[
 ['morning',{when:{type:'prayer',prayer:'fajr',offset:15},repeat:{type:'daily'}}],
 ['duha',{when:{type:'prayer',prayer:'duha',offset:0},repeat:{type:'daily'}}],
 ['evening',{when:{type:'prayer',prayer:'asr',offset:15},repeat:{type:'daily'}}],
 ['mulk',{when:{type:'prayer',prayer:'isha',offset:90},repeat:{type:'daily'}}],
 ['tahajjud',{when:{type:'prayer',prayer:'lastThird',offset:0},repeat:{type:'daily'}}],
 ['monthu',{when:{type:'prayer',prayer:'fajr',offset:-45},repeat:{type:'weekly',days:[1,4]}}],
 ['bid',{when:{type:'prayer',prayer:'fajr',offset:-45},repeat:{type:'hijri',hdays:[13,14,15]}}],
 ['kahf',{when:{type:'prayer',prayer:'fajr',offset:60},repeat:{type:'weekly',days:[5]}}]];
function planRoutineAdd(key){const d=planGet();if(d.tasks.some(t=>t.routine===key)){toast(pl('plAddedAlready'));return false}const r=PLAN_ROUTINES.find(x=>x[0]===key);if(!r)return false;
 const t=planClean({id:planId(),title:pl('r_'+key),notes:pl('r_'+key+'D'),date:localDateKey(),...r[1],remind:true,routine:key,created:Date.now()});d.tasks.push(t);planSave();toast(pl('plAdded'));planEnsureNotify();return true}
function planRoutines(){const box=safeElement('div','pl-routines');box.append(safeElement('p','pl-hintline',pl('plRoutinesNote')));const have=new Set(planGet().tasks.map(t=>t.routine).filter(Boolean));
 for(const [key] of PLAN_ROUTINES){const row=safeElement('div','pl-rt');const tx=safeElement('div','');tx.append(safeElement('strong','',pl('r_'+key)),safeElement('small','',pl('r_'+key+'D')));
  const b=safeElement('button','pl-act'+(have.has(key)?' on':''),have.has(key)?'✓':pl('plAdd'));b.type='button';b.dataset.routine=key;b.disabled=have.has(key);b.onclick=()=>{if(planRoutineAdd(key)){b.textContent='✓';b.classList.add('on');b.disabled=true}};row.append(tx,b);box.append(row)}
 const hint=safeElement('div','pl-hint');planNotifyHint(hint);box.append(hint);if(!state.zoneConfirmed)box.append(safeElement('p','pl-hintline',pl('plChooseZone')));openSheet(pl('plRoutines'),box)}

/* ---------------- backup ---------------- */
function planBackup(){const d=planGet();const blob=new Blob([JSON.stringify({app:'muslim-lanka-planner',v:1,saved:new Date().toISOString(),tasks:d.tasks.map(t=>({...t,files:[]}))},null,1)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='muslim-lanka-planner-'+localDateKey()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
async function planRestore(file){if(!file)return;try{if(file.size>2*1024*1024)throw 0;const j=JSON.parse(await file.text());if(!j||j.app!=='muslim-lanka-planner'||!Array.isArray(j.tasks))throw 0;
  const d=planGet(),ids=new Set(d.tasks.map(t=>t.id));let n=0;for(const x of j.tasks.slice(0,1000)){const t=planClean({...x,files:[]});if(t&&!ids.has(t.id)){d.tasks.push(t);ids.add(t.id);n++}}planSave();toast(pl('plRestored',{n}));planCalendar()}catch{toast(pl('plBadFile'))}}

async function planGc(){try{const db=await planDb();const keys=await new Promise((res,rej)=>{const r=db.transaction('files','readonly').objectStore('files').getAllKeys();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 const used=new Set(planGet().tasks.flatMap(t=>t.files.map(f=>f.id)));for(const k of keys)if(!used.has(k))await planFile('del',k)}catch{}}
function planInit(){planReady=true;planPaint();setInterval(()=>{planTick();const k=localDateKey();if(planPaint.k!==k){planPaint.k=k;planPaint()}},20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){planTick();planPaint()}});
 if(typeof indexedDB!=='undefined')setTimeout(planGc,5000);planNativeSync();const q=new URLSearchParams(location.search).get('plan');if(q&&/^\d{4}-\d{2}-\d{2}$/.test(q))setTimeout(()=>planCalendar(q.slice(0,7),q),300)}
// For the browser tests (and the console): read-only helpers plus tick and reset.
window.mlPlanner=Object.freeze({get:()=>planGet(),add:x=>{const t=planClean(x);if(t){planGet().tasks.push(t);planSave()}return !!t},tick:()=>planTick(),reload:()=>{planData=null;planPaint()},schedule:()=>typeof pushSchedule==='function'?pushSchedule():[]});
planInit();
