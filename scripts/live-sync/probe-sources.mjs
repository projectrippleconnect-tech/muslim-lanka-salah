#!/usr/bin/env node
// Muslim Lanka LIVE: check candidate official sources before any of them is registered (docs/LIVE-SOURCES.md).
// For each candidate in data/live-source-candidates.json: the home page (CMS, feed links), the WordPress REST API,
// the WordPress and Joomla RSS feeds, and any extra pages listed. Read-only GETs, one site at a time per worker,
// 20 s timeout, 2 MB cap. Nothing found here is trusted or followed: titles are reduced to plain text for the report.
//
//   node scripts/live-sync/probe-sources.mjs [--only id,id] [--out probe.json]
// Writes a JSON report and prints a Markdown table (also to $GITHUB_STEP_SUMMARY when set).
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { plain } from './live-parse.mjs';

const UA = 'MuslimLankaLIVE-probe/1 (+https://muslim-lanka-live.vercel.app; checks public announcement pages)';
const MAX = 2 * 1024 * 1024;
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const only = opt('--only')?.split(',');
const out = opt('--out') || 'live-probe.json';
const dump = args.includes('--dump');
const list = JSON.parse(readFileSync(new URL('../../data/live-source-candidates.json', import.meta.url))).candidates
  .filter(c => !only || only.includes(c.id));

async function get(url) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    let text = '';
    const reader = r.body?.getReader(), dec = new TextDecoder();
    let got = 0;
    if (reader) for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (got > MAX) { try { await reader.cancel(); } catch {} break; }
      text += dec.decode(value, { stream: true });
    }
    return { url, status: r.status, final: r.url, type: (r.headers.get('content-type') || '').split(';')[0], bytes: got, ms: Date.now() - t0, text };
  } catch (e) {
    return { url, status: 0, error: String(e?.cause?.code || e?.message || e).slice(0, 120), ms: Date.now() - t0, text: '' };
  }
}

function wpPosts(text) {
  try {
    const j = JSON.parse(text);
    if (j && !Array.isArray(j) && typeof j === 'object') return Object.keys(j).slice(0, 30).map(k => ({ date: 'type', title: k }));
    if (!Array.isArray(j)) return null;
    if (j.length && 'count' in j[0]) return j.filter(x => x.count).slice(0, 40).map(x => ({ date: 'cat ' + x.id + ' (' + x.count + ')', title: plain(x.name, 60) }));
    return j.slice(0, 3).map(p => ({ date: String(p.date_gmt || p.date || '').slice(0, 10), title: plain(p.title?.rendered ?? '', 90) }));
  } catch { return null; }
}
function rssItems(text) {
  if (!/<(rss|feed)\b/i.test(text)) return null;
  return [...text.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)].slice(0, 3).map(m => {
    const b = m[0];
    const title = plain((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(b)?.[1] || '').replace(/<!\[CDATA\[|\]\]>/g, ''), 90);
    const d = /<(pubDate|updated|published|dc:date)[^>]*>([\s\S]*?)<\/\1>/i.exec(b)?.[2] || '';
    const at = Date.parse(d.trim());
    return { date: Number.isFinite(at) ? new Date(at).toISOString().slice(0, 10) : '', title };
  });
}

// --dump: the links on an HTML page that look like announcements (text of 12+ characters), with any date near them.
function linkSamples(html, base) {
  const out = [], DATE = /(\d{4}[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}[-./ ]\d{1,2}[-./ ]\d{4}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Z][a-z]{2,8}\s+\d{4}|[A-Z][a-z]{2,8}\s+\d{1,2},?\s+\d{4})/;
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]{0,400}?)<\/a>/gi)) {
    const text = plain(m[2], 110);
    if (text.length < 12 || /^(home|contact|about|sitemap|login|read more|more)/i.test(text)) continue;
    const near = plain(html.slice(Math.max(0, m.index - 300), m.index + m[0].length + 300), 900);
    let href; try { href = new URL(m[1], base).href; } catch { continue; }
    const date = DATE.exec(near)?.[1] || '';
    if (!date && !/news|notice|announce|circular|gazette|vacanc|press|media|detail|nid=|[?&]id=\d|\/\d{4}\/\d{2}\//i.test(href)) continue;
    out.push({ text, href: href.slice(0, 140), date });
    if (out.length >= 25) break;
  }
  return out;
}

async function probe(c) {
  const origin = new URL(c.url).origin;
  const home = await get(c.url);
  const h = home.text;
  const finalOrigin = home.final ? new URL(home.final).origin : origin;
  const res = {
    id: c.id, name: c.name, group: c.group, category: c.category, scope: c.scope, url: c.url, registered: !!c.registered,
    home: { status: home.status, final: home.final, error: home.error, ms: home.ms, bytes: home.bytes },
    cms: /wp-content|wp-json/i.test(h) ? 'wordpress' : /joomla|\/media\/jui\/|option=com_/i.test(h) ? 'joomla' : /drupal/i.test(h) ? 'drupal' : (h ? 'other' : null),
    generator: plain(/<meta[^>]+name=["']generator["'][^>]+content=["']([^"']+)/i.exec(h)?.[1] || '', 60) || null,
    feedLinks: [...h.matchAll(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/gi)].map(m => /href=["']([^"']+)/i.exec(m[0])?.[1]).filter(Boolean).slice(0, 4),
    checks: [],
  };
  const tries = [
    ['wp-posts', finalOrigin + '/wp-json/wp/v2/posts?per_page=3&_fields=id,date_gmt,title,link'],
    ['wp-feed', finalOrigin + '/feed/'],
    ['joomla-rss', finalOrigin + '/index.php?format=feed&type=rss'],
    ...res.feedLinks.map(f => { try { return ['feed-link', new URL(f, finalOrigin).href]; } catch { return null; } }).filter(Boolean),
    ...(c.extra || []).map(u => ['extra', u]),
  ];
  for (const [kind, u] of tries) {
    const r = await get(u);
    const items = kind === 'wp-posts' || /wp-json/.test(u) ? wpPosts(r.text) : rssItems(r.text);
    if (dump && r.status === 200 && /html/.test(r.type)) res.samples = (res.samples || []).concat({ url: u, links: linkSamples(r.text, u) });
    res.checks.push({ kind, url: u, final: r.final, status: r.status, type: r.type, error: r.error, bytes: r.bytes,
      items: items || undefined,
      pdfLinks: r.type === 'text/html' ? (r.text.match(/href=["'][^"']+\.pdf["']/gi) || []).length : undefined });
  }
  const working = res.checks.filter(k => k.status === 200 && k.items && k.items.length);
  res.verdict = home.status === 0 ? 'unreachable'
    : working.some(k => k.kind === 'wp-posts' || /wp-json/.test(k.url)) ? 'wp-api'
    : working.length ? 'rss'
    : home.status === 200 ? 'html-only' : 'http-' + home.status;
  res.newest = working[0]?.items?.[0] || null;
  return res;
}

const results = [];
const queue = [...list];
await Promise.all(Array.from({ length: 6 }, async () => {
  while (queue.length) { const c = queue.shift(); results.push(await probe(c)); }
}));
results.sort((a, b) => list.findIndex(c => c.id === a.id) - list.findIndex(c => c.id === b.id));
writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), results }, null, 1));

const md = ['| id | group | home | cms | verdict | newest item |', '|---|---|---|---|---|---|',
  ...results.map(r => `| ${r.id} | ${r.group} | ${r.home.status || r.home.error} | ${r.cms || ''} | ${r.verdict} | ${r.newest ? r.newest.date + ' ' + r.newest.title.replace(/\|/g, '/') : ''} |`)].join('\n');
const tally = Object.entries(results.reduce((a, r) => (a[r.verdict] = (a[r.verdict] || 0) + 1, a), {})).map(([k, v]) => k + ' ' + v).join(', ');
const detail = results.filter(r => r.checks.some(k => k.status === 200 && ((k.items && k.items.length) || k.pdfLinks))).map(r =>
  '== ' + r.id + ' ' + r.verdict + ' ' + (r.home.final || '') + (r.feedLinks.length ? ' feeds: ' + r.feedLinks.join(' ') : '') + '\n' +
  r.checks.filter(k => k.status === 200 && ((k.items && k.items.length) || k.pdfLinks)).map(k => '   ' + k.kind + ' ' + k.url.slice(0, 110) + (k.final && k.final !== k.url ? ' -> ' + k.final.slice(0, 110) : '') + (k.pdfLinks ? ' pdf-links ' + k.pdfLinks : '') + '\n' +
    (k.items || []).map(i => '      ' + i.date + ' ' + i.title).join('\n')).join('\n')).join('\n');
console.log(md + '\n\n' + tally + '\n\nDETAIL\n' + detail);
if (dump) for (const r of results) for (const sm of r.samples || []) {
  console.log('\nDUMP ' + r.id + ' ' + sm.url);
  for (const l of sm.links) console.log('   ' + (l.date || '-').padEnd(12) + ' ' + l.text + '  <' + l.href + '>');
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## LIVE source probe\n\n' + tally + '\n\n' + md + '\n');
