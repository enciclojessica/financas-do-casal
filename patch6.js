/* ---------- lista da casa (planejamento de compras) ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
.li{display:grid;grid-template-columns:56px 1fr auto;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line);width:100%;background:none;border-left:0;border-right:0;border-top:0;text-align:left;font:inherit;color:var(--ink)}
.li .ph{width:56px;height:56px;border-radius:12px;background:var(--soft);object-fit:cover;display:flex;align-items:center;justify-content:center;font-size:24px}
.li .t small{display:block;color:var(--muted);font-size:13px}
.li .when{display:inline-block;margin-top:3px;font-size:12.5px;font-weight:600;padding:2px 8px;border-radius:20px;background:var(--okbg);color:var(--in)}
.li .when.later{background:var(--soonbg);color:var(--warn)}.li .when.now{background:var(--acc2);color:var(--acc2ink)}
.li .v{font-weight:700;white-space:nowrap}
.privacy .li .v{filter:blur(9px)}
.shotprev{width:100%;max-height:260px;object-fit:contain;border-radius:12px;background:var(--soft);margin-top:8px}
.found{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
</style>`);
const PRIO={1:'Precisa logo',2:'Pode esperar',3:'Seria bom'};
const FOR={casa:'Casa',nos:'Nosso'};
S.shopUrls={};
const itemTotal=i=>(+i.price||0)*(+i.qty||1);
const openItems=()=>S.shop.filter(i=>!i.done&&!i.bought_on).sort((a,b)=>a.priority-b.priority||String(a.created_at).localeCompare(String(b.created_at)));
function avgSurplus(){ const v=[]; for(let k=1;k<=3;k++){ const n=new Date(); const [y,m]=addMonths(n.getFullYear(),n.getMonth()+1,-k); const p=ymd(y,m,1).slice(0,7); const l=S.hist.filter(t=>t.occurred_on.startsWith(p)); if(!l.length) continue; v.push(l.reduce((a,t)=>a+(t.kind==='receita'?1:-1)* +t.amount,0)); }
  return v.length?v.reduce((a,b)=>a+b,0)/v.length:0; }
const planCap=()=>+S.hh.plan_monthly||0;
function plan(){ const cap=planCap(); const out=new Map(); let cum=0; const n=new Date();
  for(const i of openItems()){ const tot=itemTotal(i); if(!tot){ out.set(i.id,{k:null}); continue; } if(!cap){ out.set(i.id,{k:null}); continue; }
    cum+=tot; const k=Math.max(1,Math.ceil(cum/cap-1e-9)); const [y,m]=addMonths(n.getFullYear(),n.getMonth()+1,k); out.set(i.id,{k,y,m}); }
  return out; }
function whenTxt(p,i){ if(!itemTotal(i)) return '<span class="when later">sem preço</span>';
  if(!planCap()) return '';
  if(!p||p.k==null) return ''; return `<span class="when ${p.k>2?'later':''}">${p.k===1?'dá em ':'fica para '}${MONTHS[p.m-1]}${p.y!==new Date().getFullYear()?' de '+p.y:''}</span>`; }
async function signShop(){ const paths=S.shop.filter(i=>i.photo_path&&!S.shopUrls[i.photo_path]).map(i=>i.photo_path); if(!paths.length) return;
  const {data}=await sb.storage.from('comprovantes').createSignedUrls(paths,3600); (data||[]).forEach((x,k)=>{ if(x.signedUrl) S.shopUrls[x.path||paths[k]]=x.signedUrl; }); }
function itemRow(i,p){ const url=i.photo_path&&S.shopUrls[i.photo_path];
  return `<button class="li" data-it="${i.id}">${url?`<img class="ph" src="${url}" alt="">`:`<span class="ph">${i.for_who==='casa'?'🏠':'💞'}</span>`}<span class="t"><div>${esc(i.name)}${(+i.qty||1)>1?` <small style="display:inline">×${i.qty}</small>`:''}</div><small>${PRIO[i.priority]||''}${i.for_who&&FOR[i.for_who]&&i.for_who!=='casa'?', '+FOR[i.for_who]:''}</small>${whenTxt(p,i)}</span><span class="v">${itemTotal(i)?brl(itemTotal(i)):''}</span></button>`; }

shopCard=function(){ const l=openItems(); const tot=l.reduce((a,i)=>a+itemTotal(i),0); const p=plan(); const first=l.find(i=>itemTotal(i));
  const pf=first&&p.get(first.id);
  return `<div class="card" data-shop="1" role="button" tabindex="0"><h3>🏠 Lista da casa <small class="muted" style="font-weight:500;font-size:14px">${l.length?`${l.length} ${l.length===1?'item':'itens'}${tot?', '+brl(tot):''}`:'vazia'}</small></h3><small class="muted">${l.length?(first&&pf&&pf.k?`${esc(first.name)} dá para comprar em ${MONTHS[pf.m-1]}. `:'')+esc(l.slice(0,4).map(i=>i.name).join(', ')):'O que falta para a casa e para vocês. Ponham o preço ou um print e o app diz quando dá para comprar.'}</small></div>`; };

shopSheet=function(){
  const draw=async el=>{ await signShop(); const l=openItems(), bought=S.shop.filter(i=>i.bought_on||i.done).slice(-10).reverse(); const p=plan(); const cap=planCap(); const avg=avgSurplus(); const tot=l.reduce((a,i)=>a+itemTotal(i),0);
    el.querySelector('#ls-body').innerHTML=`
      <div class="card" style="margin-top:6px"><div class="spaced"><span><small class="muted">Para a lista, por mês</small><br><b style="font-size:20px">${cap?brl(cap):'Não definido'}</b></span><button class="btn sm sec" id="ls-cap">${cap?'Mudar':'Definir'}</button></div>
      <small class="muted" style="display:block;margin-top:6px">${cap?(tot?`Com isso, a lista toda (${brl(tot)}) fica pronta em ${(()=>{ const k=Math.ceil(tot/cap); const n=new Date(); const [y,m]=addMonths(n.getFullYear(),n.getMonth()+1,k); return MONTHS[m-1]+(y!==n.getFullYear()?' de '+y:''); })()}.`:''):`Digam quanto dá para separar por mês e o app diz em que mês cada coisa cabe.${avg>0?` Nos últimos meses sobrou em média ${brl(avg)}.`:''}`}</small></div>
      ${l.length?l.map(i=>itemRow(i,p.get(i.id))).join(''):'<p class="empty">Nada na lista.</p>'}
      ${bought.length?`<details style="margin-top:12px"><summary>Comprados (${bought.length})</summary>${bought.map(i=>`<div class="spaced" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(i.name)}<br><small class="muted">${i.bought_on?'comprado em '+fmtDate(i.bought_on):'comprado'}</small></span><b>${itemTotal(i)?brl(itemTotal(i)):''}</b></div>`).join('')}</details>`:''}`;
    el.querySelector('#ls-cap').onclick=()=>capForm();
    el.querySelectorAll('[data-it]').forEach(b=>b.onclick=()=>itemForm(S.shop.find(i=>i.id===b.dataset.it))); };
  sheet(`<h3>🏠 Lista da casa</h3><p class="muted" style="margin:0">Coisas para a casa e para vocês, na ordem de prioridade.</p>
    <div id="ls-body"><p class="empty">Carregando…</p></div>
    <div class="actions"><button class="btn" id="ls-add">Pôr na lista</button></div>`,(el,close)=>{ el.querySelector('#ls-add').onclick=()=>itemForm(); draw(el); });
};
function capForm(){ const avg=avgSurplus(); const sug=avg>0?Math.max(50,Math.floor(avg*0.3/10)*10):0;
  sheet(`<h3>Quanto separar por mês para a lista</h3><p class="muted" style="margin:0">Um valor que não aperte. Dá para mudar quando quiserem.</p>
    <label for="cp-v">Por mês (R$)</label><input id="cp-v" inputmode="decimal" value="${moneyIn(planCap()||sug||'')}">
    ${avg>0?`<small class="muted">Nos últimos 3 meses sobrou em média ${brl(avg)} por mês. Sugestão: ${brl(sug)}, cerca de 30% disso.</small>`:''}
    <div class="actions"><button class="btn" id="cp-ok">Salvar</button></div>`,(el,close)=>{ el.querySelector('#cp-ok').onclick=async()=>{ const v=parseMoney(el.querySelector('#cp-v').value); if(!(v>0)) return toast('Digite um valor maior que zero');
      const {error}=await sb.from('households').update({plan_monthly:v}).eq('id',S.hh.id); if(error) return toast(errText(error)); S.hh.plan_monthly=v; close(); shopSheet(); }; }); }

/* leitura do preço no print */
let tessP=null;
const loadTess=()=>tessP||(tessP=new Promise((res,rej)=>{ if(window.Tesseract) return res(); const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'; s.onload=res; s.onerror=()=>{ tessP=null; rej(); }; document.head.appendChild(s); }));
function pricesIn(text){ const t=text.replace(/\s+/g,' '); const out=[]; const re=/(\d{1,2}\s*x\s*(de\s*)?)?R\s?\$\s?(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})|\d+(?:,\d{2})?)/gi; let m;
  while((m=re.exec(t))){ if(m[1]) continue; const v=parseMoney(m[3].replace(/\s/g,'')); if(v>0&&v<100000) out.push(v); }
  return [...new Set(out)].slice(0,5); }
async function readPrice(blob){ await loadTess(); const r=await Promise.race([window.Tesseract.recognize(blob,'por'),new Promise((_,j)=>setTimeout(()=>j(new Error('tempo')),40000))]); return pricesIn(r?.data?.text||''); }

function itemForm(it){ const isEdit=!!it; let prio=it?.priority||2, who=it?.for_who||'casa', photo=it?.photo_path||null, shot=null;
  const tb=typeof todayBudget==='function'?todayBudget():null;
  sheet(`<h3>${isEdit?esc(it.name):'Pôr na lista'}</h3>
    <label for="it-n">O que é</label><input id="it-n" placeholder="Ex.: toalhas de banho" value="${esc(it?.name||'')}">
    <label>Print ou foto com o preço</label>
    <div id="it-ph">${photo&&S.shopUrls[photo]?`<img class="shotprev" src="${S.shopUrls[photo]}" alt="">`:''}</div>
    <div class="actions" style="margin-top:8px;justify-content:flex-start"><button class="btn sm sec" id="it-pick">${photo?'Trocar imagem':'📷 Escolher print ou foto'}</button>${photo?'<button class="btn sm sec" id="it-noph">Tirar</button>':''}</div>
    <input type="file" id="it-f" accept="image/*" class="hidden"><div id="it-read" class="muted" style="font-size:14px"></div><div class="found" id="it-found"></div>
    <div class="two"><div><label for="it-p">Preço de cada (R$)</label><input id="it-p" inputmode="decimal" placeholder="0,00" value="${moneyIn(it?.price)}"></div><div><label for="it-q">Quantos</label><input id="it-q" type="number" min="1" max="999" value="${it?.qty||1}"></div></div>
    <label>Prioridade</label><div class="chips" id="it-pr">${[1,2,3].map(k=>`<button class="chip" data-p="${k}">${PRIO[k]}</button>`).join('')}</div>
    <label>Para</label><div class="chips" id="it-w">${Object.entries(FOR).map(([k,l])=>`<button class="chip" data-w="${k}">${l}</button>`).join('')}</div>
    <label for="it-l">Link da loja</label><input id="it-l" type="url" inputmode="url" placeholder="Opcional" value="${esc(it?.link||'')}">
    <div id="it-now"></div>
    <div class="actions">${isEdit?'<button class="btn del" id="it-del">Tirar</button>':''}${isEdit?'<button class="btn sec" id="it-buy">Comprei</button>':''}<button class="btn" id="it-ok">Salvar</button></div>`,(el,close)=>{ const q=x=>el.querySelector(x);
    const paint=()=>{ el.querySelectorAll('#it-pr .chip').forEach(b=>b.classList.toggle('on',+b.dataset.p===prio)); el.querySelectorAll('#it-w .chip').forEach(b=>b.classList.toggle('on',b.dataset.w===who));
      const tot=parseMoney(q('#it-p').value)*(parseInt(q('#it-q').value,10)||1);
      q('#it-now').innerHTML=tot>0&&tb&&tb.left?`<div class="card" style="margin-top:12px"><small class="muted">Se comprarem agora</small><p style="margin:4px 0 0">${tb.avail-tot>=0?`Tira ${brl(tot/tb.left)} por dia do que dá para gastar até o fim do mês (de ${brl(tb.perDay)} para ${brl(Math.max(0,tb.perDay-tot/tb.left))}).`:'Este mês não tem folga para isso. Melhor planejar para o próximo.'}</p></div>`:''; };
    q('#it-pr').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ prio=+b.dataset.p; paint(); } };
    q('#it-w').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ who=b.dataset.w; paint(); } };
    q('#it-p').oninput=paint; q('#it-q').oninput=paint; paint();
    q('#it-pick').onclick=()=>q('#it-f').click();
    if(q('#it-noph')) q('#it-noph').onclick=()=>{ photo=null; shot=null; q('#it-ph').innerHTML=''; };
    q('#it-f').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; shot=await shrinkImg(f); q('#it-ph').innerHTML=`<img class="shotprev" src="${URL.createObjectURL(shot)}" alt="">`;
      q('#it-read').textContent='Procurando o preço na imagem…'; q('#it-found').innerHTML='';
      try{ const ps=await readPrice(f); if(!ps.length){ q('#it-read').textContent='Não achei o preço na imagem. Digite abaixo.'; return; }
        if(ps.length===1&&!q('#it-p').value){ q('#it-p').value=moneyIn(ps[0]); q('#it-read').textContent=`Achei ${brl(ps[0])}. Confira se está certo.`; paint(); return; }
        q('#it-read').textContent='Achei estes valores. Toque no preço certo:'; q('#it-found').innerHTML=ps.map(v=>`<button class="chip" data-v="${v}">${brl(v)}</button>`).join('');
        q('#it-found').onclick=ev=>{ const b=ev.target.closest('[data-v]'); if(!b) return; q('#it-p').value=moneyIn(+b.dataset.v); el.querySelectorAll('#it-found .chip').forEach(x=>x.classList.toggle('on',x===b)); paint(); }; }
      catch(err){ q('#it-read').textContent='Não consegui ler a imagem agora. Digite o preço abaixo.'; } };
    const save=async()=>{ const name=q('#it-n').value.trim(); if(!name){ toast('Diga o que é'); return null; } const pv=q('#it-p').value.trim(); const price=pv?parseMoney(pv):null; if(pv&&!(price>=0)){ toast('Preço inválido'); return null; }
      const qty=Math.max(1,Math.min(999,parseInt(q('#it-q').value,10)||1)); let link=q('#it-l').value.trim()||null; if(link&&!/^https?:\/\//i.test(link)) link='https://'+link;
      if(shot){ const path=`${S.hh.id}/lista/${crypto.randomUUID()}.jpg`; const {error}=await sb.storage.from('comprovantes').upload(path,shot,{contentType:'image/jpeg'}); if(error){ toast('Não consegui enviar a imagem'); return null; } photo=path; }
      const row={name,price,qty,priority:prio,for_who:who,link,photo_path:photo};
      const r=isEdit?await sb.from('shopping_items').update(row).eq('id',it.id).select().single():await sb.from('shopping_items').insert({...row,household_id:S.hh.id}).select().single();
      if(r.error){ toast(errText(r.error)); return null; } const i=S.shop.findIndex(x=>x.id===r.data.id); if(i>=0) S.shop[i]=r.data; else S.shop.push(r.data); return r.data; };
    q('#it-ok').onclick=async()=>{ q('#it-ok').disabled=true; const d=await save(); q('#it-ok').disabled=false; if(!d) return; close(); toast(isEdit?'Salvo':'Está na lista'); shopSheet(); };
    if(isEdit){ q('#it-del').onclick=async()=>{ if(!confirm('Tirar da lista?')) return; await sb.from('shopping_items').delete().eq('id',it.id); S.shop=S.shop.filter(i=>i.id!==it.id); close(); shopSheet(); };
      q('#it-buy').onclick=async()=>{ const d=await save(); if(!d) return; await sb.from('shopping_items').update({bought_on:todayStr(),done:true}).eq('id',d.id); d.bought_on=todayStr(); d.done=true;
        close(); const cat=S.cats.find(c=>c.kind==='despesa'&&/casa|compras/i.test(c.name)&&!/contas/i.test(c.name)); txForm(null,{description:d.name+((+d.qty||1)>1?` (${d.qty})`:''),amount:itemTotal(d)||undefined,category_id:cat?.id||null}); toast('Agora lance o gasto'); }; }
    if(it?.link) q('#it-l').insertAdjacentHTML('afterend',`<a href="${esc(it.link)}" target="_blank" rel="noopener" class="link" style="display:inline-block;margin-top:6px">Abrir a loja</a>`);
  }); }
