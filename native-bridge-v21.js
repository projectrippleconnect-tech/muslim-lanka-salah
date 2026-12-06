function nativePlan(){
 if(!state.zoneConfirmed||!Number.isInteger(state.zone)||state.zone<1||state.zone>13)return null;
 const days=[];let date=localDateKey();
 for(let i=0;i<30;i++,date=nextDateKey(date)){
  const e=activeEntry(date);
  if(!e||!['user','user-month-review'].includes(e.verifiedBy))continue;
  if(e.verifiedBy==='user-month-review'&&['2027-02','2027-03'].includes(date.slice(0,7)))continue;
  days.push({date,userConfirmed:true,source:e.sourceUrl||'https://www.acju.lk/prayer-times/',times:e.times});
 }
 return {revision:21,zone:state.zone,days,prefs:sanitizePreferences(state.preferences)};
}
let nativeLastPlan='';
function nativeRefresh(){
 try{
  const p=nativePlan(),serialized=p?JSON.stringify(p):'';
  const enabled=SalahNative.enabled(),key=enabled+'|'+serialized;
  let status;
  if(key!==nativeLastPlan){nativeLastPlan=key;status=enabled&&p?SalahNative.replacePlan(serialized):SalahNative.clearPlan();}
  else status=SalahNative.status();
  const el=$('nativeStatus');if(el)el.textContent=status;
  return status;
 }catch{return 'Native reminder status unavailable'}
}
function nativeHeading(heading,quality,tilted){
 if(document.hidden)return;
 live.heading=Number.isFinite(heading)&&!tilted?heading:null;live.quality=Boolean(quality);live.tilted=Boolean(tilted);live.headingAt=Date.now();live.sensor=tilted?'waiting':'live';updateCompass();
}
window.nativeHeading=nativeHeading;
window.nativeRefresh=nativeRefresh;
document.addEventListener('click',event=>{
 const a=event.target.closest?.('a[href]');
 if(!a)return;const url=a.href;if(url.startsWith('https://')&&!url.startsWith(location.origin+'/')){event.preventDefault();SalahNative.external(url)}
});

function nativeAudioRefresh(){try{const s=$('nativeAudioState'),b=$('nativeToggleAudio'),r=$('nativeRemoveAudio');if(s)s.textContent=SalahNative.recordedStatus();if(b){b.disabled=!SalahNative.hasRecording();b.textContent=SalahNative.recordedEnabled()?'Use system tone instead':'Enable recorded adhan'}if(r)r.disabled=!SalahNative.hasRecording()}catch{}}
function nativeReminderReady(){try{return SalahNative.ready()}catch{return false}}
window.nativeAudioRefresh=nativeAudioRefresh;
function nativeResume(){try{if(live.pos&&!live.pause)SalahNative.location(live.pos.lat,live.pos.lon);nativeRefresh();nativeAudioRefresh();paint()}catch{}}
window.nativeResume=nativeResume;
