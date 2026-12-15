self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url)
 if(event.request.mode!=='navigate'||u.origin!==self.location.origin||u.pathname!=='/')return
 event.respondWith(fetch(event.request).catch(async()=>{
  const shell=await caches.match('/offline-shell')
  return shell||new Response('Reconnect to open Daybloom. Enable Offline planner under Settings for future use.',{status:503})
 }))
})
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('notificationclick',event=>{
 const note=event.notification,call=note.data?.type==='voice'?note.data:null
 note.close()
 event.waitUntil((async()=>{
 if(call&&event.action==='decline'){
 try{
 const res=await fetch('/api/voice-decline',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:call.code,reject:call.reject})})
 if(res.ok){
 for(const tab of await clients.matchAll({type:'window'}))tab.postMessage({type:'voiceRefresh'})
 return
 }
 }catch{}
 }
 const tabs=await clients.matchAll({type:'window',includeUncontrolled:true})
 const tab=tabs.find(t=>new URL(t.url).pathname==='/')
 const selected=tab?await tab.focus():await clients.openWindow('/')
 if(selected&&note.data?.type==='missed')selected.postMessage({type:'missedClick',thread:note.data.thread,action:event.action})
 if(selected&&note.data?.type==='chat')selected.postMessage({type:'chatClick',thread:note.data.thread})
 if(selected&&call)selected.postMessage({type:'voiceClick',code:call.code,expires:call.expires,action:event.action})
 })())
})
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let call
 try{call=event.data?.json()}catch{}
 if(call?.type==='missed'){
  if(self.registration.getNotifications){
   for(const n of await self.registration.getNotifications({tag:'phone'}))if(n.data?.code===call.code)n.close()
  }
  const tabs=await clients.matchAll({type:'window'})
  for(const tab of tabs)tab.postMessage({type:'voiceRefresh'})
  const opts={body:'You missed a voice call. Tap to see your calls.',icon:'/app-192.png',tag:'missed-'+call.thread,data:call,actions:[{action:'callback',title:'Call back'}]}
  try{return await self.registration.showNotification('Daybloom · Missed call',opts)}
  catch{delete opts.actions;return self.registration.showNotification('Daybloom · Missed call',opts)}
 }
 if(call?.type==='chat'&&typeof call.thread==='string'){
  const ticket=call.ticket
  delete call.ticket
  const tabs=await clients.matchAll({type:'window'})
  for(const tab of tabs)tab.postMessage({type:'chatRefresh'})
  const visible=tabs.some(t=>t.visibilityState==='visible'&&t.focused)
  const opts={body:call.thread.startsWith('room-')?'New study room message':'You have a new private message',icon:'/app-192.png',tag:'chat-'+call.thread,data:call}
  if(visible)opts.silent=true
  else {opts.renotify=true;opts.vibrate=[150,70,150]}
  await self.registration.showNotification('Daybloom',opts)
  if(ticket)await fetch('/api/delivered',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket})}).catch(()=>{})
  return
 }
 if(call?.type==='voice'){
 const tabs=await clients.matchAll({type:'window'})
 for(const tab of tabs)tab.postMessage({type:'voiceRefresh'})
 const live=call.expires>Date.now()
 const options={body:live?'A friend is calling. Answer with your microphone on and camera off.':'You missed a voice call.',icon:'/app-192.png',tag:'phone',data:call}
 if(live){
 options.vibrate=[350,180,350,240,350]
 options.actions=[{action:'answer',title:'Answer'},{action:'decline',title:'Decline'}]
 }
 try{return await self.registration.showNotification('Daybloom · Voice call',options)}
 catch{delete options.actions;delete options.vibrate;return self.registration.showNotification('Daybloom · Voice call',options)}
 }
 return self.registration.showNotification('Daybloom',{body:'Check your reminders, review cards and focus timer.',icon:'/app-192.png',tag:'daybloom-alert'})
})()))

