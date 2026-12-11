// Muslim Lanka LIVE collector: parsers. Pure functions, no dependencies, so the same code runs in Node (tests) and Deno.
// Everything read from a source is untrusted text: tags are stripped, entities decoded, whitespace collapsed and lengths
// capped. Nothing here is ever rendered as HTML or followed as an instruction.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»' };

export function decode(s) {
  return String(s ?? '').replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,8});/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : ' ';
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}

// Control characters, zero-width space and the two Unicode line separators, built from code points so the source
// holds no \u escapes (some deploy paths turn those into the raw characters, which breaks the regex).
const CONTROL_CHARS = new RegExp('[' + String.fromCharCode(0) + '-' + String.fromCharCode(0x1f, 0x7f, 0x200b, 0x2028, 0x2029) + ']+', 'g');

// Plain text from a fragment of HTML: scripts, styles and tags removed, entities decoded, one line.
export function plain(html, max = 1500) {
  const t = decode(String(html ?? '')
    .replace(/<(script|style|noscript|iframe|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, ' ')
    .replace(/<[^>]*>/g, ' '))
    .replace(CONTROL_CHARS, ' ')
    .replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : t;
}

// An absolute https link on the source's own host, or null.
export function sameHostLink(href, base, host) {
  try {
    const u = new URL(decode(String(href ?? '')).trim(), base);
    if (u.protocol !== 'https:' || u.hostname !== host || u.username || u.password) return null;
    u.hash = '';
    const s = u.href;
    return s.length <= 600 && !/[\s<>"]/.test(s) ? s : null;
  } catch { return null; }
}

// A suggested category from the title (the administrator can change it). Returns null when nothing is clear.
const HINTS = [
  ['hajj', /\b(hajj|umrah|pilgrim)|ஹஜ்|உம்ரா|හජ්|උම්රා/i],
  ['alerts', /\b(cyclon\w*|flood\w*|landslide\w*|tsunami|depression|severe weather|red alert|amber)\b|வெள்ள|புயல்|ගංවතුර|නායයෑම්/i],
  ['jobs', /\b(vacanc\w*|recruit\w*|job|jobs|employment|career|hiring)\b|வேலைவாய்ப்பு|රැකියා/i],
  ['education', /\b(scholarship\w*|university|admission\w*|examination|exam|school|madrasa|course|training)\b|புலமைப்பரிசில்|ශිෂ්‍යත්ව/i],
  ['halal', /\bhalal\b|ஹலால்|හලාල්/i],
  ['events', /\b(programme|program|conference|seminar|workshop|competition|festival|ceremony)\b|மாநாடு|போட்டி|තරඟ/i],
];
export function categoryHint(title) {
  for (const [c, re] of HINTS) if (re.test(title)) return c;
  return null;
}

// WordPress REST posts (/wp-json/wp/v2/<type>). config.langs maps category ids to a language; with config.only_categories
// a post outside those categories is skipped. config.lang is the language when there is no map.
export function parseWpPosts(json, source, now = Date.now()) {
  if (!Array.isArray(json)) throw Error('not a list of posts');
  const cfg = source.config || {}, base = source.url, host = new URL(base).hostname;
  const maxAge = (Number(cfg.max_age_days) || 14) * 86400000, out = [];
  for (const p of json.slice(0, 40)) {
    if (!p || typeof p !== 'object' || !Number.isInteger(p.id)) continue;
    const cats = Array.isArray(p.categories) ? p.categories.map(String) : [];
    let lang = null;
    if (cfg.langs && typeof cfg.langs === 'object') {
      for (const c of cats) if (['en', 'ta', 'si'].includes(cfg.langs[c])) { lang = cfg.langs[c]; break; }
      if (!lang && cfg.only_categories) continue;
    }
    lang = lang || (['en', 'ta', 'si'].includes(cfg.lang) ? cfg.lang : null);
    if (!lang) continue;
    const title = plain(p.title?.rendered ?? p.title, 200);
    if (!title) continue;
    const gmt = typeof p.date_gmt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(p.date_gmt) ? p.date_gmt + 'Z' : null;
    const at = gmt ? Date.parse(gmt) : NaN;
    if (Number.isFinite(at) && now - at > maxAge) continue;
    out.push({ key: 'wp:' + p.id, url: sameHostLink(p.link, base, host), lang, title,
      text: plain(p.excerpt?.rendered ?? '', 1500) || null, published_at: Number.isFinite(at) ? new Date(at).toISOString() : null,
      category: categoryHint(title) });
  }
  return out;
}

// The query string for a WordPress source: newest first, only the fields we read, and the mapped categories.
export function wpQuery(source) {
  const u = new URL(source.url), cfg = source.config || {};
  u.searchParams.set('per_page', '20');
  u.searchParams.set('orderby', 'date');
  u.searchParams.set('_fields', 'id,date_gmt,modified_gmt,link,title,excerpt,categories');
  if (cfg.langs && cfg.only_categories) u.searchParams.set('categories', Object.keys(cfg.langs).filter(k => /^\d{1,9}$/.test(k)).join(','));
  return u.href;
}

// The Disaster Management Centre's report tables: rows of title | YYYY-MM-DD | HH:MM | link to a PDF.
// config.only (a regex) keeps matching titles, config.skip drops routine ones. Times are Sri Lanka time.
export function parseDmcReports(html, source, now = Date.now()) {
  const cfg = source.config || {}, base = source.url, host = new URL(base).hostname, out = [], seen = new Set();
  const only = cfg.only ? new RegExp(cfg.only, 'i') : null, skip = cfg.skip ? new RegExp(cfg.skip, 'i') : null;
  const maxAge = (Number(cfg.max_age_days) || 3) * 86400000;
  for (const row of String(html ?? '').matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (cells.length < 4) continue;
    const title = plain(cells[0], 200), date = plain(cells[1], 20), time = plain(cells[2], 10);
    const href = /<a\b[^>]*\bhref\s*=\s*(["'])([^"']+)\1/i.exec(cells.slice(3).join(' '))?.[2];
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) continue;
    if (only && !only.test(title)) continue;
    if (skip && skip.test(title.toLowerCase())) continue;
    const at = Date.parse(date + 'T' + time + ':00+05:30');
    if (!Number.isFinite(at) || now - at > maxAge) continue;
    const key = 'dmc:' + date + ' ' + time + ' ' + title.toLowerCase().slice(0, 200);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key, url: href ? sameHostLink(href, base, host) : null, lang: 'en', title, text: null,
      published_at: new Date(at).toISOString(), category: 'alerts' });
  }
  return out;
}
