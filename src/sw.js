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
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(clients.matchAll({type:'window'}).then(tabs=>tabs.length?tabs[0].focus():clients.openWindow('/')))})
self.addEventListener('push',event=>event.waitUntil(self.registration.showNotification('Daybloom',{body:'Check your reminders, review cards and focus timer.',icon:'/app-192.png',tag:'daybloom-alert'})))
