// tools/build/build.py: the release is built from app/src, server/ and data/, and drift is caught.
// Runs the build in a temporary copy so the repo is never changed.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('PASS', name); };
const cfg = JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')), v = cfg.version;

function copy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ml-build-'));
  for (const p of ['tools/build/build.py', 'app/src', 'server', 'data/acju', 'data/mosques', 'release/index.ts',
                   `app/snapshots/live-v${v}.html`, `app/snapshots/live-v${v}.mjs`]) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.cpSync(p, path.join(dir, p), { recursive: true });
  }
  return dir;
}
const build = (dir, ...args) => spawnSync('python3', [path.join(dir, 'tools/build/build.py'), ...args], { encoding: 'utf8' });

test('the repo is in step: release/index.ts and the newest snapshots are exactly what the sources build', () => {
  const r = build(process.cwd(), '--check'); assert.equal(r.status, 0, r.stderr);
});
test('the script parts are listed once each and all exist', () => {
  assert.equal(new Set(cfg.js).size, cfg.js.length);
  const files = fs.readdirSync('app/src/js').filter(f => f.endsWith('.js')).sort();
  assert.deepEqual([...cfg.js].sort(), files, 'every file in app/src/js must be listed in build.json, and nothing else');
});
test('bundled data comes from data/, not from copies in the source', () => {
  const src = cfg.js.map(f => fs.readFileSync(path.join('app/src/js', f), 'utf8')).join('') + fs.readFileSync('server/index.template.ts', 'utf8');
  assert.ok(!src.includes('"source_snapshot"') && !src.includes('Ramadaan-1448'), 'mosque or Ramadan data pasted into the source');
  for (const m of ['@@ACJU_PACKED@@', '@@ACJU_RAMADAN@@', '@@MOSQUE_SNAPSHOT@@']) assert.ok(src.includes(m), m);
});
test('a source change without a rebuild is caught, and a rebuild fixes it', () => {
  const dir = copy(), css = path.join(dir, 'app/src/styles.css');
  fs.appendFileSync(css, '.x{}');
  const r = build(dir, '--check');
  assert.notEqual(r.status, 0); assert.match(r.stderr, /Out of date/);
  assert.equal(build(dir).status, 0); assert.equal(build(dir, '--check').status, 0);
  assert.ok(fs.readFileSync(path.join(dir, 'release/index.ts'), 'utf8').includes('.x{}'));
});
test('a data change flows into the release (mosque snapshot in page and server)', () => {
  const dir = copy(), f = path.join(dir, 'data/mosques/mosque-snapshot-v20.json');
  const d = JSON.parse(fs.readFileSync(f, 'utf8')); d.items[0].name = 'Test Masjid Name'; fs.writeFileSync(f, JSON.stringify(d));
  assert.equal(build(dir).status, 0);
  const ts = fs.readFileSync(path.join(dir, 'release/index.ts'), 'utf8');
  assert.equal(ts.split('Test Masjid Name').length - 1, 2);
});
test('a missing or doubled marker stops the build', () => {
  const dir = copy(), p = path.join(dir, 'app/src/page.html'), page = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, page.replace('@@SCRIPT@@', ''));
  let r = build(dir); assert.notEqual(r.status, 0); assert.match(r.stderr, /@@SCRIPT@@ once, found it 0/);
  fs.writeFileSync(p, page + '@@STYLES@@');
  r = build(dir); assert.notEqual(r.status, 0); assert.match(r.stderr, /@@STYLES@@ once, found it 2/);
});
test('--release N keeps the old release as the rollback copy and writes vN snapshots', () => {
  const dir = copy(), before = fs.readFileSync(path.join(dir, 'release/index.ts'), 'utf8');
  const r = build(dir, '--release', String(v + 1)); assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.readFileSync(path.join(dir, `release/index-v${v}.ts`), 'utf8'), before);
  assert.ok(fs.existsSync(path.join(dir, `app/snapshots/live-v${v + 1}.html`)));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'app/src/build.json'), 'utf8')).version, v + 1);
  assert.notEqual(build(dir, '--release', String(v)).status, 0, 'going backwards is refused');
});
console.log('TOTAL PASSED', passed);
