import re,subprocess,concurrent.futures,json
from pathlib import Path
base=Path('pipelines/acju/input/acju-monthly');base.mkdir(exist_ok=True)
s=Path('pipelines/acju/input/acju-prayer-main.html').read_text()
urls=sorted(set(re.findall(r'https://www\.acju\.lk/wp-content/uploads/2026/(?:10|11)/[^\s"<>]+\.pdf',s,re.I)))
data={}
for u in urls:
 m=re.search(r'/([0-9]{2})\.-[^/]+-([0-9]{1,2})\.pdf$',u) or re.search(r'/([0-9]{2})\.-[^/]+_([0-9]{3})\.pdf$',u)
 if 'Ramadaan' in u:continue
 if not m: print('unmatched',u);continue
 z,n=map(int,m.groups());assert (z,n) not in data;data[z,n]=u
assert set(data)=={(z,n) for z in range(1,14) for n in range(1,13)},(len(data),set(data))
def fetch(pair):
 (z,n),url=pair
 p=base/f'z{z:02d}-m{n:02d}.pdf';t=p.with_suffix('.txt')
 if not p.exists():
  subprocess.run(['curl','-fsSL','--max-time','45','--retry','1','--retry-delay','2',url,'-o',str(p)],check=True)
 subprocess.run(['pdftotext','-layout',str(p),str(t)],check=True)
 return z,n,url
out=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
 for z,n,u in pool.map(fetch,data.items()):
  out.append(dict(zone=z,month=n,url=u));print('OK',z,n,flush=True)
(base/'sources.json').write_text(json.dumps(out,indent=2))
