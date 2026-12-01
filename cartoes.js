/* ---------- cartões e faturas ---------- */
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
function cardUsed(c){
  const paid=new Set((S.cardPaysAll||[]).filter(p=>p.card_id===c.id).map(p=>p.month.slice(0,7)));
  let tot=(S.cardOpen||[]).filter(t=>t.card_id===c.id&&!paid.has(t.occurred_on.slice(0,7))).reduce((a,t)=>a+ +t.amount,0);
  const n=new Date();
  S.bills.filter(b=>b.card_id===c.id&&b.active&&b.kind==='parcelada').forEach(b=>{ const [sy,sm]=b.start_month.split('-').map(Number); const idx=(n.getFullYear()-sy)*12+(n.getMonth()+1-sm); const left=b.installments-Math.max(idx+1,0); if(left>0) tot+=left*b.amount; });
  return tot;
}
function capInfo(c,total){ const cap=+c.monthly_cap||0, lim=+c.credit_limit||0; const out=[];
  if(cap) out.push(total>cap?`Passou ${brl(total-cap)} do teto de ${brl(cap)}`:`Ainda cabe ${brl(cap-total)} no teto de ${brl(cap)}`);
  if(lim){ const u=cardUsed(c); out.push(u>lim?`Limite estourado em ${brl(u-lim)}`:`Limite disponível: ${brl(lim-u)} de ${brl(lim)}`); }
  return out; }
function fatRow(f){ const t=todayStr(); const cap=+f.c.monthly_cap||0, p=cap?f.total/cap:0;
  const st=f.paid?['ok','paga']:!f.total?['','sem compras']:f.due<t?['late','atrasada']:cap&&p>1?['late','passou do teto']:cap&&p>=.8?['soon',Math.round(p*100)+'% do teto']:((new Date(f.due)-new Date(t))/864e5<=5?['soon','vence logo']:['','a pagar']);
  return `<button class="row" data-fat="${f.c.id}">${dayCell(f.due)}<span class="t"><div>💳 ${esc(f.c.name)}</div><small><span class="pill ${st[0]}">${st[1]}</span> ${f.tx.length} compra${f.tx.length===1?'':'s'}${f.c.holder?`, pagar à ${esc(f.c.holder)}`:''}</small>${cap?barHtml(p):''}</span><span class="v">${brl(f.total)}${cap?`<small class="muted" style="display:block;font-weight:500;font-size:12.5px">de ${brl(cap)}</small>`:''}</span></button>`; }
function fatAction(id){
  const f=faturas().find(x=>x.c.id===id); if(!f) return; const info=capInfo(f.c,f.total);
  sheet(`<h3>💳 ${esc(f.c.name)}</h3><p class="muted" style="margin:0 0 6px">Fatura de ${MONTHS[S.m-1]}, vence em ${fmtDate(f.due)}. Fecha todo dia ${f.c.closing_day}.</p>
    <div class="amt" style="font-size:30px;font-weight:800;margin:6px 0">${brl(f.total)}</div>${info.length?`<div class="card" style="margin:8px 0 6px;padding:12px 14px">${info.map(x=>`<div style="font-size:14.5px">${x}</div>`).join('')}${f.c.monthly_cap?barHtml(f.total/f.c.monthly_cap):''}</div>`:''}
    ${f.tx.length?f.tx.map(txRow).join(''):'<p class="empty">Nenhuma compra nesta fatura.</p>'}
    ${f.paid?`<div class="msg ok">Paga em ${fmtDate(f.paid.paid_on)}${f.c.holder?` à ${esc(f.c.holder)}`:''}.</div>`:''}
    ${f.c.pix_key?`<div class="card" style="padding:12px 14px"><div class="spaced"><span><small class="muted">Pix${f.c.holder?' de '+esc(f.c.holder):''}</small><br><b style="filter:none">${esc(f.c.pix_key)}</b></span><button class="btn sm" id="f-pix">Copiar</button></div></div>`:''}<div class="actions"><button class="btn sec" id="f-edit">Editar cartão</button>${f.total?(f.paid?'<button class="btn del" id="f-undo">Desfazer</button>':`<button class="btn" id="f-pay">${f.c.holder?'Paguei à '+esc(f.c.holder):'Marcar como paga'}</button>`):''}</div><section style="margin-top:18px"><h2>Pagamentos anteriores</h2><div id="f-hist"><p class="empty">Carregando…</p></div></section>`,
  (el,close)=>{ const q=x=>el.querySelector(x);
    el.querySelectorAll('[data-tx]').forEach(b=>b.onclick=()=>{ close(); txForm(S.tx.find(t=>t.id===b.dataset.tx)); });
    q('#f-edit').onclick=()=>{ close(); cardForm(f.c); };
    if(q('#f-pay')) q('#f-pay').onclick=async()=>{ const {error}=await sb.from('card_payments').insert({household_id:S.hh.id,card_id:f.c.id,month:monthStart(),paid_on:todayStr(),paid_by:S.user.id,amount:f.total}); if(error) return toast(errText(error)); $('#sheet-root').innerHTML=''; toast('Fatura marcada como paga'); refresh(true); };
    if(q('#f-undo')) q('#f-undo').onclick=async()=>{ const {error}=await sb.from('card_payments').delete().eq('id',f.paid.id); if(error) return toast(errText(error)); close(); refresh(); };
    q('#f-pix')?.addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText(f.c.pix_key); toast('Pix copiado'); }catch{ toast('Não consegui copiar'); } });
    sb.from('card_payments').select('*').eq('card_id',f.c.id).order('month',{ascending:false}).limit(12).then(({data})=>{ const h=el.querySelector('#f-hist'); if(h) h.innerHTML=(data||[]).length?data.map(p=>`<div class="spaced" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>Fatura de ${MONTHS[+p.month.slice(5,7)-1]}<br><small class="muted">paga em ${fmtDate(p.paid_on)}${p.paid_by?' por '+esc(memberName(p.paid_by)):''}</small></span><b>${p.amount?brl(p.amount):''}</b></div>`).join(''):'<p class="empty">Nenhum pagamento registrado ainda.</p>'; });
  });
}
function cardForm(c){
  const isEdit=!!c;
  sheet(`<h3>${isEdit?'Editar cartão':'Cadastrar cartão'}</h3>
    <label for="k-name">Nome do cartão</label><input id="k-name" placeholder="Ex.: Cartão da sogra" value="${esc(c?.name||'')}">
    <label for="k-holder">De quem é o cartão (se não for de vocês)</label><input id="k-holder" placeholder="Deixe vazio se for de vocês" value="${esc(c?.holder||'')}">
    <div class="two"><div><label for="k-close">Fecha no dia</label><input id="k-close" type="number" min="1" max="31" value="${c?.closing_day||''}"></div><div><label for="k-due">Vence no dia</label><input id="k-due" type="number" min="1" max="31" value="${c?.due_day||''}"></div></div>
    <small class="muted">Compras feitas a partir do dia de fechamento caem na fatura seguinte.</small>
    <div class="two"><div><label for="k-cap">Teto por fatura (R$)</label><input id="k-cap" inputmode="decimal" placeholder="Opcional" value="${moneyIn(c?.monthly_cap)}"></div><div><label for="k-lim">Limite do cartão (R$)</label><input id="k-lim" inputmode="decimal" placeholder="Opcional" value="${moneyIn(c?.credit_limit)}"></div></div><label for="k-pix">Chave Pix de quem recebe a fatura</label><input id="k-pix" placeholder="Opcional: CPF, celular ou e-mail" value="${esc(c?.pix_key||'')}">
    <small class="muted">O teto é quanto vocês combinam gastar por mês. O limite é o do banco: o app desconta as parcelas futuras.</small>
    <div class="actions">${isEdit?'<button class="btn del" id="k-del">Apagar</button>':''}<button class="btn" id="k-save">Salvar</button></div>`,
  (el,close)=>{ const q=x=>el.querySelector(x); const mv=id=>{ const v=q(id).value.trim(); if(!v) return null; const n=parseMoney(v); return n>0?n:NaN; };
    const saveCard=async()=>{ const name=q('#k-name').value.trim(), cd=parseInt(q('#k-close').value,10), dd=parseInt(q('#k-due').value,10), cap=mv('#k-cap'), lim=mv('#k-lim');
      if(!name) return toast('Dê um nome ao cartão'); if(!(cd>=1&&cd<=31)||!(dd>=1&&dd<=31)) return toast('Os dias vão de 1 a 31'); if(Number.isNaN(cap)||Number.isNaN(lim)) return toast('Digite valores maiores que zero');
      const row={name,holder:q('#k-holder').value.trim()||null,closing_day:cd,due_day:dd,monthly_cap:cap,credit_limit:lim};
      const {error}=isEdit?await sb.from('cards').update(row).eq('id',c.id):await sb.from('cards').insert({...row,household_id:S.hh.id});
      if(error) return toast(errText(error)); close(); toast('Cartão salvo'); refresh(true); };
    // a chave Pix é gravada depois do cartão
    q('#k-save').onclick=async()=>{ const pix=q('#k-pix').value.trim()||null; const id=c?.id; await saveCard(); if(id) await sb.from('cards').update({pix_key:pix}).eq('id',id); else { const {data}=await sb.from('cards').select('id').eq('household_id',S.hh.id).order('created_at',{ascending:false}).limit(1); if(data?.[0]) await sb.from('cards').update({pix_key:pix}).eq('id',data[0].id); } refresh(true); };
    if(isEdit) q('#k-del').onclick=async()=>{ if(!confirm('Apagar o cartão? As compras feitas nele continuam no extrato.')) return; const {error}=await sb.from('cards').delete().eq('id',c.id); if(error) return toast(errText(error)); close(); refresh(true); };
  });
}
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-w]'); if(!b||!document.querySelector('#x-wal')) return;
  setTimeout(()=>{ const on=document.querySelector('#x-wal .chip.on'); const w=document.querySelector('#x-instw'); if(!w) return; let box=w.querySelector('.capinfo');
    if(!on||!on.dataset.w.startsWith('card:')){ box?.remove(); return; }
    const c=cardById(on.dataset.w.slice(5)); if(!c) return; const f=faturas().find(x=>x.c.id===c.id); const info=capInfo(c,f?f.total:0);
    if(!box){ box=document.createElement('div'); box.className='capinfo msg'; box.style.cssText='background:var(--soft);color:var(--ink);margin-top:10px'; w.appendChild(box); }
    box.innerHTML=info.length?info.map(x=>`<div>${x}</div>`).join(''):'Dica: em Contas, edite o cartão para definir um teto por fatura e o limite.'; },0); });

/* ---------- compras no cartão que vão para a próxima fatura ---------- */
const aheadLabel=t=>{ const m=+t.occurred_on.slice(5,7); return `💳 vai na fatura de ${MONTHS[m-1]}`; };
function aheadRows(list){ return list.map(t=>txRow(t).replace(/<\/small>/,`</small><div style="margin-top:5px"><span class="pill soon">${aheadLabel(t)}</span></div>`)).join(''); }
