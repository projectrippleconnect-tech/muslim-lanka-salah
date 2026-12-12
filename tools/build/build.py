#!/usr/bin/env python3
"""Build the release from source. This replaces the old patch-the-previous-release scripts (build-vNN.py).

Sources (edit these):
  app/src/page.html          page markup, with @@STYLES@@ and @@SCRIPT@@ where the stylesheet and script go
  app/src/styles.css         the stylesheet
  app/src/js/*.js            the app script, in the order listed in app/src/build.json ("js")
  server/index.template.ts   the Edge Function, with @@SALAH_HTML@@ (the page) and @@MOSQUE_SNAPSHOT@@
  data/acju/*.json, data/mosques/mosque-snapshot-v20.json, data/mosques/overture-mosques.json   bundled data, put in at the @@...@@ markers

Outputs (never edit by hand):
  release/index.ts                     the Edge Function that is deployed
  app/snapshots/live-vNN.html, .mjs    the page and its script, for reading and tests (NN = "version" in build.json)

Usage (from the repo root):
  python3 tools/build/build.py              build the current version
  python3 tools/build/build.py --check      fail if release/index.ts or the snapshots differ from the sources (CI runs this)
  python3 tools/build/build.py --release N  start version N: keep the current release as release/index-vOLD.ts
                                            (the rollback copy), set "version" to N, then build
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'app' / 'src'


def j(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))


def acju_packed():
    """ACJU monthly times as the app stores them: per month and zone, the source URL and HHMM x 6 per day."""
    cur = json.loads((ROOT / 'data/acju/acju-v20-current.json').read_text())
    out = {}
    for month, zones in cur.items():
        out[month] = {}
        for zone, z in zones.items():
            rows = z['rows']
            out[month][zone] = {'url': z['url'], 'packed': ''.join(t.replace(':', '') for d in sorted(rows, key=int) for t in rows[d])}
    return out


def overture_packed():
    """v60: extra mosques from Overture Places as [id, name, lat, lon, confidence] rows (see pipelines/mosques)."""
    d = json.loads((ROOT / 'data/mosques/overture-mosques.json').read_text())
    return {'as_of': d['as_of'], 'release': d['release'], 'license': d['license'],
            'items': [[m['id'], m['name'], m['lat'], m['lon'], m.get('conf')] for m in d['items']]}


def fill(text, values, where):
    for key, val in values.items():
        marker = '@@%s@@' % key
        n = text.count(marker)
        if n != 1:
            sys.exit('%s: expected %s once, found it %d times' % (where, marker, n))
        text = text.replace(marker, val)
    if '@@' in text:
        sys.exit('%s: unknown @@ marker left: %s' % (where, text[text.index('@@'):text.index('@@') + 40]))
    return text


def build():
    cfg = json.loads((SRC / 'build.json').read_text())
    snapshot = j(json.loads((ROOT / 'data/mosques/mosque-snapshot-v20.json').read_text()))
    data = {'ACJU_PACKED': j(acju_packed()),
            'ACJU_RAMADAN': j(json.loads((ROOT / 'data/acju/acju-v20-ramadan.json').read_text())),
            'MOSQUE_SNAPSHOT': snapshot,
            'OVERTURE_MOSQUES': j(overture_packed())}
    script = ''.join((SRC / 'js' / name).read_text() for name in cfg['js'])
    if not script.endswith('\n'):
        sys.exit('app/src/js: the last file must end with a newline')
    script = fill(script[:-1], data, 'app/src/js')
    page = fill((SRC / 'page.html').read_text(), {'STYLES': (SRC / 'styles.css').read_text(), 'SCRIPT': script}, 'app/src/page.html')
    server = fill((ROOT / 'server/index.template.ts').read_text(), {'SALAH_HTML': j(page), 'MOSQUE_SNAPSHOT': snapshot}, 'server/index.template.ts')
    return cfg['version'], {'release/index.ts': server,
                            'app/snapshots/live-v%d.html' % cfg['version']: page,
                            'app/snapshots/live-v%d.mjs' % cfg['version']: script}


def main(argv):
    if argv[:1] == ['--release']:
        new = int(argv[1])
        cfg_path = SRC / 'build.json'
        cfg = json.loads(cfg_path.read_text())
        old = cfg['version']
        if new <= old:
            sys.exit('--release: %d is not newer than the current version %d' % (new, old))
        keep = ROOT / ('release/index-v%d.ts' % old)
        if not keep.exists():
            keep.write_text((ROOT / 'release/index.ts').read_text())
            print('kept rollback copy', keep.relative_to(ROOT))
        cfg['version'] = new
        cfg_path.write_text(json.dumps(cfg, indent=2) + '\n')
        argv = []
    version, out = build()
    if argv[:1] == ['--check']:
        bad = [p for p, text in out.items() if not (ROOT / p).exists() or (ROOT / p).read_text() != text]
        if bad:
            sys.exit('Out of date with app/src, server/ and data/: %s. Run: python3 tools/build/build.py' % ', '.join(bad))
        print('v%d: release/index.ts and snapshots match the sources' % version)
        return
    for p, text in out.items():
        (ROOT / p).write_text(text)
    print('v%d written: release/index.ts %d, page %d, script %d' % (version, len(out['release/index.ts']),
          len(out['app/snapshots/live-v%d.html' % version]), len(out['app/snapshots/live-v%d.mjs' % version])))


if __name__ == '__main__':
    main(sys.argv[1:])
