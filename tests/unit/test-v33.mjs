// v33: Rijal Al-Fajr milestone line names "First Fajr" before anything is recorded. Static checks + the rule itself.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('app/snapshots/live-v33.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v33.mjs', 'utf8'), ts = fs.readFileSync(fs.existsSync('release/index-v33.ts') ? 'release/index-v33.ts' : 'release/index.ts', 'utf8');
const strip = s => s.replace(/const salahHtml=".*";\n/, '');

test('server byte-identical to v32 apart from the page', () => assert.equal(strip(ts), strip(fs.readFileSync('release/index-v32.ts', 'utf8'))));
test('only the milestone line, the restaurant directions/note and their strings changed from v32', () => {
  const v32 = fs.readFileSync('app/snapshots/live-v32.html', 'utf8');
  let back = html.replace("next===1?u('fjNextFirst'):", '').replace(/Object\.assign\(UI\.(en|ta|si),\{(fjNextFirst|dscStraight):"[^"]*"\}\);/g, '')
    .replace(/function hacDirUrl\(o,km\)\{[^\n]*\n/, '').replace("if(pos)box.append(safeElement('p','dsc-note',u('dscStraight')));", '')
    .replace(".dsc-note{font-size:11.5px;color:#6a7b70;margin:-2px 0 8px;line-height:1.4}", '')
    .replace("if(o.name||o.address)side.append(hacLink(u('dscDirections'),hacDirUrl(o,km),'dsc-dir'));", "if(o.lat!=null)side.append(hacLink(u('dscDirections'),navigateUrl(o.lat,o.lng,km),'dsc-dir'));");
  assert.equal(back, v32);
});
test('restaurant Directions use the outlet name and address, never its pin or the user location', () => {
  const src = mjs.match(/function hacDirUrl\(o,km\)\{[^\n]*/)[0];
  const hacDirUrl = vm.runInNewContext(src + ';hacDirUrl', { encodeURIComponent, Number });
  const url = hacDirUrl({ name: 'Caravan Fresh - Thihariya', address: 'NO 126 E, Kandy Road, Thihariya', lat: 7.252861, lng: 80.49737 }, 22);
  assert.equal(url, 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('Caravan Fresh - Thihariya, NO 126 E, Kandy Road, Thihariya, Sri Lanka') + '&travelmode=driving&dir_action=navigate');
  assert.ok(!url.includes('7.25') && !url.includes('80.49'));
  assert.ok(hacDirUrl({ name: 'X', address: '' }, 0.5).endsWith('&travelmode=walking&dir_action=navigate'));
  assert.ok(mjs.includes("function navigateUrl(lat,lon,km)"), 'mosque directions (OpenStreetMap pins) unchanged');
});
test('straight-line note in English, Tamil and Sinhala', () => {
  for (const s of ['{dscStraight:"Approximate straight-line distances.', '{dscStraight:"தோராயமான நேர்கோட்டுத் தூரங்கள்.', '{dscStraight:"ආසන්න සරල රේඛීය දුර.']) assert.ok(mjs.includes(s), s);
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
