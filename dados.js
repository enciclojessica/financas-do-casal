/* ---------- carregamento ---------- */
async function loadAll(){
  lastFullLoad=Date.now();
  const hh=S.hh.id;
  const [m,c,b,g,e]=await Promise.all([
    sb.from('members').select('*').eq('household_id',hh),
    sb.from('categories').select('*').eq('household_id',hh).order('name'),
    sb.from('bills').select('*').eq('household_id',hh).order('due_day'),
    sb.from('goals').select('*').eq('household_id',hh).order('created_at'),
    sb.from('goal_entries').select('*').eq('household_id',hh).order('occurred_on',{ascending:false}),
  ]);
  S.members=m.data||[]; S.cats=c.data||[]; S.bills=b.data||[]; S.goals=g.data||[]; S.entries=e.data||[];
  S.avatars={}; const paths=S.members.filter(x=>x.avatar_path).map(x=>x.avatar_path);
  if(paths.length){ const {data:su}=await sb.storage.from('avatars').createSignedUrls(paths,3600); (su||[]).forEach((x,i)=>{ const mm=S.members.find(y=>y.avatar_path===(x.path||paths[i])); if(mm&&x.signedUrl) S.avatars[mm.user_id]=x.signedUrl; }); }
  const {data:hs}=await sb.rpc('hidden_surprises',{hh}); S.hidden=hs||[];
  const d14=new Date(); d14.setDate(d14.getDate()-13);
  const de14=ymd(d14.getFullYear(),d14.getMonth()+1,d14.getDate()); const {data:rc}=await sb.from('transactions').select('amount,kind,category_id,occurred_on,purchased_on,bill_id,card_id').eq('household_id',hh).eq('kind','despesa').or(`occurred_on.gte.${de14},purchased_on.gte.${de14}`); S.recent=rc||[];
  const [cd,sh,wi]=await Promise.all([sb.from('cards').select('*').eq('household_id',hh).order('created_at'),sb.from('shopping_items').select('*').eq('household_id',hh).order('created_at'),sb.from('wishes').select('*').eq('household_id',hh).order('created_at')]);
  S.cards=cd.data||[]; S.shop=sh.data||[]; S.wishes=wi.data||[];
  try{ const {data:iv}=await sb.from('investments').select('*').eq('household_id',hh).order('invested_on',{ascending:false}); S.invests=iv||[]; }catch(e){ S.invests=[]; }
  const {data:lo}=await sb.from('loans').select('*').eq('household_id',hh).order('lent_on',{ascending:false}); S.loans=lo||[];
  const {data:hhd}=await sb.from('households').select('*').eq('id',hh).single(); if(hhd) S.hh=hhd;
  await loadMonth();
  try{ await loadCatMem(); }catch(e){ S.catMem=[]; }
  await loadCardOpen();
  try{ await loadExtra2(); }catch(e){ console.warn(e); }
  try{ await loadSobra(); }catch(e){} favCache=null;
  try{ await Promise.all([loadCheckins(),loadLanDays(),loadDebts()]); }catch(e){}
}
async function loadMonth(){
  lastLoad=Date.now();
  try{ await ensureIncomes(); }catch(e){}
  const hh=S.hh.id;
  try{ await ensureCardBills(); }catch(e){}
  const h0=new Date(S.y,S.m-6,1); const histStart=ymd(h0.getFullYear(),h0.getMonth()+1,1);
  const [t,p,st,hi,cp]=await Promise.all([
    sb.from('transactions').select('*').eq('household_id',hh).gte('occurred_on',monthStart()).lt('occurred_on',nextMonthStart()).order('occurred_on',{ascending:false}).order('created_at',{ascending:false}),
    sb.from('transactions').select('id,bill_id').eq('household_id',hh).eq('bill_month',monthStart()).not('bill_id','is',null),
    sb.from('settlements').select('*').eq('household_id',hh).eq('month',monthStart()),
    sb.from('transactions').select('amount,kind,occurred_on,purchased_on,category_id,description,bill_id,card_id').eq('household_id',hh).gte('occurred_on',histStart).lt('occurred_on',nextMonthStart()),
    sb.from('card_payments').select('*').eq('household_id',hh).eq('month',monthStart()),
  ]);
  if(t.error) toast(errText(t.error));
  try{ await loadVales(); }catch(e){ S.vtx=S.vtx||[]; S.vset=S.vset||[]; }
  S.tx=t.data||[]; S.billPaid=new Map((p.data||[]).map(r=>[r.bill_id,r.id])); S.settles=st.data||[]; S.hist=hi.data||[]; S.cardPays=cp.data||[];
  try{ if(S.events.length) await loadEvSpent(); }catch(e){}
  try{ await loadCCount(); }catch(e){}
  try{ await loadCardAhead(); }catch(e){ S.cardAhead=[]; S.nextCard=[]; }
  // últimos lançados de verdade: pela hora em que foram lançados, de qualquer mês (parcelas da mesma compra contam uma vez só; salários e contas fixas no cartão, que o app cria sozinho, ficam de fora)
  try{ const {data}=await sb.from('transactions').select('*').eq('household_id',hh).order('created_at',{ascending:false}).order('inst_n',{ascending:true,nullsFirst:true}).limit(60);
    const seen=new Set(); S.lastIn=(data||[]).filter(t=>!t.income_id&&!(t.bill_id&&t.card_id)).filter(t=>{ if(!t.group_id) return true; if(seen.has(t.group_id)) return false; seen.add(t.group_id); return true; }).slice(0,8); }catch(e){ S.lastIn=null; }
  try{ const {data}=await sb.from('loan_payments').select('*').eq('household_id',S.hh.id).order('paid_on'); S.loanPays=data||[]; }catch(e){ S.loanPays=[]; }
  // transferências para a dona do cartão (null se a tabela não existir)
  try{ const {data,error}=await sb.from('card_transfers').select('*').eq('household_id',hh).eq('month',monthStart()).order('paid_on'); S.ctr=error?null:(data||[]); }catch(e){ S.ctr=null; }
}
// vales: o saldo passa de um mês para o outro, então precisa de todos os lançamentos deles e do último saldo acertado à mão
async function loadVales(){ const hh=S.hh.id;
  const q=()=>sb.from('transactions').select('amount,kind,wallet,paid_by,occurred_on,created_at').eq('household_id',hh).in('wallet',['va','vr']).order('created_at');
  let {data}=await q(), all=data||[];
  while(data&&data.length===1000){ ({data}=await q().range(all.length,all.length+999)); all=all.concat(data||[]); }
  const s=await sb.from('wallet_balances').select('*').eq('household_id',hh).order('created_at');
  S.vtx=all; S.vset=s.data||[]; }
async function refresh(full){ if(full) await loadAll(); else await loadMonth(); render(); }
// ao voltar para o app: nada se atualizou há menos de 30 s; só o mês se a carga completa tem menos de 5 min; senão, tudo
let lastLoad=0, lastFullLoad=0;
document.addEventListener('visibilitychange',()=>{ if(document.hidden||!S.hh||!S.user) return; const now=Date.now();
  if(now-lastLoad<30000) return; refresh(now-lastFullLoad>5*60000); });

/* ---------- contas do mês ---------- */
function billStatus(b){
  const [sy,sm]=b.start_month.split('-').map(Number); const idx=(S.y-sy)*12+(S.m-sm);
  if(idx<0) return null; if(b.kind==='parcelada' && idx>=b.installments) return null; if(!b.active && !S.billPaid.has(b.id)) return null;
  const day=Math.min(b.due_day,daysIn(S.y,S.m)); const due=ymd(S.y,S.m,day);
  let paid=S.billPaid.has(b.id); const t=todayStr();
  let status='pend'; if(paid) status='ok'; else if(due<t) status='late'; else { const diff=(new Date(due)-new Date(t))/864e5; if(diff<=5) status='soon'; }
  if(b.card_id){ paid=true; status='ok'; }
  return { ...b, due, idx, paid, status, label: b.kind==='parcelada'?`parcela ${idx+1} de ${b.installments}`:'' };
}
function billForMonth(b){ if(b.kind==='anual'){ const [sy,sm]=b.start_month.split('-').map(Number); if(S.m!==sm||S.y<sy) return null; const r=billStatus({...b,kind:'fixa'}); return r&&{...r,kind:'anual',label:'conta do ano'}; } return billStatus(b); }
const monthBills = () => S.bills.map(billForMonth).filter(Boolean).sort((a,b)=>a.due.localeCompare(b.due));
async function ensureCardBills(){
  const now=new Date(); if((S.y-now.getFullYear())*12+(S.m-now.getMonth()-1)>1) return;
  const due=S.bills.filter(b=>b.card_id&&b.active).map(b=>{ const [sy,sm]=b.start_month.split('-').map(Number); return {b,idx:(S.y-sy)*12+(S.m-sm)}; }).filter(x=>x.idx>=0&&!(x.b.kind==='parcelada'&&x.idx>=x.b.installments)&&!(x.b.kind==='anual'&&x.idx%12!==0));
  if(!due.length) return;
  const {data:have}=await sb.from('transactions').select('bill_id').in('bill_id',due.map(x=>x.b.id)).eq('bill_month',monthStart());
  const got=new Set((have||[]).map(r=>r.bill_id)); const miss=due.filter(x=>!got.has(x.b.id)); if(!miss.length) return;
  await sb.from('transactions').upsert(miss.map(({b,idx})=>{ const c=S.cards.find(k=>k.id===b.card_id); return {household_id:S.hh.id,kind:'despesa',amount:b.amount,description:b.name+(b.kind==='parcelada'?` (${idx+1}/${b.installments})`:''),category_id:b.category_id,paid_by:b.paid_by||S.user.id,bill_id:b.id,bill_month:monthStart(),card_id:b.card_id,payment_method:'Crédito',occurred_on:ymd(S.y,S.m,Math.min(c?.due_day||b.due_day,daysIn(S.y,S.m)))}; }),{onConflict:'bill_id,bill_month',ignoreDuplicates:true});
}

/* ---------- carregamentos complementares ---------- */
async function loadCatMem(){
  const {data}=await sb.from('transactions').select('id,description,category_id,kind,created_at').eq('household_id',S.hh.id).order('created_at',{ascending:false}).limit(1000); S.catMem=data||[]; }
async function loadCardOpen(){
  if(!S.cards.length){ S.cardOpen=[]; S.cardPaysAll=[]; return; }
  const n=new Date(); const m0=ymd(n.getFullYear(),n.getMonth()+1,1);
  const [a,b]=await Promise.all([sb.from('transactions').select('card_id,amount,occurred_on,description,group_id,inst_n,inst_total,bill_id').eq('household_id',S.hh.id).not('card_id','is',null).gte('occurred_on',m0),
    sb.from('card_payments').select('card_id,month').eq('household_id',S.hh.id).gte('month',m0)]);
  S.cardOpen=a.data||[]; S.cardPaysAll=b.data||[];
}
async function loadExtra2(){
  const hh=S.hh.id;
  const [ev,ch,rv]=await Promise.all([sb.from('events').select('*').eq('household_id',hh).order('created_at'),sb.from('challenges').select('*').eq('household_id',hh).order('created_at',{ascending:false}),sb.from('receivables').select('*').eq('household_id',hh).order('created_on',{ascending:false})]);
  S.events=ev.data||[]; S.challenges=ch.data||[]; S.recv=rv.data||[];
  await loadEvSpent(); await loadChTx();
}
async function loadEvSpent(){ S.evSpent=new Map(); if(!S.events.length) return;
  const {data}=await sb.from('transactions').select('event_id,amount').eq('household_id',S.hh.id).not('event_id','is',null);
  (data||[]).forEach(t=>S.evSpent.set(t.event_id,(S.evSpent.get(t.event_id)||0)+ +t.amount)); }
async function loadChTx(){ S.chTx={};
  for(const c of S.challenges){ try{ let q=sb.from('transactions').select('occurred_on,purchased_on,amount,description').eq('household_id',S.hh.id).eq('kind','despesa').gte('occurred_on',c.started_on);
    if(c.category_id&&c.keyword) q=q.or(`category_id.eq.${c.category_id},description.ilike.%${c.keyword}%`); else if(c.category_id) q=q.eq('category_id',c.category_id); else if(c.keyword) q=q.ilike('description',`%${c.keyword}%`);
    const {data}=await q; S.chTx[c.id]=data||[]; }catch(e){ S.chTx[c.id]=[]; } } }
// entrada fixa só vale a partir de starts_on (quando preenchido)
const incValendo=i=>!i.starts_on||monthStart()>=i.starts_on;
async function ensureIncomes(){
  const {data}=await sb.from('incomes').select('*').eq('household_id',S.hh.id).order('day'); S.incomes=data||[];
  const ci=curMonthIdx(); if(ci>0) return; const today=new Date().getDate();
  const due=S.incomes.filter(i=>i.active&&incValendo(i)&&!i.variable&&(ci<0||i.day<=today)); if(!due.length) return;
  const {data:have}=await sb.from('transactions').select('income_id').in('income_id',due.map(i=>i.id)).eq('bill_month',monthStart());
  const got=new Set((have||[]).map(r=>r.income_id)); const miss=due.filter(i=>!got.has(i.id)); if(!miss.length) return;
  await sb.from('transactions').upsert(miss.map(i=>({household_id:S.hh.id,kind:'receita',amount:i.amount,description:i.name,category_id:i.category_id,paid_by:i.user_id,wallet:i.wallet,scope:'casa',income_id:i.id,bill_month:monthStart(),occurred_on:ymd(S.y,S.m,Math.min(i.day,daysIn(S.y,S.m)))})),{onConflict:'income_id,bill_month',ignoreDuplicates:true});
}
async function loadSobra(){ const n=new Date(); const [py,pm]=addMonths(n.getFullYear(),n.getMonth()+1,-1); const key=`${py}-${pad(pm)}`; S.prevSobra=null;
  if(n.getDate()>15) return;
  try{ if(localStorage.getItem('sobra-'+S.hh.id+'-'+key)) return; }catch{}
  const {data:done}=await sb.from('goal_entries').select('id').eq('household_id',S.hh.id).eq('note','Sobra de '+MONTHS[pm-1]).limit(1); if(done?.length) return;
  const {data}=await sb.from('transactions').select('amount,kind,wallet').eq('household_id',S.hh.id).gte('occurred_on',ymd(py,pm,1)).lt('occurred_on',ymd(n.getFullYear(),n.getMonth()+1,1));
  const mt=(data||[]).filter(isMoney); const v=mt.reduce((a,x)=>a+(x.kind==='receita'?1:-1)* +x.amount,0);
  if(v>=20) S.prevSobra={v:Math.floor(v),key,m:pm}; }
async function loadCCount(){ S.ccount=new Map(); const ids=S.tx.map(t=>t.id); if(!ids.length) return;
  const {data}=await sb.from('tx_comments').select('tx_id').in('tx_id',ids.slice(0,300)); (data||[]).forEach(c=>S.ccount.set(c.tx_id,(S.ccount.get(c.tx_id)||0)+1)); }
async function loadCheckins(){ const {data}=await sb.from('week_checkins').select('week_start,saved').eq('household_id',S.hh.id).order('week_start',{ascending:false}).limit(60); S.checkins=data||[]; }
async function loadLanDays(){ const d=new Date(); d.setDate(d.getDate()-70);
  const {data}=await sb.from('transactions').select('created_at').eq('household_id',S.hh.id).is('bill_id',null).is('income_id',null).gte('created_at',isoD(d)).limit(2000);
  S.lanDays=[...new Set((data||[]).map(x=>isoD(new Date(x.created_at))))]; }
async function loadDebts(){ const {data}=await sb.from('debts').select('*').eq('household_id',S.hh.id).eq('active',true).order('created_at'); S.debts=data||[]; }
async function loadCardAhead(){ const a=monthStart(), [ny,nm]=addMonths(S.y,S.m,1), z=ymd(ny,nm,1);
  const {data}=await sb.from('transactions').select('*').eq('household_id',S.hh.id).not('card_id','is',null).gte('purchased_on',a).lt('purchased_on',z).gte('occurred_on',z).order('purchased_on',{ascending:false}).limit(200);
  S.cardAhead=(data||[]).filter(t=>!t.inst_n||t.inst_n===1);
  // tudo o que já está na fatura do mês que vem (compras e parcelas), para o limite do orçamento
  const [fy,fm]=addMonths(S.y,S.m,2);
  const r=await sb.from('transactions').select('amount,kind,category_id,bill_id,card_id').eq('household_id',S.hh.id).not('card_id','is',null).gte('occurred_on',z).lt('occurred_on',ymd(fy,fm,1)).limit(1000);
  S.nextCard=r.data||[]; }
