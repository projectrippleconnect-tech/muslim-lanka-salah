// v39: the Rijal Al-Fajr tab sits next to Today and is labelled "Rijal Al-Fajr" (EN/TA/SI). Nothing else changes.
import fs from 'node:fs'; import assert from 'node:assert/strict';
let n = 0; const test = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('app/snapshots/live-v39.html', 'utf8'), v38 = fs.readFileSync('app/snapshots/live-v38.html', 'utf8');
const ts = fs.readFileSync(fs.existsSync('release/index-v39.ts') ? 'release/index-v39.ts' : 'release/index.ts', 'utf8'), strip = s => s.replace(/const salahHtml=".*";\n/, '');
const tabs = h => [...h.match(/<nav class="bottom-nav"[\s\S]*?<\/nav>/)[0].matchAll(/data-tab="([a-z]+)"/g)].map(m => m[1]);
const navOf = h => h.match(/<nav class="bottom-nav"[\s\S]*?<\/nav>/)[0];

test('server byte-identical to v38 apart from the page', () => assert.equal(strip(ts), strip(fs.readFileSync('release/index-v38.ts', 'utf8'))));
test('page embedded in release/index.ts equals live-v39.html', () => assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html));
test('bottom bar order: Today, Rijal Al-Fajr, Nearby, Discover', () => {
  assert.deepEqual(tabs(v38), ['today', 'nearby', 'discover', 'fajr']);
  assert.deepEqual(tabs(html), ['today', 'fajr', 'nearby', 'discover']);
});
test('same four buttons, only moved (fajr button keeps icon, aria-label and owner switch hook)', () => {
  const btn = h => navOf(h).match(/<button class="nav-button" data-tab="fajr"[\s\S]*?<\/button>/)[0];
  assert.equal(btn(html).replace(' class="nav-fajr"', ''), btn(v38));
  assert.equal(navOf(html).replace(btn(html), '').replace(/\s/g, '').length, navOf(v38).replace(btn(v38), '').replace(/\s/g, '').length);
  assert.ok(html.includes(`querySelector('.nav-button[data-tab="fajr"]')`));
});
test('tab label is the full name in English, Tamil and Sinhala', () => {
  assert.ok(html.includes("fjNav:'Rijal Al-Fajr'") && html.includes("fjNav:'ரிஜாலுல் ஃபஜ்ர்'") && html.includes("fjNav:'රිජාලුල් ෆජ්ර්'"));
  assert.ok(!/fjNav:'Fajr'/.test(html));
});
test('nothing outside the nav, the label strings and one CSS rule changed', () => {
  const norm = h => h.replace(/<nav class="bottom-nav"[\s\S]*?<\/nav>/, '').replace(/fjNav:'[^']*'/g, '').replace(/\n?\.nav-button span\.nav-fajr\{[^}]*\}/, '').replace(/38/g, 'NN').replace(/39/g, 'NN');
  assert.equal(norm(html), norm(v38));
});
console.log(`v39: ${n} passed`);
