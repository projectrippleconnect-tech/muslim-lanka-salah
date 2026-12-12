// v52: the server's ?api=quran route (quranApi in server/index.template.ts) with the Quran source mocked. Checks input
// validation, that text is passed on unchanged from the source, the translation chosen by language, and the day cache.
import fs from 'node:fs';
import assert from 'node:assert/strict';
let n = 0; const test = async (name, f) => { await f(); n++; console.log('PASS ' + name); };
const src = fs.readFileSync('server/index.template.ts', 'utf8');
const code = src.slice(src.indexOf('const QURAN_TR='), src.indexOf('Deno.serve('));
const calls = []; let qcomBroken = false, fontOk = true;
const fontBytes = new Uint8Array(60000); fontBytes.set([0, 1, 0, 0]);
// Al-Faatiha as Quran.com gives it: KFGQPC pause code points (U+FDAB, U+FDA0, U+FD7F, U+FD92) and the standard Unicode signs.
const FATIHA = [
  ['بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ ١', 'بِسۡمِ اللهِ الرَّحۡمٰنِ الرَّحِيۡمِ'],
  ['اَلْحَمْدُ لِلّٰهِ رَبِّ الْعٰلَمِيْنَ ٢\uFDAB', 'اَلۡحَمۡدُ لِلّٰهِ رَبِّ الۡعٰلَمِيۡنَۙ\u200F'],
  ['الرَّحْمٰنِ الرَّحِيْمِ ٣\uFDAB', 'الرَّحۡمٰنِ الرَّحِيۡمِۙ\u200F'],
  ['مٰلِكِ يَوْمِ الدِّيْنِ ٤\uFDA0', 'مٰلِكِ يَوۡمِ الدِّيۡنِؕ\u200F'],
  ['اِيَّاكَ نَعْبُدُ وَاِيَّاكَ نَسْتَعِيْنُ ٥\uFDA0', 'اِيَّاكَ نَعۡبُدُ وَاِيَّاكَ نَسۡتَعِيۡنُؕ\u200F'],
  ['اِهْدِنَا الصِّرَاطَ الْمُسْتَقِيْمَ ٦\uFDAB', 'اِهۡدِنَا الصِّرَاطَ الۡمُسۡتَقِيۡمَۙ\u200F'],
  ['صِرَاطَ الَّذِيْنَ اَنْعَمْتَ عَلَيْهِمْ\uFD7F غَيْرِ الْمَغْضُوْبِ عَلَيْهِمْ وَلَا الضَّآلِّيْنَ ٧\uFD92', 'صِرَاطَ الَّذِيۡنَ اَنۡعَمۡتَ عَلَيۡهِمۡ ۙ\u200F غَيۡرِ الۡمَغۡضُوۡبِ عَلَيۡهِمۡ وَلَا الضَّآلِّيۡنَ\u200F'],
].map(([q, s], i) => ({ verse_key: '1:' + (i + 1), text_qpc_nastaleeq_hafs: q, text_indopak: s }));
// quran.com: chapter pages of 50 verses with text_qpc_nastaleeq_hafs, and single verses by key.
const qcom = path => { let data;
  const m = path.match(/^verses\/by_chapter\/(\d+)\?fields=text_qpc_nastaleeq_hafs,text_indopak&per_page=50&page=(\d+)$/), k = path.match(/^verses\/by_key\/(\d+:\d+)\?fields=text_qpc_nastaleeq_hafs,text_indopak$/);
  if (m && m[1] === '1') return { ok: true, status: 200, json: async () => ({ verses: m[2] === '1' ? FATIHA : [] }) };
  if (m) { const n = +m[1], page = +m[2], total = n === 2 ? 120 : 2; const from = (page - 1) * 50 + 1, to = Math.min(total, page * 50);
    data = { verses: from > total ? [] : Array.from({ length: to - from + 1 }, (_, i) => ({ verse_key: n + ':' + (from + i), text_qpc_nastaleeq_hafs: qcomBroken && from + i === 2 ? '' : 'IP ' + n + ':' + (from + i) })) }; }
  else if (k) data = { verse: { verse_key: k[1], text_qpc_nastaleeq_hafs: 'IP ' + k[1] } };
  else return { ok: false, status: 404, json: async () => ({}) };
  return { ok: true, status: 200, json: async () => data }; }; let busy = 0, peak = 0, refuseNext = 0;
const ed = (id) => ({ identifier: id });
const fakeFetch = async (url) => {
  calls.push(url);
  if (url.startsWith('https://api.quran.com/api/v4/')) return qcom(url.slice(29));
  if (url.startsWith('https://static-cdn.tarteel.ai/')) return { ok: fontOk, status: fontOk ? 200 : 404, arrayBuffer: async () => fontBytes.buffer }; if (refuseNext > 0) { refuseNext--; return { ok: false, status: 429, json: async () => ({}) }; }
  busy++; peak = Math.max(peak, busy); await new Promise(r => setTimeout(r, 2)); busy--; const path = url.replace('https://api.alquran.cloud/v1/', '');
  let data;
  if (path === 'surah') data = Array.from({ length: 114 }, (_, i) => ({ number: i + 1, name: 'س' + (i + 1), englishName: 'S' + (i + 1), englishNameTranslation: 'M' + (i + 1), numberOfAyahs: 7, revelationType: i % 2 ? 'Medinan' : 'Meccan' }));
  else if (path.startsWith('surah/')) { const [, num, , eds] = path.split('/'); const [a, t] = eds.split(',');
    data = [ed(a), ed(t)].map(e => ({ number: Number(num), name: 'NAME', englishName: 'EN', englishNameTranslation: 'MEAN', edition: e, ayahs: (Number(num) === 1 ? [1, 2, 3, 4, 5, 6, 7] : [1, 2]).map(k => ({ number: 100 + k, numberInSurah: k, text: e.identifier + ' text ' + k + ' <b>' })) })); }
  else if (path.startsWith('ayah/')) { const ref = path.split('/')[1]; const eds = path.split('/editions/')[1].split(',');
    data = eds.map(e => ({ number: 208, numberInSurah: Number(ref.split(':')[1]), surah: { number: Number(ref.split(':')[0]), englishName: 'Al-Baqara' }, edition: ed(e), text: e + ' ' + ref })); }
  else return { ok: false, status: 404, json: async () => ({}) };
  return { ok: true, status: 200, json: async () => ({ code: 200, status: 'OK', data }) };
};
const fastTimers = (f) => setTimeout(f, 0);
const { quranApi, quranCache, nastaleeqFontBytes } = new Function('fetch', 'AbortSignal', 'setTimeout', code + '\nreturn { quranApi, quranCache, nastaleeqFontBytes };')(fakeFetch, { timeout: () => undefined }, fastTimers);
const U = q => new URL('https://x/?api=quran&' + q);

await test('surah list: 114 surahs with names and ayah counts', async () => {
  const r = await quranApi(U('list=1')); assert.equal(r.surahs.length, 114); assert.deepEqual(r.surahs[1], { n: 2, ar: 'س2', en: 'S2', meaning: 'M2', ayahs: 7, type: 'Medinan' }); assert.match(r.source, /AlQuran Cloud/);
});
await test('surah: Arabic Uthmani plus the translation for the language, text unchanged', async () => {
  const r = await quranApi(U('surah=2&lang=ta')); assert.ok(calls.at(-1).endsWith('surah/2/editions/quran-uthmani,ta.tamil'));
  assert.equal(r.ayahs.length, 2); assert.deepEqual(r.ayahs[0], { k: 1, g: 101, ar: 'quran-uthmani text 1 <b>', tr: 'ta.tamil text 1 <b>' }); assert.equal(r.translation, 'Jan Trust Foundation');
});
await test('Sinhala and English translations, and unknown language falls back to English', async () => {
  await quranApi(U('surah=3&lang=si')); assert.ok(calls.at(-1).endsWith('quran-uthmani,si.naseemismail'));
  await quranApi(U('surah=4&lang=xx')); assert.ok(calls.at(-1).endsWith('quran-uthmani,en.sahih'));
});
await test('verse list for duas and the guide', async () => {
  const r = await quranApi(U('ayahs=2:201,3:8&lang=en')); assert.equal(r.ayahs.length, 2); assert.equal(r.ayahs[0].ref, '2:201'); assert.equal(r.ayahs[0].ar, 'quran-uthmani 2:201'); assert.equal(r.ayahs[1].tr, 'en.sahih 3:8');
});
await test('bad input is refused without calling the source', async () => {
  const before = calls.length;
  for (const q of ['surah=0', 'surah=115', 'surah=2x', 'surah=-1', 'ayahs=2:0', 'ayahs=115:1', 'ayahs=2:201;drop', 'ayahs=' + Array(61).fill('1:1').join(','), 'nothing=1']) assert.equal(await quranApi(U(q)), null, q);
  assert.equal(calls.length, before);
});
await test('answers are cached for a day', async () => {
  const before = calls.length; await quranApi(U('surah=2&lang=ta')); assert.equal(calls.length, before);
  for (const v of quranCache.values()) v.at -= 86400001; await quranApi(U('surah=2&lang=ta')); assert.equal(calls.length, before + 1);
});
await test('every dua and guide reference in the app is valid and within the 60-verse limit', async () => {
  const app = fs.readFileSync('app/src/js/13-tools.js', 'utf8');
  const duas = app.slice(app.indexOf('const DUAS='), app.indexOf('const DUA_CATS=')); const refs = duas.match(/'\d+:\d+'/g).map(x => x.slice(1, -1));
  assert.ok(refs.length >= 40 && refs.length <= 60, refs.length); assert.equal(new Set(refs).size, refs.length);
  for (const r of refs) assert.ok(/^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(r) && Number(r.split(':')[0]) <= 114, r);
  const r = await quranApi(U('ayahs=' + refs.join(','))); assert.equal(r.ayahs.length, refs.length);
});
await test('never more than 4 requests to the source at once (it refuses bursts)', async () => {
  quranCache.clear(); peak = 0; const refs = Array.from({ length: 50 }, (_, i) => '2:' + (i + 1));
  const r = await quranApi(U('ayahs=' + refs.join(','))); assert.equal(r.ayahs.length, 50); assert.equal(r.ayahs[49].ref, '2:50'); assert.ok(peak <= 4 && peak >= 2, peak);
});
await test('a "too many requests" answer is retried', async () => {
  quranCache.clear(); refuseNext = 2; const r = await quranApi(U('ayahs=3:8')); assert.equal(r.ayahs[0].ref, '3:8');
  quranCache.clear(); refuseNext = 9; await assert.rejects(quranApi(U('ayahs=3:9')));
  refuseNext = 0;
});
await test('Indo-Pak: Arabic from the King Fahd Nastaleeq text, translation unchanged', async () => {
  quranCache.clear(); const r = await quranApi(U('surah=4&lang=ta&script=indopak'));
  assert.equal(r.script, 'indopak'); assert.match(r.arabic, /Nastaleeq/); assert.deepEqual(r.ayahs.map(a => a.ar), ['IP 4:1', 'IP 4:2']); assert.equal(r.ayahs[0].tr, 'ta.tamil text 1 <b>');
  assert.ok(calls.some(c => c.includes('api.quran.com/api/v4/verses/by_chapter/4?fields=text_qpc_nastaleeq_hafs,text_indopak&per_page=50&page=1')));
});
await test('v55: KFGQPC pause code points become standard Unicode pause signs, on the last word before the ayah number', async () => {
  quranCache.clear(); const r = await quranApi(U('surah=1&script=indopak')); const ar = r.ayahs.map(a => a.ar);
  assert.equal(ar[1], 'اَلْحَمْدُ لِلّٰهِ رَبِّ الْعٰلَمِيْنَۙ ٢'); assert.equal(ar[3], 'مٰلِكِ يَوْمِ الدِّيْنِؕ ٤'); assert.equal(ar[0], 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ ١');
  assert.match(ar[6], /عَلَيْهِمْۙ غَيْرِ/); assert.ok(ar[6].endsWith('الضَّآلِّيْنَ ٧'), 'a code point with no clear match (the ruku sign) is dropped');
  assert.ok(ar.every(t => !/[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(t)), 'no presentation-form code point is left');
});
await test('Indo-Pak: verses for duas by reference', async () => {
  const r = await quranApi(U('ayahs=2:201,3:8&script=indopak')); assert.deepEqual(r.ayahs.map(a => a.ar), ['IP 2:201', 'IP 3:8']); assert.equal(r.ayahs[1].tr, 'en.sahih 3:8');
});
await test('Indo-Pak: a missing verse fails the request instead of showing a gap', async () => {
  quranCache.clear(); qcomBroken = true; await assert.rejects(quranApi(U('surah=5&script=indopak'))); qcomBroken = false;
});
await test('without script=indopak the Uthmani text is used (no quran.com call)', async () => {
  quranCache.clear(); const before = calls.filter(c => c.includes('quran.com')).length; const r = await quranApi(U('surah=6'));
  assert.equal(r.script, 'uthmani'); assert.equal(r.ayahs[0].ar, 'quran-uthmani text 1 <b>'); assert.equal(calls.filter(c => c.includes('quran.com')).length, before);
});
await test('Nastaleeq font: fetched once, checked to be a font, then served from memory', async () => {
  const b = await nastaleeqFontBytes(); assert.equal(b.length, 60000); const n = calls.length; await nastaleeqFontBytes(); assert.equal(calls.length, n);
  assert.match(src, /"content-type":"font\/ttf","cache-control":"public,max-age=31536000,immutable"/);
});
await test('page policy: fonts only from the app; recitation and adhan audio hosts allowed', async () => {
  assert.match(src, /media-src 'self' blob: https:\/\/cdn\.islamic\.network https:\/\/cdn\.aladhan\.com; font-src 'self'/);
});
await test('recitation audio host allowed by the page policy', async () => assert.match(src, /media-src 'self' blob: https:\/\/cdn\.islamic\.network/));
console.log('quran server: ' + n + ' tests passed');
