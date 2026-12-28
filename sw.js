// A Duas: avisos no celular e uso sem internet.
// Arquivos do app e respostas de leitura do banco: busca na rede primeiro; sem rede, usa a última cópia guardada.
const APP = 'aduas-app-v1', DADOS = 'aduas-dados';
const SUPA = 'https://zagvmuqoqqpqzznzchxp.supabase.co';
// arquivos guardados logo na instalação (sem o ?v= do index.html); conferido por testes/offline.js
const ARQUIVOS = ['/', '/app.css', '/core.js', '/dados.js', '/telas.js', '/forms.js', '/cartoes.js', '/contas.js', '/orcamento.js', '/metas.js', '/extrato.js',
  '/inicio.js', '/economia.js', '/extras.js', '/sistema.js', '/start.js', '/vendor/supabase-js-2.119.2.js', '/manifest.json', '/brasao-192.png', '/brasao-180.jpg', '/badge.png', '/icone2.png'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(APP).then(c => c.addAll(ARQUIVOS)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('aduas-app-') && k !== APP) await caches.delete(k);
  await self.clients.claim();
})()));

async function redePrimeiro(req, cache, chave) {
  try {
    const res = await fetch(req);
    if (res.ok) { const c = await caches.open(cache); await c.put(chave, res.clone()); }
    return res;
  } catch (err) {
    const guardado = await caches.match(chave, { cacheName: cache, ignoreVary: true });
    if (guardado) return guardado;
    // sem internet e sem cópia: responde na hora (a biblioteca repetiria a consulta por 7 s); com internet instável, deixa repetir
    if (cache === DADOS && !self.navigator.onLine) return new Response(JSON.stringify({ message: 'Sem internet', code: 'OFFLINE' }), { status: 504, headers: { 'Content-Type': 'application/json' } });
    throw err;
  }
}
async function guardadoPrimeiro(req) {
  const guardado = await caches.match(req, { cacheName: APP, ignoreVary: true }); if (guardado) return guardado;
  const res = await fetch(req); if (res.ok || res.type === 'opaque') { const c = await caches.open(APP); await c.put(req, res.clone()); } return res;
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (u.pathname === '/version.txt' || u.pathname === '/sw.js') return;
    e.respondWith(redePrimeiro(req, APP, req.mode === 'navigate' ? '/' : u.pathname)); return;
  }
  if (u.origin === SUPA && u.pathname.startsWith('/rest/v1/')) {
    // a mesma URL pode pedir lista ou um item só (cabeçalho Accept), então ele entra na chave
    const chave = req.url + (u.search ? '&' : '?') + '__accept=' + encodeURIComponent(req.headers.get('accept') || '');
    e.respondWith(redePrimeiro(req, DADOS, chave)); return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') e.respondWith(guardadoPrimeiro(req));
});

self.addEventListener('push',e=>{ let d={}; try{ d=e.data.json(); }catch{ d={title:'A Duas',body:e.data?e.data.text():''}; }
  e.waitUntil(self.registration.showNotification(d.title||'A Duas',{body:d.body||'',tag:d.tag,icon:'/brasao-192.png',badge:'/badge.png'})); });
self.addEventListener('notificationclick',e=>{ e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{ for(const c of l){ if('focus' in c) return c.focus(); } return self.clients.openWindow('/'); })); });
