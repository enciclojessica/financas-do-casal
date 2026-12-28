/* ---------- entradas fixas ---------- */
const incLaunched=id=>S.tx.some(t=>t.income_id===id);
function incomesHtml(){
  return `<section><h2>Entradas fixas <small>caem sozinhas</small></h2>${S.incomes.length?S.incomes.map(i=>`<button class="row" data-x2="inc:${i.id}">${avatar(i.user_id,40)}<span class="t"><div>${esc(i.name)}</div><small>${parts(['todo dia '+i.day,i.wallet!=='conta'?WAL[i.wallet]:'',i.variable?'valor muda, o app pergunta':'',i.active?'':'pausada'])}</small></span><span class="v in">${i.variable?'~ ':''}${brl(i.amount)}</span></button>`).join(''):'<p class="empty">Cadastre o salário de cada uma e outras entradas que se repetem. Elas entram sozinhas no dia certo.</p>'}<button class="btn sec loanbtn" data-x2="incnew">Cadastrar entrada fixa</button></section>`;
}
function incomeForm(i){
  const isEdit=!!i; let who=i?.user_id||S.user.id, wal=i?.wallet||'conta', vari=!!i?.variable;
  sheet(`<h3>${isEdit?'Editar entrada fixa':'Nova entrada fixa'}</h3>
    <label for="i-name">Nome</label><input id="i-name" placeholder="Ex.: salário, vale-refeição" value="${esc(i?.name||'')}">
    <div class="two"><div><label for="i-amt">Valor (R$)</label><input id="i-amt" inputmode="decimal" value="${moneyIn(i?.amount)}"></div><div><label for="i-day">Cai todo dia</label><input id="i-day" type="number" min="1" max="31" value="${i?.day||5}"></div></div>
    <label>De quem</label><div class="chips" id="i-who">${S.members.map(m=>`<button class="chip" data-u="${m.user_id}">${avatar(m.user_id,22)} ${esc(m.display_name)}</button>`).join('')}</div>
    <label>Cai em</label><div class="chips" id="i-wal">${Object.entries(WAL).map(([k,l])=>`<button class="chip" data-w="${k}">${WALI[k]?WALI[k]+' ':''}${l}</button>`).join('')}</div>
    <label>O valor</label><div class="chips" id="i-var"><button class="chip" data-v="0">É sempre o mesmo</button><button class="chip" data-v="1">Muda todo mês</button></div>
    <small class="muted" id="i-help"></small>
    <label for="i-cat">Categoria</label><select id="i-cat">${catOpts('receita',i?.category_id)}</select>
    ${isEdit?`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="i-act" ${i.active?'checked':''} style="width:auto"> Ativa</label>`:''}
    <div class="actions">${isEdit?'<button class="btn del" id="i-del">Apagar</button>':''}<button class="btn" id="i-save">Salvar</button></div>`,
  (el,close)=>{ const q=x=>el.querySelector(x);
    const paint=()=>{ el.querySelectorAll('#i-who .chip').forEach(b=>b.classList.toggle('on',b.dataset.u===who)); el.querySelectorAll('#i-wal .chip').forEach(b=>b.classList.toggle('on',b.dataset.w===wal)); el.querySelectorAll('#i-var .chip').forEach(b=>b.classList.toggle('on',(b.dataset.v==='1')===vari));
      q('#i-help').textContent=vari?'No dia, o app pergunta quanto caiu e você confirma o valor.':'Entra sozinha no dia, com esse valor.'; };
    q('#i-who').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ who=b.dataset.u; paint(); } };
    q('#i-wal').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ wal=b.dataset.w; paint(); } };
    q('#i-var').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ vari=b.dataset.v==='1'; paint(); } }; paint();
    q('#i-save').onclick=async()=>{ const name=q('#i-name').value.trim(), amount=parseMoney(q('#i-amt').value), day=parseInt(q('#i-day').value,10);
      if(!name) return toast('Dê um nome'); if(!(amount>0)) return toast('Digite um valor maior que zero'); if(!(day>=1&&day<=31)) return toast('O dia vai de 1 a 31');
      const row={name,amount,day,user_id:who,wallet:wal,variable:vari,category_id:q('#i-cat').value||null}; const a=q('#i-act'); if(a) row.active=a.checked;
      const {error}=isEdit?await sb.from('incomes').update(row).eq('id',i.id):await sb.from('incomes').insert({...row,household_id:S.hh.id});
      if(error) return toast(errText(error)); close(); toast('Entrada salva'); refresh(true); };
    if(isEdit) q('#i-del').onclick=async()=>{ if(!confirm('Apagar esta entrada fixa? O que já entrou continua no extrato.')) return; await sb.from('incomes').delete().eq('id',i.id); close(); refresh(true); };
  });
}
function incomePromptHtml(){
  if(curMonthIdx()!==0) return ''; const today=new Date().getDate();
  const ask=S.incomes.filter(i=>i.active&&incValendo(i)&&i.variable&&i.day<=today&&!incLaunched(i.id)); if(!ask.length) return '';
  return `<div class="card"><h3>Caiu?</h3><small class="muted">Entradas que mudam de valor. Confira e confirme.</small>${ask.map(i=>`<div class="split">${avatar(i.user_id,36)}<div class="t"><b>${esc(i.name)}</b><small>todo dia ${i.day}</small></div><input id="ip-${i.id}" inputmode="decimal" value="${moneyIn(i.amount)}" style="width:110px;padding:9px 10px"><button class="btn sm" data-x2="incok:${i.id}">Caiu</button></div>`).join('')}</div>`;
}
/* ---------- eventos ---------- */
function eventsHtml(){ const act=S.events.filter(e=>e.active), old=S.events.filter(e=>!e.active);
  const nov=S.m>=11&&!S.events.some(e=>/natal/i.test(e.name));
  return `<section><h2>Eventos <small>gastos de época</small></h2>${act.map(evRow).join('')}${!act.length?'<p class="empty">Natal, viagem, aniversário: junte gastos de várias categorias e dê um teto para o evento.</p>':''}
  <div class="actions" style="margin-top:10px">${nov?`<button class="btn sm" data-x2="evnatal">🎄 Criar Natal ${S.y}</button>`:''}<button class="btn sm sec" data-x2="evnew">Criar evento</button></div>
  ${old.length?`<details><summary>Encerrados (${old.length})</summary>${old.map(evRow).join('')}</details>`:''}</section>`; }
function evRow(e){ const s=S.evSpent.get(e.id)||0, b=+e.budget||0;
  return `<button class="row cat" data-x2="ev:${e.id}"><span class="ic">${esc(e.icon||'🎉')}</span><span class="t"><span class="spaced"><span>${esc(e.name)}</span><span class="v">${brl(s)}${b?` <small class="muted">de ${brl(b)}</small>`:''}</span></span>${b?barHtml(s/b)+(s>b?`<small class="out">Passou ${brl(s-b)} do teto</small>`:`<small>Ainda cabe ${brl(b-s)}</small>`):'<small>Sem teto</small>'}</span></button>`; }
function eventForm(e,pre){
  const isEdit=!!e; const P=pre||{};
  sheet(`<h3>${isEdit?'Editar evento':'Novo evento'}</h3>
    <div class="two"><div><label for="v-name">Nome</label><input id="v-name" placeholder="Ex.: Viagem de férias" value="${esc(e?.name||P.name||'')}"></div><div><label for="v-icon">Emoji</label><input id="v-icon" maxlength="4" value="${esc(e?.icon||P.icon||'🎉')}"></div></div>
    <label for="v-bud">Teto para o evento (R$)</label><input id="v-bud" inputmode="decimal" placeholder="Opcional" value="${moneyIn(e?.budget)}">
    <small class="muted">Na hora de lançar um gasto, escolha o evento. Ele continua contando na categoria normal.</small>
    ${isEdit?`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="v-act" ${e.active?'checked':''} style="width:auto"> Evento em andamento</label>`:''}
    ${isEdit?`<section style="margin-top:16px"><h2>Gastos do evento</h2><div id="v-list"><p class="empty">Carregando…</p></div></section>`:''}
    <div class="actions">${isEdit?'<button class="btn del" id="v-del">Apagar</button>':''}<button class="btn" id="v-save">Salvar</button></div>`,
  async(el,close)=>{ const q=x=>el.querySelector(x);
    q('#v-save').onclick=async()=>{ const name=q('#v-name').value.trim(); if(!name) return toast('Dê um nome'); const bv=q('#v-bud').value.trim(); const b=bv?parseMoney(bv):null; if(bv&&!(b>0)) return toast('Digite um teto maior que zero');
      const row={name,icon:q('#v-icon').value.trim()||'🎉',budget:b}; const a=q('#v-act'); if(a) row.active=a.checked;
      const {error}=isEdit?await sb.from('events').update(row).eq('id',e.id):await sb.from('events').insert({...row,household_id:S.hh.id}); if(error) return toast(errText(error)); close(); toast('Evento salvo'); refresh(true); };
    if(isEdit){ q('#v-del').onclick=async()=>{ if(!confirm('Apagar o evento? Os gastos continuam no extrato.')) return; await sb.from('events').delete().eq('id',e.id); close(); refresh(true); };
      const {data}=await sb.from('transactions').select('*').eq('event_id',e.id).order('occurred_on',{ascending:false}); const l=q('#v-list'); if(l) l.innerHTML=(data||[]).length?data.map(txRow).join(''):'<p class="empty">Nenhum gasto ainda.</p>'; }
  });
}

/* ---------- limite sugerido ---------- */
function catAvg(id){ const tot=[]; for(let k=1;k<=3;k++){ const [y,m]=addMonths(S.y,S.m,-k); const p=ymd(y,m,1).slice(0,7); tot.push(S.hist.filter(t=>t.kind==='despesa'&&t.category_id===id&&t.occurred_on.startsWith(p)).reduce((a,t)=>a+ +t.amount,0)); }
  const n=tot.filter(v=>v>0).length; return n?tot.reduce((a,b)=>a+b,0)/n:0; }
const roundUp=v=>v>=100?Math.ceil(v/50)*50:Math.ceil(v/10)*10;
function suggestHtml(){ const list=S.cats.filter(c=>c.kind==='despesa'&&!(c.monthly_limit>0)).map(c=>({c,a:catAvg(c.id)})).filter(x=>x.a>0).sort((a,b)=>b.a-a.a);
  if(!list.length) return '';
  return `<div class="card" id="sugcard"><h3>Limite sugerido</h3><small class="muted">Pela média dos últimos 3 meses. Toque em Usar para virar o limite da categoria.</small>${list.map(x=>`<div class="split"><div class="t"><b style="filter:none">${esc(x.c.icon)} ${esc(x.c.name)}</b><small>média de ${brl(x.a)} por mês</small></div><button class="btn sm sec" data-sug="${x.c.id}:${roundUp(x.a)}">Usar ${brl(roundUp(x.a))}</button></div>`).join('')}${list.length>1?`<button class="btn sm" style="margin-top:10px" data-sug="all">Usar em todas</button>`:''}</div>`; }

/* ---------- 4. comparação com o mês anterior ---------- */
function prevByCat(){ const [py,pm]=addMonths(S.y,S.m,-1); const p=ymd(py,pm,1).slice(0,7); const m=new Map();
  S.hist.filter(t=>t.kind==='despesa'&&t.occurred_on.startsWith(p)).forEach(t=>m.set(t.category_id,(m.get(t.category_id)||0)+ +t.amount)); return {m,pm}; }
function cmpHtml(id){ const {m,pm}=prevByCat(); const p=m.get(id)||0; if(!p) return ''; const c=spentByCat().get(id)||0; const live=isCur(); const n=new Date(); const frac=live?n.getDate()/daysIn(S.y,S.m):1;
  let txt, cls='';
  if(live){ if(c>p){ txt=`Já passou ${MONTHS[pm-1]} (${brl(p)})`; cls='up'; } else { txt=`Em ${MONTHS[pm-1]} foi ${brl(p)}${frac<.95&&p-c>0.005?`, falta ${brl(p-c)} para igualar`:''}`; } }
  else { const v=Math.round((c-p)/p*100); txt=v===0?`Igual a ${MONTHS[pm-1]}`:`${v>0?'+':''}${v}% em relação a ${MONTHS[pm-1]}`; cls=v>0?'up':v<0?'down':''; }
  return `<small class="cmp ${cls}">${txt}</small>`; }

/* ---------- comparativo "até o mesmo dia" (extrato) ---------- */
// Mês em aberto (atual ou futuro): conta as compras feitas até hoje, contra as do mês anterior até o mesmo dia do mês passado.
// Mês encerrado: compara os dois meses inteiros.
function compareData(){
  const [py,pm]=addMonths(S.y,S.m,-1), open=curMonthIdx()>=0;
  const n=new Date(), [cy,cm]=addMonths(n.getFullYear(),n.getMonth()+1,-1);
  const cutNow=todayStr(), cutPrev=ymd(cy,cm,Math.min(n.getDate(),daysIn(cy,cm)));
  const sum=(y,m,cut)=>{ const p=ymd(y,m,1).slice(0,7), cats=new Map(); let tot=0, all=0;
    for(const t of S.hist){ if(t.kind!=='despesa'||!t.occurred_on.startsWith(p)) continue; const a=+t.amount; all+=a;
      if(cut&&(t.purchased_on||t.occurred_on)>cut) continue; tot+=a; cats.set(t.category_id,(cats.get(t.category_id)||0)+a); }
    return {tot,all,cats}; };
  return {open,pm,cutNow,cutPrev,cur:sum(S.y,S.m,open?cutNow:null),prev:sum(py,pm,open?cutPrev:null)};
}
function compareHtml(){
  const {open,pm,cutNow,cutPrev,cur,prev}=compareData();
  if(!cur.all&&!prev.all) return '';
  const Cap=s=>s[0].toUpperCase()+s.slice(1), mes=MONTHS[S.m-1], ant=MONTHS[pm-1];
  const diff=v=>Math.abs(v)<0.005?'<span class="muted">igual</span>':`<b class="${v>0?'out':'in'}">${brl(Math.abs(v))} a ${v>0?'mais':'menos'}</b>`;
  const ids=[...new Set([...cur.cats.keys(),...prev.cats.keys()])];
  const rows=ids.map(id=>({c:catById(id),a:cur.cats.get(id)||0,b:prev.cats.get(id)||0})).sort((x,y)=>Math.abs(y.a-y.b)-Math.abs(x.a-x.b));
  const line=r=>`<div class="spaced cmpline"><span>${esc(r.c?.icon||'📦')} ${esc(r.c?.name||'Sem categoria')}<small class="muted">${brl(r.b)} → ${brl(r.a)}</small></span>${diff(r.a-r.b)}</div>`;
  let head;
  if(!prev.tot) head=`<p>Não há gastos lançados em ${ant}${open?' até '+shortDate(cutPrev):''} para comparar.</p>`;
  else { const d=cur.tot-prev.tot, pc=Math.round(Math.abs(d)/prev.tot*100);
    head=`<p>${open?`${Cap(ant)}, até ${shortDate(cutPrev)}: <b>${brl(prev.tot)}</b><br>${Cap(mes)}, até ${shortDate(cutNow)}: <b>${brl(cur.tot)}</b><br>`:`${Cap(ant)}: <b>${brl(prev.tot)}</b><br>${Cap(mes)}: <b>${brl(cur.tot)}</b><br>`}
      ${Math.abs(d)<0.005?'Mesmo valor nos dois.':`${d>0?'Gastaram':'Economizaram'} <b class="${d>0?'out':'in'}">${brl(Math.abs(d))}</b> (${pc}% a ${d>0?'mais':'menos'}).`}</p>`; }
  const foot=open&&prev.all?`<p class="cmpfoot">${Cap(ant)} ${pm===new Date().getMonth()+1?'está em':'fechou em'} <b>${brl(prev.all)}</b>. ${Cap(mes)} já tem <b>${brl(cur.all)}</b> lançados, contando parcelas e contas que ainda vão vencer.</p>`:'';
  return `<div class="card" id="cmpcard"><h3>Comparativo de ${mes} com ${ant}</h3>${head}
    ${prev.tot&&rows.length?rows.slice(0,5).map(line).join('')+(rows.length>5?`<details><summary>Ver as outras ${rows.length-5} categorias</summary>${rows.slice(5).map(line).join('')}</details>`:''):''}${foot}</div>`;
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
