// Writes the public privacy page (bridge-v20/privacy.html) from data/privacy-policy.json, the same text the phone app shows.
// Run after editing the JSON: node tools/build/build-privacy.mjs   (--check: fail if the page is out of date)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const d = JSON.parse(fs.readFileSync(path.join(root, 'data/privacy-policy.json'), 'utf8')), out = path.join(root, 'bridge-v20/privacy.html');
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const text = s => esc(s).replace('{contact}', `<a href="mailto:${esc(d.contact)}">${esc(d.contact)}</a>`);
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Muslim Lanka: Privacy Policy</title><meta name="description" content="How the Muslim Lanka app and website handle information.">
<style>body{margin:0;background:#f5f7f3;color:#223a33;font:16px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:680px;margin:auto;padding:32px 20px 64px}h1{font-size:28px;line-height:1.25;color:#194c3e;margin:0 0 4px}h2{font-size:19px;color:#194c3e;margin:28px 0 6px}p{margin:0 0 12px}a{color:#145a4c}.date{color:#5d7669}</style></head>
<body><main><h1>Muslim Lanka: Privacy Policy</h1><p class="date">Effective ${esc(d.effective)}</p>
<p>${text(d.intro)}</p>
${d.sections.map(s => `<h2>${esc(s.h)}</h2>\n${s.p.map(x => `<p>${text(x)}</p>`).join('\n')}`).join('\n')}
</main></body></html>
`;
if (process.argv.includes('--check')) { if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== html) { console.error('bridge-v20/privacy.html is out of date: run node tools/build/build-privacy.mjs'); process.exit(1); } console.log('privacy page matches data/privacy-policy.json'); }
else { fs.writeFileSync(out, html); console.log('bridge-v20/privacy.html written'); }
