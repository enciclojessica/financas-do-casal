/* ---------- meta da caixinha ---------- */
function goalPlan(g){
  if(!g.deadline) return ''; const falta=g.target-goalSaved(g.id); if(falta<=0) return '';
  const now=new Date(); const [dy,dm]=g.deadline.split('-').map(Number); const n=(dy-now.getFullYear())*12+(dm-(now.getMonth()+1));
  if(n<=0) return ` O prazo passou e faltam ${brl(falta)}.`;
  const need=falta/n, p=pace(g);
  return p>=need?' Isso é antes do prazo.':` Para chegar até ${MONTHS[dm-1]} de ${dy}, precisam guardar ${brl(need)} por mês${p>0?`, ${brl(need-p)} a mais que hoje`:''}.`;
}

/* ---------- reserva de emergência ---------- */
function avgSpend(){ const ms=[]; for(let k=1;k<=3;k++){ const [y,m]=addMonths(S.y,S.m,-k); const p=ymd(y,m,1).slice(0,7); const v=S.hist.filter(t=>t.kind==='despesa'&&t.occurred_on.startsWith(p)).reduce((a,t)=>a+ +t.amount,0); if(v) ms.push(v); } return ms.length?ms.reduce((a,b)=>a+b,0)/ms.length:0; }
function reserveHtml(){ const avg=avgSpend(); const g=S.goals.find(x=>/reserva|emerg/i.test(x.name));
  if(g){ const s=goalSaved(g.id); return avg?`<div class="card"><h3>🛟 Reserva de emergência</h3><p style="margin:6px 0 0">Cobre <b>${(s/avg).toFixed(1).replace('.',',')} ${s/avg>=1&&s/avg<2?'mês':'meses'}</b> dos gastos de vocês (${brl(avg)} por mês).</p>${barHtml(s/(avg*6),'goal')}<small class="muted">O recomendado é de 3 a 6 meses: ${brl(avg*3)} a ${brl(avg*6)}.</small></div>`:''; }
  if(!avg) return '';
  return `<div class="card"><h3>🛟 Reserva de emergência</h3><p style="margin:6px 0 0">Pelos gastos dos últimos meses (${brl(avg)} por mês), a reserva ideal fica entre <b>${brl(avg*3)}</b> e <b>${brl(avg*6)}</b>.</p><button class="btn sm" style="margin-top:10px" data-x2="reserva">Criar a caixinha da reserva</button></div>`; }
/* ---------- investimentos (Tesouro Direto e CDB) ---------- */
const INV={tesouro:'Tesouro Direto',cdb:'CDB'};
function investHtml(){ const L=S.invests||[]; const tot=L.reduce((a,x)=>a+ +x.amount,0); const by=k=>L.filter(x=>x.kind===k).reduce((a,x)=>a+ +x.amount,0);
  return `<div class="card"><h3>📈 Investimentos</h3>${L.length?`<div class="amt">${brl(tot)} <small>aplicados</small></div><small class="muted">${Object.keys(INV).filter(k=>by(k)>0).map(k=>`${INV[k]}: <b>${brl(by(k))}</b>`).join(' · ')}</small>${(()=>{ const who=[...S.members.map(m=>[m.user_id,m.display_name]),['','As duas']].map(([u,n])=>[n,L.filter(x=>(x.owner||'')===u).reduce((a,x)=>a+ +x.amount,0)]).filter(([,v])=>v>0); return who.length>1?`<br><small class="muted">${who.map(([n,v])=>`${esc(n)}: <b>${brl(v)}</b>`).join(' · ')}</small>`:''; })()}
    ${L.map(x=>`<button class="row" data-invedit="${x.id}">${x.owner?avatar(x.owner,36):'<span class="ic">👥</span>'}<span class="t"><div>${esc(x.name)}</div><small>${x.owner?esc(memberName(x.owner))+', ':'As duas, '}${INV[x.kind]||''}${x.rate?`, ${esc(x.rate)}`:''}${x.institution?`, ${esc(x.institution)}`:''}${x.maturity?`, vence em ${fmtDate(x.maturity)}`:''}</small></span><span class="v">${brl(x.amount)}</span></button>`).join('')}`
    :'<p class="empty">Anote aqui o que vocês aplicaram em Tesouro Direto ou CDB.</p>'}
    <button class="btn sm" style="margin-top:10px" data-invnew="1">Adicionar investimento</button></div>`; }
function invForm(x){ const isEdit=!!x; let kind=x?.kind||'tesouro', who=isEdit?(x.owner||''):S.user.id;
  sheet(`<h3>${isEdit?esc(x.name):'Novo investimento'}</h3>
    <label>Tipo</label><div class="chips" id="iv-k">${Object.keys(INV).map(k=>`<button class="chip${k===kind?' on':''}" data-k="${k}">${INV[k]}</button>`).join('')}</div>
    <label>Quem investiu</label><div class="chips" id="iv-w">${S.members.map(m=>`<button class="chip${m.user_id===who?' on':''}" data-u="${m.user_id}">${avatar(m.user_id,22)} ${esc(m.display_name)}</button>`).join('')}<button class="chip${who===''?' on':''}" data-u="">👥 As duas</button></div>
    <label for="iv-n">Nome</label><input id="iv-n" placeholder="Ex.: Tesouro Selic 2029 ou CDB 110% CDI" value="${esc(x?.name||'')}">
    <label for="iv-i">Onde está (opcional)</label><input id="iv-i" placeholder="Ex.: banco ou corretora" value="${esc(x?.institution||'')}">
    <div class="two"><div><label for="iv-v">Valor aplicado (R$)</label><input id="iv-v" inputmode="decimal" value="${moneyIn(x?.amount)}"></div><div><label for="iv-d">Aplicado em</label><input id="iv-d" type="date" value="${x?.invested_on||todayStr()}"></div></div>
    <div class="two"><div><label for="iv-m">Vence em (opcional)</label><input id="iv-m" type="date" value="${x?.maturity||''}"></div><div><label for="iv-r">Rentabilidade (opcional)</label><input id="iv-r" placeholder="Ex.: 110% do CDI" value="${esc(x?.rate||'')}"></div></div>
    <small class="muted">O app soma o que vocês aplicaram, mas não calcula o rendimento. Se mudar o valor, edite aqui.</small>
    <div class="actions">${isEdit?'<button class="btn del" id="iv-x">Apagar</button>':''}<button class="btn" id="iv-ok">Salvar</button></div>`,
  (el,close)=>{ const q=s=>el.querySelector(s);
    q('#iv-k').addEventListener('click',e=>{ const b=e.target.closest('.chip'); if(!b) return; kind=b.dataset.k; el.querySelectorAll('#iv-k .chip').forEach(c=>c.classList.toggle('on',c===b)); });
    q('#iv-w').addEventListener('click',e=>{ const b=e.target.closest('.chip'); if(!b) return; who=b.dataset.u; el.querySelectorAll('#iv-w .chip').forEach(c=>c.classList.toggle('on',c===b)); });
    q('#iv-ok').onclick=async()=>{ const name=q('#iv-n').value.trim(), amount=parseMoney(q('#iv-v').value), invested_on=q('#iv-d').value||todayStr(), maturity=q('#iv-m').value||null;
      if(!name) return toast('Dê um nome ao investimento'); if(!(amount>0)) return toast('Digite o valor aplicado'); if(maturity&&maturity<invested_on) return toast('O vencimento não pode ser antes da aplicação');
      const row={kind,name,institution:q('#iv-i').value.trim()||null,amount,invested_on,maturity,rate:q('#iv-r').value.trim()||null,owner:who||null};
      const {error}=isEdit?await sb.from('investments').update(row).eq('id',x.id):await sb.from('investments').insert({...row,household_id:S.hh.id}); if(error) return toast(errText(error)); close(); toast('Salvo'); refresh(true); };
    if(isEdit) q('#iv-x').onclick=async()=>{ if(!confirm(`Apagar “${x.name}”?`)) return; const {error}=await sb.from('investments').delete().eq('id',x.id); if(error) return toast(errText(error)); close(); refresh(true); };
  }); }
/* ---------- vontades ---------- */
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
/* ---------- 7. dívidas ---------- */
function debtPlan(extra){ const ds=S.debts.map(d=>({...d,b:+d.balance,r:(+d.rate||0)/100,p:+d.min_payment||0,end:null,int:0})); const order=[...ds].sort((a,b)=>b.r-a.r||a.b-b.b);
  const stuck=ds.filter(d=>d.b>0&&d.p<=d.b*d.r); let m=0; let freed=0;
  while(ds.some(d=>d.b>0.005)&&m<360){ m++; let pool=+extra||0;
    ds.forEach(d=>{ if(d.b<=0) return; const i=d.b*d.r; d.int+=i; d.b+=i; });
    ds.forEach(d=>{ if(d.b<=0){ return; } const pay=Math.min(d.p,d.b); d.b-=pay; pool+=d.p-pay; });
    pool+=freed; for(const d of order){ if(d.b<=0||pool<=0) continue; const pay=Math.min(pool,d.b); d.b-=pay; pool-=pay; }
    ds.forEach(d=>{ if(d.b<=0.005&&d.end===null){ d.end=m; freed+=d.p; } }); }
  return {ds,order,months:m,stuck,total:ds.reduce((s,d)=>s+d.int,0)}; }
const monthName=k=>{ const [y,m]=addMonths(new Date().getFullYear(),new Date().getMonth()+1,k); return `${MONTHS[m-1]} de ${y}`; };
function debtsHtml(){ const tot=S.debts.reduce((s,d)=>s+ +d.balance,0);
  if(!S.debts.length) return `<section><h2>Dívidas</h2><p class="empty">Empréstimo, cheque especial, carnê, acordo. Anote aqui e o app monta a ordem para quitar.</p><button class="btn sec loanbtn" data-x5="dnew">Anotar uma dívida</button></section>`;
  const extra=+S.hh.debt_extra||0; const p=debtPlan(extra);
  return `<section><h2>Dívidas <small>${brl(tot)}</small></h2>
    ${p.order.map((d,i)=>`<button class="row" data-x5="d:${d.id}"><span class="d">${i+1}<small>º</small></span><span class="t"><div>${esc(d.name)}</div><small>${(+d.rate).toLocaleString('pt-BR')}% ao mês, ${d.p?brl(d.p)+' por mês':'sem parcela'}${d.end?`, termina em ${monthName(d.end)}`:''}</small></span><span class="v">${brl(+d.balance)}</span></button>`).join('')}
    ${p.stuck.length?`<div class="msg err" style="margin-top:10px">${p.stuck.map(d=>esc(d.name)).join(', ')}: a parcela não cobre os juros do mês, então a dívida cresce. Vale renegociar ou pagar mais nessa.</div>`:''}
    <div class="card" style="margin-top:12px"><h3>Plano</h3><p style="margin:4px 0 0">Paguem a parcela de todas e coloquem o que sobrar na <b>1ª da lista</b>, a de juros mais alto. Quando ela acabar, a parcela dela passa para a próxima.</p>
      ${p.months<360&&!p.stuck.length?`<p class="muted" style="margin:8px 0 0">Assim, ficam livres em <b>${monthName(p.months)}</b>, pagando cerca de ${brl(p.total)} de juros no caminho.</p>`:''}
      <label for="dx">Valor extra por mês para as dívidas (R$)</label><div style="display:flex;gap:8px"><input id="dx" inputmode="decimal" placeholder="0,00" value="${extra?moneyIn(extra):''}"><button class="btn sm" data-x5="dxsave">Recalcular</button></div>
      <small class="muted">É uma conta aproximada, com juros fixos ao mês. Confiram o saldo real com o banco de vez em quando.</small></div>
    <button class="btn sec loanbtn" data-x5="dnew">Anotar outra dívida</button></section>`; }
function debtForm(d){ const isEdit=!!d;
  sheet(`<h3>${isEdit?esc(d.name):'Nova dívida'}</h3>
    <label for="d-n">Nome</label><input id="d-n" placeholder="Ex.: empréstimo do banco" value="${esc(d?.name||'')}">
    <div class="two"><div><label for="d-b">Quanto falta pagar (R$)</label><input id="d-b" inputmode="decimal" value="${moneyIn(d?.balance)}"></div><div><label for="d-r">Juros ao mês (%)</label><input id="d-r" inputmode="decimal" placeholder="Ex.: 3,5" value="${d?String(d.rate).replace('.',','):''}"></div></div>
    <label for="d-p">Parcela ou pagamento mínimo por mês (R$)</label><input id="d-p" inputmode="decimal" value="${moneyIn(d?.min_payment)}">
    <small class="muted">O juro costuma estar no contrato ou no app do banco como "taxa ao mês". Se não souber, deixe 0 e atualize depois.</small>
    <div class="actions">${isEdit?'<button class="btn del" id="d-x">Quitei</button>':''}<button class="btn" id="d-ok">Salvar</button></div>`,(el,close)=>{ const q=x=>el.querySelector(x);
    q('#d-ok').onclick=async()=>{ const name=q('#d-n').value.trim(), balance=parseMoney(q('#d-b').value), rate=parseFloat(q('#d-r').value.replace(',','.'))||0, min_payment=parseMoney(q('#d-p').value)||0;
      if(!name) return toast('Dê um nome'); if(!(balance>=0)) return toast('Digite quanto falta pagar'); if(rate<0||rate>50) return toast('Juros entre 0 e 50% ao mês');
      const row={name,balance,rate,min_payment,updated_at:new Date().toISOString()};
      const {error}=isEdit?await sb.from('debts').update(row).eq('id',d.id):await sb.from('debts').insert({...row,household_id:S.hh.id}); if(error) return toast(errText(error)); close(); toast('Salvo'); await loadDebts(); render(); };
    if(isEdit) q('#d-x').onclick=async()=>{ if(!confirm(`Marcar “${d.name}” como quitada?`)) return; await sb.from('debts').update({active:false,balance:0}).eq('id',d.id); close(); toast('Uma a menos! 🎉'); await loadDebts(); render(); }; }); }
