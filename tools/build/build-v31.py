"""Create v31 from the exact v30 release (release/index-v30.ts): the private Rijal Al-Fajr tracker.

Owner decision 2026-12-06 (revised scope): shelve the masjid platform (Models E/F phases 2+; the unfinished
draft is parked on branch claude/my-masjid-phase2) and grow v30's "My Fajr" card into a completely private,
device-only Fajr habit tracker. Guiding principle: encourage worship without monitoring the worshipper.

What changes for users:
  * The Today card becomes "Rijal Al-Fajr · رجال الفجر": one big "Mark Fajr as completed" button, then
    "Alhamdulillah! Fajr completed." with an optional, private "At the masjid / Elsewhere" and Undo.
    A compact challenge bar when a challenge is running, and "Open tracker".
  * A tracker page (sheet): total, current and longest streak, challenge progress and what is left,
    a month calendar (completed / not marked / upcoming; tap a past day to mark or unmark it),
    the month's progress, private milestones (1, 7, 15, 30, 40, 100, 365), challenges of 7, 30, 40
    (suggested), 100 or 365 days or continuous tracking, starting today, tomorrow or a chosen date,
    Fajr and wake-up reminders (the existing reminder settings), "Show on the Today screen", a privacy
    note, and "Delete all tracker data".
  * Discover > Your space gets a "Rijal Al-Fajr" entry, so the tracker stays reachable when hidden from Today.
Storage: the same phone-only key ml.fajr.v1, migrated in place to v:2 (v30 entries kept; "at home" now reads
"elsewhere"). Nothing is sent to any server. No new tables, no backend changes.
Rollback: release/index-v30.ts (it would drop 100/365/continuous challenges and unspecified marks on read).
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


def span_swap(start, end, new, keep_end=True):
    """Replace h[start_marker : end_marker) (end marker kept) with new; both markers must be unique."""
    global h
    assert h.count(start) == 1 and h.count(end) >= 1, (start[:60], end[:60])
    i = h.index(start); j = h.index(end, i)
    h = h[:i] + new + h[j:] if keep_end else h[:i] + new + h[j + len(end):]


# ---------------------------------------------------------------- Today card (replaces the v30 card, same place)
CARD = (
    '<div class="fajr-card" id="fajrCard" role="region" aria-labelledby="fajrTitle">'
    '<div class="fajr-top"><span class="fajr-title" id="fajrTitle"><span data-ui="fjTitle">Rijal Al-Fajr</span> · <span lang="ar" dir="rtl">رجال الفجر</span></span><span class="fajr-stats" id="fajrStats"></span></div>'
    '<button type="button" class="fajr-btn" id="fajrMark"><span aria-hidden="true">✓</span> <span data-ui="fjMark">Mark Fajr as completed</span></button>'
    '<div class="fajr-done" id="fajrDone" hidden><div class="fajr-done-row"><p class="fajr-ok" data-ui="fjDoneMsg">Alhamdulillah! Fajr completed.</p>'
    '<button type="button" class="fajr-link" id="fajrUndo" data-ui="fjUndo">Undo</button></div>'
    '<div class="fajr-where"><span data-ui="fjWhere">Where? (optional)</span>'
    '<button type="button" class="fajr-chip" id="fajrAtMasjid" aria-pressed="false" data-ui="fjMasjid">At the masjid</button>'
    '<button type="button" class="fajr-chip" id="fajrElsewhere" aria-pressed="false" data-ui="fjElse">Elsewhere</button></div></div>'
    '<p class="fajr-msg" id="fajrMsg" hidden></p>'
    '<div class="fajr-ch" id="fajrCh"></div>'
    '<div class="fajr-foot"><button type="button" class="fajr-link" id="fajrOpen"><span data-ui="fjOpen">Open tracker</span> ›</button></div>'
    '</div>'
)
span_swap('<div class="fajr-card"', '</section>', CARD)

# Discover > Your space: always-reachable entry
swap('<div class="more-list">',
     '<div class="more-list"><button id="moreFajr"><span class="more-icon">☾</span><span><strong data-ui="fjTitle">Rijal Al-Fajr</strong>'
     '<small lang="ar" dir="rtl">رجال الفجر</small></span><span>›</span></button>')

# ---------------------------------------------------------------- CSS (replaces the v30 block)
CSS = (
    '.fajr-card{flex:none;margin-top:14px;padding:12px 14px 6px;background:#fff;border:1px solid #e0e9e1;border-radius:18px;box-shadow:0 5px 14px #284c3710}'
    '.fajr-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:9px}'
    '.fajr-title{font-size:10.5px;font-weight:850;letter-spacing:1.2px;color:#61766a;text-transform:uppercase}.fajr-title [lang=ar]{letter-spacing:0;font-size:13px;text-transform:none}'
    '.fajr-stats{font-size:12px;color:#3d775d;font-weight:760;text-align:right}'
    '.fajr-btn{width:100%;min-height:52px;border:0;border-radius:14px;background:#194c3e;color:#fff;font-weight:800;font-size:16px}'
    '.fajr-done-row{display:flex;align-items:center;justify-content:space-between;gap:8px}'
    '.fajr-ok{margin:0;font-size:16px;font-weight:800;color:#14563b}'
    '.fajr-where{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:6px;font-size:12.5px;color:#61766a}'
    '.fajr-chip{border:1px solid #cfe0d4;background:#fff;color:#194c3e;border-radius:999px;padding:6px 13px;font-weight:780;font-size:13px;min-height:38px}'
    '.fajr-chip[aria-pressed=true],.fajr-chip.on{background:#194c3e;border-color:#194c3e;color:#fff}'
    '.fajr-link{border:0;background:none;color:#3d775d;font-weight:780;font-size:13px;padding:8px 2px;min-height:38px}'
    '.fajr-msg{margin:8px 0 0;font-size:13px;color:#5e7869}'
    '.fajr-ch{margin-top:10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;color:#61766a}.fajr-ch:empty{display:none}'
    '.fajr-bar{flex:1;min-width:120px;height:8px;border-radius:9px;background:#e9efe9;overflow:hidden}.fajr-bar>i{display:block;height:100%;background:#3b8a63;border-radius:9px}'
    '.fajr-prog{font-weight:760;color:#194c3e}.fajr-win{font-weight:770;color:#14563b;flex-basis:100%}'
    '.fajr-foot{display:flex;justify-content:flex-end}'
    # tracker page
    '.fjt{display:flex;flex-direction:column;gap:14px}'
    '.fjt-tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}'
    '.fjt-tile{background:#f3f7f3;border-radius:14px;padding:10px 12px}.fjt-tile strong{display:block;font-size:24px;color:#194c3e;line-height:1.1}.fjt-tile span{font-size:12px;color:#5e7869;font-weight:700}'
    '.fjt h3{font-size:14px;margin:4px 0 0;color:#223a33}'
    '.fjt-cal-head{display:flex;align-items:center;justify-content:space-between}.fjt-cal-head strong{font-size:15px}'
    '.fjt-nav{width:40px;height:40px;border-radius:12px;border:1px solid #dae6dc;background:#fff;color:#194c3e;font-size:20px}.fjt-nav:disabled{opacity:.35}'
    '.fjt-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}'
    '.fjt-wd{font-size:11px;font-weight:800;color:#8b9c90;padding:2px 0}'
    '.fjt-day{aspect-ratio:1;min-height:36px;border:1px solid #e3ebe4;border-radius:10px;background:#fff;color:#223a33;font-size:14px;font-weight:700;padding:0}'
    '.fjt-day.done{background:#2f7d57;border-color:#2f7d57;color:#fff}.fjt-day.today{outline:2px solid #e8c98b;outline-offset:1px}'
    '.fjt-day.soon{background:#f6f8f6;color:#b3bfb6;border-style:dashed}.fjt-day.inch:not(.done){background:#f0f6f1}'
    '.fjt-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:11.5px;color:#5e7869}.fjt-legend i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:4px;vertical-align:-1px;border:1px solid #cfdcd2}'
    '.fjt-legend .l-done{background:#2f7d57;border-color:#2f7d57}.fjt-legend .l-soon{background:#f6f8f6;border-style:dashed}'
    '.fjt-note{font-size:12.5px;color:#5e7869;margin:0;line-height:1.5}'
    '.fjt-badges{display:flex;flex-wrap:wrap;gap:6px}.fjt-badge{border-radius:999px;padding:6px 11px;font-size:12.5px;font-weight:780;background:#f1f3f1;color:#9aa69d}.fjt-badge.got{background:#fbf3e2;color:#8a6420;border:1px solid #e8c98b}'
    '.fjt-chips{display:flex;flex-wrap:wrap;gap:7px}.fjt-chips .fajr-chip small{display:block;font-size:10px;font-weight:800;opacity:.8}'
    '.fjt-date{font:inherit;font-size:16px;padding:9px 10px;border:1px solid #c9d8ce;border-radius:12px}'
    '.fjt-primary{min-height:50px;border:0;border-radius:14px;background:#194c3e;color:#fff;font-size:16px;font-weight:800}'
    '.fjt-row{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:14px;font-weight:700;color:#223a33;min-height:44px}'
    '.fjt-row input{width:22px;height:22px}'
    '.fjt-danger{border:1px solid #e3c9c4;background:#fff;color:#9b4440;border-radius:12px;min-height:44px;font-weight:780;font-size:13.5px}'
    '.fjt-plain{border:1px solid #dae6dc;background:#fff;color:#194c3e;border-radius:12px;min-height:44px;font-weight:780;font-size:13.5px;text-align:left;padding:0 14px}'
)
span_swap('.fajr-card{', '.osm-credit{', CSS)

# ---------------------------------------------------------------- wiring (replaces the v30 handlers)
swap("$('fajrMasjid').onclick=()=>fjMark('m');$('fajrHome').onclick=()=>fjMark('h');$('fajrUndo').onclick=fjUndo;$('fajrRemind').onclick=()=>openReminders('fajr');",
     "$('fajrMark').onclick=()=>fjMark('c');$('fajrUndo').onclick=fjUndo;$('fajrAtMasjid').onclick=()=>fjWhere('m');$('fajrElsewhere').onclick=()=>fjWhere('h');$('fajrOpen').onclick=fjOpenTracker;$('moreFajr').onclick=fjOpenTracker;")

STRINGS = {
    'en': dict(
        fjTitle='Rijal Al-Fajr', fjMark='Mark Fajr as completed', fjDoneMsg='Alhamdulillah! Fajr completed.', fjWhere='Where? (optional)',
        fjMasjid='At the masjid', fjElse='Elsewhere', fjUndo='Undo', fjStats='{s}-day streak · {t} total', fjTotal='{t} total', fjOpen='Open tracker',
        fjMissed='Missed a day? Your total still counts. Start again today.', fjProgress='{p} of {n} · {pct}%', fjStartsOn='Challenge starts {d}',
        fjComplete='{n}-day challenge complete. May Allah accept it.', fjAgain='Start another', fjSince='Tracking since {d}',
        fjTotalL='Total Fajr', fjStreakL='Current streak', fjLongL='Longest streak', fjLeftL='Still to go', fjDaysUnit='days',
        fjMonth='{m}: {p} of {n} days', fjTapHint='Tap a past day to mark or unmark it.', fjMilestones='Milestones', fjFirst='First Fajr',
        fjNext='Next: {n} days ({r} to go)', fjAllDone='All milestones reached. Alhamdulillah.', fjChallenge='Challenge', fjDays='{n} days',
        fjContinuous='Continuous', fjRecommended='Suggested', fjStartWhen='Start', fjToday='Today', fjTomorrow='Tomorrow', fjPickDate='Choose a date',
        fjStartBtn='Start challenge', fjCurrent='{n}-day challenge · started {d}', fjCurrentCont='Continuous tracking · since {d}', fjEnd='End challenge',
        fjEndAsk='End this challenge? Your Fajr history stays.', fjReminder='Fajr and wake-up reminders', fjShow='Show on the Today screen',
        fjPrivacy="Saved only on this phone and never sent anywhere. It will be lost if you clear the app's data, uninstall it or lose the phone.",
        fjDelete='Delete all tracker data', fjDeleteAsk='Delete all your Rijal Al-Fajr data from this phone? This cannot be undone.',
        fjDeleted='Tracker data deleted.', fjMarked='Marked as completed.', fjUnmarked='Mark removed.', fjLegendDone='Completed',
        fjLegendOpen='Not marked', fjLegendSoon='Upcoming', fjPrev='Previous month', fjNextMonth='Next month', fjSaveFail='Could not save on this phone.'),
    'ta': dict(
        fjTitle='ரிஜாலுல் ஃபஜ்ர்', fjMark='ஃபஜ்ர் தொழுதேன் எனக் குறி', fjDoneMsg='அல்ஹம்துலில்லாஹ்! ஃபஜ்ர் நிறைவேறியது.', fjWhere='எங்கே? (விருப்பம்)',
        fjMasjid='பள்ளிவாசலில்', fjElse='வேறு இடத்தில்', fjUndo='செயல்தவிர்', fjStats='தொடர்ச்சியாக {s} நாள் · மொத்தம் {t}', fjTotal='மொத்தம் {t}', fjOpen='கண்காணிப்பைத் திற',
        fjMissed='ஒரு நாள் தவறியதா? உங்கள் மொத்தம் அப்படியே இருக்கும். இன்றே மீண்டும் தொடங்குங்கள்.', fjProgress='{n} இல் {p} · {pct}%', fjStartsOn='சவால் {d} அன்று தொடங்கும்',
        fjComplete='{n} நாள் சவால் நிறைவடைந்தது. அல்லாஹ் ஏற்றுக்கொள்வானாக.', fjAgain='இன்னொன்றைத் தொடங்கு', fjSince='{d} முதல் கண்காணிப்பு',
        fjTotalL='மொத்த ஃபஜ்ர்', fjStreakL='தற்போதைய தொடர்ச்சி', fjLongL='நீண்ட தொடர்ச்சி', fjLeftL='இன்னும் மீதம்', fjDaysUnit='நாட்கள்',
        fjMonth='{m}: {n} நாட்களில் {p}', fjTapHint='கடந்த நாளைக் குறிக்க அல்லது குறியை நீக்க அதைத் தொடுங்கள்.', fjMilestones='மைல்கற்கள்', fjFirst='முதல் ஃபஜ்ர்',
        fjNext='அடுத்தது: {n} நாட்கள் (இன்னும் {r})', fjAllDone='அனைத்து மைல்கற்களும் எட்டப்பட்டன. அல்ஹம்துலில்லாஹ்.', fjChallenge='சவால்', fjDays='{n} நாட்கள்',
        fjContinuous='தொடர்ச்சியாக', fjRecommended='பரிந்துரை', fjStartWhen='தொடங்கும் நாள்', fjToday='இன்று', fjTomorrow='நாளை', fjPickDate='தேதியைத் தேர்ந்தெடு',
        fjStartBtn='சவாலைத் தொடங்கு', fjCurrent='{n} நாள் சவால் · {d} அன்று தொடங்கியது', fjCurrentCont='தொடர்ச்சியான கண்காணிப்பு · {d} முதல்', fjEnd='சவாலை முடி',
        fjEndAsk='இந்தச் சவாலை முடிக்கவா? உங்கள் ஃபஜ்ர் வரலாறு அப்படியே இருக்கும்.', fjReminder='ஃபஜ்ர் மற்றும் எழுப்பும் நினைவூட்டல்கள்', fjShow='இன்றைய திரையில் காட்டு',
        fjPrivacy='இந்தத் தொலைபேசியில் மட்டுமே சேமிக்கப்படும், எங்கும் அனுப்பப்படாது. செயலித் தரவை அழித்தால், செயலியை நீக்கினால் அல்லது தொலைபேசி தொலைந்தால் இது இழக்கப்படும்.',
        fjDelete='அனைத்து கண்காணிப்புத் தரவையும் நீக்கு', fjDeleteAsk='உங்கள் ரிஜாலுல் ஃபஜ்ர் தரவு அனைத்தையும் இந்தத் தொலைபேசியிலிருந்து நீக்கவா? இதைத் திரும்பப் பெற முடியாது.',
        fjDeleted='கண்காணிப்புத் தரவு நீக்கப்பட்டது.', fjMarked='நிறைவேறியதாகக் குறிக்கப்பட்டது.', fjUnmarked='குறி நீக்கப்பட்டது.', fjLegendDone='நிறைவேறியது',
        fjLegendOpen='குறிக்கப்படவில்லை', fjLegendSoon='வரவிருக்கிறது', fjPrev='முந்தைய மாதம்', fjNextMonth='அடுத்த மாதம்', fjSaveFail='இந்தத் தொலைபேசியில் சேமிக்க முடியவில்லை.'),
    'si': dict(
        fjTitle='රිජාලුල් ෆජ්ර්', fjMark='ෆජ්ර් ඉටු කළා ලෙස සලකුණු කරන්න', fjDoneMsg='අල්හම්දුලිල්ලාහ්! ෆජ්ර් සම්පූර්ණයි.', fjWhere='කොහේද? (අවශ්‍ය නම් පමණක්)',
        fjMasjid='පල්ලියේ', fjElse='වෙනත් තැනක', fjUndo='අහෝසි කරන්න', fjStats='අඛණ්ඩ දින {s} · මුළු {t}', fjTotal='මුළු {t}', fjOpen='ලුහුබැඳීම විවෘත කරන්න',
        fjMissed='දිනයක් මඟ හැරුණාද? ඔබේ මුළු ගණන එලෙසම පවතී. අදම නැවත අරඹන්න.', fjProgress='{n}න් {p} · {pct}%', fjStartsOn='අභියෝගය {d} ආරම්භ වේ',
        fjComplete='දින {n} අභියෝගය සම්පූර්ණයි. අල්ලාහ් එය පිළිගනීවා.', fjAgain='තවත් එකක් අරඹන්න', fjSince='{d} සිට ලුහුබැඳීම',
        fjTotalL='මුළු ෆජ්ර්', fjStreakL='වත්මන් අඛණ්ඩතාව', fjLongL='දීර්ඝතම අඛණ්ඩතාව', fjLeftL='තව ඉතිරි', fjDaysUnit='දින',
        fjMonth='{m}: දින {n}න් {p}', fjTapHint='පසුගිය දිනයක් සලකුණු කිරීමට හෝ ඉවත් කිරීමට එය ස්පර්ශ කරන්න.', fjMilestones='සන්ධිස්ථාන', fjFirst='පළමු ෆජ්ර්',
        fjNext='ඊළඟ: දින {n} (තව {r})', fjAllDone='සියලු සන්ධිස්ථාන සපුරා ඇත. අල්හම්දුලිල්ලාහ්.', fjChallenge='අභියෝගය', fjDays='දින {n}',
        fjContinuous='අඛණ්ඩව', fjRecommended='යෝජිත', fjStartWhen='ආරම්භය', fjToday='අද', fjTomorrow='හෙට', fjPickDate='දිනයක් තෝරන්න',
        fjStartBtn='අභියෝගය අරඹන්න', fjCurrent='දින {n} අභියෝගය · {d} ආරම්භ විය', fjCurrentCont='අඛණ්ඩ ලුහුබැඳීම · {d} සිට', fjEnd='අභියෝගය අවසන් කරන්න',
        fjEndAsk='මෙම අභියෝගය අවසන් කරන්නද? ඔබේ ෆජ්ර් ඉතිහාසය එලෙසම පවතී.', fjReminder='ෆජ්ර් සහ අවදි කිරීමේ සිහිකැඳවීම්', fjShow='අද තිරයේ පෙන්වන්න',
        fjPrivacy='මෙම දුරකථනයේ පමණක් සුරැකේ, කිසිවිටෙක කොතැනකටවත් නොයවයි. යෙදුම් දත්ත මැකුවහොත්, යෙදුම ඉවත් කළහොත් හෝ දුරකථනය නැති වුවහොත් මෙය අහිමි වේ.',
        fjDelete='සියලු ලුහුබැඳීම් දත්ත මකන්න', fjDeleteAsk='ඔබේ සියලු රිජාලුල් ෆජ්ර් දත්ත මෙම දුරකථනයෙන් මකන්නද? මෙය ආපසු හැරවිය නොහැක.',
        fjDeleted='ලුහුබැඳීම් දත්ත මකා දමන ලදී.', fjMarked='සම්පූර්ණ ලෙස සලකුණු කළා.', fjUnmarked='සලකුණ ඉවත් කළා.', fjLegendDone='සම්පූර්ණයි',
        fjLegendOpen='සලකුණු කර නැත', fjLegendSoon='ඉදිරියට', fjPrev='පෙර මාසය', fjNextMonth='ඊළඟ මාසය', fjSaveFail='මෙම දුරකථනයේ සුරැකීමට නොහැකි විය.'),
}
assert set(STRINGS['en']) == set(STRINGS['ta']) == set(STRINGS['si'])

FJ_JS = r"""
// ---- v31: Rijal Al-Fajr (private tracker; grows v30's My Fajr). Phone-only (ml.fajr.v1), never sent anywhere ----
Object.assign(UI.en,__EN__);Object.assign(UI.ta,__TA__);Object.assign(UI.si,__SI__);
var fjDay='',fjCal=null,FJ_LENS=[7,30,40,100,365,0],FJ_MILES=[1,7,15,30,40,100,365];
function fjFmt(k,vars){let s=u(k);for(const [a,b] of Object.entries(vars||{}))s=s.split('{'+a+'}').join(String(b));return s}
function fjDateOk(k){if(typeof k!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(k))return false;const t=new Date(k+'T12:00:00Z');return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===k}
function fjClean(d){const o={v:2,days:{},ch:null,hide:false};if(!d||typeof d!=='object'||Array.isArray(d))return o;
 if(d.days&&typeof d.days==='object'&&!Array.isArray(d.days))for(const [k,v] of Object.entries(d.days))if(fjDateOk(k)&&(v==='c'||v==='m'||v==='h'))o.days[k]=v;
 if(d.ch&&typeof d.ch==='object'&&FJ_LENS.includes(d.ch.len)&&fjDateOk(d.ch.start))o.ch={len:d.ch.len,start:d.ch.start};
 o.hide=d.hide===true;return o}
function fjRead(){try{return fjClean(JSON.parse(localStorage.getItem('ml.fajr.v1')||'null'))}catch{return fjClean(null)}}
function fjWrite(d){try{localStorage.setItem('ml.fajr.v1',JSON.stringify(fjClean(d)));return true}catch{toast(u('fjSaveFail'));return false}}
function fjShift(k,n){const [y,m,d]=k.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10)}
function fjStats(d,today){const keys=Object.keys(d.days).filter(k=>k<=today).sort();let total=keys.length,inCh=0,longest=0,run=0,prev='';
 for(const k of keys){run=prev&&fjShift(prev,1)===k?run+1:1;if(run>longest)longest=run;prev=k;if(d.ch&&k>=d.ch.start)inCh++}
 let streak=0,k=d.days[today]?today:fjShift(today,-1);while(d.days[k]&&k<=today){streak++;k=fjShift(k,-1)}
 const ch=d.ch,started=!!ch&&ch.start<=today,goal=ch?ch.len:0;
 return {total,streak,longest,inCh,today:d.days[today]||null,missed:!d.days[today]&&total>0&&!d.days[fjShift(today,-1)],
  started,goal,pct:goal?Math.min(100,Math.round(inCh/goal*100)):0,left:goal?Math.max(0,goal-inCh):0,complete:!!goal&&started&&inCh>=goal}}
function fjMark(where){const d=fjRead(),t=localDateKey();if(!d.days[t]){d.days[t]=where;fjWrite(d)}fjPaint()}
function fjWhere(where){const d=fjRead(),t=localDateKey();if(!d.days[t])return;d.days[t]=d.days[t]===where?'c':where;fjWrite(d);fjPaint()}
function fjUndo(){const d=fjRead();delete d.days[localDateKey()];fjWrite(d);fjPaint()}
function fjNewDay(){if(fjDay&&fjDay!==localDateKey())fjPaint()}
function fjLabelDate(k){try{return new Intl.DateTimeFormat(state.lang==='en'?'en-GB':state.lang+'-LK',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(k+'T12:00:00Z'))}catch{return k}}
function fjPaint(){const card=$('fajrCard');if(!card)return;const today=localDateKey(),d=fjRead(),st=fjStats(d,today);fjDay=today;
 const on=mlRemote.fajr?.enabled!==false;card.hidden=!on||d.hide;const more=$('moreFajr');if(more)more.hidden=!on;if(card.hidden)return;
 $('fajrStats').textContent=st.streak>1?fjFmt('fjStats',{s:st.streak,t:st.total}):st.total?fjFmt('fjTotal',{t:st.total}):'';
 $('fajrMark').hidden=!!st.today;$('fajrDone').hidden=!st.today;
 $('fajrAtMasjid').setAttribute('aria-pressed',String(st.today==='m'));$('fajrElsewhere').setAttribute('aria-pressed',String(st.today==='h'));
 const msg=$('fajrMsg');msg.textContent=st.missed?u('fjMissed'):'';msg.hidden=!st.missed;
 const ch=$('fajrCh');ch.replaceChildren();if(d.ch)ch.append(...fjChallengeStrip(d,st))}
function fjChallengeStrip(d,st){if(!st.started)return [safeElement('span','fajr-prog',fjFmt('fjStartsOn',{d:fjLabelDate(d.ch.start)}))];
 if(!d.ch.len)return [safeElement('span','fajr-prog',fjFmt('fjSince',{d:fjLabelDate(d.ch.start)}))];
 if(st.complete){const again=safeElement('button','fajr-link',u('fjAgain'));again.type='button';again.id='fajrAgain';again.onclick=fjOpenTracker;return [safeElement('span','fajr-win','✓ '+fjFmt('fjComplete',{n:d.ch.len})),again]}
 const bar=safeElement('div','fajr-bar');bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(d.ch.len));bar.setAttribute('aria-valuenow',String(st.inCh));
 const fill=document.createElement('i');fill.style.width=st.pct+'%';bar.append(fill);return [bar,safeElement('span','fajr-prog',fjFmt('fjProgress',{p:st.inCh,n:d.ch.len,pct:st.pct}))]}
// -- tracker page
function fjTile(n,label){const t=safeElement('div','fjt-tile');t.append(safeElement('strong','',String(n)),safeElement('span','',label));return t}
function fjOpenTracker(){const today=localDateKey();if(!fjCal)fjCal=today.slice(0,7);const d=fjRead(),st=fjStats(d,today),box=safeElement('div','fjt');box.id='fjTracker';
 const tiles=safeElement('div','fjt-tiles');tiles.append(fjTile(st.total,u('fjTotalL')),fjTile(st.streak,u('fjStreakL')),fjTile(st.longest,u('fjLongL')));
 if(d.ch&&d.ch.len&&st.started)tiles.append(fjTile(st.complete?'✓':st.left,st.complete?fjFmt('fjDays',{n:d.ch.len}):u('fjLeftL')));
 box.append(tiles);if(d.ch){const strip=safeElement('div','fajr-ch');strip.append(...fjChallengeStrip(d,st));box.append(strip)}
 box.append(fjCalendar(d,today),fjMilestones(st),fjChallengePicker(d,st,today));
 const rem=safeElement('button','fjt-plain',u('fjReminder')+'  ›');rem.type='button';rem.id='fjReminders';rem.onclick=()=>openReminders('fajr');box.append(rem);
 const row=safeElement('label','fjt-row'),cb=document.createElement('input');cb.type='checkbox';cb.id='fjShow';cb.checked=!d.hide;cb.onchange=()=>{const x=fjRead();x.hide=!cb.checked;fjWrite(x);fjPaint()};row.append(safeElement('span','',u('fjShow')),cb);box.append(row);
 box.append(safeElement('p','fjt-note',u('fjPrivacy')));
 const del=safeElement('button','fjt-danger',u('fjDelete'));del.type='button';del.id='fjDelete';del.onclick=()=>{if(!confirm(u('fjDeleteAsk')))return;try{localStorage.removeItem('ml.fajr.v1')}catch{}fjCal=null;fjPaint();closeSheet();toast(u('fjDeleted'))};box.append(del);
 const keep=$('sheetBody')?.scrollTop||0,again=!$('overlay').hidden&&!!$('fjTracker');openSheet(u('fjTitle')+' · رجال الفجر',box);if(again)$('sheetBody').scrollTop=keep}
function fjCalendar(d,today){const box=safeElement('div'),[y,mo]=fjCal.split('-').map(Number),first=new Date(Date.UTC(y,mo-1,1)),days=new Date(Date.UTC(y,mo,0)).getUTCDate();
 const loc=state.lang==='en'?'en-GB':state.lang+'-LK';let title=fjCal;try{title=new Intl.DateTimeFormat(loc,{month:'long',year:'numeric',timeZone:'UTC'}).format(first)}catch{}
 const head=safeElement('div','fjt-cal-head'),prev=safeElement('button','fjt-nav','‹'),next=safeElement('button','fjt-nav','›');prev.type=next.type='button';prev.id='fjPrev';next.id='fjNext';
 prev.setAttribute('aria-label',u('fjPrev'));next.setAttribute('aria-label',u('fjNextMonth'));
 const minMonth=fjShift(today,-730).slice(0,7);prev.disabled=fjCal<=minMonth;next.disabled=fjCal>=today.slice(0,7);
 prev.onclick=()=>{fjCal=fjShift(fjCal+'-01',-1).slice(0,7);fjOpenTracker()};next.onclick=()=>{fjCal=fjShift(fjCal+'-01',32).slice(0,7);fjOpenTracker()};
 head.append(prev,safeElement('strong','',title),next);box.append(head);
 const grid=safeElement('div','fjt-grid');grid.id='fjGrid';for(let i=0;i<7;i++){let w='';try{w=new Intl.DateTimeFormat(loc,{weekday:'narrow',timeZone:'UTC'}).format(new Date(Date.UTC(2026,10,1+i)))}catch{}grid.append(safeElement('span','fjt-wd',w))}
 for(let i=0;i<first.getUTCDay();i++)grid.append(safeElement('span',''));
 let marked=0,elapsed=0;
 for(let n=1;n<=days;n++){const k=fjCal+'-'+String(n).padStart(2,'0'),b=safeElement('button','fjt-day',String(n));b.type='button';b.dataset.date=k;
  const done=!!d.days[k],soon=k>today;if(!soon){elapsed++;if(done)marked++}
  if(done)b.classList.add('done');if(soon){b.classList.add('soon');b.disabled=true}if(k===today)b.classList.add('today');if(d.ch&&k>=d.ch.start&&!soon)b.classList.add('inch');
  b.setAttribute('aria-pressed',String(done));b.setAttribute('aria-label',fjLabelDate(k)+' · '+u(soon?'fjLegendSoon':done?'fjLegendDone':'fjLegendOpen'));
  if(!soon)b.onclick=()=>{const x=fjRead();if(x.days[k]){delete x.days[k];toast(u('fjUnmarked'))}else{x.days[k]='c';toast(u('fjMarked'))}fjWrite(x);fjPaint();fjOpenTracker()};grid.append(b)}
 box.append(grid);
 const legend=safeElement('div','fjt-legend');for(const [c,k] of [['l-done','fjLegendDone'],['l-open','fjLegendOpen'],['l-soon','fjLegendSoon']]){const s=safeElement('span');const i=document.createElement('i');i.className=c;s.append(i,document.createTextNode(u(k)));legend.append(s)}
 let mname=title;try{mname=new Intl.DateTimeFormat(loc,{month:'long',timeZone:'UTC'}).format(first)}catch{}
 const month=safeElement('p','fjt-note',fjFmt('fjMonth',{m:mname,p:marked,n:elapsed}));month.id='fjMonth';
 box.append(legend,month,safeElement('p','fjt-note',u('fjTapHint')));return box}
function fjMilestones(st){const box=safeElement('div');box.append(safeElement('h3','',u('fjMilestones')));const row=safeElement('div','fjt-badges');row.id='fjBadges';
 for(const n of FJ_MILES){const b=safeElement('span','fjt-badge'+(st.total>=n?' got':''),(st.total>=n?'★ ':'')+(n===1?u('fjFirst'):fjFmt('fjDays',{n})));b.dataset.n=String(n);row.append(b)}
 const next=FJ_MILES.find(n=>st.total<n);box.append(row,safeElement('p','fjt-note',next?fjFmt('fjNext',{n:next,r:next-st.total}):u('fjAllDone')));return box}
function fjChallengePicker(d,st,today){const box=safeElement('div');box.append(safeElement('h3','',u('fjChallenge')));
 if(d.ch&&!st.complete){box.append(safeElement('p','fjt-note',d.ch.len?fjFmt('fjCurrent',{n:d.ch.len,d:fjLabelDate(d.ch.start)}):fjFmt('fjCurrentCont',{d:fjLabelDate(d.ch.start)})));
  const end=safeElement('button','fjt-plain',u('fjEnd'));end.type='button';end.id='fjEnd';end.onclick=()=>{if(!confirm(u('fjEndAsk')))return;const x=fjRead();x.ch=null;fjWrite(x);fjPaint();fjOpenTracker()};box.append(end);return box}
 let len=40,start=today;const chips=safeElement('div','fjt-chips');chips.id='fjLens';
 for(const n of FJ_LENS){const c=safeElement('button','fajr-chip',n?fjFmt('fjDays',{n}):u('fjContinuous'));c.type='button';c.dataset.len=String(n);if(n===40)c.append(safeElement('small','',u('fjRecommended')));
  c.setAttribute('aria-pressed',String(n===len));c.onclick=()=>{len=n;chips.querySelectorAll('.fajr-chip').forEach(x=>x.setAttribute('aria-pressed',String(x===c)))};chips.append(c)}
 const when=safeElement('div','fjt-chips');when.id='fjWhen';const pick=document.createElement('input');pick.type='date';pick.className='fjt-date';pick.id='fjStartDate';pick.min=today;pick.max=fjShift(today,60);pick.hidden=true;
 const opts=[['today','fjToday'],['tomorrow','fjTomorrow'],['pick','fjPickDate']];
 for(const [v,k] of opts){const c=safeElement('button','fajr-chip',u(k));c.type='button';c.dataset.when=v;c.setAttribute('aria-pressed',String(v==='today'));
  c.onclick=()=>{when.querySelectorAll('.fajr-chip').forEach(x=>x.setAttribute('aria-pressed',String(x===c)));pick.hidden=v!=='pick';start=v==='today'?today:v==='tomorrow'?fjShift(today,1):(pick.value||'');if(v==='pick')pick.focus()};when.append(c)}
 pick.onchange=()=>{start=pick.value};
 const go=safeElement('button','fjt-primary',u('fjStartBtn'));go.type='button';go.id='fjStart';
 go.onclick=()=>{if(!fjDateOk(start)||start<today||start>fjShift(today,60)){pick.hidden=false;pick.focus();return}const x=fjRead();x.ch={len,start};fjWrite(x);fjPaint();fjOpenTracker()};
 box.append(chips,safeElement('p','fjt-note',u('fjStartWhen')),when,pick,go);return box}
"""
FJ_JS = (FJ_JS.replace('__EN__', json.dumps(STRINGS['en'], ensure_ascii=False))
              .replace('__TA__', json.dumps(STRINGS['ta'], ensure_ascii=False))
              .replace('__SI__', json.dumps(STRINGS['si'], ensure_ascii=False)))
NAV = "document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));"
span_swap('\n// ---- v30: My Fajr', NAV, FJ_JS)
assert 'v30: My Fajr' not in h and h.count('function fjPaint(') == 1

# ---------------------------------------------------------------- write (server unchanged)
m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v31.html').write_text(h)
Path('app/snapshots/live-v31.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v31 written: index.ts', len(base), 'html', len(h))
