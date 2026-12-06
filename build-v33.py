"""Create v33 from the exact v32 release on main (release/index-v32.ts, which includes PR #30's compact zone picker).

Owner request 2026-12-06: fix the Rijal Al-Fajr milestone line. With no Fajr recorded yet it read
"Next: 1 days (1 to go)". It now names the first milestone: "Next: First Fajr" (in English, Tamil and Sinhala).
Nothing else changes: no server, storage or layout change. Rollback: release/index-v32.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v32.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


swap("next?fjFmt('fjNext',{n:next,r:next-st.total}):u('fjAllDone')",
     "next===1?u('fjNextFirst'):next?fjFmt('fjNext',{n:next,r:next-st.total}):u('fjAllDone')")
STRINGS = {'en': 'Next: First Fajr', 'ta': 'அடுத்தது: முதல் ஃபஜ்ர்', 'si': 'ඊළඟ: පළමු ෆජ්ර්'}
swap("Object.assign(UI.en,{fjNav:'Fajr'});",
     "Object.assign(UI.en,{fjNav:'Fajr'});" + ''.join(f"Object.assign(UI.{k},{{fjNextFirst:{json.dumps(v, ensure_ascii=False)}}});" for k, v in STRINGS.items()))

m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('live-v33.html').write_text(h)
Path('live-v33.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v33 written: index.ts', len(base), 'html', len(h))
