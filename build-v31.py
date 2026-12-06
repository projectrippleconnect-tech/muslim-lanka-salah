"""Create v31 from the exact v30 release (release/index-v30.ts): "My Masjid", phase 2 of Rijal Al-Fajr.

Owner decisions 2026-12-06 (docs/RIJAL-AL-FAJR.md, simplicity first):
  * Admin sign-in = a private invite link from the owner (no passwords, Google or email).
  * Followers need no account. Alerts are in-app only (a dot on the Nearby tab).
  * No user accounts yet.
What users see:
  * A star on every masjid in Nearby: tap to follow (up to 10, saved on the phone only).
  * "My masjids" at the top of Nearby: Jama'ah times and the latest announcements of followed masjids,
    with a Report button. A dot on the Nearby tab when something new arrives.
What a masjid admin sees (after opening their link once): Discover > "Manage my masjid", three big buttons:
  Post announcement · Update Jama'ah times · Helpers (admins only: create or remove helper links).
Owner console: open the site with ?owner, enter OWNER_CONSOLE_KEY (an Edge Function secret the owner sets).
  Invite a masjid admin (creates the link, shown once), remove access, hide or show announcements.
Server: ?api=masjids (GET, public), ?api=masjid-report, ?api=masjid-admin, ?api=masjid-owner (POST).
  Invite secrets are random 32-character strings; only their SHA-256 reaches the database.
Database: migration 20261207100000_my_masjid.sql (needs owner approval). Before it is applied the new
  endpoints answer 503 and the app shows nothing new beyond the follow stars.
Rollback: release/index-v30.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v30.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


def sswap(old, new):
    global base
    assert base.count(old) == 1, (old[:100], base.count(old))
    base = base.replace(old, new, 1)


# ---------------------------------------------------------------- markup
swap('<div class="mosque-panel">', '<div id="myMasjids" class="my-masjids" hidden></div><div class="mosque-panel">')
swap('<div class="more-list">',
     '<div class="more-list">'
     '<button id="moreAdmin" hidden><span class="more-icon">◆</span><span><strong data-ui="mmManage">Manage my masjid</strong><small id="moreAdminSub"></small></span><span>›</span></button>'
     '<button id="moreOwner" hidden><span class="more-icon">⚙</span><span><strong>Owner console</strong><small>Masjid admins and announcements</small></span><span>›</span></button>')

# ---------------------------------------------------------------- CSS
CSS = (
    '.my-masjids{margin:16px 0 4px}.my-masjids h2{font-size:17px;margin:0 0 10px}'
    '.mm-card{background:#fff;border:1px solid #e0e9e1;border-radius:18px;padding:12px 14px;margin-bottom:10px;box-shadow:0 5px 14px #284c3710}'
    '.mm-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.mm-top strong{font-size:15px;color:#194c3e;overflow-wrap:anywhere}'
    '.mm-unfollow,.mm-report,.mm-back,.mm-signout{border:0;background:none;color:#5e7869;font-size:12.5px;font-weight:700;padding:6px 2px;min-height:34px;align-self:flex-start}'
    '.mm-times{margin:6px 0 2px;font-size:12.5px;color:#3d775d;font-weight:700}'
    '.mm-post{border-top:1px solid #eef2ee;margin-top:8px;padding-top:8px;display:flex;flex-direction:column}'
    '.mm-post-head{display:flex;justify-content:space-between;align-items:center;gap:8px}'
    '.mm-cat{font-size:11px;font-weight:800;color:#194c3e;background:#e4efe6;border-radius:999px;padding:3px 9px}.mm-cat-janazah{background:#ececec;color:#3d3d3d}'
    '.mm-post-head small{font-size:11px;color:#74877a}'
    '.mm-body{margin:6px 0 0;font-size:14px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;color:#223a33}'
    '.mm-note{font-size:12.5px;color:#74877a;margin:6px 0 0}'
    '.mosque-follow{width:36px;height:36px;border-radius:10px;border:1px solid #dae6dc;background:#fff;color:#b5892f;font-size:19px;flex:none}'
    '.mosque-follow.on{background:#fbf3e2;border-color:#e8c98b}'
    '.nav-button.mm-new span::after{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#d9822b;margin-left:4px;vertical-align:middle}'
    '.mm-admin{display:flex;flex-direction:column;gap:10px}'
    '.mm-big{min-height:64px;border:0;border-radius:16px;background:#e4efe6;color:#194c3e;font-size:17px;font-weight:800;text-align:left;padding:0 18px}'
    '.mm-big:first-child{background:#194c3e;color:#fff}'
    '.mm-label,.mm-time{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:750;color:#3d5a4d}'
    '.mm-time{flex-direction:row;justify-content:space-between;align-items:center}'
    '.mm-input{font:inherit;font-size:16px;padding:11px 12px;border:1px solid #c9d8ce;border-radius:12px;background:#fff;width:100%;color:#223a33}'
    '.mm-time .mm-input{width:auto;min-width:140px}textarea.mm-input{resize:vertical;min-height:110px}'
    '.mm-count{align-self:flex-end;font-size:11px;color:#74877a;font-weight:600}'
    '.mm-primary{min-height:50px;border:0;border-radius:14px;background:#194c3e;color:#fff;font-size:16px;font-weight:800}.mm-primary:disabled{opacity:.6}'
    '.mm-sub{font-size:14px;margin:14px 0 0}'
    '.mm-row{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid #eef2ee;padding:8px 0;font-size:13.5px}'
    '.mm-remove{border:1px solid #e3c9c4;background:#fff;color:#9b4440;border-radius:10px;padding:6px 12px;font-weight:750;font-size:12.5px;min-height:36px;flex:none;align-self:flex-start;margin-top:6px}'
    '.mm-row .mm-remove{margin-top:0;align-self:center}'
    '.mm-hidden{display:block;color:#9b4440;font-size:11.5px;font-weight:700;margin:4px 0}'
    '.mm-share{display:flex;flex-direction:column;gap:8px}.mm-wa{text-align:center;padding:12px;border-radius:14px;background:#e4efe6;color:#194c3e;font-weight:800;text-decoration:none}'
    '.mm-pick{display:flex;flex-direction:column}.mm-pick-row{text-align:left;border:0;border-top:1px solid #eef2ee;background:none;padding:10px 4px;font-size:14px;color:#223a33}'
    '.mm-reason{background:#f2f6f2;color:#194c3e}'
)
swap('.osm-credit{', CSS + '.osm-credit{')

# ---------------------------------------------------------------- hooks into existing code
swap("row.append(mosqueThumb(m),body,safeMapLink(name,m.lat,m.lon,m.d));",
     "row.append(mosqueThumb(m),body,mmFollowButton(m),safeMapLink(name,m.lat,m.lon,m.d));")
swap("+(mosqueMapState?.open?1:0);if(list.dataset.key===key)return;",
     "+(mosqueMapState?.open?1:0)+mmFollowKeys().join();if(list.dataset.key===key)return;")
swap("function paint(){paintNew();hacPaint();fjPaint();}", "function paint(){paintNew();hacPaint();fjPaint();mmRender();mmAdminButton();}")
swap("function selectTab(tab){if(tab==='discover')", "function selectTab(tab){if(tab==='nearby')setTimeout(mmSeen,0);if(tab==='discover')")
swap("$('fajrRemind').onclick=()=>openReminders('fajr');",
     "$('fajrRemind').onclick=()=>openReminders('fajr');$('moreAdmin').onclick=mmAdminHome;$('moreOwner').onclick=mmOwnerOpen;mmInit();")
swap("setInterval(()=>{if(!document.hidden)loadRemoteSettings()},900000);",
     "setInterval(()=>{if(!document.hidden){loadRemoteSettings();mmLoad()}},900000);")

C = ['general', 'jamaah', 'jummah', 'ramadan', 'eid', 'event', 'janazah']
STRINGS = {
    'en': dict(
        mmTitle='My masjids', mmFollow='Follow', mmFollowing='Following', mmUnfollow='Unfollow', mmJamaah="Jama'ah", mmJummah='Jummah',
        mmNotJoined="This masjid hasn't joined Salah yet. Its updates will appear here when it does.", mmNoPosts='No announcements right now.',
        mmReport='Report', mmReportTitle='Report this announcement', mmRWrong='Wrong information', mmROffensive='Offensive', mmRSpam='Spam or advert',
        mmRPrivate='Private details', mmReported="Thanks. We'll check it.", mmOffline='Showing the last saved updates.', mmMax='You can follow up to 10 masjids.',
        mmC_general='Notice', mmC_jamaah="Jama'ah time change", mmC_jummah='Jummah', mmC_ramadan='Ramadan', mmC_eid='Eid', mmC_event='Event', mmC_janazah='Janazah',
        mmManage='Manage my masjid', mmPost='Post announcement', mmTimes="Update Jama'ah times", mmHelpers='Helpers', mmBack='‹ Back', mmType='Type',
        mmText='Announcement', mmSend='Post', mmPosted='Posted.', mmRecent='Recent posts', mmRemove='Remove', mmRemoveAsk='Remove this announcement?',
        mmHiddenNote='Hidden after reports', mmSave='Save', mmSaved='Saved.', mmClear='Leave a time empty if it is not set.', mmHelperName="Helper's name",
        mmHelperAdd='Create helper link', mmHelperLink='Send this private link to the helper. Anyone with it can post for your masjid.',
        mmCopy='Copy link', mmCopied='Copied.', mmWhatsApp='Send on WhatsApp', mmNoHelpers='No helpers yet.', mmSignOut='Sign out on this phone',
        mmLinkOff='This admin link is no longer active.', mmLimit='Daily limit reached (5 posts). Try again tomorrow.',
        mmFailed='Could not save. Check your connection and try again.', mmTooMany='You already have 10 helpers.', mmWelcome='Welcome. You can now manage {m}.',
        mmWaText='Assalamu alaikum. This is your private link to help manage {m} in the Muslim Lanka Salah app: {link}'),
    'ta': dict(
        mmTitle='என் பள்ளிவாசல்கள்', mmFollow='பின்தொடர்', mmFollowing='பின்தொடர்கிறீர்கள்', mmUnfollow='பின்தொடர்வதை நிறுத்து', mmJamaah='ஜமாஅத்', mmJummah='ஜும்ஆ',
        mmNotJoined='இந்தப் பள்ளிவாசல் இன்னும் Salah-இல் இணையவில்லை. இணைந்ததும் அதன் தகவல்கள் இங்கே தோன்றும்.', mmNoPosts='இப்போது அறிவிப்புகள் இல்லை.',
        mmReport='புகார் செய்', mmReportTitle='இந்த அறிவிப்பைப் பற்றி புகார் செய்யுங்கள்', mmRWrong='தவறான தகவல்', mmROffensive='புண்படுத்தும் உள்ளடக்கம்', mmRSpam='ஸ்பேம் அல்லது விளம்பரம்',
        mmRPrivate='தனிப்பட்ட விவரங்கள்', mmReported='நன்றி. நாங்கள் சரிபார்ப்போம்.', mmOffline='கடைசியாகச் சேமித்த தகவல்கள் காட்டப்படுகின்றன.', mmMax='அதிகபட்சம் 10 பள்ளிவாசல்களைப் பின்தொடரலாம்.',
        mmC_general='அறிவிப்பு', mmC_jamaah='ஜமாஅத் நேர மாற்றம்', mmC_jummah='ஜும்ஆ', mmC_ramadan='ரமழான்', mmC_eid='பெருநாள்', mmC_event='நிகழ்வு', mmC_janazah='ஜனாஸா',
        mmManage='என் பள்ளிவாசலை நிர்வகி', mmPost='அறிவிப்பை வெளியிடு', mmTimes='ஜமாஅத் நேரங்களைப் புதுப்பி', mmHelpers='உதவியாளர்கள்', mmBack='‹ பின்செல்', mmType='வகை',
        mmText='அறிவிப்பு', mmSend='வெளியிடு', mmPosted='வெளியிடப்பட்டது.', mmRecent='சமீபத்திய அறிவிப்புகள்', mmRemove='நீக்கு', mmRemoveAsk='இந்த அறிவிப்பை நீக்கவா?',
        mmHiddenNote='புகார்களால் மறைக்கப்பட்டது', mmSave='சேமி', mmSaved='சேமிக்கப்பட்டது.', mmClear='நேரம் இல்லையெனில் காலியாக விடுங்கள்.', mmHelperName='உதவியாளரின் பெயர்',
        mmHelperAdd='உதவியாளர் இணைப்பை உருவாக்கு', mmHelperLink='இந்தத் தனிப்பட்ட இணைப்பை உதவியாளருக்கு அனுப்புங்கள். இதை வைத்திருக்கும் எவரும் உங்கள் பள்ளிவாசலுக்காக வெளியிடலாம்.',
        mmCopy='இணைப்பை நகலெடு', mmCopied='நகலெடுக்கப்பட்டது.', mmWhatsApp='WhatsApp-இல் அனுப்பு', mmNoHelpers='இன்னும் உதவியாளர்கள் இல்லை.', mmSignOut='இந்தத் தொலைபேசியில் வெளியேறு',
        mmLinkOff='இந்த நிர்வாக இணைப்பு இனி செயலில் இல்லை.', mmLimit='தினசரி வரம்பு எட்டப்பட்டது (5 அறிவிப்புகள்). நாளை மீண்டும் முயலவும்.',
        mmFailed='சேமிக்க முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.', mmTooMany='ஏற்கனவே 10 உதவியாளர்கள் உள்ளனர்.', mmWelcome='வரவேற்கிறோம். இப்போது நீங்கள் {m} ஐ நிர்வகிக்கலாம்.',
        mmWaText='அஸ்ஸலாமு அலைக்கும். Muslim Lanka Salah செயலியில் {m} ஐ நிர்வகிக்க உதவுவதற்கான உங்கள் தனிப்பட்ட இணைப்பு: {link}'),
    'si': dict(
        mmTitle='මගේ පල්ලි', mmFollow='අනුගමනය කරන්න', mmFollowing='අනුගමනය කරයි', mmUnfollow='අනුගමනය නවත්වන්න', mmJamaah='ජමාඅත්', mmJummah='ජුම්ආ',
        mmNotJoined='මෙම පල්ලිය තවම Salah හා සම්බන්ධ වී නැත. සම්බන්ධ වූ පසු එහි යාවත්කාලීන මෙහි පෙන්වයි.', mmNoPosts='දැනට නිවේදන නැත.',
        mmReport='වාර්තා කරන්න', mmReportTitle='මෙම නිවේදනය වාර්තා කරන්න', mmRWrong='වැරදි තොරතුරු', mmROffensive='අපහාසාත්මක', mmRSpam='ස්පෑම් හෝ දැන්වීම්',
        mmRPrivate='පුද්ගලික තොරතුරු', mmReported='ස්තූතියි. අපි එය පරීක්ෂා කරන්නෙමු.', mmOffline='අවසන් වරට සුරැකි යාවත්කාලීන පෙන්වයි.', mmMax='ඔබට පල්ලි 10ක් දක්වා අනුගමනය කළ හැක.',
        mmC_general='නිවේදනය', mmC_jamaah='ජමාඅත් වේලා වෙනස', mmC_jummah='ජුම්ආ', mmC_ramadan='රාමසාන්', mmC_eid='ඊද්', mmC_event='වැඩසටහන', mmC_janazah='ජනාසා',
        mmManage='මගේ පල්ලිය කළමනාකරණය', mmPost='නිවේදනයක් පළ කරන්න', mmTimes='ජමාඅත් වේලා යාවත්කාලීන කරන්න', mmHelpers='සහායකයින්', mmBack='‹ ආපසු', mmType='වර්ගය',
        mmText='නිවේදනය', mmSend='පළ කරන්න', mmPosted='පළ කළා.', mmRecent='මෑත නිවේදන', mmRemove='ඉවත් කරන්න', mmRemoveAsk='මෙම නිවේදනය ඉවත් කරන්නද?',
        mmHiddenNote='වාර්තා නිසා සඟවා ඇත', mmSave='සුරකින්න', mmSaved='සුරැකුණා.', mmClear='වේලාවක් නැතිනම් හිස්ව තබන්න.', mmHelperName='සහායකයාගේ නම',
        mmHelperAdd='සහායක සබැඳියක් සාදන්න', mmHelperLink='මෙම පුද්ගලික සබැඳිය සහායකයාට යවන්න. එය ඇති ඕනෑම අයෙකුට ඔබේ පල්ලිය වෙනුවෙන් පළ කළ හැක.',
        mmCopy='සබැඳිය පිටපත් කරන්න', mmCopied='පිටපත් කළා.', mmWhatsApp='WhatsApp මඟින් යවන්න', mmNoHelpers='තවම සහායකයින් නැත.', mmSignOut='මෙම දුරකථනයෙන් ඉවත් වන්න',
        mmLinkOff='මෙම පරිපාලක සබැඳිය තවදුරටත් ක්‍රියාත්මක නැත.', mmLimit='දෛනික සීමාවට (නිවේදන 5) ළඟා විය. හෙට නැවත උත්සාහ කරන්න.',
        mmFailed='සුරැකීමට නොහැකි විය. සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.', mmTooMany='ඔබට දැනටමත් සහායකයින් 10ක් ඇත.', mmWelcome='සාදරයෙන් පිළිගනිමු. ඔබට දැන් {m} කළමනාකරණය කළ හැක.',
        mmWaText='අස්සලාමු අලෛකුම්. Muslim Lanka Salah යෙදුමේ {m} කළමනාකරණයට උදව් කිරීමට ඔබේ පුද්ගලික සබැඳිය: {link}'),
}
assert set(STRINGS['en']) == set(STRINGS['ta']) == set(STRINGS['si'])
assert all('mmC_' + c in STRINGS['en'] for c in C)

MM_JS = r"""
// ---- v31: My Masjid (Rijal Al-Fajr phase 2): follow masjids (phone only), announcements, Jama'ah times, admin links ----
Object.assign(UI.en,__EN__);Object.assign(UI.ta,__TA__);Object.assign(UI.si,__SI__);
var mm={data:null,stale:false,loading:null,admin:null,idx:null};
var MM_CATS=['general','jamaah','jummah','ramadan','eid','event','janazah'];
function mmFmt(k,vars){let s=u(k);for(const [a,b] of Object.entries(vars||{}))s=s.split('{'+a+'}').join(String(b));return s}
function mmIndex(){if(mm.idx)return mm.idx;initMosques();mm.idx=new Map();for(const x of (live.mosques||MOSQUE_SNAPSHOT).items)mm.idx.set(x.osm_type+'/'+x.osm_id,x);return mm.idx}
function mmName(k){const x=mmIndex().get(k);return x?(x.unnamed?(mosqueWords[state.lang]||mosqueWords.en).named:x.name):k}
function mmStore(){try{const d=JSON.parse(localStorage.getItem('ml.follow.v1')||'null');if(d&&Array.isArray(d.keys))return {keys:[...new Set(d.keys.filter(k=>typeof k==='string'&&/^(node|way|relation)\/\d{1,15}$/.test(k)))].slice(0,10),seen:typeof d.seen==='string'?d.seen:''}}catch{}return {keys:[],seen:''}}
function mmSave(s){try{localStorage.setItem('ml.follow.v1',JSON.stringify(s))}catch{}}
function mmFollowKeys(){return mmStore().keys}
function mmToggle(k){const s=mmStore(),i=s.keys.indexOf(k);if(i>=0)s.keys.splice(i,1);else{if(s.keys.length>=10){toast(u('mmMax'));return}s.keys.push(k)}mmSave(s);renderNearby();mmRender();mmLoad(true)}
function mmFollowButton(x){const k=x.osm_type+'/'+x.osm_id,on=mmFollowKeys().includes(k),b=safeElement('button','mosque-follow'+(on?' on':''),on?'★':'☆');b.type='button';b.dataset.k=k;b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',(on?u('mmFollowing'):u('mmFollow'))+(x.unnamed?'':' · '+x.name));b.title=on?u('mmFollowing'):u('mmFollow');b.onclick=()=>mmToggle(k);return b}
function mmApi(q,init){return fetch('?api='+q,init)}
async function mmLoad(force){const keys=mmFollowKeys();if(!keys.length){mmRender();return}
 if(!mm.data){try{const c=JSON.parse(localStorage.getItem('ml.masjids.v1')||'null');if(c&&Array.isArray(c.d))mm.data=c.d}catch{}}
 if(mm.loading&&!force)return mm.loading;
 mm.loading=(async()=>{try{const r=await mmApi('masjids&k='+encodeURIComponent(keys.join(',')),{headers:{accept:'application/json'},signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('masjids '+r.status);const j=await r.json();if(!j||!Array.isArray(j.masjids))throw Error('bad');mm.data=j.masjids.filter(x=>x&&typeof x.k==='string');mm.stale=false;try{localStorage.setItem('ml.masjids.v1',JSON.stringify({t:Date.now(),d:mm.data}))}catch{}}catch{mm.stale=!!mm.data}finally{mm.loading=null}mmRender()})();
 return mm.loading}
function mmDate(iso){const t=Date.parse(iso);if(!Number.isFinite(t))return '';try{return new Intl.DateTimeFormat(state.lang==='en'?'en-GB':state.lang+'-LK',{day:'numeric',month:'short',timeZone:'Asia/Colombo'}).format(new Date(t))}catch{return ''}}
function mmTimesLine(t){if(!t||typeof t!=='object')return '';const parts=[];for(const p of ['fajr','dhuhr','asr','maghrib','isha'])if(validTime(t[p]))parts.push(pn(p)+' '+clockText(t[p]));if(validTime(t.jummah))parts.push(u('mmJummah')+' '+clockText(t.jummah));return parts.join(' · ')}
function mmCleanPosts(list){return (Array.isArray(list)?list:[]).filter(p=>p&&typeof p.id==='string'&&/^[0-9a-f-]{36}$/.test(p.id)&&MM_CATS.includes(p.cat)&&typeof p.body==='string').map(p=>({id:p.id,cat:p.cat,body:p.body.slice(0,500),at:p.at,hidden:p.hidden===true}))}
function mmPostNode(p,report=true){const box=safeElement('div','mm-post'),head=safeElement('div','mm-post-head');head.append(safeElement('span','mm-cat mm-cat-'+p.cat,u('mmC_'+p.cat)),safeElement('small','',mmDate(p.at)));box.append(head,safeElement('p','mm-body',p.body));
 if(report){const r=safeElement('button','mm-report',u('mmReport'));r.type='button';r.onclick=()=>mmReport(p.id);box.append(r)}return box}
function mmRender(){const box=$('myMasjids');if(!box)return;const keys=mmFollowKeys();box.hidden=!keys.length;box.replaceChildren();
 if(keys.length){box.append(safeElement('h2','',u('mmTitle')));if(mm.stale)box.append(safeElement('p','mm-note',u('mmOffline')));
  for(const k of keys){const d=(mm.data||[]).find(x=>x.k===k),card=safeElement('article','mm-card');card.dataset.k=k;
   const top=safeElement('div','mm-top'),un=safeElement('button','mm-unfollow',u('mmUnfollow'));top.append(safeElement('strong','',mmName(k)));un.type='button';un.onclick=()=>mmToggle(k);top.append(un);card.append(top);
   const tl=mmTimesLine(d?.times);if(tl)card.append(safeElement('p','mm-times',u('mmJamaah')+' · '+tl));
   const posts=mmCleanPosts(d?.posts);if(posts.length)posts.slice(0,3).forEach(p=>card.append(mmPostNode(p)));else if(d)card.append(safeElement('p','mm-note',d.active?u('mmNoPosts'):u('mmNotJoined')));
   box.append(card)}}
 if($('nearbyTab')?.classList.contains('active'))mmSeen();else mmDot()}
function mmLatest(){const keys=mmFollowKeys();let t=0;for(const d of mm.data||[])if(keys.includes(d.k))for(const p of mmCleanPosts(d.posts)){const x=Date.parse(p.at);if(x>t)t=x}return t}
function mmDot(){const b=document.querySelector('.nav-button[data-tab="nearby"]');if(!b)return;const latest=mmLatest(),seen=Date.parse(mmStore().seen)||0;b.classList.toggle('mm-new',latest>seen&&!$('nearbyTab')?.classList.contains('active'))}
function mmSeen(){const s=mmStore(),latest=mmLatest();if(latest>(Date.parse(s.seen)||0)){s.seen=new Date(latest).toISOString();mmSave(s)}mmDot()}
function mmReport(id){const box=safeElement('div');for(const r of ['wrong','offensive','spam','private']){const b=safeElement('button','secondary-button mm-reason',u('mmR'+r[0].toUpperCase()+r.slice(1)));b.type='button';b.dataset.reason=r;
  b.onclick=async()=>{b.disabled=true;try{const res=await mmApi('masjid-report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,reason:r})});if(!res.ok)throw Error('report');closeSheet();toast(u('mmReported'))}catch{b.disabled=false;toast(u('mmFailed'))}};box.append(b)}
 openSheet(u('mmReportTitle'),box)}
// -- masjid admins and helpers (private link, saved on their phone)
function mmAdminToken(){try{const t=localStorage.getItem('ml.admin.v1')||'';return /^[A-Za-z0-9_-]{32}$/.test(t)?t:''}catch{return ''}}
function mmAdminForget(){try{localStorage.removeItem('ml.admin.v1')}catch{}mm.admin=null;mmAdminButton()}
async function mmAdminCall(action,extra){const token=mmAdminToken();if(!token)return {status:403};
 try{const r=await mmApi('masjid-admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,action,...(extra||{})}),signal:AbortSignal.timeout(10000)});let j=null;try{j=await r.json()}catch{}
  if(r.status===403){mmAdminForget();closeSheet();toast(u('mmLinkOff'))}return {status:r.status,data:j?.data,error:j?.error}}catch{return {status:0}}}
function mmErr(res){toast(res.error==='daily_limit'?u('mmLimit'):res.error==='too_many_helpers'?u('mmTooMany'):u('mmFailed'))}
async function mmAdminRefresh(){const res=await mmAdminCall('whoami');if(res.status===200&&res.data&&typeof res.data.masjid==='string')mm.admin=res.data;mmAdminButton();return res.status===200}
function mmAdminButton(){const b=$('moreAdmin');if(!b)return;b.hidden=!mm.admin;$('moreAdminSub').textContent=mm.admin?mm.admin.masjid:''}
function mmBig(label,fn,id){const b=safeElement('button','mm-big',label);b.type='button';b.id=id;b.onclick=fn;return b}
function mmBackBtn(){const b=safeElement('button','mm-back',u('mmBack'));b.type='button';b.onclick=mmAdminHome;return b}
function mmAdminHome(){if(!mm.admin)return;const box=safeElement('div','mm-admin');box.append(mmBig(u('mmPost'),mmAdminPost,'mmGoPost'),mmBig(u('mmTimes'),mmAdminTimes,'mmGoTimes'));
 if(mm.admin.role==='admin')box.append(mmBig(u('mmHelpers'),mmAdminHelpers,'mmGoHelpers'));
 const out=safeElement('button','mm-signout',u('mmSignOut'));out.type='button';out.onclick=()=>{mmAdminForget();closeSheet()};box.append(out);openSheet(mm.admin.masjid,box)}
function mmAdminPost(){const box=safeElement('div','mm-admin');box.append(mmBackBtn());
 const lc=safeElement('label','mm-label',u('mmType')),sel=document.createElement('select');sel.id='mmCat';sel.className='mm-input';for(const c of MM_CATS){const o=document.createElement('option');o.value=c;o.textContent=u('mmC_'+c);sel.append(o)}lc.append(sel);
 const lt=safeElement('label','mm-label',u('mmText')),ta=document.createElement('textarea'),cnt=safeElement('small','mm-count','0/500');ta.id='mmText';ta.className='mm-input';ta.maxLength=500;ta.rows=5;ta.oninput=()=>cnt.textContent=ta.value.length+'/500';lt.append(ta,cnt);
 const go=safeElement('button','mm-primary',u('mmSend'));go.type='button';go.id='mmSend';
 go.onclick=async()=>{const body=ta.value.trim();if(!body){ta.focus();return}go.disabled=true;const res=await mmAdminCall('post',{cat:sel.value,body});go.disabled=false;
  if(res.status===200){toast(u('mmPosted'));await mmAdminRefresh();mmAdminPost();mmLoad(true)}else if(res.status!==403)mmErr(res)};
 box.append(lc,lt,go);
 const posts=mmCleanPosts(mm.admin.posts);if(posts.length){box.append(safeElement('h3','mm-sub',u('mmRecent')));
  for(const p of posts){const n=mmPostNode(p,false);if(p.hidden)n.append(safeElement('small','mm-hidden',u('mmHiddenNote')));const rm=safeElement('button','mm-remove',u('mmRemove'));rm.type='button';rm.dataset.id=p.id;
   rm.onclick=async()=>{if(!confirm(u('mmRemoveAsk')))return;const res=await mmAdminCall('remove',{id:p.id});if(res.status===200){await mmAdminRefresh();mmAdminPost();mmLoad(true)}else if(res.status!==403)mmErr(res)};n.append(rm);box.append(n)}}
 openSheet(mm.admin.masjid,box)}
function mmAdminTimes(){const box=safeElement('div','mm-admin'),t=mm.admin.times||{},inputs={};box.append(mmBackBtn(),safeElement('p','settings-intro',u('mmClear')));
 for(const p of ['fajr','dhuhr','asr','maghrib','isha','jummah']){const l=safeElement('label','mm-time',p==='jummah'?u('mmJummah'):pn(p)),i=document.createElement('input');i.type='time';i.className='mm-input';i.id='mmT_'+p;if(validTime(t[p]))i.value=t[p];inputs[p]=i;l.append(i);box.append(l)}
 const go=safeElement('button','mm-primary',u('mmSave'));go.type='button';go.id='mmSaveTimes';
 go.onclick=async()=>{const times={};for(const [p,i] of Object.entries(inputs))times[p]=/^\d{2}:\d{2}$/.test(i.value)?i.value:null;go.disabled=true;const res=await mmAdminCall('times',{times});go.disabled=false;
  if(res.status===200){toast(u('mmSaved'));await mmAdminRefresh();mmLoad(true);mmAdminHome()}else if(res.status!==403)mmErr(res)};
 box.append(go);openSheet(mm.admin.masjid,box)}
function mmLinkBase(){return /^https?:$/.test(location.protocol)&&location.hostname!=='appassets.androidplatform.net'?location.origin+location.pathname:'https://muslim-lanka-live.vercel.app/'}
function mmShareBox(link,waText){const box=safeElement('div','mm-share'),inp=document.createElement('input');inp.readOnly=true;inp.value=link;inp.className='mm-input';inp.id='mmLink';
 const cp=safeElement('button','mm-primary',u('mmCopy'));cp.type='button';cp.onclick=async()=>{try{await navigator.clipboard.writeText(link)}catch{inp.select();try{document.execCommand('copy')}catch{}}toast(u('mmCopied'))};
 const wa=safeElement('a','mm-wa',u('mmWhatsApp'));wa.href='https://wa.me/?text='+encodeURIComponent(waText);wa.target='_blank';wa.rel='noopener noreferrer';box.append(inp,cp,wa);return box}
async function mmAdminHelpers(){const box=safeElement('div','mm-admin');box.append(mmBackBtn());openSheet(mm.admin.masjid,box);const res=await mmAdminCall('helpers');if(res.status!==200){if(res.status!==403)mmErr(res);return}
 const list=(Array.isArray(res.data)?res.data:[]).filter(x=>x&&typeof x.id==='string');if(!list.length)box.append(safeElement('p','mm-note',u('mmNoHelpers')));
 for(const x of list){const row=safeElement('div','mm-row'),rm=safeElement('button','mm-remove',u('mmRemove'));row.append(safeElement('span','',String(x.label||'').slice(0,80)));rm.type='button';
  rm.onclick=async()=>{const r=await mmAdminCall('revoke-helper',{id:x.id});if(r.status===200)mmAdminHelpers();else if(r.status!==403)mmErr(r)};row.append(rm);box.append(row)}
 const l=safeElement('label','mm-label',u('mmHelperName')),name=document.createElement('input');name.className='mm-input';name.id='mmHelperName';name.maxLength=80;l.append(name);
 const add=safeElement('button','mm-primary',u('mmHelperAdd'));add.type='button';add.id='mmHelperAdd';
 add.onclick=async()=>{const label=name.value.trim();if(!label){name.focus();return}add.disabled=true;const r=await mmAdminCall('add-helper',{label});add.disabled=false;
  if(r.status===200&&/^[A-Za-z0-9_-]{32}$/.test(r.data?.token||'')){const link=mmLinkBase()+'?admin='+r.data.token,m=mm.admin.masjid;await mmAdminHelpers();$('sheetBody').append(safeElement('p','settings-intro',u('mmHelperLink')),mmShareBox(link,mmFmt('mmWaText',{m,link})))}else if(r.status!==403)mmErr(r)};
 box.append(l,add)}
// -- owner console (English only; one person)
function mmOwnerKey(){try{return localStorage.getItem('ml.owner.v1')||''}catch{return ''}}
function mmOwnerButton(){const b=$('moreOwner');if(b)b.hidden=!mmOwnerKey()}
async function mmOwnerCall(action,extra,key){try{const r=await mmApi('masjid-owner',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:key??mmOwnerKey(),action,...(extra||{})}),signal:AbortSignal.timeout(10000)});let j=null;try{j=await r.json()}catch{}return {status:r.status,data:j?.data,error:j?.error}}catch{return {status:0}}}
function mmOwnerLogin(){const box=safeElement('div','mm-admin'),i=document.createElement('input'),go=safeElement('button','mm-primary','Open');box.append(safeElement('p','settings-intro','Owner console. Enter the owner key you saved in Supabase as OWNER_CONSOLE_KEY.'));
 i.type='password';i.className='mm-input';i.id='mmOwnerKey';i.autocomplete='current-password';go.type='button';go.id='mmOwnerGo';
 go.onclick=async()=>{if(!i.value)return;go.disabled=true;const r=await mmOwnerCall('overview',{},i.value);go.disabled=false;
  if(r.status===200){try{localStorage.setItem('ml.owner.v1',i.value)}catch{}mmOwnerButton();mmOwnerHome(r.data)}else toast(r.status===503?'Owner console is off. Add OWNER_CONSOLE_KEY in Supabase first.':r.status===429?'Too many tries. Wait 10 minutes.':'Wrong key.')};
 box.append(i,go);openSheet('Owner console',box)}
async function mmOwnerOpen(){if(!mmOwnerKey())return mmOwnerLogin();const r=await mmOwnerCall('overview');if(r.status===200)mmOwnerHome(r.data);else{try{localStorage.removeItem('ml.owner.v1')}catch{}mmOwnerButton();mmOwnerLogin()}}
function mmOwnerHome(d){const box=safeElement('div','mm-admin');
 box.append(safeElement('h3','mm-sub','Invite a masjid admin'));const q=document.createElement('input'),pick=safeElement('div','mm-pick'),form=safeElement('div');q.type='search';q.className='mm-input';q.id='mmOwnerSearch';q.placeholder='Search masjid name';pick.id='mmOwnerPick';form.id='mmOwnerForm';
 q.oninput=()=>{pick.replaceChildren();const s=q.value.trim().toLowerCase();if(s.length<2)return;let n=0;for(const [k,x] of mmIndex()){if(x.unnamed||!x.name.toLowerCase().includes(s))continue;const b=safeElement('button','mm-pick-row',x.name);b.type='button';b.dataset.k=k;b.onclick=()=>mmOwnerInviteForm(k,x.name,form);pick.append(b);if(++n>=8)break}};
 box.append(q,pick,form,safeElement('h3','mm-sub','Admins and helpers'));
 const admins=(Array.isArray(d?.admins)?d.admins:[]).filter(a=>a&&typeof a.id==='string');if(!admins.length)box.append(safeElement('p','mm-note','None yet.'));
 for(const a of admins){const row=safeElement('div','mm-row'),rm=safeElement('button','mm-remove','Remove access');row.append(safeElement('span','',`${a.masjid} · ${a.label} (${a.role})${a.used?'':' · not used yet'}`));rm.type='button';
  rm.onclick=async()=>{if(!confirm('Remove access for '+a.label+'?'))return;const r=await mmOwnerCall('revoke',{id:a.id});if(r.status===200)mmOwnerOpen();else toast('Failed')};row.append(rm);box.append(row)}
 box.append(safeElement('h3','mm-sub','Announcements (reported first)'));const posts=(Array.isArray(d?.posts)?d.posts:[]).filter(p=>p&&typeof p.id==='string'&&MM_CATS.includes(p.cat));if(!posts.length)box.append(safeElement('p','mm-note','None yet.'));
 for(const p of posts){const n=mmPostNode({id:p.id,cat:p.cat,body:String(p.body||'').slice(0,500),at:p.at},false);n.prepend(safeElement('small','mm-hidden',mmName(p.k)+(p.reports?' · '+p.reports+' report(s)':'')+(p.hidden?' · HIDDEN':'')+(p.removed?' · removed by masjid':'')));
  if(!p.removed){const t=safeElement('button','mm-remove',p.hidden?'Show again':'Hide');t.type='button';t.onclick=async()=>{const r=await mmOwnerCall('hide',{id:p.id,hidden:!p.hidden});if(r.status===200)mmOwnerOpen();else toast('Failed')};n.append(t)}box.append(n)}
 const lock=safeElement('button','mm-signout','Lock the owner console on this phone');lock.type='button';lock.onclick=()=>{try{localStorage.removeItem('ml.owner.v1')}catch{}mmOwnerButton();closeSheet()};box.append(lock);openSheet('Owner console',box)}
function mmOwnerInviteForm(k,name,form){const l=safeElement('label','mm-label','Admin name (for example the trustee)'),i=document.createElement('input'),go=safeElement('button','mm-primary','Create admin link');form.replaceChildren(safeElement('p','mm-note','Masjid: '+name));
 i.className='mm-input';i.id='mmOwnerLabel';i.maxLength=80;l.append(i);go.type='button';go.id='mmOwnerInvite';
 go.onclick=async()=>{const label=i.value.trim();if(!label){i.focus();return}go.disabled=true;const r=await mmOwnerCall('invite',{k,label});go.disabled=false;
  if(r.status===200&&/^[A-Za-z0-9_-]{32}$/.test(r.data?.token||'')){const link=mmLinkBase()+'?admin='+r.data.token;form.replaceChildren(safeElement('p','settings-intro','Send this private link to '+label+'. It is shown only once. Anyone with it can manage '+name+'.'),mmShareBox(link,mmFmt('mmWaText',{m:name,link})))}else toast('Could not create the link')};
 form.append(l,go)}
async function mmInit(){let openAdmin=false,openOwner=false;
 try{const p=new URLSearchParams(location.search),t=p.get('admin');if(t!==null){if(/^[A-Za-z0-9_-]{32}$/.test(t)){try{localStorage.setItem('ml.admin.v1',t)}catch{}openAdmin=true}p.delete('admin')}
  if(p.has('owner')){openOwner=true;p.delete('owner')}if(t!==null||openOwner){const qs=p.toString();history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash)}}catch{}
 mmOwnerButton();mmRender();setTimeout(()=>mmLoad(),1200);
 if(mmAdminToken()&&await mmAdminRefresh()&&openAdmin){toast(mmFmt('mmWelcome',{m:mm.admin.masjid}));mmAdminHome()}
 if(openOwner)mmOwnerOpen()}
"""
MM_JS = (MM_JS.replace('__EN__', json.dumps(STRINGS['en'], ensure_ascii=False))
              .replace('__TA__', json.dumps(STRINGS['ta'], ensure_ascii=False))
              .replace('__SI__', json.dumps(STRINGS['si'], ensure_ascii=False)))
NAV = "document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));"
swap(NAV, MM_JS + NAV)

# ---------------------------------------------------------------- server
MM_SERVER = r'''const MASJID_KEY=/^(node|way|relation)\/[0-9]{1,15}$/,MM_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,MM_TOKEN=/^[A-Za-z0-9_-]{32}$/,MM_CATS=["general","jamaah","jummah","ramadan","eid","event","janazah"];
const mmMemo=new Map();let mmOwnerFails=[];
async function mmSha(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function mmSecret(){const b=crypto.getRandomValues(new Uint8Array(24));return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
async function mmBody(req){const t=await req.text();if(t.length>4000)return null;try{const j=JSON.parse(t);return j&&typeof j==="object"&&!Array.isArray(j)?j:null;}catch{return null;}}
async function mmRpc(fn,body,service){const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get(service?"SUPABASE_SERVICE_ROLE_KEY":"SUPABASE_ANON_KEY");if(!url||!key)return {status:503,error:"unavailable"};
 let r;try{r=await fetch(new URL("/rest/v1/rpc/"+fn,url),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json",accept:"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});}catch{return {status:503,error:"unavailable"};}
 const t=await r.text();let j=null;try{j=t?JSON.parse(t):null;}catch{}
 if(r.ok)return {status:200,data:j};
 const code=j&&j.code,msg=j&&typeof j.message==="string"?j.message:"";
 if(code==="42501")return {status:403,error:"not_allowed"};
 if(code==="P0001")return {status:429,error:/helper/i.test(msg)?"too_many_helpers":"daily_limit"};
 if(code==="22023"||code==="22P02"||code==="23514"||code==="23505")return {status:400,error:"invalid"};
 if(r.status===404)return {status:503,error:"not_ready"};
 return {status:502,error:"failed"};}
function mmReply(x){if(x.status===200){mmMemo.clear();return send({ok:true,data:x.data});}return send({ok:false,error:x.error},x.status);}
function mmMasjidName(k){const x=MOSQUE_INDEX.get(k);return x?(x.unnamed||!x.name?"Mosque "+k:String(x.name).slice(0,200)):null;}
'''
sswap('Deno.serve(async req=>{', MM_SERVER + 'Deno.serve(async req=>{')
sswap('if(req.method==="POST"&&!["lookup","nearby"].includes(u.searchParams.get("api")))',
      'if(req.method==="POST"&&!["lookup","nearby","masjid-report","masjid-admin","masjid-owner"].includes(u.searchParams.get("api")))')
sswap(' if(u.searchParams.get("api")==="settings"){', r''' if(u.searchParams.get("api")==="masjids"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only"},405);
  const keys=[...new Set(String(u.searchParams.get("k")||"").split(",").filter(k=>MASJID_KEY.test(k)&&MOSQUE_INDEX.has(k)))].slice(0,10);
  if(!keys.length)return send({masjids:[]});
  const ck=keys.slice().sort().join(","),hit=mmMemo.get(ck);let d=hit&&Date.now()-hit.t<30000?hit.d:null;
  if(!d){const r=await mmRpc("masjid_public",{p_keys:keys},false);if(r.status===200&&Array.isArray(r.data)){d=r.data;if(mmMemo.size>500)mmMemo.clear();mmMemo.set(ck,{t:Date.now(),d});}else d=hit?.d||null;}
  if(!d)return send({available:false,error:"Masjid updates not available yet"},503);
  return new Response(req.method==="HEAD"?null:JSON.stringify({masjids:d}),{headers:{...payloadHeaders,"cache-control":"public,max-age=30"}});
 }
 if(u.searchParams.get("api")==="masjid-report"){
  if(req.method!=="POST")return send({error:"POST only"},405);
  const b=await mmBody(req);if(!b||!MM_UUID.test(String(b.id||""))||!["wrong","offensive","spam","private"].includes(b.reason))return send({error:"Invalid report"},400);
  return mmReply(await mmRpc("masjid_report",{p_post_id:b.id,p_reason:b.reason},true));
 }
 if(u.searchParams.get("api")==="masjid-admin"){
  if(req.method!=="POST")return send({error:"POST only"},405);
  const b=await mmBody(req);if(!b||!MM_TOKEN.test(String(b.token||"")))return send({ok:false,error:"not_allowed"},403);
  const h=await mmSha(b.token),a=b.action;
  if(a==="whoami")return mmReply(await mmRpc("masjid_admin_whoami",{p_token_hash:h},true));
  if(a==="post"){if(!MM_CATS.includes(b.cat)||typeof b.body!=="string"||b.body.length>600)return send({ok:false,error:"invalid"},400);return mmReply(await mmRpc("masjid_admin_post",{p_token_hash:h,p_category:b.cat,p_body:b.body},true));}
  if(a==="remove"){if(!MM_UUID.test(String(b.id||"")))return send({ok:false,error:"invalid"},400);return mmReply(await mmRpc("masjid_admin_remove",{p_token_hash:h,p_post_id:b.id},true));}
  if(a==="times"){if(!b.times||typeof b.times!=="object"||Array.isArray(b.times))return send({ok:false,error:"invalid"},400);return mmReply(await mmRpc("masjid_admin_times",{p_token_hash:h,p_times:b.times},true));}
  if(a==="helpers")return mmReply(await mmRpc("masjid_admin_helpers",{p_token_hash:h},true));
  if(a==="add-helper"){if(typeof b.label!=="string"||!b.label.trim()||b.label.length>80)return send({ok:false,error:"invalid"},400);const secret=mmSecret();
   const r=await mmRpc("masjid_admin_add_helper",{p_token_hash:h,p_label:b.label,p_new_hash:await mmSha(secret)},true);if(r.status===200)r.data={...(r.data||{}),token:secret};return mmReply(r);}
  if(a==="revoke-helper"){if(!MM_UUID.test(String(b.id||"")))return send({ok:false,error:"invalid"},400);return mmReply(await mmRpc("masjid_admin_revoke_helper",{p_token_hash:h,p_helper_id:b.id},true));}
  return send({ok:false,error:"invalid"},400);
 }
 if(u.searchParams.get("api")==="masjid-owner"){
  if(req.method!=="POST")return send({error:"POST only"},405);
  const ownerKey=Deno.env.get("OWNER_CONSOLE_KEY")||"";if(ownerKey.length<24)return send({ok:false,error:"owner_console_off"},503);
  const now=Date.now();mmOwnerFails=mmOwnerFails.filter(t=>now-t<600000);if(mmOwnerFails.length>=10)return send({ok:false,error:"too_many_tries"},429);
  const b=await mmBody(req);if(!b||typeof b.key!=="string"||b.key.length>200||(await mmSha(b.key))!==(await mmSha(ownerKey))){mmOwnerFails.push(now);return send({ok:false,error:"not_allowed"},403);}
  const a=b.action;
  if(a==="overview")return mmReply(await mmRpc("masjid_owner_overview",{},true));
  if(a==="invite"){const k=String(b.k||""),name=MASJID_KEY.test(k)?mmMasjidName(k):null;if(!name||typeof b.label!=="string"||!b.label.trim()||b.label.length>80)return send({ok:false,error:"invalid"},400);const secret=mmSecret();
   const r=await mmRpc("masjid_owner_invite",{p_osm_key:k,p_masjid_name:name,p_label:b.label,p_hash:await mmSha(secret)},true);if(r.status===200)r.data={...(r.data||{}),token:secret};return mmReply(r);}
  if(a==="revoke"){if(!MM_UUID.test(String(b.id||"")))return send({ok:false,error:"invalid"},400);return mmReply(await mmRpc("masjid_owner_revoke",{p_admin_id:b.id},true));}
  if(a==="hide"){if(!MM_UUID.test(String(b.id||""))||typeof b.hidden!=="boolean")return send({ok:false,error:"invalid"},400);return mmReply(await mmRpc("masjid_owner_hide",{p_post_id:b.id,p_hidden:b.hidden},true));}
  return send({ok:false,error:"invalid"},400);
 }
 if(u.searchParams.get("api")==="settings"){''')

# ---------------------------------------------------------------- write
m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('live-v31.html').write_text(h)
Path('live-v31.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v31 written: index.ts', len(base), 'html', len(h))
