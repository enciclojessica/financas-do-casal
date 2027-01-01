/* ---------- formulários ---------- */
function sheet(html,onMount){ const root=$('#sheet-root'); root.innerHTML=`<div class="sheet-bg"><div class="sheet" role="dialog">${html}</div></div>`; const bg=root.firstChild; bg.onclick=e=>{ if(e.target===bg) close(); }; function close(){ root.innerHTML=''; } onMount?.(root.querySelector('.sheet'),close); return close; }
const catOpts=(kind,sel)=>`<option value="">Sem categoria</option>`+S.cats.filter(c=>c.kind===kind).map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('');
const whoOpts=sel=>S.members.map(m=>`<option value="${m.user_id}" ${sel===m.user_id?'selected':''}>${esc(m.display_name)}</option>`).join('');
function txForm(t,pre){
  const P=pre||{}; const isEdit=!!t; let kind=t?.kind||P.kind||'despesa', cat=t?.category_id||P.category_id||null, who=t?.paid_by||S.user.id, scope=t?.scope||'casa', wal=t?.card_id?'card:'+t.card_id:(t?.wallet||P.wallet||'conta'), walTouched=isEdit||!!P.wallet;
  const defDate=(()=>{ const td=todayStr(); return td.startsWith(monthStart().slice(0,7))?td:monthStart(); })();
  const freq=id=>S.tx.filter(x=>x.category_id===id).length;
  const evs=S.events.filter(e=>e.active||e.id===t?.event_id); let ev=t?.event_id||pre?.event_id||null;
  let rc=t?.receipt_path||null, rcChanged=false, bigOk=false;
  sheet(`<h3>${isEdit?'Editar lançamento':'Novo lançamento'}</h3>
    <div class="tabs" id="k"><button data-k="despesa">Saída</button><button data-k="receita">Entrada</button></div>
    ${isEdit?'':'<div class="quick"><span aria-hidden="true">⚡</span><input id="x-quick" placeholder="Escreva rápido: mercado 132 va" autocomplete="off" enterkeyhint="done" aria-label="Lançamento rápido"></div><small id="x-qinfo"></small>'}
    <input id="x-amt" class="amt-in" inputmode="decimal" placeholder="R$ 0,00" aria-label="Valor" value="${moneyIn(t?.amount??P.amount)}">
    ${isEdit?'':'<button class="link" id="x-scan" style="padding:8px 0 0">📷 Ler QR code da nota fiscal</button>'}<div id="x-rcw" style="padding-top:6px"></div><input type="file" id="x-rcf" accept="image/*" class="hidden">
    <label>Categoria</label><div class="chips" id="x-cats"></div>
    <label id="x-wholbl">Quem pagou</label><div class="chips" id="x-who">${S.members.map(m=>`<button class="chip" data-u="${m.user_id}">${avatar(m.user_id,22)} ${esc(m.display_name)}</button>`).join('')}</div>
    <div id="x-walw"><label id="x-wallbl">Pagou com</label><div class="chips" id="x-wal"></div></div>
    <div id="x-instw" class="hidden"><label for="x-inst">Em quantas vezes no cartão</label><input id="x-inst" type="number" min="1" max="36" value="${P.inst||1}" inputmode="numeric"><small class="muted">Digite o valor total da compra. O app divide e põe cada parcela na fatura certa.</small></div>
    <div id="x-scopew"><label>Entra na divisão da casa?</label><div class="chips" id="x-scope"><button class="chip" data-s="casa">Sim, é da casa</button><button class="chip" data-s="pessoal">Não, é pessoal</button></div></div>
    ${evs.length?`<div id="x-evw"><label>Faz parte de um evento?</label><div class="chips" id="x-ev">${evs.map(e=>`<button class="chip" data-e="${e.id}">${esc(e.icon||'🎉')} ${esc(e.name)}</button>`).join('')}</div></div>`:''}
    ${S.cards.some(c=>c.active&&ownerCard(c))?`<label id="x-viaw" class="hidden" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="x-via" style="width:auto;margin:0" ${t?.via_card_id?'checked':''}> Conta da casa: transferir para a dona do cartão (luz, água)</label>`:''}
    <details ${isEdit?'open':''}><summary>Descrição, data e forma de pagamento</summary>
      <label for="x-desc">Descrição</label><input id="x-desc" placeholder="Ex.: mercado da semana" value="${esc(t?.description||P.description||'')}">
      <div class="two"><div><label for="x-date">${t?.card_id&&!t.bill_id?'Data da compra':'Data'}</label><input id="x-date" type="date" value="${(t&&!t.bill_id&&t.purchased_on)||t?.occurred_on||P.occurred_on||defDate}"></div>
      <div><label for="x-pay">Forma</label><select id="x-pay"><option value="">Não informar</option>${PAY.map(p=>`<option ${t?.payment_method===p?'selected':''}>${p}</option>`).join('')}</select></div></div>
    </details>
    <div class="actions">${isEdit?'<button class="btn del" id="x-del">Apagar</button>':''}<button class="btn" id="x-save">Salvar</button></div>${isEdit?`<section class="chat" id="x-chat"><h2>Conversa</h2><div id="x-msgs"><p class="empty">Carregando…</p></div>
    <div class="emo">${['👍','❤️','❓','😬','😂'].map(e=>`<button data-emo="${e}">${e}</button>`).join('')}</div>
    <div class="row2"><input id="x-cin" maxlength="500" placeholder="Pergunte ou comente sobre esse gasto" enterkeyhint="send"><button class="btn sm" id="x-csend">Enviar</button></div></section>`:''}`,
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
      if(isFood&&kind==='despesa'&&!walTouched&&cat){ const tem=w=>temVale(valeDono(who,w),w); const me={va_monthly:tem('va'),vr_monthly:tem('vr')}; const nm=catById(cat)?.name||''; wal=VAFOOD.test(nm)?(me.va_monthly?'va':me.vr_monthly?'vr':'conta'):(me.vr_monthly?'vr':me.va_monthly?'va':'conta'); }
      const opts=kind==='receita'?['conta','va','vr']:['conta',...((isFood||wal==='va'||wal==='vr')?['va','vr']:[]),...S.cards.filter(c=>c.active||'card:'+c.id===wal).map(c=>'card:'+c.id)];
      if(!opts.includes(wal)) wal='conta';
      q('#x-walw').classList.toggle('hidden',opts.length<2);
      q('#x-wal').innerHTML=opts.map(k=>`<button class="chip ${k===wal?'on':''}" data-w="${k}">${k.startsWith('card:')?'💳 '+esc(cardById(k.slice(5))?.name||'Cartão'):(WALI[k]?WALI[k]+' ':'')+WAL[k]}</button>`).join('');
      q('#x-instw').classList.toggle('hidden',isEdit||!wal.startsWith('card:'));
      if(q('#x-viaw')){ const fora=kind==='despesa'&&wal==='conta'; q('#x-viaw').classList.toggle('hidden',!fora); q('#x-viaw').style.display=fora?'flex':'none'; }
      q('#x-wallbl').textContent=kind==='receita'?'Caiu em':'Pagou com';
      q('#x-wholbl').textContent=kind==='receita'?'Quem recebeu':'Quem pagou';
      if(evs.length){ el.querySelectorAll('#x-ev .chip').forEach(b=>b.classList.toggle('on',b.dataset.e===ev)); q('#x-evw').classList.toggle('hidden',kind==='receita'); }
    };
    let viaNaMao=isEdit; const viaSugere=()=>{ const v=q('#x-via'); if(v&&!viaNaMao) v.checked=/(^|\s)(luz|água|agua|iptu|imposto)(\s|$)/i.test(q('#x-desc').value); };
    if(q('#x-via')){ q('#x-via').onchange=()=>{ viaNaMao=true; }; q('#x-desc').addEventListener('input',viaSugere); viaSugere(); }
    q('#k').onclick=e=>{ const b=e.target.closest('button'); if(b){ kind=b.dataset.k; paint(); } };
    let catByHand=isEdit||!!cat;
    if(!isEdit) q('#x-desc').addEventListener('input',()=>{ if(catByHand) return; const s=suggestCat(q('#x-desc').value,kind); if(s!==cat){ cat=s; paint(); } });
    q('#x-cats').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ catByHand=true; cat=cat===b.dataset.c?null:b.dataset.c; if(!walTouched) wal='conta'; paint(); } };
    q('#x-who').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ who=b.dataset.u; paint(); } };
    q('#x-wal').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ wal=b.dataset.w; walTouched=true; paint(); } };
    if(q('#x-scan')) q('#x-scan').onclick=()=>{ close(); scanNota(); };
    if(evs.length) q('#x-ev').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ ev=ev===b.dataset.e?null:b.dataset.e; paint(); } };
    q('#x-scope').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ scope=b.dataset.s; paint(); } };
    paint();
    if(!isEdit) setTimeout(()=>q('#x-amt').focus(),100);
    const save=async()=>{
      const amount=parseMoney(q('#x-amt').value); if(!(amount>0)) return toast('Digite um valor maior que zero');
      const row={household_id:S.hh.id,kind,amount,description:q('#x-desc').value.trim(),occurred_on:q('#x-date').value||todayStr(),payment_method:q('#x-pay').value||null,category_id:cat,paid_by:who,scope:kind==='receita'?'casa':scope};
      const w=q('#x-walw').classList.contains('hidden')?'conta':wal; const cardId=w.startsWith('card:')?w.slice(5):null; row.wallet=cardId?'conta':w; row.card_id=cardId;
      if(q('#x-via')) row.via_card_id=q('#x-via').checked&&kind==='despesa'&&w==='conta'?S.cards.find(c=>c.active&&ownerCard(c)).id:null;
      if(rcChanged) row.receipt_path=rc;
      if(evs.length&&row.kind!=='receita') row.event_id=ev;
      if(!isEdit){ const b=q('#x-save'); if(b.disabled) return; b.disabled=true; const ok=await repetido(row,amount); b.disabled=false; if(!ok) return; }
      let error, msgOk='Salvo';
      if(!isEdit&&cardId){ const c=cardById(cardId); const n=Math.max(1,Math.min(36,parseInt(q('#x-inst').value,10)||1)); const per=Math.floor(amount/n*100)/100; const gid=crypto.randomUUID(); const buy=row.occurred_on;
        const rows=Array.from({length:n},(_,k)=>({...row,amount:k===n-1?Math.round((amount-per*(n-1))*100)/100:per,occurred_on:cardDue(c,buy,k),purchased_on:buy,inst_n:n>1?k+1:null,inst_total:n>1?n:null,group_id:gid,payment_method:'Crédito'}));
        ({error}=await sb.from('transactions').insert(rows)); msgOk=`Cai na fatura de ${MONTHS[+rows[0].occurred_on.slice(5,7)-1]}${n>1?`, ${n}x de ${brl(per)}`:''}`;
      } else if(isEdit&&!t.bill_id&&(cardId||t.card_id)){ // no cartão, a data digitada é a da compra; a fatura sai dela
        const data=row.occurred_on;
        const mudou=data!==(t.purchased_on||t.occurred_on)||cardId!==t.card_id||(cardId&&!t.purchased_on);
        const datas=n=>cardId?{purchased_on:data,occurred_on:cardDue(cardById(cardId),data,(n||1)-1)}:{purchased_on:null,occurred_on:data};
        if(!mudou) delete row.occurred_on; else Object.assign(row,datas(t.inst_n));
        ({error}=await sb.from('transactions').update(row).eq('id',t.id));
        if(!error&&mudou&&t.group_id&&t.inst_total>1){ // as outras parcelas acompanham a data e o cartão
          const {data:irmas}=await sb.from('transactions').select('id,inst_n').eq('group_id',t.group_id).neq('id',t.id);
          for(const p of irmas||[]){ ({error}=await sb.from('transactions').update({...datas(p.inst_n),card_id:cardId,wallet:row.wallet}).eq('id',p.id)); if(error) break; } }
      } else ({error}=isEdit?await sb.from('transactions').update(row).eq('id',t.id):await sb.from('transactions').insert(row));
      if(error) return toast(errText(error)); close(); toast(msgOk); refresh();
    };
    if(isEdit) q('#x-del').onclick=async()=>{ const grp=t.group_id&&t.inst_total>1; if(!confirm(grp?`Apagar a compra inteira (as ${t.inst_total} parcelas)?`:t.bill_id?'Apagar? A conta volta a ficar como a pagar.':'Apagar este lançamento?')) return; const {error}=grp?await sb.from('transactions').delete().eq('group_id',t.group_id):await sb.from('transactions').delete().eq('id',t.id); if(error) return toast(errText(error)); close(); toast('Apagado'); refresh(); };
    // salvar: num lançamento novo, avisa antes de gasto grande e diz em que fatura caiu
    q('#x-save').onclick=async()=>{ if(isEdit) return save();
      const w8=q('#x-walw')?.classList.contains('hidden')?'conta':(q('#x-wal .chip.on')?.dataset.w||'conta'), k8=q('#k button.on')?.dataset.k;
      let due=null; if(k8==='despesa'&&w8.startsWith('card:')){ try{ due=cardDue(cardById(w8.slice(5)),q('#x-date').value||todayStr(),0); }catch{} }
      await bigCheck(); if(due&&due.slice(0,7)!==todayStr().slice(0,7)&&!document.querySelector('#x-save')) setTimeout(()=>toast(`Lançado. Vai na fatura de ${MONTHS[+due.slice(5,7)-1]}.`),400); };
    const bigCheck=async()=>{ const kind=q('#k button.on')?.dataset.k||'despesa'; const amt=parseMoney(q('#x-amt').value);
      const w=q('#x-walw').classList.contains('hidden')?'conta':(q('#x-wal .chip.on')?.dataset.w||'conta'); const lim=bigLimit(); const tb=todayBudget();
      if(bigOk||kind!=='despesa'||!(amt>0)||!lim||amt<lim||w==='va'||w==='vr'||!tb) return save();
      let hit=amt, note='';
      if(w.startsWith('card:')){ const c=cardById(w.slice(5)); const n=Math.max(1,parseInt(q('#x-inst')?.value,10)||1); const due=cardDue(c,q('#x-date').value||todayStr(),0); hit=due.slice(0,7)===monthStart().slice(0,7)?amt/n:0; note=hit?(n>1?` (só a 1ª parcela cai neste mês)`:''):'. Essa compra cai na fatura do mês que vem, então o efeito vem lá'; }
      const after=(tb.avail+tb.spentToday-hit)/tb.left; const drop=tb.perDay-after;
      const acts=q('.actions'); acts.insertAdjacentHTML('beforebegin',`<div class="big-check" id="x-big"><b>Antes de lançar ${brl(amt)}</b><p style="margin:6px 0 0">${hit?`Isso tira ${brl(drop)} por dia do que dá para gastar até o fim do mês: de ${brl(tb.perDay)} para <b>${brl(Math.max(0,after))}</b> por dia${note}.`:`Isso não muda o que dá para gastar neste mês${note}.`}</p>
      <div class="actions" style="margin-top:10px"><button class="btn sm" id="x-bigok">Lançar mesmo assim</button><button class="btn sm sec" id="x-bigwish">Mandar para Vontades</button></div></div>`);
      acts.style.display='none'; q('#x-big').scrollIntoView({behavior:'smooth',block:'center'});
      q('#x-bigok').onclick=()=>{ bigOk=true; save(); };
      q('#x-bigwish').onclick=async()=>{ const name=q('#x-desc').value.trim()||catById(q('#x-cats .chip.on')?.dataset.c)?.name||'Compra'; const {error}=await sb.from('wishes').insert({household_id:S.hh.id,name,price:amt}); if(error) return toast(errText(error)); $('#sheet-root').innerHTML=''; toast('Foi para Vontades. Daqui a 30 dias o app pergunta de novo.'); refresh(true); }; };
    // lançamento rápido por texto
    if(!isEdit){ let tm; q('#x-quick').oninput=e=>{ clearTimeout(tm); const v=e.target.value; tm=setTimeout(()=>{ if(v.trim()) quickApply(el,quickParse(v)); else q('#x-qinfo').textContent=''; },250); };
      q('#x-quick').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); quickApply(el,quickParse(e.target.value)); e.target.blur(); } }; }
    // comprovante
    const paintRc=(busy)=>{ q('#x-rcw').innerHTML=busy?'<span class="muted">Enviando a foto…</span>':rc?`<button class="link" id="x-rcv" style="padding:0">🧾 Ver comprovante</button> <button class="link" id="x-rcx" style="padding:0 0 0 10px;color:var(--muted)">Tirar</button>`:'<button class="link" id="x-rca" style="padding:0">📎 Anexar comprovante</button>';
      q('#x-rca')&&(q('#x-rca').onclick=()=>q('#x-rcf').click()); q('#x-rcv')&&(q('#x-rcv').onclick=()=>showReceipt(rc)); q('#x-rcx')&&(q('#x-rcx').onclick=()=>{ rc=null; rcChanged=true; paintRc(); }); };
    paintRc();
    q('#x-rcf').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; paintRc(true);
      try{ const blob=await shrinkImg(f); const path=`${S.hh.id}/${crypto.randomUUID()}.jpg`; const {error}=await sb.storage.from('comprovantes').upload(path,blob,{contentType:'image/jpeg'}); if(error) throw error; rc=path; rcChanged=true; toast('Comprovante anexado'); }
      catch(err){ toast('Não consegui enviar a foto'); } paintRc(); };
    if(!isEdit&&pre?.quick) setTimeout(()=>q('#x-quick')?.focus(),150);
    // lançar de novo (gastos que se repetem)
    if(!t){ const put=()=>{ if(!favCache?.length||el.querySelector('.again')) return; const anchor=el.querySelector('#x-qinfo')||el.querySelector('#k');
        anchor.insertAdjacentHTML('afterend',`<div class="again" aria-label="Lançar de novo">${favCache.map((f,i)=>`<button data-fav="${i}">${esc(catById(f.category_id)?.icon||'↻')} ${esc(f.description||catById(f.category_id)?.name||'')}</button>`).join('')}</div>`);
        el.querySelector('.again').onclick=e=>{ const b=e.target.closest('[data-fav]'); if(!b) return; const f=favCache[+b.dataset.fav]; const click=sel=>{ const x=q(sel); if(x&&!x.classList.contains('on')) x.click(); };
          click('#k [data-k="despesa"]'); if(f.paid_by) click(`#x-who [data-u="${f.paid_by}"]`); if(f.category_id) click(`#x-cats [data-c="${f.category_id}"]`);
          click(`#x-wal [data-w="${f.card_id?'card:'+f.card_id:(f.wallet||'conta')}"]`); if(f.scope) click(`#x-scope [data-s="${f.scope}"]`);
          q('#x-desc').value=f.description||''; q('#x-amt').value=moneyIn(f.amount); const qi=q('#x-qinfo'); if(qi) qi.textContent=`Última vez foi ${brl(f.amount)}. Ajuste o valor se mudou.`;
          el.querySelectorAll('.again button').forEach(x=>x.style.borderColor=x===b?'var(--acc)':''); q('#x-amt').focus(); q('#x-amt').select(); }; };
      if(favCache) put(); else loadFavs().then(put).catch(()=>{}); }
    // conversa sobre o lançamento
    if(t){ const list=async()=>{ const {data}=await sb.from('tx_comments').select('*').eq('tx_id',t.id).order('created_at'); const box=el.querySelector('#x-msgs'); if(!box) return;
        box.innerHTML=(data||[]).length?data.map(c=>`<div class="msgc ${c.user_id===S.user.id?'me':''}">${esc(c.body)}<small>${esc(memberName(c.user_id)||'')}, ${(d=>`${pad(d.getDate())}/${pad(d.getMonth()+1)} às ${pad(d.getHours())}:${pad(d.getMinutes())}`)(new Date(c.created_at))}</small></div>`).join(''):'<p class="empty">Nenhum comentário. A outra recebe aviso quando você escreve aqui.</p>'; };
      const send=async body=>{ body=body.trim(); if(!body) return; const {error}=await sb.from('tx_comments').insert({household_id:S.hh.id,tx_id:t.id,body}); if(error) return toast(errText(error)); el.querySelector('#x-cin').value=''; S.ccount.set(t.id,(S.ccount.get(t.id)||0)+1); list(); };
      el.querySelector('#x-csend').onclick=()=>send(el.querySelector('#x-cin').value);
      el.querySelector('#x-cin').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); send(e.target.value); } };
      el.querySelector('.emo').onclick=e=>{ const b=e.target.closest('[data-emo]'); if(b) send(b.dataset.emo); };
      list(); }
  });
}

function catForm(c){
  const isEdit=!!c; const avg=isEdit&&c.kind==='despesa'?catAvg(c.id):0;
  sheet(`<h3>${isEdit?esc(c.icon)+' '+esc(c.name):'Nova categoria'}</h3>
    ${isEdit?'':`<label for="c-kind">Tipo</label><select id="c-kind"><option value="despesa">Saída</option><option value="receita">Entrada</option></select>`}
    <div class="two"><div><label for="c-name">Nome</label><input id="c-name" value="${esc(c?.name||'')}"></div><div><label for="c-icon">Emoji</label><input id="c-icon" value="${esc(c?.icon||'📦')}" maxlength="4"></div></div>
    ${!isEdit||c.kind==='despesa'?`<label for="c-lim">Limite por mês (R$). Deixe vazio para não ter limite.</label><input id="c-lim" inputmode="decimal" placeholder="Ex.: 800,00" value="${moneyIn(c?.monthly_limit)}">${avg?`<small class="muted" style="display:block;margin-top:6px">Nos últimos 3 meses, a média foi ${brl(avg)} por mês. <button class="link" id="c-sug" style="padding:0">Usar ${brl(roundUp(avg))}</button></small>`:''}`:''}
    <div class="actions">${isEdit?'<button class="btn del" id="c-del">Apagar</button>':''}<button class="btn" id="c-save">Salvar</button></div>`,
  (el,close)=>{
    if(avg) el.querySelector('#c-sug').onclick=()=>{ el.querySelector('#c-lim').value=moneyIn(roundUp(avg)); };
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
  const isEdit=!!b; let kind=b?.kind||'fixa', card=b?.card_id||'', an=b?.kind==='anual';
  const n=new Date(), cy=n.getFullYear(), cm=n.getMonth()+1; const st0=(b?.start_month||monthStart()).slice(0,7);
  const curInst=v=>{ if(!v) return ''; const [y,m]=v.split('-').map(Number); const i=(cy-y)*12+(cm-m)+1; return i>=1?i:''; };
  sheet(`<h3>${isEdit?'Editar conta':'Nova conta'}</h3>
    <div class="tabs" id="bk"><button data-k="fixa">Todo mês</button><button data-k="parcelada">Parcelada</button><button data-k="anual">Anual</button></div>
    <label for="b-name">Nome</label><input id="b-name" placeholder="Ex.: aluguel, internet, geladeira" value="${esc(b?.name||'')}">
    <div class="two"><div><label for="b-amt" id="b-amtlbl">Valor (R$)</label><input id="b-amt" inputmode="decimal" placeholder="0,00" value="${moneyIn(b?.amount)}"></div>
    <div id="b-dayw"><label for="b-day">Vence no dia</label><input id="b-day" type="number" min="1" max="31" value="${b?.due_day||10}"></div></div>
    <div class="two"><div><label for="b-start" id="b-startlbl">Começa em</label><input id="b-start" type="month" value="${st0}"></div>
    <div id="b-instw"><label for="b-inst">Quantas parcelas</label><input id="b-inst" type="number" min="1" max="120" value="${b?.installments||''}" placeholder="Ex.: 10"><label for="b-now">Parcela de ${MONTHS[cm-1].toLowerCase()}</label><input id="b-now" type="number" min="1" max="120" placeholder="Ex.: 8" value="${curInst(st0)}"></div></div>
    ${S.cards.length?`<label>Como paga</label><div class="chips" id="b-card"><button class="chip" data-k="">Boleto, Pix ou débito</button>${S.cards.map(k=>`<button class="chip" data-k="${k.id}">💳 ${esc(k.name)}</button>`).join('')}</div><small class="muted" id="b-cardhelp"></small><div id="b-whow"><label for="b-who">Quem paga essa compra</label><select id="b-who">${whoOpts(b?.paid_by||S.user.id)}</select></div>`:''}
    <label for="b-cat">Categoria</label><select id="b-cat">${catOpts('despesa',b?.category_id)}</select>
    ${isEdit&&kind==='fixa'?`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="b-active" ${b.active?'checked':''} style="width:auto"> Conta ativa</label>`:''}
    <div class="actions">${isEdit?'<button class="btn del" id="b-del">Apagar</button>':''}<button class="btn" id="b-save">Salvar</button></div>`,
  (el,close)=>{
    const setK=k=>{ kind=k; el.querySelectorAll('#bk button').forEach(x=>x.classList.toggle('on',x.dataset.k===k)); el.querySelector('#b-instw').classList.toggle('hidden',k!=='parcelada'); el.querySelector('#b-amtlbl').textContent=k==='parcelada'?'Valor da parcela (R$)':'Valor (R$)'; el.querySelector('#b-startlbl').textContent=k==='parcelada'?'Primeira parcela em':'Começa em'; };
    el.querySelectorAll('#bk button:not([data-k="anual"])').forEach(x=>x.onclick=()=>setK(x.dataset.k)); setK(kind);
    // conta anual: escolhida pelo terceiro botão
    const bk=el.querySelector('#bk'); const setAn=()=>{ if(!an) return; bk.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.k==='anual')); el.querySelector('#b-instw').classList.add('hidden'); el.querySelector('#b-amtlbl').textContent='Valor (R$)'; el.querySelector('#b-startlbl').textContent='Vence em (mês)'; };
    bk.addEventListener('click',e=>{ const x=e.target.closest('button'); if(!x) return; an=x.dataset.k==='anual'; setAn(); }); setAn();
    // parcelada: dizer a parcela deste mês ajusta o mês de início
    const st=el.querySelector('#b-start'), now=el.querySelector('#b-now');
    now.oninput=()=>{ const k=parseInt(now.value,10); if(!(k>=1)) return; const d=new Date(cy,cm-1-(k-1),1); st.value=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; };
    st.addEventListener('change',()=>{ now.value=curInst(st.value); });
    const paintCard=()=>{ el.querySelectorAll('#b-card .chip').forEach(x=>x.classList.toggle('on',x.dataset.k===card)); el.querySelector('#b-dayw').classList.toggle('hidden',!!card); el.querySelector('#b-whow')?.classList.toggle('hidden',!card); const h=el.querySelector('#b-cardhelp'); if(h) h.textContent=card?'Cai sozinha na fatura do cartão todo mês. Não precisa marcar como paga.':''; };
    if(el.querySelector('#b-card')){ el.querySelector('#b-card').onclick=e=>{ const x=e.target.closest('.chip'); if(x){ card=x.dataset.k; paintCard(); } }; paintCard(); }
    el.querySelector('#b-save').onclick=async()=>{
      const name=el.querySelector('#b-name').value.trim(), amount=parseMoney(el.querySelector('#b-amt').value), due_day=parseInt(el.querySelector('#b-day').value,10), sm=el.querySelector('#b-start').value;
      if(!name) return toast('Dê um nome à conta'); if(!(amount>0)) return toast('Digite um valor maior que zero'); if(!(due_day>=1&&due_day<=31)) return toast('O dia vai de 1 a 31'); if(!sm) return toast('Escolha o mês de início');
      let installments=null; if(kind==='parcelada'&&!an){ installments=parseInt(el.querySelector('#b-inst').value,10); if(!(installments>0)) return toast('Diga quantas parcelas são'); }
      const row={name,amount,due_day:card?(S.cards.find(k=>k.id===card)?.due_day||due_day):due_day,kind,installments,start_month:sm+'-01',category_id:el.querySelector('#b-cat').value||null,card_id:card||null,paid_by:card?el.querySelector('#b-who').value:null};
      const act=el.querySelector('#b-active'); if(act) row.active=act.checked;
      if(an) row.kind='anual';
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
      ${S.cards.length?`<div id="ba-cardbox" style="margin-top:14px;padding:12px;border:1px solid var(--line);border-radius:14px"><b>Foi no cartão de crédito?</b><br><small class="muted">Toque no cartão e essa conta passa a cair sozinha na fatura, todo mês.</small><div class="chips" style="margin-top:8px">${S.cards.map(k=>`<button class="chip" data-tocard="${k.id}">💳 ${esc(k.name)}</button>`).join('')}</div></div>`:''}
      <div class="actions"><button class="btn sec" id="ba-edit">Editar conta</button><button class="btn" id="ba-pay-btn">Marcar como paga</button></div>`}`,
  (el,close)=>{
    el.querySelector('#ba-edit').onclick=()=>{ close(); billForm(S.bills.find(x=>x.id===id)); };
    if(b.paid) el.querySelector('#ba-undo').onclick=async()=>{ const {error}=await sb.from('transactions').delete().eq('id',S.billPaid.get(id)); if(error) return toast(errText(error)); close(); toast('Pagamento desfeito'); refresh(); };
    if(!b.paid&&S.cards.length){ const box=el.querySelector('#ba-cardbox'), pay=el.querySelector('#ba-pay');
      pay.addEventListener('change',()=>{ box.style.borderColor=pay.value==='Crédito'?'var(--acc)':''; if(pay.value==='Crédito') box.scrollIntoView({behavior:'smooth',block:'center'}); });
      box.querySelectorAll('[data-tocard]').forEach(x=>x.onclick=async()=>{ const c=S.cards.find(k=>k.id===x.dataset.tocard); const who=el.querySelector('#ba-who')?.value||S.user.id;
        const {error}=await sb.from('bills').update({card_id:c.id,paid_by:who,due_day:c.due_day}).eq('id',id); if(error) return toast(errText(error));
        document.querySelector('#sheet-root').innerHTML=''; toast(`Pronto. Agora entra na fatura do ${c.name}.`); refresh(true); }); }
    if(!b.paid) el.querySelector('#ba-pay-btn').onclick=async()=>{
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
function loanAction(l){ if(!l) return; const pays=S.loanPays.filter(p=>p.loan_id===l.id), left=loanLeft(l), pd=loanPaid(l);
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
  }); }

function shrink(file){ return new Promise((res,rej)=>{ const img=new Image(); img.onload=()=>{ const s=Math.min(img.width,img.height), c=document.createElement('canvas'); c.width=c.height=320; c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,320,320); URL.revokeObjectURL(img.src); c.toBlob(b=>b?res(b):rej(new Error('Não consegui ler essa imagem.')),'image/jpeg',.85); }; img.onerror=()=>rej(new Error('Não consegui ler essa imagem. Tente uma foto em JPG ou PNG.')); img.src=URL.createObjectURL(file); }); }
function settings(){
  const me=S.members.find(m=>m.user_id===S.user.id);
  sheet(`<h3>Ajustes</h3>
    <div class="pfp">${avatar(S.user.id,56)}<div><button class="btn sm sec" id="s-photo">${S.avatars[S.user.id]?'Trocar foto':'Adicionar foto'}</button><input type="file" id="s-file" accept="image/*" hidden></div></div>
    <label for="s-me">Seu nome</label><input id="s-me" value="${esc(me?.display_name||'')}">
    <label for="s-hh">Nome da casa</label><input id="s-hh" value="${esc(S.hh.name)}">
    <div class="two"><div><label for="s-va">Seu vale-alimentação (R$/mês)</label><input id="s-va" inputmode="decimal" placeholder="Não recebo" value="${moneyIn(me?.va_monthly)}"></div><div><label for="s-vr">Seu vale-refeição (R$/mês)</label><input id="s-vr" inputmode="decimal" placeholder="Não recebo" value="${moneyIn(me?.vr_monthly)}"></div></div>
    <div style="margin-top:14px"><button class="btn sec" id="s-save">Salvar</button></div>
    <label>Modo simples neste celular</label><div class="chips" id="s-simple"><button class="chip" data-s="1">Ligado</button><button class="chip" data-s="0">Desligado</button></div><small class="muted" style="display:block">Mostra só o essencial: quanto dá para gastar, contas da semana e o botão Lançar.</small><label>Aparência</label><div class="chips" id="s-theme">${[['auto','Automático'],['claro','Claro'],['escuro','Escuro']].map(([k,l])=>`<button class="chip ${getTheme()===k?'on':''}" data-t="${k}">${l}</button>`).join('')}</div>
    <small class="muted">Automático segue o modo do celular.</small>
    ${avisosHtml()}
    ${securityHtml()}<section><h2>Quem está na casa</h2>${S.members.map(m=>`<div class="split">${avatar(m.user_id,36)}<div class="t"><b>${esc(m.display_name)}</b>${m.user_id===S.user.id?'<small>você</small>':''}</div></div>`).join('')}
    ${S.members.length<2?`<p class="muted" style="font-size:14.5px">Para trazer a outra pessoa: ela cria uma conta no A Duas e digita este código.</p><div class="code">${esc(S.hh.invite_code)}</div><button class="btn sm sec" id="s-copy">Enviar convite</button>`:''}</section>
    <div class="actions"><button class="btn del" id="s-out">Sair da conta</button></div>
    <p class="muted" style="font-size:13px;margin-top:14px">Conectada como ${esc(S.user.email)}</p>`,
  (el,close)=>{
    el.querySelector('#s-theme').onclick=e=>{ const b=e.target.closest('.chip'); if(!b) return; try{ localStorage.setItem('tema',b.dataset.t); }catch{} applyTheme(); el.querySelectorAll('#s-theme .chip').forEach(x=>x.classList.toggle('on',x===b)); };
    bindAvisos(el);
    { const me=S.members.find(m=>m.user_id===S.user.id)||{}; let on=me.remind!==false, wk=me.weekly!==false;
      const pr=()=>el.querySelectorAll('#s-remind .chip').forEach(b=>b.classList.toggle('on',(b.dataset.r==='1')===on)); pr();
      el.querySelector('#s-remind').onclick=async e=>{ const b=e.target.closest('.chip'); if(!b) return; on=b.dataset.r==='1'; pr();
        const {error}=await sb.from('members').update({remind:on}).eq('household_id',S.hh.id).eq('user_id',S.user.id); if(error) toast(errText(error)); else { me.remind=on; toast(on?'Lembrete ligado':'Lembrete desligado'); } };
      const pw=()=>el.querySelectorAll('#s-weekly .chip').forEach(b=>b.classList.toggle('on',(b.dataset.w==='1')===wk)); pw();
      el.querySelector('#s-weekly').onclick=async e=>{ const b=e.target.closest('.chip'); if(!b) return; wk=b.dataset.w==='1'; pw(); const {error}=await sb.from('members').update({weekly:wk}).eq('household_id',S.hh.id).eq('user_id',S.user.id); if(error) toast(errText(error)); else me.weekly=wk; }; }
    el.querySelector('#s-big').onchange=async e=>{ const v=e.target.value.trim()?parseMoney(e.target.value):0; if(!(v>=0)) return toast('Valor inválido'); const {error}=await sb.from('households').update({big_tx:v}).eq('id',S.hh.id); if(error) return toast(errText(error)); S.hh.big_tx=v; toast(v?`Aviso para gastos acima de ${brl(v)}`:'Aviso desligado'); };
    el.querySelector('#s-moment').onclick=()=>{ $('#sheet-root').innerHTML=''; momentSetup(); };
    const ps=()=>el.querySelectorAll('#s-simple .chip').forEach(b=>b.classList.toggle('on',(b.dataset.s==='1')===simpleOn())); ps();
    el.querySelector('#s-simple').onclick=e=>{ const b=e.target.closest('.chip'); if(!b) return; setSimple(b.dataset.s==='1'); ps(); render(); };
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
