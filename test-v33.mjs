// v33: Rijal Al-Fajr milestone line names "First Fajr" before anything is recorded. Static checks + the rule itself.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('live-v33.html', 'utf8'), mjs = fs.readFileSync('live-v33.mjs', 'utf8'), ts = fs.readFileSync('release/index.ts', 'utf8');
const strip = s => s.replace(/const salahHtml=".*";\n/, '');

test('server byte-identical to v32 apart from the page', () => assert.equal(strip(ts), strip(fs.readFileSync('release/index-v32.ts', 'utf8'))));
test('only the milestone line and its strings changed from v32', () => {
  const v32 = fs.readFileSync('live-v32.html', 'utf8');
  const back = html.replace("next===1?u('fjNextFirst'):", '').replace(/Object\.assign\(UI\.(en|ta|si),\{fjNextFirst:"[^"]*"\}\);/g, '');
  assert.equal(back, v32);
});
test('"Next: First Fajr" in English, Tamil and Sinhala', () => {
  for (const s of ['{fjNextFirst:"Next: First Fajr"}', '{fjNextFirst:"அடுத்தது: முதல் ஃபஜ்ர்"}', '{fjNextFirst:"ඊළඟ: පළමු ෆජ්ර්"}']) assert.ok(mjs.includes(s), s);
});
test('rule: 0 recorded → First Fajr; 1 → 7 days (6 to go); 365+ → all reached', () => {
  const UI = { fjNextFirst: 'Next: First Fajr', fjNext: 'Next: {n} days ({r} to go)', fjAllDone: 'All milestones reached.' };
  const line = vm.runInNewContext(`(total)=>{const u=k=>UI[k],fjFmt=(k,v)=>{let s=u(k);for(const [a,b] of Object.entries(v))s=s.split('{'+a+'}').join(String(b));return s};const FJ_MILES=[1,7,15,30,40,100,365],st={total};
    const next=FJ_MILES.find(n=>st.total<n);return next===1?u('fjNextFirst'):next?fjFmt('fjNext',{n:next,r:next-st.total}):u('fjAllDone')}`, { UI, Object, String });
  assert.equal(line(0), 'Next: First Fajr'); assert.equal(line(1), 'Next: 7 days (6 to go)'); assert.equal(line(29), 'Next: 30 days (1 to go)'); assert.equal(line(365), 'All milestones reached.');
  assert.ok(mjs.includes("const next=FJ_MILES.find(n=>st.total<n);box.append(row,safeElement('p','fjt-note',next===1?u('fjNextFirst'):next?fjFmt('fjNext',{n:next,r:next-st.total}):u('fjAllDone')));"));
});
console.log('TOTAL PASSED ' + n);
