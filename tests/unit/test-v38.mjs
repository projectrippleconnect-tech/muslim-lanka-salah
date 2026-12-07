// v38: the language sheet applies the language on tap (no dropdown, no "Save language"). Static checks.
import fs from 'node:fs'; import assert from 'node:assert/strict';
let n = 0; const test = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('app/snapshots/live-v38.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v38.mjs', 'utf8'), ts = fs.readFileSync(fs.existsSync('release/index-v38.ts') ? 'release/index-v38.ts' : 'release/index.ts', 'utf8');
const v37 = fs.readFileSync('app/snapshots/live-v37.mjs', 'utf8');
const strip = s => s.replace(/const salahHtml=".*";\n/, '');

test('server byte-identical to v37 apart from the page', () => assert.equal(strip(ts), strip(fs.readFileSync('release/index-v37.ts', 'utf8'))));
test('page embedded in release/index.ts equals live-v38.html', () => assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html));
test('no dropdown and no Save language button any more', () => {
  assert.ok(!mjs.includes('langSelect') && !mjs.includes('saveLang') && !mjs.includes('Save language'));
});
test('three tap targets, each named in its own script, with English name and code', () => {
  const f = mjs.match(/function openLanguage\(\)\{[^\n]*/)[0];
  for (const s of ["['en','English','EN']", "['ta','தமிழ்','Tamil · TA']", "['si','සිංහල','Sinhala · SI']", 'role="radiogroup"', 'role="radio"', 'aria-checked'])
    assert.ok(f.includes(s), s);
  assert.ok(/onclick=\(\)=>\{state\.lang=b\.dataset\.lang;persist\(\);paint\(\);closeSheet\(\);\}/.test(f), 'tap saves, repaints and closes');
});
test('only openLanguage and its styles changed from v37', () => {
  const drop = s => s.replace(/function openLanguage\(\)\{[^\n]*/, '');
  assert.equal(drop(mjs), drop(v37));
  const css36 = fs.readFileSync('app/snapshots/live-v37.html', 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
  const css37 = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.ok(css37.startsWith(css36) && /^\.lang-options\{/.test(css37.slice(css36.length)));
});
test('header button still shows EN / TA / SI and opens the sheet', () => {
  assert.ok(mjs.includes("$('languageButton').textContent=state.lang.toUpperCase()") && mjs.includes("$('languageButton').onclick=openLanguage"));
});
console.log('TOTAL PASSED', n);
