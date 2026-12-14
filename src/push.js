async function pushRegistration(){
 if(!navigator.serviceWorker||!window.PushManager||!window.Notification||file)return null
 const reg=await navigator.serviceWorker.register('/sw.js')
 return reg.active?reg:await navigator.serviceWorker.ready
}
async function alertSettings(){
 const reg=await pushRegistration().catch(()=>null)
 const sub=await reg?.pushManager.getSubscription()
 const state=reg?await communityAPI('pushInfo',{endpoint:sub?.endpoint}):null
 if(state?.calls)localStorage.setItem('voiceEnabled'+account,'1')
 else localStorage.removeItem('voiceEnabled'+account)
 const description=!reg?'Push is unavailable here. On iPhone, add Daybloom to your Home Screen and open it from there.':!state.scheduler?'The site owner still needs to connect the reminder scheduler. Test messages work independently.':state.recent?'Scheduler connected. Alerts can take a minute or more.':'Waiting for the scheduler. Use calendar alerts until it connects.'
 dialog('Alerts',alertLabel()+(reg?title('Incoming calls')+listRow('Call alerts',state.calls?'On for this browser':'Off on this browser')+strip(state.calls?btn('voiceOff','Turn off call alerts','outline'):btn('voiceOn','Enable call alerts','primary'))+blank('Calls use your device notification sound. Tap the alert to answer or decline if buttons are unavailable. Keep your account signed in. Reconnect after 30 days.')+title('Background alerts')+listRow('Browser connection',state.linked?'Connected':'Off')+strip(...(state.linked?[tool('PushTest','bell','Send test'),tool('PushOff','x','Disconnect all')]:[tool('PushOn','bell','Enable background alerts')]))+blank('Enabling calls also connects background alerts. Calls are sent immediately. The reminder scheduler handles tasks and timers.'):'')+blank(description)+(window.Notification?tool('LocalAlerts','bell','Allow alerts while open'):''))
}
async function disconnectPush(){
 if(typeof navigator==='undefined'||!navigator.serviceWorker||!window.PushManager)return
 const reg=await navigator.serviceWorker.getRegistration()
 const sub=await reg?.pushManager.getSubscription()
 if(!sub)return
 localStorage.removeItem('voiceEnabled'+account)
 await sub.unsubscribe()
 await communityAPI('pushOff',{endpoint:sub.endpoint})
}
async function editPush(a){
 if(a==='LocalAlerts'||a==='PushOn'||a==='voiceOn'){
 const perm=await Notification.requestPermission()
 if(perm!=='granted')return toast('Allow notifications in your browser and device settings.')
 if(a==='LocalAlerts'){modal.close();return toast('Alerts enabled while Daybloom is open.')}
 }
 if(a==='PushOff'){await disconnectPush();return alertSettings()}
 const reg=await pushRegistration()
 if(!reg)return toast('Try a supported browser.')
 let sub=await reg.pushManager.getSubscription()
 if(a==='PushTest'){
 await communityAPI('pushTest',{endpoint:sub?.endpoint})
 return toast('Test accepted. Check your device notifications.')
 }
 if(!sub){
 const {publicKey}=await communityAPI('pushInfo')
 const key=Uint8Array.from(atob(publicKey.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
 }
 const keys=sub.toJSON().keys||{}
 await communityAPI('pushOn',{endpoint:sub.endpoint,calls:a==='voiceOn',publicKey:keys.p256dh,authKey:keys.auth})
 if(a==='voiceOn')localStorage.setItem('voiceEnabled'+account,'1')
 else localStorage.removeItem('voiceEnabled'+account)
 if(a==='voiceOn')toast('Call alerts enabled')

 const old=reminders().filter(r=>!r.example&&!r.alertAt&&Date.parse(r.when)>Date.now())
 if(old.length)change(...old.map(r=>({...r})))
 await alertSettings()
}

