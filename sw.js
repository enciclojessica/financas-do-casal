self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{ let d={}; try{ d=e.data.json(); }catch{ d={title:'A Duas',body:e.data?e.data.text():''}; }
  e.waitUntil(self.registration.showNotification(d.title||'A Duas',{body:d.body||'',tag:d.tag,icon:'/brasao-192.png',badge:'/badge.png'})); });
self.addEventListener('notificationclick',e=>{ e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{ for(const c of l){ if('focus' in c) return c.focus(); } return self.clients.openWindow('/'); })); });
