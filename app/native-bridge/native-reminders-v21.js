function openReminders(selectedPrayer){
 const box=fragment('<p class="settings-intro">Native reminders use only your confirmed ACJU date and zone. Enable notification and precise-alarm permissions. Default reminders use Android system tones. You can optionally import your own licensed adhan recording for at-prayer-time playback; no audio is uploaded. Android may still delay alarms or suppress sounds.</p><p class="notice" id="nativeStatus"></p><button class="secondary-button" id="nativeEnable"></button><button class="secondary-button" id="nativeNotify">Allow Android notifications</button><button class="secondary-button" id="nativeExact">Allow precise alarms</button><h3>Optional recorded adhan</h3><p class="settings-intro">Choose an audio file you own or have permission to use (up to 30 MB and 10 minutes). Silent mode, Do Not Disturb, focus loss, and notification settings are respected.</p><p id="nativeAudioState" class="notice"></p><button class="secondary-button" id="nativeChooseAudio">Choose adhan recording</button><button class="secondary-button" id="nativeToggleAudio"></button><button class="secondary-button" id="nativeRemoveAudio">Remove recording</button><div class="reminder-row" style="font-weight:bold;font-size:11px"><span>PRAYER</span><span>BEFORE</span><span>AT TIME</span></div><div id="nativePrefs"></div><button class="primary-button" id="nativeSave">Save prayer reminders</button>');
 openSheet('Native prayer reminders',box);
 const draft=sanitizePreferences(state.preferences),rows=box.querySelector('#nativePrefs'),enable=box.querySelector('#nativeEnable');
 const refresh=()=>{enable.textContent=SalahNative.enabled()?'Turn native reminders off':'Turn native reminders on';nativeRefresh()};
 for(const prayer of PRAYERS){
  const row=safeElement('div','reminder-row'),name=safeElement('strong','',pn(prayer));
  const before=safeElement('input');before.type='checkbox';before.checked=draft[prayer].before;before.setAttribute('aria-label',pn(prayer)+' before');before.onchange=()=>draft[prayer].before=before.checked;
  const time=safeElement('input');time.type='checkbox';time.checked=draft[prayer].onTime;time.setAttribute('aria-label',pn(prayer)+' at time');time.onchange=()=>draft[prayer].onTime=time.checked;
  row.append(name,before,time);rows.append(row);
  const label=safeElement('label','field',pn(prayer)+' minutes before'),offset=safeElement('input');offset.type='number';offset.min='1';offset.max='120';offset.value=draft[prayer].minutesBefore;
  offset.onchange=()=>{const n=Number(offset.value);if(Number.isInteger(n)&&n>=1&&n<=120)draft[prayer].minutesBefore=n;else offset.value=draft[prayer].minutesBefore};label.append(offset);rows.append(label);
 }
 enable.onclick=()=>{SalahNative.setEnabled(!SalahNative.enabled());nativeLastPlan='';refresh()};
 box.querySelector('#nativeNotify').onclick=()=>SalahNative.notifications();
 box.querySelector('#nativeExact').onclick=()=>SalahNative.exactAlarms();
 box.querySelector('#nativeChooseAudio').onclick=()=>SalahNative.chooseAdhan();
 box.querySelector('#nativeToggleAudio').onclick=()=>{SalahNative.setRecordedEnabled(!SalahNative.recordedEnabled());nativeAudioRefresh()};
 box.querySelector('#nativeRemoveAudio').onclick=()=>{SalahNative.removeAdhan();nativeAudioRefresh()};
 nativeAudioRefresh();
 box.querySelector('#nativeSave').onclick=()=>{state.preferences=sanitizePreferences(draft);persist();nativeRefresh();paint();toast('Prayer reminder settings saved');closeSheet()};
 refresh();
}
