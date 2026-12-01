/* ---------- estilos ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
.today-card{background:var(--acc2);border-radius:18px;padding:16px 18px;margin:14px 0 0}
.today-card .n{font-size:34px;font-weight:800;letter-spacing:-.02em;color:var(--acc2ink);line-height:1.15;margin:2px 0}
.today-card small{color:var(--acc2ink);opacity:.85;font-size:14px}
.again{display:flex;gap:8px;overflow-x:auto;padding:2px 0 4px;margin-top:10px;scrollbar-width:none}.again::-webkit-scrollbar{display:none}
.again button{flex:0 0 auto;border:1px solid var(--line);background:var(--card);border-radius:20px;padding:7px 12px;font:inherit;font-size:14px;color:var(--ink);white-space:nowrap}
.cmp{font-size:12.5px;display:block;margin-top:2px}.cmp.up{color:var(--out)}.cmp.down{color:var(--in)}
.chat{margin-top:16px}.chat .msgc{padding:8px 12px;border-radius:14px;background:var(--soft);margin:6px 0;max-width:85%}.chat .msgc.me{background:var(--acc2);margin-left:auto}
.chat .msgc small{display:block;color:var(--muted);font-size:12px}
.chat .row2{display:flex;gap:8px;margin-top:8px}.chat .emo{display:flex;gap:6px;margin-top:8px}.chat .emo button{border:1px solid var(--line);background:var(--card);border-radius:20px;padding:5px 10px;font-size:17px}
.privacy .today-card .n{filter:blur(9px)}
</style>`);
const isMoney=t=>t.wallet!=='va'&&t.wallet!=='vr';
const isCur=()=>{ const n=new Date(); return S.y===n.getFullYear()&&S.m===n.getMonth()+1; };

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
S.prevSobra=null;
async function loadSobra(){ const n=new Date(); const [py,pm]=addMonths(n.getFullYear(),n.getMonth()+1,-1); const key=`${py}-${pad(pm)}`; S.prevSobra=null;
  if(n.getDate()>15) return;
  try{ if(localStorage.getItem('sobra-'+S.hh.id+'-'+key)) return; }catch{}
  const {data:done}=await sb.from('goal_entries').select('id').eq('household_id',S.hh.id).eq('note','Sobra de '+MONTHS[pm-1]).limit(1); if(done?.length) return;
  const {data}=await sb.from('transactions').select('amount,kind,wallet').eq('household_id',S.hh.id).gte('occurred_on',ymd(py,pm,1)).lt('occurred_on',ymd(n.getFullYear(),n.getMonth()+1,1));
  const mt=(data||[]).filter(isMoney); const v=mt.reduce((a,x)=>a+(x.kind==='receita'?1:-1)* +x.amount,0);
  if(v>=20) S.prevSobra={v:Math.floor(v),key,m:pm}; }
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

/* ---------- 3. lançar de novo ---------- */
let favCache=null;
async function loadFavs(){ const d=new Date(); d.setMonth(d.getMonth()-4);
  const {data}=await sb.from('transactions').select('description,category_id,amount,wallet,paid_by,card_id,occurred_on,scope').eq('household_id',S.hh.id).eq('kind','despesa').is('bill_id',null).is('inst_n',null).gte('occurred_on',ymd(d.getFullYear(),d.getMonth()+1,1)).order('occurred_on',{ascending:false}).limit(400);
  const g=new Map(); (data||[]).forEach(t=>{ if(!t.description&&!t.category_id) return; const k=nrm(t.description||catById(t.category_id)?.name||''); const x=g.get(k)||{n:0,t}; x.n++; g.set(k,x); });
  favCache=[...g.values()].filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).slice(0,8).map(x=>x.t); }
const _txForm4=txForm;
txForm=function(t,pre){ _txForm4(t,pre); const sh=document.querySelector('.sheet'); if(!sh||t) return;
  const put=()=>{ if(!favCache?.length||sh.querySelector('.again')) return; const anchor=sh.querySelector('#x-qinfo')||sh.querySelector('#k');
    anchor.insertAdjacentHTML('afterend',`<div class="again" aria-label="Lançar de novo">${favCache.map((f,i)=>`<button data-fav="${i}">${esc(catById(f.category_id)?.icon||'↻')} ${esc(f.description||catById(f.category_id)?.name||'')}</button>`).join('')}</div>`);
    sh.querySelector('.again').onclick=e=>{ const b=e.target.closest('[data-fav]'); if(!b) return; const f=favCache[+b.dataset.fav]; const q=x=>sh.querySelector(x); const click=sel=>{ const x=q(sel); if(x&&!x.classList.contains('on')) x.click(); };
      click('#k [data-k="despesa"]'); if(f.paid_by) click(`#x-who [data-u="${f.paid_by}"]`); if(f.category_id) click(`#x-cats [data-c="${f.category_id}"]`);
      click(`#x-wal [data-w="${f.card_id?'card:'+f.card_id:(f.wallet||'conta')}"]`); if(f.scope) click(`#x-scope [data-s="${f.scope}"]`);
      q('#x-desc').value=f.description||''; q('#x-amt').value=moneyIn(f.amount); const qi=q('#x-qinfo'); if(qi) qi.textContent=`Última vez foi ${brl(f.amount)}. Ajuste o valor se mudou.`;
      sh.querySelectorAll('.again button').forEach(x=>x.style.borderColor=x===b?'var(--acc)':''); q('#x-amt').focus(); q('#x-amt').select(); }; };
  if(favCache) put(); else loadFavs().then(put).catch(()=>{}); };

/* ---------- 4. comparação com o mês anterior ---------- */
function prevByCat(){ const [py,pm]=addMonths(S.y,S.m,-1); const p=ymd(py,pm,1).slice(0,7); const m=new Map();
  S.hist.filter(t=>t.kind==='despesa'&&t.occurred_on.startsWith(p)).forEach(t=>m.set(t.category_id,(m.get(t.category_id)||0)+ +t.amount)); return {m,pm}; }
function addCompare(M){ const {m,pm}=prevByCat(); const cur=spentByCat(); const live=isCur(); const n=new Date(); const frac=live?n.getDate()/daysIn(S.y,S.m):1;
  M.querySelectorAll('.row.cat[data-cat]').forEach(el=>{ const id=el.dataset.cat; const p=m.get(id)||0, c=cur.get(id)||0; if(!p) return; const t=el.querySelector('.t'); if(!t||t.querySelector('.cmp')) return;
    let txt, cls='';
    if(live){ if(c>p){ txt=`Já passou ${MONTHS[pm-1]} (${brl(p)})`; cls='up'; } else { txt=`Em ${MONTHS[pm-1]} foi ${brl(p)}${frac<.95?`, falta ${brl(p-c)} para igualar`:''}`; } }
    else { const v=Math.round((c-p)/p*100); txt=v===0?`Igual a ${MONTHS[pm-1]}`:`${v>0?'+':''}${v}% em relação a ${MONTHS[pm-1]}`; cls=v>0?'up':v<0?'down':''; }
    t.insertAdjacentHTML('beforeend',`<small class="cmp ${cls}">${txt}</small>`); }); }

/* ---------- 5. lembrete à noite (preferência) ---------- */
const _settings4=settings;
settings=function(){ _settings4(); const sh=document.querySelector('.sheet'); const n=sh?.querySelector('#s-notify'); if(!n) return; const me=S.members.find(m=>m.user_id===S.user.id)||{}; let on=me.remind!==false;
  n.insertAdjacentHTML('afterend',`<label>Lembrete às 21h se ninguém lançou nada no dia</label><div class="chips" id="s-remind"><button class="chip" data-r="1">Quero</button><button class="chip" data-r="0">Não precisa</button></div>`);
  const paint=()=>sh.querySelectorAll('#s-remind .chip').forEach(b=>b.classList.toggle('on',(b.dataset.r==='1')===on)); paint();
  sh.querySelector('#s-remind').onclick=async e=>{ const b=e.target.closest('.chip'); if(!b) return; on=b.dataset.r==='1'; paint();
    const {error}=await sb.from('members').update({remind:on}).eq('household_id',S.hh.id).eq('user_id',S.user.id); if(error) toast(errText(error)); else { me.remind=on; toast(on?'Lembrete ligado':'Lembrete desligado'); } }; };

/* ---------- 7. comentários nos lançamentos ---------- */
S.ccount=new Map();
async function loadCCount(){ S.ccount=new Map(); const ids=S.tx.map(t=>t.id); if(!ids.length) return;
  const {data}=await sb.from('tx_comments').select('tx_id').in('tx_id',ids.slice(0,300)); (data||[]).forEach(c=>S.ccount.set(c.tx_id,(S.ccount.get(c.tx_id)||0)+1)); }
const _txForm4b=txForm;
txForm=function(t,pre){ _txForm4b(t,pre); if(!t) return; const sh=document.querySelector('.sheet'); if(!sh) return;
  sh.querySelector('.actions').insertAdjacentHTML('afterend',`<section class="chat" id="x-chat"><h2>Conversa</h2><div id="x-msgs"><p class="empty">Carregando…</p></div>
    <div class="emo">${['👍','❤️','❓','😬','😂'].map(e=>`<button data-emo="${e}">${e}</button>`).join('')}</div>
    <div class="row2"><input id="x-cin" maxlength="500" placeholder="Pergunte ou comente sobre esse gasto" enterkeyhint="send"><button class="btn sm" id="x-csend">Enviar</button></div></section>`);
  const list=async()=>{ const {data}=await sb.from('tx_comments').select('*').eq('tx_id',t.id).order('created_at'); const box=sh.querySelector('#x-msgs'); if(!box) return;
    box.innerHTML=(data||[]).length?data.map(c=>`<div class="msgc ${c.user_id===S.user.id?'me':''}">${esc(c.body)}<small>${esc(memberName(c.user_id)||'')}, ${(d=>`${pad(d.getDate())}/${pad(d.getMonth()+1)} às ${pad(d.getHours())}:${pad(d.getMinutes())}`)(new Date(c.created_at))}</small></div>`).join(''):'<p class="empty">Nenhum comentário. A outra recebe aviso quando você escreve aqui.</p>'; };
  const send=async body=>{ body=body.trim(); if(!body) return; const {error}=await sb.from('tx_comments').insert({household_id:S.hh.id,tx_id:t.id,body}); if(error) return toast(errText(error)); sh.querySelector('#x-cin').value=''; S.ccount.set(t.id,(S.ccount.get(t.id)||0)+1); list(); };
  sh.querySelector('#x-csend').onclick=()=>send(sh.querySelector('#x-cin').value);
  sh.querySelector('#x-cin').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); send(e.target.value); } };
  sh.querySelector('.emo').onclick=e=>{ const b=e.target.closest('[data-emo]'); if(b) send(b.dataset.emo); };
  list(); };

/* ---------- carregamento e telas ---------- */
const _la4=loadAll;
loadAll=async function(){ await _la4(); try{ await loadSobra(); }catch(e){} favCache=null; };
const _lm4=loadMonth;
loadMonth=async function(){ await _lm4(); try{ await loadCCount(); }catch(e){} };
const _render4=render;
render=function(){ _render4(); const M=$('#main');
  if(S.tab==='inicio'){ const h=M.querySelector('.hero'); if(h) h.insertAdjacentHTML('afterend',todayHtml()+sobraHtml()); }
  if(S.tab==='orc') addCompare(M);
  M.querySelectorAll('[data-tx]').forEach(el=>{ const n=S.ccount.get(el.dataset.tx); if(n){ const sm=el.querySelector('.t small'); if(sm&&!sm.dataset.c){ sm.dataset.c=1; sm.insertAdjacentText('afterbegin',`💬${n} `); } } });
};
document.addEventListener('click',async e=>{ const el=e.target.closest('[data-x4]'); if(!el) return; const k=el.dataset.x4;
  if(k==='sobra') return sobraForm();
  if(k==='sobrano'){ try{ localStorage.setItem('sobra-'+S.hh.id+'-'+S.prevSobra.key,'1'); }catch{} S.prevSobra=null; render(); } });
