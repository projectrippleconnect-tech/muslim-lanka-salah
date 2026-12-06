// Parse public HAC (Halal Assessment Council, Sri Lanka) pages into plain facts.
// No dependencies: the brand page is simple server-rendered HTML (checked 2026-12-06).
// Only facts are kept (names, status, categories, outlet addresses and map pins, excluded items).
// Logos, certificate images and HAC's own wording are never copied.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘' };

export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
    }
    return ENTITIES[e.toLowerCase()] ?? ' ';
  });
}

export function cleanText(s, max = 200) {
  return decodeEntities(String(s ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;

export function normSlug(s) {
  const x = String(s ?? '').trim().toLowerCase();
  return SLUG_RE.test(x) ? x : null;
}

// The <main> block only: header/footer navigation is ignored.
function mainBlock(html) {
  const i = html.search(/<main\b/i), j = html.search(/<\/main>/i);
  return i >= 0 && j > i ? html.slice(i, j) : html;
}

function between(s, startRe, endRe) {
  const a = s.search(startRe); if (a < 0) return '';
  const rest = s.slice(a); const b = rest.slice(1).search(endRe);
  return b < 0 ? rest : rest.slice(0, b + 1);
}

export function isNotFound(html, status = 200) {
  return status === 404 || /<title>\s*404\b/i.test(html) || /no longer There/i.test(html);
}

// Returns null when the page is not a HAC brand page.
export function parseBrandPage(html, slug) {
  slug = normSlug(slug);
  if (!slug || typeof html !== 'string' || isNotFound(html)) return null;
  const main = mainBlock(html);
  const head = between(main, /<div[^>]*class="[^"]*\bhal-direc-sing\b/i, /<div[^>]*class="[^"]*\braex\b|<span class="clearfix"><\/span>\s*<\/div>\s*<div class="raex"/i) || main;

  const h1 = head.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const name = h1 ? cleanText(h1[1], 160) : '';
  if (!name) return null;

  const categories = [];
  const seen = new Set();
  const contBlock = between(head, /<div[^>]*class="[^"]*\bcont\b/i, /<div[^>]*class="[^"]*\bceti\b/i) || head;
  for (const m of contBlock.matchAll(/<a\b[^>]*href="https?:\/\/(?:www\.)?hac\.lk\/[a-z]{2}\/categories\/(consumer|industrial)\/([a-z0-9-]{1,120})"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const key = m[1].toLowerCase() + '/' + m[2].toLowerCase();
    if (seen.has(key)) continue; seen.add(key);
    categories.push({ type: m[1].toLowerCase(), slug: m[2].toLowerCase(), name: cleanText(m[3], 80).replace(/,$/, '') });
  }

  // Status: the h5 inside the certificate block ("Halal Certified" today). Anything else is kept as unknown
  // unless it clearly says suspended/cancelled, so nothing is ever shown as certified without that text.
  const ceti = between(head, /<div[^>]*class="[^"]*\bceti\b/i, /<span class="clearfix">|<\/div>\s*<span class="clearfix">/i) || head;
  const h5 = ceti.match(/<h5\b[^>]*>([\s\S]*?)<\/h5>/i);
  const statusText = h5 ? cleanText(h5[1], 80) : '';
  const suspendedClass = /class="[^"]*\bsuspended\b/i.test(head);
  let status = 'unknown';
  if (/\b(suspend|cancel|withdraw|revok|expir)/i.test(statusText) || suspendedClass) status = 'cancelled';
  else if (/^halal certified$/i.test(statusText)) status = 'certified';

  const outlets = [];
  for (const row of main.split(/<div[^>]*class="[^"]*\brasloc-row\b[^"]*"[^>]*>/i).slice(1)) {
    const h6 = row.match(/<h6\b[^>]*>([\s\S]*?)<\/h6>/i);
    const addr = row.match(/<address\b[^>]*>([\s\S]*?)<\/address>/i);
    const pin = row.match(/google\.[a-z.]+\/maps\/search\/(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/i);
    const outletName = h6 ? cleanText(h6[1], 160) : '';
    if (!outletName) continue;
    let lat = pin ? Number(pin[1]) : null, lng = pin ? Number(pin[2]) : null;
    // Sri Lanka only (with a margin); anything else is treated as "no pin" rather than a wrong pin.
    if (!(Number.isFinite(lat) && Number.isFinite(lng) && lat >= 5.5 && lat <= 10.2 && lng >= 79.3 && lng <= 82.2)) { lat = null; lng = null; }
    else { lat = Math.round(lat * 1e6) / 1e6; lng = Math.round(lng * 1e6) / 1e6; }
    outlets.push({ name: outletName, address: addr ? cleanText(addr[1], 240) : '', lat, lng });
  }

  const excludedBlock = between(main, /<div[^>]*class="[^"]*\bexcluded_products\b/i, /<\/div>/i);
  const excluded = [];
  for (const p of excludedBlock.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    for (const part of cleanText(p[1], 400).split(/\s*(?:,|;|\n)\s*/)) if (part && excluded.length < 30) excluded.push(part.slice(0, 80));
  }

  return {
    slug, name, status, status_text: statusText, categories, outlets, excluded,
    source_url: 'https://www.hac.lk/en/brand/' + slug,
  };
}

// Optional discovery (HAC_DISCOVERY=list): one page of HAC's brand listing response.
// The exact field names are not documented, so this is deliberately tolerant and only takes
// the permalink (slug), the brand name and a company name if one is present.
export function parseListingPage(obj) {
  const r = obj && typeof obj === 'object' ? (obj.results && typeof obj.results === 'object' ? obj.results : obj) : null;
  const data = Array.isArray(r?.data) ? r.data : [];
  const lastPage = Number.isInteger(r?.last_page) && r.last_page > 0 && r.last_page < 1000 ? r.last_page : 1;
  const items = [];
  for (const x of data) {
    if (!x || typeof x !== 'object') continue;
    const slug = normSlug(x.permalink ?? x.slug);
    if (!slug) continue;
    const name = cleanText(x.brand_name ?? x.brand ?? x.name ?? x.title ?? '', 160);
    let company = '';
    const c = x.company;
    if (typeof c === 'string') company = c;
    else if (c && typeof c === 'object') company = c.company_name ?? c.name ?? c.title ?? '';
    else company = x.company_name ?? '';
    items.push({ slug, name, company: cleanText(company, 200), cancelled: Number(x.status) === 3 });
  }
  return { items, lastPage };
}

export function canon(s) {
  return String(s ?? '').normalize('NFKC').toLowerCase().replace(/\(items excluded\)/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
}

// One brand from HAC's listing response (POST /api/get-brand-search-data), as seen on 2026-12-06:
// { name, permalink, status (1 certified, 3 suspended/cancelled), suspended_message, excludes (HTML list),
//   brand_categories: [{ category, permalink, category_types: [{ type_name }], parent }],
//   locations: [{ name, location, lat, lng }], company: {...} }. Facts only; no images, no HAC text.
function htmlItems(s) {
  const raw = String(s ?? '');
  const lis = [...raw.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(m => cleanText(m[1], 80));
  const list = lis.length ? lis : cleanText(raw, 400).split(/\s*(?:,|;)\s*/);
  return list.filter(Boolean).slice(0, 30).map(x => x.slice(0, 80));
}
export function listingItemToBrand(x) {
  if (!x || typeof x !== 'object') return null;
  const slug = normSlug(x.permalink);
  const name = cleanText(x.name ?? '', 160);
  if (!slug || !name) return null;
  const st = Number(x.status);
  const status = st === 1 ? 'certified' : st === 3 ? 'cancelled' : 'unknown';
  const categories = [], seen = new Set();
  const addCat = (c, typeName) => {
    const s = normSlug(c?.permalink); const type = String(typeName || '').toLowerCase();
    if (!s || !['consumer', 'industrial'].includes(type) || seen.has(type + '/' + s)) return;
    seen.add(type + '/' + s); categories.push({ type, slug: s, name: cleanText(c.category ?? '', 80) });
  };
  for (const c of Array.isArray(x.brand_categories) ? x.brand_categories : []) {
    const types = (Array.isArray(c?.category_types) ? c.category_types : []).map(t => t?.type_name).filter(Boolean);
    for (const t of types.length ? types : ['consumer']) { addCat(c, t); if (c?.parent) addCat(c.parent, t); }
  }
  const outlets = [];
  for (const l of Array.isArray(x.locations) ? x.locations : []) {
    const n = cleanText(l?.name ?? '', 160); if (!n) continue;
    let lat = Number(l?.lat), lng = Number(l?.lng);
    if (!(Number.isFinite(lat) && Number.isFinite(lng) && lat >= 5.5 && lat <= 10.2 && lng >= 79.3 && lng <= 82.2)) { lat = null; lng = null; }
    else { lat = Math.round(lat * 1e6) / 1e6; lng = Math.round(lng * 1e6) / 1e6; }
    outlets.push({ name: n, address: cleanText(l?.location ?? l?.address ?? '', 240), lat, lng });
    if (outlets.length >= 500) break;
  }
  const c = x.company;
  // HAC sends a list of company records; only their names are kept (no emails, phones or addresses).
  const cname = o => typeof o === 'string' ? o : o && typeof o === 'object' ? (o.name ?? o.company_name ?? o.title ?? '') : '';
  const company = cleanText(Array.isArray(c) ? [...new Set(c.map(cname).map(v => cleanText(v, 200)).filter(Boolean))].join(' / ') : (c ? cname(c) : (x.company_name ?? '')), 200);
  return {
    slug, name, company, status, status_text: status === 'certified' ? 'Halal Certified' : status === 'cancelled' ? 'Cancelled' : '',
    categories, outlets, excluded: x.excludes ? htmlItems(x.excludes) : [],
    source_url: 'https://www.hac.lk/en/brand/' + slug,
  };
}
