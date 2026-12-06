"""Create v28 from the exact v27 release (release/index-v27.ts): a cleaner front end.

Owner request 2026-12-06: remove explanatory notes that clutter the Nearby and More tabs.
Removed from the UI (no behaviour change, back end untouched):
  Nearby: the long source paragraph (#mosqueSourceNote), the "Download mapped mosque data" link,
          and the location privacy card at the bottom (#nearbyMessage keeps working as an empty,
          hidden status box).
  More:   the HAC subtitle and intro paragraph (the three official HAC links stay),
          and the "Your settings remain on this device..." card.
Kept on purpose: a one-line "© OpenStreetMap contributors · ODbL" credit linking to the OSM copyright
page, because the ODbL licence requires attribution (AGENTS.md domain rule). The mosque-snapshot API
endpoint itself is unchanged. Rollback: release/index-v27.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v27.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


OSM_LINK = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors · ODbL</a>'

# ---- Nearby: drop the long source note, the download link and the privacy card; keep a small OSM credit ----
swap(OSM_LINK + '</div><p id="mosqueSourceNote" data-ui="mosqueSource"></p><a href="/?api=mosque-snapshot" target="_blank" rel="noopener noreferrer" class="source-link" id="mosqueSnapshotLink">Download mapped mosque data · sources and open licence</a></div><div class="info-card" id="nearbyMessage" data-ui="locationPrivacy">Your coordinates stay on this device.</div></section>',
     '</div><p class="osm-credit">' + OSM_LINK + '</p></div><div class="info-card" id="nearbyMessage"></div></section>')

# ---- More: drop the HAC subtitle/intro and the settings privacy card ----
swap('<p data-ui="hacNote">Official lookup · automated feed not connected</p><p data-ui="hacIntro"></p>', '')
swap('<div class="info-card" data-i18n="privacy">Your settings remain on this device. Timetables require ACJU verification before prayer alarms can run.</div></section>', '</section>')

# ---- CSS: small credit line; hide the status box while it is empty ----
swap('.source-link{', '.osm-credit{font-size:11px;color:#6a7b70;margin:8px 0 0}.osm-credit a{color:#6a7b70}#nearbyMessage:empty{display:none}.source-link{')

m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v28.html').write_text(h)
Path('app/snapshots/live-v28.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v28 written: index.ts', len(base), 'html', len(h))
