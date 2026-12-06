var FJ_KEY='ml.fajr.v1',FJ_XKEY='ml.fajr.x1',FJ_OLD_LENS=[7,30,40,100,365,0],FJ_PRESETS=[7,15,30,40,100,365,0],FJ_MILES=[1,7,15,30,40,50,100,200,365,500,1000],FJ_REM={prep:false,prepAt:'21:30',bed:false,bedAt:'22:30',follow:false},FJ_EARLIEST='04:00';
var fjDay='',fjCal=null,fjCalOpen=false,fjMoreOpen=false,fjPhaseSeen='',fjTimers=[],fjTimerSig='';
function fjFmt(k,vars){let s=u(k);for(const [a,b] of Object.entries(vars||{}))s=s.split('{'+a+'}').join(String(b));return s}
function fjDateOk(k){if(typeof k!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(k))return false;const t=new Date(k+'T12:00:00Z');return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===k}
function fjTimeOk(t){return typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)}
function fjShift(k,n){const [y,m,d]=k.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10)}
function fjDiff(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)}
function fjMin(...ks){const v=ks.filter(fjDateOk).sort();return v[0]||null}
// -- storage. ml.fajr.v1 keeps the v2 shape older releases read and rewrite (days, compatible journey, hide);
// everything new lives in ml.fajr.x1, which older releases never touch, so a rollback loses nothing.
function fjCleanV1(d){const o={v:2,days:{},ch:null,hide:false};if(!d||typeof d!=='object'||Array.isArray(d))return o;
 if(d.days&&typeof d.days==='object'&&!Array.isArray(d.days))for(const [k,v] of Object.entries(d.days))if(fjDateOk(k)&&(v==='c'||v==='m'||v==='h'))o.days[k]=v;
 if(d.ch&&typeof d.ch==='object'&&FJ_OLD_LENS.includes(d.ch.len)&&fjDateOk(d.ch.start))o.ch={len:d.ch.len,start:d.ch.start};
 o.hide=d.hide===true;return o}
function fjCleanCh(c){if(!c||typeof c!=='object'||Array.isArray(c))return null;const len=Number(c.len);if(!Number.isInteger(len)||len<0||len===1||len>1000||!fjDateOk(c.start))return null;
 const o={len,start:c.start,pz:[],paused:null};let last=c.start;
 if(Array.isArray(c.pz))for(const p of c.pz.slice(0,100))if(Array.isArray(p)&&fjDateOk(p[0])&&fjDateOk(p[1])&&p[0]>=last&&p[1]>p[0]){o.pz.push([p[0],p[1]]);last=p[1]}
 if(fjDateOk(c.paused)&&c.paused>=last)o.paused=c.paused;return o}
function fjCleanHist(h){if(!Array.isArray(h))return [];const out=[];for(const j of h.slice(-50)){if(!j||typeof j!=='object')continue;const len=Number(j.len),rec=Number(j.rec);
 if(Number.isInteger(len)&&len>=0&&len<=1000&&fjDateOk(j.start)&&fjDateOk(j.end)&&j.end>=j.start&&Number.isInteger(rec)&&rec>=0&&rec<=40000)out.push({len,start:j.start,end:j.end,rec,done:j.done===true})}return out}
function fjCleanRem(r){const o={...FJ_REM};if(r&&typeof r==='object'){for(const k of ['prep','bed','follow'])if(typeof r[k]==='boolean')o[k]=r[k];for(const k of ['prepAt','bedAt'])if(fjTimeOk(r[k]))o[k]=r[k]}return o}
function fjCleanX(x){const o={v:1,t:{},ch:null,hist:[],since:null,rem:{...FJ_REM},card:true,mirror:null,has:false};if(!x||typeof x!=='object'||Array.isArray(x))return o;o.has=true;
 if(x.t&&typeof x.t==='object'&&!Array.isArray(x.t))for(const [k,v] of Object.entries(x.t))if(fjDateOk(k)&&(v==='b'||v==='a'||v==='n'))o.t[k]=v;
 o.ch=fjCleanCh(x.ch);o.hist=fjCleanHist(x.hist);o.since=fjDateOk(x.since)?x.since:null;o.rem=fjCleanRem(x.rem);o.card=x.card!==false;o.mirror=typeof x.mirror==='string'?x.mirror.slice(0,200):null;return o}
function fjRead(){let a=null,b=null;try{a=JSON.parse(localStorage.getItem(FJ_KEY)||'null')}catch{}try{b=JSON.parse(localStorage.getItem(FJ_XKEY)||'null')}catch{}
 const v1=fjCleanV1(a),x=fjCleanX(b),mirror=JSON.stringify(v1.ch);
 // Journey started or ended by an older release since our last save (or first run on v34): adopt it.
 const ch=!x.has||x.mirror!==mirror?(v1.ch?{len:v1.ch.len,start:v1.ch.start,pz:[],paused:null}:null):x.ch;
 const t={};for(const [k,v] of Object.entries(x.t))if(v1.days[k])t[k]=v;
 return {days:v1.days,hide:v1.hide,t,ch,hist:x.hist,since:x.since,rem:x.rem,card:x.card}}
function fjCompat(ch){return ch&&FJ_OLD_LENS.includes(ch.len)&&!ch.paused&&!ch.pz.length?{len:ch.len,start:ch.start}:null}
function fjWrite(d){const v1=fjCleanV1({days:d.days,ch:fjCompat(d.ch),hide:d.hide}),t={};for(const [k,v] of Object.entries(d.t||{}))if(v1.days[k]&&(v==='b'||v==='a'||v==='n'))t[k]=v;
 const x={v:1,t,ch:fjCleanCh(d.ch),hist:fjCleanHist(d.hist),since:fjDateOk(d.since)?d.since:null,rem:fjCleanRem(d.rem),card:d.card!==false,mirror:JSON.stringify(v1.ch)};
 try{localStorage.setItem(FJ_KEY,JSON.stringify(v1));localStorage.setItem(FJ_XKEY,JSON.stringify(x));return true}catch{toast(u('fjSaveFail'));return false}}
// -- time rules (Asia/Colombo, ACJU zone times only)
function fjTimes(k){if(!k)return null;const e=activeEntry(k);if(!e)return null;const f=atLocalDate(k,e.times.fajr),s=atLocalDate(k,e.times.sunrise),i=atLocalDate(k,e.times.isha);return f&&s?{fajr:f,sunrise:s,isha:i,hm:e.times}:null}
function fjPhase(d,now=new Date()){const today=localDateKey(now),rec=d.days[today]||null,tt=fjTimes(today),tm=fjTimes(nextDateKey(today)),o={today,rec,tt,tm,now};
 if(!tt)return {...o,s:'Z'};if(tt.isha&&now>=tt.isha)return {...o,s:'A'};if(rec)return {...o,s:'D'};if(now<tt.fajr)return {...o,s:'B'};if(now<tt.sunrise)return {...o,s:'C'};return {...o,s:'E'}}
function fjEarliestOk(now){const t=atLocalDate(localDateKey(now),FJ_EARLIEST);return !t||now>=t}
/** May a record for dateKey be created or changed now? Never the future, never today before Fajr, at most two years back. */
function fjCanRecord(k,now=new Date()){const today=localDateKey(now);if(!fjDateOk(k)||k>today||k<fjShift(today,-730))return false;if(k<today)return true;const tt=fjTimes(today);return tt?now>=tt.fajr:fjEarliestOk(now)}
// -- statistics. Consistency = recorded days ÷ days in the period from the later of its first day and your tracking start, up to today.
function fjSince(d,today){const first=Object.keys(d.days).filter(k=>k<=today).sort()[0];return fjMin(d.since&&d.since<=today?d.since:null,first,d.ch&&d.ch.start<=today?d.ch.start:null)}
function fjPeriod(d,from,to,since){if(!since)return {n:0,of:0,pct:null};const a=from>since?from:since;if(a>to)return {n:0,of:0,pct:null};let n=0,of=0;for(let k=a;k<=to;k=fjShift(k,1)){of++;if(d.days[k])n++}return {n,of,pct:Math.round(n/of*100)}}
function fjWeekStart(k){const dow=new Date(k+'T12:00:00Z').getUTCDay();return fjShift(k,-((dow+6)%7))}
function fjStats(d,today){const keys=Object.keys(d.days).filter(k=>k<=today).sort();let longest=0,run=0,prev='';
 for(const k of keys){run=prev&&fjShift(prev,1)===k?run+1:1;if(run>longest)longest=run;prev=k}
 let streak=0,k=d.days[today]?today:fjShift(today,-1);while(d.days[k]){streak++;k=fjShift(k,-1)}
 const since=fjSince(d,today);
 return {total:keys.length,streak,longest,since,today:d.days[today]||null,
  week:fjPeriod(d,fjWeekStart(today),today,since),month:fjPeriod(d,today.slice(0,7)+'-01',today,since),year:fjPeriod(d,today.slice(0,4)+'-01-01',today,since),
  before:keys.filter(k=>d.t[k]==='b').length,masjid:keys.filter(k=>d.days[k]==='m').length,timed:keys.filter(k=>d.t[k]).length}}
// -- journeys: date windows. Duration N days, ends start+N−1 plus any paused days. Records = recorded days inside the window (paused days excluded).
function fjPausedFn(ch,today){const r=ch.pz.map(p=>[p[0],p[1]]);if(ch.paused&&ch.paused<=today)r.push([ch.paused,fjShift(today,1)]);return k=>r.some(p=>k>=p[0]&&k<p[1])}
function fjJourney(ch,days,today){if(!ch)return null;const isP=fjPausedFn(ch,today),N=ch.len,upcoming=ch.start>today;let elapsed=0,records=0,pausedDays=0,active=0,end=null,k=ch.start,guard=0;
 if(N){while(active<N&&guard++<6000){if(isP(k)){if(k<=today)pausedDays++}else{active++;if(k<=today){elapsed++;if(days[k])records++}}end=k;k=fjShift(k,1)}}
 else while(k<=today&&guard++<40000){if(isP(k))pausedDays++;else{elapsed++;if(days[k])records++}k=fjShift(k,1)}
 const finished=!!N&&!upcoming&&end<today;
 return {len:N,start:ch.start,end,upcoming,finished,paused:!!ch.paused&&!finished,elapsed,records,pausedDays,remaining:N?Math.max(0,N-elapsed):null,
  pct:N?Math.min(100,Math.round(records/N*100)):(elapsed?Math.round(records/elapsed*100):0),full:!!N&&records>=N,untilStart:upcoming?fjDiff(today,ch.start):0}}
function fjJName(len){return FJ_PRESETS.includes(len)?u('fjJ'+len):u('fjJC')}
function fjArchive(d,today,done){const j=fjJourney(d.ch,d.days,today);if(!j||j.upcoming){d.ch=null;return}d.hist.push({len:j.len,start:j.start,end:j.finished?j.end:today,rec:j.records,done:!!done});d.ch=null}
// -- recording
function fjRecord(k,patch){if(!fjCanRecord(k)){toast(u(k>localDateKey()?'fjNoFuture':'fjTooEarly'));return false}const d=fjRead();
 d.days[k]=patch?.place||d.days[k]||'c';if(patch&&'time' in patch){if(patch.time)d.t[k]=patch.time;else delete d.t[k]}d.since=fjMin(d.since,k);if(fjWrite(d)){fjPaint();return true}return false}
function fjUnrecord(k){if(!fjCanRecord(k))return;const d=fjRead();delete d.days[k];delete d.t[k];fjWrite(d);fjPaint()}
function fjMark(where){const now=new Date(),k=localDateKey(now),d=fjRead(),ph=fjPhase(d,now);if(d.days[k])return fjPaint();fjRecord(k,ph.s==='C'?{place:where||'c',time:'b'}:{place:where||'c'})}
function fjWhere(where){const d=fjRead(),k=localDateKey();if(!d.days[k])return;d.days[k]=d.days[k]===where?'c':where;fjWrite(d);fjPaint()}
function fjTiming(v){const d=fjRead(),k=localDateKey();if(!d.days[k])return;if(d.t[k]===v)delete d.t[k];else d.t[k]=v;fjWrite(d);fjPaint()}
function fjUndo(){fjUnrecord(localDateKey())}
// -- labels
function fjLoc(){return state.lang==='en'?'en-GB':state.lang+'-LK'}
function fjLabelDate(k,opt){try{return new Intl.DateTimeFormat(fjLoc(),{day:'numeric',month:'short',...(opt||{}),timeZone:'UTC'}).format(new Date(k+'T12:00:00Z'))}catch{return k}}
function fjClock(t){return t?displayClock(t):'—'}
function fjCount(ms){const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?fjFmt('fjInHM',{h,m}):fjFmt('fjInM',{m:Math.max(1,m)})}
function fjBtn(cls,text,id,fn){const b=safeElement('button',cls,text);b.type='button';if(id)b.id=id;if(fn)b.onclick=fn;return b}
function fjChip(text,pressed,fn,data){const c=fjBtn('fj2-chip',text,'',fn);c.setAttribute('aria-pressed',String(!!pressed));if(data)for(const [a,b] of Object.entries(data))c.dataset[a]=b;return c}
function fjOn(){return mlRemote.fajr?.enabled!==false}
// -- the daily card states (shared by the Today card and the tracker)
function fjCardModel(d,ph,st){const s=ph.s,tt=ph.tt,tm=ph.tm,now=ph.now;
 if(s==='Z')return {s,title:u('fjNoZoneT'),sub:u('fjNoZoneS'),act:'zone'};
 if(s==='A'){const left=tm?tm.fajr-now:null;return {s,title:u('fjPrepT'),sub:tm?fjFmt('fjTomorrowAt',{f:fjClock(tm.fajr),s:fjClock(tm.sunrise)}):u('fjNoTomorrow'),count:tm?fjFmt('fjCountTo',{c:fjCount(left)}):'',act:'open',todayRec:ph.rec}}
 if(s==='B')return {s,title:u('fjBeforeT'),sub:fjFmt('fjTodayAt',{f:fjClock(tt.fajr),s:fjClock(tt.sunrise)}),count:fjFmt('fjCountTo',{c:fjCount(tt.fajr-now)}),act:'open'};
 if(s==='C')return {s,title:u('fjDuringT'),sub:fjFmt('fjUntilSunrise',{s:fjClock(tt.sunrise)}),count:fjFmt('fjSunriseIn',{c:fjCount(tt.sunrise-now)}),act:'record'};
 if(s==='D')return {s,title:u('fjDoneMsg'),sub:st.streak>1?fjFmt('fjStreakN',{n:st.streak}):tm?fjFmt('fjTomorrowAtF',{f:fjClock(tm.fajr)}):'',act:'done'};
 return {s,title:u('fjAskT'),sub:u('fjAskS'),act:'record'}}
function fjPaint(){const card=$('fajrCard');if(!card)return;const now=new Date(),today=localDateKey(now),d=fjRead(),ph=fjPhase(d,now);fjDay=today;fjPhaseSeen=today+ph.s+(ph.rec?'1':'0');
 const on=fjOn(),tab=$('fajrTab'),navb=document.querySelector('.nav-button[data-tab="fajr"]'),more=$('moreFajr');card.hidden=!on||d.hide;if(more)more.hidden=!on;if(navb)navb.hidden=!on;
 if(tab?.classList.contains('active')){if(on)fjRenderTab();else selectTab('today')}fjSchedule(d);fjPaintCard(d,ph)}
function fjPaintCard(d,ph){const card=$('fajrCard');if(!card||card.hidden)return;const st=fjStats(d,ph.today),m=fjCardModel(d,ph,st);
 card.dataset.state=m.s;$('fajrStatus').textContent=m.title;
 let sub=m.s==='D'||m.s==='Z'?m.sub:m.count?m.sub+' · '+m.count:m.sub;if(m.s!=='D'&&d.card&&st.streak>1)sub+=' · '+fjFmt('fjStreakN',{n:st.streak});if(m.s==='D'&&!d.card&&st.streak>1)sub='';$('fajrSub').textContent=sub;
 const b=$('fajrMark');b.disabled=false;b.dataset.act=m.act;b.textContent=m.act==='record'?'✓ '+u('fjRecordBtn'):m.act==='zone'?u('fjChooseZone'):m.act==='done'?'✓':u('fjOpenShort');
 b.setAttribute('aria-label',m.act==='done'?u('fjDoneMsg'):b.textContent)}
function fjQuick(){const act=$('fajrMark')?.dataset.act;if(act==='record')return fjMark('c');if(act==='zone')return openZonesNew();fjOpenTracker()}
function fjNewDay(){if(!fjDay)return;const now=new Date(),d=fjRead(),ph=fjPhase(d,now);if(fjDay!==localDateKey(now)||fjPhaseSeen!==ph.today+ph.s+(ph.rec?'1':'0')){fjPaint();return}
 if(now.getSeconds()===0){fjPaintCard(d,ph);const c=document.querySelector('#fjDaily .fj2-count');if(c){const m=fjCardModel(d,ph,fjStats(d,ph.today));c.textContent=m.count||''}}}
function fjOpenTracker(){selectTab('fajr')}
// -- tracker tab
function fjSection(title,id){const s=safeElement('section','fj2-sec');if(id)s.id=id;if(title)s.append(safeElement('h3','fj2-h',title));return s}
function fjDaily(d,ph,st){const m=fjCardModel(d,ph,st),box=safeElement('div','fj2-daily');box.id='fjDaily';box.dataset.state=m.s;
 box.append(safeElement('p','fj2-dtitle',m.title));if(m.sub)box.append(safeElement('p','fj2-dsub',m.sub));if(m.count)box.append(safeElement('p','fj2-count',m.count));
 if(m.s==='Z'){box.append(fjBtn('fj2-primary',u('fjChooseZone'),'fjZone',openZonesNew));if(fjCanRecord(ph.today))box.append(fjBtn('fj2-link',u('fjRecordAnyway'),'fjTabMark',()=>fjMark('c')))}
 if(m.s==='C'||m.s==='E')box.append(fjBtn('fj2-primary','✓ '+u(m.s==='C'?'fjPrayedBtn':'fjYesRecord'),'fjTabMark',()=>fjMark('c')));
 if(m.s==='B')box.append(safeElement('p','fj2-hint',u('fjNotYet')));
 if(m.s==='A'){const line=safeElement('p','fj2-hint',ph.rec?u('fjTodayRecorded'):u('fjTodayOpen'));box.append(line);if(!ph.rec&&fjCanRecord(ph.today))box.append(fjBtn('fj2-link',u('fjRecordToday'),'fjTabMark',()=>fjEditDay(ph.today)));box.append(fjBtn('fj2-link',fjRemSummary(d),'fjRemQuick',fjOpenReminders))}
 if(ph.rec&&(m.s==='D'||m.s==='A'))box.append(fjDetails(d,ph.today));
 return box}
function fjDetails(d,k){const w=safeElement('div','fj2-details');w.id='fjDetails';w.append(safeElement('p','fj2-small',u('fjDetailsOpt')));
 const r1=safeElement('div','fj2-chips');for(const [v,key] of [['b','fjBefore'],['a','fjAfter'],['n','fjNoSay']])r1.append(fjChip(u(key),d.t[k]===v,()=>fjTiming(v),{time:v}));
 const r2=safeElement('div','fj2-chips');for(const [v,key] of [['m','fjMasjid'],['h','fjElse']])r2.append(fjChip(u(key),d.days[k]===v,()=>fjWhere(v),{where:v}));
 const undo=fjBtn('fj2-link',u('fjUndo'),'fjTabUndo',fjUndo);w.append(r1,r2,undo);return w}
function fjWeek(d,today,since){const box=safeElement('div','fj2-week');box.id='fjWeek';const mon=fjWeekStart(today);
 for(let i=0;i<7;i++){const k=fjShift(mon,i),done=!!d.days[k],soon=k>today,pre=!done&&!soon&&(!since||k<since),b=fjBtn('fj2-wd','','');b.dataset.date=k;
  b.classList.add(done?'done':soon?'soon':pre?'pre':'open');if(k===today)b.classList.add('today');
  let wd='';try{wd=new Intl.DateTimeFormat(fjLoc(),{weekday:'short',timeZone:'UTC'}).format(new Date(k+'T12:00:00Z'))}catch{}
  b.append(safeElement('span','',wd),safeElement('strong','',String(Number(k.slice(8)))),safeElement('i','',done?'✓':''));
  b.setAttribute('aria-label',fjLabelDate(k,{weekday:'long'})+' · '+u(done?'fjLegendDone':soon?'fjLegendSoon':'fjLegendOpen'));
  if(soon||!fjCanRecord(k))b.disabled=true;else b.onclick=()=>fjEditDay(k);box.append(b)}return box}
function fjTile(n,label,id){const t=safeElement('div','fj2-tile');if(id)t.id=id;t.append(safeElement('strong','',String(n)),safeElement('span','',label));return t}
function fjPctText(p){return p.of?fjFmt('fjOfPct',{n:p.n,of:p.of,pct:p.pct}):'—'}
function fjStatsBlock(d,st){const box=safeElement('div');const tiles=safeElement('div','fj2-tiles');tiles.id='fjTiles';
 tiles.append(fjTile(st.week.of?st.week.n+'/'+st.week.of:'0',u('fjWeekL'),'fjTWeek'),fjTile(st.streak,u('fjStreakL'),'fjTStreak'),fjTile(st.total,u('fjTotalL'),'fjTTotal'));box.append(tiles);
 const tg=fjBtn('fj2-link',(fjMoreOpen?'▾ ':'▸ ')+u('fjMoreStats'),'fjMoreToggle',()=>{fjMoreOpen=!fjMoreOpen;fjRenderTab()});tg.setAttribute('aria-expanded',String(fjMoreOpen));box.append(tg);
 if(fjMoreOpen){const dl=safeElement('dl','fj2-dl');dl.id='fjMore';const row=(a,b)=>{dl.append(safeElement('dt','',a),safeElement('dd','',b))};
  row(u('fjWeekC'),fjPctText(st.week));row(u('fjMonthC'),fjPctText(st.month));row(u('fjYearC'),fjPctText(st.year));row(u('fjLongL'),String(st.longest));
  if(st.timed)row(u('fjBeforeC'),fjFmt('fjOfTimed',{n:st.before,of:st.timed}));if(st.masjid)row(u('fjMasjidC'),String(st.masjid));
  box.append(dl,safeElement('p','fj2-note',st.since?fjFmt('fjDefs',{d:fjLabelDate(st.since,{year:'numeric'})}):u('fjDefsNone')))}return box}
function fjJourneyBlock(d,today){const sec=fjSection(u('fjJourney'),'fjJourneySec');const j=fjJourney(d.ch,d.days,today);
 if(j){const card=safeElement('div','fj2-jcard');card.id='fjJCard';card.dataset.status=j.upcoming?'upcoming':j.finished?'finished':j.paused?'paused':'active';
  card.append(safeElement('p','fj2-jname',(j.len?fjFmt('fjDays',{n:j.len})+' · ':'')+fjJName(j.len)));
  card.append(safeElement('p','fj2-small',j.len?fjFmt('fjDates',{a:fjLabelDate(j.start,{year:'numeric'}),b:fjLabelDate(j.end,{year:'numeric'})}):fjFmt('fjSinceD',{d:fjLabelDate(j.start,{year:'numeric'})})));
  const status=j.upcoming?fjFmt(j.untilStart===1?'fjStartsTomorrow':'fjStartsIn',{d:fjLabelDate(j.start),n:j.untilStart}):j.finished?fjFmt(j.full?'fjFinishedFull':'fjFinished',{r:j.records,n:j.len}):j.paused?u('fjPausedS'):j.len?fjFmt('fjDayOf',{e:j.elapsed,n:j.len}):fjFmt('fjDayN',{e:j.elapsed});
  const stl=safeElement('p','fj2-jstatus',status);stl.id='fjJStatus';card.append(stl);
  if(!j.upcoming){const nums=safeElement('div','fj2-jnums');const add=(v,l)=>{const x=safeElement('span');x.append(safeElement('strong','',String(v)),document.createTextNode(' '+l));nums.append(x)};
   if(j.len)add(j.len,u('fjDurL'));add(j.elapsed,u('fjElapsedL'));add(j.records,u('fjRecordsL'));if(j.len&&!j.finished)add(j.remaining,u('fjLeftL'));if(j.pausedDays)add(j.pausedDays,u('fjPausedL'));card.append(nums);
   if(j.len){const bar=safeElement('div','fj2-bar');bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(j.len));bar.setAttribute('aria-valuenow',String(j.records));bar.setAttribute('aria-label',u('fjRecordsL'));const f=document.createElement('i');f.style.width=j.pct+'%';bar.append(f);card.append(bar)}
   card.append(safeElement('p','fj2-small',j.len?fjFmt('fjPctOfN',{pct:j.pct,r:j.records,n:j.len}):fjFmt('fjPctLife',{pct:j.pct,r:j.records,e:j.elapsed})))}
  const acts=safeElement('div','fj2-acts');
  if(j.finished){acts.append(fjBtn('fj2-small-btn',u('fjRestart'),'fjRestart',()=>{const x=fjRead(),len=x.ch.len;fjArchive(x,today,true);x.ch={len,start:today,pz:[],paused:null};x.since=fjMin(x.since,today);fjWrite(x);fjPaint()}),
    fjBtn('fj2-small-btn',u('fjExtend'),'fjExtend',()=>fjExtendSheet()),fjBtn('fj2-small-btn',u('fjCloseJ'),'fjCloseJ',()=>{const x=fjRead();fjArchive(x,today,true);fjWrite(x);fjPaint()}))}
  else{if(!j.upcoming)acts.append(fjBtn('fj2-small-btn',u(j.paused?'fjResume':'fjPause'),'fjPause',()=>{const x=fjRead();if(!x.ch)return fjPaint();if(x.ch.paused){if(x.ch.paused<today)x.ch.pz.push([x.ch.paused,today]);x.ch.paused=null}else x.ch.paused=fjShift(today,x.days[today]?1:0);fjWrite(x);fjPaint()}));
   if(j.len&&!j.upcoming)acts.append(fjBtn('fj2-small-btn',u('fjExtend'),'fjExtend',()=>fjExtendSheet()));
   acts.append(fjBtn('fj2-small-btn danger',u(j.upcoming?'fjCancelJ':'fjEnd'),'fjEnd',()=>{if(!confirm(u('fjEndAsk')))return;const x=fjRead();fjArchive(x,today,false);fjWrite(x);fjPaint()}))}
  card.append(acts);sec.append(card)}
 else sec.append(fjPicker(d,today));
 if(d.hist.length){const h=safeElement('details','fj2-hist');h.id='fjHist';h.append(safeElement('summary','',fjFmt('fjHistory',{n:d.hist.length})));const ul=safeElement('ul');
  for(const x of d.hist.slice().reverse())ul.append(safeElement('li','',(x.len?fjFmt('fjDays',{n:x.len}):fjJName(0))+' · '+fjFmt('fjDates',{a:fjLabelDate(x.start,{year:'numeric'}),b:fjLabelDate(x.end,{year:'numeric'})})+' · '+(x.len?fjFmt('fjOfN',{r:x.rec,n:x.len}):fjFmt('fjRecN',{r:x.rec}))));
  h.append(ul);sec.append(h)}return sec}
function fjPicker(d,today){const box=safeElement('div','fj2-picker');box.id='fjPicker';box.append(safeElement('p','fj2-small',u('fjPickIntro')));let len=40,start=today;
 const list=safeElement('div','fj2-plist');list.id='fjLens';const custom=document.createElement('input');custom.type='number';custom.min='2';custom.max='1000';custom.step='1';custom.inputMode='numeric';custom.id='fjCustomLen';custom.className='fj2-input';custom.hidden=true;custom.setAttribute('aria-label',u('fjCustomL'));
 const sel=c=>list.querySelectorAll('.fj2-pick').forEach(x=>x.setAttribute('aria-pressed',String(x===c)));
 for(const n of [...FJ_PRESETS,'c']){const c=fjBtn('fj2-pick','','');c.dataset.len=String(n);c.append(safeElement('strong','',n==='c'?u('fjJC'):fjJName(n)),safeElement('span','',n==='c'?u('fjCustomS'):n?fjFmt('fjDays',{n}):u('fjNoEnd')));
  c.setAttribute('aria-pressed',String(n===40));c.onclick=()=>{sel(c);custom.hidden=n!=='c';if(n==='c'){len=null;custom.focus()}else len=n};list.append(c)}
 custom.oninput=()=>{const v=Number(custom.value);len=Number.isInteger(v)&&v>=2&&v<=1000?v:null};
 const when=safeElement('div','fj2-chips');when.id='fjWhen';const pick=document.createElement('input');pick.type='date';pick.className='fj2-input';pick.id='fjStartDate';pick.min=fjShift(today,-30);pick.max=fjShift(today,60);pick.hidden=true;pick.setAttribute('aria-label',u('fjPickDate'));
 for(const [v,k] of [['today','fjToday'],['tomorrow','fjTomorrow'],['pick','fjPickDate']])when.append(fjChip(u(k),v==='today',e=>{when.querySelectorAll('.fj2-chip').forEach(x=>x.setAttribute('aria-pressed',String(x===e.currentTarget)));pick.hidden=v!=='pick';start=v==='today'?today:v==='tomorrow'?fjShift(today,1):(pick.value||'');if(v==='pick')pick.focus()},{when:v}));
 pick.onchange=()=>{start=pick.value};const err=safeElement('p','fj2-err','');err.hidden=true;err.setAttribute('role','alert');
 const go=fjBtn('fj2-primary',u('fjStartBtn'),'fjStart',()=>{if(len===null){err.textContent=u('fjCustomErr');err.hidden=false;custom.hidden=false;custom.focus();return}
  if(!fjDateOk(start)||start<fjShift(today,-30)||start>fjShift(today,60)){err.textContent=u('fjDateErr');err.hidden=false;pick.hidden=false;pick.focus();return}
  const x=fjRead();x.ch={len,start,pz:[],paused:null};if(start<=today)x.since=fjMin(x.since,start);fjWrite(x);fjPaint();toast(start>today?fjFmt('fjScheduled',{d:fjLabelDate(start)}):u('fjStarted'))});
 box.append(list,custom,safeElement('p','fj2-small',u('fjStartWhen')),when,pick,err,go);return box}
function fjExtendSheet(){const box=safeElement('div');box.append(safeElement('p','settings-intro',u('fjExtendIntro')));const row=safeElement('div','fj2-chips');
 for(const n of [7,15,30,40])row.append(fjChip('+'+fjFmt('fjDays',{n}),false,()=>{const x=fjRead();if(!x.ch)return closeSheet();x.ch.len=Math.min(1000,(x.ch.len||0)+n);fjWrite(x);closeSheet();fjPaint();toast(fjFmt('fjExtended',{n:x.ch.len}))},{add:String(n)}));
 box.append(row);openSheet(u('fjExtend'),box)}
function fjCalendar(d,today,since){const sec=fjSection('','fjCalSec');const tg=fjBtn('fj2-sechead',(fjCalOpen?'▾ ':'▸ ')+u('fjCalendar'),'fjCalToggle',()=>{fjCalOpen=!fjCalOpen;fjRenderTab()});tg.setAttribute('aria-expanded',String(fjCalOpen));sec.append(tg);if(!fjCalOpen)return sec;
 const [y,mo]=fjCal.split('-').map(Number),first=new Date(Date.UTC(y,mo-1,1)),n=new Date(Date.UTC(y,mo,0)).getUTCDate();let title=fjCal;try{title=new Intl.DateTimeFormat(fjLoc(),{month:'long',year:'numeric',timeZone:'UTC'}).format(first)}catch{}
 const head=safeElement('div','fj2-calhead'),prev=fjBtn('fj2-nav','‹','fjPrev',()=>{fjCal=fjShift(fjCal+'-01',-1).slice(0,7);fjRenderTab()}),next=fjBtn('fj2-nav','›','fjNextM',()=>{fjCal=fjShift(fjCal+'-01',32).slice(0,7);fjRenderTab()});
 prev.setAttribute('aria-label',u('fjPrev'));next.setAttribute('aria-label',u('fjNextMonth'));prev.disabled=fjCal<=fjShift(today,-730).slice(0,7);next.disabled=fjCal>=today.slice(0,7);
 const tl=safeElement('strong','',title);tl.id='fjCalTitle';head.append(prev,tl,next);sec.append(head);
 const grid=safeElement('div','fj2-grid');grid.id='fjGrid';for(let i=0;i<7;i++){let w='';try{w=new Intl.DateTimeFormat(fjLoc(),{weekday:'narrow',timeZone:'UTC'}).format(new Date(Date.UTC(2026,10,2+i)))}catch{}grid.append(safeElement('span','fj2-wdh',w))}
 for(let i=0;i<(first.getUTCDay()+6)%7;i++)grid.append(safeElement('span',''));
 for(let i=1;i<=n;i++){const k=fjCal+'-'+String(i).padStart(2,'0'),done=!!d.days[k],soon=k>today,b=fjBtn('fj2-day',String(i),'');b.dataset.date=k;
  b.classList.add(done?'done':soon?'soon':'open');if(!done&&!soon&&(!since||k<since))b.classList.add('pre');if(k===today)b.classList.add('today');
  b.setAttribute('aria-label',fjLabelDate(k,{weekday:'long',year:'numeric'})+' · '+u(done?'fjLegendDone':soon?'fjLegendSoon':'fjLegendOpen'));
  if(soon||!fjCanRecord(k))b.disabled=true;else b.onclick=()=>fjEditDay(k);grid.append(b)}
 sec.append(grid);const legend=safeElement('div','fj2-legend');for(const [c,k] of [['l-done','fjLegendDone'],['l-open','fjLegendOpen'],['l-soon','fjLegendSoon'],['l-today','fjLegendToday']]){const s=safeElement('span');const i=document.createElement('i');i.className=c;s.append(i,document.createTextNode(u(k)));legend.append(s)}
 const p=fjPeriod(d,fjCal+'-01',fjCal+'-'+String(n).padStart(2,'0')<today?fjCal+'-'+String(n).padStart(2,'0'):today,since);let mname=title;try{mname=new Intl.DateTimeFormat(fjLoc(),{month:'long',timeZone:'UTC'}).format(first)}catch{}
 const month=safeElement('p','fj2-note',fjFmt('fjMonth',{m:mname,p:p.n,n:p.of}));month.id='fjMonth';sec.append(legend,month,safeElement('p','fj2-note',u('fjTapHint')));return sec}
/** Day editor: the only way to change a past day, so a tap while scrolling never changes anything by itself. */
function fjEditDay(k){if(!fjCanRecord(k)){toast(u(k>localDateKey()?'fjNoFuture':'fjTooEarly'));return}const d=fjRead();let done=!!d.days[k]||k===localDateKey(),time=d.t[k]||null,place=d.days[k]==='m'||d.days[k]==='h'?d.days[k]:null;
 const box=safeElement('div','fj2-editor');box.id='fjEditor';const yes=safeElement('div','fj2-chips');const detail=safeElement('div');
 const paint=()=>{yes.querySelectorAll('.fj2-chip').forEach(c=>c.setAttribute('aria-pressed',String((c.dataset.done==='1')===done)));detail.hidden=!done;detail.querySelectorAll('[data-time]').forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.time===time)));detail.querySelectorAll('[data-where]').forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.where===place)))};
 yes.append(fjChip('✓ '+u('fjPrayedChip'),done,()=>{done=true;paint()},{done:'1'}),fjChip(u('fjNotRecChip'),!done,()=>{done=false;paint()},{done:'0'}));
 const r1=safeElement('div','fj2-chips'),r2=safeElement('div','fj2-chips');for(const [v,key] of [['b','fjBefore'],['a','fjAfter'],['n','fjNoSay']])r1.append(fjChip(u(key),false,()=>{time=time===v?null:v;paint()},{time:v}));
 for(const [v,key] of [['m','fjMasjid'],['h','fjElse']])r2.append(fjChip(u(key),false,()=>{place=place===v?null:v;paint()},{where:v}));detail.append(safeElement('p','fj2-small',u('fjDetailsOpt')),r1,r2);
 const save=fjBtn('primary-button',u('fjSave'),'fjSaveDay',()=>{if(!fjCanRecord(k)){closeSheet();return}if(done)fjRecord(k,{place:place||'c',time});else fjUnrecord(k);closeSheet();toast(u(done?'fjMarked':'fjUnmarked'))});
 box.append(yes,detail,save);paint();openSheet(fjLabelDate(k,{weekday:'long',year:'numeric'}),box)}
function fjMilestones(st){const sec=fjSection(u('fjMilestones'),'fjMileSec');const row=safeElement('div','fj2-badges');row.id='fjBadges';
 for(const n of FJ_MILES){const got=st.total>=n,b=safeElement('span','fj2-badge'+(got?' got':''),(got?'★ ':'')+(n===1?u('fjFirst'):String(n)));b.dataset.n=String(n);b.setAttribute('aria-label',(n===1?u('fjFirst'):fjFmt('fjDays',{n}))+(got?' · '+u('fjReached'):''));row.append(b)}
 const next=FJ_MILES.find(n=>st.total<n);sec.append(row,safeElement('p','fj2-note',next===1?u('fjNextFirst'):next?fjFmt('fjNext',{n:next,r:next-st.total}):u('fjAllDone')),safeElement('p','fj2-note',u('fjMileNote')));return sec}
// -- reminders
function fjPermission(){if(typeof ML_NATIVE!=='undefined'&&ML_NATIVE)return typeof nativePermitted!=='undefined'&&nativePermitted?'granted':'unknown';if(!('Notification'in window))return 'unsupported';return Notification.permission}
function fjRemSummary(d){const p=state.preferences?.fajr||{},on=[];if(p.before)on.push(fjFmt('fjWakeShort',{m:p.minutesBefore}));if(p.onTime)on.push(u('fjAtFajrShort'));if(d.rem.prep)on.push(u('fjPrepShort'));if(d.rem.bed)on.push(u('fjBedShort'));if(d.rem.follow)on.push(u('fjFollowShort'));
 return on.length?u('fjRemOn')+': '+on.join(' · '):u('fjRemOff')}
function fjRemBlock(d){const sec=fjSection(u('fjReminder'),'fjRemSec');sec.append(safeElement('p','fj2-small',fjRemSummary(d)));const perm=fjPermission();
 sec.append(safeElement('p','fj2-small',u(!state.zoneConfirmed?'chooseZoneFirst':perm==='granted'?'fjPermOk':perm==='denied'?'fjPermDenied':perm==='unsupported'?'fjPermNone':'fjPermAsk')));
 sec.append(fjBtn('fj2-small-btn','⏰ '+u('fjRemSettings'),'fjReminders',fjOpenReminders));return sec}
function fjOpenReminders(){const d=fjRead(),pref={...(state.preferences?.fajr||{})},rem={...d.rem},box=safeElement('div','fj2-rem');box.id='fjRemSheet';
 const line=(label,input,hint)=>{const l=safeElement('label','toggle-line');const t=safeElement('span','',label);if(hint)t.append(safeElement('small','fj2-hint',hint));l.append(t,input);return l};
 const cb=(id,on)=>{const c=document.createElement('input');c.type='checkbox';c.id=id;c.checked=!!on;return c};const tm=(id,v)=>{const c=document.createElement('input');c.type='time';c.id=id;c.value=v;c.className='fj2-input';return c};
 const wake=cb('fjRemWake',pref.before),mins=safeElement('div','fj2-chips');mins.id='fjWakeMins';const custom=document.createElement('input');custom.type='number';custom.min='1';custom.max='120';custom.id='fjWakeCustom';custom.className='fj2-input';custom.setAttribute('aria-label',u('fjCustomMin'));
 let m=Number(pref.minutesBefore)||30;const isPreset=[15,30,45,60].includes(m);custom.hidden=isPreset;if(!isPreset)custom.value=String(m);
 for(const n of [15,30,45,60,'c'])mins.append(fjChip(n==='c'?u('fjCustom'):fjFmt('fjMin',{m:n}),n==='c'?!isPreset:n===m,e=>{mins.querySelectorAll('.fj2-chip').forEach(x=>x.setAttribute('aria-pressed',String(x===e.currentTarget)));custom.hidden=n!=='c';if(n==='c')custom.focus();else m=n},{min:String(n)}));
 custom.oninput=()=>{m=Number(custom.value)};
 const atF=cb('fjRemFajr',pref.onTime),prep=cb('fjRemPrep',rem.prep),prepAt=tm('fjRemPrepAt',rem.prepAt),bed=cb('fjRemBed',rem.bed),bedAt=tm('fjRemBedAt',rem.bedAt),fol=cb('fjRemFollow',rem.follow);
 box.append(line(u('fjWake'),wake,u('fjWakeHint')),mins,custom,line(u('fjAtFajr'),atF),line(u('fjPrepR'),prep,u('fjPrepHint')),prepAt,line(u('fjBedR'),bed),bedAt,line(u('fjFollowR'),fol,u('fjFollowHint')));
 const perm=fjPermission(),st=safeElement('p','notice',u(!state.zoneConfirmed?'chooseZoneFirst':perm==='granted'?'fjPermOk':perm==='denied'?'fjPermDenied':perm==='unsupported'?'fjPermNone':'fjPermAsk'));st.id='fjPermStatus';box.append(st);
 const err=safeElement('p','fj2-err','');err.hidden=true;err.setAttribute('role','alert');
 box.append(fjBtn('secondary-button',u('fjTest'),'fjTest',fjTestNotification),safeElement('p','fj2-note',u('fjRemLimits')),err,fjBtn('primary-button',u('fjSave'),'fjRemSave',async()=>{
  if(wake.checked&&!(Number.isInteger(m)&&m>=1&&m<=120)){err.textContent=u('fjMinErr');err.hidden=false;custom.hidden=false;custom.focus();return}
  if((prep.checked&&!fjTimeOk(prepAt.value))||(bed.checked&&!fjTimeOk(bedAt.value))){err.textContent=u('fjTimeErr');err.hidden=false;return}
  const all=sanitizePreferences(state.preferences);all.fajr={...all.fajr,before:wake.checked,onTime:atF.checked,minutesBefore:wake.checked?m:all.fajr.minutesBefore};state.preferences=sanitizePreferences(all);persist();
  const x=fjRead();x.rem={prep:prep.checked,prepAt:fjTimeOk(prepAt.value)?prepAt.value:rem.prepAt,bed:bed.checked,bedAt:fjTimeOk(bedAt.value)?bedAt.value:rem.bedAt,follow:fol.checked};fjWrite(x);fjTimerSig='';
  scheduleForeground();if(typeof scheduleNative==='function')scheduleNative();closeSheet();paint();toast(u('fjRemSaved'));
  if(!(typeof ML_NATIVE!=='undefined'&&ML_NATIVE)&&'Notification'in window&&Notification.permission==='default'&&(wake.checked||atF.checked||prep.checked||bed.checked||fol.checked)){try{await Notification.requestPermission()}catch{}fjTimerSig='';scheduleForeground();paint()}}));
 openSheet(u('fjReminder'),box)}
function fjNotifyText(kind,t){return {title:'Muslim Lanka',body:fjFmt(kind==='prep'?'fjNPrep':kind==='bed'?'fjNBed':kind==='follow'?'fjNFollow':'fjNTest',{t:fjClock(t)})}}
async function fjTestNotification(){const n=fjNotifyText('test');const LN=window.Capacitor?.Plugins?.LocalNotifications;
 if(LN){try{let p=await LN.checkPermissions();if(p.display==='prompt')p=await LN.requestPermissions();if(p.display!=='granted'){toast(u('fjPermDenied'));return}await LN.schedule({notifications:[{id:999990,title:n.title,body:n.body,schedule:{at:new Date(Date.now()+3000),allowWhileIdle:true}}]});toast(u('fjTestSent'));}catch{toast(u('fjTestFail'))}return}
 if(!('Notification'in window)){toast(u('fjPermNone'));return}let p=Notification.permission;if(p==='default'){try{p=await Notification.requestPermission()}catch{}}
 if(p!=='granted'){toast(u('fjPermDenied'));const s=$('fjPermStatus');if(s)s.textContent=u('fjPermDenied');return}try{new Notification(n.title,{body:n.body,tag:'fj-test'});toast(u('fjTestSent'))}catch{toast(u('fjTestFail'))}}
/** Extra Fajr reminders for one day (night-before prep and bedtime for the next Fajr, follow-up before sunrise). Discreet wording; the follow-up is left out once today is recorded. */
function fjReminderEvents(k,d=fjRead()){const out=[];if(!state.zoneConfirmed&&!userEntry(k))return out;const r=d.rem,tt=fjTimes(k),tm=fjTimes(nextDateKey(k));
 if(tm&&r.prep){const at=atLocalDate(k,r.prepAt);if(at&&at<tm.fajr)out.push({id:k+':fj:prep',kind:'fj-prep',time:at,...fjNotifyText('prep',tm.fajr)})}
 if(tm&&r.bed){const at=atLocalDate(k,r.bedAt);if(at&&at<tm.fajr)out.push({id:k+':fj:bed',kind:'fj-bed',time:at,...fjNotifyText('bed',tm.fajr)})}
 if(tt&&r.follow&&!d.days[k]){const at=new Date(tt.sunrise.getTime()-15*60000);if(at>tt.fajr)out.push({id:k+':fj:follow',kind:'fj-follow',time:at,...fjNotifyText('follow',tt.sunrise)})}
 return out}
function fjNativeEvents(k){return fjOn()?fjReminderEvents(k):[]}
function fjSchedule(d){if(!fjOn()||!('Notification'in window)||Notification.permission!=='granted'||(typeof ML_NATIVE!=='undefined'&&ML_NATIVE)){if(fjTimers.length){fjTimers.forEach(clearTimeout);fjTimers=[];fjTimerSig=''}return}
 const now=Date.now(),k=localDateKey(),evs=[...fjReminderEvents(k,d),...fjReminderEvents(nextDateKey(k),d)].filter(e=>e.time-now>0&&e.time-now<26*3600000),sig=evs.map(e=>e.id+'@'+e.time.getTime()).join('|');
 if(sig===fjTimerSig)return;fjTimers.forEach(clearTimeout);fjTimers=[];fjTimerSig=sig;
 for(const e of evs)fjTimers.push(setTimeout(()=>{if(e.kind==='fj-follow'&&fjRead().days[localDateKey()])return;if(Date.now()-e.time>90000)return;try{new Notification(e.title,{body:e.body,tag:e.id})}catch{}toast(e.body)},e.time-now))}
// -- privacy, backup, delete
function fjBackupData(){const d=fjRead();return {app:'muslim-lanka-rijal-al-fajr',format:1,exported:new Date().toISOString(),days:d.days,t:d.t,ch:d.ch,hist:d.hist,since:d.since,rem:d.rem,hide:d.hide,card:d.card}}
/** Validate a backup file's parsed JSON. Returns the cleaned tracker data or null. */
function fjParseBackup(o){if(!o||typeof o!=='object'||Array.isArray(o)||o.app!=='muslim-lanka-rijal-al-fajr'||o.format!==1||!o.days||typeof o.days!=='object'||Array.isArray(o.days))return null;
 const keys=Object.keys(o.days);if(keys.length>5000)return null;const today=localDateKey(),v1=fjCleanV1({days:o.days});for(const k of Object.keys(v1.days))if(k>today)delete v1.days[k];
 if(keys.length&&!Object.keys(v1.days).length)return null;const x=fjCleanX({t:o.t,ch:o.ch,hist:o.hist,since:o.since,rem:o.rem,card:o.card});
 return {days:v1.days,hide:o.hide===true,t:x.t,ch:x.ch,hist:x.hist,since:x.since,rem:x.rem,card:x.card}}
function fjExport(){const name='muslim-lanka-fajr-backup-'+localDateKey()+'.json',text=JSON.stringify(fjBackupData(),null,1);
 try{const file=new File([text],name,{type:'application/json'});if(navigator.canShare?.({files:[file]})&&(typeof ML_NATIVE!=='undefined'&&ML_NATIVE)){navigator.share({files:[file],title:name}).catch(()=>{});return}}catch{}
 try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast(u('fjExported'))}catch{toast(u('fjExportFail'))}}
function fjImport(){const inp=document.createElement('input');inp.type='file';inp.accept='application/json,.json';inp.id='fjImportFile';inp.hidden=true;document.body.append(inp);
 inp.onchange=async()=>{const f=inp.files?.[0];inp.remove();if(!f)return;if(f.size>1048576){toast(u('fjImportBad'));return}let o=null;try{o=JSON.parse(await f.text())}catch{}fjImportData(o)};inp.click()}
function fjImportData(o){const data=fjParseBackup(o);if(!data){toast(u('fjImportBad'));return false}const n=Object.keys(data.days).length;if(!confirm(fjFmt('fjImportAsk',{n})))return false;
 if(fjWrite(data)){fjCal=null;fjPaint();toast(fjFmt('fjImported',{n}));return true}return false}
function fjDeleteAll(){if(!confirm(u('fjDeleteAsk')))return;try{localStorage.removeItem(FJ_KEY);localStorage.removeItem(FJ_XKEY)}catch{}fjCal=null;fjTimerSig='';fjPaint();toast(u('fjDeleted'))}
function fjPrivacyInfo(){const box=safeElement('div');for(const k of ['fjPriv1','fjPriv2','fjPriv3','fjPriv4','fjPriv5'])box.append(safeElement('p','settings-intro',u(k)));openSheet(u('fjPrivTitle'),box)}
function fjPrivacyBlock(d){const sec=fjSection(u('fjPrivBackup'),'fjPrivSec');sec.append(safeElement('p','fj2-small',u('fjPrivacy')));
 const row=(id,label,on,fn)=>{const l=safeElement('label','fj2-row'),c=document.createElement('input');c.type='checkbox';c.id=id;c.checked=on;c.onchange=()=>fn(c.checked);l.append(safeElement('span','',label),c);return l};
 sec.append(row('fjShow',u('fjShow'),!d.hide,v=>{const x=fjRead();x.hide=!v;fjWrite(x);fjPaint()}),row('fjCardStreak',u('fjCardStreak'),d.card,v=>{const x=fjRead();x.card=v;fjWrite(x);fjPaint()}));
 const acts=safeElement('div','fj2-acts');acts.append(fjBtn('fj2-small-btn',u('fjExport'),'fjExport',fjExport),fjBtn('fj2-small-btn',u('fjImport'),'fjImport',fjImport),fjBtn('fj2-small-btn',u('fjPrivMore'),'fjPrivInfo',fjPrivacyInfo));
 sec.append(acts,safeElement('p','fj2-note',u('fjBackupNote')),fjBtn('fj2-danger',u('fjDelete'),'fjDelete',fjDeleteAll));return sec}
function fjRenderTab(){const host=$('fajrTabBody');if(!host)return;const now=new Date(),today=localDateKey(now);if(!fjCal)fjCal=today.slice(0,7);const d=fjRead(),st=fjStats(d,today),ph=fjPhase(d,now),box=safeElement('div','fj2');box.id='fjTracker';
 const keepY=host.closest('.tab-view')?.scrollTop;box.append(safeElement('p','fj2-tag',u('fjTagline')));
 box.append(fjDaily(d,ph,st),fjWeek(d,today,st.since),fjStatsBlock(d,st),fjJourneyBlock(d,today),fjCalendar(d,today,st.since),fjMilestones(st),fjRemBlock(d),fjPrivacyBlock(d),safeElement('p','fj2-foot',u('fjFoot')));
 host.replaceChildren(box);const tv=host.closest('.tab-view');if(tv&&keepY!=null)tv.scrollTop=keepY}
document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));$('mosqueLink').onclick=()=>mapsSearch('mosque near me Sri Lanka');$('halalLink').onclick=()=>{selectTab('discover');hacRestaurants()};$('qiblaLink').onclick=startQiblaNew;$('moreReminders').onclick=()=>openReminders();$('fajrMark').onclick=fjQuick;$('fajrOpen').onclick=fjOpenTracker;$('moreFajr').onclick=fjOpenTracker;$('moreSchedule').onclick=openSource;$('moreFriday').onclick=openFriday;$('moreLanguage').onclick=openLanguage;$('moreDisplay').onclick=openDisplay;dictionary.en.discoverNav='Discover';dictionary.ta.discoverNav='தேடல்';dictionary.si.discoverNav='සොයන්න';paint();tick();initLive();setInterval(tick,1000);loadRemoteSettings();setInterval(()=>{if(!document.hidden)loadRemoteSettings()},900000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();paint();scheduleForeground()}});
const offlineWords={en:{online:'Prayer page saved for offline use',offline:'Offline · saved prayer page available; live services may be unavailable',waiting:'Offline access not yet saved',failed:'Offline access unavailable on this device'},ta:{online:'இணையமின்றி தொழுகைப் பக்கம் சேமிக்கப்பட்டது',offline:'இணைய இணைப்பு இல்லை · சேமித்த தொழுகைப் பக்கம் உள்ளது',waiting:'இணையமில்லா அணுகல் இன்னும் சேமிக்கப்படவில்லை',failed:'இந்தச் சாதனத்தில் இணையமில்லா அணுகல் கிடைக்கவில்லை'},si:{online:'අන්තර්ජාලය නොමැතිව යාච්ඤා පිටුව සුරැකී ඇත',offline:'අන්තර්ජාල සම්බන්ධතාව නැත · සුරැකි යාච්ඤා පිටුව තිබේ',waiting:'නොබැඳි ප්‍රවේශය තවම සුරැකී නැත',failed:'මෙම උපාංගයේ නොබැඳි ප්‍රවේශය නොමැත'}};
let offlineReady=false,offlineFailed=false;
function paintOffline(){const words=offlineWords[state.lang]||offlineWords.en;const el=$('offlineIndicator');if(el){el.textContent=offlineReady?(navigator.onLine?words.online:words.offline):offlineFailed?words.failed:words.waiting;el.dataset.ready=offlineReady?'true':'false';const brief=offlineReady&&navigator.onLine;el.classList.toggle('ml-float',brief);if(brief&&!window.mlOfflineTold){window.mlOfflineTold=1;setTimeout(()=>{window.mlOfflineTold=2;paintOffline()},4000)}el.hidden=(!offlineReady&&navigator.onLine)||(brief&&window.mlOfflineTold===2);}}
async function checkOffline(){try{const cache=await caches.open('muslim-lanka-salah-public-v5');const cached=await cache.match('/');if(cached&&navigator.serviceWorker.controller){const body=await cached.text();offlineReady=body.includes('id="stickyPrayer"')&&body.includes('id="todayTab"')&&body.includes('id="mosqueSearchInput"')&&body.includes('const RAMADAN_REFERENCE=')&&body.includes('function fixFromEvent(');}}catch{offlineFailed=true}paintOffline();}
if('serviceWorker' in navigator && window.isSecureContext && location.hostname!=='appassets.androidplatform.net'){
 navigator.serviceWorker.addEventListener('controllerchange',checkOffline);
 navigator.serviceWorker.register('/?asset=sw',{scope:'/'}).then(()=>navigator.serviceWorker.ready).then(checkOffline).catch(()=>{offlineFailed=true;paintOffline()});
 window.addEventListener('online',paintOffline);window.addEventListener('offline',paintOffline);window.addEventListener('pageshow',checkOffline);
 setInterval(paintOffline,3000);
}
paintOffline();


