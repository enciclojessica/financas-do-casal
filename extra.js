/* ---------- cartões e faturas ---------- */
const cardById = id => S.cards.find(c=>c.id===id);
function addMonths(y,m,k){ const d=new Date(y,m-1+k,1); return [d.getFullYear(),d.getMonth()+1]; }
// data de vencimento da fatura em que cai a parcela k (0 = primeira) de uma compra feita em `buy`
function cardDue(card,buy,k=0){
  const [y,m,d]=buy.split('-').map(Number);
  let [cy,cm]=d>=card.closing_day?addMonths(y,m,1):[y,m];
  if(card.due_day<=card.closing_day) [cy,cm]=addMonths(cy,cm,1);
  const [dy,dm]=addMonths(cy,cm,k);
  return ymd(dy,dm,Math.min(card.due_day,daysIn(dy,dm)));
}
function payLabel(t){
  if(t.card_id){ const c=cardById(t.card_id); return `💳 ${t.inst_total>1?`parcela ${t.inst_n}/${t.inst_total}`:(c?c.name:'cartão')}`; }
  return WALS[t.wallet]||t.payment_method;
}
function faturas(){
  return S.cards.map(c=>{ const tx=S.tx.filter(t=>t.card_id===c.id); const total=tx.reduce((a,t)=>a+ +t.amount,0);
    const due=ymd(S.y,S.m,Math.min(c.due_day,daysIn(S.y,S.m))); const paid=S.cardPays.find(p=>p.card_id===c.id);
    return {c,tx,total,due,paid}; }).filter(f=>f.total>0||f.c.active);
}
function fatRow(f){ const t=todayStr(); const st=f.paid?['ok','paga']:!f.total?['','sem compras']:f.due<t?['late','atrasada']:((new Date(f.due)-new Date(t))/864e5<=5?['soon','vence logo']:['','a pagar']);
  return `<button class="row" data-fat="${f.c.id}">${dayCell(f.due)}<span class="t"><div>💳 ${esc(f.c.name)}</div><small><span class="pill ${st[0]}">${st[1]}</span> ${f.tx.length} compra${f.tx.length===1?'':'s'}${f.c.holder?`, pagar à ${esc(f.c.holder)}`:''}</small></span><span class="v">${brl(f.total)}</span></button>`; }
function fatAction(id){
  const f=faturas().find(x=>x.c.id===id); if(!f) return;
  sheet(`<h3>💳 ${esc(f.c.name)}</h3><p class="muted" style="margin:0 0 6px">Fatura de ${MONTHS[S.m-1]}, vence em ${fmtDate(f.due)}. Fecha todo dia ${f.c.closing_day}.</p>
    <div class="amt" style="font-size:30px;font-weight:800;margin:6px 0">${brl(f.total)}</div>
    ${f.tx.length?f.tx.map(txRow).join(''):'<p class="empty">Nenhuma compra nesta fatura.</p>'}
    ${f.paid?`<div class="msg ok">Paga em ${fmtDate(f.paid.paid_on)}${f.c.holder?` à ${esc(f.c.holder)}`:''}.</div>`:''}
    <div class="actions"><button class="btn sec" id="f-edit">Editar cartão</button>${f.total?(f.paid?'<button class="btn del" id="f-undo">Desfazer</button>':`<button class="btn" id="f-pay">${f.c.holder?'Paguei à '+esc(f.c.holder):'Marcar como paga'}</button>`):''}</div>`,
  (el,close)=>{ const q=x=>el.querySelector(x);
    el.querySelectorAll('[data-tx]').forEach(b=>b.onclick=()=>{ close(); txForm(S.tx.find(t=>t.id===b.dataset.tx)); });
    q('#f-edit').onclick=()=>{ close(); cardForm(f.c); };
    if(q('#f-pay')) q('#f-pay').onclick=async()=>{ const {error}=await sb.from('card_payments').insert({household_id:S.hh.id,card_id:f.c.id,month:monthStart(),paid_on:todayStr(),paid_by:S.user.id}); if(error) return toast(errText(error)); close(); toast('Fatura marcada como paga'); refresh(); };
    if(q('#f-undo')) q('#f-undo').onclick=async()=>{ const {error}=await sb.from('card_payments').delete().eq('id',f.paid.id); if(error) return toast(errText(error)); close(); refresh(); };
  });
}
function cardForm(c){
  const isEdit=!!c;
  sheet(`<h3>${isEdit?'Editar cartão':'Cadastrar cartão'}</h3>
    <label for="k-name">Nome do cartão</label><input id="k-name" placeholder="Ex.: Cartão da sogra" value="${esc(c?.name||'')}">
    <label for="k-holder">De quem é o cartão (se não for de vocês)</label><input id="k-holder" placeholder="Deixe vazio se for de vocês" value="${esc(c?.holder||'')}">
    <div class="two"><div><label for="k-close">Fecha no dia</label><input id="k-close" type="number" min="1" max="31" value="${c?.closing_day||''}"></div><div><label for="k-due">Vence no dia</label><input id="k-due" type="number" min="1" max="31" value="${c?.due_day||''}"></div></div>
    <small class="muted">Compras feitas a partir do dia de fechamento caem na fatura seguinte.</small>
    <div class="actions">${isEdit?'<button class="btn del" id="k-del">Apagar</button>':''}<button class="btn" id="k-save">Salvar</button></div>`,
  (el,close)=>{ const q=x=>el.querySelector(x);
    q('#k-save').onclick=async()=>{ const name=q('#k-name').value.trim(), cd=parseInt(q('#k-close').value,10), dd=parseInt(q('#k-due').value,10);
      if(!name) return toast('Dê um nome ao cartão'); if(!(cd>=1&&cd<=31)||!(dd>=1&&dd<=31)) return toast('Os dias vão de 1 a 31');
      const row={name,holder:q('#k-holder').value.trim()||null,closing_day:cd,due_day:dd};
      const {error}=isEdit?await sb.from('cards').update(row).eq('id',c.id):await sb.from('cards').insert({...row,household_id:S.hh.id});
      if(error) return toast(errText(error)); close(); toast('Cartão salvo'); refresh(true); };
    if(isEdit) q('#k-del').onclick=async()=>{ if(!confirm('Apagar o cartão? As compras feitas nele continuam no extrato.')) return; const {error}=await sb.from('cards').delete().eq('id',c.id); if(error) return toast(errText(error)); close(); refresh(true); };
  });
}

/* ---------- lista de compras ---------- */
function shopCard(){ const open=S.shop.filter(i=>!i.done).length, done=S.shop.filter(i=>i.done).length;
  return `<div class="card" data-shop="1" role="button" tabindex="0"><h3>🛒 Lista de compras <small class="muted" style="font-weight:500;font-size:14px">${S.shop.length?`${open} pra pegar${done?`, ${done} no carrinho`:''}`:'vazia'}</small></h3><small class="muted">${S.shop.length?esc(S.shop.filter(i=>!i.done).slice(0,4).map(i=>i.name).join(', ')):'Anote o que falta em casa. As duas veem a mesma lista.'}</small></div>`; }
function shopSheet(){
  const draw=el=>{ el.querySelector('#sh-list').innerHTML=S.shop.length?S.shop.map(i=>`<div class="split"><button class="chip ${i.done?'on':''}" data-tg="${i.id}" aria-label="Marcar">${i.done?'✓':' '}</button><div class="t" style="${i.done?'text-decoration:line-through;color:var(--muted)':''}">${esc(i.name)}</div><button class="textbtn" data-rm="${i.id}" aria-label="Tirar da lista">✕</button></div>`).join(''):'<p class="empty">Nada na lista.</p>';
    el.querySelector('#sh-done').classList.toggle('hidden',!S.shop.some(i=>i.done)); };
  sheet(`<h3>Lista de compras</h3>
    <div style="display:flex;gap:8px"><input id="sh-in" placeholder="Ex.: leite, café, detergente" enterkeyhint="done"><button class="btn sm" id="sh-add">Pôr</button></div>
    <div id="sh-list" style="margin-top:8px"></div>
    <div class="actions"><button class="btn" id="sh-done">Terminei as compras</button></div>`,
  (el,close)=>{ const q=x=>el.querySelector(x); draw(el);
    const add=async()=>{ const names=q('#sh-in').value.split(',').map(x=>x.trim()).filter(Boolean); if(!names.length) return;
      const {data,error}=await sb.from('shopping_items').insert(names.map(name=>({household_id:S.hh.id,name}))).select(); if(error) return toast(errText(error));
      S.shop.push(...data); q('#sh-in').value=''; draw(el); q('#sh-in').focus(); };
    q('#sh-add').onclick=add; q('#sh-in').onkeydown=e=>{ if(e.key==='Enter') add(); };
    q('#sh-list').onclick=async e=>{ const tg=e.target.closest('[data-tg]'), rm=e.target.closest('[data-rm]');
      if(tg){ const it=S.shop.find(i=>i.id===tg.dataset.tg); it.done=!it.done; draw(el); await sb.from('shopping_items').update({done:it.done}).eq('id',it.id); }
      if(rm){ S.shop=S.shop.filter(i=>i.id!==rm.dataset.rm); draw(el); await sb.from('shopping_items').delete().eq('id',rm.dataset.rm); } };
    q('#sh-done').onclick=async()=>{ const got=S.shop.filter(i=>i.done); await sb.from('shopping_items').delete().in('id',got.map(i=>i.id)); S.shop=S.shop.filter(i=>!i.done);
      close(); const mk=S.cats.find(c=>c.kind==='despesa'&&/mercad/i.test(c.name));
      txForm(null,{category_id:mk?.id||null,description:('Mercado: '+got.map(i=>i.name).join(', ')).slice(0,120)}); };
  });
}

/* ---------- vontades ---------- */
const DAY=864e5;
function wishesHtml(){
  const open=S.wishes.filter(w=>!w.decision), gaveUp=S.wishes.filter(w=>w.decision==='desistiu').reduce((a,w)=>a+(+w.price||0),0);
  return `<section><h2>Vontades <small>espera de 30 dias</small></h2>
    ${open.length?open.map(w=>{ const left=Math.ceil(30-(Date.now()-new Date(w.created_at))/DAY);
      return `<div class="split">${avatar(w.created_by,32)}<div class="t"><b>${esc(w.name)}</b><small>${w.price?brl(w.price)+'. ':''}${left>0?`Faltam ${left} dia${left===1?'':'s'} para decidir.`:'Já passaram 30 dias. Ainda querem?'}</small></div>${left>0?`<button class="textbtn" data-wdel="${w.id}" aria-label="Apagar">✕</button>`:`<div style="display:flex;gap:6px"><button class="btn sm" data-wbuy="${w.id}">Comprar</button><button class="btn sm sec" data-wno="${w.id}">Desistir</button></div>`}</div>`; }).join(''):'<p class="empty">Quando bater vontade de comprar algo que não é essencial, anote aqui. Se depois de 30 dias ainda quiserem, compram.</p>'}
    ${gaveUp?`<p class="muted" style="font-size:14px;margin:8px 0 0">Desistindo das vontades, vocês já deixaram de gastar <b class="in">${brl(gaveUp)}</b>.</p>`:''}
    <button class="btn sec loanbtn" data-wnew="1">Anotar vontade</button></section>`;
}
function wishForm(){
  sheet(`<h3>Anotar vontade</h3><label for="w-n">O que é</label><input id="w-n" placeholder="Ex.: fone novo">
    <label for="w-p">Quanto custa (R$)</label><input id="w-p" inputmode="decimal" placeholder="Opcional">
    <div class="actions"><button class="btn" id="w-s">Anotar</button></div>`,
  (el,close)=>{ setTimeout(()=>el.querySelector('#w-n').focus(),100);
    el.querySelector('#w-s').onclick=async()=>{ const name=el.querySelector('#w-n').value.trim(); if(!name) return toast('Diga o que é');
      const p=parseMoney(el.querySelector('#w-p').value); const {error}=await sb.from('wishes').insert({household_id:S.hh.id,name,price:p>0?p:null}); if(error) return toast(errText(error)); close(); toast('Anotado. Daqui a 30 dias vocês decidem.'); refresh(true); };
  });
}

/* ---------- retrospectiva ---------- */
function monthStats(y,m){
  const p=ymd(y,m,1).slice(0,7); const tx=S.hist.filter(t=>t.occurred_on.startsWith(p));
  const rec=tx.filter(t=>t.kind==='receita').reduce((a,t)=>a+ +t.amount,0), des=tx.filter(t=>t.kind==='despesa').reduce((a,t)=>a+ +t.amount,0);
  const byCat=new Map(); tx.filter(t=>t.kind==='despesa').forEach(t=>byCat.set(t.category_id||'',(byCat.get(t.category_id||'')||0)+ +t.amount));
  const big=tx.filter(t=>t.kind==='despesa').sort((a,b)=>b.amount-a.amount)[0];
  const saved=S.entries.filter(e=>e.occurred_on.startsWith(p)).reduce((a,e)=>a+ +e.amount,0);
  return {rec,des,byCat,big,saved,n:tx.length};
}
function retroCard(){
  const now=new Date(); if(!(S.y===now.getFullYear()&&S.m===now.getMonth()+1&&now.getDate()<=10)) return '';
  const [py,pm]=addMonths(S.y,S.m,-1); if(!monthStats(py,pm).n) return '';
  return `<div class="card" data-retro="1" role="button" tabindex="0" style="background:var(--acc2)"><h3 style="color:var(--acc2ink)">Como foi ${MONTHS[pm-1]}</h3><small style="color:var(--acc2ink)">A retrospectiva do mês está pronta. Toque para ver.</small></div>`;
}
function retroSheet(){
  const [py,pm]=addMonths(S.y,S.m,-1), [qy,qm]=addMonths(S.y,S.m,-2); const a=monthStats(py,pm), b=monthStats(qy,qm);
  const cn=id=>{ const c=catById(id); return c?`${esc(c.icon)} ${esc(c.name)}`:'📦 Sem categoria'; };
  const top=[...a.byCat].sort((x,y)=>y[1]-x[1]).slice(0,3);
  const grew=[...a.byCat].map(([k,v])=>[k,v-(b.byCat.get(k)||0)]).sort((x,y)=>y[1]-x[1])[0];
  const fell=[...b.byCat].map(([k,v])=>[k,(a.byCat.get(k)||0)-v]).sort((x,y)=>x[1]-y[1])[0];
  const sob=a.rec-a.des, diff=b.des?Math.round((a.des-b.des)/b.des*100):null;
  sheet(`<h3>Como foi ${MONTHS[pm-1]}</h3>
    <div class="hero" style="margin-top:8px"><p class="lbl">${sob<0?'Faltou':'Sobrou'}</p><p class="big">${brl(Math.abs(sob))}</p><div class="flow"><div><span>Entrou</span><b class="in">${brl(a.rec)}</b></div><div><span>Saiu</span><b class="out">${brl(a.des)}</b></div></div></div>
    ${diff!==null?`<p style="margin:14px 0 0">Gastaram ${diff===0?'o mesmo que':diff<0?`<b class="in">${-diff}% a menos</b> que`:`<b class="out">${diff}% a mais</b> que`} em ${MONTHS[qm-1]}.</p>`:''}
    <section style="margin-top:18px"><h2>Onde mais foi dinheiro</h2>${top.map(([k,v])=>`<div class="spaced" style="padding:6px 0"><span>${cn(k)}</span><b>${brl(v)}</b></div>`).join('')}</section>
    ${grew&&grew[1]>1&&b.n?`<p style="margin:14px 0 0">O que mais cresceu: ${cn(grew[0])}, ${brl(grew[1])} a mais.</p>`:''}
    ${fell&&fell[1]<-1?`<p style="margin:6px 0 0">Maior economia: ${cn(fell[0])}, ${brl(-fell[1])} a menos.</p>`:''}
    ${a.big?`<p style="margin:6px 0 0">Maior gasto: ${esc(a.big.description||catById(a.big.category_id)?.name||'sem descrição')}, ${brl(a.big.amount)}.</p>`:''}
    ${a.saved>0?`<p style="margin:6px 0 0">Guardaram <b class="in">${brl(a.saved)}</b> nas caixinhas.</p>`:''}
    <div class="actions"><button class="btn sec" id="r-ok">Fechar</button></div>`,
  (el,close)=>{ el.querySelector('#r-ok').onclick=close; });
}

/* ---------- assinaturas ---------- */
function ignSubs(){ try{ return JSON.parse(localStorage.getItem('ign_subs')||'[]'); }catch{ return []; } }
function subscriptions(){
  const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,'').trim();
  const lim=addMonths(S.y,S.m,-3); const from=ymd(lim[0],lim[1],1); const g=new Map();
  S.hist.filter(t=>t.kind==='despesa'&&!t.bill_id&&!t.card_id&&t.occurred_on>=from&&norm(t.description)).forEach(t=>{ const k=norm(t.description); if(!g.has(k)) g.set(k,[]); g.get(k).push(t); });
  const ign=ignSubs(), billNames=S.bills.map(b=>norm(b.name));
  return [...g].map(([k,l])=>{ const months=new Set(l.map(t=>t.occurred_on.slice(0,7))); const am=l.map(t=>+t.amount); const mn=Math.min(...am), mx=Math.max(...am);
    return {k,l,months:months.size,amount:am[am.length-1],last:l.map(t=>t.occurred_on).sort().pop(),ok:months.size>=2&&mx<=mn*1.15}; })
    .filter(x=>x.ok&&!ign.includes(x.k)&&!billNames.includes(x.k));
}
function subsHtml(){ const s=subscriptions(); if(!s.length) return '';
  return `<section><h2>Parece assinatura</h2><p class="muted" style="font-size:14px;margin:0 0 4px">Gastos que se repetem todo mês. Ainda usam?</p>
  ${s.map(x=>`<div class="split"><div class="t"><b>${esc(x.l[0].description)}</b><small>${brl(x.amount)} por mês, apareceu em ${x.months} meses</small></div><div style="display:flex;gap:6px"><button class="btn sm sec" data-subfix="${esc(x.k)}">Virar conta</button><button class="btn sm sec" data-subign="${esc(x.k)}">Ignorar</button></div></div>`).join('')}</section>`; }

/* ---------- meta da caixinha ---------- */
function goalPlan(g){
  if(!g.deadline) return ''; const falta=g.target-goalSaved(g.id); if(falta<=0) return '';
  const now=new Date(); const [dy,dm]=g.deadline.split('-').map(Number); const n=(dy-now.getFullYear())*12+(dm-(now.getMonth()+1));
  if(n<=0) return ` O prazo passou e faltam ${brl(falta)}.`;
  const need=falta/n, p=pace(g);
  return p>=need?' Isso é antes do prazo.':` Para chegar até ${MONTHS[dm-1]} de ${dy}, precisam guardar ${brl(need)} por mês${p>0?`, ${brl(need-p)} a mais que hoje`:''}.`;
}

/* ---------- avisos ---------- */
const VAPID='BBA_FjqKJh34n04Zj3p-aGzxVbNDlVJpSS7OgaOPN699bLcW0_nN6qjCzN51_d0r1DHSljJSQn5e6ztL9IQvGbQ';
const b64u=s=>{ const p='='.repeat((4-s.length%4)%4); const r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from([...r].map(c=>c.charCodeAt(0))); };
async function enablePush(){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)) return toast(/iPhone|iPad/.test(navigator.userAgent)?'No iPhone, adicione o app à tela de início e abra por lá':'Este navegador não recebe avisos');
  const perm=await Notification.requestPermission(); if(perm!=='granted') return toast('Os avisos foram bloqueados no celular');
  const reg=await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
  const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(VAPID)}); const j=sub.toJSON();
  const {error}=await sb.from('push_subs').upsert({user_id:S.user.id,household_id:S.hh.id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth},{onConflict:'endpoint'});
  if(error) return toast(errText(error));
  await sb.rpc('test_push'); toast('Avisos ligados neste celular');
}
function avisosHtml(){ const me=S.members.find(m=>m.user_id===S.user.id)||{};
  return `<section><h2>Avisos no celular</h2>
    <button class="btn sm sec" id="s-push">Ligar avisos neste celular</button>
    <label>Me avisar quando a outra lançar</label><div class="chips" id="s-notify">${[['todos','Tudo'],['combinado','Só acima do combinado'],['nada','Nada']].map(([k,l])=>`<button class="chip ${(me.notify||'todos')===k?'on':''}" data-n="${k}">${l}</button>`).join('')}</div>
    <label for="s-alert">Combinado: avisar a outra quando um gasto passar de (R$)</label><input id="s-alert" inputmode="decimal" placeholder="Ex.: 300,00" value="${moneyIn(S.hh.alert_over)}">
    <small class="muted">Contas e faturas vencendo também avisam, de manhã. No iPhone, os avisos só funcionam com o app adicionado à tela de início.</small></section>`; }
function bindAvisos(el){
  el.querySelector('#s-push').onclick=()=>enablePush().catch(e=>toast(errText(e)));
  el.querySelector('#s-notify').onclick=async e=>{ const b=e.target.closest('.chip'); if(!b) return; el.querySelectorAll('#s-notify .chip').forEach(x=>x.classList.toggle('on',x===b));
    const {error}=await sb.from('members').update({notify:b.dataset.n}).eq('household_id',S.hh.id).eq('user_id',S.user.id); if(error) toast(errText(error)); else { const me=S.members.find(m=>m.user_id===S.user.id); if(me) me.notify=b.dataset.n; } };
  el.querySelector('#s-alert').onchange=async e=>{ const v=e.target.value.trim()?parseMoney(e.target.value):null; if(v!==null&&!(v>0)) return toast('Digite um valor maior que zero');
    const {error}=await sb.from('households').update({alert_over:v}).eq('id',S.hh.id); if(error) return toast(errText(error)); S.hh.alert_over=v; toast('Combinado salvo'); };
}

/* ---------- nota fiscal ---------- */
function loadJsQR(){ return window.jsQR?Promise.resolve():new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; s.onload=res; s.onerror=()=>rej(new Error('Não consegui abrir o leitor')); document.head.appendChild(s); }); }
function scanNota(){
  let stream=null, stop=false;
  const closeAll=()=>{ stop=true; stream?.getTracks().forEach(t=>t.stop()); };
  sheet(`<h3>Ler nota fiscal</h3><p class="muted" style="margin:0 0 10px">Aponte a câmera para o QR code no fim da nota.</p>
    <video id="qr-v" playsinline muted style="width:100%;border-radius:16px;background:#000;aspect-ratio:1;object-fit:cover"></video>
    <p id="qr-st" class="muted" style="font-size:14px"></p>
    <div class="actions"><button class="btn sec" id="qr-x">Cancelar e lançar à mão</button></div>`,
  async(el,close)=>{ const q=x=>el.querySelector(x); const done=pre=>{ closeAll(); close(); txForm(null,pre); };
    q('#qr-x').onclick=()=>done({});
    const bg=document.querySelector('.sheet-bg'); bg.addEventListener('click',e=>{ if(e.target===bg) closeAll(); });
    try{ await loadJsQR(); stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}); }catch(e){ q('#qr-st').textContent='Não consegui abrir a câmera. Verifique a permissão do navegador.'; return; }
    const v=q('#qr-v'); v.srcObject=stream; await v.play(); const c=document.createElement('canvas'), ctx=c.getContext('2d',{willReadFrequently:true});
    const tick=async()=>{ if(stop) return; if(v.videoWidth){ c.width=v.videoWidth; c.height=v.videoHeight; ctx.drawImage(v,0,0); const img=ctx.getImageData(0,0,c.width,c.height); const r=jsQR(img.data,img.width,img.height,{inversionAttempts:'dontInvert'});
        if(r&&/^https?:\/\//.test(r.data)){ stop=true; q('#qr-st').textContent='Nota encontrada. Consultando a SEFAZ…';
          const {data,error}=await sb.functions.invoke('nfce',{body:{url:r.data}});
          if(error||!data?.total){ let m='Não consegui ler o valor da nota. Preencha à mão.'; try{ const b=await error?.context?.json(); if(b?.error) m=b.error+' Preencha à mão.'; }catch{} toast(m); return done({}); }
          const mk=S.cats.find(c=>c.kind==='despesa'&&/mercad/i.test(c.name));
          return done({amount:data.total,description:data.store?data.store.slice(0,80):'',occurred_on:data.date||undefined,category_id:mk?.id||null}); } }
      requestAnimationFrame(tick); };
    tick();
  });
}
