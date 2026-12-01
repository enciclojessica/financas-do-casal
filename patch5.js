/* ---------- estilos ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
html.simple nav [data-tab="orc"],html.simple nav [data-tab="metas"]{display:none}
.streaks{display:flex;gap:8px;overflow-x:auto;margin-top:8px;scrollbar-width:none}.streaks::-webkit-scrollbar{display:none}
.streaks div{flex:1 0 auto;min-width:96px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px}
.streaks b{display:block;font-size:22px;line-height:1.1}.streaks small{color:var(--muted);font-size:12.5px}
.steps{display:flex;gap:5px;margin:2px 0 14px}.steps i{flex:1;height:4px;border-radius:2px;background:var(--line)}.steps i.on{background:var(--acc)}
.big-check{background:var(--soonbg);border-radius:14px;padding:14px;margin-top:14px}
.debt-plan li{margin:6px 0}
.odd{color:var(--warn);font-weight:600}
</style>`);
const ls5=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch{ return null; } };
const DOW=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const isoD=d=>ymd(d.getFullYear(),d.getMonth()+1,d.getDate());
const weekStart=(d=new Date())=>{ const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()); x.setDate(x.getDate()-((x.getDay()+6)%7)); return isoD(x); };

/* ---------- 1. modo simples ---------- */
const simpleOn=()=>ls5('simple')==='1';
function setSimple(on){ ls5('simple',on?'1':null); document.documentElement.classList.toggle('simple',on); if(on&&(S.tab==='orc'||S.tab==='metas')) S.tab='inicio'; }
document.documentElement.classList.toggle('simple',simpleOn());
function weekDue(){ const t=todayStr(), e=new Date(); e.setDate(e.getDate()+7); const z=isoD(e);
  const b=monthBills().filter(x=>!x.paid&&!x.card_id&&x.due>=t&&x.due<=z).map(x=>({n:x.name,v:x.amount,d:x.due,bill:x.id}));
  const f=faturas().filter(x=>!x.paid&&x.total&&x.due>=t&&x.due<=z).map(x=>({n:'Fatura '+x.c.name,v:x.total,d:x.due,fat:x.c.id}));
  const late=monthBills().filter(x=>!x.paid&&!x.card_id&&x.due<t).map(x=>({n:x.name+' (atrasada)',v:x.amount,d:x.due,bill:x.id}));
  return [...late,...b,...f].sort((a,b)=>a.d.localeCompare(b.d)); }
function weekDueHtml(){ const l=weekDue();
  return `<div class="card"><h3>Contas dos próximos 7 dias</h3>${l.length?l.map(x=>`<div class="spaced" style="padding:7px 0;border-bottom:1px solid var(--line)" ${x.bill?`data-bill="${x.bill}"`:`data-fat="${x.fat}"`} role="button"><span>${esc(x.n)}<br><small class="muted">${fmtDate(x.d)}</small></span><b>${brl(x.v)}</b></div>`).join(''):'<p class="empty" style="padding-bottom:0">Nenhuma conta nos próximos dias.</p>'}</div>`; }

/* ---------- 2. nosso momento da semana ---------- */
S.checkins=[];
async function loadCheckins(){ const {data}=await sb.from('week_checkins').select('week_start,saved').eq('household_id',S.hh.id).order('week_start',{ascending:false}).limit(60); S.checkins=data||[]; }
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

/* ---------- 3. antes de um gasto grande ---------- */
const bigLimit=()=>+(S.hh.big_tx??200)||0;
const _txForm5=txForm;
txForm=function(t,pre){ _txForm5(t,pre); if(t) return; const sh=document.querySelector('.sheet'); if(!sh) return;
  const btn=sh.querySelector('#x-save'), old=btn.onclick; let ok=false;
  btn.onclick=async()=>{ const q=x=>sh.querySelector(x); const kind=q('#k button.on')?.dataset.k||'despesa'; const amt=parseMoney(q('#x-amt').value);
    const w=q('#x-walw').classList.contains('hidden')?'conta':(q('#x-wal .chip.on')?.dataset.w||'conta'); const lim=bigLimit(); const tb=todayBudget();
    if(ok||kind!=='despesa'||!(amt>0)||!lim||amt<lim||w==='va'||w==='vr'||!tb) return old();
    let hit=amt, note='';
    if(w.startsWith('card:')){ const c=cardById(w.slice(5)); const n=Math.max(1,parseInt(q('#x-inst')?.value,10)||1); const due=cardDue(c,q('#x-date').value||todayStr(),0); hit=due.slice(0,7)===monthStart().slice(0,7)?amt/n:0; note=hit?(n>1?` (só a 1ª parcela cai neste mês)`:''):'. Essa compra cai na fatura do mês que vem, então o efeito vem lá'; }
    const after=(tb.avail+tb.spentToday-hit)/tb.left; const drop=tb.perDay-after;
    const acts=q('.actions'); acts.insertAdjacentHTML('beforebegin',`<div class="big-check" id="x-big"><b>Antes de lançar ${brl(amt)}</b><p style="margin:6px 0 0">${hit?`Isso tira ${brl(drop)} por dia do que dá para gastar até o fim do mês: de ${brl(tb.perDay)} para <b>${brl(Math.max(0,after))}</b> por dia${note}.`:`Isso não muda o que dá para gastar neste mês${note}.`}</p>
      <div class="actions" style="margin-top:10px"><button class="btn sm" id="x-bigok">Lançar mesmo assim</button><button class="btn sm sec" id="x-bigwish">Mandar para Vontades</button></div></div>`);
    acts.style.display='none'; q('#x-big').scrollIntoView({behavior:'smooth',block:'center'});
    q('#x-bigok').onclick=()=>{ ok=true; old(); };
    q('#x-bigwish').onclick=async()=>{ const name=q('#x-desc').value.trim()||catById(q('#x-cats .chip.on')?.dataset.c)?.name||'Compra'; const {error}=await sb.from('wishes').insert({household_id:S.hh.id,name,price:amt}); if(error) return toast(errText(error)); $('#sheet-root').innerHTML=''; toast('Foi para Vontades. Daqui a 30 dias o app pergunta de novo.'); refresh(true); }; };
};

/* ---------- 4. sequências ---------- */
S.lanDays=[];
async function loadLanDays(){ const d=new Date(); d.setDate(d.getDate()-70);
  const {data}=await sb.from('transactions').select('created_at').eq('household_id',S.hh.id).is('bill_id',null).is('income_id',null).gte('created_at',d.toISOString()).limit(2000);
  S.lanDays=[...new Set((data||[]).map(x=>isoD(new Date(x.created_at))))]; }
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

/* ---------- 7. dívidas ---------- */
S.debts=[];
async function loadDebts(){ const {data}=await sb.from('debts').select('*').eq('household_id',S.hh.id).eq('active',true).order('created_at'); S.debts=data||[]; }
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

/* ---------- ajustes ---------- */
const _settings5=settings;
settings=function(){ _settings5(); const sh=document.querySelector('.sheet'); if(!sh) return; const sec=sh.querySelector('#s-remind'); const me=S.members.find(m=>m.user_id===S.user.id)||{};
  const anchor=sec||sh.querySelector('#s-notify'); if(anchor){ anchor.insertAdjacentHTML('afterend',`<label>Resumo da semana no domingo à noite</label><div class="chips" id="s-weekly"><button class="chip" data-w="1">Quero</button><button class="chip" data-w="0">Não precisa</button></div>
    <label for="s-big">Avisar antes de lançar gastos acima de (R$)</label><input id="s-big" inputmode="decimal" value="${moneyIn(bigLimit())}" placeholder="Ex.: 200,00">
    <label>Nosso momento da semana</label><button class="btn sm sec" id="s-moment" style="width:auto">${S.hh.week_day!=null?`${DOW[S.hh.week_day]}${S.hh.week_hour!=null?` às ${S.hh.week_hour}h`:''}, mudar`:'Escolher dia e horário'}</button>`);
    let wk=me.weekly!==false; const pw=()=>sh.querySelectorAll('#s-weekly .chip').forEach(b=>b.classList.toggle('on',(b.dataset.w==='1')===wk)); pw();
    sh.querySelector('#s-weekly').onclick=async e=>{ const b=e.target.closest('.chip'); if(!b) return; wk=b.dataset.w==='1'; pw(); const {error}=await sb.from('members').update({weekly:wk}).eq('household_id',S.hh.id).eq('user_id',S.user.id); if(error) toast(errText(error)); else me.weekly=wk; };
    sh.querySelector('#s-big').onchange=async e=>{ const v=e.target.value.trim()?parseMoney(e.target.value):0; if(!(v>=0)) return toast('Valor inválido'); const {error}=await sb.from('households').update({big_tx:v}).eq('id',S.hh.id); if(error) return toast(errText(error)); S.hh.big_tx=v; toast(v?`Aviso para gastos acima de ${brl(v)}`:'Aviso desligado'); };
    sh.querySelector('#s-moment').onclick=()=>{ $('#sheet-root').innerHTML=''; momentSetup(); }; }
  const ap=[...sh.querySelectorAll('label')].find(l=>/Aparência/.test(l.textContent))||sh.querySelector('h3');
  ap.insertAdjacentHTML('beforebegin',`<label>Modo simples neste celular</label><div class="chips" id="s-simple"><button class="chip" data-s="1">Ligado</button><button class="chip" data-s="0">Desligado</button></div><small class="muted" style="display:block">Mostra só o essencial: quanto dá para gastar, contas da semana e o botão Lançar.</small>`);
  const ps=()=>sh.querySelectorAll('#s-simple .chip').forEach(b=>b.classList.toggle('on',(b.dataset.s==='1')===simpleOn())); ps();
  sh.querySelector('#s-simple').onclick=e=>{ const b=e.target.closest('.chip'); if(!b) return; setSimple(b.dataset.s==='1'); ps(); render(); }; };

/* ---------- carregamento e telas ---------- */
const _la5=loadAll;
loadAll=async function(){ await _la5(); try{ await Promise.all([loadCheckins(),loadLanDays(),loadDebts()]); }catch(e){} };
const _vMetas5=vMetas; vMetas=function(){ const h=_vMetas5(); return h+debtsHtml(); };
const _render5=render;
render=function(){ if(simpleOn()&&(S.tab==='orc'||S.tab==='metas')) S.tab='inicio'; _render5(); const M=$('#main');
  if(S.tab==='inicio'){
    if(simpleOn()&&isCur()){ const keep=[M.querySelector('.today-card'),[...M.querySelectorAll('.card')].find(c=>c.querySelector('h3')?.textContent==='Caiu?')].filter(Boolean).map(x=>x.outerHTML).join('');
      M.innerHTML=(keep||todayHtml())+weekDueHtml()+momentHtml()+`<button class="link" data-x5="full" style="display:block;margin:18px auto 0">Ver tudo</button>`;
      M.querySelectorAll('[data-bill]').forEach(el=>el.onclick=()=>billAction(el.dataset.bill)); M.querySelectorAll('[data-fat]').forEach(el=>el.onclick=()=>fatAction(el.dataset.fat)); }
    else { const anchor=M.querySelector('.today-card')||M.querySelector('.hero'); if(anchor) anchor.insertAdjacentHTML('afterend',(isCur()?momentHtml():'')+oddHtml()+streakHtml());
      M.querySelectorAll('.card [data-tx]').forEach(el=>el.onclick=()=>txForm(S.tx.find(t=>t.id===el.dataset.tx))); } }
  M.querySelectorAll('.row[data-tx]').forEach(el=>{ const t=S.tx.find(x=>x.id===el.dataset.tx); const r=t&&oddTx(t); if(r){ const sm=el.querySelector('.t small'); if(sm&&!sm.dataset.o){ sm.dataset.o=1; sm.insertAdjacentHTML('afterbegin','<span class="odd">⚠️ acima do normal</span> '); } } });
};
document.addEventListener('click',async e=>{ const el=e.target.closest('[data-x5]'); if(!el) return; const [k,id]=el.dataset.x5.split(':');
  if(k==='msetup') return momentSetup(); if(k==='mgo') return momentWizard();
  if(k==='full'){ setSimple(false); toast('Modo simples desligado. Dá para ligar de novo em Ajustes.'); return render(); }
  if(k==='dnew') return debtForm(); if(k==='d') return debtForm(S.debts.find(d=>d.id===id));
  if(k==='dxsave'){ const v=$('#dx').value.trim()?parseMoney($('#dx').value):0; if(!(v>=0)) return toast('Valor inválido'); const {error}=await sb.from('households').update({debt_extra:v}).eq('id',S.hh.id); if(error) return toast(errText(error)); S.hh.debt_extra=v; render(); }
});
