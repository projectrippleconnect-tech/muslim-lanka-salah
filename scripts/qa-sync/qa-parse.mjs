// IslamQA (islamqa.info) topic pages (English /en, and Tamil /ta since v42) -> facts for the Ask a Scholar index (v37).
// Reads links only: category numbers and names, answer numbers and titles, and the last page number.
// No answer text is read or stored. No dependencies, so the same code runs in Node and in Deno.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };

export function decode(s) {
  return String(s ?? '').replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,8});/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}

export function textOf(html) {
  return decode(String(html ?? '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function attr(attrs, name) {
  const m = new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i').exec(attrs);
  return m ? decode(m[1] ?? m[2] ?? '') : null;
}

// Keep only the path of an islamqa.info link (absolute or relative); anything else is ignored.
export function localPath(href) {
  if (typeof href !== 'string') return null;
  const h = href.trim();
  const m = /^(?:https?:)?\/\/(?:www\.)?islamqa\.info(\/[^#\s]*)?/i.exec(h);
  if (m) return m[1] || '/';
  return h.startsWith('/') && !h.startsWith('//') ? h : null;
}

function cleanTitle(inner, titleAttr) {
  const a = textOf(inner), b = titleAttr ? titleAttr.replace(/\s+/g, ' ').trim() : '';
  const cut = s => /(\.\.\.|…)$/.test(s);
  let t = a;
  if (b && (b.length > a.length || cut(a))) t = b;
  return t.slice(0, 400);
}

export const QA_LANGS = ['en', 'ta'];

// One topic page. selfId = the category number (0 for /<lang>/categories/topics).
export function parseTopicPage(html, selfId = 0, lang = 'en') {
  if (!QA_LANGS.includes(lang)) throw Error('unknown language ' + lang);
  const base = '/' + lang + '/categories/topics';
  const reAnswer = new RegExp('^/' + lang + '/answers/([0-9]{1,9})(?:[/?#]|$)');
  const reCat = new RegExp('^/' + lang + '/categories/topics/([0-9]{1,9})(?:/[^?#]*)?(\\?[^#]*)?(?:#|$)');
  const answers = new Map(), cats = new Map();
  let lastPage = 1, links = 0;
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(html ?? '')))) {
    const href = attr(m[1], 'href');
    const path = typeof href === 'string' && href.trim().startsWith('?') ? (selfId ? base + '/' + selfId : base) + href.trim() : localPath(href);
    if (!path) continue;
    links++;
    let x;
    if ((x = reAnswer.exec(path))) {
      const id = Number(x[1]), title = cleanTitle(m[2], attr(m[1], 'title'));
      if (id > 0 && title.length >= 3 && !/^\d+$/.test(title)) {
        const old = answers.get(id);
        if (!old || title.length > old.length) answers.set(id, title);
      }
    } else if ((x = reCat.exec(path))) {
      const id = Number(x[1]), q = x[2] || '';
      const page = /[?&]page=([0-9]{1,4})(?:&|$)/.exec(q);
      if (page && id === selfId) { lastPage = Math.max(lastPage, Number(page[1])); continue; }
      if (page || id === selfId || id <= 0) continue;
      // Live site (2026-12-07): "Tawhid (Divine Unity) Answers : 54"; Tamil (2026-12-10): "பித்ஆ பதில்கள்: 19";
      // older layouts: "Name (54)".
      const name = textOf(m[2]).replace(/\s*(answers?|questions?|பதில்கள்|கேள்விகள்)\s*:?\s*[\d,]*\s*$/i, '').replace(/\s*\(\s*[\d,]+\s*\)\s*$/, '').replace(/\s+[\d,]+$/, '').trim().slice(0, 200);
      if (name.length >= 2 && !cats.has(id)) cats.set(id, name);
      else if (name.length >= 2 && name.length > cats.get(id).length) cats.set(id, name);
    }
  }
  return {
    links,
    lastPage: Math.min(lastPage, 1000),
    answers: [...answers].map(([id, title]) => [id, title]),
    cats: [...cats].map(([id, name]) => [id, name]),
  };
}
