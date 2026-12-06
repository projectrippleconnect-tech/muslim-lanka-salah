"""Create v34 (Rijal Al-Fajr 2.0) from the exact v33 release on main (release/index-v33.ts).

Owner brief "MUSLIM LANKA — RIJAL AL-FAJR 2.0" (2026-12-06): a premium redesign of the private, phone-only Fajr
tracker. The new tracker code, its stylesheet and its English/Tamil/Sinhala strings live in v34/ so they can be
reviewed as ordinary files; this script swaps them in for the v31-v33 tracker.

  * Time-aware daily card (ACJU Fajr/sunrise/Isha, Asia/Colombo): A night preparation, B before Fajr (no
    recording), C during Fajr, D recorded, E after sunrise without a record, Z no zone chosen.
  * Optional details: before/after sunrise/prefer not to say, masjid/elsewhere.
  * This-week strip, stats row (this week, streak, total), defined weekly/monthly/yearly consistency.
  * Journeys 7/15/30/40/100/365/lifetime/custom with start date, pause/resume, end, restart, extend, history.
  * Collapsible calendar; a tap opens a day editor (nothing changes from a stray tap); no future records.
  * Milestones 1-1000 (records, not streaks). Fajr reminders: wake-up 15/30/45/60/custom, at Fajr,
    night-before, bedtime, follow-up before sunrise; permission status; test notification.
  * Backup export/import (validated), delete all, privacy page. Records never leave the phone.
Storage: ml.fajr.v1 keeps the v2 shape older releases read; new fields go in ml.fajr.x1 (rollback-safe).
No server, database or Supabase change. Rollback: release/index-v33.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v33.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))
JS = Path('tools/build/v34-input/fajr.js').read_text()
CSS = Path('tools/build/v34-input/fajr.css').read_text().replace('\n', '')
STR = json.loads(Path('tools/build/v34-input/strings.json').read_text())
assert '</' not in JS and '</' not in CSS and '</' not in json.dumps(STR, ensure_ascii=False)


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


# ---- tracker code: replace everything from the v31/v32 variables to the end of fjChallengePicker
start = h.index("var fjDay='',fjCal=null,FJ_LENS=[7,30,40,100,365,0],FJ_MILES=[1,7,15,30,40,100,365];\n")
end_anchor = " box.append(chips,safeElement('p','fjt-note',u('fjStartWhen')),when,pick,go);return box}\n"
end = h.index(end_anchor) + len(end_anchor)
assert h.count(end_anchor) == 1 and end > start
strings = ''.join(f"Object.assign(UI.{k},{json.dumps(v, ensure_ascii=False)});" for k, v in STR.items())
h = h[:start] + "// v34: Rijal Al-Fajr 2.0 (v34/fajr.js). Phone-only (ml.fajr.v1 + ml.fajr.x1), never sent anywhere.\n" + strings + "\n" + JS.rstrip('\n') + "\n" + h[end:]

# ---- compact Today card
old_card = re.search(r'<div class="fajr-card" id="fajrCard".*?<div class="fajr-foot"><button type="button" class="fajr-link" id="fajrOpen"><span data-ui="fjOpen">Open tracker</span> ›</button></div></div>', h).group(0)
swap(old_card, '<div class="fj2-card" id="fajrCard" role="region" aria-labelledby="fajrTitle"><button type="button" class="fj2-ctxt" id="fajrOpen">'
     '<span class="fj2-kicker" id="fajrTitle"><span data-ui="fjTitle">Rijal Al-Fajr</span> · <span lang="ar" dir="rtl">رجال الفجر</span></span>'
     '<strong id="fajrStatus"></strong><span class="fj2-sub" id="fajrSub"></span></button><button type="button" class="fj2-act" id="fajrMark"></button></div>')
swap("$('fajrMark').onclick=()=>fjMark('c');$('fajrUndo').onclick=fjUndo;$('fajrAtMasjid').onclick=()=>fjWhere('m');$('fajrElsewhere').onclick=()=>fjWhere('h');$('fajrOpen').onclick=fjOpenTracker;",
     "$('fajrMark').onclick=fjQuick;$('fajrOpen').onclick=fjOpenTracker;")
swap('</style>', CSS + '</style>')
assert h.count('</style>') == 1

m2 = re.search(r'const salahHtml=(".*");\n', base)
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v34.html').write_text(h)
Path('app/snapshots/live-v34.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v34 written: index.ts', len(base), 'html', len(h))
