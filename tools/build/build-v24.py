"""Create v24 from the exact v23 release (release/index-v23.ts).

Owner decision (2026-12-06): for a free public app, official ACJU times apply automatically.
Once a user has chosen their ACJU zone, the published ACJU reference for each date (monthly or
Ramadan-dated) drives the timetable and reminders without monthly confirmation. A user's own
confirmed or manually adjusted times for a date still take precedence. Dates with no published
reference still fail closed (no times, no reminders). Rollback: release/index-v23.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v23.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


# 1. Keep the v23 rules as userEntry(): the user's own confirmed/adjusted times for a date.
swap("function activeEntry(date=localDateKey()){const k=", "function userEntry(date=localDateKey()){const k=")
# 2. New activeEntry(): user's times first, otherwise the official ACJU reference for the chosen zone.
swap("function viewData(){", "function activeEntry(date=localDateKey()){const e=userEntry(date);if(e)return e;if(!state.zoneConfirmed)return null;const r=refEntry(date);return r?{times:r.times,confirmed:true,verifiedBy:'acju-reference',sourceUrl:r.url,ramadan:Boolean(r.ramadan)}:null}\nfunction viewData(){")
# 3. Labels: automatic ACJU days are shown as ACJU reference, not "you confirmed".
swap("function displayEntry(date=localDateKey()){const e=activeEntry(date);", "function displayEntry(date=localDateKey()){const e=userEntry(date);")
# 4. The optional month review only records genuine user confirmations.
swap("const k=id+':zone'+state.zone;if(activeEntry(id))continue;", "const k=id+':zone'+state.zone;if(userEntry(id))continue;")

base = base[:m.start(1)] + json.dumps(h, ensure_ascii=False) + base[m.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v24.html').write_text(h)
Path('app/snapshots/live-v24.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v24 written: index.ts', len(base), 'html', len(h))
