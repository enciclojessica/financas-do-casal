// Testa o uso sem internet. Uso: node testes/offline.js <pasta-do-app>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const fixtures = require('./fixtures');
const DIR = process.argv[2]; const MOCK = fs.readFileSync(path.join(__dirname, 'mock-supabase.js'), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' };
const SUPA = 'https://zagvmuqoqqpqzznzchxp.supabase.co';
let ok = true; const check = (cond, msg) => { console.log((cond ? 'ok   ' : 'FALHA') + ' ' + msg); if (!cond) ok = false; };

(async () => {
  // 1. todo arquivo local citado no index.html está na lista do sw.js
  const idx = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'); const sw = fs.readFileSync(path.join(DIR, 'sw.js'), 'utf8');
  const lista = JSON.parse(sw.match(/const ARQUIVOS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  const usados = [...idx.matchAll(/(?:src|href)="(\/[^"?]*)/g)].map(m => m[1]);
  const faltam = usados.filter(u => !lista.includes(u)); check(!faltam.length, 'arquivos do index.html na lista do sw.js' + (faltam.length ? ': faltam ' + faltam.join(', ') : ''));
  const inexistentes = lista.filter(f => f !== '/' && !fs.existsSync(path.join(DIR, f))); check(!inexistentes.length, 'arquivos da lista existem' + (inexistentes.length ? ': ' + inexistentes.join(', ') : ''));

  const b = await chromium.launch(); const ctx = await b.newContext({ timezoneId: 'America/Sao_Paulo', viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(({ fix }) => { window.__FIX = fix; }, { fix: fixtures('2026-12-05') });
  let accepts = 0, semRede = false;
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (semRede) return r.abort('internetdisconnected');
    if (u.hostname === 'app.test') { if (u.pathname.startsWith('/vendor/supabase-js')) return r.fulfill({ body: MOCK, contentType: 'application/javascript' });
      const f = path.join(DIR, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); }
    if (u.origin === SUPA) { accepts++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ n: accepts, accept: r.request().headers()['accept'] || '' }]) }); }
    return r.fulfill({ status: 204 }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-05T10:30:00-03:00'));
  await p.goto('https://app.test/'); await p.waitForTimeout(1200);
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(1200);
  check(await p.evaluate(() => !!navigator.serviceWorker.controller), 'service worker controla a página');
  check(await p.evaluate(() => document.querySelector('#offline').classList.contains('hidden')), 'com internet: aviso escondido');
  // respostas do banco guardadas: lista e item único (Accept diferente) não se misturam
  const url = SUPA + '/rest/v1/households?select=*&id=eq.hh-1';
  const on1 = await p.evaluate(u => fetch(u).then(r => r.json()), url);
  const on2 = await p.evaluate(u => fetch(u, { headers: { accept: 'application/vnd.pgrst.object+json' } }).then(r => r.json()), url);
  const mainOnline = await p.evaluate(() => document.querySelector('#main').innerHTML.length);

  // 2. sem internet
  semRede = true; await ctx.setOffline(true); await p.waitForTimeout(200);
  check(await p.evaluate(() => !document.querySelector('#offline').classList.contains('hidden')), 'sem internet: aviso aparece');
  const off1 = await p.evaluate(u => fetch(u).then(r => r.json()).catch(e => 'erro: ' + e.message), url);
  const off2 = await p.evaluate(u => fetch(u, { headers: { accept: 'application/vnd.pgrst.object+json' } }).then(r => r.json()).catch(e => 'erro: ' + e.message), url);
  console.log('      com rede:', JSON.stringify(on1), JSON.stringify(on2), '| sem rede:', JSON.stringify(off1), JSON.stringify(off2));
  check(JSON.stringify(off1) === JSON.stringify(on1) && JSON.stringify(off2) === JSON.stringify(on2) && on1[0].n !== on2[0].n, 'sem internet: banco devolve a última resposta guardada (lista e item separados)');
  const nunca = await p.evaluate(() => fetch('https://zagvmuqoqqpqzznzchxp.supabase.co/rest/v1/nunca_pedido').then(r => r.status).catch(() => 'falhou'));
  check(nunca === 504, 'sem internet: o que nunca foi guardado responde na hora "sem internet" (504), sem a biblioteca repetir');
  await p.reload(); await p.waitForTimeout(1500);
  const mainOff = await p.evaluate(() => document.querySelector('#main').innerHTML.length);
  check(mainOff > 1000 && mainOff === mainOnline, `sem internet: app abre e desenha a tela inicial (${mainOff} x ${mainOnline} caracteres)`);
  check(await p.evaluate(() => !document.querySelector('#offline').classList.contains('hidden')), 'sem internet, depois de reabrir: aviso aparece');
  check(await p.evaluate(() => errText(new TypeError('Failed to fetch'))) === 'Sem internet. Tente de novo quando a conexão voltar.', 'mensagem de erro de rede é clara');
  // 3. volta a internet
  semRede = false; await ctx.setOffline(false); await p.waitForTimeout(500);
  check(await p.evaluate(() => document.querySelector('#offline').classList.contains('hidden')), 'internet voltou: aviso some');
  check(await p.evaluate(() => caches.has('aduas-dados')), 'dados guardados existem antes de sair da conta');
  await p.evaluate(() => window.caches.delete('aduas-dados'));
  check(!errs.length, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(ok ? '\nTUDO OK' : '\nHÁ FALHAS'); process.exit(ok ? 0 : 1);
})();
