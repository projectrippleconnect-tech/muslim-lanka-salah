# Renders the launcher PNGs and Play graphics from the header mark.
from playwright.sync_api import sync_playwright
import os,sys
R=sys.argv[1]
M='<path d="M19.5 5a12 12 0 1 0 7.7 18.9A10.7 10.7 0 0 1 19.5 5Z" stroke="#e9d39e" stroke-width="1.9" stroke-linejoin="round" fill="none"/><path d="m24 5.5 1.25 2.7 2.85.4-2.05 2.1.45 2.9L24 12.2l-2.5 1.4.5-2.9-2.1-2.1 2.9-.4L24 5.5Z" fill="#e9d39e"/>'
def icon(n,shape):
    clip={'square':'','round':'border-radius:50%','legacy':'border-radius:20%'}[shape]
    return f'<body style="margin:0;background:transparent"><div style="width:{n}px;height:{n}px;background:#194c3e;{clip};display:grid;place-items:center"><svg width="{n*.62}" height="{n*.62}" viewBox="2 3 29 29">{M}</svg></div>'
with sync_playwright() as p:
    b=p.chromium.launch()
    def shot(html,w,h,path,alpha=True):
        os.makedirs(os.path.dirname(path),exist_ok=True)
        g=b.new_page(viewport={'width':w,'height':h});g.set_content(html);g.screenshot(path=path,omit_background=alpha);g.close()
    for d,n in dict(mdpi=48,hdpi=72,xhdpi=96,xxhdpi=144,xxxhdpi=192).items():
        shot(icon(n,'legacy'),n,n,f'{R}/android-res/mipmap-{d}/ic_launcher.png');shot(icon(n,'round'),n,n,f'{R}/android-res/mipmap-{d}/ic_launcher_round.png')
    shot(icon(512,'square'),512,512,f'{R}/store/icon-512.png')
    shot(icon(1024,'square'),1024,1024,f'{R}/store/icon-1024.png',False)
    shot(f'''<body style="margin:0"><div style="width:1024px;height:500px;background:linear-gradient(125deg,#194c3e,#203832);display:flex;align-items:center;justify-content:center;gap:52px;font-family:Inter,'DejaVu Sans',sans-serif;color:#fff"><svg width="230" height="230" viewBox="2 3 29 29">{M}</svg><div><div style="font-size:78px;font-weight:800;letter-spacing:-3px">Muslim Lanka<span style="color:#e9d39e">.</span></div><div style="font-size:30px;margin-top:10px;color:#dfeae2">Prayer times, Qibla and halal guide<br>for Sri Lanka</div></div></div>''',1024,500,f'{R}/store/feature-graphic.png',False)
    b.close()
