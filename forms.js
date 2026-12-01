/* ---------- formulários ---------- */
function sheet(html,onMount){ const root=$('#sheet-root'); root.innerHTML=`<div class="sheet-bg"><div class="sheet" role="dialog">${html}</div></div>`; const bg=root.firstChild; bg.onclick=e=>{ if(e.target===bg) close(); }; function close(){ root.innerHTML=''; } onMount?.(root.querySelector('.sheet'),close); return close; }
const catOpts=(kind,sel)=>`<option value="">Sem categoria</option>`+S.cats.filter(c=>c.kind===kind).map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('');
const whoOpts=sel=>S.members.map(m=>`<option value="${m.user_id}" ${sel===m.user_id?'selected':''}>${esc(m.display_name)}</option>`).join('');

function txForm(t,pre){
  const P=pre||{}; const isEdit=!!t; let kind=t?.kind||P.kind||'despesa', cat=t?.category_id||P.category_id||null, who=t?.paid_by||S.user.id, scope=t?.scope||'casa', wal=t?.card_id?'card:'+t.card_id:(t?.wallet||'conta'), walTouched=isEdit;
  const defDate=(()=>{ const td=todayStr(); return td.startsWith(monthStart().slice(0,7))?td:monthStart(); })();
  const freq=id=>S.tx.filter(x=>x.category_id===id).length;
  sheet(`<h3>${isEdit?'Editar lançamento':'Novo lançamento'}</h3>
    <div class="tabs" id="k"><button data-k="despesa">Saída</button><button data-k="receita">Entrada</button></div>
    <input id="x-amt" class="amt-in" inputmode="decimal" placeholder="R$ 0,00" aria-label="Valor" value="${moneyIn(t?.amount??P.amount)}">
    ${isEdit?'':'<button class="link" id="x-scan" style="padding:8px 0 0">📷 Ler QR code da nota fiscal</button>'}
    <label>Categoria</label><div class="chips" id="x-cats"></div>
    <label id="x-wholbl">Quem pagou</label><div class="chips" id="x-who">${S.members.map(m=>`<button class="chip" data-u="${m.user_id}">${avatar(m.user_id,22)} ${esc(m.display_name)}</button>`).join('')}</div>
    <div id="x-walw"><label id="x-wallbl">Pagou com</label><div class="chips" id="x-wal"></div></div>
    <div id="x-instw" class="hidden"><label for="x-inst">Em quantas vezes no cartão</label><input id="x-inst" type="number" min="1" max="36" value="1" inputmode="numeric"><small class="muted">Digite o valor total da compra. O app divide e põe cada parcela na fatura certa.</small></div>
    <div id="x-scopew"><label>Entra na divisão da casa?</label><div class="chips" id="x-scope"><button class="chip" data-s="casa">Sim, é da casa</button><button class="chip" data-s="pessoal">Não, é pessoal</button></div></div>
    <details ${isEdit?'open':''}><summary>Descrição, data e forma de pagamento</summary>
      <label for="x-desc">Descrição</label><input id="x-desc" placeholder="Ex.: mercado da semana" value="${esc(t?.description||P.description||'')}">
      <div class="two"><div><label for="x-date">Data</label><input id="x-date" type="date" value="${t?.occurred_on||P.occurred_on||defDate}"></div>
      <div><label for="x-pay">Forma</label><select id="x-pay"><option value="">Não informar</option>${PAY.map(p=>`<option ${t?.payment_method===p?'selected':''}>${p}</option>`).join('')}</select></div></div>
    </details>
    <div class="actions">${isEdit?'<button class="btn del" id="x-del">Apagar</button>':''}<button class="btn" id="x-save">Salvar</button></div>`,
  (el,close)=>{
    const q=x=>el.querySelector(x);
    const paint=()=>{
      el.querySelectorAll('#k button').forEach(b=>b.classList.toggle('on',b.dataset.k===kind));
      const list=S.cats.filter(c=>c.kind===kind).sort((a,b)=>freq(b.id)-freq(a.id));
      if(cat&&!list.some(c=>c.id===cat)) cat=null;
      q('#x-cats').innerHTML=list.map(c=>`<button class="chip ${c.id===cat?'on':''}" data-c="${c.id}">${esc(c.icon)} ${esc(c.name)}</button>`).join('');
      el.querySelectorAll('#x-who .chip').forEach(b=>b.classList.toggle('on',b.dataset.u===who));
      el.querySelectorAll('#x-scope .chip').forEach(b=>b.classList.toggle('on',b.dataset.s===scope));
      q('#x-scopew').classList.toggle('hidden',kind==='receita');
      const isFood=FOOD.test(catById(cat)?.name||'');
      if(isFood&&kind==='despesa'&&!walTouched&&cat){ const me=S.members.find(m=>m.user_id===who)||{}; const nm=catById(cat)?.name||''; wal=VAFOOD.test(nm)?(me.va_monthly?'va':me.vr_monthly?'vr':'conta'):(me.vr_monthly?'vr':me.va_monthly?'va':'conta'); }
      const opts=kind==='receita'?['conta','va','vr']:['conta',...((isFood||wal==='va'||wal==='vr')?['va','vr']:[]),...S.cards.filter(c=>c.active||'card:'+c.id===wal).map(c=>'card:'+c.id)];
      if(!opts.includes(wal)) wal='conta';
      q('#x-walw').classList.toggle('hidden',opts.length<2);
      q('#x-wal').innerHTML=opts.map(k=>`<button class="chip ${k===wal?'on':''}" data-w="${k}">${k.startsWith('card:')?'💳 '+esc(cardById(k.slice(5))?.name||'Cartão'):(WALI[k]?WALI[k]+' ':'')+WAL[k]}</button>`).join('');
      q('#x-instw').classList.toggle('hidden',isEdit||!wal.startsWith('card:'));
      q('#x-wallbl').textContent=kind==='receita'?'Caiu em':'Pagou com';
      q('#x-wholbl').textContent=kind==='receita'?'Quem recebeu':'Quem pagou';
    };
    q('#k').onclick=e=>{ const b=e.target.closest('button'); if(b){ kind=b.dataset.k; paint(); } };
    q('#x-cats').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ cat=cat===b.dataset.c?null:b.dataset.c; if(!walTouched) wal='conta'; paint(); } };
    q('#x-who').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ who=b.dataset.u; paint(); } };
    q('#x-wal').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ wal=b.dataset.w; walTouched=true; paint(); } };
    if(q('#x-scan')) q('#x-scan').onclick=()=>{ close(); scanNota(); };
    q('#x-scope').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ scope=b.dataset.s; paint(); } };
    paint();
    if(!isEdit) setTimeout(()=>q('#x-amt').focus(),100);
    q('#x-save').onclick=async()=>{
      const amount=parseMoney(q('#x-amt').value); if(!(amount>0)) return toast('Digite um valor maior que zero');
      const row={household_id:S.hh.id,kind,amount,description:q('#x-desc').value.trim(),occurred_on:q('#x-date').value||todayStr(),payment_method:q('#x-pay').value||null,category_id:cat,paid_by:who,scope:kind==='receita'?'casa':scope};
      const w=q('#x-walw').classList.contains('hidden')?'conta':wal; const cardId=w.startsWith('card:')?w.slice(5):null; row.wallet=cardId?'conta':w; row.card_id=cardId;
      let error, msgOk='Salvo';
      if(!isEdit&&cardId){ const c=cardById(cardId); const n=Math.max(1,Math.min(36,parseInt(q('#x-inst').value,10)||1)); const per=Math.floor(amount/n*100)/100; const gid=crypto.randomUUID(); const buy=row.occurred_on;
        const rows=Array.from({length:n},(_,k)=>({...row,amount:k===n-1?Math.round((amount-per*(n-1))*100)/100:per,occurred_on:cardDue(c,buy,k),purchased_on:buy,inst_n:n>1?k+1:null,inst_total:n>1?n:null,group_id:gid,payment_method:'Crédito'}));
        ({error}=await sb.from('transactions').insert(rows)); msgOk=`Cai na fatura de ${MONTHS[+rows[0].occurred_on.slice(5,7)-1]}${n>1?`, ${n}x de ${brl(per)}`:''}`;
      } else ({error}=isEdit?await sb.from('transactions').update(row).eq('id',t.id):await sb.from('transactions').insert(row));
      if(error) return toast(errText(error)); close(); toast(msgOk); refresh();
    };
    if(isEdit) q('#x-del').onclick=async()=>{ const grp=t.group_id&&t.inst_total>1; if(!confirm(grp?`Apagar a compra inteira (as ${t.inst_total} parcelas)?`:t.bill_id?'Apagar? A conta volta a ficar como a pagar.':'Apagar este lançamento?')) return; const {error}=grp?await sb.from('transactions').delete().eq('group_id',t.group_id):await sb.from('transactions').delete().eq('id',t.id); if(error) return toast(errText(error)); close(); toast('Apagado'); refresh(); };
  });
}

function catForm(c){
  const isEdit=!!c;
  sheet(`<h3>${isEdit?esc(c.icon)+' '+esc(c.name):'Nova categoria'}</h3>
    ${isEdit?'':`<label for="c-kind">Tipo</label><select id="c-kind"><option value="despesa">Saída</option><option value="receita">Entrada</option></select>`}
    <div class="two"><div><label for="c-name">Nome</label><input id="c-name" value="${esc(c?.name||'')}"></div><div><label for="c-icon">Emoji</label><input id="c-icon" value="${esc(c?.icon||'📦')}" maxlength="4"></div></div>
    ${!isEdit||c.kind==='despesa'?`<label for="c-lim">Limite por mês (R$). Deixe vazio para não ter limite.</label><input id="c-lim" inputmode="decimal" placeholder="Ex.: 800,00" value="${moneyIn(c?.monthly_limit)}">`:''}
    <div class="actions">${isEdit?'<button class="btn del" id="c-del">Apagar</button>':''}<button class="btn" id="c-save">Salvar</button></div>`,
  (el,close)=>{
    el.querySelector('#c-save').onclick=async()=>{
      const name=el.querySelector('#c-name').value.trim(); if(!name) return toast('Dê um nome à categoria');
      const limEl=el.querySelector('#c-lim'); const kind=isEdit?c.kind:el.querySelector('#c-kind').value; let lim=null;
      if(limEl && limEl.value.trim() && kind==='despesa'){ lim=parseMoney(limEl.value); if(!(lim>0)) return toast('Digite um limite maior que zero'); }
      const row={name,icon:el.querySelector('#c-icon').value.trim()||'📦',monthly_limit:lim};
      const {error}=isEdit?await sb.from('categories').update(row).eq('id',c.id):await sb.from('categories').insert({...row,kind,household_id:S.hh.id});
      if(error) return toast(errText(error)); close(); toast('Salvo'); refresh(true);
    };
    if(isEdit) el.querySelector('#c-del').onclick=async()=>{ if(!confirm('Apagar a categoria? Os lançamentos dela ficam sem categoria.')) return; const {error}=await sb.from('categories').delete().eq('id',c.id); if(error) return toast(errText(error)); close(); toast('Apagada'); refresh(true); };
  });
}

function billForm(b){
  const isEdit=!!b; let kind=b?.kind||'fixa';
  sheet(`<h3>${isEdit?'Editar conta':'Nova conta'}</h3>
    <div class="tabs" id="bk"><button data-k="fixa">Todo mês</button><button data-k="parcelada">Parcelada</button></div>
    <label for="b-name">Nome</label><input id="b-name" placeholder="Ex.: aluguel, internet, geladeira" value="${esc(b?.name||'')}">
    <div class="two"><div><label for="b-amt" id="b-amtlbl">Valor (R$)</label><input id="b-amt" inputmode="decimal" placeholder="0,00" value="${moneyIn(b?.amount)}"></div>
    <div><label for="b-day">Vence no dia</label><input id="b-day" type="number" min="1" max="31" value="${b?.due_day||10}"></div></div>
    <div class="two"><div><label for="b-start" id="b-startlbl">Começa em</label><input id="b-start" type="month" value="${(b?.start_month||monthStart()).slice(0,7)}"></div>
    <div id="b-instw"><label for="b-inst">Quantas parcelas</label><input id="b-inst" type="number" min="1" max="120" value="${b?.installments||''}" placeholder="Ex.: 10"></div></div>
    <label for="b-cat">Categoria</label><select id="b-cat">${catOpts('despesa',b?.category_id)}</select>
    ${isEdit&&kind==='fixa'?`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="b-active" ${b.active?'checked':''} style="width:auto"> Conta ativa</label>`:''}
    <div class="actions">${isEdit?'<button class="btn del" id="b-del">Apagar</button>':''}<button class="btn" id="b-save">Salvar</button></div>`,
  (el,close)=>{
    const setK=k=>{ kind=k; el.querySelectorAll('#bk button').forEach(x=>x.classList.toggle('on',x.dataset.k===k)); el.querySelector('#b-instw').classList.toggle('hidden',k!=='parcelada'); el.querySelector('#b-amtlbl').textContent=k==='parcelada'?'Valor da parcela (R$)':'Valor (R$)'; el.querySelector('#b-startlbl').textContent=k==='parcelada'?'Primeira parcela em':'Começa em'; };
    el.querySelectorAll('#bk button').forEach(x=>x.onclick=()=>setK(x.dataset.k)); setK(kind);
    el.querySelector('#b-save').onclick=async()=>{
      const name=el.querySelector('#b-name').value.trim(), amount=parseMoney(el.querySelector('#b-amt').value), due_day=parseInt(el.querySelector('#b-day').value,10), sm=el.querySelector('#b-start').value;
      if(!name) return toast('Dê um nome à conta'); if(!(amount>0)) return toast('Digite um valor maior que zero'); if(!(due_day>=1&&due_day<=31)) return toast('O dia vai de 1 a 31'); if(!sm) return toast('Escolha o mês de início');
      let installments=null; if(kind==='parcelada'){ installments=parseInt(el.querySelector('#b-inst').value,10); if(!(installments>0)) return toast('Diga quantas parcelas são'); }
      const row={name,amount,due_day,kind,installments,start_month:sm+'-01',category_id:el.querySelector('#b-cat').value||null};
      const act=el.querySelector('#b-active'); if(act) row.active=act.checked;
      const {error}=isEdit?await sb.from('bills').update(row).eq('id',b.id):await sb.from('bills').insert({...row,household_id:S.hh.id});
      if(error) return toast(errText(error)); close(); toast('Conta salva'); refresh(true);
    };
    if(isEdit) el.querySelector('#b-del').onclick=async()=>{ if(!confirm('Apagar esta conta? Os pagamentos já feitos continuam no extrato.')) return; const {error}=await sb.from('bills').delete().eq('id',b.id); if(error) return toast(errText(error)); close(); toast('Conta apagada'); refresh(true); };
  });
}

function billAction(id){
  const b=monthBills().find(x=>x.id===id); if(!b) return; const c=catById(b.category_id);
  sheet(`<h3>${esc(b.name)}</h3><p class="muted" style="margin:0 0 10px">Vence em ${fmtDate(b.due)}${b.label?`, ${b.label}`:''}${c?`, ${esc(c.name)}`:''}</p>
    ${b.paid?`<div class="msg ok">Paga neste mês.</div><div class="actions"><button class="btn sec" id="ba-edit">Editar conta</button><button class="btn del" id="ba-undo">Desfazer pagamento</button></div>`
    :`<label for="ba-amt">Valor pago (R$)</label><input id="ba-amt" inputmode="decimal" value="${moneyIn(b.amount)}">
      <div class="two"><div><label for="ba-date">Pago em</label><input id="ba-date" type="date" value="${todayStr()}"></div>
      <div><label for="ba-pay">Forma</label><select id="ba-pay"><option value="">Não informar</option>${PAY.map(p=>`<option>${p}</option>`).join('')}</select></div></div>
      <label for="ba-who">Quem pagou</label><select id="ba-who">${whoOpts(S.user.id)}</select>
      <div class="actions"><button class="btn sec" id="ba-edit">Editar conta</button><button class="btn" id="ba-pay-btn">Marcar como paga</button></div>`}`,
  (el,close)=>{
    el.querySelector('#ba-edit').onclick=()=>{ close(); billForm(S.bills.find(x=>x.id===id)); };
    if(b.paid) el.querySelector('#ba-undo').onclick=async()=>{ const {error}=await sb.from('transactions').delete().eq('id',S.billPaid.get(id)); if(error) return toast(errText(error)); close(); toast('Pagamento desfeito'); refresh(); };
    else el.querySelector('#ba-pay-btn').onclick=async()=>{
      const amount=parseMoney(el.querySelector('#ba-amt').value); if(!(amount>0)) return toast('Digite um valor maior que zero');
      const {error}=await sb.from('transactions').insert({household_id:S.hh.id,kind:'despesa',amount,occurred_on:el.querySelector('#ba-date').value||todayStr(),description:b.name+(b.kind==='parcelada'?` (${b.idx+1}/${b.installments})`:''),category_id:b.category_id,payment_method:el.querySelector('#ba-pay').value||null,paid_by:el.querySelector('#ba-who').value,bill_id:b.id,bill_month:monthStart()});
      if(error) return toast(errText(error)); close(); toast('Marcada como paga'); refresh();
    };
  });
}

function goalForm(g){
  const isEdit=!!g; let kind=g?.kind||'junta';
  const HELP={junta:'As duas veem e guardam.',individual:'É sua, mas a outra acompanha.',surpresa:'Só você vê. A outra só fica sabendo que existe uma surpresa.'};
  sheet(`<h3>${isEdit?'Editar caixinha':'Nova caixinha'}</h3>
    ${isEdit?'':`<label>Tipo</label><div class="chips" id="g-kind"><button class="chip" data-k="junta">De nós duas</button><button class="chip" data-k="individual">Só minha</button><button class="chip" data-k="surpresa">🎁 Surpresa</button></div><small class="muted" id="g-help"></small>`}
    <div class="two"><div><label for="g-name">Nome</label><input id="g-name" placeholder="Ex.: entrada da casa" value="${esc(g?.name||'')}"></div><div><label for="g-icon">Emoji</label><input id="g-icon" value="${esc(g?.icon||'🏡')}" maxlength="4"></div></div>
    <div class="two"><div><label for="g-target">Quanto juntar (R$)</label><input id="g-target" inputmode="decimal" value="${moneyIn(g?.target)}"></div><div><label for="g-dl">Até quando</label><input id="g-dl" type="month" value="${g?.deadline?.slice(0,7)||''}"></div></div>
    ${isEdit?'':`<label for="g-init">Já tem guardado (R$)</label><input id="g-init" inputmode="decimal" placeholder="0,00">`}
    <div class="actions">${isEdit?'<button class="btn del" id="g-del">Apagar</button>':''}<button class="btn" id="g-save">Salvar</button></div>`,
  (el,close)=>{
    const q=x=>el.querySelector(x);
    const paint=()=>{ el.querySelectorAll('#g-kind .chip').forEach(b=>b.classList.toggle('on',b.dataset.k===kind)); if(q('#g-help')) q('#g-help').textContent=HELP[kind]; };
    if(q('#g-kind')) q('#g-kind').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ kind=b.dataset.k; const ic=q('#g-icon'); if(['🏡','🎯','🎁'].includes(ic.value)) ic.value=kind==='surpresa'?'🎁':kind==='junta'?'🏡':'🎯'; paint(); } };
    paint();
    q('#g-save').onclick=async()=>{
      const name=q('#g-name').value.trim(), target=parseMoney(q('#g-target').value), dl=q('#g-dl').value;
      if(!name) return toast('Dê um nome à caixinha'); if(!(target>0)) return toast('Digite um valor maior que zero');
      const row={name,target,icon:q('#g-icon').value.trim()||'🎯',deadline:dl?dl+'-01':null};
      if(isEdit){ const {error}=await sb.from('goals').update(row).eq('id',g.id); if(error) return toast(errText(error)); }
      else { const {data,error}=await sb.from('goals').insert({...row,kind,owner:S.user.id,household_id:S.hh.id}).select().single(); if(error) return toast(errText(error));
        const init=parseMoney(q('#g-init').value); if(init>0) await sb.from('goal_entries').insert({goal_id:data.id,household_id:S.hh.id,amount:init,note:'Saldo inicial'}); }
      close(); toast('Caixinha salva'); refresh(true);
    };
    if(isEdit) q('#g-del').onclick=async()=>{ if(!confirm('Apagar a caixinha e todo o histórico dela?')) return; const {error}=await sb.from('goals').delete().eq('id',g.id); if(error) return toast(errText(error)); close(); toast('Caixinha apagada'); refresh(true); };
  });
}

function entryForm(gid,sign){
  const g=S.goals.find(x=>x.id===gid);
  sheet(`<h3>${sign>0?'Guardar':'Retirar'}</h3><p class="muted" style="margin:0">${esc(g.icon)} ${esc(g.name)}</p>
    <label for="e-amt">Valor (R$)</label><input id="e-amt" inputmode="decimal" placeholder="0,00">
    <div class="two"><div><label for="e-date">Data</label><input id="e-date" type="date" value="${todayStr()}"></div><div><label for="e-note">Observação</label><input id="e-note" placeholder="Opcional"></div></div>
    <div class="actions"><button class="btn" id="e-save">${sign>0?'Guardar':'Retirar'}</button></div>`,
  (el,close)=>{ setTimeout(()=>el.querySelector('#e-amt').focus(),100);
    el.querySelector('#e-save').onclick=async()=>{ const v=parseMoney(el.querySelector('#e-amt').value); if(!(v>0)) return toast('Digite um valor maior que zero');
      const {error}=await sb.from('goal_entries').insert({goal_id:gid,household_id:S.hh.id,amount:sign*v,occurred_on:el.querySelector('#e-date').value||todayStr(),note:el.querySelector('#e-note').value.trim()});
      if(error) return toast(errText(error)); close(); toast(sign>0?'Guardado':'Retirado'); refresh(true); };
  });
}

function loanForm(){
  if(S.members.length<2) return toast('A outra pessoa precisa entrar na casa primeiro');
  let lender=S.user.id;
  sheet(`<h3>Registrar empréstimo</h3>
    <label>Quem emprestou</label><div class="chips" id="l-who">${S.members.map(m=>`<button class="chip" data-u="${m.user_id}">${avatar(m.user_id,22)} ${esc(m.display_name)}</button>`).join('')}</div>
    <small class="muted" id="l-help"></small>
    <input id="l-amt" class="amt-in" inputmode="decimal" placeholder="R$ 0,00" aria-label="Valor" style="margin-top:14px">
    <div class="two"><div><label for="l-date">Data</label><input id="l-date" type="date" value="${todayStr()}"></div><div><label for="l-note">Para quê</label><input id="l-note" placeholder="Opcional"></div></div>
    <div class="actions"><button class="btn" id="l-save">Salvar</button></div>`,
  (el,close)=>{ const q=x=>el.querySelector(x);
    const paint=()=>{ el.querySelectorAll('#l-who .chip').forEach(b=>b.classList.toggle('on',b.dataset.u===lender)); const bo=S.members.find(m=>m.user_id!==lender); q('#l-help').textContent=`${memberName(lender)} emprestou para ${bo?.display_name||''}.`; };
    q('#l-who').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ lender=b.dataset.u; paint(); } }; paint();
    q('#l-save').onclick=async()=>{ const amount=parseMoney(q('#l-amt').value); if(!(amount>0)) return toast('Digite um valor maior que zero');
      const borrower=S.members.find(m=>m.user_id!==lender).user_id;
      const {error}=await sb.from('loans').insert({household_id:S.hh.id,lender,borrower,amount,lent_on:q('#l-date').value||todayStr(),note:q('#l-note').value.trim()});
      if(error) return toast(errText(error)); close(); toast('Empréstimo registrado'); refresh(true); };
  });
}
function loanAction(l){ if(!l) return;
  sheet(`<h3>${brl(l.amount)}</h3><p class="muted" style="margin:0">${esc(memberName(l.lender))} emprestou para ${esc(memberName(l.borrower))} em ${fmtDate(l.lent_on)}${l.note?`: ${esc(l.note)}`:''}.</p>
    ${l.returned_on?`<div class="msg ok">Devolvido em ${fmtDate(l.returned_on)}.</div><div class="actions"><button class="btn sec" id="l-undo">Ainda não foi devolvido</button><button class="btn del" id="l-del">Apagar</button></div>`
    :`<label for="l-ret">Devolvido em</label><input id="l-ret" type="date" value="${todayStr()}"><div class="actions"><button class="btn del" id="l-del">Apagar</button><button class="btn" id="l-back">Marcar como devolvido</button></div>`}`,
  (el,close)=>{ const q=x=>el.querySelector(x);
    if(q('#l-back')) q('#l-back').onclick=async()=>{ const {error}=await sb.from('loans').update({returned_on:q('#l-ret').value||todayStr()}).eq('id',l.id); if(error) return toast(errText(error)); close(); toast('Marcado como devolvido'); refresh(true); };
    if(q('#l-undo')) q('#l-undo').onclick=async()=>{ const {error}=await sb.from('loans').update({returned_on:null}).eq('id',l.id); if(error) return toast(errText(error)); close(); refresh(true); };
    q('#l-del').onclick=async()=>{ if(!confirm('Apagar este empréstimo?')) return; const {error}=await sb.from('loans').delete().eq('id',l.id); if(error) return toast(errText(error)); close(); toast('Apagado'); refresh(true); };
  });
}

function shrink(file){ return new Promise((res,rej)=>{ const img=new Image(); img.onload=()=>{ const s=Math.min(img.width,img.height), c=document.createElement('canvas'); c.width=c.height=320; c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,320,320); URL.revokeObjectURL(img.src); c.toBlob(b=>b?res(b):rej(new Error('Não consegui ler essa imagem.')),'image/jpeg',.85); }; img.onerror=()=>rej(new Error('Não consegui ler essa imagem. Tente uma foto em JPG ou PNG.')); img.src=URL.createObjectURL(file); }); }

function settings(){
  const me=S.members.find(m=>m.user_id===S.user.id);
  sheet(`<h3>Ajustes</h3>
    <div class="pfp">${avatar(S.user.id,56)}<div><button class="btn sm sec" id="s-photo">${S.avatars[S.user.id]?'Trocar foto':'Adicionar foto'}</button><input type="file" id="s-file" accept="image/*" hidden></div></div>
    <label for="s-me">Seu nome</label><input id="s-me" value="${esc(me?.display_name||'')}">
    <label for="s-hh">Nome da casa</label><input id="s-hh" value="${esc(S.hh.name)}">
    <div class="two"><div><label for="s-va">Seu vale-alimentação (R$/mês)</label><input id="s-va" inputmode="decimal" placeholder="Não recebo" value="${moneyIn(me?.va_monthly)}"></div><div><label for="s-vr">Seu vale-refeição (R$/mês)</label><input id="s-vr" inputmode="decimal" placeholder="Não recebo" value="${moneyIn(me?.vr_monthly)}"></div></div>
    <div style="margin-top:14px"><button class="btn sec" id="s-save">Salvar</button></div>
    <label>Aparência</label><div class="chips" id="s-theme">${[['auto','Automático'],['claro','Claro'],['escuro','Escuro']].map(([k,l])=>`<button class="chip ${getTheme()===k?'on':''}" data-t="${k}">${l}</button>`).join('')}</div>
    <small class="muted">Automático segue o modo do celular.</small>
    ${avisosHtml()}
    <section><h2>Quem está na casa</h2>${S.members.map(m=>`<div class="split">${avatar(m.user_id,36)}<div class="t"><b>${esc(m.display_name)}</b>${m.user_id===S.user.id?'<small>você</small>':''}</div></div>`).join('')}
    ${S.members.length<2?`<p class="muted" style="font-size:14.5px">Para trazer a outra pessoa: ela cria uma conta no A Duas e digita este código.</p><div class="code">${esc(S.hh.invite_code)}</div><button class="btn sm sec" id="s-copy">Enviar convite</button>`:''}</section>
    <div class="actions"><button class="btn del" id="s-out">Sair da conta</button></div>
    <p class="muted" style="font-size:13px;margin-top:14px">Conectada como ${esc(S.user.email)}</p>`,
  (el,close)=>{
    el.querySelector('#s-theme').onclick=e=>{ const b=e.target.closest('.chip'); if(!b) return; try{ localStorage.setItem('tema',b.dataset.t); }catch{} applyTheme(); el.querySelectorAll('#s-theme .chip').forEach(x=>x.classList.toggle('on',x===b)); };
    bindAvisos(el);
    el.querySelector('#s-photo').onclick=()=>el.querySelector('#s-file').click();
    el.querySelector('#s-file').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; toast('Enviando foto');
      try{ const blob=await shrink(f); const old=me?.avatar_path; const path=`${S.hh.id}/${S.user.id}-${Date.now()}.jpg`;
        const {error}=await sb.storage.from('avatars').upload(path,blob,{contentType:'image/jpeg'}); if(error) throw error;
        const {error:e2}=await sb.from('members').update({avatar_path:path}).eq('household_id',S.hh.id).eq('user_id',S.user.id); if(e2) throw e2;
        if(old) sb.storage.from('avatars').remove([old]);
        close(); toast('Foto salva'); refresh(true);
      }catch(err){ toast(errText(err)); } };
    el.querySelector('#s-save').onclick=async()=>{ const n=el.querySelector('#s-hh').value.trim(), me2=el.querySelector('#s-me').value.trim();
      if(n) { const {error}=await sb.from('households').update({name:n}).eq('id',S.hh.id); if(error) return toast(errText(error)); }
      const vv=id=>{ const x=el.querySelector(id).value.trim(); if(!x) return null; const n=parseMoney(x); return n>0?n:null; };
      if(me2){ const {error}=await sb.from('members').update({display_name:me2,va_monthly:vv('#s-va'),vr_monthly:vv('#s-vr')}).eq('household_id',S.hh.id).eq('user_id',S.user.id); if(error) return toast(errText(error)); }
      close(); toast('Salvo'); refresh(true); };
    const cp=el.querySelector('#s-copy'); if(cp) cp.onclick=async()=>{ const t=`Vem pro A Duas, nosso app das contas da casa: ${location.origin}\nCria sua conta e usa o código ${S.hh.invite_code}`;
      try{ if(navigator.share) await navigator.share({text:t}); else { await navigator.clipboard.writeText(t); toast('Convite copiado'); } }catch{} };
    el.querySelector('#s-out').onclick=()=>{ close(); sb.auth.signOut(); };
  });
}

