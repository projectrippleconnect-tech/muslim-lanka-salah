"""Turn raw Overture Places rows for Sri Lanka into extra mosque locations that the OSM snapshot lacks.

Input: the JSON array written by fetch_overture.py (one object per place, see FIELDS below).
Output: data/mosques/overture-mosques.json, a small list the app adds to the OSM snapshot.

Rules (kept deliberately strict; a wrong pin is worse than a missing one):
  * a row counts as a mosque only if Overture's category says mosque, or a religious category plus a
    mosque-like name, or no category at all plus a clearly mosque-like name;
  * confidence below MIN_CONFIDENCE is dropped;
  * a row near an OSM mosque is dropped as a duplicate (any name within NEAR_ANY_M, a similar name within
    NEAR_NAME_M); Overture rows that duplicate each other keep the most confident one.
Nothing is invented: every output row is an Overture place with its own id, name and position.
Overture Places is published under CDLA-Permissive-2.0 (https://docs.overturemaps.org/attribution/).
"""
import argparse, json, math, re, sys, unicodedata
from pathlib import Path

MIN_CONFIDENCE = 0.5
NEAR_ANY_M = 60       # any OSM mosque this close is taken to be the same place
NEAR_NAME_M = 250     # a similar name this close is taken to be the same place
SAME_NAME_M = 700     # the very same name this close (one listing posted twice) is the same place
BBOX = (5.7, 10.1, 79.5, 82.2)  # same bounds the app accepts

MOSQUE_CATS = {'mosque', 'islamic_place_of_worship', 'muslim_place_of_worship', 'masjid'}
RELIGIOUS_CATS = {'place_of_worship', 'religious_organization', 'religious_place', 'religious_center',
                  'religious_destination', 'spiritual_center', 'community_center'}
# English, Tamil and Sinhala words for a mosque. "palli" alone is too common, so only with -vasal.
# Sinhala "පල්ලිය" alone also means a church, so only with "මුස්ලිම්" or "ජුම්මා".
MOSQUE_NAME = re.compile(r'(masji?[dt]h?|masjeed|mosque|musjid|jum+[ae]?h?\s*(masji?d|mosque|palli)|'
                         r'pall?ivas[ae]l|தக்கியா|மஸ்ஜித்|பள்ளிவாசல்|பள்ளி வாசல்|ජුම්මා|මුස්ලිම් පල්ලිය|'
                         r'thakk?iya|takiya|zawiya)', re.I)
# A mosque category with one of these words (and no mosque word) is something else: a school, a burial ground, a shop.
NOT_MOSQUE_NAME = re.compile(r'(burial|cemetery|graveyard|kabrus|maqbara|school|college|academy|madras|institute|'
                             r'society|association|foundation|store|shop|hotel|restaurant|travels?|tours?|hajj|umrah)', re.I)
GENERIC = {'masjid', 'masjidh', 'masjidul', 'masjidhul', 'masjidur', 'masjidun', 'masjidus', 'mosque', 'jumma', 'jummah',
           'juma', 'jumuah', 'jamiul', 'jami', 'grand', 'the', 'al', 'ul', 'and', 'of', 'new', 'old', 'mosq'}


def metres(a_lat, a_lon, b_lat, b_lon):
    r = 6371008.8
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dp, dl = p2 - p1, math.radians(b_lon - a_lon)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def clean_name(s):
    s = unicodedata.normalize('NFKC', str(s or ''))
    s = ''.join(c for c in s if not unicodedata.category(c).startswith('C'))
    return ' '.join(s.split())[:200]


def tokens(name):
    words = re.findall(r'\w+', unicodedata.normalize('NFKC', name).casefold())
    out = set()
    for w in words:
        w = w.replace('dh', 'd').replace('th', 't')
        w = re.sub(r'^(al|ul|el)(?=\w{3,})', '', w)
        if w and w not in GENERIC and len(w) > 1:
            out.add(w)
    return out


def similar(a, b):
    ta, tb = tokens(a), tokens(b)
    if not ta or not tb:
        return False
    return len(ta & tb) / min(len(ta), len(tb)) >= 0.5


def is_mosque(row):
    name = clean_name(row.get('name'))
    if not name:
        return False
    cats = {c for c in [row.get('category')] + list(row.get('alternate') or []) if c}
    cats = {str(c).casefold() for c in cats}
    named = bool(MOSQUE_NAME.search(name))
    if row.get('category') and str(row['category']).casefold() in MOSQUE_CATS:
        return named or not NOT_MOSQUE_NAME.search(name)
    if cats & MOSQUE_CATS and named:
        return True
    if cats & RELIGIOUS_CATS and named:
        return True
    if not cats and named:
        return True
    return False


def usable(row):
    try:
        lat, lon = float(row['lat']), float(row['lon'])
    except (KeyError, TypeError, ValueError):
        return False
    if not (BBOX[0] <= lat <= BBOX[1] and BBOX[2] <= lon <= BBOX[3]):
        return False
    if row.get('country') not in (None, '', 'LK'):
        return False
    conf = row.get('confidence')
    if conf is not None and float(conf) < MIN_CONFIDENCE:
        return False
    return bool(re.fullmatch(r'[0-9A-Za-z-]{8,64}', str(row.get('id') or '')))


class Grid:
    """Points bucketed by ~0.01 degree cells for quick neighbour lookups."""
    def __init__(self, items):
        self.cells = {}
        for it in items:
            self.cells.setdefault(self.cell(it['lat'], it['lon']), []).append(it)

    @staticmethod
    def cell(lat, lon):
        return (int(math.floor(lat * 100)), int(math.floor(lon * 100)))

    def near(self, lat, lon):
        cy, cx = self.cell(lat, lon)
        for dy in (-1, 0, 1):  # cells are ~1.1 km, so neighbours cover SAME_NAME_M
            for dx in (-1, 0, 1):
                yield from self.cells.get((cy + dy, cx + dx), ())


def duplicate_of(row, grid):
    for o in grid.near(row['lat'], row['lon']):
        d = metres(row['lat'], row['lon'], o['lat'], o['lon'])
        if d <= NEAR_ANY_M or (d <= NEAR_NAME_M and similar(row['name'], o['name'])):
            return o
        if d <= SAME_NAME_M and o['name'] and tokens(row['name']) == tokens(o['name']):
            return o
    return None


def merge(rows, osm_items):
    """Return (extra mosques, report)."""
    report = {'input_rows': len(rows), 'not_mosque': 0, 'unusable': 0, 'dup_osm': 0, 'dup_overture': 0}
    picked, rejected = [], []
    for r in rows:
        if not usable(r):
            report['unusable'] += 1
            continue
        if not is_mosque(r):
            report['not_mosque'] += 1
            rejected.append(r)
            continue
        picked.append({'id': str(r['id']), 'name': clean_name(r['name']), 'lat': round(float(r['lat']), 7),
                       'lon': round(float(r['lon']), 7),
                       'conf': round(float(r['confidence']), 2) if r.get('confidence') is not None else None})
    osm = Grid([{'lat': m['lat'], 'lon': m['lon'], 'name': '' if m.get('unnamed') else m['name']} for m in osm_items])
    kept, grid = [], Grid([])
    for r in sorted(picked, key=lambda x: (-(x['conf'] or 0), x['id'])):
        if duplicate_of(r, osm):
            report['dup_osm'] += 1
            continue
        if duplicate_of(r, grid):
            report['dup_overture'] += 1
            continue
        kept.append(r)
        grid.cells.setdefault(grid.cell(r['lat'], r['lon']), []).append(r)
    kept.sort(key=lambda m: (m['name'].casefold(), m['id']))
    report['kept'] = len(kept)
    # For review in the workflow log: what was left out and under which category.
    from collections import Counter
    report['rejected_categories'] = dict(Counter(str(r.get('category')) for r in rejected).most_common(25))
    report['rejected_sample'] = sorted({'%s [%s]' % (clean_name(r.get('name')), r.get('category')) for r in rejected})[:120]
    return kept, report


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument('rows', type=Path, help='JSON array from fetch_overture.py')
    p.add_argument('--release', required=True, help='Overture release, e.g. 2026-11-19.0')
    p.add_argument('--osm', type=Path, default=Path('data/mosques/mosque-snapshot-v20.json'))
    p.add_argument('--output', type=Path, default=Path('data/mosques/overture-mosques.json'))
    a = p.parse_args(argv)
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}(\.\d+)?', a.release):
        sys.exit('Bad release name')
    rows = json.loads(a.rows.read_text())
    osm = json.loads(a.osm.read_text())['items']
    items, report = merge(rows, osm)
    if len(items) > 8000:
        sys.exit('Suspiciously many rows (%d); stop and review' % len(items))
    payload = {'as_of': a.release[:10], 'release': a.release, 'source': 'Overture Maps Foundation · Places',
               'source_url': 'https://docs.overturemaps.org/attribution/', 'license': 'CDLA-Permissive-2.0',
               'coverage': 'Mosques from public place listings that the OpenStreetMap snapshot does not have. '
                           'Positions can be approximate; not an official register.',
               'items': items}
    a.output.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + '\n')
    print(json.dumps(report, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    main()
