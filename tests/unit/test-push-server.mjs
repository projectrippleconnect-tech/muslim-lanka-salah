// v53: Web Push on the server (pushEncrypt, vapidHeader, pushApi, pushDeliver in server/index.template.ts).
// The message is decrypted here exactly as a browser would (RFC 8291) and the VAPID signature is checked (RFC 8292).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { webcrypto as wc } from 'node:crypto';
let n = 0; const test = async (name, f) => { await f(); n++; console.log('PASS ' + name); };
const src = fs.readFileSync('server/index.template.ts', 'utf8');
const code = src.slice(src.indexOf('const PUSH_HOSTS='), src.indexOf('Deno.serve('));
// The fake database starts with no key pair: the server makes one and stores it (first write wins).
let dbKeys = null, dbUp = true;
const rpc = []; let rpcAnswer = {}; const sent = []; let pushStatus = () => 201;
const fakeFetch = async (url, init) => { sent.push({ url, init }); return { status: pushStatus(url), body: null }; };
const serviceRpc = async (fn, body) => { if (fn === 'push_keys') { if (!dbUp) throw Error('db down'); if (!dbKeys && body.p_public) dbKeys = { public: body.p_public, d: body.p_d }; return dbKeys; } rpc.push({ fn, body }); return typeof rpcAnswer[fn] === 'function' ? rpcAnswer[fn](body) : rpcAnswer[fn] ?? null; };
const send = (x, code = 200) => ({ status: code, body: x });
const mk = () => new Function('fetch', 'serviceRpc', 'send', 'crypto', 'btoa', 'atob', 'AbortSignal',
  code + '\nreturn { pushEncrypt, vapidHeader, pushApi, pushDeliver, pushSend, vapidSigner };')(
  fakeFetch, serviceRpc, send, wc, btoa, atob, { timeout: () => undefined });
let S = mk();
const b64 = b => Buffer.from(b).toString('base64url'), d64 = s => new Uint8Array(Buffer.from(s, 'base64url'));
const hmac = async (k, d) => new Uint8Array(await wc.subtle.sign('HMAC', await wc.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d));
const cat = (...a) => { const o = new Uint8Array(a.reduce((x, y) => x + y.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const te = s => new TextEncoder().encode(s);
async function browser() { const k = await wc.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']); const pub = new Uint8Array(await wc.subtle.exportKey('raw', k.publicKey)); const auth = wc.getRandomValues(new Uint8Array(16)); return { k, pub, auth, p256dh: b64(pub), authB64: b64(auth) }; }
async function decrypt(b, body) { // RFC 8291, as the browser does it
  const salt = body.slice(0, 16), rs = new DataView(body.buffer, body.byteOffset).getUint32(16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  assert.equal(rs, 4096); assert.equal(idlen, 65);
  const asKey = await wc.subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await wc.subtle.deriveBits({ name: 'ECDH', public: asKey }, b.k.privateKey, 256));
  const ikm = await hmac(await hmac(b.auth, shared), cat(te('WebPush: info\0'), b.pub, asPub, new Uint8Array([1])));
  const prk = await hmac(salt, ikm); const cek = (await hmac(prk, cat(te('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16); const nonce = (await hmac(prk, cat(te('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const pt = new Uint8Array(await wc.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await wc.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), ct));
  assert.equal(pt[pt.length - 1], 2); return new TextDecoder().decode(pt.slice(0, -1));
}
const req = (obj, raw) => ({ text: async () => raw ?? JSON.stringify(obj) });
const EP = 'https://fcm.googleapis.com/fcm/send/abc:123';

await test('encryption: a browser can decrypt the message (aes128gcm, RFC 8291)', async () => {
  const b = await browser(); const msg = JSON.stringify({ title: 'அஸர் நேரம்', body: 'x'.repeat(300) });
  const body = await S.pushEncrypt(te(msg), b.p256dh, b.authB64); assert.equal(await decrypt(b, body), msg);
  const body2 = await S.pushEncrypt(te(msg), b.p256dh, b.authB64); assert.notDeepEqual(body.slice(0, 16), body2.slice(0, 16));
});
await test('encryption refuses malformed keys', async () => { await assert.rejects(S.pushEncrypt(te('x'), 'AAAA', 'BBBB')); });
await test('VAPID: ES256 token for the push service, valid 12 hours, signed by the app key', async () => {
  const h = await S.vapidHeader(EP); const [, t, k] = h.match(/^vapid t=([^,]+), k=(.+)$/); assert.equal(k, dbKeys.public);
  const [hd, pl, sig] = t.split('.'); const claims = JSON.parse(Buffer.from(pl, 'base64url'));
  assert.deepEqual(JSON.parse(Buffer.from(hd, 'base64url')), { typ: 'JWT', alg: 'ES256' }); assert.equal(claims.aud, 'https://fcm.googleapis.com');
  assert.ok(Math.abs(claims.exp - (Date.now() / 1000 + 43200)) < 60); assert.match(claims.sub, /^https:\/\//);
  const key = await wc.subtle.importKey('raw', d64(dbKeys.public), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await wc.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, d64(sig), te(hd + '.' + pl)));
});
await test('key pair: made once, stored, then reused; a fresh server loads the same one', async () => {
  const v1 = await S.vapidSigner(); const raw = d64(dbKeys.public); assert.equal(raw.length, 65); assert.equal(raw[0], 4); assert.equal(dbKeys.d.length, 43); assert.equal(v1.pub, dbKeys.public);
  const saved = dbKeys.public; const S2 = mk(); assert.equal((await S2.vapidSigner()).pub, saved); assert.equal(dbKeys.public, saved);
  const [a, b] = await Promise.all([mk().vapidSigner(), mk().vapidSigner()]); assert.equal(a.pub, saved); assert.equal(b.pub, saved);
});
await test('send: right headers, and only to known push services', async () => {
  const b = await browser(); sent.length = 0;
  assert.equal(await S.pushSend({ endpoint: EP, p256dh: b.p256dh, auth: b.authB64 }, { title: 'A' }, { ttl: 900, urgency: 'high' }), 201);
  const h = sent[0].init.headers; assert.equal(h.ttl, '900'); assert.equal(h.urgency, 'high'); assert.equal(h['content-encoding'], 'aes128gcm'); assert.match(h.authorization, /^vapid t=/);
  assert.equal(await decrypt(b, sent[0].init.body), '{"title":"A"}');
  for (const bad of ['https://evil.example/push', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x']) assert.equal(await S.pushSend({ endpoint: bad, p256dh: b.p256dh, auth: b.authB64 }, {}), 400);
  assert.equal(sent.length, 1);
});
await test('subscribe: cleaned request to the database, test notification once per 30 s', async () => {
  const b = await browser(); rpc.length = 0; sent.length = 0; rpcAnswer = { push_subscribe: { ok: true, queued: 5 } };
  const body = { action: 'subscribe', subscription: { endpoint: EP, keys: { p256dh: b.p256dh, auth: b.authB64 } }, lang: 'ta', districts: Array(40).fill('colombo'), topics: ['jobs'], live: true, schedule: Array(200).fill({ at: 'x' }), test: true };
  const r = await S.pushApi(req(body)); assert.equal(r.status, 200); assert.equal(r.body.queued, 5); assert.equal(r.body.test, 201);
  const p = rpc[0].body.p; assert.equal(rpc[0].fn, 'push_subscribe'); assert.equal(p.lang, 'ta'); assert.equal(p.districts.length, 25); assert.equal(p.schedule.length, 150); assert.equal(p.live, true); assert.equal(p.auth, b.authB64);
  assert.match(await decrypt(b, sent[0].init.body), /முஸ்லிம் லங்கா/);
  const again = await S.pushApi(req(body)); assert.equal(again.body.test, 'wait'); assert.equal(sent.length, 1);
});
await test('subscribe refuses unknown push services, bad JSON and huge bodies', async () => {
  rpc.length = 0;
  assert.equal((await S.pushApi(req({ action: 'subscribe', subscription: { endpoint: 'https://evil.example/x', keys: {} } }))).status, 400);
  assert.equal((await S.pushApi(req(null, '{bad'))).status, 400);
  assert.equal((await S.pushApi(req(null, 'x'.repeat(70000)))).status, 413);
  assert.equal((await S.pushApi(req({ action: 'other', subscription: { endpoint: EP } }))).status, 400);
  assert.equal(rpc.length, 0);
});
await test('unsubscribe passes the address and key to the database', async () => {
  rpc.length = 0; const r = await S.pushApi(req({ action: 'unsubscribe', subscription: { endpoint: EP, keys: { auth: 'abc' } } }));
  assert.equal(r.status, 200); assert.deepEqual(rpc[0], { fn: 'push_unsubscribe', body: { p_endpoint: EP, p_auth: 'abc' } });
});
await test('deliver: sends what is due, reports each result, right lifetime and urgency', async () => {
  const b = await browser(); sent.length = 0; rpc.length = 0;
  const item = (id, kind, urgent, ep = EP) => ({ id, endpoint: ep, p256dh: b.p256dh, auth: b.authB64, kind, urgent, tag: 't' + id, title: 'T' + id, body: 'B', url: '/', lang: 'en' });
  rpcAnswer = { push_claim: [item(1, 'prayer', false), item(2, 'live', false, EP + 'gone'), item(3, 'live', true, EP + 'err'), item(4, 'deadline', false)] };
  pushStatus = u => u.endsWith('gone') ? 410 : u.endsWith('err') ? 500 : 201;
  const r = await S.pushDeliver(); assert.deepEqual(r, { claimed: 4, sent: 2, gone: 1, failed: 1 });
  const res = Object.fromEntries(rpc.filter(x => x.fn === 'push_result').map(x => [x.body.p_id, x.body.p_status])); assert.deepEqual(res, { 1: 201, 2: 410, 3: 500, 4: 201 });
  const hdr = Object.fromEntries(sent.map(s => [s.url, s.init.headers]));
  assert.equal(hdr[EP].ttl === '900' || hdr[EP].ttl === '43200', true); assert.equal(hdr[EP + 'err'].ttl, '3600'); assert.equal(hdr[EP + 'err'].urgency, 'high'); assert.equal(hdr[EP + 'gone'].ttl, '86400'); assert.equal(hdr[EP + 'gone'].urgency, 'normal');
  assert.deepEqual(await S.pushDeliver(), { skipped: true });
  pushStatus = () => 201;
});
await test('database unreachable: push is off, nothing is subscribed or sent', async () => {
  dbUp = false; S = mk(); rpc.length = 0; sent.length = 0;
  assert.equal(await S.vapidSigner(), null);
  const r = await S.pushApi(req({ action: 'subscribe', subscription: { endpoint: EP, keys: { p256dh: 'a', auth: 'b' } } })); assert.equal(r.status, 503);
  assert.deepEqual(await S.pushDeliver(), { off: true }); assert.equal(rpc.length, 0); assert.equal(sent.length, 0);
  dbUp = true; assert.ok(await S.vapidSigner(), 'recovers once the database is back');
});
await test('routes: push and push-send accept POST; worker v23 is what the server serves', async () => {
  assert.match(src, /\["lookup","nearby","facility-suggest","masjid-add","live-report","push","push-send","bc-report","bc-linkcheck"\]/);
  const a = 'if(u.searchParams.get("asset")==="sw"){return new Response(req.method==="HEAD"?null:'; const i = src.indexOf(a) + a.length, j = src.indexOf(', {headers:{"content-type":"application/javascript', i);
  assert.equal(JSON.parse(src.slice(i, j)), fs.readFileSync('app/service-worker/prayer-sw-v23.js', 'utf8'));
});
console.log('push server: ' + n + ' tests passed');
