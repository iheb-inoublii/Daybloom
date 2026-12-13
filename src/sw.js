self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(clients.matchAll({type:'window'}).then(tabs=>tabs.length?tabs[0].focus():clients.openWindow('/')))})
self.addEventListener('push',event=>event.waitUntil(self.registration.showNotification('Daybloom',{body:'Check your reminders and focus timer.',icon:'/app-192.png',tag:'daybloom-alert'})))
