// Muslim Lanka LIVE collector: one careful HTTPS fetch per due source, then the matching parser.
// Only https on the source's own host; redirects followed only on that host (at most 2); 2 MB cap; 20 s timeout;
// ETag / Last-Modified sent so an unchanged page costs one small 304.
import { parseWpPosts, wpQuery, parseDmcReports, parseRss, parseHtmlLinks } from './live-parse.mjs';

export const UA = 'MuslimLankaLIVE/1 (+https://muslim-lanka-live.vercel.app)';
export const MAX_BYTES = 2 * 1024 * 1024;

// The same site: the same host, or that host with or without a leading "www." (sites redirect between the two).
export const sameSite = (a, b) => a === b || a.replace(/^www\./, '') === b.replace(/^www\./, '');
export async function safeFetch(url, source, fetchImpl, { accept = '*/*', timeout = 20000 } = {}) {
  const host = new URL(source.url).hostname;
  let target = new URL(url);
  for (let hop = 0; hop < 3; hop++) {
    if (target.protocol !== 'https:' || !sameSite(target.hostname, host)) throw Error('refused: off-site address');
    const headers = { 'user-agent': UA, accept };
    if (source.etag) headers['if-none-match'] = source.etag;
    if (source.last_modified) headers['if-modified-since'] = source.last_modified;
    const r = await fetchImpl(target.href, { headers, redirect: 'manual', signal: AbortSignal.timeout(timeout) });
    if (r.status >= 300 && r.status < 400 && r.status !== 304) {
      const loc = r.headers.get('location');
      if (!loc) throw Error('redirect without address');
      target = new URL(loc, target);
      continue;
    }
    if (r.status === 304) return { status: 304, headers: r.headers, text: '' };
    if (!r.ok) throw Error('HTTP ' + r.status);
    const len = Number(r.headers.get('content-length') || 0);
    if (len > MAX_BYTES) throw Error('too large');
    let text = '';
    if (r.body && typeof r.body.getReader === 'function') {
      const reader = r.body.getReader(), dec = new TextDecoder();
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        got += value.length;
        if (got > MAX_BYTES) { try { await reader.cancel(); } catch {} throw Error('too large'); }
        text += dec.decode(value, { stream: true });
      }
      text += dec.decode();
    } else {
      text = await r.text();
      if (text.length > MAX_BYTES) throw Error('too large');
    }
    return { status: r.status, headers: r.headers, text };
  }
  throw Error('too many redirects');
}

// Returns the object live_ingest expects: {ok, not_modified, etag, last_modified, items} or {ok:false, error}.
export async function checkSource(source, fetchImpl, now = Date.now()) {
  try {
    let url, parse, accept;
    if (source.kind === 'wp_json') { url = wpQuery(source); accept = 'application/json'; parse = t => parseWpPosts(JSON.parse(t), source, now); }
    else if (source.kind === 'rss') { url = source.url; accept = 'application/rss+xml, application/atom+xml, application/xml, text/xml'; parse = t => parseRss(t, source, now); }
    else if (source.kind === 'html_links') { url = source.url; accept = 'text/html'; parse = t => parseHtmlLinks(t, source, now); }
    else if (source.kind === 'dmc_reports') { url = source.url; accept = 'text/html'; parse = t => parseDmcReports(t, source, now); }
    else return { ok: false, error: 'unknown kind ' + source.kind };
    const res = await safeFetch(url, source, fetchImpl, { accept });
    const etag = res.headers.get('etag'), lm = res.headers.get('last-modified');
    const meta = { etag: etag && etag.length <= 300 ? etag : null, last_modified: lm && lm.length <= 100 ? lm : null };
    if (res.status === 304) return { ok: true, not_modified: true, ...meta, items: [] };
    const items = parse(res.text).slice(0, 60);
    return { ok: true, not_modified: false, ...meta, items };
  } catch (e) {
    return { ok: false, error: String(e?.message || e).slice(0, 300) };
  }
}

// One collector run: ask the database which sources are due, check each (one at a time, 1 s apart), hand each result
// to live_ingest, and make the HAC digest when that source is due. db: {due(), ingest(id, result), hacDigest()}.
export async function runOnce({ db, fetchImpl, delay = 1000, limit = 8, now = () => Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms)) }) {
  const due = await db.due(limit), report = [];
  for (const s of due) {
    if (s.kind === 'hac') { const r = await db.hacDigest(); report.push({ source: s.id, ok: true, new: r?.made ?? 0 }); continue; }
    const result = await checkSource(s, fetchImpl, now());
    const saved = await db.ingest(s.id, result);
    report.push(saved && typeof saved === 'object' ? saved : { source: s.id, ok: result.ok });
    if (delay) await sleep(delay);
  }
  return { checked: report.length, report };
}
