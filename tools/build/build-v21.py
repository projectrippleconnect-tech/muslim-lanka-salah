import json,re
from pathlib import Path
base=Path('release/v20-rollback.ts').read_text()
m=re.search(r'const salahHtml=(".*");\n',base);html=json.loads(m.group(1))
current=json.loads(Path('data/acju/acju-v20-current.json').read_text());ram=json.loads(Path('data/acju/acju-v20-ramadan.json').read_text())
packed={month:{z:{'url':v['url'],'packed':''.join(t.replace(':','') for d,a in sorted(v['rows'].items(),key=lambda x:int(x[0])) for t in a)} for z,v in zones.items()} for month,zones in current.items()}
start=html.index('const ACJU_REFERENCE=');end=html.index('\n',start)
old=html[start:end];tail=old[old.index(').map(([month,zones])'):]
decl='const ACJU_REFERENCE=Object.fromEntries(Object.entries('+json.dumps(packed,separators=(',',':'))+tail
assert decl.endswith(';')
html=html[:start]+decl+'\nconst RAMADAN_REFERENCE='+json.dumps(ram,separators=(',',':'))+';'+html[end:]
old="function refEntry(date,zone=state.zone){if(!date||!atLocalDate(date,'12:00'))return null;const src=ACJU_REFERENCE[date.slice(0,7)]?.[zone],r=src?.rows?.[Number(date.slice(8))];if(!r||r.length!==6)return null;const times=Object.fromEntries(ALL_ROWS.map((p,i)=>[p,r[i]]));return validChronology(times)?{times,url:src.url,date,source:'reference'}:null;}"
new="function refEntry(date,zone=state.zone){if(!date||!atLocalDate(date,'12:00'))return null;const seasonal=RAMADAN_REFERENCE[zone],rr=seasonal?.rows?.[date],src=rr?seasonal:ACJU_REFERENCE[date.slice(0,7)]?.[zone],r=rr||src?.rows?.[Number(date.slice(8))];if(!r||r.length!==6)return null;const times=Object.fromEntries(ALL_ROWS.map((p,i)=>[p,r[i]]));return validChronology(times)?{times,url:src.url,date,source:'reference',ramadan:Boolean(rr)}:null;}"
assert html.count(old)==1;html=html.replace(old,new)
old="function activeEntry(date=localDateKey()){const k=`${date}:zone${state.zone}`;const e=state.tables[k];return e&&e.confirmed===true&&validChronology(e.times)?e:null;}"
new="function activeEntry(date=localDateKey()){const k=`${date}:zone${state.zone}`;const e=state.tables[k];if(!e||e.confirmed!==true||!validChronology(e.times))return null;if(e.verifiedBy==='user-month-review'){const current=refEntry(date);if(!current||['2027-02','2027-03'].includes(date.slice(0,7))||ALL_ROWS.some(p=>current.times[p]!==e.times[p]))return null;}return e;}"
assert html.count(old)==1;html=html.replace(old,new)
html=html.replace("{...e,source:'confirmed',url:refEntry(date)?.url}","{...e,source:'confirmed',url:e.sourceUrl||refEntry(date)?.url}")
html=html.replace("values=e?.times||refEntry(now)?.times||{}","values=activeEntry(now)?.times||refEntry(now)?.times||{}")
html=html.replace("const entry=state.tables[key];for(const input of box.querySelectorAll('[data-prayer]'))","const entry=activeEntry(date);for(const input of box.querySelectorAll('[data-prayer]'))")
html=html.replace("verifiedBy:'user',savedAt:","verifiedBy:'user',sourceUrl:refEntry(date)?.url||'https://www.acju.lk/prayer-times/',savedAt:",1)
html=html.replace("if(state.tables[k]?.confirmed===true)continue;","if(activeEntry(id))continue;")
html=html.replace("ACJU publishes a separate Ramadan 1448 timetable for February–March 2027. Check that schedule and any height adjustments; the month-only reference below is not a Ramadan-specific confirmation. Enter confirmed times for individual dates.","ACJU publishes a separate Ramadan-season timetable for 8 February–17 March 2027. Those published dated prayer times are used for that date range. Check the linked original PDF and any height adjustments; confirm each date individually. This does not determine moon-sighting dates.")
html=html.replace("ref?u('sourceNote'):u('noSchedule')","ref?(ref.ramadan?'ACJU Ramadan 1448 dated reference. Verify the date, zone, Asr school and building-height adjustments before confirming reminders.':u('sourceNote')):u('noSchedule')")
html=html.replace("if(state.zone===6&&['2027-02','2027-04','2027-06','2027-09','2027-11'].includes(date.slice(0,7)))box.append(safeElement('p','settings-intro','The available Kurunegala monthly PDF prints a conflicting zone number. Confirm the correct source with ACJU before entering times.'));","")
html=html.replace('captured 5 Dec 2026','checked 6 Dec 2026').replace('(5-12-2026 அன்று பெறப்பட்டது)','(6-12-2026 அன்று பெறப்பட்டது)').replace('(2026-12-05 ලබාගත්)','(2026-12-06 ලබාගත්)')
# Make Ramadan source visibly distinct on calendar and add reconfirmation notice when an old month is stale.
html=html.replace("m.today.source==='confirmed'?u('confirmed'):u('sourceRef')","m.today.source==='confirmed'?u('confirmed'):m.today.ramadan?({en:'ACJU Ramadan 1448 reference',ta:'ACJU ரமழான் 1448 அட்டவணை',si:'ACJU රාමසාන් 1448 කාලසටහන'}[state.lang]||'ACJU Ramadan 1448 reference'):u('sourceRef')")
marker="const date=localDateKey(),ref=refEntry(date),box=safeElement('div');"
html=html.replace(marker,marker+"if(state.tables[date+':zone'+state.zone]?.verifiedBy==='user-month-review'&&!activeEntry(date))box.append(safeElement('p','notice warning','An updated official source differs from your previous month confirmation, or the date requires individual Ramadan review. Review the source again before reminders resume.'));")
marker="const fill=()=>{const date=box.querySelector('#dateInput').value,key=`${date}:zone${state.zone}`;const entry=activeEntry(date);"
# Link direct PDF selected by date; never present the wrong date's source.
html=html.replace('<div id="timeForm" class="field-line"','<a id="dailySourceLink" class="source-link" target="_blank" rel="noopener noreferrer">Open selected date source ↗</a><div id="timeForm" class="field-line"',1)
html=html.replace(marker,marker+"const a=box.querySelector('#dailySourceLink');a.href=refEntry(date)?.url||'https://www.acju.lk/prayer-times/';a.textContent=refEntry(date)?.ramadan?'Open ACJU Ramadan dated source ↗':'Open selected monthly source ↗';")
html=html.replace("box.querySelector('#dateInput').addEventListener('change',fill);","box.querySelector('#dateInput').addEventListener('change',fill);fill();",1)
html=html.replace('muslim-lanka-salah-public-v3','muslim-lanka-salah-public-v4')
html=html.replace('body.includes(\'id="mosqueSearchInput"\')','body.includes(\'id="mosqueSearchInput"\')&&body.includes(\'const RAMADAN_REFERENCE=\')')
base=base[:m.start(1)]+json.dumps(html,ensure_ascii=False)+base[m.end(1):]
sw=Path('app/service-worker/prayer-sw-v20.js').read_text();n=sw.replace('muslim-lanka-salah-public-v3','muslim-lanka-salah-public-v4').replace("html.includes('id=\"mosqueSearchInput\"')","html.includes('id=\"mosqueSearchInput\"')&&html.includes('const RAMADAN_REFERENCE=')")
assert json.dumps(sw,ensure_ascii=False) in base;base=base.replace(json.dumps(sw,ensure_ascii=False),json.dumps(n,ensure_ascii=False),1)
Path('app/service-worker/prayer-sw-v21.js').write_text(n);Path('release/index.ts').write_text(base);Path('app/snapshots/live-v21.html').write_text(html);Path('app/snapshots/live-v21.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>',html,re.S)[-1])
print('source characters',len(base),'monthly rows',sum(len(s['rows']) for v in current.values() for s in v.values()),'season rows',sum(len(s['rows']) for s in ram.values()))
