// Uso: node run.js <pasta-do-app> <AAAA-MM-DD> <saida.json> [screens-dir]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const fixtures = require('./fixtures');
const [, , DIR, DATE, OUT, SHOTS] = process.argv;
const MOCK = fs.readFileSync(path.join(__dirname, 'mock-supabase.js'), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' };

const norm = h => (h || '')
  .replace(/ data-[co]="1"/g, '')               // marcadores internos de "já decorado"
  .replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: 'light' });
  const fix = fixtures(DATE);
  await ctx.addInitScript(({ fix }) => {
    window.__FIX = fix; let u = 0; crypto.randomUUID = () => '00000000-0000-4000-8000-' + String(++u).padStart(12, '0');
    window.confirm = () => true; window.open = () => null;
    try { localStorage.clear(); } catch {}
  }, { fix });
  await ctx.route('**/*', async route => {
    const url = new URL(route.request().url());
    if ((url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('supabase')) || (url.hostname === 'app.test' && url.pathname.startsWith('/vendor/supabase-js'))) return route.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
    if (url.hostname === 'app.test') {
      let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
      const f = path.join(DIR, p);
      if (fs.existsSync(f)) return route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
      return route.fulfill({ status: 404, body: '' });
    }
    if (url.hostname === 'fonts.googleapis.com') return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    return route.fulfill({ status: 204, body: '' });
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(2500);
  await page.clock.setFixedTime(new Date(DATE + 'T10:30:00-03:00'));
  const errors = []; page.on('pageerror', e => errors.push(String(e.message)));
  const out = []; let wseen = 0;
  const wait = ms => page.waitForTimeout(ms);
  const writes = async () => { const all = await page.evaluate(() => window.__WRITES || []); const w = all.slice(wseen).filter(x => x.op !== 'select'); wseen = all.length; return w; };
  const snap = async label => {
    await wait(250);
    const s = await page.evaluate(() => ({ main: document.querySelector('#main')?.innerHTML, sheet: document.querySelector('#sheet-root')?.innerHTML, header: document.querySelector('header')?.innerHTML, cls: document.documentElement.className, toasts: [...document.querySelectorAll('.toast')].map(t => t.textContent), lock: !!document.querySelector('#lock') }));
    out.push({ label, main: norm(s.main), sheet: norm(s.sheet), header: norm(s.header), cls: s.cls, lock: s.lock, toasts: s.toasts, writes: await writes() });
  };
  const closeSheet = () => page.evaluate(() => { document.querySelector('#sheet-root').innerHTML = ''; document.querySelectorAll('.toast').forEach(t => t.remove()); });
  const tab = async t => { await page.click(`nav [data-tab="${t}"]`); };
  const step = async (label, fn) => { try { await fn(); await snap(label); } catch (e) { out.push({ label, error: String(e.message).split('\n')[0] }); } await closeSheet(); };

  await page.goto('https://app.test/');
  await wait(800);
  await snap('carregou');
  for (const t of ['inicio', 'lanc', 'orc', 'contas', 'metas']) {
    await step('aba ' + t, async () => { await tab(t); });
    if (SHOTS) { await wait(200); await page.screenshot({ path: path.join(SHOTS, `${t}.png`), fullPage: true }); }
  }
  // navegação de mês
  await step('mês anterior (início)', async () => { await tab('inicio'); await page.click('#m-prev'); });
  await step('mês anterior (contas)', async () => { await tab('contas'); });
  await step('mês seguinte x2 (contas)', async () => { await page.click('#m-next'); await page.click('#m-next'); });
  await step('volta ao mês atual', async () => { await page.click('#m-prev'); await tab('inicio'); });

  // formulários (só abrir)
  const open = (label, t, sel, extra) => step(label, async () => { await tab(t); await page.click(sel); await wait(300); if (extra) await extra(); });
  await open('form: novo lançamento', 'inicio', '#fab');
  await open('form: editar lançamento c/ comentários', 'lanc', '#main .row[data-tx]');
  await open('form: conta a pagar', 'contas', '#main .row[data-bill]');
  await open('form: conta no cartão (editar)', 'contas', '#main .row[data-billedit]');
  await open('form: nova conta', 'contas', '#fab');
  await open('form: nova conta -> anual', 'contas', '#fab', () => page.click('#bk [data-k="anual"]'));
  await open('form: nova conta -> parcelada', 'contas', '#fab', () => page.click('#bk [data-k="parcelada"]'));
  await open('form: fatura cartão 1', 'contas', '#main [data-fat="card-1"]');
  await open('form: fatura cartão 2', 'contas', '#main [data-fat="card-2"]');
  await open('form: novo cartão', 'contas', '[data-newcard]');
  await open('calendário: dia', 'contas', '#calsec [data-cal="5"]');
  await open('form: categoria c/ sugestão', 'orc', '#main .row.cat[data-cat="c-trans"]');
  await open('form: categoria c/ limite', 'orc', '#main .row.cat[data-cat="c-merc"]');
  await open('form: nova categoria', 'orc', '#fab');
  await open('form: entrada fixa', 'orc', '[data-x2="inc:i1"]');
  await open('form: nova entrada fixa', 'orc', '[data-x2="incnew"]');
  await open('form: evento', 'orc', '[data-x2="ev:ev-natal"]');
  await open('form: novo evento', 'orc', '[data-x2="evnew"]');
  await open('form: caixinha editar', 'metas', '[data-goaledit="g-casa"]');
  await open('form: guardar', 'metas', '[data-aporte="g-casa"]');
  await open('form: nova caixinha', 'metas', '#fab');
  await open('form: dívida', 'metas', '[data-x5="d:d1"]');
  await open('form: nova dívida', 'metas', '[data-x5="dnew"]');
  await open('form: vontade', 'metas', '[data-wnew]');
  await open('form: empréstimo', 'lanc', '#main [data-loan="l1"]');
  await open('form: empréstimo devolvido', 'lanc', '#main [data-loan="l2"]');
  await open('form: novo empréstimo', 'lanc', '[data-newloan]');
  await open('form: receber', 'lanc', '[data-x2="rv:r1"]');
  await open('form: novo receber', 'lanc', '[data-x2="rvnew"]');
  await open('form: planilha', 'lanc', '[data-x2="csv"]');
  await open('form: lista da casa', 'inicio', '[data-shop]', () => wait(300));
  await open('form: item da lista', 'inicio', '[data-shop]', async () => { await wait(300); await page.click('[data-it="s1"]'); });
  await open('form: retrospectiva', 'inicio', '[data-retro]');
  await open('form: sobra', 'inicio', '[data-x4="sobra"]');
  await open('form: momento (escolher dia)', 'inicio', '[data-x5="msetup"]');
  await open('form: momento passo a passo', 'inicio', '[data-x5="mgo"]', async () => { await wait(300); for (let i = 0; i < 3; i++) { await page.click('#mw-next'); await wait(100); } });
  await open('form: desafio novo', 'inicio', '[data-x2="chnew"]');
  await step('ajustes', async () => { await page.click('#h-settings'); });

  // ações com gravação
  await step('lançar rápido "mercado 132 va"', async () => { await tab('inicio'); await page.click('#fab'); await page.fill('#x-quick', 'mercado 132 va ontem'); await wait(500); await snap('…preenchido'); await page.click('#x-save'); await wait(400); });
  await step('lançar: de novo (favorito)', async () => { await page.click('#fab'); await wait(300); await page.click('.again [data-fav="0"]'); await wait(200); await snap('…favorito escolhido'); await page.click('#x-save'); await wait(400); });
  await step('lançar no cartão 3x (gasto grande)', async () => { await page.click('#fab'); await page.fill('#x-amt', '3000'); await page.click('#x-wal [data-w="card:card-1"]'); await wait(100); await page.fill('#x-inst', '3'); await page.click('#x-save'); await wait(300); await snap('…aviso de gasto grande'); await page.click('#x-bigok'); await wait(600); });
  await step('lançar com evento', async () => { await page.click('#fab'); await page.fill('#x-amt', '50'); await page.click('#x-ev [data-e="ev-natal"]'); await page.click('#x-save'); await wait(400); });
  await step('lançar grande -> vontades', async () => { await page.click('#fab'); await page.fill('#x-amt', '700'); await page.click('#x-save'); await wait(200); await page.click('#x-bigwish'); await wait(400); });
  await step('lançar entrada', async () => { await page.click('#fab'); await page.click('#k [data-k="receita"]'); await page.fill('#x-amt', '120,50'); await page.click('#x-save'); await wait(400); });
  await step('editar lançamento e salvar', async () => { await tab('lanc'); await page.click('#main .row[data-tx]'); await wait(200); await page.fill('#x-desc', 'Editado'); await page.click('#x-save'); await wait(400); });
  await step('comentar', async () => { await tab('lanc'); await page.click('#main .row[data-tx]'); await wait(200); await page.fill('#x-cin', 'oi'); await page.click('#x-csend'); await wait(300); });
  await step('conta: pagar', async () => { await tab('contas'); await page.click('#main .row[data-bill="b-alug"]'); await page.click('#ba-pay-btn'); await wait(400); });
  await step('conta: mandar p/ cartão', async () => { await tab('contas'); await page.click('#main .row[data-bill="b-int"]'); await page.click('[data-tocard="card-2"]'); await wait(400); });
  await step('conta anual nova', async () => { await tab('contas'); await page.click('#fab'); await page.click('#bk [data-k="anual"]'); await page.fill('#b-name', 'Seguro'); await page.fill('#b-amt', '1.234,56'); await page.click('#b-save'); await wait(400); });
  await step('conta: parcelada -> anual', async () => { await tab('contas'); await page.click('#fab'); await page.click('#bk [data-k="parcelada"]'); await page.click('#bk [data-k="anual"]'); await page.fill('#b-name', 'Seguro do carro'); await page.fill('#b-amt', '900'); await page.click('#b-save'); await wait(400); });
  await step('conta parcelada (parcela atual)', async () => { await tab('contas'); await page.click('#fab'); await page.click('#bk [data-k="parcelada"]'); await page.fill('#b-name', 'Sofá'); await page.fill('#b-amt', '200'); await page.fill('#b-inst', '12'); await page.fill('#b-now', '4'); await page.click('#b-save'); await wait(400); });
  await step('conta no cartão nova', async () => { await tab('contas'); await page.click('#fab'); await page.fill('#b-name', 'Spotify'); await page.fill('#b-amt', '21,90'); await page.click('#b-card [data-k="card-1"]'); await page.click('#b-save'); await wait(400); });
  await step('cartão: editar c/ pix', async () => { await tab('contas'); await page.click('[data-fat="card-2"]'); await page.click('#f-edit'); await page.fill('#k-pix', 'chave@pix.test'); await page.fill('#k-cap', '900'); await page.click('#k-save'); await wait(500); });
  await step('cartão: novo vazio (validação)', async () => { await tab('contas'); await page.click('[data-newcard]'); await page.click('#k-save'); await wait(500); });
  await step('fatura: pagar', async () => { await tab('contas'); await page.click('[data-fat="card-1"]'); await page.click('#f-pay'); await wait(400); });
  await step('categoria: usar sugestão e salvar', async () => { await tab('orc'); await page.click('#main .row.cat[data-cat="c-trans"]'); await page.click('#c-sug'); await page.click('#c-save'); await wait(400); });
  await step('limite sugerido: todas', async () => { await tab('orc'); const b = await page.$('[data-sug="all"]'); if (b) await b.click(); await wait(500); });
  await step('entrada variável: caiu', async () => { await tab('inicio'); const b = await page.$('[data-x2^="incok:"]'); if (b) await b.click(); await wait(400); });
  await step('empréstimo: devolver parte', async () => { await tab('lanc'); await page.click('#main [data-loan="l1"]'); await page.fill('#l-pamt', '100'); await page.click('#l-pay'); await wait(400); });
  await step('lista: item novo', async () => { await tab('inicio'); await page.click('[data-shop]'); await wait(300); await page.click('#ls-add'); await page.fill('#it-n', 'Cortina'); await page.fill('#it-p', '150'); await page.click('#it-ok'); await wait(500); });
  await step('ajustes: lembrete, resumo, simples', async () => { await page.click('#h-settings'); await page.click('#s-remind [data-r="0"]'); await page.click('#s-weekly [data-w="0"]'); await page.fill('#s-me', 'Ana Paula'); await page.click('#s-save'); await wait(400); });
  await step('modo simples ligado', async () => { await page.click('#h-settings'); await page.click('#s-simple [data-s="1"]'); await closeSheet(); await wait(200); });
  await step('modo simples desligar (ver tudo)', async () => { await page.click('[data-x5="full"]'); await wait(200); });
  await step('privacidade', async () => { await page.click('#h-eye'); });
  await step('privacidade off', async () => { await page.click('#h-eye'); });
  await step('busca "mercado"', async () => { await tab('lanc'); await page.fill('#srch', 'mercado'); await wait(700); });
  await step('vontade: desistir', async () => { await tab('metas'); const b = await page.$('[data-wno]'); if (b) await b.click(); await wait(400); });
  await step('caixinha: guardar 100', async () => { await tab('metas'); await page.click('[data-aporte="g-res"]'); await page.fill('#e-amt', '100'); await page.click('#e-save'); await wait(400); });
  await step('dívida: recalcular', async () => { await tab('metas'); await page.fill('#dx', '250'); await page.click('[data-x5="dxsave"]'); await wait(400); });
  await step('desafio: novo', async () => { await tab('inicio'); await page.click('[data-x2="chnew"]'); await page.click('#c-pre [data-i="1"]'); await page.click('#c-go'); await wait(400); });
  await step('sobra: guardar', async () => { await tab('inicio'); const b = await page.$('[data-x4="sobra"]'); if (b) { await b.click(); await page.click('#sb-p [data-p="50"]'); await page.click('#sb-ok'); } await wait(400); });
  await step('final: início', async () => { await tab('inicio'); });
  await step('final: contas', async () => { await tab('contas'); });
  out.push({ label: 'erros JS', errors });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  await browser.close();
})();
