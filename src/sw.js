self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(clients.matchAll({type:'window'}).then(tabs=>tabs.length?tabs[0].focus():clients.openWindow('/')))})
self.addEventListener('push',event=>event.waitUntil(self.registration.showNotification('Daybloom',{body:'You have an update. Open Daybloom to check it.',icon:'/app-192.png'})))
