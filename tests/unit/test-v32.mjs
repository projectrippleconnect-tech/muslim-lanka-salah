// v32: Rijal Al-Fajr tab + compact Today. Static checks on the built page and the release file.
import fs from 'node:fs'; import assert from 'node:assert/strict';
let n = 0; const test = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('app/snapshots/live-v32.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v32.mjs', 'utf8'), ts = fs.readFileSync(fs.existsSync('release/index-v32.ts') ? 'release/index-v32.ts' : 'release/index.ts', 'utf8');
const strip = s => s.replace(/const salahHtml=".*";\n/, '');

test('server is byte-identical to v31 apart from the embedded page', () => assert.equal(strip(ts), strip(fs.readFileSync('release/index-v31.ts', 'utf8'))));
test('bottom bar has four tabs in order: today, nearby, discover, fajr', () => {
  const nav = html.slice(html.indexOf('<nav class="bottom-nav"'), html.indexOf('</nav>'));
  assert.deepEqual([...nav.matchAll(/data-tab="([a-z]+)"/g)].map(m => m[1]), ['today', 'nearby', 'discover', 'fajr']);
});
test('the Fajr tab section exists once, with the Arabic title', () => {
  assert.equal(html.split('id="fajrTab"').length, 2); assert.ok(html.includes('id="fajrTabTitle" lang="ar" dir="rtl">رجال الفجر</h1>'));
});
test('the tracker renders in the tab, never in a sheet', () => {
  assert.ok(mjs.includes("function fjOpenTracker(){selectTab('fajr')}")); assert.ok(!/openSheet\(u\('fjTitle'\)/.test(mjs));
  assert.ok(mjs.includes("if(tab==='fajr')setTimeout(fjRenderTab,0);"));
});
test('owner switch also hides the tab button', () => assert.ok(mjs.includes("if(navb)navb.hidden=!on;")));
test('tab label in English, Tamil and Sinhala', () => { for (const x of ["{fjNav:'Fajr'}", "{fjNav:'ஃபஜ்ர்'}", "{fjNav:'ෆජ්ර්'}"]) assert.ok(mjs.includes(x), x); });
test('compact card rules and the short-screen rule are present; reduced motion respected', () => {
  for (const r of ['#todayTab .hero-qibla{display:none}', '#todayTab .countdown-wrap svg{display:none}', '@media(max-height:690px){#todayTab .hero{display:none}}', '@media(prefers-reduced-motion:reduce){.tab-view.active{animation:none}']) assert.ok(html.includes(r), r);
});
test('prayer-time markup itself is unchanged from v31 (only styling moved)', () => {
  const cut = s => { const t = s.slice(s.indexOf('id="todayTab"'), s.indexOf('id="nearbyTab"')); return t.slice(0, t.indexOf('<div class="fajr-card"')); };
  assert.equal(cut(html), cut(fs.readFileSync('app/snapshots/live-v31.html', 'utf8')));
});
test('privacy: still no network, analytics or console calls in the Rijal Al-Fajr code', () => {
  const code = mjs.slice(mjs.indexOf('// ---- v31/v32: Rijal Al-Fajr'), mjs.indexOf("document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));"));
  assert.ok(code.length > 5000); assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest|WebSocket|console\.|navigator\.share|postMessage/.test(code));
});
test('storage key and format unchanged (no migration needed)', () => assert.ok(mjs.includes("localStorage.getItem('ml.fajr.v1')") && mjs.includes('const o={v:2,days:{},ch:null,hide:false}')));
console.log('TOTAL PASSED ' + n);
