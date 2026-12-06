"""Validate factual dated prayer-time rows against ACJU PDFs currently linked on prayer-times page."""
import json,re,calendar,hashlib,datetime
from pathlib import Path
base=Path('pipelines/acju/input/acju-monthly')
months={calendar.month_abbr[i].lower():i for i in range(1,13)}
times=re.compile(r'(?<!\d)(\d{1,2}):(\d{2})\s*([AP]M)',re.I)
date_re=re.compile(r'^\s*(\d{1,2})\s*[-–]\s*([A-Za-z]{3,9})\b')
zones={1:'COLOMBO',2:'JAFFNA',3:'MULLAITIVU',4:'MANNAR',5:'ANURADHAPURA',6:'KURUNEGALA',7:'KANDY',8:'BATTICALOA',9:'TRINCOMALEE',10:'BADULLA',11:'RATNAPURA',12:'GALLE',13:'HAMBANTOTA'}
def parse(path,zone,month=None):
 text=path.read_text();header=' '.join(text.splitlines()[:10]).upper()
 found=re.search(r'ZONE\s*:\s*0?(\d{1,2})\b',header)
 assert found and int(found.group(1))==zone,(path,'wrong zone',found,header)
 assert zones[zone] in header,(path,'wrong district',header)
 if month:assert calendar.month_name[month].upper() in header,(path,'wrong month',header)
 else:assert 'RAMADAAN' in header and '1448' in header and '2027' in header,(path,'wrong season',header)
 rows={}
 for line in text.splitlines():
  d=date_re.match(line)
  d2=re.match(r'^\s*([A-Za-z]{3,9})\s*[-–]\s*(\d{1,2})\b',line)
  if not d and not d2:continue
  day=int(d.group(1) if d else d2.group(2));mon=months.get((d.group(2) if d else d2.group(1))[:3].lower())
  assert mon is not None,(path,line)
  if month:assert mon==month,(path,line)
  a=[]
  for h,m,s in times.findall(line):
   h,m=int(h),int(m);assert 1<=h<=12 and 0<=m<=59,(path,line)
   h=h%12+(12 if s.upper()=='PM' else 0);a.append(f'{h:02d}:{m:02d}')
  assert len(a)==(7 if month else 8),(path,line,len(a))
  assert all(x<y for x,y in zip(a,a[1:])),(path,line,'nonchronological')
  if not month:a=a[1:]
  row=[a[i] for i in [0,1,2,3,5,6]]
  k=(mon,day);assert k not in rows,(path,line,'duplicate');rows[k]=row
 if month:
  if month==2:rows.pop((2,29),None) # Generic published leap day; 2027 is not a leap year.
  assert set(rows)=={(month,i) for i in range(1,calendar.monthrange(2027,month)[1]+1)},(path,'missing days',set(rows))
 else:
  start=datetime.date(2027,2,8);end=datetime.date(2027,3,17)
  expect={(x.month,x.day) for x in (start+datetime.timedelta(days=i) for i in range((end-start).days+1))}
  assert set(rows)==expect,(path,'season dates mismatch',set(rows)^expect)
 return rows
sources=json.load(open(base/'sources.json'))
out={f'2027-{i:02d}':{} for i in range(1,13)};audit=[];errors=[]
for s in sources:
 z,n,u=s['zone'],s['month'],s['url'];p=base/f'z{z:02d}-m{n:02d}.txt'
 try:r=parse(p,z,n)
 except AssertionError as e:errors.append(str(e));continue
 audit.append(dict(zone=z,month=n,url=u,sha256=hashlib.sha256(p.with_suffix('.pdf').read_bytes()).hexdigest(),records=len(r)))
 out[f'2027-{n:02d}'][str(z)]={'url':u,'rows':{str(d):a for (_,d),a in sorted(r.items())}}
ram={}
for z in range(1,14):
 p=Path(f'pipelines/acju/input/acju/ramadan-{z:02d}.txt')
 try:r=parse(p,z)
 except AssertionError as e:errors.append(str(e));continue
 u=f'https://www.acju.lk/wp-content/uploads/2026/11/February-Ramadaan-1448_01_{z:03d}.pdf'
 ram[str(z)]={'url':u,'rows':{f'2027-{m:02d}-{d:02d}':a for (m,d),a in sorted(r.items())}}
 audit.append(dict(zone=z,season='Ramadan 1448',url=u,sha256=hashlib.sha256(p.with_suffix('.pdf').read_bytes()).hexdigest(),records=len(r)))
print('monthly validated',sum(len(v) for v in out.values()),sum(len(s['rows']) for v in out.values() for s in v.values()),'Ramadan validated ',len(ram),sum(len(r['rows']) for r in ram.values()))
for e in errors:print(e[:380])
if errors:raise SystemExit(1)
assert len(audit)==169
out['2026-12']=out['2027-12']
Path('data/acju/acju-v20-current.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
Path('data/acju/acju-v20-ramadan.json').write_text(json.dumps(ram,ensure_ascii=False,separators=(',',':')))
Path('data/acju/acju-v20-source-audit.json').write_text(json.dumps({'source':'https://www.acju.lk/prayer-times/','checked':'2026-12-06','current_pdfs':audit},indent=2))
