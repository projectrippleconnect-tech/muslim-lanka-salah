// ---- Ask a Scholar: an index of IslamQA's English topics (weekly mirror of links only). Topics load first; a topic's own questions load when it is opened (?api=qa&cat=), its sub-topics show as tiles, search asks the server (?api=qa&q=). Every answer opens on islamqa.info; no answer text is copied. ----
var qa={data:null,loading:null,error:false,view:'home',cat:null,sub:null,q:'',shown:40,body:null,fresh:false,branches:new Map(),found:null,seq:0};
Object.assign(UI.en,{"qaTitle":"Ask a Scholar","qaSub":"Questions and answers from IslamQA","qaSearch":"Search questions or #number","qaGo":"Search","qaTopics":"Topics","qaSaved":"Saved","qaAll":"All","qaBack":"Topics","qaLoading":"Loading questions…","qaUnavailable":"The question index is not available right now. You can still open IslamQA.","qaNoMatch":"No questions match. Try other words, or open IslamQA.","qaOpenNumber":"Open answer #{n} on IslamQA","qaNotFound":"Can't find your question?","qaAskNote":"Send it to the IslamQA scholars on their website.","qaAsk":"Ask on IslamQA","qaSite":"Open IslamQA","qaCount":"{n} questions","qaMore":"Show more","qaSave":"Save","qaUnsave":"Remove from saved","qaNoSaved":"No saved questions yet. Tap ☆ on a question to keep it here, on this phone only.","qaCredit":"Answers © Islam Q&A (islamqa.info). Each answer opens on their website.","qaUpdated":"Index updated","qaOpens":"Opens islamqa.info","qaSearching":"Searching…"});
Object.assign(UI.ta,{"qaTitle":"அறிஞரிடம் கேளுங்கள்","qaSub":"IslamQA இன் கேள்விகளும் பதில்களும்","qaSearch":"கேள்விகள் அல்லது #எண் தேடுக","qaGo":"தேடு","qaTopics":"தலைப்புகள்","qaSaved":"சேமித்தவை","qaAll":"அனைத்தும்","qaBack":"தலைப்புகள்","qaLoading":"கேள்விகள் ஏற்றப்படுகின்றன…","qaUnavailable":"கேள்விப் பட்டியல் இப்போது கிடைக்கவில்லை. IslamQA ஐத் திறக்கலாம்.","qaNoMatch":"பொருந்தும் கேள்விகள் இல்லை. வேறு சொற்களில் முயற்சிக்கவும், அல்லது IslamQA ஐத் திறக்கவும்.","qaOpenNumber":"பதில் #{n} ஐ IslamQA இல் திற","qaNotFound":"உங்கள் கேள்வி கிடைக்கவில்லையா?","qaAskNote":"IslamQA இணையதளத்தில் அறிஞர்களுக்கு அனுப்புங்கள்.","qaAsk":"IslamQA இல் கேளுங்கள்","qaSite":"IslamQA ஐத் திற","qaCount":"{n} கேள்விகள்","qaMore":"மேலும் காட்டு","qaSave":"சேமி","qaUnsave":"சேமித்ததிலிருந்து நீக்கு","qaNoSaved":"சேமித்த கேள்விகள் இல்லை. ஒரு கேள்வியில் ☆ ஐத் தட்டினால் அது இந்தத் தொலைபேசியில் மட்டும் சேமிக்கப்படும்.","qaCredit":"பதில்கள் © Islam Q&A (islamqa.info). ஒவ்வொரு பதிலும் அவர்களின் இணையதளத்தில் திறக்கும்.","qaUpdated":"பட்டியல் புதுப்பிக்கப்பட்டது","qaOpens":"islamqa.info இல் திறக்கும்","qaSearching":"தேடுகிறது…"});
Object.assign(UI.si,{"qaTitle":"විද්වතෙකුගෙන් අසන්න","qaSub":"IslamQA හි ප්‍රශ්න සහ පිළිතුරු","qaSearch":"ප්‍රශ්න හෝ #අංකය සොයන්න","qaGo":"සොයන්න","qaTopics":"මාතෘකා","qaSaved":"සුරැකි","qaAll":"සියල්ල","qaBack":"මාතෘකා","qaLoading":"ප්‍රශ්න පූරණය වෙමින්…","qaUnavailable":"ප්‍රශ්න ලැයිස්තුව දැන් ලබා ගත නොහැක. IslamQA විවෘත කළ හැක.","qaNoMatch":"ගැළපෙන ප්‍රශ්න නැත. වෙනත් වචන උත්සාහ කරන්න, නැතහොත් IslamQA විවෘත කරන්න.","qaOpenNumber":"පිළිතුර #{n} IslamQA හි විවෘත කරන්න","qaNotFound":"ඔබේ ප්‍රශ්නය හමු නොවූයේද?","qaAskNote":"එය IslamQA වෙබ් අඩවියේ විද්වතුන්ට යවන්න.","qaAsk":"IslamQA හි අසන්න","qaSite":"IslamQA විවෘත කරන්න","qaCount":"ප්‍රශ්න {n}","qaMore":"තවත් පෙන්වන්න","qaSave":"සුරකින්න","qaUnsave":"සුරැකි ලැයිස්තුවෙන් ඉවත් කරන්න","qaNoSaved":"සුරැකි ප්‍රශ්න තවම නැත. ප්‍රශ්නයක ☆ තට්ටු කළ විට එය මෙම දුරකථනයේ පමණක් සුරැකේ.","qaCredit":"පිළිතුරු © Islam Q&A (islamqa.info). සෑම පිළිතුරක්ම ඔවුන්ගේ වෙබ් අඩවියේ විවෘත වේ.","qaUpdated":"ලැයිස්තුව යාවත්කාලීන විය","qaOpens":"islamqa.info හි විවෘත වේ","qaSearching":"සොයමින්…"});
const QA_SITE='https://islamqa.info/en',QA_ASK='https://islamqa.info/en/ask';
function qaKey(s){return String(s??'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
function qaValid(d){return !!d&&d.format===2&&Array.isArray(d.categories)&&d.categories.length>0}
function qaPrepare(d){const cats=new Map();
 for(const c of d.categories){if(!Array.isArray(c)||!Number.isInteger(c[0])||c[0]<=0||typeof c[2]!=='string'||!c[2])continue;cats.set(c[0],{id:c[0],parent:Number.isInteger(c[1])?c[1]:null,name:c[2].slice(0,80),count:Number.isInteger(c[3])&&c[3]>0?c[3]:0,branch:Number.isInteger(c[4])&&c[4]>=0?c[4]:null,kids:[]})}
 for(const c of cats.values()){if(c.parent!=null&&c.parent!==c.id&&cats.has(c.parent))cats.get(c.parent).kids.push(c.id);else c.parent=null}
 return {cats,top:[...cats.values()].filter(c=>c.parent==null),synced:typeof d.synced_at==='string'?Date.parse(d.synced_at):NaN}}
function qaQs(list){return (Array.isArray(list)?list:[]).filter(q=>Array.isArray(q)&&Number.isInteger(q[0])&&q[0]>0&&typeof q[1]==='string'&&q[1]).map(q=>({id:q[0],title:q[1].slice(0,300),cats:(Array.isArray(q[2])?q[2]:[]).filter(Number.isInteger)}))}
function qaBranch(id){const d=qa.data,out=new Set(),walk=x=>{if(out.has(x)||!d.cats.has(x))return;out.add(x);d.cats.get(x).kids.forEach(walk)};walk(id);return out}
function qaCount(id){const c=qa.data.cats.get(id);if(c&&c.branch!=null)return c.branch;let n=0;for(const x of qaBranch(id))n+=qa.data.cats.get(x).count;return n}
function qaStore(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
function qaRead(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}}
function qaSaved(){const a=qaRead('ml.qa.saved');return Array.isArray(a)?a.filter(x=>x&&Number.isInteger(x.id)&&x.id>0&&typeof x.t==='string').slice(0,300):[]}
function qaIsSaved(id){return qaSaved().some(x=>x.id===id)}
function qaToggleSave(q){const a=qaSaved(),i=a.findIndex(x=>x.id===q.id);if(i>=0)a.splice(i,1);else a.unshift({id:q.id,t:q.title.slice(0,300)});qaStore('ml.qa.saved',a.slice(0,300));return i<0}
async function qaGet(qs){const r=await fetch('?api=qa'+qs,{headers:{accept:'application/json'}});if(!r.ok)throw Error('qa '+r.status);return r.json()}
async function qaLoad(force=false){if(qa.data&&!force&&qa.fresh)return qa.data;if(qa.loading)return qa.loading;
 const c=qaRead('ml.qa.v2');const cached=c&&qaValid(c.d)&&Number.isFinite(c.t)?c:null;
 if(cached&&!qa.data)qa.data=qaPrepare(cached.d);
 if(cached&&!force&&Date.now()-cached.t<12*3600000){qa.fresh=true;return qa.data}
 qa.loading=(async()=>{try{const d=await qaGet('');if(!qaValid(d))throw Error('bad');qa.data=qaPrepare(d);qa.fresh=true;qa.error=false;qa.branches.clear();qaStore('ml.qa.v2',{t:Date.now(),d})}catch{qa.error=!qa.data}finally{qa.loading=null}return qa.data})();
 return qa.loading}
// One topic's own questions (its sub-topics open as tiles): kept in memory, and the last 12 topics opened are kept on the phone for 12 hours.
async function qaLoadBranch(id){const mem=qa.branches.get(id);if(mem&&Date.now()-mem.t<12*3600000)return mem.qs;
 const k='ml.qa.b.'+id,c=qaRead(k);if(c&&Number.isFinite(c.t)&&Date.now()-c.t<12*3600000&&Array.isArray(c.q)){const qs=qaQs(c.q);qa.branches.set(id,{t:c.t,qs});return qs}
 try{const d=await qaGet('&cat='+id);if(!d||d.format!==2||!Array.isArray(d.questions))throw Error('bad');const qs=qaQs(d.questions),t=Date.now();qa.branches.set(id,{t,qs});
  const keys=(qaRead('ml.qa.bk')||[]).filter(x=>x!==k);keys.unshift(k);keys.slice(12).forEach(x=>{try{localStorage.removeItem(x)}catch{}});qaStore('ml.qa.bk',keys.slice(0,12));qaStore(k,{t,q:d.questions});return qs}
 catch{return mem?mem.qs:(c&&Array.isArray(c.q)?qaQs(c.q):null)}}
async function qaSearch(text){const raw=String(text||'').trim(),num=/^#?\s*(\d{1,9})$/.exec(raw);
 try{const d=await qaGet('&q='+encodeURIComponent(raw.slice(0,100)));if(!d||d.format!==2||!Array.isArray(d.questions))throw Error('bad');return {number:num?Number(num[1]):null,hits:qaQs(d.questions),offline:false}}
 catch{const words=qaKey(raw).split(' ').filter(w=>w.length>1),seen=new Map();for(const b of qa.branches.values())for(const q of b.qs){const key=qaKey(q.title);if((num&&q.id===Number(num[1]))||(!num&&words.length&&words.every(w=>key.includes(w))))seen.set(q.id,q)}
  return {number:num?Number(num[1]):null,hits:[...seen.values()].sort((a,b)=>b.id-a.id).slice(0,60),offline:true}}}
function qaLink(text,href,cls=''){const a=safeElement('a',cls,text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a}
function qaRow(q){const row=safeElement('div','qa-q'),a=qaLink('',QA_SITE+'/answers/'+q.id,'qa-q-link');a.append(safeElement('strong','',q.title),safeElement('small','','IslamQA #'+q.id+' · '+u('qaOpens')+' ↗'));
 const on=qaIsSaved(q.id),star=safeElement('button','qa-star'+(on?' on':''),on?'★':'☆');star.type='button';star.setAttribute('aria-label',on?u('qaUnsave'):u('qaSave'));star.setAttribute('aria-pressed',String(on));
 star.onclick=()=>{const now=qaToggleSave(q);star.textContent=now?'★':'☆';star.classList.toggle('on',now);star.setAttribute('aria-label',now?u('qaUnsave'):u('qaSave'));star.setAttribute('aria-pressed',String(now));if(qa.view==='saved'&&!now)row.remove()};
 row.append(a,star);return row}
function qaList(items){const box=safeElement('div','qa-list');let shown=0;const more=safeElement('button','dsc-more',u('qaMore'));more.type='button';
 const add=()=>{items.slice(shown,shown+qa.shown).forEach(q=>box.insertBefore(qaRow(q),more));shown+=qa.shown;if(shown>=items.length)more.remove()};
 box.append(more);more.onclick=add;add();return box}
function qaAskCard(){const c=safeElement('div','qa-ask');c.append(safeElement('h3','',u('qaNotFound')),safeElement('p','',u('qaAskNote')));const row=safeElement('div','qa-ask-row');row.append(qaLink(u('qaAsk')+' ↗',QA_ASK,'qa-btn'),qaLink(u('qaSite')+' ↗',QA_SITE,'qa-btn qa-btn-line'));c.append(row);return c}
function qaCredit(){const p=safeElement('p','qa-credit',u('qaCredit'));const d=qa.data;if(d&&Number.isFinite(d.synced)){let when='';try{when=new Intl.DateTimeFormat(state.lang==='en'?'en-GB':state.lang+'-LK',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Colombo'}).format(new Date(d.synced))}catch{}p.append(document.createTextNode(' '+u('qaUpdated')+' '+when+'.'))}return p}
function qaChip(text,on,fn){const b=safeElement('button','qa-chip'+(on?' on':''),text);b.type='button';b.setAttribute('aria-pressed',String(!!on));b.onclick=fn;return b}
function qaSearchBar(){const f=safeElement('div','dsc-search qa-search'),i=document.createElement('input');i.type='search';i.maxLength=100;i.autocomplete='off';i.enterKeyHint='search';i.placeholder=u('qaSearch');i.setAttribute('aria-label',u('qaSearch'));i.value=qa.q;
 const go=safeElement('button','',u('qaGo'));go.type='button';const run=()=>{qa.q=i.value.trim().slice(0,100);if(qa.view==='saved'&&!qa.q)return;qa.view=qa.q?'search':'home';qaRender()};go.onclick=()=>{clearTimeout(qa.typing);run()};i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(qa.typing);run()}});
 i.addEventListener('input',()=>{clearTimeout(qa.typing);const v=i.value.trim();if(v.length>=3||(!v&&qa.view==='search'))qa.typing=setTimeout(run,350)});f.append(i,go);return f}
function qaTiles(list){const grid=safeElement('div','qa-grid');for(const c of list){const t=safeElement('button','qa-tile');t.type='button';t.append(safeElement('span','',c.name),safeElement('small','',hacFmt('qaCount',{n:qaCount(c.id)})));t.onclick=()=>{qa.view='cat';qa.cat=c.id;qaRender();if(qa.body)qa.body.scrollTop=0};grid.append(t)}return grid}
function qaRender(){const body=qa.body;if(!body)return;const d=qa.data,nodes=[],seq=++qa.seq,box=qa.content||body;$('sheetTitle').textContent=u('qaTitle');if(qa.bar){qa.bar.hidden=!d||qa.view==='cat';const i=qa.bar.querySelector('input');if(i&&document.activeElement!==i&&i.value!==qa.q)i.value=qa.q;i&&i.setAttribute('placeholder',u('qaSearch'))}
 const done=()=>{nodes.push(qaAskCard(),qaCredit());box.replaceChildren(...nodes)},status=t=>safeElement('p','dsc-status',t);
 if(!d){nodes.push(status(qa.loading?u('qaLoading'):u('qaUnavailable')),qaAskCard(),safeElement('p','qa-credit',u('qaCredit')));box.replaceChildren(...nodes);return}
 if(qa.view==='cat'&&d.cats.has(qa.cat)){const c=d.cats.get(qa.cat),up=c.parent!=null&&d.cats.has(c.parent)?d.cats.get(c.parent):null,back=safeElement('button','qa-back','‹ '+(up?up.name:u('qaBack')));back.type='button';
  back.onclick=()=>{if(up)qa.cat=up.id;else{qa.view='home';qa.cat=null}qaRender();body.scrollTop=0};nodes.push(back,safeElement('h3','qa-head',c.name));
  const kids=c.kids.map(k=>d.cats.get(k)).filter(k=>qaCount(k.id)>0);if(kids.length)nodes.push(qaTiles(kids));
  if(!c.count){done();return}
  const mem=qa.branches.get(c.id);
  if(!mem){nodes.push(status(u('qaLoading')));done();qaLoadBranch(c.id).then(qs=>{if(qa.seq!==seq||qa.view!=='cat'||qa.cat!==c.id)return;if(qs)qaRender();else{const s=body.querySelector('.dsc-status');if(s)s.textContent=u('qaUnavailable')}});return}
  const items=mem.qs.filter(q=>!q.cats.length||q.cats.includes(c.id)).sort((a,b)=>b.id-a.id);nodes.push(safeElement('p','qa-count',hacFmt('qaCount',{n:items.length})),qaList(items));done();return}
 const chips=safeElement('div','qa-chips');chips.append(qaChip(u('qaSaved'),qa.view==='saved',()=>{qa.view=qa.view==='saved'?'home':'saved';qaRender()}));nodes.push(chips);
 if(qa.view==='search'&&qa.q){const r=qa.found&&qa.found.q===qa.q?qa.found.r:null;
  if(!r){nodes.push(status(u('qaSearching')));done();const q=qa.q;qaSearch(q).then(r=>{qa.found={q,r};if(qa.seq===seq&&qa.view==='search'&&qa.q===q)qaRender()});return}
  if(r.number&&!r.hits.length)nodes.push(qaLink(hacFmt('qaOpenNumber',{n:r.number})+' ↗',QA_SITE+'/answers/'+r.number,'qa-btn qa-btn-line'));else if(!r.hits.length)nodes.push(safeElement('p','dsc-empty',r.offline?u('qaUnavailable'):u('qaNoMatch')));else nodes.push(qaList(r.hits))}
 else if(qa.view==='saved'){const items=qaSaved().map(x=>({id:x.id,title:x.t,cats:[]}));nodes.push(items.length?qaList(items):safeElement('p','dsc-empty',u('qaNoSaved')))}
 else{nodes.push(safeElement('h3','qa-label',u('qaTopics')),qaTiles(d.top.filter(c=>qaCount(c.id)>0)))}
 done()}
async function qaOpen(){qa.view='home';qa.q='';qa.cat=null;qa.sub=null;qa.found=null;const body=safeElement('div','qa-body');qa.body=body;qa.bar=qaSearchBar();qa.content=safeElement('div','qa-body');body.append(qa.bar,qa.content);openSheet(u('qaTitle'),body);qaRender();
 if(!qa.data||!qa.fresh){await qaLoad();if(qa.body===body)qaRender()}}
function qaPaint(){if(typeof qa==='undefined'||!qa)return;if(qa.body&&qa.body.isConnected&&!$('overlay').hidden)qaRender()}
$('moreQa').onclick=qaOpen;
if(typeof paintNew==='function')paintNew();
