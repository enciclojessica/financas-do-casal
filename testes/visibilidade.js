// Conta as consultas ao banco quando o app volta para a frente. Uso: node testes/visibilidade.js <pasta-do-app>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const fixtures = require('./fixtures');
const DIR = process.argv[2]; const MOCK = fs.readFileSync(path.join(__dirname, 'mock-supabase.js'), 'utf8');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ timezoneId: 'America/Sao_Paulo', viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(({ fix }) => { window.__FIX = fix; let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true }); window.__vis = h => { hid = h; document.dispatchEvent(new Event('visibilitychange')); }; }, { fix: fixtures('2026-12-05') });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.pathname.includes('supabase-js')) return r.fulfill({ body: MOCK, contentType: 'application/javascript' });
    if (u.hostname === 'app.test') { const f = path.join(DIR, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.txt') ? 'text/plain' : 'text/html' }) : r.fulfill({ status: 404 }); }
    return r.fulfill({ status: 204 }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-05T10:30:00-03:00') });
  await p.goto('https://app.test/'); await p.clock.runFor(2000);
  const n = () => p.evaluate(() => window.__WRITES.length); let last = await n(); console.log('abrir o app:', last, 'consultas');
  for (const [fora, rotulo] of [[5000, '5 s fora'], [45000, '45 s fora'], [120000, '2 min fora'], [400000, '6 min 40 s fora'], [20000, '20 s fora']]) {
    await p.evaluate(() => window.__vis(true)); await p.clock.runFor(fora); await p.evaluate(() => window.__vis(false)); await p.clock.runFor(2000);
    const now = await n(); console.log(`voltar após ${rotulo}: ${now - last} consultas`); last = now; }
  const main = await p.evaluate(() => document.querySelector('#main').innerHTML.length); console.log('tela inicial ainda desenhada:', main > 1000, '| erros JS:', errs);
  await b.close(); })();
