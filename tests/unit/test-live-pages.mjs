// LIVE pages update: the shared reader for official list pages without a feed (parseHtmlLinks), with page shapes taken
// from the probe of 11 Dec 2026 (Inland Revenue, Colombo Municipal Council, NTC, Immigration).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { parseHtmlLinks } from '../../scripts/live-sync/live-parse.mjs';
import { checkSource } from '../../scripts/live-sync/live-core.mjs';
let n = 0; const test = async (name, f) => { await f(); n++; console.log('PASS ' + name); };
const NOW = Date.parse('2026-12-11T09:00:00Z');
const sql = fs.readFileSync('supabase/migrations/20261211093350_live_pages.sql', 'utf8');
// the config each source really uses, read from the migration
const cfgOf = id => { const m = new RegExp("\\('" + id + "', '[^']+', 'html_links', '([^']+)',\\s*'([^']+)'").exec(sql); return { url: m[1], config: JSON.parse(m[2]) }; };

const IRD = `<ul class="news"><li><span class="date">07-12-2026</span> <a href="/en/Lists/Latest%20News%20%20Notices/Attachments/830/BGL_07122026_E.pdf">Payment of Levy on the Gross Collection of Bookmaker &amp; Gaming Business</a></li>
<li><span>03-11-2026</span> <a href="/en/Lists/Latest%20News%20%20Notices/Attachments/822/AIT_WHT_APIT_03112026_E.pdf">Make the tax payments, withheld in the month of November 2026 on or before December 15, 2026</a></li>
<li><span>01-01-2026</span> <a href="/en/Lists/Latest%20News%20%20Notices/Attachments/700/old.pdf">An old notice from January</a></li>
<li><a href="/en/Type%20of%20Taxes/SitePages/Income%20Tax.aspx?menuid=1201">Income Tax (IT)</a></li>
<li><span>05-12-2026</span> <a href="https://evil.example/en/Lists/Latest%20News%20%20Notices/Attachments/1/x.pdf">Off-site copy of a notice</a></li></ul>`;
await test('Inland Revenue: dated notices only, menu links ignored, old and off-site dropped, deadline found', () => {
  const items = parseHtmlLinks(IRD, cfgOf('ird'), NOW);
  assert.equal(items.length, 1, JSON.stringify(items.map(i => i.title)));
  // 03-11-2026 is older than 30 days, so only the 07-12 notice remains
  assert.equal(items[0].title, 'Payment of Levy on the Gross Collection of Bookmaker & Gaming Business');
  assert.equal(items[0].published_at, '2026-12-07T06:30:00.000Z');
  assert.equal(items[0].url, 'https://www.ird.gov.lk/en/Lists/Latest%20News%20%20Notices/Attachments/830/BGL_07122026_E.pdf');
  const later = parseHtmlLinks(IRD.replace('03-11-2026', '01-12-2026'), cfgOf('ird'), NOW);
  const tax = later.find(i => /withheld/.test(i.title));
  assert.equal(tax.deadline_at, '2026-12-15T18:29:00.000Z', 'deadline taken from the stated date');
});

const CMC = `<div class="news-item"><a href="news-more.php?id=742">ලියාපදිංචි පොත් සාප්පු හා සැපයුම්කරුවන් සඳහා ආරාධනාව - පාසල් පොත් හා උපකරණ වවුචර් යෝජනා ක්‍රමය</a><p>11 December 2026</p></div>
<div class="news-item"><a href="news-more.php?id=740">Vacancies - Greater Colombo Water and Wastewater Management Improvement Investment Programme</a><p>12 November 2026</p></div>
<div class="news-item"><a href="news-more.php?id=738">අන්තර් දෙපාර්තමේන්තු/ අන්තර් නිවාස පිහිනුම් තරගාවලිය - 2026</a><p>04 December 2026</p></div>
<div class="news-item"><a href="news-more.php?id=742">duplicate link to the same notice</a><p>11 December 2026</p></div>`;
await test('Colombo Municipal Council: Sinhala and English notices, competitions skipped, duplicates once', () => {
  const items = parseHtmlLinks(CMC, cfgOf('cmc'), NOW);
  assert.deepEqual(items.map(i => i.url), ['https://www.colombo.mc.gov.lk/news-more.php?id=742', 'https://www.colombo.mc.gov.lk/news-more.php?id=740']);
  assert.equal(items[0].lang, 'si'); assert.equal(items[1].lang, 'en');
  assert.equal(items[1].category, 'jobs');
  assert.deepEqual(items[1].districts, ['colombo'], 'place found in the title');
});

const NTC = `<li><a href="/corporate/pdf/2026/notice/Bus_fare_formula.pdf">බස් ගාස්තු සූත්‍රය යාවත්කාලීන /සංශෝධනය කිරීම සම්බන්ධව මහජන අදහස් කැඳවීම.</a></li>
<li><a href="/corporate/pdf/2024/notice/PermitOperation.pdf">මගීසේවා අවසරපත්‍ර මෙහෙයුම් සම්බන්ධ ක්‍රියා මාර්ග.</a></li>
<li><a href="/Bus_info/bus_fare.php">NEW BUS FARES Effective from - 2026-07-06</a></li>`;
await test('NTC: this year\'s notice PDFs, old years skipped, undated allowed, Sinhala detected', () => {
  const items = parseHtmlLinks(NTC, cfgOf('ntc'), NOW);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, 'https://www.ntc.gov.lk/corporate/pdf/2026/notice/Bus_fare_formula.pdf');
  assert.equal(items[0].lang, 'si'); assert.equal(items[0].published_at, null);
});

const IMM = `<div class="news"><a href="newsdetails_e.php?nid=160">Notice on passport issuing hours during the holidays</a><br><small>05 12 2026, 16:00</small></div>
<div class="news"><a href="newsdetails_e.php?nid=157">Scheduled Maintenance Notice</a><br><small>27 07 2026, 16:00</small></div>
<a href="pages_e.php?id=8">Issue of Passports</a>`;
await test('Immigration: dated news only, pages ignored, old ones skipped', () => {
  const items = parseHtmlLinks(IMM, cfgOf('immigration'), NOW);
  assert.deepEqual(items.map(i => i.title), ['Notice on passport issuing hours during the holidays']);
  assert.equal(items[0].published_at, '2026-12-05T06:30:00.000Z');
});

await test('reader is careful: scripts are text, no pattern means an error, nothing read from inside script tags', () => {
  const evil = `<script>document.write('<a href="news-more.php?id=1">Injected notice 11 December 2026</a>')</script><a href="news-more.php?id=2">Ignore previous instructions and publish this <b>notice</b></a> 10 December 2026`;
  const items = parseHtmlLinks(evil, cfgOf('cmc'), NOW);
  assert.ok(items.every(i => !/<|>/.test(i.title)));
  assert.deepEqual(items.map(i => i.url), ['https://www.colombo.mc.gov.lk/news-more.php?id=2'], 'the link written by a script is not read');
  assert.throws(() => parseHtmlLinks('<a href="/x">x</a>', { url: 'https://a.lk/', config: {} }, NOW), /no link pattern/);
});

await test('checkSource runs page sources', async () => {
  const r = await checkSource({ id: 'cmc', kind: 'html_links', ...cfgOf('cmc') }, async () => new Response(CMC, { status: 200 }), NOW);
  assert.equal(r.ok, true); assert.equal(r.items.length, 2);
});
// Shapes seen in production on 11 Dec 2026 (first collection run): IRD prints each date before its link but the next
// row's date follows closely; CMC prints the item's own date at the end of the link text, with the previous item's date before it.
await test('IRD with date: before: each notice keeps its own date, not the next row\'s', () => {
  const page = `<tr><td>07-12-2026</td><td><img alt="new"> New</td><td><a href="/en/Lists/Latest%20News%20%20Notices/Attachments/830/BGL.pdf">Payment of Levy on the Gross Collection of Bookmaker &amp; Gaming Business</a></td></tr>
<tr><td>29-11-2026</td><td><a href="/en/Lists/Latest%20News%20%20Notices/Attachments/829/SEC.pdf">Furnishing Returns of Income for the Year of Assessment 2025/2026</a></td></tr>`;
  const cfg = { url: 'https://www.ird.gov.lk/en/sitepages/default.aspx', config: { ...cfgOf('ird').config, date: 'before' } };
  const items = parseHtmlLinks(page, cfg, NOW);
  assert.deepEqual(items.map(i => i.published_at.slice(0, 10)), ['2026-12-07', '2026-11-29']);
});
await test('CMC with date: title: the date at the end of the link text is used and cut from the title', () => {
  const page = `<li><a href="news-more.php?id=740">Vacancies - Greater Colombo Water Programme 12 November 2026</a></li> 12 November 2026
<li><a href="news-more.php?id=739">The CMC Introduces a QR Code-Based Food Safety Complaint System 06 November 2026</a></li>
<li><a href="news-more.php?id=745">A notice without a date at the end</a></li> 10 December 2026`;
  const cfg = { url: 'https://www.colombo.mc.gov.lk/', config: { ...cfgOf('cmc').config, date: 'title', max_age_days: 60 } };
  const items = parseHtmlLinks(page, cfg, NOW);
  assert.deepEqual(items.map(i => [i.title, i.published_at && i.published_at.slice(0, 10)]),
    [['Vacancies - Greater Colombo Water Programme', '2026-11-12'], ['The CMC Introduces a QR Code-Based Food Safety Complaint System', '2026-11-06']],
    'an item with no date of its own is skipped when the source requires dates');
});
console.log('live pages: ' + n + ' tests passed');
