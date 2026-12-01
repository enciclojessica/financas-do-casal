/* ---------- contas no cartão ---------- */
async function ensureCardBills(){
  const now=new Date(); if((S.y-now.getFullYear())*12+(S.m-now.getMonth()-1)>1) return;
  const due=S.bills.filter(b=>b.card_id&&b.active).map(b=>{ const [sy,sm]=b.start_month.split('-').map(Number); const idx=(S.y-sy)*12+(S.m-sm); return {b,idx}; }).filter(x=>x.idx>=0&&!(x.b.kind==='parcelada'&&x.idx>=x.b.installments));
  if(!due.length) return;
  const {data:have}=await sb.from('transactions').select('bill_id').in('bill_id',due.map(x=>x.b.id)).eq('bill_month',monthStart());
  const got=new Set((have||[]).map(r=>r.bill_id)); const miss=due.filter(x=>!got.has(x.b.id)); if(!miss.length) return;
  const rows=miss.map(({b,idx})=>{ const c=S.cards.find(k=>k.id===b.card_id); return {household_id:S.hh.id,kind:'despesa',amount:b.amount,description:b.name+(b.kind==='parcelada'?` (${idx+1}/${b.installments})`:''),category_id:b.category_id,paid_by:b.paid_by||S.user.id,bill_id:b.id,bill_month:monthStart(),card_id:b.card_id,payment_method:'Crédito',occurred_on:ymd(S.y,S.m,Math.min(c?.due_day||b.due_day,daysIn(S.y,S.m)))}; });
  await sb.from('transactions').upsert(rows,{onConflict:'bill_id,bill_month',ignoreDuplicates:true});
}
async function loadMonth(){
  const hh=S.hh.id;
  try{ await ensureCardBills(); }catch(e){}
  const h0=new Date(S.y,S.m-6,1); const histStart=ymd(h0.getFullYear(),h0.getMonth()+1,1);
  const [t,p,st,hi,cp]=await Promise.all([
    sb.from('transactions').select('*').eq('household_id',hh).gte('occurred_on',monthStart()).lt('occurred_on',nextMonthStart()).order('occurred_on',{ascending:false}).order('created_at',{ascending:false}),
    sb.from('transactions').select('id,bill_id').eq('household_id',hh).eq('bill_month',monthStart()).not('bill_id','is',null),
    sb.from('settlements').select('*').eq('household_id',hh).eq('month',monthStart()),
    sb.from('transactions').select('amount,kind,occurred_on,category_id,description,bill_id,card_id').eq('household_id',hh).gte('occurred_on',histStart).lt('occurred_on',nextMonthStart()),
    sb.from('card_payments').select('*').eq('household_id',hh).eq('month',monthStart()),
  ]);
  if(t.error) toast(errText(t.error));
  S.tx=t.data||[]; S.billPaid=new Map((p.data||[]).map(r=>[r.bill_id,r.id])); S.settles=st.data||[]; S.hist=hi.data||[]; S.cardPays=cp.data||[];
}
function billForMonth(b){
  const [sy,sm]=b.start_month.split('-').map(Number); const idx=(S.y-sy)*12+(S.m-sm);
  if(idx<0) return null; if(b.kind==='parcelada' && idx>=b.installments) return null; if(!b.active && !S.billPaid.has(b.id)) return null;
  const day=Math.min(b.due_day,daysIn(S.y,S.m)); const due=ymd(S.y,S.m,day);
  let paid=S.billPaid.has(b.id); const t=todayStr();
  let status='pend'; if(paid) status='ok'; else if(due<t) status='late'; else { const diff=(new Date(due)-new Date(t))/864e5; if(diff<=5) status='soon'; }
  if(b.card_id){ paid=true; status='ok'; }
  return { ...b, due, idx, paid, status, label: b.kind==='parcelada'?`parcela ${idx+1} de ${b.installments}`:'' };
}
function billRow(b){ const c=catById(b.category_id); const tag=b.card_id?['','💳 na fatura do '+(S.cards.find(k=>k.id===b.card_id)?.name||'cartão')]:{ok:['ok','paga'],late:['late','atrasada'],soon:['soon','vence logo'],pend:['','a pagar']}[b.status];
  return `<button class="row" ${b.card_id?'data-billedit':'data-bill'}="${b.id}">${dayCell(b.due)}<span class="t"><div>${esc(b.name)}</div><small><span class="pill ${tag[0]}">${tag[1]}</span> ${parts([b.label,c?.name])}</small></span><span class="v">${brl(b.amount)}</span></button>`; }
function billForm(b){
  const isEdit=!!b; let kind=b?.kind||'fixa', card=b?.card_id||'';
  sheet(`<h3>${isEdit?'Editar conta':'Nova conta'}</h3>
    <div class="tabs" id="bk"><button data-k="fixa">Todo mês</button><button data-k="parcelada">Parcelada</button></div>
    <label for="b-name">Nome</label><input id="b-name" placeholder="Ex.: aluguel, internet, geladeira" value="${esc(b?.name||'')}">
    <div class="two"><div><label for="b-amt" id="b-amtlbl">Valor (R$)</label><input id="b-amt" inputmode="decimal" placeholder="0,00" value="${moneyIn(b?.amount)}"></div>
    <div id="b-dayw"><label for="b-day">Vence no dia</label><input id="b-day" type="number" min="1" max="31" value="${b?.due_day||10}"></div></div>
    <div class="two"><div><label for="b-start" id="b-startlbl">Começa em</label><input id="b-start" type="month" value="${(b?.start_month||monthStart()).slice(0,7)}"></div>
    <div id="b-instw"><label for="b-inst">Quantas parcelas</label><input id="b-inst" type="number" min="1" max="120" value="${b?.installments||''}" placeholder="Ex.: 10"></div></div>
    ${S.cards.length?`<label>Como paga</label><div class="chips" id="b-card"><button class="chip" data-k="">Boleto, Pix ou débito</button>${S.cards.map(k=>`<button class="chip" data-k="${k.id}">💳 ${esc(k.name)}</button>`).join('')}</div><small class="muted" id="b-cardhelp"></small><div id="b-whow"><label for="b-who">Quem paga essa compra</label><select id="b-who">${whoOpts(b?.paid_by||S.user.id)}</select></div>`:''}
    <label for="b-cat">Categoria</label><select id="b-cat">${catOpts('despesa',b?.category_id)}</select>
    ${isEdit&&kind==='fixa'?`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="b-active" ${b.active?'checked':''} style="width:auto"> Conta ativa</label>`:''}
    <div class="actions">${isEdit?'<button class="btn del" id="b-del">Apagar</button>':''}<button class="btn" id="b-save">Salvar</button></div>`,
  (el,close)=>{
    const setK=k=>{ kind=k; el.querySelectorAll('#bk button').forEach(x=>x.classList.toggle('on',x.dataset.k===k)); el.querySelector('#b-instw').classList.toggle('hidden',k!=='parcelada'); el.querySelector('#b-amtlbl').textContent=k==='parcelada'?'Valor da parcela (R$)':'Valor (R$)'; el.querySelector('#b-startlbl').textContent=k==='parcelada'?'Primeira parcela em':'Começa em'; };
    el.querySelectorAll('#bk button').forEach(x=>x.onclick=()=>setK(x.dataset.k)); setK(kind);
    const paintCard=()=>{ el.querySelectorAll('#b-card .chip').forEach(x=>x.classList.toggle('on',x.dataset.k===card)); el.querySelector('#b-dayw').classList.toggle('hidden',!!card); el.querySelector('#b-whow')?.classList.toggle('hidden',!card); const h=el.querySelector('#b-cardhelp'); if(h) h.textContent=card?'Cai sozinha na fatura do cartão todo mês. Não precisa marcar como paga.':''; };
    if(el.querySelector('#b-card')){ el.querySelector('#b-card').onclick=e=>{ const x=e.target.closest('.chip'); if(x){ card=x.dataset.k; paintCard(); } }; paintCard(); }
    el.querySelector('#b-save').onclick=async()=>{
      const name=el.querySelector('#b-name').value.trim(), amount=parseMoney(el.querySelector('#b-amt').value), due_day=parseInt(el.querySelector('#b-day').value,10), sm=el.querySelector('#b-start').value;
      if(!name) return toast('Dê um nome à conta'); if(!(amount>0)) return toast('Digite um valor maior que zero'); if(!(due_day>=1&&due_day<=31)) return toast('O dia vai de 1 a 31'); if(!sm) return toast('Escolha o mês de início');
      let installments=null; if(kind==='parcelada'){ installments=parseInt(el.querySelector('#b-inst').value,10); if(!(installments>0)) return toast('Diga quantas parcelas são'); }
      const row={name,amount,due_day:card?(S.cards.find(k=>k.id===card)?.due_day||due_day):due_day,kind,installments,start_month:sm+'-01',category_id:el.querySelector('#b-cat').value||null,card_id:card||null,paid_by:card?el.querySelector('#b-who').value:null};
      const act=el.querySelector('#b-active'); if(act) row.active=act.checked;
      const {error}=isEdit?await sb.from('bills').update(row).eq('id',b.id):await sb.from('bills').insert({...row,household_id:S.hh.id});
      if(error) return toast(errText(error)); close(); toast('Conta salva'); refresh(true);
    };
    if(isEdit) el.querySelector('#b-del').onclick=async()=>{ if(!confirm('Apagar esta conta? Os pagamentos já feitos continuam no extrato.')) return; const {error}=await sb.from('bills').delete().eq('id',b.id); if(error) return toast(errText(error)); close(); toast('Conta apagada'); refresh(true); };
  });
}

/* ---------- limites do cartão ---------- */
const _loadAll=loadAll;
loadAll=async function(){ await _loadAll(); await loadCardOpen(); };
async function loadCardOpen(){
  if(!S.cards.length){ S.cardOpen=[]; S.cardPaysAll=[]; return; }
  const n=new Date(); const m0=ymd(n.getFullYear(),n.getMonth()+1,1);
  const [a,b]=await Promise.all([sb.from('transactions').select('card_id,amount,occurred_on').eq('household_id',S.hh.id).not('card_id','is',null).gte('occurred_on',m0),
    sb.from('card_payments').select('card_id,month').eq('household_id',S.hh.id).gte('month',m0)]);
  S.cardOpen=a.data||[]; S.cardPaysAll=b.data||[];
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
const _fatAction=fatAction;
fatAction=function(id){ _fatAction(id); const f=faturas().find(x=>x.c.id===id); if(!f) return; const info=capInfo(f.c,f.total); if(!info.length) return;
  const amt=document.querySelector('.sheet .amt'); if(amt) amt.insertAdjacentHTML('afterend',`<div class="card" style="margin:8px 0 6px;padding:12px 14px">${info.map(x=>`<div style="font-size:14.5px">${x}</div>`).join('')}${f.c.monthly_cap?barHtml(f.total/f.c.monthly_cap):''}</div>`); };
function cardForm(c){
  const isEdit=!!c;
  sheet(`<h3>${isEdit?'Editar cartão':'Cadastrar cartão'}</h3>
    <label for="k-name">Nome do cartão</label><input id="k-name" placeholder="Ex.: Cartão da sogra" value="${esc(c?.name||'')}">
    <label for="k-holder">De quem é o cartão (se não for de vocês)</label><input id="k-holder" placeholder="Deixe vazio se for de vocês" value="${esc(c?.holder||'')}">
    <div class="two"><div><label for="k-close">Fecha no dia</label><input id="k-close" type="number" min="1" max="31" value="${c?.closing_day||''}"></div><div><label for="k-due">Vence no dia</label><input id="k-due" type="number" min="1" max="31" value="${c?.due_day||''}"></div></div>
    <small class="muted">Compras feitas a partir do dia de fechamento caem na fatura seguinte.</small>
    <div class="two"><div><label for="k-cap">Teto por fatura (R$)</label><input id="k-cap" inputmode="decimal" placeholder="Opcional" value="${moneyIn(c?.monthly_cap)}"></div><div><label for="k-lim">Limite do cartão (R$)</label><input id="k-lim" inputmode="decimal" placeholder="Opcional" value="${moneyIn(c?.credit_limit)}"></div></div>
    <small class="muted">O teto é quanto vocês combinam gastar por mês. O limite é o do banco: o app desconta as parcelas futuras.</small>
    <div class="actions">${isEdit?'<button class="btn del" id="k-del">Apagar</button>':''}<button class="btn" id="k-save">Salvar</button></div>`,
  (el,close)=>{ const q=x=>el.querySelector(x); const mv=id=>{ const v=q(id).value.trim(); if(!v) return null; const n=parseMoney(v); return n>0?n:NaN; };
    q('#k-save').onclick=async()=>{ const name=q('#k-name').value.trim(), cd=parseInt(q('#k-close').value,10), dd=parseInt(q('#k-due').value,10), cap=mv('#k-cap'), lim=mv('#k-lim');
      if(!name) return toast('Dê um nome ao cartão'); if(!(cd>=1&&cd<=31)||!(dd>=1&&dd<=31)) return toast('Os dias vão de 1 a 31'); if(Number.isNaN(cap)||Number.isNaN(lim)) return toast('Digite valores maiores que zero');
      const row={name,holder:q('#k-holder').value.trim()||null,closing_day:cd,due_day:dd,monthly_cap:cap,credit_limit:lim};
      const {error}=isEdit?await sb.from('cards').update(row).eq('id',c.id):await sb.from('cards').insert({...row,household_id:S.hh.id});
      if(error) return toast(errText(error)); close(); toast('Cartão salvo'); refresh(true); };
    if(isEdit) q('#k-del').onclick=async()=>{ if(!confirm('Apagar o cartão? As compras feitas nele continuam no extrato.')) return; const {error}=await sb.from('cards').delete().eq('id',c.id); if(error) return toast(errText(error)); close(); refresh(true); };
  });
}
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-w]'); if(!b||!document.querySelector('#x-wal')) return;
  setTimeout(()=>{ const on=document.querySelector('#x-wal .chip.on'); const w=document.querySelector('#x-instw'); if(!w) return; let box=w.querySelector('.capinfo');
    if(!on||!on.dataset.w.startsWith('card:')){ box?.remove(); return; }
    const c=cardById(on.dataset.w.slice(5)); if(!c) return; const f=faturas().find(x=>x.c.id===c.id); const info=capInfo(c,f?f.total:0);
    if(!box){ box=document.createElement('div'); box.className='capinfo msg'; box.style.cssText='background:var(--soft);color:var(--ink);margin-top:10px'; w.appendChild(box); }
    box.innerHTML=info.length?info.map(x=>`<div>${x}</div>`).join(''):'Dica: em Contas, edite o cartão para definir um teto por fatura e o limite.'; },0); });
