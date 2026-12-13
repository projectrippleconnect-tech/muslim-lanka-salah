// v62: the server's ?api=identify route (identifyApi in server/index.template.ts) with the database and the AI gateway mocked.
// Checks validation, the stored answer first, the company guess from the barcode prefix, the label read, that a read is kept
// for everyone only when the barcode digits on the pack match, the daily cap, and that the photo is never stored.
import fs from 'node:fs';
import assert from 'node:assert/strict';
let n = 0; const test = async (name, f) => { await f(); n++; console.log('PASS ' + name); };
const src = fs.readFileSync('server/index.template.ts', 'utf8');
const code = src.slice(src.indexOf('// v62: identify a barcode'), src.indexOf('Deno.serve('));
assert.ok(code.length > 1000, 'identify block found');
const ean = b => { let s = 0; for (let i = 0; i < b.length; i++) s += Number(b[i]) * (i % 2 ? 3 : 1); return b + ((10 - s % 10) % 10); };
const CAN = '4796027481798';
let votes = [], voteCalls = [], lastUrl = '', lastAuth = '', table = {}, quotaOk = true, ai = null, aiCalls = [], puts = [], env = { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'srv', AI_GATEWAY_API_KEY: 'gw' };
const json = (o, ok = true, status = 200) => ({ ok, status, json: async () => o });
const fakeFetch = async (url, init = {}) => {
  url = String(url);
  if (url.startsWith('https://db.test/rest/v1/barcode_votes')) return json(votes.filter(v => url.includes('code=eq.' + v.code)));
  if (url === 'https://db.test/rest/v1/rpc/barcode_vote') { const b = JSON.parse(init.body); voteCalls.push(b); if (b.p_brand === 'Busy') return json({ code: '54000' }, false, 400); return json({ votes: 2, published: true }); }
  if (url.startsWith('https://db.test/rest/v1/barcode_products')) {
    const u = new URL(url); const eq = u.searchParams.get('code');
    if (eq.startsWith('eq.')) return json(table[eq.slice(3)] ? [table[eq.slice(3)]] : []);
    const p = eq.slice(5, -1); return json(Object.values(table).filter(r => r.code.startsWith(p)));
  }
  if (url === 'https://db.test/rest/v1/rpc/barcode_put') { const b = JSON.parse(init.body); puts.push(b); table[b.p_code] = { code: b.p_code, name: b.p_name, brand: b.p_brand, company: b.p_company, source: b.p_source }; return json({ saved: true }); }
  if (url === 'https://db.test/rest/v1/rpc/barcode_ai_quota') { assert.match(JSON.parse(init.body).p_device_hash, /^[0-9a-f]{64}$/); return json(quotaOk); }
  if (url === 'https://ai-gateway.vercel.sh/v1/chat/completions' || url === 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions') { lastUrl = url; aiCalls.push(JSON.parse(init.body)); lastAuth = init.headers.authorization; return ai ? json({ choices: [{ message: { content: ai } }] }) : json({}, false, 500); }
  throw Error('unexpected fetch ' + url);
};
const sent = []; const send = (x, status = 200) => ({ status, body: x });
const Deno = { env: { get: k => env[k] } };
const api = new Function('fetch', 'Deno', 'send', 'crypto', code + '\nreturn {identifyApi,idGuess,idKey};')(fakeFetch, Deno, send, globalThis.crypto);
const call = async (body, hdr = {}) => { const r = await api.identifyApi({ headers: { get: k => hdr[k] ?? null }, text: async () => typeof body === 'string' ? body : JSON.stringify(body) }); return r; };
const DEV = 'abcdefghijklmnopqrstuvwxyz012345';
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(2000);

await test('bad barcode and bad photo are refused', async () => {
  assert.equal((await call({ code: '4796027481797' })).status, 400);
  assert.equal((await call({ code: CAN, image: 'http://x/y.jpg', device: DEV })).status, 400);
  assert.equal((await call({ code: CAN, image: 'data:image/jpeg;base64,' + 'A'.repeat(70000), device: DEV })).status, 413);
  assert.equal((await call('{bad')).status, 400);
});
await test('unknown barcode without a photo: not found, no guess, no AI call', async () => {
  const r = await call({ code: CAN }); assert.deepEqual(r.body, { found: false, labels: true, guess: null, suggestion: null }); assert.equal(aiCalls.length, 0);
});
await test('company guess: one known barcode sharing 9+ digits', async () => {
  table[ean('479602748100')] = { code: ean('479602748100'), brand: 'Kik Cola', company: 'Ceylon Beverage Can (Pvt) Ltd', source: 'open_food_facts' };
  const r = await call({ code: CAN }); assert.equal(r.body.found, false);
  assert.deepEqual(r.body.guess, { company: 'Ceylon Beverage Can (Pvt) Ltd', brand: 'Kik Cola', known: 1, digits: 10 });
});
await test('company guess: 7 shared digits need three agreeing barcodes', async () => {
  table = {}; const near = ['479602711111', '479602722222'].map(ean);
  near.forEach(c => table[c] = { code: c, brand: 'A', company: 'Ceylon Beverage Can Pvt Ltd', source: 'label' });
  assert.equal((await call({ code: CAN })).body.guess, null, 'two are not enough');
  const third = ean('479602733333'); table[third] = { code: third, brand: 'B', company: 'CEYLON BEVERAGE CAN (PRIVATE) LIMITED', source: 'label' };
  const g = (await call({ code: CAN })).body.guess; assert.equal(g.known, 3); assert.equal(g.digits, 7); assert.equal(g.brand, '', 'brands differ, so no brand');
  const other = ean('479602744444'); table[other] = { code: other, brand: 'Z', company: 'Another Company', source: 'label' };
  assert.equal((await call({ code: CAN })).body.guess, null, 'a disagreeing company cancels the guess');
});
await test('company names match without Pvt / Ltd / Private / Limited', async () => {
  assert.equal(api.idKey('Ceylon Beverage Can (Pvt) Ltd'), api.idKey('CEYLON BEVERAGE CAN (PRIVATE) LIMITED'));
});
await test('a stored answer is returned first, without an AI call', async () => {
  table = { [CAN]: { code: CAN, name: 'Cola', brand: 'Kik', company: 'Ceylon Beverage Can', source: 'staff' } };
  const r = await call({ code: CAN, image: PHOTO, device: DEV });
  assert.deepEqual(r.body, { found: true, labels: true, item: { name: 'Cola', brand: 'Kik', company: 'Ceylon Beverage Can', source: 'staff' } }); assert.equal(aiCalls.length, 0);
});
await test('photo: the label is read and kept for everyone when the barcode digits match', async () => {
  table = {}; ai = JSON.stringify({ barcode_digits: '4 796027 481798', product_name: 'Cola 250ml', brand: 'Kik', company: 'Ceylon Beverage Can (Pvt) Ltd', website: 'www.example.lk' });
  const r = await call({ code: CAN, image: PHOTO, device: DEV });
  assert.equal(r.body.found, true); assert.equal(r.body.item.brand, 'Kik'); assert.equal(r.body.item.digits_match, true); assert.equal(r.body.item.shared, true);
  assert.deepEqual(puts.at(-1), { p_code: CAN, p_name: 'Cola 250ml', p_brand: 'Kik', p_company: 'Ceylon Beverage Can (Pvt) Ltd', p_source: 'label' });
  assert.equal(aiCalls.at(-1).model, 'google/gemini-2.5-flash-lite'); assert.equal(aiCalls.at(-1).messages[0].content[1].image_url.url, PHOTO);
  assert.ok(!JSON.stringify(puts).includes('base64'), 'the photo is never stored');
});
await test('photo of a different barcode: answer shown to this person only, not kept', async () => {
  table = {}; puts = []; ai = '```json\n{"barcode_digits":"8901234567890","brand":"Other","company":"Other Co"}\n```';
  const r = await call({ code: CAN, image: PHOTO, device: DEV });
  assert.equal(r.body.item.digits_match, false); assert.equal(r.body.item.shared, false); assert.equal(puts.length, 0);
});
await test('unclear photo: not found, nothing kept', async () => {
  ai = '{"barcode_digits":"","brand":"","company":""}'; const r = await call({ code: CAN, image: PHOTO, device: DEV });
  assert.deepEqual(r.body, { found: false, read: { unclear: true } }); assert.equal(puts.length, 0);
});
await test('text from the model is cleaned (no tags or control characters, length limits)', async () => {
  ai = JSON.stringify({ barcode_digits: CAN, brand: '<script>x</script>Kik\u0000', company: 'C'.repeat(500) });
  const r = await call({ code: CAN, image: PHOTO, device: DEV }); assert.equal(r.body.item.brand, 'script x /script Kik'); assert.equal(r.body.item.company.length, 200);
});
await test('daily cap reached: 429, no AI call', async () => {
  table = {}; quotaOk = false; const before = aiCalls.length; const r = await call({ code: CAN, image: PHOTO, device: DEV });
  assert.equal(r.status, 429); assert.equal(aiCalls.length, before); quotaOk = true;
});
await test('photo needs a device id', async () => { assert.equal((await call({ code: CAN, image: PHOTO })).status, 400); });
await test('AI gateway down or not configured: 503 with a clear message', async () => {
  ai = null; assert.equal((await call({ code: CAN, image: PHOTO, device: DEV })).status, 503);
  delete env.AI_GATEWAY_API_KEY; const r = await call({ code: CAN, image: PHOTO, device: DEV }); assert.equal(r.status, 503); assert.match(r.body.error, /not switched on/);
  env.AI_GATEWAY_API_KEY = 'gw';
});
await test('without a key, the Vercel OIDC token passed by the bridge is used for the AI call (and a bad one is ignored)', async () => {
  table = {}; delete env.AI_GATEWAY_API_KEY; ai = JSON.stringify({ barcode_digits: CAN, brand: 'Kik', company: 'C' });
  const tok = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2ln';
  const r = await call({ code: CAN, image: PHOTO, device: DEV }, { 'x-ml-ai-token': tok }); assert.equal(r.body.item.brand, 'Kik'); assert.equal(lastAuth, 'Bearer ' + tok);
  const r2 = await call({ code: '4796027481804', image: PHOTO, device: DEV }, { 'x-ml-ai-token': 'not a token' }); assert.equal(r2.status, 503);
  env.AI_GATEWAY_API_KEY = 'gw'; const r3 = await call({ code: '4796027481811', image: PHOTO, device: DEV }, { 'x-ml-ai-token': tok }); assert.equal(lastAuth, 'Bearer gw', 'a key wins when set');
});
await test('a Google AI Studio key (GEMINI_API_KEY) is used first, with Google\'s endpoint and model name', async () => {
  table = {}; env.GEMINI_API_KEY = 'gem'; ai = JSON.stringify({ barcode_digits: CAN, brand: 'Kik', company: 'C' });
  const r = await call({ code: CAN, image: PHOTO, device: DEV }, { 'x-ml-ai-token': 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2ln' });
  assert.equal(r.body.item.brand, 'Kik'); assert.equal(lastUrl, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  assert.equal(lastAuth, 'Bearer gem'); assert.equal(aiCalls.at(-1).model, 'gemini-2.5-flash-lite'); delete env.GEMINI_API_KEY;
});
await test('v62b: a typed brand is a vote (needs a device, no AI call); the daily limit says so', async () => {
  const before = aiCalls.length;
  const r = await call({ code: CAN, brand: '  Kik <b>Cola</b> ', company: 'Ceylon Beverage Can', device: DEV });
  assert.deepEqual(r.body, { saved: true, votes: 2, published: true }); assert.equal(aiCalls.length, before);
  assert.equal(voteCalls.at(-1).p_brand, 'Kik b Cola /b'); assert.equal(voteCalls.at(-1).p_code, CAN); assert.match(voteCalls.at(-1).p_device_hash, /^[0-9a-f]{64}$/);
  assert.equal((await call({ code: CAN, brand: 'Kik' })).status, 400, 'needs a device');
  assert.equal((await call({ code: CAN, brand: 'K', device: DEV })).status, 400, 'too short');
  assert.equal((await call({ code: CAN, brand: 'Busy', device: DEV })).status, 429);
});
await test('v62b: an unknown barcode with a vote from someone else comes back as a suggestion, with the count', async () => {
  table = {}; votes = [{ code: CAN, brand: 'Kik Cola', brand_key: 'kikcola', company: null }, { code: CAN, brand: 'KIK COLA', brand_key: 'kikcola', company: 'CBC' }, { code: CAN, brand: 'Other', brand_key: 'other', company: null }];
  const r = await call({ code: CAN }); assert.deepEqual(r.body.suggestion, { brand: 'Kik Cola', company: 'CBC', votes: 2 }); votes = [];
});
await test('v62b: "labels" is false without a Gemini or gateway key, so the app hides the photo button', async () => {
  delete env.AI_GATEWAY_API_KEY; assert.equal((await call({ code: CAN })).body.labels, false); env.AI_GATEWAY_API_KEY = 'gw';
});
await test('the route is POST-only, allowed past the write guard, and Open Food Facts hits are kept with the brand owner', async () => {
  assert.ok(src.includes('"bc-linkcheck","identify"].includes(u.searchParams.get("api"))'));
  assert.ok(src.includes('if(u.searchParams.get("api")==="identify"){if(req.method!=="POST")'));
  assert.ok(src.includes('code,product_name,brands,brand_owner,quantity') && src.includes('"open_food_facts");'));
});
console.log('v62 identify server: ' + n + ' tests passed');
