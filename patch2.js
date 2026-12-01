/* ---------- dados extras ---------- */
S.incomes=[]; S.events=[]; S.evSpent=new Map(); S.challenges=[]; S.chTx={}; S.recv=[];
const _la2=loadAll;
loadAll=async function(){ await _la2(); try{ await loadExtra2(); }catch(e){ console.warn(e); } };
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
const _lm2=loadMonth;
loadMonth=async function(){ try{ await ensureIncomes(); }catch(e){} await _lm2(); try{ if(S.events.length) await loadEvSpent(); }catch(e){} };

/* ---------- entradas fixas ---------- */
const curMonthIdx=()=>{ const n=new Date(); return (S.y-n.getFullYear())*12+(S.m-n.getMonth()-1); };
async function ensureIncomes(){
  const {data}=await sb.from('incomes').select('*').eq('household_id',S.hh.id).order('day'); S.incomes=data||[];
  const ci=curMonthIdx(); if(ci>0) return; const today=new Date().getDate();
  const due=S.incomes.filter(i=>i.active&&!i.variable&&(ci<0||i.day<=today)); if(!due.length) return;
  const {data:have}=await sb.from('transactions').select('income_id').in('income_id',due.map(i=>i.id)).eq('bill_month',monthStart());
  const got=new Set((have||[]).map(r=>r.income_id)); const miss=due.filter(i=>!got.has(i.id)); if(!miss.length) return;
  await sb.from('transactions').upsert(miss.map(i=>({household_id:S.hh.id,kind:'receita',amount:i.amount,description:i.name,category_id:i.category_id,paid_by:i.user_id,wallet:i.wallet,scope:'casa',income_id:i.id,bill_month:monthStart(),occurred_on:ymd(S.y,S.m,Math.min(i.day,daysIn(S.y,S.m)))})),{onConflict:'income_id,bill_month',ignoreDuplicates:true});
}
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
  const ask=S.incomes.filter(i=>i.active&&i.variable&&i.day<=today&&!incLaunched(i.id)); if(!ask.length) return '';
  return `<div class="card"><h3>Caiu?</h3><small class="muted">Entradas que mudam de valor. Confira e confirme.</small>${ask.map(i=>`<div class="split">${avatar(i.user_id,36)}<div class="t"><b>${esc(i.name)}</b><small>todo dia ${i.day}</small></div><input id="ip-${i.id}" inputmode="decimal" value="${moneyIn(i.amount)}" style="width:110px;padding:9px 10px"><button class="btn sm" data-x2="incok:${i.id}">Caiu</button></div>`).join('')}</div>`;
}

/* ---------- previsão do mês ---------- */
function forecast(){
  if(curMonthIdx()!==0) return null; const n=new Date(), d=n.getDate(), D=daysIn(S.y,S.m);
  const {rec,des}=totals();
  const daily=S.tx.filter(t=>t.kind==='despesa'&&!t.bill_id&&!t.card_id&&+t.occurred_on.slice(8,10)<=d).reduce((a,t)=>a+ +t.amount,0)/Math.max(d,1);
  const incs=S.incomes.filter(i=>i.active&&!incLaunched(i.id)&&(i.variable||i.day>d));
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

/* ---------- contas anuais ---------- */
function nextAnnual(b){ const [sy,sm]=b.start_month.split('-').map(Number); const n=new Date(); let y=Math.max(sy,n.getFullYear()); if(y===n.getFullYear()&&(sm<n.getMonth()+1)) y++; if(y<sy) y=sy; return {y,m:sm,months:Math.max(1,(y-n.getFullYear())*12+(sm-(n.getMonth()+1)))}; }
function annualHtml(list){ const an=S.bills.filter(b=>b.kind==='anual'&&b.active); if(!an.length&&!list) return '';
  return `<section><h2>Anuais <small>IPVA, IPTU, seguro</small></h2>${an.length?an.map(b=>{ const x=nextAnnual(b), cur=x.y===S.y&&x.m===S.m; const fb=cur?billForMonth(b):null; if(fb) return billRow(fb);
    return `<button class="row" data-billedit="${b.id}"><span class="d">${b.due_day}<small>${MON[x.m-1]}</small></span><span class="t"><div>${esc(b.name)}</div><small>Separem ${brl(b.amount/x.months)} por mês até ${MONTHS[x.m-1]}</small></span><span class="v">${brl(b.amount)}</span></button>`; }).join(''):'<p class="empty">Contas que vencem uma vez por ano. O app diz quanto separar por mês para não levar susto.</p>'}</section>`; }
function annualHint(){ const soon=S.bills.filter(b=>b.kind==='anual'&&b.active).map(b=>({b,...nextAnnual(b)})).filter(x=>x.months<=4&&!(x.y===S.y&&x.m===S.m&&S.billPaid.has(x.b.id))); if(!soon.length) return '';
  const tot=soon.reduce((a,x)=>a+ +x.b.amount/x.months,0);
  return `<div class="card"><h3>Contas do ano chegando</h3>${soon.map(x=>`<div class="spaced" style="padding:4px 0"><span>${esc(x.b.name)}, ${MONTHS[x.m-1]}</span><b>${brl(x.b.amount)}</b></div>`).join('')}<small class="muted">Separando ${brl(tot)} por mês, dá para pagar sem aperto.</small></div>`; }
const _bfm2=billForMonth;
billForMonth=function(b){ if(b.kind==='anual'){ const [sy,sm]=b.start_month.split('-').map(Number); if(S.m!==sm||S.y<sy) return null; const r=_bfm2({...b,kind:'fixa'}); return r&&{...r,kind:'anual',label:'conta do ano'}; } return _bfm2(b); };

/* ---------- privacidade ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>.privacy .big,.privacy .flow b,.privacy .pair b,.privacy .row .v,.privacy .goal b,.privacy .chart,.privacy .amt,.privacy b.in,.privacy b.out,.privacy .card .spaced b,.privacy .card p b{filter:blur(9px)}#h-eye svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;vertical-align:middle}
#lock{position:fixed;inset:0;z-index:100;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:30px}#lock input{max-width:220px;text-align:center;font-size:28px;letter-spacing:.4em}</style>`);
function setPrivacy(on){ document.documentElement.classList.toggle('privacy',on); try{ localStorage.setItem('privacy',on?'1':''); }catch{} const b=$('#h-eye'); if(b) b.innerHTML=eyeSvg(on); }
const eyeSvg=off=>off?'<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/></svg>':'<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
$('#h-settings').insertAdjacentHTML('beforebegin','<button class="textbtn" id="h-eye" aria-label="Esconder ou mostrar valores"></button>');
$('#h-eye').onclick=()=>setPrivacy(!document.documentElement.classList.contains('privacy'));
setPrivacy((()=>{ try{ return !!localStorage.getItem('privacy'); }catch{ return false; } })());

/* ---------- senha ao abrir ---------- */
const ls=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch{ return null; } };
async function sha(s){ const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('aduas:'+s)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
let hiddenAt=0;
function showLock(){ if(!ls('pin')||$('#lock')) return;
  document.body.insertAdjacentHTML('beforeend',`<div id="lock"><img src="/icone2.png" alt="" style="width:64px;height:64px;border-radius:18px"><h2 style="margin:0">A Duas</h2><input id="lk-in" type="password" inputmode="numeric" maxlength="8" placeholder="Senha" autocomplete="off"><div id="lk-msg" class="muted"></div>${ls('bio')?'<button class="btn sec sm" id="lk-bio">Usar digital</button>':''}<button class="link" id="lk-out">Esqueci a senha</button></div>`);
  const inp=$('#lk-in'); setTimeout(()=>inp.focus(),100);
  inp.oninput=async()=>{ if(inp.value.length>=4&&await sha(inp.value)===ls('pin')) $('#lock').remove(); else if(inp.value.length>=ls('pinlen')) { $('#lk-msg').textContent='Senha errada'; inp.value=''; } };
  if($('#lk-bio')) $('#lk-bio').onclick=bioUnlock; $('#lk-out').onclick=()=>{ if(confirm('Para entrar de novo, use o seu e-mail e a senha da conta. Sair?')){ ls('pin',null); ls('bio',null); sb.auth.signOut(); $('#lock').remove(); } };
  if(ls('bio')) bioUnlock(); }
async function bioUnlock(){ try{ const id=Uint8Array.from(atob(ls('bio')),c=>c.charCodeAt(0)); await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id}],userVerification:'required',timeout:60000}}); $('#lock')?.remove(); }catch(e){} }
async function bioSetup(){ const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'A Duas'},user:{id:new TextEncoder().encode(S.user.id),name:S.user.email,displayName:memberName(S.user.id)||'A Duas'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},timeout:60000}});
  ls('bio',btoa(String.fromCharCode(...new Uint8Array(cred.rawId)))); }
document.addEventListener('visibilitychange',()=>{ if(document.hidden) hiddenAt=Date.now(); else if(hiddenAt&&Date.now()-hiddenAt>60000) showLock(); });
function securityHtml(){ return `<section><h2>Segurança neste celular</h2>${ls('pin')?`<p class="muted" style="margin:0 0 8px;font-size:14.5px">O app pede senha ao abrir.${ls('bio')?' A digital também desbloqueia.':''}</p><div class="actions" style="margin-top:0">${!ls('bio')&&window.PublicKeyCredential?'<button class="btn sm sec" data-x2="bio">Usar digital</button>':''}<button class="btn sm sec" data-x2="pinoff">Tirar a senha</button></div>`:`<button class="btn sm sec" data-x2="pinon">Pedir senha ao abrir</button>`}</section>`; }
function pinForm(){ sheet(`<h3>Senha do app</h3><p class="muted" style="margin:0">Só números, de 4 a 8 dígitos. Vale só para este celular.</p>
  <label for="pn1">Senha</label><input id="pn1" type="password" inputmode="numeric" maxlength="8"><label for="pn2">Repita</label><input id="pn2" type="password" inputmode="numeric" maxlength="8">
  <div class="actions"><button class="btn" id="pn-ok">Salvar</button></div>`,(el,close)=>{ el.querySelector('#pn-ok').onclick=async()=>{ const a=el.querySelector('#pn1').value, b=el.querySelector('#pn2').value;
    if(!/^\d{4,8}$/.test(a)) return toast('Use de 4 a 8 números'); if(a!==b) return toast('As senhas não batem'); ls('pin',await sha(a)); ls('pinlen',String(a.length)); close(); toast('Senha ligada');
    if(window.PublicKeyCredential&&confirm('Quer desbloquear também com a digital?')) bioSetup().then(()=>toast('Digital ligada')).catch(()=>toast('Não deu para ligar a digital')); }; }); }

/* ---------- sogra: Pix e histórico ---------- */
const _fa2=fatAction;
fatAction=function(id){ _fa2(id); const f=faturas().find(x=>x.c.id===id); if(!f) return; const sh=document.querySelector('.sheet'); if(!sh) return;
  const pay=sh.querySelector('#f-pay'); if(pay) pay.onclick=async()=>{ const {error}=await sb.from('card_payments').insert({household_id:S.hh.id,card_id:f.c.id,month:monthStart(),paid_on:todayStr(),paid_by:S.user.id,amount:f.total}); if(error) return toast(errText(error)); $('#sheet-root').innerHTML=''; toast('Fatura marcada como paga'); refresh(true); };
  const act=sh.querySelector('.actions');
  if(f.c.pix_key) act.insertAdjacentHTML('beforebegin',`<div class="card" style="padding:12px 14px"><div class="spaced"><span><small class="muted">Pix${f.c.holder?' de '+esc(f.c.holder):''}</small><br><b style="filter:none">${esc(f.c.pix_key)}</b></span><button class="btn sm" id="f-pix">Copiar</button></div></div>`);
  act.insertAdjacentHTML('afterend','<section style="margin-top:18px"><h2>Pagamentos anteriores</h2><div id="f-hist"><p class="empty">Carregando…</p></div></section>');
  sh.querySelector('#f-pix')?.addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText(f.c.pix_key); toast('Pix copiado'); }catch{ toast('Não consegui copiar'); } });
  sb.from('card_payments').select('*').eq('card_id',f.c.id).order('month',{ascending:false}).limit(12).then(({data})=>{ const h=sh.querySelector('#f-hist'); if(h) h.innerHTML=(data||[]).length?data.map(p=>`<div class="spaced" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>Fatura de ${MONTHS[+p.month.slice(5,7)-1]}<br><small class="muted">paga em ${fmtDate(p.paid_on)}${p.paid_by?' por '+esc(memberName(p.paid_by)):''}</small></span><b>${p.amount?brl(p.amount):''}</b></div>`).join(''):'<p class="empty">Nenhum pagamento registrado ainda.</p>'; }); };
const _cf2=cardForm;
cardForm=function(c){ _cf2(c); const sh=document.querySelector('.sheet'); const lim=sh.querySelector('#k-lim'); if(!lim) return;
  lim.closest('.two').insertAdjacentHTML('afterend',`<label for="k-pix">Chave Pix de quem recebe a fatura</label><input id="k-pix" placeholder="Opcional: CPF, celular ou e-mail" value="${esc(c?.pix_key||'')}">`);
  const btn=sh.querySelector('#k-save'); const old=btn.onclick; btn.onclick=async()=>{ const pix=sh.querySelector('#k-pix').value.trim()||null; const id=c?.id; await old(); if(id) await sb.from('cards').update({pix_key:pix}).eq('id',id); else { const {data}=await sb.from('cards').select('id').eq('household_id',S.hh.id).order('created_at',{ascending:false}).limit(1); if(data?.[0]) await sb.from('cards').update({pix_key:pix}).eq('id',data[0].id); } refresh(true); }; };

/* ---------- busca e planilha ---------- */
let srchT=null;
function searchHtml(){ return `<div style="display:flex;gap:8px;margin-top:12px"><input id="srch" type="search" placeholder="Buscar em todos os meses, ex.: ifood" enterkeyhint="search"><button class="btn sm sec" data-x2="csv" aria-label="Baixar planilha">⬇️</button></div><div id="srch-res"></div>`; }
async function runSearch(term){ const r=$('#srch-res'); if(!r) return; if(term.length<2){ r.innerHTML=''; return; }
  const {data}=await sb.from('transactions').select('*').eq('household_id',S.hh.id).ilike('description',`%${term}%`).order('occurred_on',{ascending:false}).limit(300);
  const l=data||[]; const out=l.filter(t=>t.kind==='despesa').reduce((a,t)=>a+ +t.amount,0), inn=l.filter(t=>t.kind==='receita').reduce((a,t)=>a+ +t.amount,0);
  r.innerHTML=`<div class="card" style="margin-top:10px"><b>${l.length} lançamento${l.length===1?'':'s'}</b><small class="muted"> com “${esc(term)}”</small><p style="margin:6px 0 0">${out?`Saiu <b class="out">${brl(out)}</b>`:''}${out&&inn?', ':''}${inn?`entrou <b class="in">${brl(inn)}</b>`:''}</p>${l.length?`<button class="link" data-x2="csvs">Baixar esses em planilha</button>`:''}</div>${l.slice(0,50).map(txRow).join('')}`;
  r.querySelectorAll('[data-tx]').forEach(el=>el.onclick=()=>txForm(l.find(t=>t.id===el.dataset.tx))); S.srch=l; }
function csvOf(list){ const c=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const rows=[['Data','Tipo','Descrição','Categoria','Valor','Quem','Pagou com','Evento']].concat(list.map(t=>[fmtDate(t.purchased_on||t.occurred_on)+'/'+(t.purchased_on||t.occurred_on).slice(0,4),t.kind==='receita'?'Entrada':'Saída',t.description||'',catById(t.category_id)?.name||'',(t.kind==='receita'?'':'-')+Number(t.amount).toFixed(2).replace('.',','),memberName(t.paid_by),t.card_id?(cardById(t.card_id)?.name||'Cartão'):WAL[t.wallet]||'',S.events.find(e=>e.id===t.event_id)?.name||'']));
  return '﻿'+rows.map(r=>r.map(c).join(';')).join('\r\n'); }
function download(name,text){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); }
function csvSheet(){ sheet(`<h3>Baixar planilha</h3><p class="muted" style="margin:0">Abre no Excel e no Google Planilhas.</p><div class="actions" style="flex-direction:column"><button class="btn" id="cs-m">${MONTHS[S.m-1][0].toUpperCase()+MONTHS[S.m-1].slice(1)} de ${S.y}</button><button class="btn sec" id="cs-y">O ano de ${S.y} inteiro</button></div>`,(el,close)=>{
  el.querySelector('#cs-m').onclick=()=>{ download(`a-duas-${S.y}-${pad(S.m)}.csv`,csvOf(S.tx)); close(); };
  el.querySelector('#cs-y').onclick=async()=>{ const {data}=await sb.from('transactions').select('*').eq('household_id',S.hh.id).gte('occurred_on',`${S.y}-01-01`).lt('occurred_on',`${S.y+1}-01-01`).order('occurred_on'); download(`a-duas-${S.y}.csv`,csvOf(data||[])); close(); }; }); }

/* ---------- reserva de emergência ---------- */
function avgSpend(){ const ms=[]; for(let k=1;k<=3;k++){ const [y,m]=addMonths(S.y,S.m,-k); const p=ymd(y,m,1).slice(0,7); const v=S.hist.filter(t=>t.kind==='despesa'&&t.occurred_on.startsWith(p)).reduce((a,t)=>a+ +t.amount,0); if(v) ms.push(v); } return ms.length?ms.reduce((a,b)=>a+b,0)/ms.length:0; }
function reserveHtml(){ const avg=avgSpend(); const g=S.goals.find(x=>/reserva|emerg/i.test(x.name));
  if(g){ const s=goalSaved(g.id); return avg?`<div class="card"><h3>🛟 Reserva de emergência</h3><p style="margin:6px 0 0">Cobre <b>${(s/avg).toFixed(1).replace('.',',')} ${s/avg>=1&&s/avg<2?'mês':'meses'}</b> dos gastos de vocês (${brl(avg)} por mês).</p>${barHtml(s/(avg*6),'goal')}<small class="muted">O recomendado é de 3 a 6 meses: ${brl(avg*3)} a ${brl(avg*6)}.</small></div>`:''; }
  if(!avg) return '';
  return `<div class="card"><h3>🛟 Reserva de emergência</h3><p style="margin:6px 0 0">Pelos gastos dos últimos meses (${brl(avg)} por mês), a reserva ideal fica entre <b>${brl(avg*3)}</b> e <b>${brl(avg*6)}</b>.</p><button class="btn sm" style="margin-top:10px" data-x2="reserva">Criar a caixinha da reserva</button></div>`; }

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

/* ---------- a receber de outras pessoas ---------- */
function recvHtml(){ const open=S.recv.filter(r=>!r.received_on), tot=open.reduce((a,r)=>a+ +r.amount,0);
  return `<section><h2>Outras pessoas devem a vocês ${tot?`<small>${brl(tot)}</small>`:''}</h2>${S.recv.slice(0,12).map(r=>`<button class="row" data-x2="rv:${r.id}">${dayCell(r.created_on)}<span class="t"><div>${esc(r.person)}</div><small>${r.received_on?`<span class="pill ok">recebido em ${fmtDate(r.received_on)}</span> `:'<span class="pill soon">a receber</span> '}${esc(r.note||'')}</small></span><span class="v">${brl(r.amount)}</span></button>`).join('')||'<p class="empty">Quando racharem uma conta com amigos ou alguém ficar devendo, anote aqui.</p>'}<button class="btn sec loanbtn" data-x2="rvnew">Anotar quem deve</button></section>`; }
function recvForm(r){ const isEdit=!!r;
  sheet(`<h3>${isEdit?esc(r.person):'Quem deve a vocês'}</h3>${isEdit?`<p class="muted" style="margin:0">${brl(r.amount)}${r.note?', '+esc(r.note):''}. Anotado em ${fmtDate(r.created_on)}.</p>`:`
    <label for="r-p">Quem</label><input id="r-p" placeholder="Ex.: Ana"><div class="two"><div><label for="r-a">Valor (R$)</label><input id="r-a" inputmode="decimal"></div><div><label for="r-n">Do quê</label><input id="r-n" placeholder="Ex.: pizza de sábado"></div></div>`}
    <div class="actions">${isEdit?`<button class="btn del" id="r-del">Apagar</button>${r.received_on?'<button class="btn sec" id="r-undo">Ainda não recebi</button>':'<button class="btn" id="r-ok">Recebi</button>'}`:'<button class="btn" id="r-save">Anotar</button>'}</div>`,
  (el,close)=>{ const q=x=>el.querySelector(x);
    if(q('#r-save')) q('#r-save').onclick=async()=>{ const person=q('#r-p').value.trim(), amount=parseMoney(q('#r-a').value); if(!person) return toast('Diga quem deve'); if(!(amount>0)) return toast('Digite um valor maior que zero');
      const {error}=await sb.from('receivables').insert({household_id:S.hh.id,person,amount,note:q('#r-n').value.trim()||null}); if(error) return toast(errText(error)); close(); toast('Anotado'); refresh(true); };
    if(q('#r-ok')) q('#r-ok').onclick=async()=>{ await sb.from('receivables').update({received_on:todayStr()}).eq('id',r.id); close(); toast('Recebido'); refresh(true); };
    if(q('#r-undo')) q('#r-undo').onclick=async()=>{ await sb.from('receivables').update({received_on:null}).eq('id',r.id); close(); refresh(true); };
    if(q('#r-del')) q('#r-del').onclick=async()=>{ if(!confirm('Apagar?')) return; await sb.from('receivables').delete().eq('id',r.id); close(); refresh(true); };
  }); }

/* ---------- telas: encaixes ---------- */
const _vOrc2=vOrc; vOrc=function(){ return _vOrc2()+incomesHtml()+eventsHtml(); };
const _vMetas2=vMetas; vMetas=function(){ return reserveHtml()+_vMetas2(); };
const _vLanc2=vLanc; vLanc=function(){ return searchHtml()+_vLanc2()+recvHtml(); };
const _render2=render;
render=function(){ _render2(); const M=$('#main');
  if(S.tab==='inicio'){ const h=M.querySelector('.hero'); if(h) h.insertAdjacentHTML('afterend',incomePromptHtml()+forecastHtml()+annualHint()+challengesHtml()); }
  if(S.tab==='lanc'){ const s=$('#srch'); if(s){ s.value=S.srchTerm||''; s.oninput=()=>{ S.srchTerm=s.value.trim(); clearTimeout(srchT); srchT=setTimeout(()=>runSearch(S.srchTerm),350); }; if(S.srchTerm) runSearch(S.srchTerm); } }
  if(S.tab==='contas'){ const anns=annualHtml(true); const sec=[...M.querySelectorAll('section')].find(x=>x.querySelector('h2')?.textContent.startsWith('Parceladas')); if(sec) sec.insertAdjacentHTML('afterend',anns);
    [...M.querySelectorAll('[data-billedit]')].forEach(el=>{ const b=S.bills.find(x=>x.id===el.dataset.billedit); if(b?.kind==='anual'&&el.closest('section')?.querySelector('h2')?.textContent.startsWith('Fora')) el.remove(); });
    const fora=[...M.querySelectorAll('section')].find(x=>x.querySelector('h2')?.textContent.startsWith('Fora')); if(fora&&!fora.querySelector('.row')) fora.remove();
    M.querySelectorAll('[data-billedit]').forEach(el=>el.onclick=()=>billForm(S.bills.find(b=>b.id===el.dataset.billedit))); M.querySelectorAll('[data-bill]').forEach(el=>el.onclick=()=>billAction(el.dataset.bill)); }
};
const _settings2=settings;
settings=function(){ _settings2(); const sh=document.querySelector('.sheet'); const who=[...sh.querySelectorAll('section')].find(x=>x.querySelector('h2')?.textContent.startsWith('Quem')); if(who) who.insertAdjacentHTML('beforebegin',securityHtml()); };
document.addEventListener('click',async e=>{ const el=e.target.closest('[data-x2]'); if(!el) return; const [k,id]=el.dataset.x2.split(':');
  if(k==='inc') return incomeForm(S.incomes.find(i=>i.id===id)); if(k==='incnew') return incomeForm();
  if(k==='incok'){ const i=S.incomes.find(x=>x.id===id); const v=parseMoney($('#ip-'+id).value); if(!(v>0)) return toast('Digite o valor que caiu');
    const {error}=await sb.from('transactions').upsert({household_id:S.hh.id,kind:'receita',amount:v,description:i.name,category_id:i.category_id,paid_by:i.user_id,wallet:i.wallet,scope:'casa',income_id:i.id,bill_month:monthStart(),occurred_on:todayStr()},{onConflict:'income_id,bill_month',ignoreDuplicates:true}); if(error) return toast(errText(error)); toast('Lançado'); return refresh(); }
  if(k==='ev') return eventForm(S.events.find(x=>x.id===id)); if(k==='evnew') return eventForm(); if(k==='evnatal') return eventForm(null,{name:'Natal '+S.y,icon:'🎄'});
  if(k==='bio'){ try{ await bioSetup(); toast('Digital ligada'); $('#sheet-root').innerHTML=''; }catch{ toast('Não deu para ligar a digital neste celular'); } return; }
  if(k==='pinon'){ $('#sheet-root').innerHTML=''; return pinForm(); } if(k==='pinoff'){ ls('pin',null); ls('bio',null); toast('Senha desligada'); $('#sheet-root').innerHTML=''; return; }
  if(k==='csv') return csvSheet(); if(k==='csvs') return download('a-duas-busca.csv',csvOf(S.srch||[]));
  if(k==='reserva'){ const avg=avgSpend(); const {error}=await sb.from('goals').insert({household_id:S.hh.id,name:'Reserva de emergência',icon:'🛟',target:Math.round(avg*6),kind:'junta',owner:S.user.id}); if(error) return toast(errText(error)); toast('Caixinha criada'); return refresh(true); }
  if(k==='chnew') return challengeForm();
  if(k==='ch'){ const c=S.challenges.find(x=>x.id===id); if(confirm(`Encerrar o desafio “${c.name}”?`)){ await sb.from('challenges').delete().eq('id',id); refresh(true); } return; }
  if(k==='rvnew') return recvForm(); if(k==='rv') return recvForm(S.recv.find(r=>r.id===id));
});
const _boot2=boot; boot=async function(){ await _boot2(); if(S.user) showLock(); };

/* ---------- evento no lançamento e conta anual (interceptação) ---------- */
const _sbFrom=sb.from.bind(sb);
sb.from=function(t){ const q=_sbFrom(t);
  const fix=r=>{ if(t==='transactions'&&S._evPend!==undefined&&r.kind!=='receita') r.event_id=S._evPend; if(t==='bills'&&S._bkPend) r.kind=S._bkPend; return r; };
  if((t==='transactions'||t==='bills')&&q.insert&&q.update){ const ins=q.insert.bind(q), upd=q.update.bind(q);
    q.insert=(v,o)=>ins(Array.isArray(v)?v.map(fix):fix(v),o); q.update=(v,o)=>upd(fix({...v}),o); }
  return q; };
const _txForm2=txForm;
txForm=function(t,pre){ _txForm2(t,pre); const evs=S.events.filter(e=>e.active||e.id===t?.event_id); if(!evs.length) return;
  const sh=document.querySelector('.sheet'); let ev=t?.event_id||pre?.event_id||null;
  sh.querySelector('details').insertAdjacentHTML('beforebegin',`<div id="x-evw"><label>Faz parte de um evento?</label><div class="chips" id="x-ev">${evs.map(e=>`<button class="chip" data-e="${e.id}">${esc(e.icon||'🎉')} ${esc(e.name)}</button>`).join('')}</div></div>`);
  const paint=()=>{ sh.querySelectorAll('#x-ev .chip').forEach(b=>b.classList.toggle('on',b.dataset.e===ev)); sh.querySelector('#x-evw').classList.toggle('hidden',sh.querySelector('#k button.on')?.dataset.k==='receita'); };
  sh.querySelector('#x-ev').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ ev=ev===b.dataset.e?null:b.dataset.e; paint(); } };
  sh.querySelector('#k').addEventListener('click',()=>setTimeout(paint)); paint();
  const btn=sh.querySelector('#x-save'), old=btn.onclick; btn.onclick=async()=>{ S._evPend=ev; try{ await old(); } finally{ S._evPend=undefined; } }; };
const _billForm2=billForm;
billForm=function(b){ _billForm2(b); const sh=document.querySelector('.sheet'); const bk=sh.querySelector('#bk'); let an=b?.kind==='anual';
  bk.insertAdjacentHTML('beforeend','<button data-k="anual">Anual</button>');
  const set=()=>{ if(!an) return; bk.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.k==='anual')); sh.querySelector('#b-instw').classList.add('hidden'); sh.querySelector('#b-amtlbl').textContent='Valor (R$)'; sh.querySelector('#b-startlbl').textContent='Vence em (mês)'; };
  bk.addEventListener('click',e=>{ const x=e.target.closest('button'); if(!x) return; an=x.dataset.k==='anual'; set(); }); set();
  const btn=sh.querySelector('#b-save'), old=btn.onclick; btn.onclick=async()=>{ S._bkPend=an?'anual':null; try{ await old(); } finally{ S._bkPend=null; } }; };
ensureCardBills=async function(){
  const now=new Date(); if((S.y-now.getFullYear())*12+(S.m-now.getMonth()-1)>1) return;
  const due=S.bills.filter(b=>b.card_id&&b.active).map(b=>{ const [sy,sm]=b.start_month.split('-').map(Number); return {b,idx:(S.y-sy)*12+(S.m-sm)}; }).filter(x=>x.idx>=0&&!(x.b.kind==='parcelada'&&x.idx>=x.b.installments)&&!(x.b.kind==='anual'&&x.idx%12!==0));
  if(!due.length) return;
  const {data:have}=await sb.from('transactions').select('bill_id').in('bill_id',due.map(x=>x.b.id)).eq('bill_month',monthStart());
  const got=new Set((have||[]).map(r=>r.bill_id)); const miss=due.filter(x=>!got.has(x.b.id)); if(!miss.length) return;
  await sb.from('transactions').upsert(miss.map(({b,idx})=>{ const c=S.cards.find(k=>k.id===b.card_id); return {household_id:S.hh.id,kind:'despesa',amount:b.amount,description:b.name+(b.kind==='parcelada'?` (${idx+1}/${b.installments})`:''),category_id:b.category_id,paid_by:b.paid_by||S.user.id,bill_id:b.id,bill_month:monthStart(),card_id:b.card_id,payment_method:'Crédito',occurred_on:ymd(S.y,S.m,Math.min(c?.due_day||b.due_day,daysIn(S.y,S.m)))}; }),{onConflict:'bill_id,bill_month',ignoreDuplicates:true});
};
