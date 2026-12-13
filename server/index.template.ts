// Muslim Lanka Sources public read-only listing (RLS respected)
const payloadHeaders={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","access-control-allow-origin":"*","access-control-allow-headers":"content-type, apikey, authorization","access-control-allow-methods":"GET,HEAD,POST,OPTIONS"};
function send(x,code=200){return new Response(JSON.stringify(x),{status:code,headers:payloadHeaders});}
async function query(table,select,order){
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");
 if(!url||!key)throw Error("Missing anonymous API config");
 const u=new URL("/rest/v1/"+table,url);u.searchParams.set("select",select);u.searchParams.set("order",order);u.searchParams.set("limit","100");
 const r=await fetch(u,{headers:{"apikey":key,"authorization":"Bearer "+key,"accept":"application/json"},signal:AbortSignal.timeout(7500)});
 if(!r.ok)throw Error("Catalog temporarily unavailable");
 const items=await r.json();if(!Array.isArray(items))throw Error("Non-array read response");return items;
}
// Open Food Facts provides uncategorized product IDENTIFICATION only, never halal or boycott verification.
let offReadWindow=[];
async function openFoodFactsBarcode(code){
 if(!/^(?:\d{8}|\d{12,14})$/.test(code))return null;
 const now=Date.now();
 offReadWindow=offReadWindow.filter(time=>now-time<60000);
 if(offReadWindow.length>=10)return null; // per-isolate protection; external provider limits still apply
 offReadWindow.push(now);
 const api=new URL("https://world.openfoodfacts.org/api/v2/product/"+encodeURIComponent(code)+".json");
 api.searchParams.set("fields","code,product_name,brands,brand_owner,quantity");
 try{
  const response=await fetch(api,{method:"GET",headers:{"User-Agent":"MuslimLanka/23 (+https://muslim-lanka-live.vercel.app)","accept":"application/json"},redirect:"error",signal:AbortSignal.timeout(4500)});
  if(!response.ok)return null;
  const obj=await response.json();
  if(!obj||obj.status!==1||!obj.product||typeof obj.product!=="object")return null;
  const limit=(x,n)=>typeof x==="string"?x.trim().slice(0,n):"";
  const p=obj.product,providerCode=typeof obj.code==="string"?obj.code:typeof p.code==="string"?p.code:"";
  if(!/^(?:\d{8}|\d{12,14})$/.test(providerCode)||providerCode.padStart(14,"0")!==code.padStart(14,"0"))return null;
  const name=limit(p.product_name,160),brand=limit(p.brands,130),owner=limit(p.brand_owner,200);
  if(!name)return null;
  if(typeof idPut==="function"&&(brand||owner))await idPut(code,{name,brand:brand.split(",")[0].trim().slice(0,100),company:owner},"open_food_facts");
  return {kind:"product",name,brand,company:owner,category:"Food",pack_size:limit(p.quantity,80),city:"",
    external_catalog:{provider:"Open Food Facts",scope:"Barcode-linked community product metadata only",license:"ODbL",source_url:"https://world.openfoodfacts.org/product/"+encodeURIComponent(code)},
    certification:{status:"unknown"},operator_declaration:{status:"unknown"},business_ownership:{status:"unknown"},origin:{status:"unknown"},campaign_reference:{status:"unknown",matches:[]}};
 }catch{return null;}
}
const salahHtml=@@SALAH_HTML@@;
const html="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"theme-color\" content=\"#145a4c\"><link rel=\"manifest\" href=\"?asset=manifest\"><link rel=\"icon\" type=\"image/svg+xml\" href=\"?asset=icon\"><title>Muslim Lanka · Sri Lanka</title><style>\n*{box-sizing:border-box}body{font:16px system-ui,-apple-system,sans-serif;color:#243b35;background:#f6f7f4;margin:0}header{background:#145a4c;color:white;padding:24px max(16px,calc((100% - 850px)/2))}h1{font-size:clamp(1.55rem,5vw,2.2rem);margin:0 0 6px}h2{font-size:1rem}.eyebrow{font-size:.75rem;letter-spacing:.14em;text-transform:uppercase;opacity:.8}main{max-width:880px;padding:15px;margin:auto}nav{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:10px 0 16px}button{font:inherit;cursor:pointer}.tab{padding:11px 4px;border:1px solid #cddbd3;border-radius:12px;background:white;color:#184f42;font-weight:700}.tab[aria-selected=true]{background:#145a4c;color:#fff}input{width:100%;font:inherit;font-size:16px;padding:13px;border:1px solid #b5c7bd;border-radius:12px;background:white}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(246px,1fr));gap:12px;margin:15px 0}.card{background:#fff;border:1px solid #dfe7e1;padding:16px;border-radius:16px;min-width:0}.head{display:flex;gap:10px;align-items:center}.circle{width:45px;height:45px;border-radius:12px;background:#e0f0e9;display:grid;place-items:center;color:#135b4d;font-weight:800;flex:none}.card h2{font-size:1rem;margin:0}.muted{font-size:.8rem;color:#60776b}.description{font-size:.87rem;line-height:1.48;color:#38564a}.badge{display:inline-block;font-size:.74rem;border-radius:100px;background:#fff1cd;color:#785914;padding:5px 9px;margin:12px 0 0;font-weight:700}.badge.blocked{background:#fee9e8;color:#9b4440}.notice{margin:16px 0;padding:12px;border-left:4px solid #d8a63e;background:#fff9e9;font-size:.87rem;line-height:1.45}a{color:#0b6958}a.external{display:inline-block;margin-top:6px;padding:6px 0;overflow-wrap:anywhere}.small{font-size:.83rem}footer{text-align:center;padding:24px;color:#677e72;font-size:.77rem}.empty{margin:18px 0;color:#65776a}.about{grid-column:1/-1}\n.hero{padding:18px 0 3px}.hero p{font-size:.9rem;line-height:1.45;color:#436356;margin:5px 0 16px}\n.actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:14px 0}\n.action{background:#fff;border:1px solid #cadcd2;border-radius:16px;padding:13px 8px;text-align:center;color:#164e42;min-height:112px;box-shadow:0 2px 6px #00000006}\n.action[aria-pressed=true]{background:#e2f2e9;border-color:#157661}\n.action .emoji{display:block;font-size:1.5rem;margin-bottom:9px}.action strong{font-size:.88rem}\n#flowbox{border:1px solid #e0e9e1;background:white;padding:14px;border-radius:15px;margin:0 0 17px}\n#flowbox h2{margin:0 0 11px;font-size:1rem}.fieldrow{display:flex;gap:8px;align-items:center}\n#flowbox input{min-width:0;flex:1}.go{border:0;background:#145a4c;color:#fff;font-weight:700;border-radius:12px;padding:13px 15px;min-height:47px}\n.ghost{border:1px solid #c0d7c8;background:#f5faf7;color:#175344;font-weight:700;border-radius:10px;padding:9px;margin-top:8px}\n#found{margin-top:11px}.found-card{border-top:1px solid #d8e5de;padding:12px 0}\n.found-card h3{margin:0 0 4px;font-size:1rem}.status{font-size:.79rem;color:#5c614c;font-weight:700;background:#fff4dc;display:inline-block;padding:5px 8px;border-radius:9px;margin-top:7px}\n#lang{font:inherit;padding:8px;border:1px solid #ddd;border-radius:9px;max-width:140px}\n#location-note{font-size:.75rem;color:#567267;margin-top:7px}\n@media(max-width:420px){.action{min-height:105px}.action strong{font-size:.76rem}.actions{gap:5px}.fieldrow{flex-wrap:wrap}.fieldrow .go{width:100%}}\n.found-card{display:flex;flex-direction:column;align-items:flex-start}.found-card .external{margin-top:8px}.found-card .muted{line-height:1.5}</style></head><body>\n<header><div class=\"eyebrow\">Muslim Lanka · independent reference explorer</div><h1>Muslim Lanka</h1><div class=\"small\">Everyday choices, made clearer. Verified evidence stays separate from declarations and boycott sources.</div></header>\n<main><section class=\"hero\" aria-labelledby=\"hero-title\">\n<div style=\"display:flex;justify-content:space-between;align-items:center;gap:6px\"><h2 id=\"hero-title\" style=\"margin:0;font-size:1.05rem\">Explore Muslim Lanka</h2><label class=\"small\" for=\"lang\">Language <select id=\"lang\"><option value=\"en\">EN</option><option value=\"si\">සිංහල</option><option value=\"ta\">தமிழ்</option></select></label></div>\n<div class=\"actions\" aria-label=\"Main actions\">\n<button class=\"action\" type=\"button\" data-action=\"product\" aria-pressed=\"true\"><span class=\"emoji\" aria-hidden=\"true\">▦</span><strong id=\"product-label\">Scan a Product</strong></button>\n<button class=\"action\" type=\"button\" data-action=\"outlet\" aria-pressed=\"false\"><span class=\"emoji\" aria-hidden=\"true\">♨</span><strong id=\"outlet-label\">Find a Restaurant</strong></button>\n<button class=\"action\" type=\"button\" data-action=\"alternative\" aria-pressed=\"false\"><span class=\"emoji\" aria-hidden=\"true\">✦</span><strong id=\"alt-label\">Find a Local Alternative</strong></button></div>\n<div id=\"flowbox\"><h2 id=\"flow-title\">Search a product or enter its barcode</h2><form id=\"flow-form\"><div class=\"fieldrow\"><input id=\"flow-q\" name=\"q\" type=\"search\" maxlength=\"100\" placeholder=\"Product name or EAN/UPC barcode\" autocomplete=\"off\" aria-label=\"Product name or barcode\"><button type=\"submit\" class=\"go\" id=\"flow-search\">Search</button></div></form>\n<button id=\"camera\" class=\"ghost\" type=\"button\">Use camera when supported</button><button id=\"nearby\" class=\"ghost\" type=\"button\" hidden>Find restaurants nearby</button>\n<div id=\"location-note\">Location is requested only when you tap Nearby and is not stored in the catalog.</div>\n<div id=\"found\" aria-live=\"polite\"></div></div></section><section id=\"coverage\" role=\"status\" aria-live=\"polite\" style=\"border:1px solid #cdded4;border-radius:13px;background:#edf6f1;padding:11px 13px;margin:15px 0;font-size:.85rem;color:#315347\">Checking published directory coverage…</section><h2 id=\"directory-title\">Explore evidence and brand references</h2><nav role=\"tablist\" aria-label=\"Explore source library\"><button class=\"tab\" data-tab=\"sources\" role=\"tab\" aria-selected=\"true\">Sources</button><button class=\"tab\" data-tab=\"brands\" role=\"tab\" aria-selected=\"false\">Brands</button><button class=\"tab\" data-tab=\"about\" role=\"tab\" aria-selected=\"false\">About</button></nav>\n<label for=\"search\" id=\"label\" class=\"small\">Search source or brand</label><input type=\"search\" id=\"search\" maxlength=\"80\" autocomplete=\"off\" placeholder=\"Search HAC, No Thanks, Pizza Hut…\">\n<p class=\"notice\" id=\"notice\">Missing information is unknown, not a halal approval or boycott clearance. Always check the original authority and exact product or certificate.</p>\n<div id=\"cards\" class=\"cards\" aria-live=\"polite\"><p class=\"empty\">Loading source records…</p></div></main>\n<section style=\"margin:20px 0;padding:16px;background:#fff;border:1px solid #dce5dc;border-radius:14px\"><strong>HAC official certification lookup</strong><p class=\"small\">Check directly with HAC. Authorized automatic data feed not connected.</p><p><a href=\"https://www.vn1.hac.lk/en/company\" target=\"_blank\" rel=\"noopener noreferrer\">Certified companies</a> · <a href=\"https://www.vn1.hac.lk/en/suspended-companies\" target=\"_blank\" rel=\"noopener noreferrer\">Suspended companies</a> · <a href=\"https://www.vn1.hac.lk/en/suspended-brands\" target=\"_blank\" rel=\"noopener noreferrer\">Suspended brands</a></p></section><footer>Not affiliated with HAC, HCC, the BDS movement or No Thanks. Source names are attributed. · <a href=\"/functions/v1/muslim-lanka-staff\" style=\"color:inherit\">Staff review</a></footer>\n<script>\n(function(){\"use strict\";\nconst cards=document.getElementById(\"cards\"),query=document.getElementById(\"search\"),tabs=[...document.querySelectorAll(\".tab\")];let mode=\"sources\",db={sources:[],campaigns:[]},error=false;\nconst states={not_connected:\"Live feed not connected\",blocked:\"Automated access unavailable\",connected:\"Feed connected\",stale:\"Feed stale\",pending_review:\"Awaiting source review\"};\nconst tiers={consumer_priority:\"BDS consumer priority\",grassroots_organic:\"Grassroots campaign supported by BDS\",pressure:\"BDS pressure target\"};\nfunction el(tag,cl,txt){let e=document.createElement(tag);if(cl)e.className=cl;if(txt!==undefined)e.textContent=txt;return e;}\nfunction a(url,title){let x;try{x=new URL(url);if(x.protocol!==\"https:\")throw Error(\"unsafe\");}catch{ return el(\"span\",\"muted\",\"Source link unavailable\");}let l=el(\"a\",\"external\",title+\" ↗\");l.href=x.href;l.target=\"_blank\";l.rel=\"noopener noreferrer\";return l;}\nfunction source(s){let c=el(\"article\",\"card\"),h=el(\"div\",\"head\"),f=el(\"div\");f.append(el(\"h2\",\"\",s.display_name),el(\"div\",\"muted\",s.source_family===\"halal_certification\"?\"Halal certification source\":\"Boycott reference source\"));h.append(el(\"div\",\"circle\",(s.display_name||\"S\").slice(0,2).toUpperCase()),f);c.append(h,el(\"span\",\"badge \"+s.feed_status,states[s.feed_status]||\"Unverified connection\"),el(\"p\",\"description\",s.status_message||\"Source reference\"),el(\"p\",\"muted\",s.last_successful_sync_at?\"Synced \"+new Date(s.last_successful_sync_at).toLocaleDateString(\"en-GB\"):\"No synced live records\"),a(s.lookup_url,\"Open official website\"));return c;}\nfunction brand(b){let c=el(\"article\",\"card\"),h=el(\"div\",\"head\"),f=el(\"div\");f.append(el(\"h2\",\"\",b.target_name),el(\"div\",\"muted\",tiers[b.campaign_tier]||\"Unclassified source statement\"));h.append(el(\"div\",\"circle\",(b.target_name||\"B\").slice(0,2).toUpperCase()),f);c.append(h,el(\"p\",\"description\",b.explanatory_note),el(\"p\",\"muted\",\"Guide dated \"+b.source_publication_date+\" · manually curated\"),a(b.citation_url,\"View cited BDS source\"));return c;}\nfunction paint(){cards.replaceChildren();let q=query.value.trim().toLocaleLowerCase(),count=0;query.hidden=mode===\"about\";document.getElementById(\"label\").hidden=mode===\"about\";document.getElementById(\"notice\").hidden=mode===\"about\";\nif(mode===\"about\"){let c=el(\"article\",\"card about\");c.append(el(\"h2\",\"\",\"What the statuses mean\"),el(\"p\",\"description\",\"Certification, food-operator declarations, Sri Lankan origin and boycott campaign information are different claims. Missing records must never be interpreted as verified or cleared.\"),el(\"p\",\"description\",\"HAC and HCC are separate certifiers; BDS and No Thanks are independent boycott information sources. Brand cards are a limited manually curated BDS reference, not a live No Thanks dataset.\"),el(\"p\",\"description\",\"Automatic synchronization is only enabled after the source, publication permission and schema have been verified.\"));cards.append(c);return;}\nif(mode===\"sources\"){for(let s of db.sources){if((s.display_name+\" \"+s.publisher_name+\" \"+s.source_family).toLowerCase().includes(q)){cards.append(source(s));count++;}}}\nif(mode===\"brands\"){for(let b of db.campaigns){if((b.target_name+\" \"+b.campaign_tier).toLowerCase().includes(q)){cards.append(brand(b));count++;}}}\nif(!count)cards.append(el(\"p\",\"empty\",error?\"Source database unavailable — no status is verified.\":\"No matching record. This is not proof of certification or boycott clearance.\"));}\nfor(let t of tabs)t.addEventListener(\"click\",function(){mode=t.dataset.tab;for(let b of tabs)b.setAttribute(\"aria-selected\",String(b===t));paint();});\nquery.addEventListener(\"input\",paint);fetch(\"?format=json\",{cache:\"no-store\"}).then(r=>{if(!r.ok)throw Error(\"error\");return r.json();}).then(data=>{db={sources:Array.isArray(data.sources)?data.sources:[],campaigns:Array.isArray(data.campaigns)?data.campaigns:[]};paint();}).catch(()=>{error=true;paint();});\n})();\n\n(function(){\"use strict\";\nconst buttons=[...document.querySelectorAll(\"[data-action]\")],term=document.getElementById(\"flow-q\"),out=document.getElementById(\"found\"),form=document.getElementById(\"flow-form\"),camera=document.getElementById(\"camera\"),nearby=document.getElementById(\"nearby\");\nlet flow=\"product\",stream=null,scanActive=false,video=null,currentLang=\"en\";\nconst translations={\nen:{product:\"Scan a Product\",outlet:\"Find a Restaurant\",alt:\"Find a Local Alternative\",prodTitle:\"Search a product or enter its barcode\",outletTitle:\"Find a restaurant\",altTitle:\"Explore local alternative products\",search:\"Search\",camera:\"Use camera when supported\",nearby:\"Find restaurants nearby\",unknown:\"No verified exact certification evidence available\",notfound:\"No published matching records yet. This does not mean uncertified, unsafe or boycott-free.\",nothing:\"Enter a name or barcode to search.\",loading:\"Checking published entries…\",geo:\"Location was not provided. Search using a restaurant or city name instead.\",unsupported:\"Camera scanner unavailable here. Enter the barcode manually.\",invalid:\"Enter a valid EAN/UPC/GTIN barcode or a product name.\",error:\"Live directory is temporarily unavailable. No status can be confirmed.\",altnote:\"Local alternatives require reviewed origin, exact product equivalence, current certification and source-attributed boycott checks. Unverified products are not recommended.\",located:\"Nearby results are based only on published, geolocated restaurant records.\"},\nsi:{product:\"නිෂ්පාදනයක් පරීක්ෂා කරන්න\",outlet:\"අවන්හලක් සොයන්න\",alt:\"දේශීය විකල්ප සොයන්න\",prodTitle:\"නිෂ්පාදනය හෝ තීරු කේතය සොයන්න\",outletTitle:\"අවන්හලක් සොයන්න\",altTitle:\"දේශීය විකල්ප සොයන්න\",search:\"සොයන්න\",camera:\"කැමරාව භාවිත කරන්න\",nearby:\"අසල අවන්හල් සොයන්න\",unknown:\"සත්‍යාපිත හලාල් සහතික තොරතුරු නොමැත\",notfound:\"අනුමත ලැයිස්තුවේ ගැළපෙන තොරතුරු නොමැත. එයින් හලාල් හෝ හරාම් බව තීරණය කළ නොහැක.\",nothing:\"නමක් හෝ තීරු කේතයක් ඇතුළත් කරන්න.\",loading:\"ප්‍රකාශිත තොරතුරු සොයමින්…\",geo:\"ස්ථානය ලබාගත නොහැක. නමෙන් සොයන්න.\",unsupported:\"කැමරා ස්කෑනරය නොමැත. අතින් කේතය ඇතුළත් කරන්න.\",invalid:\"වලංගු තීරු කේතයක් ඇතුළත් කරන්න.\",error:\"දත්ත සබැඳිය තාවකාලිකව නොමැත.\",altnote:\"දේශීය විකල්ප නිර්දේශ කිරීමට නිෂ්පාදනය සහ සහතික තොරතුරු තහවුරු කළ යුතුය.\",located:\"අසල අවන්හල් සොයනු ලැබේ.\"},\nta:{product:\"பொருளைச் சரிபார்க்கவும்\",outlet:\"உணவகத்தைக் கண்டறியவும்\",alt:\"உள்ளூர் மாற்றைக் கண்டறியவும்\",prodTitle:\"பொருள் பெயர் அல்லது பார்கோடு தேடவும்\",outletTitle:\"உணவகத்தைக் கண்டறியவும்\",altTitle:\"உள்ளூர் மாற்றைப் பார்க்கவும்\",search:\"தேடு\",camera:\"கேமராவைப் பயன்படுத்து\",nearby:\"அருகிலுள்ள உணவகங்கள்\",unknown:\"சரிபார்க்கப்பட்ட ஹலால் சான்று விவரம் இல்லை\",notfound:\"வெளியிடப்பட்ட பட்டியலில் முடிவுகள் இல்லை. இது ஹலால் அல்லது ஹராம் என்பதை நிரூபிக்காது.\",nothing:\"பெயர் அல்லது பார்கோடு உள்ளிடவும்.\",loading:\"வெளியிடப்பட்ட தகவல்கள் தேடப்படுகின்றன…\",geo:\"இருப்பிடம் கிடைக்கவில்லை. பெயரால் தேடவும்.\",unsupported:\"கேமரா ஸ்கேன் கிடைக்கவில்லை. பார்கோடை கைமுறையாக உள்ளிடவும்.\",invalid:\"செல்லுபடியாகும் பார்கோடை உள்ளிடவும்.\",error:\"தரவு சேவை தற்போது கிடைக்கவில்லை.\",altnote:\"உள்ளூர் மாற்றுகளுக்கு தயாரிப்பு மற்றும் சான்று சரிபார்ப்பு தேவை.\",located:\"அருகிலுள்ள உணவகப் பதிவுகளைத் தேடுகிறது.\"}};\nlet strings=translations.en;\nfunction text(s){out.replaceChildren(document.createTextNode(s));}\nfunction checkGTIN(s){if(!/^\\d{8}$|^\\d{12,14}$/.test(s))return false;let z=0;for(let i=s.length-2,j=0;i>=0;i--,j++)z+=Number(s[i])*(j%2?1:3);return (10-z%10)%10===Number(s[s.length-1]);}\nfunction apply(){strings=translations[currentLang]||translations.en;document.getElementById(\"product-label\").textContent=strings.product;document.getElementById(\"outlet-label\").textContent=strings.outlet;document.getElementById(\"alt-label\").textContent=strings.alt;document.getElementById(\"flow-title\").textContent=flow===\"product\"?strings.prodTitle:flow===\"outlet\"?strings.outletTitle:strings.altTitle;document.getElementById(\"flow-search\").textContent=strings.search;camera.textContent=strings.camera;nearby.textContent=strings.nearby;document.documentElement.lang=currentLang;const localText={\"en\":{\"sources\":\"Sources\",\"brands\":\"Brands\",\"about\":\"About\",\"searchSource\":\"Search source or brand\",\"heading\":\"Explore evidence and brand references\",\"caution\":\"Missing information is unknown, not a halal approval or boycott clearance. Always check the original authority and exact product or certificate.\"},\"si\":{\"sources\":\"මූලාශ්‍ර\",\"brands\":\"වෙළඳ නාම\",\"about\":\"තොරතුරු\",\"searchSource\":\"මූලාශ්‍ර හෝ වෙළඳ නාම සොයන්න\",\"heading\":\"සහතික මූලාශ්‍ර සහ වෙළඳ නාම\",\"caution\":\"තොරතුරු නොමැති වීමෙන් හලාල් අනුමැතිය හෝ වර්ජන රහිත බව තහවුරු නොවේ. නිල මූලාශ්‍රය පරීක්ෂා කරන්න.\"},\"ta\":{\"sources\":\"ஆதாரங்கள்\",\"brands\":\"பிராண்டுகள்\",\"about\":\"விவரங்கள்\",\"searchSource\":\"ஆதாரம் அல்லது பிராண்டைத் தேடவும்\",\"heading\":\"சான்றுகள் மற்றும் பிராண்டு விவரங்கள்\",\"caution\":\"தகவல் இல்லை என்பது ஹலால் ஒப்புதல் அல்லது புறக்கணிப்பிலிருந்து விலக்கு எனப் பொருளல்ல. அதிகாரப்பூர்வ ஆதாரத்தைச் சரிபார்க்கவும்.\"}};const localLabels=localText[currentLang]||localText.en;document.querySelector('[data-tab=\"sources\"]').textContent=localLabels.sources;document.querySelector('[data-tab=\"brands\"]').textContent=localLabels.brands;document.querySelector('[data-tab=\"about\"]').textContent=localLabels.about;document.getElementById(\"label\").textContent=localLabels.searchSource;document.getElementById(\"directory-title\").textContent=localLabels.heading;document.getElementById(\"notice\").textContent=localLabels.caution;camera.hidden=flow!==\"product\";nearby.hidden=flow!==\"outlet\";term.placeholder=flow===\"outlet\"?\"Restaurant or city\":flow===\"product\"?\"Product or barcode\":\"Product category or name\";document.getElementById(\"location-note\").textContent=flow===\"outlet\"?\"Location is requested only if you tap nearby.\":\"Search queries are not stored in Muslim Lanka's catalog. Requests are processed by the hosting service.\";out.replaceChildren();if(flow===\"alternative\")text(strings.altnote);}\nfunction stop(){scanActive=false;if(stream){for(let t of stream.getTracks())t.stop();stream=null;}if(video){video.remove();video=null;}}\nbuttons.forEach(b=>b.addEventListener(\"click\",()=>{stop();flow=b.dataset.action;buttons.forEach(t=>t.setAttribute(\"aria-pressed\",String(t===b)));apply();term.focus();}));\ndocument.getElementById(\"lang\").addEventListener(\"change\",e=>{currentLang=e.target.value;apply();});\nfunction resultCard(item){\n const card=document.createElement(\"article\");card.className=\"found-card\";\n const title=document.createElement(\"h3\");title.textContent=item.name||\"Published record\";\n const sub=document.createElement(\"div\");sub.className=\"muted\";sub.textContent=[item.brand,item.category,item.pack_size,item.city].filter(Boolean).join(\" · \");card.append(title,sub);\n const pill=(label,confirmed)=>{const b=document.createElement(\"span\");b.className=\"status\";b.style.cssText=\"display:inline-block;margin:7px 6px 0 0;white-space:normal;line-height:1.4;\"+(confirmed?\"background:#e2f3e8;color:#225a3e;\":\"\");b.textContent=label;card.append(b);};\n const link=(value,label)=>{try{const u=new URL(value);if(u.protocol!==\"https:\"||u.username||u.password)return;const a=document.createElement(\"a\");a.href=u.href;a.target=\"_blank\";a.rel=\"noopener noreferrer\";a.textContent=label+\" ↗\";a.className=\"external\";card.append(a);}catch{}};\n if(item.recommendation_status===\"unverified_candidate\")pill(\"Search candidate only — NOT a validated alternative\",false);\n if(item.external_catalog?.provider===\"Open Food Facts\"){pill(\"Product identification: Open Food Facts — NOT halal certification\",false);link(item.external_catalog.source_url,\"View Open Food Facts record (ODbL attribution)\");}\n const cert=item.certification||{};\n pill(cert.status===\"verified_current\"?\"Halal certificate: reviewed\":\"Halal certificate: unknown\",cert.status===\"verified_current\");\n if(cert.status===\"verified_current\")link(cert.source_url,\"Certificate evidence\");\n if(item.operator_declaration?.status===\"operator_declared\"){pill(\"Operator-declared halal — NOT certification\",false);link(item.operator_declaration.source_url,\"Operator statement\");}\n if(item.business_ownership?.status===\"voluntarily_declared\")pill(\"Business voluntarily declared Muslim ownership — NOT certification\",false);\n if(item.origin?.status===\"sri_lankan_manufactured\")pill(\"Sri Lankan manufacture — reviewed claim\",true);\n if(item.origin?.status===\"sri_lankan_owned\")pill(\"Sri Lankan-owned — reviewed claim\",true);\n const b=item.campaign_reference;\n if(b?.status===\"brand_name_match_only\"&&Array.isArray(b.matches)&&b.matches.length){\n  for(const m of b.matches){pill(\"BDS guide: possible brand-name match (\"+m.tier+\")\",false);link(m.source_url,\"Read dated BDS guide\");}\n  const caution=document.createElement(\"p\");caution.className=\"muted\";caution.textContent=\"Name match only. Ownership, franchise and exact product status are NOT confirmed.\";card.append(caution);\n }else pill(\"Selected boycott-source status: unknown\",false);\n if(item.kind===\"outlet\"&&(item.address||item.city)){const place=[item.name,item.address,item.city].filter(Boolean).join(\", \");const map=document.createElement(\"a\");map.href=\"https://www.google.com/maps/search/?api=1&query=\"+encodeURIComponent(place);map.target=\"_blank\";map.rel=\"noopener noreferrer\";map.className=\"external\";map.textContent=\"Find on Maps ↗\";card.append(map);}\n return card;\n}\nasync function go(q,coords){out.replaceChildren();const mode=coords?\"nearby\":\"lookup\";const reqBody={kind:flow===\"outlet\"?\"outlet\":\"product\",q,intent:flow};if(coords){reqBody.lat=coords.latitude;reqBody.lng=coords.longitude;}\ntext(strings.loading);try{const response=await fetch(\"?api=\"+mode,{method:\"POST\",headers:{\"content-type\":\"application/json\"},body:JSON.stringify(reqBody),cache:\"no-store\"});if(!response.ok)throw Error(\"HTTP \"+response.status);const data=await response.json();out.replaceChildren();if(!Array.isArray(data.items)||!data.items.length){text(flow===\"alternative\"?strings.altnote+\" No reviewed equivalent alternative is currently available.\":strings.notfound);return;}if(flow===\"alternative\"){const caution=document.createElement(\"p\");caution.className=\"notice\";caution.textContent=strings.altnote+\" These are search candidates, not approved equivalent alternatives.\";out.append(caution);}for(const item of data.items)out.append(resultCard(item));}catch{ text(strings.error);}}\nform.addEventListener(\"submit\",e=>{e.preventDefault();stop();const q=term.value.trim();if(!q){text(strings.nothing);return;}if(flow===\"product\"&&/^\\d+$/.test(q)&&!checkGTIN(q)){text(strings.invalid);return;}go(q,null);});\nnearby.addEventListener(\"click\",()=>{if(!navigator.geolocation){text(strings.geo);return;}text(strings.loading);navigator.geolocation.getCurrentPosition(x=>go(term.value.trim(),x.coords),()=>text(strings.geo),{enableHighAccuracy:false,timeout:9000,maximumAge:60000});});\ncamera.addEventListener(\"click\",async()=>{stop();if(!(\"BarcodeDetector\" in window)||!navigator.mediaDevices?.getUserMedia){text(strings.unsupported);return;}try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:\"environment\"}},audio:false});video=document.createElement(\"video\");video.muted=true;video.playsInline=true;video.autoplay=true;video.style.cssText=\"display:block;max-width:100%;max-height:250px;margin-top:10px;border-radius:10px\";video.srcObject=stream;out.replaceChildren(video);await video.play();const scanner=new BarcodeDetector({formats:[\"ean_8\",\"ean_13\",\"upc_a\",\"upc_e\",\"itf\",\"code_128\"]});scanActive=true;const until=Date.now()+20000;async function tick(){if(!scanActive||!video)return;if(Date.now()>until){stop();text(strings.unsupported);return;}try{const codes=await scanner.detect(video);const first=codes.find(c=>c.rawValue&&checkGTIN(c.rawValue));if(first){term.value=first.rawValue;stop();go(first.rawValue,null);return;}}catch{}if(scanActive)requestAnimationFrame(tick);}requestAnimationFrame(tick);}catch{stop();text(strings.unsupported);}});\ndocument.addEventListener(\"visibilitychange\",()=>{if(document.hidden)stop();});window.addEventListener(\"pagehide\",stop);\napply();\n})();\n\n(function(){\nconst box=document.getElementById(\"coverage\");\nconst wording={\nen:(p,o)=>\"Published directory records: \"+p+\" products · \"+o+\" restaurants. A published listing does NOT mean halal-certified.\",\nsi:(p,o)=>\"පළ කළ දත්ත: නිෂ්පාදන \"+p+\" · අවන්හල් \"+o+\". ලැයිස්තුගත වීම හලාල් සහතිකයක් නොවේ.\",\nta:(p,o)=>\"வெளியிடப்பட்ட பதிவுகள்: பொருட்கள் \"+p+\" · உணவகங்கள் \"+o+\". பட்டியலில் இருப்பது ஹலால் சான்று அல்ல.\"\n};\nlet coverage=null;\nfunction update(){\n const locale=document.getElementById(\"lang\")?.value||\"en\";\n if(!coverage){box.textContent=locale===\"ta\"?\"பதிவு நிலை தற்போது கிடைக்கவில்லை.\":locale===\"si\"?\"ලැයිස්තු තත්ත්වය ලබාගත නොහැක.\":\"Directory coverage is unavailable; no verification can be inferred.\";return;}\n const p=Number(coverage.published_products),o=Number(coverage.published_restaurants);\n if(!Number.isSafeInteger(p)||!Number.isSafeInteger(o)||p<0||o<0){coverage=null;update();return;}\n box.textContent=(wording[locale]||wording.en)(p,o);\n}\ndocument.getElementById(\"lang\")?.addEventListener(\"change\",update);\nfetch(\"?api=status\",{cache:\"no-store\"}).then(x=>{if(!x.ok)throw Error(\"Unavailable\");return x.json();}).then(data=>{coverage=data?.coverage||null;update();}).catch(()=>{coverage=null;update();});\n})();</script></body></html>";
const MOSQUE_SNAPSHOT_DATA=@@MOSQUE_SNAPSHOT@@;

const SETTINGS_DEFAULTS={announcement:{enabled:false,level:"info",text:{en:"",ta:"",si:""},expires_at:null},hijri:{enabled:true,offset_days:0},discover:{enabled:true}};
function settingsText(x){return typeof x==="string"?x.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,280):""}
function sanitizeSettings(r){const o=JSON.parse(JSON.stringify(SETTINGS_DEFAULTS));if(!r||typeof r!=="object")return o;const a=r.announcement;if(a&&typeof a==="object"){o.announcement.enabled=a.enabled===true;o.announcement.level=a.level==="important"?"important":"info";for(const l of ["en","ta","si"])o.announcement.text[l]=settingsText(a.text?.[l]);o.announcement.expires_at=typeof a.expires_at==="string"&&Number.isFinite(Date.parse(a.expires_at))?new Date(a.expires_at).toISOString():null;}const hj=r.hijri;if(hj&&typeof hj==="object"){o.hijri.enabled=hj.enabled!==false;const n=Number(hj.offset_days);o.hijri.offset_days=Number.isInteger(n)&&n>=-2&&n<=2?n:0;}if(r.discover&&typeof r.discover==="object")o.discover.enabled=r.discover.enabled!==false;return o;}
async function publicSettings(){try{const rows=await query("app_settings","key,value,updated_at","key.asc");const asOf=rows.map(x=>x.updated_at).filter(x=>typeof x==="string").sort().pop()||null;const raw=Object.fromEntries(rows.filter(x=>x&&typeof x.key==="string").map(x=>[x.key,x.value]));return {settings:{...sanitizeSettings(raw),maps:mapsSetting(),photos:{enabled:!(raw.photos&&typeof raw.photos==="object"&&raw.photos.enabled===false)},fajr:{enabled:!(raw.fajr&&typeof raw.fajr==="object"&&raw.fajr.enabled===false)},live:{enabled:!!(raw.live&&typeof raw.live==="object"&&raw.live.enabled===true)}},source:"database",as_of:asOf};}catch{return {settings:{...sanitizeSettings(null),maps:mapsSetting(),photos:{enabled:true},fajr:{enabled:true},live:{enabled:false}},source:"defaults",as_of:null};}}
function mapsSetting(){const k=Deno.env.get("MAPTILER_KEY")||"";return /^[A-Za-z0-9_-]{10,80}$/.test(k)?{enabled:true,tiles:"https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key="+k}:{enabled:false,tiles:""};}
function placesKey(){const k=Deno.env.get("GOOGLE_PLACES_KEY")||"";return /^[A-Za-z0-9_-]{20,80}$/.test(k)?k:"";}
const MOSQUE_INDEX=new Map(MOSQUE_SNAPSHOT_DATA.items.map(x=>[x.osm_type+"/"+x.osm_id,x]));
async function serviceRpc(fn,body){const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)throw Error("service unavailable");const r=await fetch(new URL("/rest/v1/rpc/"+fn,url),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error("rpc "+r.status);const t=await r.text();return t?JSON.parse(t):null;}
function metersApart(a,b,c,d){const r=x=>x*Math.PI/180,s=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;return 6371000*2*Math.asin(Math.sqrt(s));}
async function googlePlaceFor(key,m,gk){let cached=null;try{cached=await serviceRpc("mosque_place_get",{p_osm_key:key});}catch{}
 if(cached&&typeof cached==="object"){if(cached.place_id)return cached.place_id;const age=Date.now()-Date.parse(cached.checked_at||"");if(age<30*86400000)return null;}
 const r=await fetch("https://places.googleapis.com/v1/places:searchText",{method:"POST",headers:{"content-type":"application/json","X-Goog-Api-Key":gk,"X-Goog-FieldMask":"places.id,places.location"},body:JSON.stringify({textQuery:m.unnamed?"mosque":m.name+" mosque",includedType:"mosque",maxResultCount:1,locationBias:{circle:{center:{latitude:m.lat,longitude:m.lon},radius:200}}}),signal:AbortSignal.timeout(6000)});
 if(!r.ok)throw Error("search "+r.status);
 const p=(await r.json())?.places?.[0];const ok=p&&typeof p.id==="string"&&/^[A-Za-z0-9_-]{10,255}$/.test(p.id)&&p.location&&Number.isFinite(p.location.latitude)&&Number.isFinite(p.location.longitude)&&metersApart(m.lat,m.lon,p.location.latitude,p.location.longitude)<=250;
 const id=ok?p.id:null;try{await serviceRpc("mosque_place_put",{p_osm_key:key,p_place_id:id});}catch{}return id;}
async function mosquePhoto(key){const gk=placesKey(),m=MOSQUE_INDEX.get(key);if(!gk||!m)return {photo:null};const id=await googlePlaceFor(key,m,gk);if(!id)return {photo:null};
 const d=await fetch("https://places.googleapis.com/v1/places/"+encodeURIComponent(id),{headers:{"X-Goog-Api-Key":gk,"X-Goog-FieldMask":"photos"},signal:AbortSignal.timeout(6000)});if(!d.ok)throw Error("details "+d.status);
 const ph=(await d.json())?.photos?.[0];if(!ph||typeof ph.name!=="string"||!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(ph.name))return {photo:null};
 const media=await fetch("https://places.googleapis.com/v1/"+ph.name+"/media?maxWidthPx=240&maxHeightPx=240&skipHttpRedirect=true",{headers:{"X-Goog-Api-Key":gk},signal:AbortSignal.timeout(6000)});if(!media.ok)throw Error("media "+media.status);
 const uri=(await media.json())?.photoUri;if(typeof uri!=="string"||!/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//.test(uri))return {photo:null};
 const credit=(Array.isArray(ph.authorAttributions)?ph.authorAttributions:[]).slice(0,2).map(a=>{const n=typeof a?.displayName==="string"?a.displayName.replace(/[\u0000-\u001f]/g,"").slice(0,80):"";let u=typeof a?.uri==="string"?a.uri:"";if(u.startsWith("//"))u="https:"+u;return {name:n,uri:/^https:\/\/(www\.|maps\.)?google\.com\//.test(u)?u:""};}).filter(a=>a.name);
 return {photo:{uri,credit}};}
const PHOTO_UA="MuslimLankaSalah/27 (+https://muslim-lanka-live.vercel.app)";
const photoMemo=new Map();
function cleanText(x,n){return typeof x==="string"?x.replace(/<[^>]*>/g," ").replace(/&amp;/gi,"&").replace(/&[a-z#0-9]+;/gi," ").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,n):"";}
async function getJson(url,headers={}){const r=await fetch(url,{headers:{"user-agent":PHOTO_UA,accept:"application/json",...headers},signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error("upstream "+r.status);return r.json();}
async function ownerPhoto(key){const url=Deno.env.get("SUPABASE_URL")||"";if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(url))return null;
 const uri=url.replace(/\/$/,"")+"/storage/v1/object/public/mosque-photos/"+key.replace("/","-")+".jpg";
 const r=await fetch(uri,{method:"HEAD",signal:AbortSignal.timeout(5000)});if(r.status===400||r.status===404)return null;if(!r.ok)throw Error("storage "+r.status);
 if(!/^image\//.test(r.headers.get("content-type")||""))return null;const v=Date.parse(r.headers.get("last-modified")||"");
 return {uri:uri+(Number.isFinite(v)?"?v="+Math.floor(v/1000):""),credit:[],source:"owner"};}
function commonsFile(tags){const f=x=>{x=typeof x==="string"?x.trim():"";if(/^File:[^|#<>[\]{}]{1,240}$/i.test(x))return "File:"+x.slice(5);let mm=x.match(/^https?:\/\/commons\.(?:m\.)?wikimedia\.org\/wiki\/(File:[^?#]{1,240})$/i);if(mm)return decodeURIComponent(mm[1]).replace(/_/g," ");mm=x.match(/^https?:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]{1,240})/i);return mm?"File:"+decodeURIComponent(mm[1]).replace(/_/g," "):"";};
 return f(tags.wikimedia_commons)||f(tags.image)||"";}
async function wikimediaPhoto(key){const [type,id]=key.split("/");const el=(await getJson("https://api.openstreetmap.org/api/0.6/"+type+"/"+id+".json"))?.elements?.[0];const tags=el&&typeof el.tags==="object"&&el.tags?el.tags:{};
 let file=commonsFile(tags);
 if(!file&&typeof tags.wikidata==="string"&&/^Q[0-9]{1,12}$/.test(tags.wikidata)){const c=await getJson("https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&property=P18&entity="+tags.wikidata);const v=c?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;if(typeof v==="string"&&v.length<=240&&!/[|#<>[\]{}]/.test(v))file="File:"+v;}
 if(!file)return null;
 const q=await getJson("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=240&titles="+encodeURIComponent(file));
 const page=Object.values(q?.query?.pages||{})[0],ii=page?.imageinfo?.[0];if(!ii||!/^image\/(jpeg|png|webp)$/.test(ii.mime||""))return null;
 const uri=ii.thumburl;if(typeof uri!=="string"||!/^https:\/\/upload\.wikimedia\.org\//.test(uri))return null;
 const author=cleanText(ii.extmetadata?.Artist?.value,80)||"Wikimedia Commons contributor",lic=cleanText(ii.extmetadata?.LicenseShortName?.value,40);
 const link=typeof ii.descriptionurl==="string"&&/^https:\/\/commons\.wikimedia\.org\/wiki\//.test(ii.descriptionurl)?ii.descriptionurl:"";
 return {uri,credit:[{name:author+(lic?" ("+lic+")":""),uri:link}],source:"wikimedia"};}
function mapillaryToken(){const t=Deno.env.get("MAPILLARY_TOKEN")||"";return /^MLY\|[0-9]{5,25}\|[A-Za-z0-9]{20,64}$/.test(t)?t:"";}
async function mapillaryPhoto(m){const t=mapillaryToken();if(!t)return null;const d=0.0008;
 const j=await getJson("https://graph.mapillary.com/images?fields=id,thumb_256_url,creator,geometry&limit=25&bbox="+[m.lon-d,m.lat-d,m.lon+d,m.lat+d].map(x=>x.toFixed(6)).join(","),{authorization:"OAuth "+t});
 let best=null;for(const x of Array.isArray(j?.data)?j.data:[]){const c=x?.geometry?.coordinates;if(!Array.isArray(c)||!Number.isFinite(c[0])||!Number.isFinite(c[1])||typeof x.thumb_256_url!=="string"||!/^https:\/\/[a-z0-9.-]+\.fbcdn\.net\//.test(x.thumb_256_url)||!/^[0-9]{1,25}$/.test(String(x.id)))continue;const dist=metersApart(m.lat,m.lon,c[1],c[0]);if(dist<=90&&(!best||dist<best.dist))best={x,dist};}
 if(!best)return null;const who=cleanText(best.x.creator?.username,60)||"Mapillary contributor";
 return {uri:best.x.thumb_256_url,credit:[{name:who+" (CC BY-SA)",uri:"https://www.mapillary.com/app/?pKey="+best.x.id}],source:"mapillary"};}
async function freePhoto(key){const m=MOSQUE_INDEX.get(key);const hit=photoMemo.get(key);if(hit&&Date.now()-hit.t<3600000)return hit.res;
 let failed=false,photo=null;
 const steps=[()=>ownerPhoto(key),async()=>placesKey()?((await mosquePhoto(key)).photo||null):null,()=>wikimediaPhoto(key),()=>mapillaryPhoto(m)];
 for(const step of steps){try{const p=await step();if(p){photo=p.source?p:{...p,source:"google"};break;}}catch{failed=true}}
 const res={photo};if(photo||!failed){if(photoMemo.size>2000)photoMemo.clear();photoMemo.set(key,{t:Date.now(),res});}
 if(!photo&&failed)throw Error("all sources failed");return res;}
let hacMemo=null;
async function hacDirectory(){if(hacMemo&&Date.now()-hacMemo.t<600000)return hacMemo.d;
 const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!key)throw Error("Missing public gateway");
 const r=await fetch(new URL("/rest/v1/rpc/hac_directory_public",base),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json",accept:"application/json"},body:"{}",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("hac directory "+r.status);
 const d=await r.json();if(!d||typeof d!=="object"||d.format!==1||!Array.isArray(d.brands))throw Error("Invalid hac directory");
 hacMemo={t:Date.now(),d};return d;}
// v56: boycott scanner data (named sources, their levels and words, ownership chains, Sri Lanka operators), read through bc_public.
let bcMemo=null;
async function bcDirectory(){if(bcMemo&&Date.now()-bcMemo.t<600000)return bcMemo.d;
 const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!key)throw Error("Missing public gateway");
 const r=await fetch(new URL("/rest/v1/rpc/bc_public",base),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json",accept:"application/json"},body:"{}",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("boycott data "+r.status);
 const d=await r.json();if(!d||typeof d!=="object"||d.format!==1||!Array.isArray(d.entities)||!Array.isArray(d.listings)||!Array.isArray(d.links))throw Error("Invalid boycott data");
 bcMemo={t:Date.now(),d};return d;}
// v41: forgiving search over all question titles (typos, plurals, prefixes, partial matches), in memory for 6 hours.
const QA_STOP=new Set("a an and are as at be by can do does for from he her his how i if in is it me my no not of on or she that the their there they this to was we what when which who why will with you your".split(" "));
let qaIdx=null,qaIdxLoading=null;
function qaSkel(w){return w.replace(/ee|ie/g,"i").replace(/oo|ou/g,"u").replace(/aa/g,"a").replace(/ck|c|q/g,"k").replace(/ph/g,"f").replace(/([bcdfgjklmnpqrstvwxz])h/g,"$1").replace(/(.)\1+/g,"$1");}
function qaStem(w){return w.length<5?w:w.replace(/(ings|ing|ers|er|ed|ies|es|s)$/,"").replace(/(.)\1$/,"$1");}
function qaNorm(s){return String(s??"").normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/['’`ʿʾ]/g,"").replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();} // \p{M} keeps Tamil vowel signs
function qaLev(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let pp=null,prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const cur=[i];let best=i;for(let j=1;j<=b.length;j++){let v=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
  if(pp&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,pp[j-2]+1);cur.push(v);if(v<best)best=v;}
  if(best>max)return max+1;pp=prev;prev=cur;}return prev[b.length];}
async function qaIndexLoad(){if(qaIdx&&Date.now()-qaIdx.t<21600000)return qaIdx;if(qaIdxLoading)return qaIdxLoading;
 qaIdxLoading=(async()=>{try{const base=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!anon)throw Error("Missing public gateway");
  const r=await fetch(new URL("/rest/v1/rpc/qa_index_public",base),{method:"POST",headers:{apikey:anon,authorization:"Bearer "+anon,"content-type":"application/json",accept:"application/json"},body:"{}",signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error("qa index "+r.status);const d=await r.json();if(!d||d.format!==1||!Array.isArray(d.questions)||!d.questions.length)throw Error("Invalid qa index");
  const titles=[],post=new Map();for(const q of d.questions){if(!Array.isArray(q)||!Number.isInteger(q[0])||typeof q[1]!=="string")continue;const ta=typeof q[3]==="string"&&q[3]?q[3].slice(0,400):null,i=titles.length,norm=qaNorm(q[1]+(ta?" "+ta:""));titles.push({id:q[0],title:q[1].slice(0,300),ta,norm});
   for(const w of new Set(norm.split(" ")))if(w){let a=post.get(w);if(!a)post.set(w,a=[]);a.push(i);}}
  qaIdx={t:Date.now(),titles,post,vocab:[...post.keys()]};return qaIdx;}finally{qaIdxLoading=null;}})();return qaIdxLoading;}
// Cost of each vocabulary word for one query word: 0 exact, small for prefix/plural, more for 1-2 letter typos.
function qaWordCosts(idx,q){const out=new Map(),max=q.length>=8?2:q.length>=4?1:0,qs=qaSkel(q),qst=qaStem(q);
 for(const w of idx.vocab){let c=-1;if(w===q)c=0;else if(q.length>=4&&(qaSkel(w)===qs||(qst.length>=3&&qaStem(w)===qst)))c=0.3;else if(q.length>=3&&w.startsWith(q))c=0.2;else if(w.length>=4&&q.startsWith(w)&&q.length-w.length<=2)c=0.3;
  else if(max){const d=qaLev(q,w,max);if(d<=max)c=0.6*d;}if(c>=0)out.set(w,c);}return out;}
function qaFuzzy(idx,text,limit=60){const qn=qaNorm(text),all=qn.split(" ").filter(w=>w.length>1).slice(0,8);if(!all.length)return [];
 const words=all.filter(w=>!QA_STOP.has(w)).length?all.filter(w=>!QA_STOP.has(w)):all;const best=new Map();
 words.forEach((qw,k)=>{for(const [w,c] of qaWordCosts(idx,qw))for(const i of idx.post.get(w)){let s=best.get(i);if(!s)best.set(i,s=new Array(words.length).fill(null));if(s[k]===null||c<s[k])s[k]=c;}});
 const need=words.length<=2?1:Math.ceil(words.length*0.6),rows=[];
 for(const [i,s] of best){const hit=s.filter(c=>c!==null);if(hit.length<need)continue;const t=idx.titles[i];rows.push({t,m:hit.length,c:hit.reduce((a,b)=>a+b,0),p:qn.length>3&&t.norm.includes(qn)?1:0});}
 rows.sort((a,b)=>b.m-a.m||b.p-a.p||a.c-b.c||b.t.id-a.t.id);return rows.slice(0,limit).map(r=>[r.t.id,r.t.title,[],r.t.ta]);}
const qaMemo=new Map();
async function qaRpc(fn,args,key,ttl,shape=d=>d){const hit=qaMemo.get(key);if(hit&&Date.now()-hit.t<ttl)return hit.d;
 const base=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!anon)throw Error("Missing public gateway");
 const r=await fetch(new URL("/rest/v1/rpc/"+fn,base),{method:"POST",headers:{apikey:anon,authorization:"Bearer "+anon,"content-type":"application/json",accept:"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error(fn+" "+r.status);
 let d=await r.json();if(!d||typeof d!=="object"||d.format!==2)throw Error("Invalid "+fn);d=shape(d);
 if(qaMemo.size>400)qaMemo.delete(qaMemo.keys().next().value);qaMemo.set(key,{t:Date.now(),d});return d;}
// v40: masjid facilities. Approved rows are public (anon read); suggestions go to a private review queue.
const FACILITY_IDS=["ladies_prayer","vehicle_parking","wheelchair_access","ladies_washroom"];
let facilityMemo=null;
async function masjidFacilities(){if(facilityMemo&&Date.now()-facilityMemo.t<120000)return facilityMemo.d;
 const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!key)throw Error("Missing public gateway");
 const q=new URL("/rest/v1/masjid_facilities",base);q.searchParams.set("select","osm_key,facility,checked_on,source");q.searchParams.set("available","eq.true");q.searchParams.set("order","osm_key.asc,facility.asc");q.searchParams.set("limit","20000");
 const r=await fetch(q,{headers:{apikey:key,authorization:"Bearer "+key,accept:"application/json"},signal:AbortSignal.timeout(7000)});
 if(!r.ok)throw Error("facilities "+r.status);const rows=await r.json();if(!Array.isArray(rows))throw Error("Invalid facilities");
 const items=rows.filter(x=>x&&MOSQUE_INDEX.has(x.osm_key)&&FACILITY_IDS.includes(x.facility)&&/^\d{4}-\d{2}-\d{2}$/.test(x.checked_on)&&["community","owner"].includes(x.source)).map(x=>({k:x.osm_key,f:x.facility,d:x.checked_on,s:x.source}));
 const d={format:1,items};facilityMemo={t:Date.now(),d};return d;}
async function facilitySuggest(req){
 const text=await req.text();if(text.length>2000)return send({error:"Too large"},413);
 let b;try{b=JSON.parse(text)}catch{return send({error:"Invalid JSON"},400)}
 const osm=typeof b?.osm==="string"?b.osm:"",dev=typeof b?.device==="string"?b.device:"",items=Array.isArray(b?.items)?b.items:null;
 const m=MOSQUE_INDEX.get(osm);
 if(!m||!/^[A-Za-z0-9_-]{22,64}$/.test(dev)||!items||items.length<1||items.length>4)return send({error:"Invalid suggestion"},400);
 const clean=[],seen=new Set();for(const x of items){if(!x||typeof x!=="object"||!FACILITY_IDS.includes(x.facility)||typeof x.available!=="boolean"||seen.has(x.facility))return send({error:"Invalid suggestion"},400);seen.add(x.facility);clean.push({facility:x.facility,available:x.available});}
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("ml-facility-v1:"+dev))),x=>x.toString(16).padStart(2,"0")).join("");
 const name=(typeof m.name==="string"&&m.name.trim()?m.name.trim():"Unnamed mosque").slice(0,200);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)return send({error:"Suggestions unavailable"},503);
 try{const r=await fetch(new URL("/rest/v1/rpc/masjid_facility_suggest",url),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify({p_osm_key:osm,p_name:name,p_items:clean,p_device_hash:hash}),signal:AbortSignal.timeout(6000)});
  if(r.ok){const j=await r.json().catch(()=>null);return send({saved:Number(j?.saved)||clean.length});}
  const e=await r.json().catch(()=>({}));if(e&&e.code==="54000")return send({error:"Too many suggestions"},429);
  return send({error:"Suggestions unavailable"},503);
 }catch{return send({error:"Suggestions unavailable"},503)}}
// LIVE (phase 1, docs/LIVE-PLAN.md): only published items, read through live_feed_public / live_item_public (anon) and
// checked again here before they reach a phone. Reader reports go to live_report through the service role with a hashed device id.
// Must match private.live_categories() (newest migration that defines it); test-live-server.mjs checks this.
const LIVE_CATS=["official","community","local","education","jobs","halal","alerts","hajj","events","services","laws","utilities","health","transport","welfare","tax","trade","consumer","civic","news"],LIVE_LANGS=["en","ta","si"];
const LIVE_DISTRICTS=new Set(["ampara","anuradhapura","badulla","batticaloa","colombo","galle","gampaha","hambantota","jaffna","kalutara","kandy","kegalle","kilinochchi","kurunegala","mannar","matale","matara","monaragala","mullaitivu","nuwaraeliya","polonnaruwa","puttalam","ratnapura","trincomalee","vavuniya"]);
let liveMemo=null;const liveItemMemo=new Map();
async function liveRpc(fn,args){const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!key)throw Error("Missing public gateway");
 const r=await fetch(new URL("/rest/v1/rpc/"+fn,base),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json",accept:"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(7000)});
 if(!r.ok)throw Error(fn+" "+r.status);return await r.json();}
function liveText(v,max){return typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,max):""}
function liveDate(v){return typeof v==="string"&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():undefined}
function liveClean(x){
 if(!x||typeof x!=="object"||!Number.isSafeInteger(x.id)||x.id<1||!LIVE_CATS.includes(x.c)||!x.t||typeof x.t!=="object")return null;
 const t={},s={};for(const l of LIVE_LANGS){const a=liveText(x.t[l],200);if(a)t[l]=a;const b=liveText(x.s?.[l],600);if(b)s[l]=b;}
 if(!Object.keys(t).length)return null;
 let u;if(typeof x.u==="string"&&x.u.length<=600){try{const q=new URL(x.u);if(q.protocol==="https:"&&!q.username&&!q.password)u=q.href;}catch{}}
 const o={id:x.id,c:x.c,t,src:liveText(x.src,120)||"Muslim Lanka"};
 if(Object.keys(s).length)o.s=s;
 const d=Array.isArray(x.d)?x.d.filter(v=>LIVE_DISTRICTS.has(v)).slice(0,25):[];if(d.length)o.d=d;
 if(x.p===1)o.p=1;if(x.r===1||x.r===2)o.r=x.r;if(LIVE_LANGS.includes(x.l))o.l=x.l;if(u)o.u=u;
 // v46-v48 fields: regional scope, date taken from the notice, official source, source id, news teaser
 if(x.sc==="r"&&d.length)o.sc="r";if(x.ad===1)o.ad=1;if(x.of===1)o.of=1;if(typeof x.si==="string"&&/^[a-z0-9-]{2,40}$/.test(x.si))o.si=x.si;
 if(x.c==="news"){const tz=liveText(x.x,220);if(tz)o.x=tz;}
 for(const k of ["at","up","ev","dl","ex"]){const v=liveDate(x[k]);if(v)o[k]=v;}
 return o;}
async function liveFeed(){if(liveMemo&&Date.now()-liveMemo.t<60000)return liveMemo.d;
 const raw=await liveRpc("live_feed_public",{});if(!raw||raw.format!==1||!Array.isArray(raw.items))throw Error("Invalid live feed");
 const d={format:1,as_of:liveDate(raw.as_of)||new Date().toISOString(),items:raw.items.slice(0,400).map(liveClean).filter(Boolean)};liveMemo={t:Date.now(),d};return d;}
async function liveItem(id){const hit=liveItemMemo.get(id);if(hit&&Date.now()-hit.t<60000)return hit.d;
 const d=liveClean(await liveRpc("live_item_public",{p_id:id}));
 if(liveItemMemo.size>300)liveItemMemo.delete(liveItemMemo.keys().next().value);liveItemMemo.set(id,{t:Date.now(),d});return d;}
// v57: boycott reports ("missing brand", "this is wrong") and the monthly source-link check. Both use the service role on the
// server only; the device id is hashed before it leaves this function. The link check does work only when the database says a
// check is due (once a month), so extra calls from anyone do nothing.
async function bcService(fn,args){const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)throw Error("no service");
 return await fetch(new URL("/rest/v1/rpc/"+fn,url),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});}
async function bcReport(req){
 const text=await req.text();if(text.length>1500)return send({error:"Too large"},413);
 let b;try{b=JSON.parse(text)}catch{return send({error:"Invalid JSON"},400)}
 const kind=b?.kind,ent=b?.entity??null,code=b?.barcode??null,brand=b?.brand??null,note=b?.note??null,dev=typeof b?.device==="string"?b.device:"";
 const str=(v,n)=>v===null||(typeof v==="string"&&v.length<=n);
 if(!["missing","wrong","outdated","other"].includes(kind)||!/^[A-Za-z0-9_-]{22,64}$/.test(dev)||!(ent===null||(typeof ent==="string"&&/^[a-z0-9][a-z0-9-]{1,79}$/.test(ent)))
  ||!(code===null||(typeof code==="string"&&/^\d{8,14}$/.test(code)))||!str(brand,100)||!str(note,300)||(ent===null&&code===null&&!brand))return send({error:"Invalid report"},400);
 const clean=v=>v===null?null:v.replace(/[\u0000-\u001f\u007f<>]/g," ").replace(/\s+/g," ").trim()||null;
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("ml-bc-v1:"+dev))),x=>x.toString(16).padStart(2,"0")).join("");
 try{const r=await bcService("bc_report",{p_kind:kind,p_entity:ent,p_barcode:code,p_brand:clean(brand),p_note:clean(note),p_device_hash:hash});
  if(r.ok){const j=await r.json().catch(()=>null);return send({saved:j?.saved===true});}
  const e=await r.json().catch(()=>({}));if(e?.code==="54000")return send({error:"Too many reports"},429);if(e?.code==="P0002")return send({error:"Not found"},404);if(e?.code==="22023")return send({error:"Invalid report"},400);
  return send({error:"Reports unavailable"},503);
 }catch{return send({error:"Reports unavailable"},503)}}
async function bcLinkCheck(){
 const due=await bcService("bc_linkcheck_due",{});if(!due.ok)throw Error("due");const urls=(await due.json()).filter(x=>typeof x==="string"&&/^https:\/\/[^\s]+$/.test(x)).slice(0,300);
 if(!urls.length)return {checked:0};
 const one=async(url)=>{for(const method of ["HEAD","GET"]){try{const r=await fetch(url,{method,redirect:"follow",headers:{"user-agent":"MuslimLankaLinkCheck/1.0 (+https://muslim-lanka-live.vercel.app)"},signal:AbortSignal.timeout(10000)});
   try{await r.body?.cancel()}catch{}if(r.ok||method==="GET"||![403,405,501].includes(r.status))return {url,status:r.status,ok:r.ok,error:null};}catch(e){if(method==="GET")return {url,status:null,ok:false,error:String(e?.name||"error").slice(0,60)};}}
  return {url,status:null,ok:false,error:"unreachable"}};
 const out=[];for(let i=0;i<urls.length;i+=6)out.push(...await Promise.all(urls.slice(i,i+6).map(one)));
 const rec=await bcService("bc_linkcheck_record",{p_results:out});if(!rec.ok)throw Error("record");
 return {checked:out.length,broken:out.filter(x=>!x.ok).length};}
async function liveReport(req){
 const text=await req.text();if(text.length>1000)return send({error:"Too large"},413);
 let b;try{b=JSON.parse(text)}catch{return send({error:"Invalid JSON"},400)}
 const id=b?.id,reason=b?.reason,dev=typeof b?.device==="string"?b.device:"";
 if(!Number.isSafeInteger(id)||id<1||!["wrong","outdated","offensive","other"].includes(reason)||!/^[A-Za-z0-9_-]{22,64}$/.test(dev))return send({error:"Invalid report"},400);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("ml-live-v1:"+dev))),x=>x.toString(16).padStart(2,"0")).join("");
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)return send({error:"Reports unavailable"},503);
 try{const r=await fetch(new URL("/rest/v1/rpc/live_report",url),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify({p_item:id,p_reason:reason,p_device_hash:hash}),signal:AbortSignal.timeout(6000)});
  if(r.ok){const j=await r.json().catch(()=>null);return send({saved:j?.saved===true});}
  const e=await r.json().catch(()=>({}));if(e&&e.code==="54000")return send({error:"Too many reports"},429);if(e&&e.code==="P0002")return send({error:"Not found"},404);
  return send({error:"Reports unavailable"},503);
 }catch{return send({error:"Reports unavailable"},503)}}
function liveAttr(v){return String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
// Open Graph tags for a shared LIVE link (?live=<id>&lang=..), so WhatsApp and others show the headline. Nothing else changes.
async function liveShareHead(u){const raw=u.searchParams.get("live")||"";if(!/^[1-9][0-9]{0,12}$/.test(raw))return "";
 let it=null;try{it=await Promise.race([liveItem(Number(raw)),new Promise(r=>setTimeout(()=>r(null),2500))]);}catch{}
 if(!it)return "";const want=u.searchParams.get("lang"),l=LIVE_LANGS.includes(want)&&it.t[want]?want:(it.l&&it.t[it.l]?it.l:(it.t.en?"en":Object.keys(it.t)[0]));
 const title=it.t[l],desc=(it.s?.[l]||it.s?.en||"")+(it.src?" · "+it.src:"");
 return '<title>'+liveAttr(title)+' · Muslim Lanka LIVE</title><meta property="og:type" content="article"><meta property="og:site_name" content="Muslim Lanka LIVE"><meta property="og:title" content="'+liveAttr(title)+'"><meta property="og:description" content="'+liveAttr(desc.slice(0,300))+'"><meta property="og:url" content="https://muslim-lanka-live.vercel.app/?live='+it.id+'"><meta name="twitter:card" content="summary"><meta name="description" content="'+liveAttr(desc.slice(0,300))+'">';}
// v52: Quran text for the Quran reader, Quranic duas and the Hajj & Umrah guide. Arabic (Uthmani, Tanzil) and translations come
// from AlQuran Cloud and are passed on unchanged; nothing is typed in here. Cached for a day in this instance.
const QURAN_TR={en:"en.sahih",ta:"ta.tamil",si:"si.naseemismail"};
const QURAN_TR_NAME={en:"Saheeh International",ta:"Jan Trust Foundation",si:"Naseem Ismail, Masoor Maulana, Kaleel"};
const quranCache=new Map();
async function quranGet(path){const hit=quranCache.get(path);if(hit&&Date.now()-hit.at<86400000)return hit.data;
 let res=null;for(let attempt=0;attempt<4;attempt++){res=await fetch("https://api.alquran.cloud/v1/"+path,{signal:AbortSignal.timeout(10000),headers:{accept:"application/json"}});
  if(res.status!==429&&res.status<500)break;await new Promise(r=>setTimeout(r,400*2**attempt))}
 if(!res.ok)throw new Error("quran source "+res.status);const j=await res.json();if(j?.code!==200||!j.data)throw new Error("quran source data");
 if(quranCache.size>400)quranCache.delete(quranCache.keys().next().value);quranCache.set(path,{at:Date.now(),data:j.data});return j.data}
const qStr=v=>typeof v==="string"?v:"";
// v54: Indo-Pak (Nastaleeq) script for huffaz: the King Fahd Complex's Hafs Nastaleeq text (Quran.com API field
// text_qpc_nastaleeq_hafs), passed on unchanged and shown with the Complex's matching KFGQPC Nastaleeq font (?asset=font-nastaleeq).
const QCOM="https://api.quran.com/api/v4/";
async function qcomGet(path){const hit=quranCache.get("qc:"+path);if(hit&&Date.now()-hit.at<86400000)return hit.data;
 const res=await fetch(QCOM+path,{signal:AbortSignal.timeout(10000),headers:{accept:"application/json"}});if(!res.ok)throw new Error("quran.com "+res.status);const j=await res.json();
 if(quranCache.size>400)quranCache.delete(quranCache.keys().next().value);quranCache.set("qc:"+path,{at:Date.now(),data:j});return j}
// v55: the KFGQPC text marks pauses (waqf) with Arabic presentation-form code points that only one font version draws; in other
// fonts they show as stray letters (U+FDAB shows as "صحي"). Quran.com's text_indopak marks the same pauses with standard Unicode
// signs (ۙ ؕ ۚ ۖ ۗ ۘ ۛ ۜ). Both are fetched; each code point's sign is learned from the same surah's verses (pauses inside a verse
// and the pause at its end are matched separately, and an end code point with no standard sign, such as the ruku sign, maps to
// nothing) and the standard sign is written. A pause after an ayah number moves onto the last word, as in printed Indo-Pak
// mushafs. A code point with no clear answer is dropped: no mark beats a wrong word.
const WAQF_PUA=/[\uFB50-\uFDFF\uFE70-\uFEFF]/g,WAQF_STD=/[\u0613\u0614\u0615\u0617\u06D6-\u06DC]+/g;
const WAQF_END=/[\uFB50-\uFDFF\uFE70-\uFEFF]+\s*$/;
function waqfParts(qpc,std){qpc=qStr(qpc);std=qStr(std).replace(/[\u200F\s]+$/,"");
 const qe=qpc.match(WAQF_END),qm=(qe?qpc.slice(0,qe.index):qpc).match(WAQF_PUA)||[];
 const se=std.match(/([\u0613\u0614\u0615\u0617\u06D6-\u06DC]+)[\u200F]*$/),sm=(se?std.slice(0,se.index):std).match(WAQF_STD)||[];
 return {qm,sm,qe:qe?qe[0].trim():"",se:se?se[1]:""}}
function waqfLearn(votes,qpc,std){const {qm,sm,qe,se}=waqfParts(qpc,std);const vote=(c,v)=>{const m=votes.get(c)||new Map();m.set(v,(m.get(v)||0)+1);votes.set(c,m)};
 if(qm.length&&qm.length===sm.length)qm.forEach((c,i)=>vote(c,sm[i]));
 if(qe.length===1)vote(qe,se)}
function waqfSign(votes,c){const m=votes.get(c);if(!m)return"";let best="",n=0,all=0;for(const [k,v] of m){all+=v;if(v>n){best=k;n=v}}return n/all>=0.8?best:""}
function waqfFix(votes,t){return qStr(t).replace(/(\S)\s+([\u0660-\u0669\u06F0-\u06F9]+)((?:[\uFB50-\uFDFF\uFE70-\uFEFF])+)/g,(m,a,num,p)=>a+p+" "+num)
 .replace(WAQF_PUA,c=>waqfSign(votes,c)).replace(/\s+$/,"")}
const QC_FIELDS="text_qpc_nastaleeq_hafs,text_indopak";
async function indopakSurah(n,count){const out=[];for(let page=1;page<=10&&out.length<count;page++){const j=await qcomGet("verses/by_chapter/"+n+"?fields="+QC_FIELDS+"&per_page=50&page="+page);
  const v=Array.isArray(j?.verses)?j.verses:[];if(!v.length)break;for(const x of v)out.push({key:qStr(x.verse_key),text:qStr(x.text_qpc_nastaleeq_hafs),std:qStr(x.text_indopak)})}
 if(out.length!==count||out.some((x,i)=>x.key!==n+":"+(i+1)||!x.text))throw new Error("indopak surah "+n);
 const votes=new Map();for(const x of out)waqfLearn(votes,x.text,x.std);return out.map(x=>waqfFix(votes,x.text))}
async function indopakAyah(ref){const j=await qcomGet("verses/by_key/"+ref+"?fields="+QC_FIELDS);const v=j?.verse;if(!v||v.verse_key!==ref||!qStr(v.text_qpc_nastaleeq_hafs))throw new Error("indopak "+ref);
 const votes=new Map();waqfLearn(votes,v.text_qpc_nastaleeq_hafs,v.text_indopak);return waqfFix(votes,v.text_qpc_nastaleeq_hafs)}
let nastaleeqFont=null;
async function nastaleeqFontBytes(){if(nastaleeqFont)return nastaleeqFont;const r=await fetch("https://static-cdn.tarteel.ai/qul/fonts/nastaleeq/KFGQPCNastaleeq-Regular.ttf",{signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw new Error("font "+r.status);const b=new Uint8Array(await r.arrayBuffer());const sig=String.fromCharCode(...b.slice(0,4));
 if(b.length<20000||b.length>3000000||!(b[0]===0&&b[1]===1&&b[2]===0&&b[3]===0||sig==="OTTO"||sig==="true"))throw new Error("font bytes");nastaleeqFont=b;return b}
async function quranApi(u){const lang=Object.hasOwn(QURAN_TR,u.searchParams.get("lang")||"")?u.searchParams.get("lang"):"en",tr=QURAN_TR[lang];
 const indopak=u.searchParams.get("script")==="indopak";
 const meta={source:"AlQuran Cloud (api.alquran.cloud)",arabic:indopak?"King Fahd Complex Hafs Nastaleeq (Indo-Pak) text via Quran.com":"Tanzil Uthmani text",script:indopak?"indopak":"uthmani",translation:QURAN_TR_NAME[lang],lang};
 if(u.searchParams.get("list")){const d=await quranGet("surah");if(!Array.isArray(d)||d.length!==114)throw new Error("surah list");
  return {...meta,surahs:d.map(x=>({n:x.number,ar:qStr(x.name),en:qStr(x.englishName),meaning:qStr(x.englishNameTranslation),ayahs:x.numberOfAyahs,type:qStr(x.revelationType)}))}}
 const sn=u.searchParams.get("surah");if(sn!==null){if(!/^[1-9][0-9]{0,2}$/.test(sn)||Number(sn)>114)return null;
  const d=await quranGet("surah/"+sn+"/editions/quran-uthmani,"+tr);const ar=d.find(x=>x.edition?.identifier==="quran-uthmani"),t=d.find(x=>x.edition?.identifier===tr);
  if(!ar||!t||ar.ayahs?.length!==t.ayahs?.length)throw new Error("surah data");
  const ip=indopak?await indopakSurah(ar.number,ar.ayahs.length):null;
  return {...meta,n:ar.number,ar:qStr(ar.name),en:qStr(ar.englishName),meaning:qStr(ar.englishNameTranslation),ayahs:ar.ayahs.map((a,i)=>({k:a.numberInSurah,g:a.number,ar:ip?ip[i]:qStr(a.text),tr:qStr(t.ayahs[i].text)}))}}
 const refs=(u.searchParams.get("ayahs")||"").split(",").filter(Boolean);
 if(refs.length&&refs.length<=60&&refs.every(r=>/^[1-9][0-9]{0,2}:[1-9][0-9]{0,2}$/.test(r)&&Number(r.split(":")[0])<=114)){
  // At most 4 requests to the source at a time: it refuses bursts (25 at once failed on stage).
  const one=async r=>{const d=await quranGet("ayah/"+r+"/editions/quran-uthmani,"+tr);const ar=d.find(x=>x.edition?.identifier==="quran-uthmani"),t=d.find(x=>x.edition?.identifier===tr);
   if(!ar||!t)throw new Error("ayah data");return {ref:r,g:ar.number,s:ar.surah?.number,k:ar.numberInSurah,surah:qStr(ar.surah?.englishName),ar:indopak?await indopakAyah(r):qStr(ar.text),tr:qStr(t.text)}};
  const out=new Array(refs.length);let next=0;await Promise.all(Array.from({length:Math.min(4,refs.length)},async()=>{while(next<refs.length){const i=next++;out[i]=await one(refs[i])}}));
  return {...meta,ayahs:out}}
 return null}
// v53: Web Push (RFC 8030, 8291 aes128gcm, 8292 VAPID) with WebCrypto only. The VAPID key pair lives in the database
// (private.push_keys, server only): made here the first time it is needed. If the database cannot be reached, push is reported
// as off and nothing is sent. Messages go only to the browsers' own push services.
const PUSH_HOSTS=/^https:\/\/(fcm\.googleapis\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com)\/[!-~]+$/;
const te=s=>new TextEncoder().encode(s);
const b64e=b=>{let s="";for(const x of b)s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
const b64d=s=>{s=String(s).replace(/=+$/,"").replace(/-/g,"+").replace(/_/g,"/");s+="===".slice((s.length+3)%4);const r=atob(s);return Uint8Array.from(r,c=>c.charCodeAt(0))};
const bcat=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o};
async function hmac(key,data){const k=await crypto.subtle.importKey("raw",key,{name:"HMAC",hash:"SHA-256"},false,["sign"]);return new Uint8Array(await crypto.subtle.sign("HMAC",k,data))}
let vapid=null,vapidLoading=null;
// {key (CryptoKey for signing), pub (base64url raw public key)} or null when push cannot work right now.
async function vapidSigner(){if(vapid)return vapid;if(vapidLoading)return vapidLoading;
 vapidLoading=(async()=>{try{let k=await serviceRpc("push_keys",{});
  if(!k){const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);const j=await crypto.subtle.exportKey("jwk",pair.privateKey);
   const pub=b64e(new Uint8Array(await crypto.subtle.exportKey("raw",pair.publicKey)));k=await serviceRpc("push_keys",{p_public:pub,p_d:j.d})}
  if(!k||!/^[A-Za-z0-9_-]{87}$/.test(k.public)||!/^[A-Za-z0-9_-]{43}$/.test(k.d))return null;const raw=b64d(k.public);
  const key=await crypto.subtle.importKey("jwk",{kty:"EC",crv:"P-256",d:k.d,x:b64e(raw.slice(1,33)),y:b64e(raw.slice(33,65)),ext:true},{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
  vapid={key,pub:k.public};return vapid}catch{return null}finally{vapidLoading=null}})();return vapidLoading}
async function vapidHeader(endpoint){const v=await vapidSigner();if(!v)throw Error("push off");const enc=o=>b64e(te(JSON.stringify(o)));
 const unsigned=enc({typ:"JWT",alg:"ES256"})+"."+enc({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+43200,sub:"https://muslim-lanka-live.vercel.app"});
 const sig=new Uint8Array(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},v.key,te(unsigned)));return "vapid t="+unsigned+"."+b64e(sig)+", k="+v.pub}
async function pushEncrypt(payload,p256dh,auth){const ua=b64d(p256dh),secret=b64d(auth);if(ua.length!==65||secret.length!==16)throw Error("push keys");
 const as=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);const asPub=new Uint8Array(await crypto.subtle.exportKey("raw",as.publicKey));
 const uaKey=await crypto.subtle.importKey("raw",ua,{name:"ECDH",namedCurve:"P-256"},false,[]);const shared=new Uint8Array(await crypto.subtle.deriveBits({name:"ECDH",public:uaKey},as.privateKey,256));
 const ikm=await hmac(await hmac(secret,shared),bcat(te("WebPush: info\0"),ua,asPub,new Uint8Array([1])));
 const salt=crypto.getRandomValues(new Uint8Array(16)),prk=await hmac(salt,ikm);
 const cek=(await hmac(prk,bcat(te("Content-Encoding: aes128gcm\0"),new Uint8Array([1])))).slice(0,16),nonce=(await hmac(prk,bcat(te("Content-Encoding: nonce\0"),new Uint8Array([1])))).slice(0,12);
 const k=await crypto.subtle.importKey("raw",cek,"AES-GCM",false,["encrypt"]);const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv:nonce},k,bcat(payload,new Uint8Array([2]))));
 const head=new Uint8Array(86);head.set(salt,0);new DataView(head.buffer).setUint32(16,4096);head[20]=65;head.set(asPub,21);return bcat(head,ct)}
async function pushSend(sub,msg,opts={}){if(!PUSH_HOSTS.test(sub.endpoint))return 400;
 try{const body=await pushEncrypt(te(JSON.stringify(msg)),sub.p256dh,sub.auth);
  const r=await fetch(sub.endpoint,{method:"POST",headers:{ttl:String(opts.ttl||3600),"content-encoding":"aes128gcm","content-type":"application/octet-stream",urgency:opts.urgency||"normal",authorization:await vapidHeader(sub.endpoint)},body,signal:AbortSignal.timeout(10000)});
  await r.body?.cancel?.();return r.status}catch{return 0}}
const PUSH_TEST={en:["Muslim Lanka","Notifications are on. Prayer reminders will arrive even when the app is closed."],ta:["முஸ்லிம் லங்கா","அறிவிப்புகள் இயக்கத்தில் உள்ளன. செயலி மூடியிருந்தாலும் தொழுகை நினைவூட்டல்கள் வரும்."],si:["මුස්ලිම් ලංකා","දැනුම්දීම් සක්‍රියයි. යෙදුම වසා ඇති විටත් සලාත් සිහිකැඳවීම් ලැබෙනු ඇත."]};
const pushTestAt=new Map();let pushSendAt=0;
async function pushApi(req){let b;try{const t=await req.text();if(t.length>65536)return send({error:"Too large"},413);b=JSON.parse(t)}catch{return send({error:"Bad JSON"},400)}
 if(!b||typeof b!=="object")return send({error:"Bad request"},400);
 const sub=b.subscription||{},endpoint=String(sub.endpoint||""),p256dh=String(sub.keys?.p256dh||""),auth=String(sub.keys?.auth||"");
 if(!PUSH_HOSTS.test(endpoint)||endpoint.length>1000)return send({error:"This browser's push service is not supported"},400);
 if(b.action==="unsubscribe"){try{await serviceRpc("push_unsubscribe",{p_endpoint:endpoint,p_auth:auth});return send({ok:true})}catch{return send({error:"Unavailable"},503)}}
 if(b.action!=="subscribe")return send({error:"Unknown action"},400);
 if(!await vapidSigner())return send({error:"Push is off"},503);
 const lang=["en","ta","si"].includes(b.lang)?b.lang:"en";
 let r;try{r=await serviceRpc("push_subscribe",{p:{endpoint,p256dh,auth,lang,districts:Array.isArray(b.districts)?b.districts.slice(0,25):[],topics:Array.isArray(b.topics)?b.topics.slice(0,20):[],live:b.live===true,schedule:Array.isArray(b.schedule)?b.schedule.slice(0,150):[]}})}
 catch{return send({error:"Could not save"},400)}
 let test=null;if(b.test===true){const last=pushTestAt.get(endpoint)||0;if(Date.now()-last>30000){pushTestAt.set(endpoint,Date.now());if(pushTestAt.size>5000)pushTestAt.clear();
  const [title,body]=PUSH_TEST[lang];test=await pushSend({endpoint,p256dh,auth},{title,body,url:"/",tag:"ml-test",lang},{ttl:120,urgency:"high"})}else test="wait"}
 return send({ok:true,queued:r?.queued??0,test})}
// Sends what is due. Called every minute by the database scheduler; safe to call more often (each item goes out once).
async function pushDeliver(){if(Date.now()-pushSendAt<20000)return {skipped:true};pushSendAt=Date.now();if(!await vapidSigner())return {off:true};
 const items=await serviceRpc("push_claim",{p_limit:300})||[];let sent=0,gone=0,failed=0;let i=0;
 const ttl=x=>x.kind==="prayer"||x.kind==="ramadan"||x.kind==="task"?900:x.kind==="deadline"?43200:x.urgent?3600:86400;
 await Promise.all(Array.from({length:Math.min(8,items.length)},async()=>{while(i<items.length){const x=items[i++];
  const st=await pushSend(x,{title:x.title,body:x.body,url:x.url,tag:x.tag,lang:x.lang},{ttl:ttl(x),urgency:x.kind==="prayer"||x.kind==="ramadan"||x.urgent?"high":"normal"});
  if(st>=200&&st<300)sent++;else if(st===404||st===410)gone++;else failed++;
  try{await serviceRpc("push_result",{p_id:x.id,p_status:st})}catch{}}}));
 return {claimed:items.length,sent,gone,failed}}
// v62: identify a barcode that the open databases don't know. 1) our own table (barcode_products: earlier Open Food Facts
// hits, label reads and the owner's corrections), 2) the company from the barcode prefix (other barcodes we know that share
// it), 3) with a photo, an AI model reads the pack. A label read is kept for everyone only when the model also read the same
// barcode digits on the pack, so one photo cannot label another product. The photo is never stored.
const ID_MODEL="google/gemini-2.5-flash-lite";
function idCheck(code){if(typeof code!=="string"||!/^\d+$/.test(code)||![8,12,13,14].includes(code.length))return false;let sum=0;for(let i=code.length-2,j=0;i>=0;i--,j++)sum+=Number(code[i])*(j%2?1:3);return (10-sum%10)%10===Number(code.at(-1));}
function idText(v,n){return typeof v==="string"?v.replace(/[\u0000-\u001f\u007f<>]/g," ").replace(/\s+/g," ").trim().slice(0,n):"";}
function idKey(s){return String(s??"").normalize("NFKC").toLowerCase().replace(/\((?:pvt|private)\)/g," ").replace(/\b(?:private|pvt|limited|ltd|plc|company|co|inc|llc|pte|sdn|bhd|pvt\.?ltd)\b\.?/g," ").replace(/[^\p{L}\p{N}]+/gu,"");}
async function idRest(path,init={}){const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)throw Error("no service");
 return await fetch(new URL("/rest/v1/"+path,url),{...init,headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json",accept:"application/json",...(init.headers||{})},signal:AbortSignal.timeout(6000)});}
async function idGet(code){const r=await idRest("barcode_products?select=code,name,brand,company,source,updated_at&code=eq."+code);if(!r.ok)throw Error("barcode db "+r.status);const a=await r.json();return Array.isArray(a)&&a[0]?a[0]:null;}
async function idPut(code,row,source){try{const r=await idRest("rpc/barcode_put",{method:"POST",body:JSON.stringify({p_code:code,p_name:row.name||null,p_brand:row.brand||null,p_company:row.company||null,p_source:source})});return r.ok;}catch{return false;}}
// The company that owns a barcode is the GS1 company prefix (7 to 10 digits after which the company numbers its own
// products). Sharing 9 or more digits with a barcode we know means the same company; 7 or 8 shared digits only when three or
// more known barcodes agree and none disagrees.
function idGuess(code,rows){const same=rows.filter(r=>r&&r.code!==code&&r.code.length===code.length&&(r.company||r.brand));
 for(let len=Math.min(10,code.length-3);len>=7;len--){const hit=same.filter(r=>r.code.slice(0,len)===code.slice(0,len));if(!hit.length)continue;
  const owners=new Set(hit.map(r=>idKey(r.company||r.brand)));if(owners.size!==1)return null;if(len<9&&hit.length<3)continue;
  const brands=new Set(hit.map(r=>idKey(r.brand)).filter(Boolean)),first=hit.find(r=>r.company)||hit[0];
  return {company:first.company||"",brand:brands.size===1?(hit.find(r=>r.brand)?.brand||""):"",known:hit.length,digits:len};}
 return null;}
async function idNeighbours(code){const r=await idRest("barcode_products?select=code,brand,company&code=like."+code.slice(0,7)+"*&limit=300");if(!r.ok)return [];const a=await r.json();return Array.isArray(a)?a:[];}
const ID_PROMPT="You read product packaging. Look only at what is printed in the photo. Reply with JSON only: "+
 "{\"barcode_digits\":\"the digits printed under the barcode, or empty\",\"product_name\":\"\",\"brand\":\"the brand name of the product\","+
 "\"company\":\"the manufacturer, or 'manufactured by' / 'marketed by' / 'distributed by' company, as printed\",\"website\":\"\"}. "+
 "Use an empty string for anything you cannot read clearly. Never guess or use outside knowledge.";
// The AI Gateway accepts either a key (secret AI_GATEWAY_API_KEY) or the Vercel project's own short-lived OIDC token, which
// the Vercel bridge passes on for this one route (header x-ml-ai-token). The token is used for this call only, never stored.
// A Google AI Studio key (secret GEMINI_API_KEY, free tier, no card) is used first, through Google's OpenAI-compatible endpoint.
async function idReadLabel(image,token){const gem=Deno.env.get("GEMINI_API_KEY"),key=gem||Deno.env.get("AI_GATEWAY_API_KEY")||token;if(!key)return {error:"not_configured"};
 const endpoint=gem?"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions":"https://ai-gateway.vercel.sh/v1/chat/completions";
 const body={model:gem?ID_MODEL.replace(/^google\//,""):ID_MODEL,temperature:0,max_tokens:300,response_format:{type:"json_object"},messages:[{role:"user",content:[{type:"text",text:ID_PROMPT},{type:"image_url",image_url:{url:image}}]}]};
 let r;try{r=await fetch(endpoint,{method:"POST",headers:{authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(11000)});}catch{return {error:"unavailable"};}
 if(!r.ok){let why="";try{const e=await r.json();const x=Array.isArray(e)?e[0]:e;why=String(x?.error?.type||x?.error?.status||x?.error?.code||"").replace(/[^\w .:-]/g," ").slice(0,80);}catch{}return {error:"unavailable",detail:(gem?"gemini ":"gateway ")+r.status+(why?" "+why:"")};}
 let text="";try{const j=await r.json();text=String(j?.choices?.[0]?.message?.content??"");}catch{return {error:"unavailable"};}
 const m=text.match(/\{[\s\S]*\}/);let o;try{o=JSON.parse(m?m[0]:text);}catch{return {error:"unreadable"};}
 if(!o||typeof o!=="object")return {error:"unreadable"};
 return {digits:idText(o.barcode_digits,40).replace(/\D/g,""),name:idText(o.product_name,160),brand:idText(o.brand,100),company:idText(o.company,200),website:idText(o.website,120)};}
async function idDevice(dev){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("ml-id-v1:"+dev))),x=>x.toString(16).padStart(2,"0")).join("");}
async function identifyApi(req){const tok=String(req.headers?.get?.("x-ml-ai-token")||""),aiToken=/^[A-Za-z0-9._-]{20,4000}$/.test(tok)?tok:"";
 const text=await req.text();if(text.length>65000)return send({error:"Photo too large"},413);
 let b;try{b=JSON.parse(text)}catch{return send({error:"Invalid JSON"},400)}
 const code=b?.code,image=b?.image??null,dev=typeof b?.device==="string"?b.device:"";
 if(!idCheck(code))return send({error:"Invalid barcode"},400);
 if(image!==null&&(typeof image!=="string"||!/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>64000))return send({error:"Invalid photo"},400);
 // v62b: a brand typed or confirmed by the reader is a vote; two devices naming the same brand share it with everyone.
 if(image===null&&b?.brand!==undefined){const brand=idText(b.brand,100),company=idText(b.company,200);
  if(brand.length<2||!/^[A-Za-z0-9_-]{22,64}$/.test(dev))return send({error:"Invalid vote"},400);
  try{const r=await idRest("rpc/barcode_vote",{method:"POST",body:JSON.stringify({p_code:code,p_brand:brand,p_company:company||null,p_device_hash:await idDevice(dev)})});
   if(r.ok){const j=await r.json();return send({saved:true,votes:Number(j?.votes)||1,published:j?.published===true});}
   const e=await r.json().catch(()=>({}));return send({error:e?.code==="54000"?"Too many today":"Could not save"},e?.code==="54000"?429:503);}
  catch{return send({error:"Could not save"},503);}}
 const labels=Boolean(Deno.env.get("GEMINI_API_KEY")||Deno.env.get("AI_GATEWAY_API_KEY"));
 let known=null;try{known=await idGet(code);}catch{}
 if(known&&(known.brand||known.company))return send({found:true,labels,item:{name:known.name||"",brand:known.brand||"",company:known.company||"",source:known.source}});
 if(image===null){let guess=null,suggestion=null;try{guess=idGuess(code,await idNeighbours(code));}catch{}
  try{const r=await idRest("barcode_votes?select=brand,brand_key,company,created_at&code=eq."+code+"&order=created_at.desc&limit=20");if(r.ok){const a=await r.json();
   if(Array.isArray(a)&&a.length){const n={};for(const v of a)n[v.brand_key]=(n[v.brand_key]||0)+1;const top=Object.keys(n).sort((x,y)=>n[y]-n[x])[0],v=a.find(x=>x.brand_key===top);
    suggestion={brand:idText(v.brand,100),company:idText(v.company||a.find(x=>x.brand_key===top&&x.company)?.company||"",200),votes:n[top]};}}}catch{}
  return send({found:false,labels,guess,suggestion});}
 if(!/^[A-Za-z0-9_-]{22,64}$/.test(dev))return send({error:"Invalid device"},400);
 try{const q=await idRest("rpc/barcode_ai_quota",{method:"POST",body:JSON.stringify({p_device_hash:await idDevice(dev)})});if(!q.ok)throw Error("quota");if(await q.json()!==true)return send({error:"Too many photos today"},429);}
 catch{return send({error:"Label reading unavailable"},503);}
 const read=await idReadLabel(image,aiToken);if(read.error)return send({error:read.error==="not_configured"?"Label reading is not switched on":"Label reading unavailable",...(read.detail?{detail:read.detail}:{})},503);
 if(!read.brand&&!read.company)return send({found:false,read:{unclear:true}});
 const match=read.digits.length>=8&&read.digits.padStart(14,"0")===code.padStart(14,"0");
 const shared=match?await idPut(code,read,"label"):false;
 return send({found:true,item:{name:read.name,brand:read.brand,company:read.company,source:"label",digits_match:match,shared}});}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{...payloadHeaders,"access-control-allow-methods":"GET,HEAD,POST,OPTIONS"}});
 if(req.method!=="GET"&&req.method!=="HEAD"&&req.method!=="POST")return send({error:"Read-only endpoint"},405);
 const u=new URL(req.url);
 if(req.method==="POST"&&!["lookup","nearby","facility-suggest","live-report","push","push-send","bc-report","bc-linkcheck","identify"].includes(u.searchParams.get("api")))return send({error:"No write operations allowed"},405);

 if(u.searchParams.get("asset")==="font-nastaleeq"){try{const b=await nastaleeqFontBytes();
   return new Response(req.method==="HEAD"?null:b,{headers:{"content-type":"font/ttf","cache-control":"public,max-age=31536000,immutable","x-content-type-options":"nosniff","access-control-allow-origin":"*"}})}
  catch{return send({error:"Font unavailable"},503)}}
 if(u.searchParams.get("api")==="quran"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only"},405);
  try{const body=await quranApi(u);if(!body)return send({error:"Unknown request"},400);
   return new Response(req.method==="HEAD"?null:JSON.stringify(body),{headers:{...payloadHeaders,"cache-control":"public,max-age=86400,stale-while-revalidate=604800"}});}
  catch{return send({error:"Quran text is unavailable right now"},503);}
 }
 if(["mosques","mosque-snapshot"].includes(u.searchParams.get("api")||"")){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only map directory"},405);
  return new Response(req.method==="HEAD"?null:JSON.stringify(MOSQUE_SNAPSHOT_DATA),{headers:{...payloadHeaders,"cache-control":"public,max-age=3600,stale-while-revalidate=86400"}});
 }
 if(u.searchParams.get("asset")==="sw"){return new Response(req.method==="HEAD"?null:"// Cache only the public Salah landing page, not personal data, staff or live APIs.\nconst CACHE='muslim-lanka-salah-public-v5';\nconst PAGE='/';\nasync function isSalah(response){\n if(!response.ok||!(response.headers.get('content-type')||'').includes('text/html'))return false;\n const html=await response.clone().text();\n return html.includes('id=\"stickyBar\"')&&html.includes('id=\"stickyPrayer\"')&&html.includes('id=\"todayTab\"')&&html.includes('id=\"mosqueSearchInput\"')&&html.includes('const RAMADAN_REFERENCE=')&&html.includes('function fixFromEvent(');\n}\nasync function cacheSalah(response){\n if(!await isSalah(response))return false;\n const cache=await caches.open(CACHE);await cache.put(PAGE,response.clone());return true;\n}\nself.addEventListener('install',event=>{\n event.waitUntil((async()=>{\n  const response=await fetch(PAGE,{cache:'reload',credentials:'omit',signal:AbortSignal.timeout(8000)});\n  if(!await cacheSalah(response))throw Error('Public Salah page unavailable; update not installed');\n  await self.skipWaiting();\n })());\n});\nself.addEventListener('activate',event=>{\n event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('muslim-lanka-salah-public-')&&name!==CACHE)await caches.delete(name);await self.clients.claim()})());\n});\n// The new page keeps downloading after the old copy is shown (slow connections), so the next open is up to date.\nself.addEventListener('fetch',event=>{\n const req=event.request,url=new URL(req.url);\n if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==self.location.origin||url.pathname!=='/'||url.search)return;\n const network=(async()=>{const r=await fetch(req,{cache:'no-cache'});return {r,ok:await cacheSalah(r)}})();\n event.waitUntil(network.catch(()=>null));\n event.respondWith((async()=>{\n  const cache=await caches.open(CACHE),hit=await cache.match(PAGE),cached=hit&&await isSalah(hit)?hit:null;\n  const wait=cached?new Promise(res=>setTimeout(()=>res(null),10000)):new Promise(()=>{});\n  const got=await Promise.race([network.catch(()=>null),wait]);\n  if(got&&(got.ok||(got.r.status>=400&&got.r.status<500)))return got.r;\n  if(cached)return cached;\n  if(got)return got.r;\n  return new Response('Muslim Lanka is offline. Reconnect and open Salah once to download the prayer page.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}});\n })());\n});\n// v53 Web Push: show what the app's server sent; a tap opens or focuses the app at the link (only paths inside this app).\nself.addEventListener('push',event=>{let d={};try{d=event.data?event.data.json():{}}catch{}\n const url=typeof d.url==='string'&&/^\\/(?!\\/)[!-~]{0,199}$/.test(d.url)?d.url:'/';\n event.waitUntil(self.registration.showNotification(String(d.title||'Muslim Lanka').slice(0,80),{body:String(d.body||'').slice(0,240),tag:typeof d.tag==='string'?d.tag.slice(0,64):undefined,icon:'/?asset=icon',badge:'/?asset=icon',lang:['en','ta','si'].includes(d.lang)?d.lang:undefined,data:{url}}));\n});\nself.addEventListener('notificationclick',event=>{event.notification.close();const url=new URL(event.notification.data&&event.notification.data.url||'/',self.location.origin).href;\n event.waitUntil((async()=>{const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});\n  for(const c of list){if(new URL(c.url).origin===self.location.origin&&'focus'in c){try{if('navigate'in c)await c.navigate(url)}catch{}return c.focus()}}\n  return self.clients.openWindow(url)})());\n});\n", {headers:{"content-type":"application/javascript; charset=utf-8","cache-control":"no-cache","service-worker-allowed":"/","x-content-type-options":"nosniff"}}); }
 if(u.searchParams.get("asset")==="manifest"){
  const manifest={id:"/",name:"Muslim Lanka",short_name:"Muslim Lanka",description:"Sri Lanka prayer times, halal product and restaurant discovery, and source-linked community references",lang:"en",start_url:"/",scope:"/",display:"standalone",background_color:"#f6f7f4",theme_color:"#145a4c",icons:[{src:"/?asset=icon",sizes:"any",type:"image/svg+xml",purpose:"any maskable"}]};
  return new Response(JSON.stringify(manifest),{headers:{"content-type":"application/manifest+json; charset=utf-8","cache-control":"public,max-age=86400","x-content-type-options":"nosniff"}});
 }
 if(u.searchParams.get("asset")==="icon"){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#145a4c"/><path d="M102 332V182h48l68 81 68-81h48v150h-54v-67l-62 71-62-71v67z" fill="#fff"/><path d="M360 192h49v139h-49z" fill="#d7b678"/></svg>';
  return new Response(svg,{headers:{"content-type":"image/svg+xml; charset=utf-8","cache-control":"public,max-age=86400","x-content-type-options":"nosniff"}});
 }
 if(u.searchParams.get("api")==="mosque-photo"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only photos"},405);
  const key=u.searchParams.get("osm")||"";
  if(!/^(node|way|relation)\/[0-9]{1,15}$/.test(key)||!MOSQUE_INDEX.has(key))return send({error:"Unknown mosque"},404);
  try{const res=await freePhoto(key);return new Response(req.method==="HEAD"?null:JSON.stringify(res),{headers:{...payloadHeaders,"cache-control":"public,max-age=3600"}});}
  catch{return send({photo:null,error:"Photo service unavailable"},503);}
 }
 if(u.searchParams.get("api")==="facilities"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only facilities"},405);
  let d=null;try{d=await masjidFacilities();}catch{d=facilityMemo?.d||null;}
  if(!d)return send({format:1,items:[],available:false},503);
  return new Response(req.method==="HEAD"?null:JSON.stringify(d),{headers:{...payloadHeaders,"cache-control":"public,max-age=120,stale-while-revalidate=600"}});
 }
 if(u.searchParams.get("api")==="facility-suggest"){
  if(req.method!=="POST")return send({error:"POST only"},405);
  if(!String(req.headers.get("content-type")||"").toLowerCase().startsWith("application/json"))return send({error:"JSON required"},415);
  return await facilitySuggest(req);
 }
 if(u.searchParams.get("api")==="hac"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only directory"},405);
  let d=null;try{d=await hacDirectory();}catch{d=hacMemo?.d||null;}
  if(!d)return send({available:false,error:"HAC directory not available yet"},503);
  return new Response(req.method==="HEAD"?null:JSON.stringify(d),{headers:{...payloadHeaders,"cache-control":"public,max-age=900,stale-while-revalidate=3600"}});
 }
 if(u.searchParams.get("api")==="identify"){if(req.method!=="POST")return send({error:"POST only"},405);if(!String(req.headers.get("content-type")||"").toLowerCase().startsWith("application/json"))return send({error:"JSON required"},415);return await identifyApi(req);}
 if(u.searchParams.get("api")==="bc-report"){if(req.method!=="POST")return send({error:"POST only"},405);return await bcReport(req);}
 if(u.searchParams.get("api")==="bc-linkcheck"){if(req.method!=="POST")return send({error:"POST only"},405);try{return send(await bcLinkCheck())}catch{return send({error:"Unavailable"},503)}}
 if(u.searchParams.get("api")==="boycott"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only directory"},405);
  let d=null;try{d=await bcDirectory();}catch{d=bcMemo?.d||null;}
  if(!d)return send({available:false,error:"Boycott data not available"},503);
  return new Response(req.method==="HEAD"?null:JSON.stringify(d),{headers:{...payloadHeaders,"cache-control":"public,max-age=900,stale-while-revalidate=3600"}});
 }
 if(u.searchParams.get("api")==="qa"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only index"},405);
  const cat=u.searchParams.get("cat"),q=u.searchParams.get("q");let job,age=3600;
  if(cat!==null){if(!/^[1-9][0-9]{0,8}$/.test(cat))return send({error:"Bad topic"},400);const id=Number(cat);job=()=>qaRpc("qa_branch_public",{p_cat:id},"c"+cat,3600000,d=>({format:2,category:id,questions:(Array.isArray(d.questions)?d.questions:[]).filter(q=>Array.isArray(q)&&Array.isArray(q[2])&&q[2].includes(id))}));}
  else if(q!==null){const t=q.trim().slice(0,100);if(!t)return send({error:"Empty search"},400);age=600;
   job=async()=>{if(/^\s*#?\s*[0-9]{1,9}\s*$/.test(t))return qaRpc("qa_search_public",{p_q:t},"q"+t,600000);
    const key="f"+qaNorm(t),hit=qaMemo.get(key);if(hit&&Date.now()-hit.t<600000)return hit.d;
    let d;try{d={format:2,fuzzy:true,questions:qaFuzzy(await qaIndexLoad(),t)};}catch{return qaRpc("qa_search_public",{p_q:t},"q"+t.toLowerCase(),600000);}
    if(qaMemo.size>400)qaMemo.delete(qaMemo.keys().next().value);qaMemo.set(key,{t:Date.now(),d});return d;};}
  else job=async()=>{const d=await qaRpc("qa_topics_public",{},"topics",3600000);if(!Array.isArray(d.categories)||!d.categories.length)throw Error("Empty qa index");return d;};
  let d=null;try{d=await job();}catch{d=null;}
  if(!d)return send({available:false,error:"Question index not available yet"},503);
  return new Response(req.method==="HEAD"?null:JSON.stringify(d),{headers:{...payloadHeaders,"cache-control":"public,max-age="+age+",stale-while-revalidate=86400"}});
 }
 if(u.searchParams.get("api")==="live"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only feed"},405);
  const idRaw=u.searchParams.get("id");let d=null,code=200;
  if(idRaw!==null){if(!/^[1-9][0-9]{0,12}$/.test(idRaw))return send({error:"Bad id"},400);try{d=await liveItem(Number(idRaw));}catch{d=undefined;}
   if(d===null)return send({error:"Not found"},404);if(d===undefined)return send({error:"LIVE unavailable"},503);d={format:1,item:d};}
  else{try{d=await liveFeed();}catch{d=liveMemo?.d||null;}if(!d)return send({format:1,items:[],available:false},503);}
  return new Response(req.method==="HEAD"?null:JSON.stringify(d),{status:code,headers:{...payloadHeaders,"cache-control":"public,max-age=60,s-maxage=60,stale-while-revalidate=300"}});
 }
 if(u.searchParams.get("api")==="push"){
  if(req.method==="GET"||req.method==="HEAD"){const v=await vapidSigner();return send({enabled:Boolean(v),key:v?v.pub:null})}
  if(!String(req.headers.get("content-type")||"").toLowerCase().startsWith("application/json"))return send({error:"JSON required"},415);
  return await pushApi(req);
 }
 if(u.searchParams.get("api")==="push-send"){try{return send(await pushDeliver())}catch{return send({error:"Unavailable"},503)}}
 if(u.searchParams.get("api")==="live-report"){
  if(req.method!=="POST")return send({error:"POST only"},405);
  if(!String(req.headers.get("content-type")||"").toLowerCase().startsWith("application/json"))return send({error:"JSON required"},415);
  return await liveReport(req);
 }
 if(u.searchParams.get("api")==="settings"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only settings"},405);
  const s=await publicSettings();
  return new Response(req.method==="HEAD"?null:JSON.stringify(s),{headers:{...payloadHeaders,"cache-control":"public,max-age=60,stale-while-revalidate=300"}});
 }
 if(u.searchParams.get("api")==="status"){
  try{const sources=await query("source_directory","source_key,feed_status","sort_order.asc");
   const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!key)throw Error("Missing public gateway");
   const upstream=await fetch(new URL("/rest/v1/rpc/public_catalog_coverage",base),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},body:"{}",signal:AbortSignal.timeout(7000)});
   if(!upstream.ok)throw Error("Coverage unavailable");
   const coverage=await upstream.json();if(!coverage||typeof coverage!=="object"||!Number.isSafeInteger(Number(coverage.published_products))||!Number.isSafeInteger(Number(coverage.published_restaurants)))throw Error("Invalid coverage");
   return send({service:"muslim-lanka-web",operational:true,source_registry_connected:true,source_count:sources.length,coverage,certification_verification:"requires_exact_reviewed_evidence",note:"Published listings are not proof of halal certification.",checked_at:new Date().toISOString()});}
  catch{return send({service:"muslim-lanka-web",operational:false,error:"Public database unreachable"},503);}
 }

 if(u.searchParams.has("api")){
  const mode=u.searchParams.get("api");if(req.method!=="POST")return send({error:"Use read-only JSON POST for searches"},405);if(!req.headers?.get||!(req.headers.get("content-type")||"").toLowerCase().startsWith("application/json"))return send({error:"JSON required"},415);let reqBody;try{const rawBody=await req.text();if(rawBody.length>2048)return send({error:"Request too large"},413);reqBody=JSON.parse(rawBody)}catch{return send({error:"Malformed JSON"},400)}const kind=reqBody?.kind;
  if(!["lookup","nearby"].includes(mode)||!["product","outlet"].includes(kind))return send({error:"Invalid query"},400);
  if(mode==="nearby"&&kind!=="outlet")return send({error:"Nearby supports outlets only"},400);
  if(typeof reqBody!=="object"||reqBody===null||Array.isArray(reqBody)||typeof reqBody.q!=="string")return send({error:"Malformed search payload"},400);const phrase=reqBody.q.trim();
  if(phrase.length>100||(/\p{Cc}/u.test(phrase)))return send({error:"Query too long or malformed"},400);
  if(mode==="lookup"&&!phrase)return send({items:[],reason:"empty_query"});
  if(mode==="lookup"&&/^\d{8,14}$/.test(phrase)&&kind==="product"){
   let sum=0;for(let i=phrase.length-2,j=0;i>=0;i--,j++)sum+=Number(phrase[i])*(j%2?1:3);
   if(!([8,12,13,14].includes(phrase.length))||(10-sum%10)%10!==Number(phrase.at(-1)))return send({error:"Invalid barcode checksum"},400);
  }
  let rpc="catalog_search",payload={p_kind:kind,p_query:phrase,p_limit:20};
  if(mode==="nearby"){
   const lat=Number(reqBody.lat),lng=Number(reqBody.lng);
   if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<-90||lat>90||lng<-180||lng>180||reqBody.lat===undefined||reqBody.lng===undefined)return send({error:"Invalid location"},400);
   rpc="catalog_nearby";payload={p_lat:lat,p_lng:lng,p_radius:25000,p_query:phrase,p_limit:20};
  }
  try{
   const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");
   if(!base||!key)throw Error("Anonymous gateway unavailable");
   const headers={apikey:key,authorization:"Bearer "+key,"content-type":"application/json",accept:"application/json"};
   const call=async(fn,arg)=>{const r=await fetch(new URL("/rest/v1/rpc/"+fn,base),{method:"POST",headers,body:JSON.stringify(arg),signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error("Public catalog unavailable");return r.json()};
   const rows=await call(rpc,payload);
   if(!Array.isArray(rows))throw Error("Invalid catalog");
   const entries=rows.slice(0,20).map(row=>row.entry||row);
   if(entries.some(e=>!e.id||e.status!=="published"||e.kind!==kind))throw Error("Unexpected catalog status");
   const snapshot=entries.length?await call("catalog_snapshot",{p_entries:entries.map(x=>x.id),p_sources:[]}):{evidence:[],sources:[]};
   const evid=Array.isArray(snapshot.evidence)?snapshot.evidence:[],sources=Array.isArray(snapshot.sources)?snapshot.sources:[];
 const campaignRefs=kind==="product"&&entries.length?await query("boycott_campaign_reference","source_key,target_name,target_key,campaign_tier,citation_url,source_publication_date","target_name.asc"):[];
 const canon=s=>typeof s==="string"?s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu,""):"";
   const sourceMap=new Map(sources.filter(s=>s.status==="approved"&&s.publication_authorized).map(s=>[s.id,s]));
   const now=Date.now();
   const tzParts=new Intl.DateTimeFormat("en",{timeZone:"Asia/Colombo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const tzDate=k=>tzParts.find(p=>p.type===k)?.value||"";const colomboToday=tzDate("year")+"-"+tzDate("month")+"-"+tzDate("day");
   const safeDate=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)?x:null;
   const fresh=(x,days)=>{const t=Date.parse(x);return Number.isFinite(t)&&t<=now&&now-t<=days*86400000;};
   let items=entries.map(e=>{
 const scoped=evid.filter(x=>x.entry_id===e.id&&x.review_status==="approved"&&x.publication_authorized===true&&x.scope_confirmed===true&&sourceMap.has(x.source_id));
 const voluntary=(type,assessment)=>scoped.find(x=>x.claim_type===type&&x.assessment===assessment&&x.consent_at&&x.consent_withdrawn_at===null&&fresh(x.reviewed_at,180));
 const declaredHalal=voluntary("halal_operator","operator_declared");
 const declaredOwnership=voluntary("muslim_owned","business_declared");
 const origin=scoped.find(x=>x.claim_type==="origin"&&["sri_lankan_manufactured","sri_lankan_owned"].includes(x.assessment)&&x.compatibility_reviewed===true&&fresh(x.reviewed_at,365));
 const matches=kind==="product"&&canon(e.brand).length>1?campaignRefs.filter(x=>x.source_key==="bds_guide"&&canon(x.target_name)===canon(e.brand)).slice(0,2):[];
    const related=evid.filter(x=>x.entry_id===e.id&&x.claim_type==="certification"&&x.review_status==="approved"&&x.publication_authorized===true&&x.scope_confirmed===true&&sourceMap.has(x.source_id));
    const conflict=related.some(x=>["revoked","suspended","needs_recheck"].includes(x.assessment));
    const cert=!conflict&&related.find(x=>{
      const s=sourceMap.get(x.source_id);
      return x.assessment==="verified_current"&&s?.source_type==="certification"&&safeDate(x.valid_from)&&safeDate(x.valid_until)&&x.valid_from<=colomboToday&&x.valid_until>=colomboToday&&fresh(x.checked_at,30)&&fresh(x.reviewed_at,30)&&typeof x.source_url==="string"&&x.source_url.startsWith("https://");
    });
    return {id:e.id,kind:e.kind,name:e.name,brand:e.brand,category:e.category,pack_size:e.pack_size,city:e.city,address:e.address,description:e.description,
 certification:cert?{status:"verified_current",source_url:cert.source_url,valid_until:cert.valid_until}:{status:conflict?"needs_review":"unknown"},
 operator_declaration:declaredHalal?{status:"operator_declared",source_url:declaredHalal.source_url}:{status:"unknown"},
 business_ownership:declaredOwnership?{status:"voluntarily_declared"}:{status:"unknown"},
 origin:origin?{status:origin.assessment,source_url:origin.source_url}:{status:"unknown"},
 campaign_reference:{status:matches.length?"brand_name_match_only":"unknown",scope:"Name match only; not an exact product finding",matches:matches.map(x=>({target_name:x.target_name,tier:x.campaign_tier,guide_date:x.source_publication_date,source_url:x.citation_url}))}};
   });
   const alternativeMode=reqBody.intent==="alternative"&&kind==="product";
   if(alternativeMode){items=items.map(x=>({...x,recommendation_status:"unverified_candidate"}));}
   if(!alternativeMode&&items.length===0&&kind==="product"&&mode==="lookup"&&/^(?:\d{8}|\d{12,14})$/.test(phrase)){const openData=await openFoodFactsBarcode(phrase);if(openData)items=[openData];}
   return send({items,recommendation_status:alternativeMode?"no_verified_equivalent_recommendations":"not_applicable",recommendations:[],source:"public-reviewed-catalog",as_of:new Date().toISOString(),evidence_scope:"exact_entry",missing_is_unknown:true});
  }catch{return send({error:"Public directory unavailable",items:[]},503);}
 }
 if(u.searchParams.get("format")==="json"){
  try{
   const [sources,campaigns]=await Promise.all([
    query("source_directory","source_key,display_name,publisher_name,source_family,official_url,lookup_url,access_mode,feed_status,last_successful_sync_at,last_reviewed_at,latest_snapshot_count,freshness_hours,sort_order,status_message","sort_order.asc"),
    query("boycott_campaign_reference","target_name,target_key,campaign_tier,citation_url,source_publication_date,reviewed_at,explanatory_note","target_name.asc")
   ]);
   const assessed=sources.map(s=>{const synced=Date.parse(s.last_successful_sync_at||"");const maxAge=(Number(s.freshness_hours)||168)*3600000;return (s.feed_status==="connected"&&(!Number.isFinite(synced)||Date.now()-synced>maxAge))?{...s,feed_status:"stale"}:s;});return send({app:"Muslim Lanka",verified_products:false,feeds_live:assessed.some(s=>s.feed_status==="connected"),sources:assessed,campaigns,read_at:new Date().toISOString()});
  }catch{return send({error:"Source directory temporarily unavailable",verified_products:false,sources:[],campaigns:[]},503);}
 }
 if(u.searchParams.has("format"))return send({error:"Unsupported format"},400);
 // Browser-facing HTML redirects to the HTML-safe site host. Existing JSON, manifest, staff and source APIs stay on Supabase.
 if ((req.method==="GET"||req.method==="HEAD") && (u.searchParams.size===0 || (u.searchParams.size===1&&u.searchParams.get("view")==="discover"))) {
  const destination="https://muslim-lanka-live-projectrippleconnect-1242.vercel.app"+(u.searchParams.get("view")==="discover"?"?view=discover":"");
  return new Response(null,{status:302,headers:{"location":destination,"cache-control":"no-store","x-content-type-options":"nosniff"}});
 }
 const nonce=crypto.randomUUID().replaceAll("-","");
 const discoverView=u.searchParams.get("view")==="discover";
 const shareHead=discoverView?"":await liveShareHead(u);
 let page=discoverView?html:salahHtml;if(shareHead)page=page.replace(/<title>[^<]*<\/title>/,shareHead);
 const body=page.replace(/<script(?=\s|>)/,'<script nonce="'+nonce+'"');
 const h={"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"SAMEORIGIN","content-security-policy":"default-src 'none'; base-uri 'none'; frame-ancestors 'self'; frame-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'; img-src 'self' data: blob: https://api.maptiler.com https://*.googleusercontent.com https://tkcgbjttebqqgwdmzzhm.supabase.co https://upload.wikimedia.org https://*.fbcdn.net; media-src 'self' blob: https://cdn.islamic.network https://cdn.aladhan.com; font-src 'self'"};
 return new Response(req.method==="HEAD"?null:body,{headers:h});
});
