import re
from pathlib import Path
h=Path('app/snapshots/live-v21.html').read_text()
h=re.sub(r'<link rel="(?:manifest|icon)"[^>]*>','',h)
h=h.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; frame-src \'none\'; connect-src \'none\'; base-uri \'none\'; form-action \'none\'">',1)
h=re.sub(r'<iframe id="discoverFrame"[^>]*></iframe>','<div class="info-card" style="margin:16px"><h2>Muslim Lanka Discover</h2><p>Open the live directory in your browser. The native prayer screen remains offline.</p><a href="https://muslim-lanka-live.vercel.app/?view=discover" class="source-link">Open live Discover</a></div>',h)
h=h.replace('href="/?api=mosque-snapshot"','href="https://muslim-lanka-live.vercel.app/?api=mosque-snapshot"')
h=h.replace('function scheduleForeground(){scheduleForegroundNew();}','function scheduleForeground(){if(window.SalahNative)nativeRefresh();}')
h=h.replace("function persist(){try{localStorage.setItem(STORE,JSON.stringify(state))}catch{}}","function persist(){try{localStorage.setItem(STORE,JSON.stringify(state))}catch{}if(window.SalahNative&&window.nativeRefresh)nativeRefresh();}")
h=h.replace("function mapsSearch(q){window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,'_blank','noopener,noreferrer');}","function mapsSearch(q){SalahNative.external('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q));}")
h=h.replace('function attachOrientation(){','function attachOrientation(){if(window.SalahNative){live.sensor="waiting";return;}')
h=h.replace("live.pos={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,at:Date.now()};","live.pos={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,at:Date.now()};try{SalahNative.location(c.latitude,c.longitude)}catch{}")
h=h.replace("function stopGps(pause=false){","function stopGps(pause=false){try{SalahNative.clearLocation()}catch{}")
h=h.replace("if(!force||live.mosquePending)return;","if(window.SalahNative||!force||live.mosquePending)return;")
h=h.replace('id="mosqueRefresh" type="button"','id="mosqueRefresh" type="button" hidden style="display:none"')
h=h.replace("document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();paint();scheduleForeground()}});","document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();paint();scheduleForeground()}});")
# Native status is driven by actual scheduler/OS state, not unsupported WebView Notification APIs.
h=h.replace("state.zoneConfirmed&&activeEntry()&&'Notification'in window&&Notification.permission==='granted'","state.zoneConfirmed&&activeEntry()&&nativeReminderReady()")
h=h.replace("permitted='Notification'in window&&Notification.permission==='granted'","permitted=nativeReminderReady()")
h=h.replace("permitted?u('webAlerts'):u('notificationsOff')","SalahNative.status()")
# Replace the whole web reminder sheet with native-specific controls, preserving per-prayer preferences.
i=h.index('function openReminders(');j=h.index('function openFriday()',i)
h=h[:i]+Path('app/native-bridge/native-reminders-v21.js').read_text()+h[j:]
# Native control functions must precede the app initializer.
i=h.index("\n$('settingsButton').onclick=")
h=h[:i]+Path('app/native-bridge/native-bridge-v21.js').read_text()+h[i:]
h=h.replace('</script>','\nwindow.nativeRefresh?.();\n</script>',1)
# Local-only external navigation on actual user clicks; no remote content enters the JS bridge origin.
h=h.replace('Permissions are managed by your browser.','Permissions are managed by Android.')
h=h.replace('Saved map directory · partial coverage. Check Maps for more places.','Saved map directory · partial coverage. Check Maps for more places.')
Path('native/android-v21/app/src/main/assets/salah.html').write_text(h)
Path('native/android-v21/native-app.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>',h,re.S)[-1])
