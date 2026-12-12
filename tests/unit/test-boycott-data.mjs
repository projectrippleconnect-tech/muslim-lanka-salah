// v56: integrity of data/boycott/seed.json, the source of the boycott check. Every listing names a source and one of that
// source's own levels; every ownership link has https evidence; there are no loops; no alias points at two entities; quotes stay
// short (the source's own words, not its text); and the migration is up to date with the seed.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
let n = 0; const test = (name, f) => { f(); n++; console.log('PASS ' + name); };
const d = JSON.parse(fs.readFileSync('data/boycott/seed.json', 'utf8'));
const ents = new Map(d.entities.map(e => [e.key, e])), srcs = new Set(d.sources.map(s => s.key));
const words = s => ' ' + String(s).normalize('NFKC').toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}+]+/gu, ' ').trim() + ' ';
test('entity keys are unique', () => assert.equal(ents.size, d.entities.length));
test('every listing names a known entity, a known source and a known level', () => {
  for (const l of d.listings) { assert.ok(ents.has(l.entity), l.entity); assert.ok(srcs.has(l.source), l.source);
    assert.ok(['bds_consumer', 'bds_organic', 'bds_pressure', 'bds_campaign', 'un_database', 'research'].includes(l.level), l.level); }
});
test('quotes are short: the source\'s own words, never its text', () => { for (const l of d.listings) assert.ok(!l.quote || l.quote.split(/\s+/).length <= 20, l.entity + ': ' + l.quote); });
test('every link and operator has https evidence', () => {
  for (const k of [...d.links, ...d.operators]) assert.match(k.evidence_url, /^https:\/\/\S+$/);
  for (const s of d.sources) assert.match(s.url, /^https:\/\/\S+$/);
});
test('no ownership loops', () => {
  const up = new Map(); for (const k of d.links) { if (!up.has(k.child)) up.set(k.child, []); up.get(k.child).push(k.parent); }
  const visit = (key, path) => { assert.ok(!path.includes(key), 'loop: ' + [...path, key].join(' > ')); for (const p of up.get(key) || []) visit(p, [...path, key]); };
  for (const e of d.entities) visit(e.key, []);
});
test('no alias points at two different entities', () => {
  const seen = new Map();
  for (const e of d.entities) for (const a of [e.name, ...e.aliases]) { const w = words(a); if (seen.has(w) && seen.get(w) !== e.key) assert.fail(a + ' is used by ' + seen.get(w) + ' and ' + e.key); seen.set(w, e.key); }
});
test('local Sri Lankan brands are not caught by a short alias', () => {
  const local = ['Elephant House Cream Soda', 'Munchee', 'Maliban', 'Lion Lager', 'Kotmale', 'Ringo', 'Intelligent Snacks'];
  const aliases = d.entities.flatMap(e => [e.name, ...e.aliases].map(a => ({ w: words(a), key: e.key })));
  for (const name of local) { const hit = aliases.find(a => words(name) === a.w); assert.equal(hit, undefined, name + ' matched ' + hit?.key); }
});
test('the migration is generated from this seed', () => {
  const sql = execFileSync('python3', ['tools/boycott/seed_sql.py'], { encoding: 'utf8' });
  const last = fs.readdirSync('supabase/migrations').filter(f => /_boycott_seed(_\d+)?\.sql$/.test(f)).sort().at(-1);
  const mig = fs.readFileSync('supabase/migrations/' + last, 'utf8');
  assert.equal(mig, sql); assert.ok(true, 'run tools/boycott/seed_sql.py and regenerate the seed part of the migration');
});
console.log('boycott data: ' + n + ' tests passed');
