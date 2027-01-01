/* ---------- 1. quanto dá para gastar hoje ---------- */
function todayBudget(){ if(!isCur()) return null; const d=new Date().getDate(), D=daysIn(S.y,S.m), t=todayStr();
  const mt=S.tx.filter(isMoney); const rec=mt.filter(x=>x.kind==='receita').reduce((a,x)=>a+ +x.amount,0), des=mt.filter(x=>x.kind==='despesa').reduce((a,x)=>a+ +x.amount,0);
  const inc=(S.incomes||[]).filter(i=>i.active&&i.wallet==='conta'&&!S.tx.some(x=>x.income_id===i.id)).reduce((a,i)=>a+ +i.amount,0);
  const bills=monthBills().filter(b=>!b.paid&&!b.card_id).reduce((a,b)=>a+ +b.amount,0);
  const spentToday=mt.filter(x=>x.kind==='despesa'&&!x.bill_id&&(x.purchased_on||x.occurred_on)===t&&!x.inst_n).reduce((a,x)=>a+ +x.amount,0);
  const avail=rec-des+inc-bills; const left=D-d+1; const perDay=(avail+spentToday)/left;
  return {avail,perDay,leftToday:perDay-spentToday,spentToday,left,inc}; }
function todayHtml(){ const b=todayBudget(); if(!b) return ''; if(!S.tx.length&&!(S.incomes||[]).length) return '';
  if(b.avail+b.spentToday<=0) return `<div class="today-card"><small>Para gastar hoje</small><div class="n">R$ 0</div><small>O dinheiro do mês já está todo comprometido. Se puderem, segurem os gastos que não são essenciais até o próximo pagamento.</small></div>`;
  return `<div class="today-card"><small>Ainda dá para gastar hoje</small><div class="n">${b.leftToday>=0?brl(b.leftToday):'R$ 0'}</div><small>${b.leftToday<0?`Hoje já passou ${brl(-b.leftToday)} do ritmo. Tudo bem: amanhã o valor se ajusta. `:''}São ${brl(b.perDay)} por dia nos ${b.left} dias que faltam${b.inc?', contando com as entradas que ainda vão cair':''}.</small></div>`; }
/* ---------- 2. sobra do mês para a caixinha ---------- */
function sobraHtml(){ const s=S.prevSobra; if(!s||!isCur()) return '';
  return `<div class="card"><h3>Sobrou ${brl(s.v)} em ${MONTHS[s.m-1]}</h3><small class="muted">Antes que esse dinheiro se dilua no mês, que tal guardar uma parte?</small><div class="actions" style="margin-top:10px"><button class="btn sm" data-x4="sobra">Guardar numa caixinha</button><button class="btn sm sec" data-x4="sobrano">Agora não</button></div></div>`; }
function sobraForm(){ const s=S.prevSobra; const goals=S.goals.filter(g=>g.kind==='junta'||g.owner===S.user.id); if(!goals.length) return toast('Crie uma caixinha primeiro, em Caixinhas');
  let gid=(goals.find(g=>/casa|entrada/i.test(g.name))||goals[0]).id;
  sheet(`<h3>Guardar a sobra de ${MONTHS[s.m-1]}</h3><label>Em qual caixinha</label><div class="chips" id="sb-g">${goals.map(g=>`<button class="chip" data-g="${g.id}">${esc(g.icon)} ${esc(g.name)}</button>`).join('')}</div>
    <label for="sb-v">Quanto guardar (R$)</label><input id="sb-v" inputmode="decimal" value="${moneyIn(s.v)}">
    <div class="chips" id="sb-p" style="margin-top:8px">${[25,50,100].map(p=>`<button class="chip" data-p="${p}">${p===100?'Tudo':p+'%'}</button>`).join('')}</div>
    <small class="muted">Guardar só uma parte já ajuda. O que ficar continua no saldo de vocês.</small>
    <div class="actions"><button class="btn" id="sb-ok">Guardar</button></div>`,(el,close)=>{ const q=x=>el.querySelector(x);
    const paint=()=>el.querySelectorAll('#sb-g .chip').forEach(b=>b.classList.toggle('on',b.dataset.g===gid)); paint();
    q('#sb-g').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ gid=b.dataset.g; paint(); } };
    q('#sb-p').onclick=e=>{ const b=e.target.closest('.chip'); if(b) q('#sb-v').value=moneyIn(Math.floor(s.v*+b.dataset.p/100)); };
    q('#sb-ok').onclick=async()=>{ const v=parseMoney(q('#sb-v').value); if(!(v>0)) return toast('Digite um valor maior que zero');
      const {error}=await sb.from('goal_entries').insert({goal_id:gid,household_id:S.hh.id,amount:v,occurred_on:todayStr(),note:'Sobra de '+MONTHS[s.m-1]}); if(error) return toast(errText(error));
      S.prevSobra=null; close(); toast('Guardado na caixinha'); refresh(true); }; }); }
document.addEventListener('click',async e=>{ const el=e.target.closest('[data-x4]'); if(!el) return; const k=el.dataset.x4;
  if(k==='sobra') return sobraForm();
  if(k==='sobrano'){ try{ localStorage.setItem('sobra-'+S.hh.id+'-'+S.prevSobra.key,'1'); }catch{} S.prevSobra=null; render(); } });

/* ---------- previsão do mês ---------- */
function forecast(){
  if(curMonthIdx()!==0) return null; const n=new Date(), d=n.getDate(), D=daysIn(S.y,S.m);
  const soma=k=>S.tx.filter(t=>isMoney(t)&&t.kind===k).reduce((a,t)=>a+ +t.amount,0), rec=soma('receita'), des=soma('despesa'); // vale não conta como dinheiro
  const daily=S.tx.filter(t=>isMoney(t)&&t.kind==='despesa'&&!t.bill_id&&!t.card_id&&+t.occurred_on.slice(8,10)<=d).reduce((a,t)=>a+ +t.amount,0)/Math.max(d,1);
  const incs=S.incomes.filter(i=>i.active&&incValendo(i)&&isMoney(i)&&!incLaunched(i.id)&&(i.variable||i.day>d));
  const bills=monthBills().filter(b=>!b.paid&&!b.card_id);
  const fats=faturas().filter(f=>!f.paid&&f.total&&f.due.slice(0,10)>todayStr());
  let bal=rec-des, neg=null, back=null, minB=bal;
  for(let k=d+1;k<=D;k++){ incs.filter(i=>Math.min(i.day,D)===k||(i.variable&&i.day<=d&&k===d+1)).forEach(i=>bal+= +i.amount); bills.filter(b=>+b.due.slice(8,10)===k).forEach(b=>bal-= +b.amount); bal-=daily;
    if(bal<0&&neg===null) neg=k; if(neg!==null&&back===null&&bal>=0) back=k; minB=Math.min(minB,bal); }
  return {end:bal,daily,inc:incs.reduce((a,i)=>a+ +i.amount,0),bills:bills.reduce((a,b)=>a+ +b.amount,0),neg,back,fats};
}
function forecastHtml(){ const f=forecast(); if(!f) return ''; if(!S.tx.length&&!S.incomes.length) return '';
  return `<div class="card"><h3>Previsão do mês</h3><p style="margin:6px 0 0">Se continuarem gastando uns ${brl(f.daily)} por dia, fecham ${MONTHS[S.m-1]} com <b class="${f.end<0?'out':'in'}">${f.end<0?'− ':''}${brl(Math.abs(f.end))}</b>.</p>
  <small class="muted">${parts([f.inc?brl(f.inc)+' ainda vão entrar':'',f.bills?brl(f.bills)+' em contas a pagar':''])}${!S.incomes.length?'. Cadastre as entradas fixas em Orçamento para a previsão ficar certa.':''}</small>
  ${f.neg&&f.back?`<div class="msg err" style="margin-top:10px">Entre os dias ${f.neg} e ${f.back}, o que sai passa do que entrou neste mês. Se não tiver sobra do mês passado, vai faltar dinheiro nesses dias.</div>`:f.neg?`<div class="msg err" style="margin-top:10px">A partir do dia ${f.neg}, o mês fica no negativo e não volta antes de acabar.</div>`:''}</div>`; }
/* ---------- desafios ---------- */
const PRESETS=[['🍔 Semana sem delivery','ifood',null,7],['🎉 7 dias sem Lazer',null,'lazer',7],['🛍️ 15 dias sem compras por impulso','shopee',null,15]];
function chStatus(c){ const end=new Date(c.started_on+'T12:00'); end.setDate(end.getDate()+c.days-1); const endS=ymd(end.getFullYear(),end.getMonth()+1,end.getDate()); const t=todayStr();
  const hit=(S.chTx[c.id]||[]).map(x=>x.purchased_on||x.occurred_on).filter(d=>d>=c.started_on&&d<=endS&&d<=t).sort()[0];
  const day=Math.min(c.days,Math.floor((new Date(t)-new Date(c.started_on))/864e5)+1);
  return {hit,day,endS,done:!hit&&t>endS}; }
function challengesHtml(){ const t=todayStr(); const list=S.challenges.filter(c=>{ const s=chStatus(c); const lim=new Date(s.endS); lim.setDate(lim.getDate()+3); return t<=ymd(lim.getFullYear(),lim.getMonth()+1,lim.getDate()); });
  if(!list.length) return `<div class="card" data-x2="chnew" role="button"><h3>🏁 Desafio entre vocês</h3><small class="muted">Ex.: uma semana sem delivery. Toque para começar um.</small></div>`;
  return `<div class="card"><div class="spaced"><h3>🏁 Desafios</h3><button class="textbtn" data-x2="chnew">Novo</button></div>${list.map(c=>{ const s=chStatus(c); return `<div class="split" data-x2="ch:${c.id}" role="button"><div class="t"><b style="filter:none">${esc(c.name)}</b><small>${s.hit?`Quebrou no dia ${fmtDate(s.hit)}. Bora de novo?`:s.done?'🏆 Conseguiram!':`Dia ${s.day} de ${c.days}, firme`}</small>${!s.hit&&!s.done?barHtml(s.day/c.days,'goal'):''}</div></div>`; }).join('')}</div>`; }
function challengeForm(){ let sel=0;
  sheet(`<h3>Novo desafio</h3><label>Escolha um</label><div class="chips" id="c-pre">${PRESETS.map((p,i)=>`<button class="chip" data-i="${i}">${p[0]}</button>`).join('')}<button class="chip" data-i="-1">Outro</button></div>
    <div id="c-own" class="hidden"><label for="c-name">Nome</label><input id="c-name" placeholder="Ex.: 10 dias sem lanche"><label for="c-cat">Sem gastar em</label><select id="c-cat">${catOpts('despesa')}</select><label for="c-kw">Ou com a palavra na descrição</label><input id="c-kw" placeholder="Ex.: ifood"><label for="c-days">Quantos dias</label><input id="c-days" type="number" min="1" max="90" value="7"></div>
    <small class="muted">O app acompanha pelos lançamentos. Se aparecer um gasto que quebra o desafio, ele avisa aqui.</small>
    <div class="actions"><button class="btn" id="c-go">Começar hoje</button></div>`,
  (el,close)=>{ const q=x=>el.querySelector(x); const paint=()=>{ el.querySelectorAll('#c-pre .chip').forEach(b=>b.classList.toggle('on',+b.dataset.i===sel)); q('#c-own').classList.toggle('hidden',sel!==-1); };
    q('#c-pre').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ sel=+b.dataset.i; paint(); } }; paint();
    q('#c-go').onclick=async()=>{ let row; if(sel>=0){ const p=PRESETS[sel]; const cat=p[2]?S.cats.find(c=>c.kind==='despesa'&&c.name.toLowerCase().includes(p[2])):null; row={name:p[0],keyword:p[1],category_id:cat?.id||null,days:p[3]}; if(!row.keyword&&!row.category_id) row.keyword=p[2]; }
      else { const name=q('#c-name').value.trim(), cat=q('#c-cat').value||null, kw=q('#c-kw').value.trim()||null, days=parseInt(q('#c-days').value,10); if(!name) return toast('Dê um nome'); if(!cat&&!kw) return toast('Escolha uma categoria ou uma palavra'); if(!(days>=1&&days<=90)) return toast('De 1 a 90 dias'); row={name,category_id:cat,keyword:kw,days}; }
      const {error}=await sb.from('challenges').insert({...row,household_id:S.hh.id,started_on:todayStr()}); if(error) return toast(errText(error)); close(); toast('Valendo!'); refresh(true); };
  }); }

/* ---------- 1. modo simples ---------- */
const simpleOn=()=>ls('simple')==='1';
function setSimple(on){ ls('simple',on?'1':null); document.documentElement.classList.toggle('simple',on); if(on&&(S.tab==='orc'||S.tab==='metas')) S.tab='inicio'; }
document.documentElement.classList.toggle('simple',simpleOn());
function weekDue(){ const t=todayStr(), e=new Date(); e.setDate(e.getDate()+7); const z=isoD(e);
  const b=monthBills().filter(x=>!x.paid&&!x.card_id&&x.due>=t&&x.due<=z).map(x=>({n:x.name,v:x.amount,d:x.due,bill:x.id}));
  const f=faturas().filter(x=>!x.paid&&x.total&&x.due>=t&&x.due<=z).map(x=>({n:'Fatura '+x.c.name,v:x.total,d:x.due,fat:x.c.id}));
  const late=monthBills().filter(x=>!x.paid&&!x.card_id&&x.due<t).map(x=>({n:x.name+' (atrasada)',v:x.amount,d:x.due,bill:x.id}));
  return [...late,...b,...f].sort((a,b)=>a.d.localeCompare(b.d)); }
function weekDueHtml(){ const l=weekDue();
  return `<div class="card"><h3>Contas dos próximos 7 dias</h3>${l.length?l.map(x=>`<div class="spaced" style="padding:7px 0;border-bottom:1px solid var(--line)" ${x.bill?`data-bill="${x.bill}"`:`data-fat="${x.fat}"`} role="button"><span>${esc(x.n)}<br><small class="muted">${fmtDate(x.d)}</small></span><b>${brl(x.v)}</b></div>`).join(''):'<p class="empty" style="padding-bottom:0">Nenhuma conta nos próximos dias.</p>'}</div>`; }
/* ---------- 2. nosso momento da semana ---------- */
function momentHtml(){ const done=S.checkins.some(c=>c.week_start===weekStart()); const n=new Date();
  const isDay=S.hh.week_day!=null&&S.hh.week_day===n.getDay();
  if(done) return `<div class="card"><h3>✅ Momento da semana feito</h3><small class="muted">Próximo ${S.hh.week_day!=null?`na ${DOW[S.hh.week_day]}${S.hh.week_hour!=null?` às ${S.hh.week_hour}h`:''}`:'na semana que vem'}.</small></div>`;
  if(S.hh.week_day==null) return `<div class="card"><h3>Nosso momento da semana</h3><small class="muted">10 minutos juntas, uma vez por semana, para olhar o dinheiro sem susto. Escolham o dia e o horário.</small><div class="actions" style="margin-top:10px"><button class="btn sm" data-x5="msetup">Escolher o dia</button><button class="btn sm sec" data-x5="mgo">Fazer agora</button></div></div>`;
  return `<div class="card"><h3>${isDay?'Hoje é dia do nosso momento':'Nosso momento da semana'}</h3><small class="muted">${isDay?'São uns 10 minutos, em 4 passos.':`Combinado: ${DOW[S.hh.week_day]}${S.hh.week_hour!=null?` às ${S.hh.week_hour}h`:''}. Dá para fazer antes se quiserem.`}</small><div class="actions" style="margin-top:10px"><button class="btn sm${isDay?'':' sec'}" data-x5="mgo">Começar</button></div></div>`; }
function momentSetup(){ let d=S.hh.week_day??0, h=S.hh.week_hour??20;
  sheet(`<h3>Nosso momento da semana</h3><p class="muted" style="margin:0">As duas recebem um aviso no dia e na hora escolhidos.</p>
    <label>Dia</label><div class="chips" id="ms-d">${DOW.map((x,i)=>`<button class="chip" data-d="${i}">${x[0].toUpperCase()+x.slice(1)}</button>`).join('')}</div>
    <label>Horário</label><div class="chips" id="ms-h">${[9,12,18,19,20,21].map(x=>`<button class="chip" data-h="${x}">${x}h</button>`).join('')}</div>
    <div class="actions"><button class="btn" id="ms-ok">Salvar</button></div>`,(el,close)=>{ const paint=()=>{ el.querySelectorAll('#ms-d .chip').forEach(b=>b.classList.toggle('on',+b.dataset.d===d)); el.querySelectorAll('#ms-h .chip').forEach(b=>b.classList.toggle('on',+b.dataset.h===h)); }; paint();
    el.querySelector('#ms-d').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ d=+b.dataset.d; paint(); } };
    el.querySelector('#ms-h').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ h=+b.dataset.h; paint(); } };
    el.querySelector('#ms-ok').onclick=async()=>{ const {error}=await sb.from('households').update({week_day:d,week_hour:h}).eq('id',S.hh.id); if(error) return toast(errText(error)); S.hh.week_day=d; S.hh.week_hour=h; close(); toast(`Combinado: ${DOW[d]} às ${h}h`); render(); }; }); }
async function momentWizard(){
  const n=new Date(); const a=new Date(n); a.setDate(a.getDate()-6); const b=new Date(n); b.setDate(b.getDate()-13);
  const {data}=await sb.from('transactions').select('*').eq('household_id',S.hh.id).eq('kind','despesa').is('bill_id',null).gte('created_at',new Date(Date.now()-45*864e5).toISOString()).order('amount',{ascending:false}).limit(800);
  const rows=(data||[]).filter(t=>!t.inst_n||t.inst_n===1).map(t=>({...t,tot:t.inst_total?+t.amount*t.inst_total:+t.amount}));
  const dd=t=>t.purchased_on||t.occurred_on, A=isoD(a), B=isoD(b), T=todayStr(); const wk=rows.filter(t=>dd(t)>=A&&dd(t)<=T), pw=rows.filter(t=>dd(t)>=B&&dd(t)<A);
  const sum=l=>l.reduce((s,t)=>s+t.tot,0); const wS=sum(wk), pS=sum(pw);
  const byCat=new Map(); wk.forEach(t=>byCat.set(t.category_id,(byCat.get(t.category_id)||0)+t.tot)); const top=[...byCat.entries()].sort((x,y)=>y[1]-x[1])[0];
  const due=weekDue(); const big=wk[0]; const tb=todayBudget();
  const goals=S.goals.filter(g=>g.kind==='junta'||g.owner===S.user.id); let gid=(goals.find(g=>/reserva|emerg/i.test(g.name))||goals.find(g=>/casa|entrada/i.test(g.name))||goals[0])?.id;
  const sug=tb&&tb.avail>0?Math.max(0,Math.floor(Math.min(tb.avail*0.1,tb.avail-tb.perDay*0.5*tb.left)/10)*10):0;
  let step=0; const N=4;
  const body=()=>{ const st=`<div class="steps">${Array.from({length:N},(_,i)=>`<i class="${i<=step?'on':''}"></i>`).join('')}</div>`;
    if(step===0) return st+`<h3>Como foi a semana</h3><div class="amt" style="font-size:30px;font-weight:800;margin:8px 0">${brl(wS)}</div><p style="margin:0">foi o que saiu nos últimos 7 dias, fora as contas fixas.${pS?` Na semana anterior foram ${brl(pS)}${wS<pS?`, então gastaram ${brl(pS-wS)} a menos. Boa!`:wS>pS?`, então foram ${brl(wS-pS)} a mais.`:'.'}`:''}</p>${top?`<p class="muted">Onde mais foi: ${esc(catById(top[0])?.icon||'')} ${esc(catById(top[0])?.name||'Sem categoria')}, ${brl(top[1])}.</p>`:''}`;
    if(step===1) return st+`<h3>O que vence nos próximos dias</h3>${due.length?due.map(x=>`<div class="spaced" style="padding:7px 0;border-bottom:1px solid var(--line)"><span>${esc(x.n)}<br><small class="muted">${fmtDate(x.d)}</small></span><b>${brl(x.v)}</b></div>`).join('')+`<p class="muted">Total: ${brl(due.reduce((s,x)=>s+ +x.v,0))}. Combinem quem paga cada uma.</p>`:'<p>Nada vence nos próximos 7 dias. Semana tranquila.</p>'}`;
    if(step===2) return st+`<h3>Um gasto para conversar</h3>${big?`<p style="margin:0">O maior gasto da semana foi:</p><div class="card" style="margin-top:8px"><b>${esc(big.description||catById(big.category_id)?.name||'Gasto')}</b><br><span class="muted">${brl(big.tot)}, ${esc(memberName(big.paid_by)||'')}, ${fmtDate(big.purchased_on||big.occurred_on)}</span></div><p class="muted">Sem culpa: valeu a pena? Fariam de novo? Se quiserem, deixem um comentário nele.</p><button class="link" id="mw-open">Abrir esse lançamento</button>`:'<p>Nenhum gasto lançado na semana. Se teve gasto que ficou de fora, lancem agora.</p>'}`;
    return st+`<h3>Quanto guardar</h3>${goals.length?`<p style="margin:0">${tb&&tb.avail>0?`Hoje dá para gastar ${brl(tb.perDay)} por dia até o fim do mês. Guardar um pouco agora protege esse dinheiro de sumir.`:'Este mês está apertado. Tudo bem não guardar nada nesta semana.'}</p>
      <label>Caixinha</label><div class="chips" id="mw-g">${goals.map(g=>`<button class="chip" data-g="${g.id}">${esc(g.icon)} ${esc(g.name)}</button>`).join('')}</div>
      <label for="mw-v">Quanto (R$)</label><input id="mw-v" inputmode="decimal" placeholder="0,00" value="${sug?moneyIn(sug):''}"><small class="muted">Deixe vazio para não guardar nada nesta semana.</small>`:'<p>Vocês ainda não têm caixinha. Criem uma em Caixinhas quando quiserem.</p>'}`; };
  sheet(`<div id="mw"></div><div class="actions"><button class="btn sec" id="mw-back">Voltar</button><button class="btn" id="mw-next">Próximo</button></div>`,(el,close)=>{ const q=x=>el.querySelector(x);
    const paint=()=>{ q('#mw').innerHTML=body(); q('#mw-back').style.visibility=step?'visible':'hidden'; q('#mw-next').textContent=step===N-1?'Concluir':'Próximo';
      q('#mw-open')&&(q('#mw-open').onclick=()=>{ close(); txForm(big); });
      if(q('#mw-g')){ const pg=()=>el.querySelectorAll('#mw-g .chip').forEach(b=>b.classList.toggle('on',b.dataset.g===gid)); pg(); q('#mw-g').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ gid=b.dataset.g; pg(); } }; } };
    q('#mw-back').onclick=()=>{ if(step>0){ step--; paint(); } };
    q('#mw-next').onclick=async()=>{ if(step<N-1){ step++; paint(); return; }
      let v=0; const vi=q('#mw-v'); if(vi&&vi.value.trim()){ v=parseMoney(vi.value); if(!(v>0)) return toast('Digite um valor maior que zero, ou deixe vazio'); }
      if(v>0&&gid){ const {error}=await sb.from('goal_entries').insert({goal_id:gid,household_id:S.hh.id,amount:v,occurred_on:todayStr(),note:'Momento da semana'}); if(error) return toast(errText(error)); }
      await sb.from('week_checkins').upsert({household_id:S.hh.id,week_start:weekStart(),saved:v||0},{onConflict:'household_id,week_start'});
      close(); await loadCheckins(); const s=streaks(); toast(s.weeks>1?`Momento feito! ${s.weeks} semanas seguidas`:'Momento feito!'); refresh(true); };
    paint(); }); }

/* ---------- 4. sequências ---------- */
function streaks(){ const set=new Set(S.lanDays); let days=0; const d=new Date(); if(!set.has(isoD(d))) d.setDate(d.getDate()-1); while(set.has(isoD(d))){ days++; d.setDate(d.getDate()-1); }
  const wset=new Set(S.checkins.map(c=>c.week_start)); let weeks=0; const w=new Date(); if(!wset.has(weekStart(w))) w.setDate(w.getDate()-7); while(wset.has(weekStart(w))){ weeks++; w.setDate(w.getDate()-7); }
  let months=0; for(let k=1;k<=6;k++){ const [y,m]=addMonths(new Date().getFullYear(),new Date().getMonth()+1,-k); const p=ymd(y,m,1).slice(0,7); const l=S.hist.filter(t=>t.occurred_on.startsWith(p)); if(!l.length) break; const v=l.reduce((a,t)=>a+(t.kind==='receita'?1:-1)* +t.amount,0); if(v>0) months++; else break; }
  return {days,weeks,months,today:set.has(todayStr())}; }
function streakHtml(){ if(!isCur()) return ''; const s=streaks(); if(!S.lanDays.length&&!S.checkins.length) return '';
  const mark=(n,u)=>n>=30?'🏆':n>=7&&u==='d'?'🔥':n>=4&&u==='w'?'🔥':n>=3&&u==='m'?'🌟':'';
  return `<div class="card"><h3>Sequências</h3><div class="streaks">
    <div><b>${s.days} ${mark(s.days,'d')}</b><small>${s.days===1?'dia lançando':'dias seguidos lançando'}</small></div>
    <div><b>${s.weeks} ${mark(s.weeks,'w')}</b><small>${s.weeks===1?'semana com momento':'semanas seguidas com momento'}</small></div>
    <div><b>${s.months} ${mark(s.months,'m')}</b><small>${s.months===1?'mês no azul':'meses seguidos no azul'}</small></div></div>
    ${!s.today&&s.days?`<small class="muted" style="display:block;margin-top:8px">Lancem algo hoje para manter os ${s.days} dias.</small>`:!s.days?`<small class="muted" style="display:block;margin-top:8px">Toda sequência começa com um lançamento. Dá para começar hoje.</small>`:''}</div>`; }

/* ---------- 5. gasto fora do padrão ---------- */
function oddTx(t){ if(t.kind!=='despesa'||t.bill_id||!t.category_id) return 0; const tot=t.inst_total?+t.amount*t.inst_total:+t.amount; if(tot<50||(t.inst_n&&t.inst_n>1)) return 0;
  const [y,m]=[S.y,S.m]; const l=[]; for(let k=1;k<=4;k++){ const [py,pm]=addMonths(y,m,-k); const p=ymd(py,pm,1).slice(0,7); S.hist.filter(x=>x.kind==='despesa'&&!x.bill_id&&x.category_id===t.category_id&&x.occurred_on.startsWith(p)).forEach(x=>l.push(+x.amount)); }
  if(l.length<3) return 0; const avg=l.reduce((a,b)=>a+b,0)/l.length; return tot>=2*avg?tot/avg:0; }
function oddHtml(){ if(!isCur()) return ''; const l=S.tx.map(t=>({t,r:oddTx(t)})).filter(x=>x.r).slice(0,3); if(!l.length) return '';
  return `<div class="card"><h3>Gastos fora do padrão</h3><small class="muted">Bem acima do normal da categoria. Não é bronca, só para vocês saberem.</small>${l.map(({t,r})=>`<div class="spaced" style="padding:7px 0;border-bottom:1px solid var(--line)" data-tx="${t.id}" role="button"><span>${esc(t.description||catById(t.category_id)?.name||'')}<br><small class="odd">${r>=2.95?Math.round(r)+' vezes':'o dobro do'} o normal em ${esc(catById(t.category_id)?.name||'')}</small></span><b>${brl(t.inst_total?t.amount*t.inst_total:t.amount)}</b></div>`).join('')}</div>`; }
document.addEventListener('click',async e=>{ const el=e.target.closest('[data-x5]'); if(!el) return; const [k,id]=el.dataset.x5.split(':');
  if(k==='msetup') return momentSetup(); if(k==='mgo') return momentWizard();
  if(k==='full'){ setSimple(false); toast('Modo simples desligado. Dá para ligar de novo em Ajustes.'); return render(); }
  if(k==='dnew') return debtForm(); if(k==='d') return debtForm(S.debts.find(d=>d.id===id));
  if(k==='dxsave'){ const v=$('#dx').value.trim()?parseMoney($('#dx').value):0; if(!(v>=0)) return toast('Valor inválido'); const {error}=await sb.from('households').update({debt_extra:v}).eq('id',S.hh.id); if(error) return toast(errText(error)); S.hh.debt_extra=v; render(); }
});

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
  // limites: cumpriram ou passaram, e quanto da sobra dá para guardar
  const lim=S.cats.filter(c=>c.kind==='despesa'&&c.monthly_limit>0).map(c=>({c,d:Math.round((c.monthly_limit-(a.byCat.get(c.id)||0))*100)/100})).sort((x,y)=>x.d-y.d);
  const ok=lim.filter(x=>x.d>=0).length, guardar=S.prevSobra&&S.prevSobra.m===pm?S.prevSobra.v:0;
  sheet(`<h3>Como foi ${MONTHS[pm-1]}</h3>
    <div class="hero" style="margin-top:8px"><p class="lbl">${sob<0?'Faltou':'Sobrou'}</p><p class="big">${brl(Math.abs(sob))}</p><div class="flow"><div><span>Entrou</span><b class="in">${brl(a.rec)}</b></div><div><span>Saiu</span><b class="out">${brl(a.des)}</b></div></div></div>
    ${diff!==null?`<p style="margin:14px 0 0">Gastaram ${diff===0?'o mesmo que':diff<0?`<b class="in">${-diff}% a menos</b> que`:`<b class="out">${diff}% a mais</b> que`} em ${MONTHS[qm-1]}.</p>`:''}
    ${lim.length?`<section style="margin-top:18px"><h2>Limites <small>cumpriram ${ok} de ${lim.length}</small></h2>${lim.map(x=>`<div class="spaced" style="padding:6px 0"><span>${x.d>=0?'✅':'❌'} ${esc(x.c.icon)} ${esc(x.c.name)}</span><b class="${x.d>=0?'in':'out'}">${x.d>=0?'ficou '+brl(x.d)+' abaixo':'passou '+brl(-x.d)}</b></div>`).join('')}</section>`:''}
    ${guardar?`<button class="btn" id="r-guardar" style="width:100%;margin-top:16px">Guardar a sobra (${brl(guardar)})</button>`:''}
    <section style="margin-top:18px"><h2>Onde mais foi dinheiro</h2>${top.map(([k,v])=>`<div class="spaced" style="padding:6px 0"><span>${cn(k)}</span><b>${brl(v)}</b></div>`).join('')}</section>
    ${grew&&grew[1]>1&&b.n?`<p style="margin:14px 0 0">O que mais cresceu: ${cn(grew[0])}, ${brl(grew[1])} a mais.</p>`:''}
    ${fell&&fell[1]<-1?`<p style="margin:6px 0 0">Maior economia: ${cn(fell[0])}, ${brl(-fell[1])} a menos.</p>`:''}
    ${a.big?`<p style="margin:6px 0 0">Maior gasto: ${esc(a.big.description||catById(a.big.category_id)?.name||'sem descrição')}, ${brl(a.big.amount)}.</p>`:''}
    ${a.saved>0?`<p style="margin:6px 0 0">Guardaram <b class="in">${brl(a.saved)}</b> nas caixinhas.</p>`:''}
    <div class="actions"><button class="btn sec" id="r-ok">Fechar</button><button class="btn" id="r-acerto">Ver o acerto de ${MONTHS[pm-1]}</button></div>`,
  (el,close)=>{ el.querySelector('#r-ok').onclick=close;
    const g=el.querySelector('#r-guardar'); if(g) g.onclick=()=>{ close(); sobraForm(); };
    el.querySelector('#r-acerto').onclick=()=>{ close(); S.y=py; S.m=pm; S.tab='inicio'; refresh().then(()=>[...document.querySelectorAll('#main h3')].find(h=>h.textContent==='Divisão do mês')?.scrollIntoView({block:'center'})); }; });
}
/* ---------- lista da casa (planejamento de compras) ---------- */
const PRIO={1:'Precisa logo',2:'Pode esperar',3:'Seria bom'};
const FOR={casa:'Casa',nos:'Nosso'};
const itemTotal=i=>(+i.price||0)*(+i.qty||1);
const openItems=()=>S.shop.filter(i=>!i.done&&!i.bought_on).sort((a,b)=>a.priority-b.priority||String(a.created_at).localeCompare(String(b.created_at)));
function avgSurplus(){ const v=[]; for(let k=1;k<=3;k++){ const n=new Date(); const [y,m]=addMonths(n.getFullYear(),n.getMonth()+1,-k); const p=ymd(y,m,1).slice(0,7); const l=S.hist.filter(t=>t.occurred_on.startsWith(p)); if(!l.length) continue; v.push(l.reduce((a,t)=>a+(t.kind==='receita'?1:-1)* +t.amount,0)); }
  return v.length?v.reduce((a,b)=>a+b,0)/v.length:0; }
const planCap=()=>+S.hh.plan_monthly||0;
// plano por mês: cada item entra no primeiro mês em que a parcela cabe no valor separado para a lista.
// Sem parcelas escolhidas, o app sugere o número que deixa comprar mais cedo (até 10x).
const mesK=k=>{ const n=new Date(); const [y,m]=addMonths(n.getFullYear(),n.getMonth()+1,k); return MONTHS[m-1]+(y!==n.getFullYear()?' de '+y:''); };
function plan(){ const cap=planCap(), out=new Map(), load=[]; const livre=k=>cap-(load[k]||0), soma=(k,v)=>{ load[k]=(load[k]||0)+v; };
  for(const i of openItems()){ const tot=itemTotal(i); if(!tot||!cap){ out.set(i.id,{k:null}); continue; }
    const fixo=+i.installments||0; let best=null;
    for(const n of fixo?[fixo]:[1,2,3,4,5,6,7,8,9,10]){ const per=tot/n; let k=null;
      if(per<=cap+0.005){ for(let s=1;s<=240&&k===null;s++){ let ok=true; for(let x=0;x<n&&ok;x++) ok=livre(s+x)+0.005>=per; if(ok) k=s; } }
      if(k!==null&&(!best||k<best.k)) best={k,n,per}; }
    // à vista junta o dinheiro (ou parcela que passa do valor do mês): vai guardando a folga de cada mês
    if(!best||(!fixo&&best.n===1&&tot>cap)){ const n=fixo||1; if(!best){ let falta=tot, k=0; while(falta>0.005&&k<240){ k++; const v=Math.min(falta,Math.max(0,livre(k))); soma(k,v); falta-=v; } out.set(i.id,{k,n,per:tot/n,junta:true,sug:!fixo}); continue; } }
    for(let x=0;x<best.n;x++) soma(best.k+x,best.per);
    out.set(i.id,{...best,sug:!fixo}); }
  return out; }
function whenTxt(p,i){ if(!itemTotal(i)) return '<span class="when later">sem preço</span>';
  if(!planCap()||!p||p.k==null) return '';
  const como=p.n>1?`${p.n}x de ${brl(p.per)}, até ${mesK(p.k+p.n-1)}`:p.junta?'à vista, juntando o dinheiro':'à vista';
  return `<span class="when ${p.k>2?'later':''}">${como}${p.sug&&p.n>1?' (sugestão)':''}</span>`; }
// itens agrupados pelo mês da compra
function planList(l,p){ if(!planCap()) return l.map(i=>itemRow(i,p.get(i.id))).join('');
  const g=new Map(); [...l].sort((a,b)=>(p.get(a.id)?.k??999)-(p.get(b.id)?.k??999)).forEach(i=>{ const k=p.get(i.id)?.k??null; if(!g.has(k)) g.set(k,[]); g.get(k).push(i); });
  return [...g].map(([k,xs])=>`<h4 style="margin:14px 0 2px">${k===null?'Sem preço':'Comprar em '+mesK(k)}</h4>${xs.map(i=>itemRow(i,p.get(i.id))).join('')}`).join(''); }
async function signShop(){ const paths=S.shop.filter(i=>i.photo_path&&!S.shopUrls[i.photo_path]).map(i=>i.photo_path); if(!paths.length) return;
  const {data}=await sb.storage.from('comprovantes').createSignedUrls(paths,3600); (data||[]).forEach((x,k)=>{ if(x.signedUrl) S.shopUrls[x.path||paths[k]]=x.signedUrl; }); }
function itemRow(i,p){ const url=i.photo_path&&S.shopUrls[i.photo_path];
  return `<button class="li" data-it="${i.id}">${url?`<img class="ph" src="${url}" alt="">`:`<span class="ph">${i.for_who==='casa'?'🏠':'💞'}</span>`}<span class="t"><div>${esc(i.name)}${(+i.qty||1)>1?` <small style="display:inline">×${i.qty}</small>`:''}</div><small>${PRIO[i.priority]||''}${i.for_who&&FOR[i.for_who]&&i.for_who!=='casa'?', '+FOR[i.for_who]:''}</small>${whenTxt(p,i)}</span><span class="v">${itemTotal(i)?brl(itemTotal(i)):''}</span></button>`; }

function shopCard(){ const l=openItems(); const tot=l.reduce((a,i)=>a+itemTotal(i),0); const p=plan(); const first=l.filter(i=>itemTotal(i)).sort((a,b)=>(p.get(a.id)?.k??999)-(p.get(b.id)?.k??999))[0];
  const pf=first&&p.get(first.id);
  return `<div class="card" data-shop="1" role="button" tabindex="0"><h3>🏠 Lista da casa <small class="muted" style="font-weight:500;font-size:14px">${l.length?`${l.length} ${l.length===1?'item':'itens'}${tot?', '+brl(tot):''}`:'vazia'}</small></h3><small class="muted">${l.length?(first&&pf&&pf.k?`${esc(first.name)} dá para comprar em ${mesK(pf.k)}${pf.n>1?`, em ${pf.n}x de ${brl(pf.per)}`:''}. `:'')+esc(l.slice(0,4).map(i=>i.name).join(', ')):'O que falta para a casa e para vocês. Ponham o preço ou um print e o app diz quando dá para comprar.'}</small></div>`; }
function shopSheet(){
  const draw=async el=>{ await signShop(); const l=openItems(), bought=S.shop.filter(i=>i.bought_on||i.done).slice(-10).reverse(); const p=plan(); const cap=planCap(); const avg=avgSurplus(); const tot=l.reduce((a,i)=>a+itemTotal(i),0);
    el.querySelector('#ls-body').innerHTML=`
      <div class="card" style="margin-top:6px"><div class="spaced"><span><small class="muted">Para a lista, por mês</small><br><b style="font-size:20px">${cap?brl(cap):'Não definido'}</b></span><button class="btn sm sec" id="ls-cap">${cap?'Mudar':'Definir'}</button></div>
      <small class="muted" style="display:block;margin-top:6px">${cap?(tot?`Com isso, a lista toda (${brl(tot)}) termina de ser paga em ${mesK(Math.max(1,...[...p.values()].filter(x=>x.k!=null).map(x=>x.k+(x.junta?0:x.n-1))))}. Aumentando o valor por mês, tudo vem mais cedo. As parcelas são contadas sem juros.`:''):`Digam quanto dá para separar por mês e o app diz em que mês cada coisa cabe.${avg>0?` Nos últimos meses sobrou em média ${brl(avg)}.`:''}`}</small></div>
      ${l.length?planList(l,p):'<p class="empty">Nada na lista.</p>'}
      ${bought.length?`<details style="margin-top:12px"><summary>Comprados (${bought.length})</summary>${bought.map(i=>`<div class="spaced" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(i.name)}<br><small class="muted">${i.bought_on?'comprado em '+fmtDate(i.bought_on):'comprado'}</small></span><b>${itemTotal(i)?brl(itemTotal(i)):''}</b></div>`).join('')}</details>`:''}`;
    el.querySelector('#ls-cap').onclick=()=>capForm();
    el.querySelectorAll('[data-it]').forEach(b=>b.onclick=()=>itemForm(S.shop.find(i=>i.id===b.dataset.it))); };
  sheet(`<h3>🏠 Lista da casa</h3><p class="muted" style="margin:0">Coisas para a casa e para vocês, na ordem de prioridade.</p>
    <div id="ls-body"><p class="empty">Carregando…</p></div>
    <div class="actions"><button class="btn" id="ls-add">Pôr na lista</button></div>`,(el,close)=>{ el.querySelector('#ls-add').onclick=()=>itemForm(); draw(el); });
}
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
    <label for="it-x">Como pagar</label><select id="it-x"><option value="">O app sugere</option><option value="1">À vista</option>${Array.from({length:23},(_,k)=>k+2).map(n=>`<option value="${n}">${n}x no cartão</option>`).join('')}</select>
    <label>Prioridade</label><div class="chips" id="it-pr">${[1,2,3].map(k=>`<button class="chip" data-p="${k}">${PRIO[k]}</button>`).join('')}</div>
    <label>Para</label><div class="chips" id="it-w">${Object.entries(FOR).map(([k,l])=>`<button class="chip" data-w="${k}">${l}</button>`).join('')}</div>
    <label for="it-l">Link da loja</label><input id="it-l" type="url" inputmode="url" placeholder="Opcional" value="${esc(it?.link||'')}">
    <div id="it-now"></div>
    <div class="actions">${isEdit?'<button class="btn del" id="it-del">Tirar</button>':''}${isEdit?'<button class="btn sec" id="it-buy">Comprei</button>':''}<button class="btn" id="it-ok">Salvar</button></div>`,(el,close)=>{ const q=x=>el.querySelector(x);
    const paint=()=>{ el.querySelectorAll('#it-pr .chip').forEach(b=>b.classList.toggle('on',+b.dataset.p===prio)); el.querySelectorAll('#it-w .chip').forEach(b=>b.classList.toggle('on',b.dataset.w===who));
      const tot=parseMoney(q('#it-p').value)*(parseInt(q('#it-q').value,10)||1);
      const nx=+q('#it-x').value||0, card=(S.cards||[]).find(c=>c.active);
      q('#it-now').innerHTML=tot>0&&nx>1?`<div class="card" style="margin-top:12px"><small class="muted">Se comprarem agora em ${nx}x</small><p style="margin:4px 0 0">${brl(tot/nx)} por mês${card?`, a partir da fatura de ${MONTHS[+cardDue(card,todayStr(),0).slice(5,7)-1]}`:''}.${planCap()?(tot/nx<=planCap()+0.005?` Cabe nos ${brl(planCap())} por mês da lista.`:` Passa dos ${brl(planCap())} por mês da lista.`):''}</p></div>`:tot>0&&tb&&tb.left?`<div class="card" style="margin-top:12px"><small class="muted">Se comprarem agora</small><p style="margin:4px 0 0">${tb.avail-tot>=0?`Tira ${brl(tot/tb.left)} por dia do que dá para gastar até o fim do mês (de ${brl(tb.perDay)} para ${brl(Math.max(0,tb.perDay-tot/tb.left))}).`:'Este mês não tem folga para isso. Melhor planejar para o próximo.'}</p></div>`:''; };
    q('#it-pr').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ prio=+b.dataset.p; paint(); } };
    q('#it-w').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ who=b.dataset.w; paint(); } };
    q('#it-p').oninput=paint; q('#it-q').oninput=paint; q('#it-x').value=it?.installments||''; q('#it-x').onchange=paint; paint();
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
      const row={name,price,qty,installments:+q('#it-x').value||null,priority:prio,for_who:who,link,photo_path:photo};
      const r=isEdit?await sb.from('shopping_items').update(row).eq('id',it.id).select().single():await sb.from('shopping_items').insert({...row,household_id:S.hh.id}).select().single();
      if(r.error){ toast(errText(r.error)); return null; } const i=S.shop.findIndex(x=>x.id===r.data.id); if(i>=0) S.shop[i]=r.data; else S.shop.push(r.data); return r.data; };
    q('#it-ok').onclick=async()=>{ q('#it-ok').disabled=true; const d=await save(); q('#it-ok').disabled=false; if(!d) return; close(); toast(isEdit?'Salvo':'Está na lista'); shopSheet(); };
    if(isEdit){ q('#it-del').onclick=async()=>{ if(!confirm('Tirar da lista?')) return; await sb.from('shopping_items').delete().eq('id',it.id); S.shop=S.shop.filter(i=>i.id!==it.id); close(); shopSheet(); };
      q('#it-buy').onclick=async()=>{ const d=await save(); if(!d) return; await sb.from('shopping_items').update({bought_on:todayStr(),done:true}).eq('id',d.id); d.bought_on=todayStr(); d.done=true;
        const pl=+d.installments||0, card=(S.cards||[]).find(c=>c.active);
        close(); const cat=S.cats.find(c=>c.kind==='despesa'&&/casa|compras/i.test(c.name)&&!/contas/i.test(c.name)); txForm(null,{description:d.name+((+d.qty||1)>1?` (${d.qty})`:''),amount:itemTotal(d)||undefined,category_id:cat?.id||null,...(pl>1&&card?{wallet:'card:'+card.id,inst:pl}:{})}); toast('Agora lance o gasto'); }; }
    if(it?.link) q('#it-l').insertAdjacentHTML('afterend',`<a href="${esc(it.link)}" target="_blank" rel="noopener" class="link" style="display:inline-block;margin-top:6px">Abrir a loja</a>`);
  }); }

/* ---------- entradas por pessoa e divisão sem entrada lançada ---------- */
document.addEventListener('click',e=>{ const b=e.target.closest('[data-incfor]'); if(!b) return; const u=b.dataset.incfor; txForm(null,{kind:'receita'}); setTimeout(()=>document.querySelector(`#x-who [data-u="${u}"]`)?.click(),50); });
