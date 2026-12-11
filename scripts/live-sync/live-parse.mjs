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
    if (u.protocol !== 'https:' || !(u.hostname === host || u.hostname.replace(/^www\./, '') === host.replace(/^www\./, '')) || u.username || u.password) return null;
    u.hash = '';
    const s = u.href;
    return s.length <= 600 && !/[\s<>"]/.test(s) ? s : null;
  } catch { return null; }
}

// A suggested category from the title (the administrator can change it). Returns null when nothing is clear.
const HINTS = [
  ['hajj', /\b(hajj|umrah|pilgrim\w*)|ஹஜ்|உம்ரா|හජ්|උම්රා/i],
  ['alerts', /\b(cyclon\w*|flood\w*|landslide\w*|tsunami|depression|severe weather|red alert|amber)\b|வெள்ள|புயல்|ගංවතුර|නායයෑම්/i],
  ['utilities', /\b(power (cut|interruption|outage)|electricity interruption|water (cut|interruption|supply interruption))\b|மின் தடை|நீர் விநியோகத் தடை|විදුලි බිඳ|ජල සැපයුම් බාධා/i],
  ['transport', /\b(traffic (plan|diversion)|road clos\w*|diversion|train (schedule|service)s?)\b|போக்குவரத்து|ගමනාගමන/i],
  ['laws', /\b(gazette|regulations?|act no|amendment|circular)\b|வர்த்தமானி|சுற்றறிக்கை|ගැසට්|චක්‍රලේඛ/i],
  ['tax', /\b(tax|vat|income tax|paye|wht)\b/i],
  ['jobs', /\b(vacanc\w*|recruit\w*|job|jobs|employment|career|hiring|post of|posts of|walk[- ]in interview|temporary (assistant )?lecturer|demonstrator|internal vacancy)\b|வேலைவாய்ப்பு|வெற்றிட|රැකියා|පුරප්පාඩු/i],
  ['education', /\b(scholarship\w*|university|admission\w*|examination|exam|school|madrasa|course|training)\b|புலமைப்பரிசில்|பரீட்சை|ශිෂ්‍යත්ව|විභාග/i],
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
    const title = plain(p.title?.rendered ?? p.title, 200);
    if (!title) continue;
    lang = lang || (cfg.lang === 'auto' ? scriptLang(title) : (['en', 'ta', 'si'].includes(cfg.lang) ? cfg.lang : null));
    if (!lang) continue;
    if (cfg.only && !new RegExp(cfg.only, 'i').test(title)) continue;
    if (cfg.skip && new RegExp(cfg.skip, 'i').test(title)) continue;
    let mapped = null;
    if (cfg.cat_map && typeof cfg.cat_map === 'object') for (const c of cats) if (typeof cfg.cat_map[c] === 'string') { mapped = cfg.cat_map[c]; break; }
    const gmt = typeof p.date_gmt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(p.date_gmt) ? p.date_gmt + 'Z' : null;
    const at = gmt ? Date.parse(gmt) : NaN;
    if (Number.isFinite(at) && now - at > maxAge) continue;
    out.push(enrich({ key: 'wp:' + p.id, url: sameHostLink(p.link, base, host), lang, title,
      text: plain(p.excerpt?.rendered ?? '', 1500) || null, published_at: Number.isFinite(at) ? new Date(at).toISOString() : null,
      category: mapped || (cfg.hint === false ? null : categoryHint(title)) }, cfg, now));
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
  else if (Array.isArray(cfg.categories) && cfg.categories.length) u.searchParams.set('categories', cfg.categories.map(String).filter(k => /^\d{1,9}$/.test(k)).join(','));
  if (Array.isArray(cfg.exclude_categories) && cfg.exclude_categories.length) u.searchParams.set('categories_exclude', cfg.exclude_categories.map(String).filter(k => /^\d{1,9}$/.test(k)).join(','));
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
    const it = { key, url: href ? sameHostLink(href, base, host) : null, lang: 'en', title, text: null,
      published_at: new Date(at).toISOString(), category: 'alerts' };
    const d = findDistricts(title);
    if (d.length) it.districts = d;
    out.push(it);
  }
  return out;
}

// ---- v46: language, place and date helpers (docs/LIVE-SOURCES.md) ----

// The language of a title from its script: Tamil or Sinhala letters, else English when it has Latin letters.
export function scriptLang(text) {
  const t = String(text ?? '');
  const ta = (t.match(/[\u0B80-\u0BFF]/g) || []).length, si = (t.match(/[\u0D80-\u0DFF]/g) || []).length, en = (t.match(/[A-Za-z]/g) || []).length;
  if (ta > si && ta >= 3) return 'ta';
  if (si > ta && si >= 3) return 'si';
  return en >= 3 ? 'en' : null;
}

// Districts, and towns that people write instead, in English, Tamil and Sinhala. A district is matched only on a whole word
// (English) or the exact name (Tamil, Sinhala). Nothing is guessed: no match means no district.
export const DISTRICT_NAMES = {
  ampara: ['ampara', 'amparai', 'kalmunai', 'sammanthurai', 'akkaraipattu', 'nintavur', 'addalaichenai', 'pottuvil', 'maruthamunai', 'sainthamaruthu', 'அம்பாறை', 'கல்முனை', 'சம்மாந்துறை', 'அக்கரைப்பற்று', 'நிந்தவூர்', 'அட்டாளைச்சேனை', 'பொத்துவில்', 'அම්පාර', 'කල්මුණේ'],
  anuradhapura: ['anuradhapura', 'kekirawa', 'அனுராதபுரம்', 'අනුරාධපුර'],
  badulla: ['badulla', 'bandarawela', 'welimada', 'பதுளை', 'බදුල්ල', 'බණ්ඩාරවෙල'],
  batticaloa: ['batticaloa', 'kattankudy', 'kattankudi', 'eravur', 'valaichchenai', 'oddamavadi', 'ottamavadi', 'மட்டக்களப்பு', 'காத்தான்குடி', 'ஏறாவூர்', 'வாழைச்சேனை', 'ஓட்டமாவடி', 'මඩකලපුව', 'කාත්තන්කුඩි'],
  colombo: ['colombo', 'dehiwala', 'mount lavinia', 'maharagama', 'moratuwa', 'kolonnawa', 'kotte', 'homagama', 'avissawella', 'கொழும்பு', 'தெஹிவளை', 'කොළඹ', 'දෙහිවල', 'මහරගම', 'මොරටුව'],
  galle: ['galle', 'ambalangoda', 'hikkaduwa', 'காலி', 'ගාල්ල'],
  gampaha: ['gampaha', 'negombo', 'ja-ela', 'wattala', 'kelaniya', 'minuwangoda', 'கம்பஹா', 'நீர்கொழும்பு', 'ගම්පහ', 'මීගමුව'],
  hambantota: ['hambantota', 'tangalle', 'ambalantota', 'அம்பாந்தோட்டை', 'හම්බන්තොට'],
  jaffna: ['jaffna', 'யாழ்ப்பாணம்', 'யாழ்', 'යාපනය'],
  kalutara: ['kalutara', 'beruwala', 'beruwela', 'dharga town', 'aluthgama', 'panadura', 'horana', 'களுத்துறை', 'பேருவளை', 'தர்கா நகர்', 'කළුතර', 'බේරුවල', 'අළුත්ගම'],
  kandy: ['kandy', 'gampola', 'akurana', 'nawalapitiya', 'katugastota', 'peradeniya', 'kadugannawa', 'galagedara', 'gelioya', 'pilimathalawa', 'கண்டி', 'கம்பளை', 'அக்குறணை', 'நாவலப்பிட்டி', 'මහනුවර', 'ගම්පොළ', 'අකුරණ', 'නාවලපිටිය'],
  kegalle: ['kegalle', 'mawanella', 'hemmathagama', 'warakapola', 'கேகாலை', 'மாவனெல்லை', 'කෑගල්ල', 'මාවනැල්ල'],
  kilinochchi: ['kilinochchi', 'கிளிநொச்சி', 'කිලිනොච්චිය'],
  kurunegala: ['kurunegala', 'kuliyapitiya', 'pannala', 'polgahawela', 'குருநாகல்', 'කුරුණෑගල'],
  mannar: ['mannar', 'மன்னார்', 'මන්නාරම'],
  matale: ['matale', 'ukuwela', 'dambulla', 'மாத்தளை', 'මාතලේ', 'දඹුල්ල'],
  matara: ['matara', 'weligama', 'மாத்தறை', 'මාතර'],
  monaragala: ['monaragala', 'moneragala', 'wellawaya', 'மொனராகலை', 'මොණරාගල'],
  mullaitivu: ['mullaitivu', 'mullaittivu', 'முல்லைத்தீவு', 'මුලතිව්'],
  nuwaraeliya: ['nuwara eliya', 'nuwaraeliya', 'hatton', 'talawakele', 'நுவரெலியா', 'ஹட்டன்', 'නුවරඑළිය'],
  polonnaruwa: ['polonnaruwa', 'பொலன்னறுவை', 'පොළොන්නරුව'],
  puttalam: ['puttalam', 'chilaw', 'kalpitiya', 'புத்தளம்', 'சிலாபம்', 'கற்பிட்டி', 'පුත්තලම', 'හලාවත'],
  ratnapura: ['ratnapura', 'balangoda', 'embilipitiya', 'இரத்தினபுரி', 'රත්නපුර'],
  trincomalee: ['trincomalee', 'kinniya', 'mutur', 'muttur', 'kantale', 'திருகோணமலை', 'கிண்ணியா', 'மூதூர்', 'ත්‍රිකුණාමලය'],
  vavuniya: ['vavuniya', 'வவுனியா', 'වව්නියාව'],
};
const PROVINCE_DISTRICTS = {
  western: ['colombo', 'gampaha', 'kalutara'], central: ['kandy', 'matale', 'nuwaraeliya'], southern: ['galle', 'matara', 'hambantota'],
  northern: ['jaffna', 'kilinochchi', 'mannar', 'mullaitivu', 'vavuniya'], eastern: ['ampara', 'batticaloa', 'trincomalee'],
  northwestern: ['kurunegala', 'puttalam'], northcentral: ['anuradhapura', 'polonnaruwa'], uva: ['badulla', 'monaragala'],
  sabaragamuwa: ['ratnapura', 'kegalle'],
};
export function provinceDistricts(p) { return PROVINCE_DISTRICTS[p] ? [...PROVINCE_DISTRICTS[p]] : []; }
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PLACE_RE = Object.entries(DISTRICT_NAMES).map(([d, names]) => [d, new RegExp(names.map(n => /[a-z]/.test(n)
  ? '(?<![a-z])' + esc(n).replace(/[ -]/g, '[\\s-]?') + '(?![a-z])' : esc(n)).join('|'), 'i')]);
export function findDistricts(text) {
  const t = String(text ?? '').toLowerCase(), out = [];
  for (const [d, re] of PLACE_RE) if (re.test(t)) out.push(d);
  return out.slice(0, 25);
}

// A closing date only when the notice says so in English: "closing date", "deadline", "on or before", "applications close",
// "last date", "before" followed by a full date with a year. Returns an ISO time (end of that day, Sri Lanka time) or null.
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function dateFrom(s) {
  let m, d, mo, y;
  if ((m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = /^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/.exec(s))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else if ((m = /^(\d{1,2})(?:st|nd|rd|th)?(?:\s+of)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})/i.exec(s))) { d = +m[1]; mo = MONTHS[m[2].toLowerCase()]; y = +m[3]; }
  else if ((m = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/i.exec(s))) { mo = MONTHS[m[1].toLowerCase()]; d = +m[2]; y = +m[3]; }
  else return null;
  if (!mo || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}T23:59:00+05:30`, t = Date.parse(iso);
  return Number.isFinite(t) && new Date(t + 5.5 * 3600000).getUTCDate() === d ? new Date(t).toISOString() : null;
}
export function findDeadline(text, now = Date.now()) {
  const t = String(text ?? '');
  const re = /\b(?:closing date(?: of applications| for applications)?|deadline(?: for applications)?|applications? (?:will )?close(?:s|d)?(?: on)?|last date(?: for applications| of receiving applications)?|on or before|not later than|before)\s*(?:is|:|-|on|–)?\s*(?:the\s+)?/gi;
  let m;
  while ((m = re.exec(t))) {
    const at = dateFrom(t.slice(m.index + m[0].length, m.index + m[0].length + 40));
    if (at) { const ms = Date.parse(at); return ms > now - 86400000 && ms < now + 400 * 86400000 ? at : null; }
  }
  return null;
}

// What every parser adds: the language (when the source says "auto"), districts named in the text, a closing date.
function enrich(item, cfg, now) {
  const both = item.title + ' ' + (item.text || '');
  const d = findDistricts(both);
  if (d.length) item.districts = d;
  const dl = findDeadline(both, now);
  if (dl) item.deadline_at = dl;
  return item;
}

// RSS 2.0 or Atom. config.only / config.skip (regex on the title) keep or drop items; config.lang ("auto" or en/ta/si).
export function parseRss(xml, source, now = Date.now()) {
  const text = String(xml ?? '');
  if (!/<(rss|feed)\b/i.test(text)) throw Error('not a feed');
  const cfg = source.config || {}, base = source.url, host = new URL(base).hostname, out = [];
  const only = cfg.only ? new RegExp(cfg.only, 'i') : null, skip = cfg.skip ? new RegExp(cfg.skip, 'i') : null;
  const maxAge = (Number(cfg.max_age_days) || 14) * 86400000;
  const tag = (b, n) => { const m = new RegExp('<' + n + '\\b[^>]*>([\\s\\S]*?)</' + n + '>', 'i').exec(b); return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1') : ''; };
  for (const m of text.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)) {
    if (out.length >= 40) break;
    const b = m[0];
    const title = plain(tag(b, 'title'), 200);
    if (!title || (only && !only.test(title)) || (skip && skip.test(title))) continue;
    const href = tag(b, 'link').trim() || /<link\b[^>]*href=["']([^"']+)["']/i.exec(b)?.[1] || '';
    const url = sameHostLink(href, base, host);
    const at = Date.parse((tag(b, 'pubDate') || tag(b, 'updated') || tag(b, 'published') || tag(b, 'dc:date')).trim());
    if (Number.isFinite(at) && now - at > maxAge) continue;
    const lang = cfg.lang === 'auto' ? scriptLang(title) : (['en', 'ta', 'si'].includes(cfg.lang) ? cfg.lang : 'en');
    if (!lang) continue;
    const key = 'rss:' + (tag(b, 'guid').trim() || tag(b, 'id').trim() || url || title).slice(0, 280);
    out.push(enrich({ key, url, lang, title, text: plain(tag(b, 'description') || tag(b, 'summary'), 1500) || null,
      published_at: Number.isFinite(at) ? new Date(at).toISOString() : null,
      category: (cfg.hint === false ? null : categoryHint(title)) }, cfg, now));
  }
  return out;
}

// ---- pages update: official pages without a feed. One reader for list pages: links whose address matches config.link (a regex,
// same host only), the link text as the title, and the date printed next to the link (day first, as Sri Lankan sites write
// it). config.require_date skips links without a date; config.skip drops titles or addresses; config.lang en/ta/si/auto.
const NEAR_DATE = /(\d{4})[-./](\d{1,2})[-./](\d{1,2})|(\d{1,2})[-./ ](\d{1,2})[-./ ](\d{4})|(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})|([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/g;
function dateAt(m) {
  let y, mo, d;
  if (m[1]) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if (m[4]) { d = +m[4]; mo = +m[5]; y = +m[6]; }
  else if (m[7]) { d = +m[7]; mo = MONTHS[m[8].slice(0, 3).toLowerCase()]; y = +m[9]; }
  else { mo = MONTHS[m[10].slice(0, 3).toLowerCase()]; d = +m[11]; y = +m[12]; }
  if (!mo || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const t = Date.parse(`${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}T12:00:00+05:30`);
  return Number.isFinite(t) && new Date(t + 19800000).getUTCDate() === d ? t : null;
}
// Every valid date in a piece of text, with where it starts and ends.
function datesIn(text) {
  const out = [];
  for (const m of text.matchAll(NEAR_DATE)) { const t = dateAt(m); if (t != null) out.push({ t, start: m.index, end: m.index + m[0].length }); }
  return out;
}
export function parseHtmlLinks(html, source, now = Date.now()) {
  const cfg = source.config || {}, base = source.url, host = new URL(base).hostname, out = [], seen = new Set();
  if (!cfg.link) throw Error('no link pattern');
  const link = new RegExp(cfg.link, 'i'), skip = cfg.skip ? new RegExp(cfg.skip, 'i') : null;
  const maxAge = (Number(cfg.max_age_days) || 30) * 86400000;
  const page = String(html ?? '').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  for (const m of page.matchAll(/<a\b[^>]*\bhref\s*=\s*(["'])([^"']+)\1[^>]*>([\s\S]{0,600}?)<\/a>/gi)) {
    if (out.length >= 40) break;
    const raw = decode(m[2]);
    if (!link.test(raw)) continue;
    const url = sameHostLink(raw, base, host);
    if (!url || seen.has(url)) continue;
    let title = plain(m[3], 200);
    // config.date 'title': the site prints the date at the end of the link text ("... 06 November 2026"); take it, then cut it
    const tail = cfg.date === 'title' ? datesIn(title).filter(d => d.end >= title.length - 2).pop() : null;
    if (tail) title = title.slice(0, tail.start).replace(/[\s\-–|,:]+$/, '');
    if (title.length < 8 || (skip && (skip.test(title) || skip.test(url)))) continue;
    // The date printed with the link: whichever date is nearest the link (in the page's text, tags
    // removed), before or after it. Sites differ (IRD prints it before, CMC after), so distance decides, not position.
    const after = plain(page.slice(m.index + m[0].length, m.index + m[0].length + 250), 250);
    const before = plain(page.slice(Math.max(0, m.index - 300), m.index), 300);
    const inTitle = datesIn(title)[0], a = datesIn(after)[0], b = datesIn(before).pop();
    // Only a date close to the link counts (config.date_window characters, default 60): a date further away belongs to
    // the next or previous notice.
    const win = Number(cfg.date_window) || 60;
    let da = a ? a.start : Infinity, db = b ? before.length - b.end : Infinity;
    if (da > win) da = Infinity;
    if (db > win) db = Infinity;
    // A date inside the title is often a deadline ("on or before December 15"), so it is the publication date only
    // when nothing is printed beside the link and it is not in the future.
    const beside = (da === Infinity && db === Infinity) ? null : (cfg.date === 'before' && db < Infinity ? b.t : cfg.date === 'after' && da < Infinity ? a.t : (db <= da ? b.t : a.t));
    const at = tail ? tail.t : cfg.date === 'title' ? null : beside ?? (inTitle && inTitle.t <= now + 86400000 ? inTitle.t : null);
    if (at == null && cfg.require_date) continue;
    if (at != null && (now - at > maxAge || at > now + 86400000)) continue;
    const lang = cfg.lang === 'auto' ? scriptLang(title) : (['en', 'ta', 'si'].includes(cfg.lang) ? cfg.lang : 'en');
    if (!lang) continue;
    seen.add(url);
    out.push(enrich({ key: 'html:' + url.slice(0, 290), url, lang, title, text: null,
      published_at: at != null ? new Date(at).toISOString() : null, category: categoryHint(title) }, cfg, now));
  }
  return out;
}
