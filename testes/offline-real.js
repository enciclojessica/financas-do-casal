// Uso sem internet com a biblioteca real do Supabase e um servidor do banco simulado na rede.
// Uso: node testes/offline-real.js <pasta-do-app>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const fixtures = require('./fixtures');
const DIR = process.argv[2]; const SUPA = 'https://zagvmuqoqqpqzznzchxp.supabase.co'; const KEY = 'sb-zagvmuqoqqpqzznzchxp-auth-token';
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' };
const FIX = fixtures('2026-12-05'); const DB = FIX.db;
let ok = true; const check = (c, m) => { console.log((c ? 'ok   ' : 'FALHA') + ' ' + m); if (!c) ok = false; };
// PostgREST mínimo: filtros eq, embutir households, item único pelo Accept
function rest(req) { const u = new URL(req.url()); const t = u.pathname.split('/').pop();
  if (req.method() !== 'GET') return { status: 200, body: '[]' };
  let rows = (DB[t] || []).slice();
  for (const [k, v] of u.searchParams) if (v.startsWith('eq.')) rows = rows.filter(r => String(r[k]) === v.slice(3));
  if ((u.searchParams.get('select') || '').includes('households(')) rows = rows.map(r => ({ ...r, households: DB.households.find(h => h.id === r.household_id) }));
  const one = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
  return { status: 200, body: JSON.stringify(one ? rows[0] : rows) }; }
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ timezoneId: 'America/Sao_Paulo', viewport: { width: 390, height: 844 } });
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const sess = exp => JSON.stringify({ access_token: enc({ alg: 'HS256' }) + '.' + enc({ sub: 'u-ana', exp, role: 'authenticated' }) + '.x', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: { id: 'u-ana', email: 'ana@exemplo.test', aud: 'authenticated' } });
  let semRede = false;
  await ctx.route('**/*', r => { if (semRede) return r.abort('internetdisconnected'); const u = new URL(r.request().url());
    if (u.hostname === 'app.test') { const f = path.join(DIR, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); }
    if (u.origin === SUPA && u.pathname.startsWith('/rest/v1/')) return r.fulfill({ ...rest(r.request()), contentType: 'application/json' });
    if (u.origin === SUPA) return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    return r.fulfill({ status: 204 }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const tela = () => p.evaluate(() => ['v-auth', 'v-onb', 'v-app'].find(id => !document.getElementById(id).classList.contains('hidden')));
  await p.goto('https://app.test/'); await p.evaluate(s => localStorage.setItem('sb-zagvmuqoqqpqzznzchxp-auth-token', s), sess(Math.floor(Date.now() / 1000) + 3000));
  await p.reload(); await p.waitForTimeout(2500); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(2500);
  const online = await p.evaluate(() => ({ tela: ['v-auth', 'v-onb', 'v-app'].find(id => !document.getElementById(id).classList.contains('hidden')), casa: document.querySelector('#h-name').textContent, main: document.querySelector('#main').innerHTML.length }));
  check(online.tela === 'v-app' && online.casa === 'Ana e Bia', `com internet: app aberto na casa "${online.casa}"`);
  // login expirado + sem internet
  await p.evaluate(s => localStorage.setItem('sb-zagvmuqoqqpqzznzchxp-auth-token', s), sess(Math.floor(Date.now() / 1000) - 600));
  semRede = true; await ctx.setOffline(true);
  const t0 = Date.now(); await p.reload();
  await p.waitForFunction(() => !document.getElementById('v-app').classList.contains('hidden') && document.querySelector('#main').innerHTML.length > 1000, null, { timeout: 8000 }).catch(() => {});
  const segundos = ((Date.now() - t0) / 1000).toFixed(1);
  const off = await p.evaluate(() => ({ casa: document.querySelector('#h-name').textContent, main: document.querySelector('#main').innerHTML.length, aviso: !document.querySelector('#offline').classList.contains('hidden') }));
  check(await tela() === 'v-app' && off.casa === 'Ana e Bia' && off.main > 1000, `login expirado + sem internet: abre os dados guardados em ${segundos} s (tela inicial com ${off.main} caracteres)`);
  check(off.aviso, 'aviso de sem internet aparece');
  await p.waitForTimeout(35000);
  check(await tela() === 'v-app', '35 s depois (quando a biblioteca desiste do login): continua no app, não volta para a tela de entrada');
  check(await p.evaluate(k => !!localStorage.getItem(k), KEY), 'sessão guardada não foi apagada');
  check(await p.evaluate(() => caches.has('aduas-dados')), 'dados guardados não foram apagados');
  check(!errs.length, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(ok ? '\nTUDO OK' : '\nHÁ FALHAS'); process.exit(ok ? 0 : 1);
})();
