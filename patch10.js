/* ---------- parcelada: informar a parcela atual ---------- */
const _billForm10=billForm;
billForm=function(b){ _billForm10(b); const sh=document.querySelector('.sheet'); if(!sh) return; const w=sh.querySelector('#b-instw'), st=sh.querySelector('#b-start'); if(!w||!st) return;
  const n=new Date(), cy=n.getFullYear(), cm=n.getMonth()+1;
  const cur=()=>{ const v=st.value; if(!v) return ''; const [y,m]=v.split('-').map(Number); const i=(cy-y)*12+(cm-m)+1; return i>=1?i:''; };
  w.insertAdjacentHTML('beforeend',`<label for="b-now">Parcela de ${MONTHS[cm-1].toLowerCase()}</label><input id="b-now" type="number" min="1" max="120" placeholder="Ex.: 8" value="${cur()}">`);
  const now=sh.querySelector('#b-now');
  now.oninput=()=>{ const k=parseInt(now.value,10); if(!(k>=1)) return; const d=new Date(cy,cm-1-(k-1),1); st.value=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; };
  st.addEventListener('change',()=>{ now.value=cur(); });
};
/* ---------- conta a pagar: mandar para a fatura de um cartão ---------- */
const _billAction10=billAction;
billAction=function(id){ _billAction10(id); const sh=document.querySelector('.sheet'); if(!sh||!S.cards.length) return; const act=sh.querySelector('#ba-pay-btn')?.closest('.actions'); if(!act) return;
  act.insertAdjacentHTML('beforebegin',`<div id="ba-cardbox" style="margin-top:14px;padding:12px;border:1px solid var(--line);border-radius:14px"><b>Foi no cartão de crédito?</b><br><small class="muted">Toque no cartão e essa conta passa a cair sozinha na fatura, todo mês.</small><div class="chips" style="margin-top:8px">${S.cards.map(k=>`<button class="chip" data-tocard="${k.id}">💳 ${esc(k.name)}</button>`).join('')}</div></div>`);
  const box=sh.querySelector('#ba-cardbox'), pay=sh.querySelector('#ba-pay');
  if(pay) pay.addEventListener('change',()=>{ box.style.borderColor=pay.value==='Crédito'?'var(--acc)':''; if(pay.value==='Crédito') box.scrollIntoView({behavior:'smooth',block:'center'}); });
  box.querySelectorAll('[data-tocard]').forEach(x=>x.onclick=async()=>{ const c=S.cards.find(k=>k.id===x.dataset.tocard); const who=sh.querySelector('#ba-who')?.value||S.user.id;
    const {error}=await sb.from('bills').update({card_id:c.id,paid_by:who,due_day:c.due_day}).eq('id',id); if(error) return toast(errText(error));
    document.querySelector('#sheet-root').innerHTML=''; toast(`Pronto. Agora entra na fatura do ${c.name}.`); refresh(true); });
};
/* ---------- entradas por pessoa e divisão sem entrada lançada ---------- */
const _vInicio10=vInicio;
vInicio=function(){ const h=_vInicio10(); const sp=split(); if(!sp) return h;
  const inc={}; S.members.forEach(m=>inc[m.user_id]=0); S.tx.forEach(t=>{ if(t.kind==='receita'&&t.paid_by in inc) inc[t.paid_by]+=+t.amount; });
  const tpl=document.createElement('template'); tpl.innerHTML=h;
  const flow=tpl.content.querySelector('.hero .flow');
  if(flow&&sp.totInc>0) flow.insertAdjacentHTML('afterend',`<p class="after">${S.members.map(m=>inc[m.user_id]>0?`${esc(m.display_name)} trouxe ${brl(inc[m.user_id])}.`:`${esc(m.display_name)} ainda não lançou entrada.`).join(' ')}</p>`);
  const miss=S.members.filter(m=>!(inc[m.user_id]>0));
  if(sp.totInc>0&&miss.length){ const card=[...tpl.content.querySelectorAll('.card')].find(c=>c.querySelector('h3')?.textContent==='Divisão do mês');
    if(card){ const m=miss[0]; card.innerHTML=`<h3>Divisão do mês</h3><small class="muted">Falta lançar a entrada de ${esc(m.display_name)} em ${MONTHS[S.m-1]}. A divisão é proporcional ao que cada uma ganhou, então sem isso a conta sai errada. Quando lançar, aparece aqui quanto cabe a cada uma.</small><div class="actions" style="margin-top:10px"><button class="btn sm" data-incfor="${m.user_id}">Lançar entrada de ${esc(m.display_name)}</button></div>`; } }
  return tpl.innerHTML; };
document.addEventListener('click',e=>{ const b=e.target.closest('[data-incfor]'); if(!b) return; const u=b.dataset.incfor; txForm(null,{kind:'receita'}); setTimeout(()=>document.querySelector(`#x-who [data-u="${u}"]`)?.click(),50); });
/* ---------- próxima fatura: data visível, aviso em linha própria ---------- */
aheadRows=function(list){ return list.map(t=>txRow(t).replace(/<\/small>/,`</small><div style="margin-top:5px"><span class="pill soon">${aheadLabel(t)}</span></div>`)).join(''); };
/* ---------- empréstimos: devolução em partes ---------- */
S.loanPays=[];
const _lm10=loadMonth;
loadMonth=async function(){ await _lm10(); try{ const {data}=await sb.from('loan_payments').select('*').eq('household_id',S.hh.id).order('paid_on'); S.loanPays=data||[]; }catch(e){ S.loanPays=[]; } };
const loanPaid=l=>S.loanPays.filter(p=>p.loan_id===l.id).reduce((a,p)=>a+ +p.amount,0);
const loanLeft=l=>l.returned_on?0:Math.max(0,+l.amount-loanPaid(l));
loanLine=function(l){ const back=!!l.returned_on, pd=loanPaid(l);
  const pill=back?`<span class="pill ok">devolvido em ${fmtDate(l.returned_on)}</span> `:pd>0?`<span class="pill soon">faltam ${brl(loanLeft(l))}</span> `:'<span class="pill soon">em aberto</span> ';
  return `<button class="row" data-loan="${l.id}">${dayCell(l.lent_on)}<span class="t"><div>${esc(memberName(l.lender))} → ${esc(memberName(l.borrower))}</div><small>${pill}${esc(l.note)}</small></span><span class="v">${brl(l.amount)}</span></button>`; };
loansBalance=function(){ const open=S.loans.filter(l=>loanLeft(l)>0.004); if(S.members.length<2||!open.length) return null;
  const [a,b]=S.members.map(m=>m.user_id); let net=0; open.forEach(l=>{ net+=(l.lender===a?1:-1)*loanLeft(l); });
  return {open, debtor: net>0?b:a, creditor: net>0?a:b, value:Math.abs(net)}; };
loanAction=function(l){ if(!l) return; const pays=S.loanPays.filter(p=>p.loan_id===l.id), left=loanLeft(l), pd=loanPaid(l);
  const hist=pays.length?`<h4 style="margin:14px 0 4px">Devoluções</h4>${pays.map(p=>`<div class="spaced" style="padding:7px 0;border-bottom:1px solid var(--line)"><span>${fmtDate(p.paid_on)}</span><span><b>${brl(p.amount)}</b> <button class="textbtn" data-lpdel="${p.id}" aria-label="Apagar devolução">✕</button></span></div>`).join('')}`:'';
  sheet(`<h3>${brl(l.amount)}</h3><p class="muted" style="margin:0">${esc(memberName(l.lender))} emprestou para ${esc(memberName(l.borrower))} em ${fmtDate(l.lent_on)}${l.note?`: ${esc(l.note)}`:''}.</p>
    ${l.returned_on?`<div class="msg ok">Devolvido por completo em ${fmtDate(l.returned_on)}.</div>${hist}<div class="actions"><button class="btn sec" id="l-undo">Ainda não foi devolvido</button><button class="btn del" id="l-del">Apagar</button></div>`
    :`${pd>0?`<div class="msg">Já devolveu ${brl(pd)}. Faltam <b>${brl(left)}</b>.</div>`:''}${hist}
      <div class="two" style="margin-top:10px"><div><label for="l-pamt">Quanto devolveu (R$)</label><input id="l-pamt" inputmode="decimal" value="${moneyIn(left)}"></div><div><label for="l-ret">Em</label><input id="l-ret" type="date" value="${todayStr()}"></div></div>
      <small class="muted">Se devolveu só uma parte, troque o valor. O restante continua em aberto.</small>
      <div class="actions"><button class="btn del" id="l-del">Apagar</button><button class="btn" id="l-pay">Registrar devolução</button></div>`}`,
  (el,close)=>{ const q=x=>el.querySelector(x);
    if(q('#l-pay')) q('#l-pay').onclick=async()=>{ const v=parseMoney(q('#l-pamt').value); if(!(v>0)) return toast('Digite um valor maior que zero'); if(v>left+0.004) return toast(`Faltam só ${brl(left)}`);
      const d=q('#l-ret').value||todayStr(); const {error}=await sb.from('loan_payments').insert({household_id:S.hh.id,loan_id:l.id,amount:v,paid_on:d}); if(error) return toast(errText(error));
      const full=left-v<0.005; if(full) await sb.from('loans').update({returned_on:d}).eq('id',l.id);
      close(); toast(full?'Devolvido por completo':`Anotado. Faltam ${brl(left-v)}.`); refresh(true); };
    if(q('#l-undo')) q('#l-undo').onclick=async()=>{ await sb.from('loan_payments').delete().eq('loan_id',l.id); const {error}=await sb.from('loans').update({returned_on:null}).eq('id',l.id); if(error) return toast(errText(error)); close(); refresh(true); };
    el.querySelectorAll('[data-lpdel]').forEach(b=>b.onclick=async()=>{ if(!confirm('Apagar esta devolução?')) return; await sb.from('loan_payments').delete().eq('id',b.dataset.lpdel); if(l.returned_on) await sb.from('loans').update({returned_on:null}).eq('id',l.id); close(); refresh(true); });
    q('#l-del').onclick=async()=>{ if(!confirm('Apagar este empréstimo?')) return; const {error}=await sb.from('loans').delete().eq('id',l.id); if(error) return toast(errText(error)); close(); toast('Apagado'); refresh(true); };
  }); };
