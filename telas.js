/* ---------- telas ---------- */
const FAB={inicio:['Lançar',()=>txForm()],lanc:['Lançar',()=>txForm()],orc:['Categoria',()=>catForm()],contas:['Conta',()=>billForm()],metas:['Caixinha',()=>goalForm()]};
function render(){
  if(simpleOn()&&(S.tab==='orc'||S.tab==='metas')) S.tab='inicio';
  $('#h-name').textContent=S.hh?.name||'A Duas';
  $('#m-label').textContent=`${MONTHS[S.m-1][0].toUpperCase()+MONTHS[S.m-1].slice(1)} de ${S.y}`;
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
  $('#fab-l').textContent=FAB[S.tab][0]; $('#fab').onclick=FAB[S.tab][1];
  const M=$('#main');
  if(S.tab==='inicio'&&simpleOn()&&isCur()){
    M.innerHTML=todayHtml()+incomePromptHtml()+weekDueHtml()+momentHtml()+`<button class="link" data-x5="full" style="display:block;margin:18px auto 0">Ver tudo</button>`;
    M.querySelectorAll('[data-bill]').forEach(el=>el.onclick=()=>billAction(el.dataset.bill)); M.querySelectorAll('[data-fat]').forEach(el=>el.onclick=()=>fatAction(el.dataset.fat));
    return;
  }
  M.innerHTML=({inicio:vInicio,lanc:vLanc,orc:vOrc,contas:vContas,metas:vMetas})[S.tab]();
  bindRows();
  if(S.tab==='lanc'){ const s=$('#srch'); if(s){ s.value=S.srchTerm||''; s.oninput=()=>{ S.srchTerm=s.value.trim(); clearTimeout(srchT); srchT=setTimeout(()=>runSearch(S.srchTerm),350); }; if(S.srchTerm) runSearch(S.srchTerm); } }
  if(S.tab==='contas') bindCal();
  M.querySelectorAll('#aheadsec [data-tx],#aheadin [data-tx]').forEach(el=>el.onclick=()=>txForm((S.cardAhead||[]).find(t=>t.id===el.dataset.tx)));
  M.querySelectorAll('.lastin[data-tx]').forEach(el=>el.onclick=()=>txForm((S.lastIn||[]).find(t=>t.id===el.dataset.tx)));
}
function totals(soDinheiro){ let rec=0,des=0; for(const t of S.tx){ if(soDinheiro&&!isMoney(t)) continue; if(t.kind==='receita') rec+=+t.amount; else des+=+t.amount; } return {rec,des,saldo:rec-des}; }
// No mês atual o limite vale para o que se compra agora: fora do cartão conta neste mês, no cartão conta na fatura do mês que vem
const limiteNoCartao=()=>isCur()&&(S.cards||[]).some(c=>c.active);
function limitByCat(){ if(!limiteNoCartao()) return spentByCat();
  const m=new Map(), add=(id,v)=>{ if(id) m.set(id,(m.get(id)||0)+ +v); };
  S.tx.forEach(t=>{ if(t.kind==='despesa'&&!t.card_id) add(t.category_id,t.amount); });
  const prox=(S.nextCard||[]).filter(t=>t.kind==='despesa'); prox.forEach(t=>add(t.category_id,t.amount));
  // assinaturas e parcelas fixas do cartão que o app só lança quando o mês chegar
  const [ny,nm]=addMonths(S.y,S.m,1);
  (S.bills||[]).filter(b=>b.active&&b.card_id&&b.kind!=='anual'&&!prox.some(t=>t.bill_id===b.id)).forEach(b=>{ const [sy,sm]=b.start_month.split('-').map(Number); const i=(ny-sy)*12+(nm-sm);
    if(i>=0&&(b.kind!=='parcelada'||i<b.installments)) add(b.category_id,b.amount); });
  return m; }
function spentByCat(){ const m=new Map(); for(const t of S.tx) if(t.kind==='despesa'&&t.category_id) m.set(t.category_id,(m.get(t.category_id)||0)+ +t.amount); return m; }
function goalSaved(gid){ return S.entries.filter(e=>e.goal_id===gid).reduce((s,e)=>s+ +e.amount,0); }
const barHtml=(p,cls='')=>{ const w=Math.min(100,Math.max(0,p*100)); const c=cls||(p>1?'over':p>=.8?'warn':''); return `<div class="bar"><i class="${c}" style="width:${w}%"></i></div>`; };

function txRow(t){ const c=catById(t.category_id); const r=t.kind==='receita';
  const col=catColor(c);
  return `<button class="row" data-tx="${t.id}"><span class="ic tint" style="--c:${col[1]}">${esc(c?.icon||WALI[t.wallet]||(r?'💰':'📦'))}</span><span class="t"><div>${esc(t.description||c?.name||'Sem descrição')}</div><small>${avatar(t.paid_by,16)} ${parts([shortDate(t.purchased_on||t.occurred_on),c?c.name:'Sem categoria',t.scope==='pessoal'&&t.kind==='despesa'?'só de '+memberName(t.paid_by):'',payLabel(t)])}</small></span><span class="v ${r?'in':'out'}">${r?'+':'−'} ${brl(t.amount)}</span></button>`; }
// toque em Entrou ou Saiu: todos os lançamentos que formam o valor
function flowSheet(kind,money){
  const l=S.tx.filter(t=>t.kind===kind&&(!money||isMoney(t))).sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on));
  sheet(`<h3>${kind==='receita'?'Entrou':'Saiu'} em ${MONTHS[S.m-1]}</h3><div class="amt" style="font-size:30px;font-weight:800;margin:6px 0">${brl(l.reduce((a,t)=>a+ +t.amount,0))}</div><p class="muted" style="margin:0 0 6px">${l.length} lançamento${l.length===1?'':'s'}${money?', sem os vales':''}. Toque num para editar.</p>${l.length?l.map(txRow).join(''):'<p class="empty">Nenhum lançamento neste mês.</p>'}`,
  (el,close)=>el.querySelectorAll('[data-tx]').forEach(b=>b.onclick=()=>{ close(); txForm(S.tx.find(t=>t.id===b.dataset.tx)); }));
}
function billRow(b){ const c=catById(b.category_id); const tag=b.card_id?['','💳 na fatura do '+(S.cards.find(k=>k.id===b.card_id)?.name||'cartão')]:{ok:['ok','paga'],late:['late','atrasada'],soon:['soon','vence logo'],pend:['','a pagar']}[b.status];
  return `<button class="row" ${b.card_id?'data-billedit':'data-bill'}="${b.id}">${dayCell(b.due)}<span class="t"><div>${esc(b.name)}</div><small><span class="pill ${tag[0]}">${tag[1]}</span> ${parts([b.label,c?.name])}</small></span><span class="v">${brl(b.amount)}</span></button>`; }
// linha do extrato com as marcas: fora do padrão, comentários e comprovante
function txRowMain(t){ const n=S.ccount.get(t.id), r=oddTx(t);
  const mark=(r?'<span class="odd">⚠️ acima do normal</span> ':'')+(n?`💬${n} `:'')+(t.receipt_path?'🧾 ':'');
  return mark?txRow(t).replace('<small>','<small>'+mark):txRow(t); }

function split(){
  const ms=S.members; if(ms.length<2) return null;
  const inc={},paid={}; ms.forEach(m=>{inc[m.user_id]=0;paid[m.user_id]=0;}); let casa=0;
  // compra no cartão de outra pessoa (ex.: da sogra) só conta como paga quando alguém transfere para ela
  const own=new Set(S.ctr?S.cards.filter(ownerCard).map(c=>c.id):[]);
  for(const t of S.tx){ if(!(t.paid_by in inc)) continue; const a=+t.amount;
    if(t.kind==='receita'){ inc[t.paid_by]+=a; continue; }
    if(t.scope!=='pessoal'){ casa+=a; if(!own.has(t.card_id)) paid[valeDono(t.paid_by,t.wallet)]+=a; }
    else if(own.has(t.card_id)) paid[t.paid_by]-=a; }
  for(const x of (S.ctr||[])){ if(x.paid_by in paid) paid[x.paid_by]+=+x.amount; }
  for(const x of S.settles){ if(x.from_user in paid) paid[x.from_user]+=+x.amount; if(x.to_user in paid) paid[x.to_user]-=+x.amount; }
  const totInc=Object.values(inc).reduce((a,b)=>a+b,0);
  const rows=ms.map(m=>{ const share=totInc>0?inc[m.user_id]/totInc:1/ms.length; const due=casa*share; return {m,share,due,paid:paid[m.user_id],bal:paid[m.user_id]-due}; });
  return {rows,casa,totInc};
}
function pace(g){ const d=new Date(); d.setMonth(d.getMonth()-3); const s0=ymd(d.getFullYear(),d.getMonth()+1,d.getDate()); return S.entries.filter(e=>e.goal_id===g.id&&e.occurred_on>=s0).reduce((a,e)=>a+ +e.amount,0)/3; }
function eta(g){ const s=goalSaved(g.id), falta=g.target-s; if(falta<=0) return 'Meta alcançada.'; const p=pace(g); if(p<=0) return 'Guardem um primeiro valor para o app calcular quando chegam lá.'; const n=Math.ceil(falta/p); const d=new Date(); d.setMonth(d.getMonth()+n); return `No ritmo atual (${brl(p)} por mês), chegam lá em ${MONTHS[d.getMonth()]} de ${d.getFullYear()}.`; }

function chart(){
  const months=[]; for(let i=5;i>=0;i--){ const d=new Date(S.y,S.m-1-i,1); months.push({y:d.getFullYear(),m:d.getMonth()+1,in:0,out:0}); }
  for(const t of S.hist){ const [y,m]=t.occurred_on.split('-').map(Number); const mo=months.find(x=>x.y===y&&x.m===m); if(!mo) continue; if(t.kind==='receita') mo.in+=+t.amount; else mo.out+=+t.amount; }
  const max=Math.max(1,...months.map(x=>Math.max(x.in,x.out)));
  if(!months.some(x=>x.in||x.out)) return '<p class="empty">O gráfico aparece quando houver lançamentos.</p>';
  const W=340,H=150,base=126,gw=W/6;
  const bars=months.map((mo,i)=>{ const x=i*gw+gw/2, hi=mo.in/max*104, ho=mo.out/max*104, cur=mo.y===S.y&&mo.m===S.m;
    return `<g data-month="${mo.y}-${mo.m}"><rect x="${x-18}" y="0" width="36" height="${H}" fill="transparent"/>
      <rect x="${x-13}" y="${base-hi}" width="12" height="${Math.max(hi,1.5)}" rx="3" fill="var(--in)" opacity="${cur?1:.55}"/>
      <rect x="${x+1}" y="${base-ho}" width="12" height="${Math.max(ho,1.5)}" rx="3" fill="var(--out)" opacity="${cur?1:.55}"/>
      <text x="${x}" y="${H-6}" text-anchor="middle" class="${cur?'cur':''}">${MON[mo.m-1]}</text></g>`; }).join('');
  // média só de meses encerrados e usados desde o dia 1 (o mês em que o app começou e o atual ficam de fora)
  const now=new Date(), ym=(y,m)=>y*12+m, born=S.hh.created_at?new Date(S.hh.created_at):null;
  const first=born?ym(born.getFullYear(),born.getMonth()+1)+(born.getDate()>1?1:0):0;
  const withOut=months.filter(x=>x.out>0&&ym(x.y,x.m)<ym(now.getFullYear(),now.getMonth()+1)&&ym(x.y,x.m)>=first); const avg=withOut.length?withOut.reduce((a,x)=>a+x.out,0)/withOut.length:0;
  const sob=months.filter(x=>x.in||x.out).map(x=>x.in-x.out); const best=months.reduce((a,x)=>(x.in-x.out)>(a.in-a.out)?x:a,months[0]);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas e saídas dos últimos 6 meses"><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--line)"/>${bars}</svg>
    <div class="legend"><span><i style="background:var(--in)"></i>Entrou</span><span><i style="background:var(--out)"></i>Saiu</span></div>
    <p class="muted" style="font-size:14px;margin:10px 0 0">${withOut.length?`Gasto médio: <b style="color:var(--ink)">${brl(avg)}</b> por mês, contando só meses encerrados.`:'O gasto médio aparece quando fechar o primeiro mês completo.'}${sob.length>1&&(best.in-best.out)>0?` O mês que mais sobrou foi ${MONTHS[best.m-1]}, com ${brl(best.in-best.out)}.`:''} Toque num mês para abrir.</p>`;
}
const loanPaid=l=>S.loanPays.filter(p=>p.loan_id===l.id).reduce((a,p)=>a+ +p.amount,0);
const loanLeft=l=>l.returned_on?0:Math.max(0,+l.amount-loanPaid(l));
function loanLine(l){ const back=!!l.returned_on, pd=loanPaid(l);
  const pill=back?`<span class="pill ok">devolvido em ${fmtDate(l.returned_on)}</span> `:pd>0?`<span class="pill soon">faltam ${brl(loanLeft(l))}</span> `:'<span class="pill soon">em aberto</span> ';
  return `<button class="row" data-loan="${l.id}">${dayCell(l.lent_on)}<span class="t"><div>${esc(memberName(l.lender))} → ${esc(memberName(l.borrower))}</div><small>${pill}${esc(l.note)}</small></span><span class="v">${brl(l.amount)}</span></button>`; }
function loansBalance(){ const open=S.loans.filter(l=>loanLeft(l)>0.004); if(S.members.length<2||!open.length) return null;
  const [a,b]=S.members.map(m=>m.user_id); let net=0; open.forEach(l=>{ net+=(l.lender===a?1:-1)*loanLeft(l); });
  return {open, debtor: net>0?b:a, creditor: net>0?a:b, value:Math.abs(net)}; }

// saldo = último valor acertado à mão + o que entrou e saiu depois dele (sem acerto, soma tudo desde o começo)
// quem não tem o próprio vale usa o da outra: o gasto desconta do saldo (e conta na divisão) de quem é a dona
function temVale(uid,w){ const m=S.members.find(x=>x.user_id===uid); return +(m?.[w+'_monthly']||0)>0||(S.vtx||[]).some(t=>t.wallet===w&&t.paid_by===uid&&t.kind==='receita')||(S.vset||[]).some(x=>x.user_id===uid&&x.wallet===w); }
function valeDono(uid,w){ if(w!=='va'&&w!=='vr') return uid; if(temVale(uid,w)) return uid; const donas=S.members.filter(m=>temVale(m.user_id,w)); return donas.length===1?donas[0].user_id:uid; }
const doVale=(t,uid,w)=>t.wallet===w&&(t.kind==='receita'?t.paid_by===uid:valeDono(t.paid_by,w)===uid);
function valeSaldo(uid,w){
  const fim=nextMonthStart();
  const set=(S.vset||[]).filter(x=>x.user_id===uid&&x.wallet===w&&x.set_on<fim).pop();
  const depois=t=>!set||t.occurred_on>set.set_on||(t.occurred_on===set.set_on&&new Date(t.created_at)>new Date(set.created_at));
  const left=(S.vtx||[]).filter(t=>doVale(t,uid,w)&&t.occurred_on<fim&&depois(t)).reduce((a,t)=>a+(t.kind==='receita'?1:-1)* +t.amount,set?+set.amount:0);
  return {set,left:Math.round(left*100)/100};
}
function vales(){
  const out=[];
  for(const m of S.members) for(const w of ['va','vr']){
    const conf=+(m[w+'_monthly']||0);
    const inc=S.tx.filter(t=>doVale(t,m.user_id,w)&&t.kind==='receita').reduce((a,t)=>a+ +t.amount,0);
    const sp=S.tx.filter(t=>doVale(t,m.user_id,w)&&t.kind==='despesa').reduce((a,t)=>a+ +t.amount,0);
    const {set,left}=valeSaldo(m.user_id,w);
    if(conf||inc||sp||set||left) out.push({m,w,conf,inc,sp,set,left});
  }
  return out;
}
function valesHtml(){
  const v=vales(); if(!v.length) return '';
  const missing=v.filter(x=>x.conf>0&&x.inc===0);
  const dias=isCur()?daysIn(S.y,S.m)-new Date().getDate()+1:0;
  const linha=x=>parts([esc(x.m.display_name),x.w==='vr'&&dias&&x.left>0?`dá ${brl(Math.floor(x.left/dias*100)/100)} por dia até o dia 1`:'',x.inc?`entrou ${brl(x.inc)}`:(x.conf?`${brl(x.conf)} por mês, ainda não caiu`:''),x.sp?`gastou ${brl(x.sp)}`:'']);
  return `<div class="card"><h3>Vales</h3><small class="muted">Só servem para comida, então ficam separados do dinheiro da conta. Toque em um para acertar o saldo.</small>
  ${v.map(x=>`<button class="split vale" data-vale="${x.m.user_id}|${x.w}">${avatar(x.m.user_id,36)}<div class="t"><b>${WALI[x.w]} ${WAL[x.w]}</b><small>${linha(x)}</small></div><b class="${x.left<0?'out':''}">${brl(x.left)}</b><span class="seta" aria-hidden="true">›</span></button>`).join('')}
  ${missing.length?`<div class="result"><span>Os vales já caíram?</span><button class="btn sm" data-vales="1">Lançar vales</button></div>`:''}</div>`;
}
function valeForm(uid,w){
  const atual=valeSaldo(uid,w).left, nome=memberName(uid)||'';
  sheet(`<h3>${WALI[w]} ${WAL[w]} de ${esc(nome)}</h3><p class="muted" style="margin:0">O app calcula ${brl(atual)}. Se o cartão mostra outro valor, escreva o real.</p>
    <label for="v-saldo">Saldo real agora (R$)</label><input id="v-saldo" class="amt-in" inputmode="decimal" placeholder="0,00">
    <div class="actions"><button class="btn" id="v-ok">Salvar saldo</button></div>`,(el,close)=>{
    el.querySelector('#v-ok').onclick=async()=>{ const txt=el.querySelector('#v-saldo').value.trim(); const n=parseMoney(txt);
      if(!(n>=0)) return toast('Escreva o saldo, por exemplo 123,45');
      const {error}=await sb.from('wallet_balances').insert({household_id:S.hh.id,user_id:uid,wallet:w,amount:Math.round(n*100)/100,set_on:todayStr()});
      if(error) return toast(errText(error)); close(); toast('Saldo atualizado'); refresh(); }; });
}

function weekly(){
  const day=n=>{ const d=new Date(); d.setDate(d.getDate()-n); return ymd(d.getFullYear(),d.getMonth()+1,d.getDate()); };
  const a=day(6), b=day(13), hoje=day(0);
  // vale o dia em que o gasto foi feito, não o dia do lançamento nem o da fatura
  const feito=t=>t.purchased_on||t.occurred_on;
  // conta fixa no cartão não tem dia de compra: fica fora da semana
  const l=S.recent.filter(t=>!(t.bill_id&&t.card_id&&!t.purchased_on));
  const cur=l.filter(t=>feito(t)>=a&&feito(t)<=hoje), prev=l.filter(t=>feito(t)>=b&&feito(t)<a);
  const sum=l=>l.reduce((x,t)=>x+ +t.amount,0); const tc=sum(cur), tp=sum(prev);
  if(!tc&&!tp) return '';
  const byCat=new Map(); cur.forEach(t=>byCat.set(t.category_id,(byCat.get(t.category_id)||0)+ +t.amount));
  const top=[...byCat].sort((x,y)=>y[1]-x[1])[0]; const tcat=top?catById(top[0]):null;
  const saved=S.entries.filter(e=>e.occurred_on>=a).reduce((x,e)=>x+ +e.amount,0);
  let comp='';
  if(tp>0){ const p=Math.round((tc-tp)/tp*100); comp=p===0?', o mesmo que na semana anterior':p<0?`, <b class="in">${-p}% a menos</b> que na semana anterior`:p>=100?`, <b class="out">mais que o dobro</b> da semana anterior`:`, <b class="out">${p}% a mais</b> que na semana anterior`; }
  return `<div class="card"><h3>Resumo da semana</h3><small class="muted">Pela data de cada compra, nos últimos 7 dias</small>
    <p style="margin:8px 0 0">Vocês gastaram <b>${brl(tc)}</b>${comp}.</p>
    ${top?`<p style="margin:6px 0 0">Onde mais foi dinheiro: ${tcat?esc(tcat.icon)+' '+esc(tcat.name):'sem categoria'}, ${brl(top[1])}.</p>`:''}
    ${saved>0?`<p style="margin:6px 0 0">Guardaram <b class="in">${brl(saved)}</b> nas caixinhas.</p>`:''}</div>`;
}
// rosca dos gastos por categoria: só aparece na versão de computador (.desk-only no app.css)
// medidor do orçamento (só no computador): quanto do limite do mês já foi usado
function gaugeHtml(){
  const spent=limitByCat(); const lim=S.cats.filter(c=>c.kind==='despesa'&&c.monthly_limit>0);
  let p,lbl,sub;
  if(lim.length){ const t=lim.reduce((s,c)=>s+ +c.monthly_limit,0), u=lim.reduce((s,c)=>s+(spent.get(c.id)||0),0); p=t?u/t:0; lbl=limiteNoCartao()?'do limite de agora':'do orçamento'; sub=`<b>${brl(u)}</b> de ${brl(t)}`; }
  else { const bs=monthBills(); if(!bs.length) return ''; const pg=bs.filter(b=>b.paid).length; p=pg/bs.length; lbl='das contas pagas'; sub=`<b>${pg}</b> de ${bs.length} contas`; }
  const R=54,C=2*Math.PI*R,A=C*.75,v=Math.min(1,p)*A;
  return `<section class="desk-only gz"><h2>${lim.length?'Orçamento do mês':'Contas do mês'}</h2>
    <svg viewBox="0 0 140 128" role="img" aria-label="${Math.round(p*100)}% ${lbl}"><defs><linearGradient id="gzg" x1="0" x2="1"><stop offset="0" stop-color="#FF9A56"/><stop offset=".55" stop-color="#D362A4"/><stop offset="1" stop-color="#A30262"/></linearGradient></defs>
    <g transform="rotate(135 70 70)"><circle r="${R}" cx="70" cy="70" fill="none" stroke="var(--soft)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${A.toFixed(1)} ${C.toFixed(1)}"/>
    ${v>0.5?`<circle r="${R}" cx="70" cy="70" fill="none" stroke="${p>1?'var(--out)':'url(#gzg)'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${v.toFixed(1)} ${C.toFixed(1)}"/>`:''}</g>
    <text x="70" y="72" text-anchor="middle" class="gz-n">${Math.round(p*100)}%</text><text x="70" y="90" text-anchor="middle" class="gz-l">${lbl}</text></svg>
    <p class="gz-s">${sub}</p></section>`;
}
// saídas dos últimos 6 meses com a variação contra o mês anterior (só no computador)
function sparkHtml(){
  const ms=[]; for(let i=5;i>=0;i--){ const d=new Date(S.y,S.m-1-i,1); ms.push({y:d.getFullYear(),m:d.getMonth()+1,v:0}); }
  for(const t of S.hist){ if(t.kind!=='despesa') continue; const [y,m]=t.occurred_on.split('-').map(Number); const mo=ms.find(x=>x.y===y&&x.m===m); if(mo) mo.v+=+t.amount; }
  const cur=ms[5], prev=ms[4]; cur.v=totals().des; if(!ms.some(x=>x.v)) return '';
  const max=Math.max(1,...ms.map(x=>x.v));
  const d=prev.v>0?(cur.v-prev.v)/prev.v:null;
  const badge=d===null?'':`<span class="sp-b ${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(Math.round(d*100))}% vs ${MON[prev.m-1]}</span>`;
  return `<section class="desk-only sp"><h2>Saídas</h2><p class="sp-n"><b>${brl(cur.v)}</b>${badge}</p>
    <div class="sp-bars">${ms.map((x,i)=>`<div class="${i===5?'cur':''}"><i style="height:${Math.max(4,x.v/max*100).toFixed(1)}%"></i><small>${MON[x.m-1]}</small></div>`).join('')}</div></section>`;
}
function donutHtml(){
  const sp=[...spentByCat()].map(([id,v])=>({c:catById(id),v})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
  const semCat=S.tx.filter(t=>t.kind==='despesa'&&!t.category_id).reduce((s,t)=>s+ +t.amount,0);
  const tot=sp.reduce((s,x)=>s+x.v,0)+semCat; if(tot<0.005) return '';
  const COR=['#A30262','#D52D00','#FF9A56','#D362A4','#7A0249'];
  const top=sp.slice(0,5), rest=tot-top.reduce((s,x)=>s+x.v,0);
  const parts=top.map((x,i)=>({n:x.c?`${x.c.icon} ${x.c.name}`:'Sem categoria',v:x.v,col:COR[i]}));
  if(rest>0.004) parts.push({n:'Outras',v:rest,col:'var(--muted)'});
  const R=52,C=2*Math.PI*R; let off=0;
  const arcs=parts.map(p=>{ const len=p.v/tot*C; const a=`<circle r="${R}" cx="70" cy="70" fill="none" stroke="${p.col}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${(C-len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`; off+=len; return a; }).join('');
  return `<section class="desk-only donut"><h2>Para onde foi o dinheiro <small>${MONTHS[S.m-1]}</small></h2><div class="dn">
    <svg viewBox="0 0 140 140" role="img" aria-label="Gastos por categoria"><circle r="${R}" cx="70" cy="70" fill="none" stroke="var(--soft)" stroke-width="18"/><g transform="rotate(-90 70 70)">${arcs}</g><text x="70" y="64" text-anchor="middle" class="dn-l">saiu</text><text x="70" y="82" text-anchor="middle" class="dn-v">${brl(tot)}</text></svg>
    <ul>${parts.map(p=>`<li><i style="background:${p.col}"></i><span>${esc(p.n)}</span><b>${brl(p.v)}</b><small>${Math.round(p.v/tot*100)}%</small></li>`).join('')}</ul></div></section>`;
}
function vInicio(){
  const inc={}; S.members.forEach(m=>inc[m.user_id]=0); S.tx.forEach(t=>{ if(t.kind==='receita'&&t.paid_by in inc) inc[t.paid_by]+=+t.amount; });
  const trouxe=id=>S.tx.reduce((a,t)=>a+(t.kind==='receita'&&t.paid_by===id&&isMoney(t)?+t.amount:0),0); // no painel, vale não é dinheiro
  const missInc=S.members.filter(m=>!(inc[m.user_id]>0));
  const ahead=S.cardAhead||[], cut=Date.now()-3*864e5, aheadNew=ahead.filter(t=>new Date(t.created_at).getTime()>=cut).slice(0,4);
  const {rec,des,saldo}=totals(true); const pend=monthBills().filter(b=>!b.paid); const pendTot=pend.reduce((s,b)=>s+ +b.amount,0);
  const spent=limitByCat(); const lim=S.cats.filter(c=>c.kind==='despesa'&&c.monthly_limit>0);
  const limTot=lim.reduce((s,c)=>s+ +c.monthly_limit,0), limSpent=lim.reduce((s,c)=>s+(spent.get(c.id)||0),0);
  const alerts=lim.map(c=>({c,p:(spent.get(c.id)||0)/c.monthly_limit})).filter(x=>x.p>=.8).sort((a,b)=>b.p-a.p);
  const depois=saldo-pendTot;
  const star=S.goals.find(g=>g.kind==='junta'&&/casa/i.test(g.name))||S.goals.find(g=>g.kind==='junta'&&!/reserva|emerg/i.test(g.name));
  const starHtml=star?(()=>{ const s=goalSaved(star.id); return `<div class="card" data-go="metas" role="button" tabindex="0"><span class="kind">Caixinha de vocês</span><h3 style="font-size:19px;margin-top:4px">${esc(star.icon)} ${esc(star.name)}</h3><div class="spaced" style="margin-top:6px"><b style="font-size:24px">${brl(s)}</b><span class="muted">de ${brl(star.target)}</span></div>${barHtml(s/star.target,'goal')}<small class="muted">${eta(star)}${goalPlan(star)}</small></div>`; })():'';
  const sp=split(); let splitHtml='';
  if(sp&&sp.casa>0){ const debt=sp.rows.find(r=>r.bal<-0.5), cred=sp.rows.find(r=>r.bal>0.5);
    splitHtml=`<div class="card"><h3>Divisão do mês</h3><small class="muted">${sp.totInc>0?'Proporcional ao que cada uma ganhou':'Sem entradas lançadas ainda, então está meio a meio'}. Contas da casa: ${brl(sp.casa)}.</small>
    ${sp.rows.map(r=>`<div class="split">${avatar(r.m.user_id,36)}<div class="t"><b>${esc(r.m.display_name)}</b><small>${r.m.user_id===S.user.id?'Sua parte':'Parte dela'}: ${brl(r.due)} (${Math.round(r.share*100)}%). Pagou ${brl(r.paid)}.</small></div></div>`).join('')}
    ${debt&&cred?`<div class="result"><span>${esc(debt.m.display_name)} acerta ${brl(-debt.bal)} com ${esc(cred.m.display_name)}</span><button class="btn sm" data-settle="${debt.m.user_id}|${cred.m.user_id}|${(-debt.bal).toFixed(2)}">Acertado</button></div>`:`<div class="result"><span class="in">Tudo certo: cada uma pagou a sua parte.</span></div>`}</div>`; }
  else if(S.members.length<2) splitHtml=`<div class="card"><h3>Divisão do mês</h3><small class="muted">Quando a outra pessoa entrar na casa, aqui aparece quanto cabe a cada uma, proporcional ao que cada uma ganha.</small></div>`;
  { const left=ctrLeft(); if(left>=0.5&&splitHtml&&sp&&sp.casa>0) splitHtml=splitHtml.replace(/<div class="result">[\s\S]*<\/div><\/div>$/,`<div class="result"><span>Ainda faltam <b>${brl(left)}</b> para transferir pelo cartão. A conta entre vocês fecha quando tudo for transferido.</span></div></div>`); }
  if(sp&&sp.casa>0&&sp.totInc>0&&missInc.length){ const m=missInc[0]; splitHtml=`<div class="card"><h3>Divisão do mês</h3><small class="muted">Falta lançar a entrada de ${esc(m.display_name)} em ${MONTHS[S.m-1]}. A divisão é proporcional ao que cada uma ganhou, então sem isso a conta sai errada. Quando lançar, aparece aqui quanto cabe a cada uma.</small><div class="actions" style="margin-top:10px"><button class="btn sm" data-incfor="${m.user_id}">Lançar entrada de ${esc(m.display_name)}</button></div></div>`; }
  // mês atual ou futuro com entrada fixa em dinheiro que ainda não caiu: o topo mostra a previsão, e vale não conta como dinheiro
  const vaiEntrar=curMonthIdx()>=0?(S.incomes||[]).filter(i=>i.active&&incValendo(i)&&isMoney(i)&&!incLaunched(i.id)):[];
  let previsao='';
  if(vaiEntrar.length){ const soma=k=>S.tx.filter(t=>isMoney(t)&&t.kind===k).reduce((a,t)=>a+ +t.amount,0);
    const ja=soma('receita'), gasto=soma('despesa'), falta=vaiEntrar.reduce((a,i)=>a+ +i.amount,0), fim=ja+falta-gasto-pendTot;
    // separa o cartão do resto; gasto fora do cartão com data futura ainda é conta a pagar
    const desp=S.tx.filter(t=>isMoney(t)&&t.kind==='despesa'), tot=l=>l.reduce((a,x)=>a+ +x.amount,0), hj=todayStr();
    const cartao=tot(desp.filter(t=>t.card_id))+tot(pend.filter(b=>b.card_id)), aPagar=tot(desp.filter(t=>!t.card_id&&t.occurred_on>hj))+tot(pend.filter(b=>!b.card_id)), pago=tot(desp.filter(t=>!t.card_id&&t.occurred_on<=hj));
    const sem=S.members.filter(m=>!vaiEntrar.some(i=>i.user_id===m.user_id)&&!S.tx.some(t=>t.kind==='receita'&&isMoney(t)&&t.paid_by===m.user_id));
    const ln=(rot,v)=>`<div><span>${rot}</span><b class="amt">${v}</b></div>`;
    previsao=`<p class="lbl">Previsão para ${MONTHS[S.m-1]}: ${fim<0?'vai faltar':'vai sobrar'}</p><p class="big ${fim<0?'out':''}">${brl(Math.abs(fim))}</p>
    <div class="after conta">${ja>0?ln('Dinheiro que já entrou',brl(ja)):''}${vaiEntrar.map(i=>ln(`${esc(i.name)} (ainda vai cair, dia ${i.day})`,'+ '+brl(i.amount))).join('')}${cartao?ln('Cartão de crédito','− '+brl(cartao)):''}${aPagar?ln('Contas fora do cartão ainda não pagas','− '+brl(aPagar)):''}${pago?ln('Já pago fora do cartão','− '+brl(pago)):''}<div class="tot"><span>${fim<0?'Vai faltar':'Vai sobrar'}</span><b class="amt${fim<0?' out':''}">${brl(Math.abs(fim))}</b></div></div>${sem.length?`<p class="after">Não conta o que ${sem.map(m=>esc(m.display_name)).join(' e ')} ainda receber.</p>`:''}${(()=>{ const vl=vales().reduce((a,x)=>a+Math.max(0,x.left),0); return vl>0.004?`<p class="after">Nos vales há ${brl(vl)}, que só servem para comida.</p>`:''; })()}`; }
  // mês anterior ao início dos lançamentos completos: sem sobrou/faltou, só o que ainda falta enviar ou pagar
  const parcial=!!(S.hh.completo_desde&&monthStart()<S.hh.completo_desde);
  if(parcial){ const tr=ctrLeft(), tot=tr+pendTot, [ca,cm]=S.hh.completo_desde.split('-').map(Number);
    splitHtml='';
    previsao=`<p class="lbl">${MONTHS[S.m-1][0].toUpperCase()+MONTHS[S.m-1].slice(1)}: ${tot<0.005?'':tr>0.004&&!pendTot?'falta transferir':'falta acertar'}</p><p class="big ${tot<0.005?'':'out'}">${tot<0.005?'Tudo acertado':brl(tot)}</p><p class="after">Nem todas as entradas deste mês foram lançadas, por isso aqui não há conta de sobrou ou faltou. Os valores completos começam em ${MONTHS[cm-1]} de ${ca}.</p>`; }
  return `<div class="bento"><div class="hero">${previsao||`<p class="lbl">${saldo<0?'Faltou':'Sobrou'} em ${MONTHS[S.m-1]}</p><p class="big ${saldo<0?'out':''}">${brl(Math.abs(saldo))}</p>
    <div class="flow"><div role="button" tabindex="0" data-flow="receita" data-money="1"><span>Entrou ›</span><b class="in">${brl(rec)}</b></div><div role="button" tabindex="0" data-flow="despesa" data-money="1"><span>Saiu ›</span><b class="out">${brl(des)}</b></div></div>${sp&&sp.totInc>0?`<p class="after">${S.members.map(m=>inc[m.user_id]>0?`${esc(m.display_name)} trouxe ${brl(trouxe(m.user_id))}.`:`${esc(m.display_name)} ainda não lançou entrada.`).join(' ')}</p>`:''}
    ${(()=>{ const vl=vales().reduce((a,x)=>a+Math.max(0,x.left),0); return vl>0.004?`<p class="after">Nos vales há ${brl(vl)}, que só servem para comida.</p>`:''; })()}${pendTot?`<div class="after conta"><div><span>${saldo<0?'Já faltam':'Já sobram'}</span><b class="amt">${brl(Math.abs(saldo))}</b></div><div><span>Contas ainda não pagas</span><b class="amt">${saldo<0?'+':'−'} ${brl(pendTot)}</b></div><div class="tot"><span>${depois<0?'Vai faltar':'Vai sobrar'} depois de pagar tudo</span><b class="amt${depois<0?' out':''}">${brl(Math.abs(depois))}</b></div></div>`:''}`}</div>${gaugeHtml()}${sparkHtml()}${donutHtml()}</div>
${todayHtml()}${isCur()?momentHtml():''}${oddHtml()}${streakHtml()}${sobraHtml()}${incomePromptHtml()}${forecastHtml()}${annualHint()}${challengesHtml()}
  ${retroCard()}${buyCard()}${econCard()}${smallCard()}${valesHtml()}${investHtml()}${shopCard()}${splitHtml}${(()=>{ const lb=loansBalance(); if(!lb) return ''; return `<div class="card"><h3>Empréstimos entre vocês</h3>${lb.value>0.004?`<p style="margin:6px 0 4px">${avatar(lb.debtor,22)} <b>${esc(memberName(lb.debtor))}</b> deve <b>${brl(lb.value)}</b> para ${esc(memberName(lb.creditor))}.</p>`:'<p style="margin:6px 0 4px">Os empréstimos em aberto se compensam.</p>'}${lb.open.slice(0,3).map(loanLine).join('')}</div>`; })()}${weekly()}
  ${pend.length?`<section><h2>A pagar ${pend.length>4?`<button class="link" style="padding:0" data-go="contas">ver todas</button>`:''}</h2>${pend.slice(0,4).map(billRow).join('')}</section>`:''}
  ${(()=>{ const fs=faturas().filter(f=>f.total||f.casaTotal); return fs.length?`<section><h2>Cartão e contas da casa</h2>${fs.map(f=>(f.total?fatRow(f):'')+casaRow(f)).join('')}</section>`:''; })()}
  <section><h2>Orçamento ${lim.length?`<small>${brl(limSpent)} de ${brl(limTot)}</small>`:''}</h2>${lim.length?barHtml(limTot?limSpent/limTot:0)+alerts.map(a=>`<div class="spaced" style="padding:6px 0"><span>${esc(a.c.icon)} ${esc(a.c.name)}</span><span class="pill ${a.p>1?'late':'soon'}">${a.p>1?'passou do limite':Math.round(a.p*100)+'% usado'}</span></div>`).join(''):`<p class="empty">Ainda sem limites. Na aba Orçamento, toque numa categoria para definir quanto podem gastar por mês.</p>`}</section>
  <section class="tl"><h2>Últimos lançamentos</h2>${isCur()&&S.lastIn?(S.lastIn.length?S.lastIn.map(t=>(t.card_id&&t.occurred_on>=nextMonthStart()?aheadRows([t]):txRowMain(t)).replace('class="row"','class="row lastin"')).join(''):'<p class="empty">Nada lançado ainda. Toque em Lançar para registrar o primeiro gasto.</p>'):`${aheadNew.length?`<div id="aheadin">${aheadRows(aheadNew)}</div>`:''}${S.tx.length?S.tx.slice(0,6).map(txRowMain).join(''):aheadNew.length?'':'<p class="empty">Nada lançado neste mês. Toque em Lançar para registrar o primeiro gasto.</p>'}`}</section>`;
}

function vLanc(){
  const f=S.txFilter; const list=S.tx.filter(t=>f==='todos'||t.kind===f); const {rec,des}=totals();
  return searchHtml()+`<div class="pair"><div role="button" tabindex="0" data-flow="receita"><span>Entrou, ver tudo ›</span><b class="in">${brl(rec)}</b></div><div role="button" tabindex="0" data-flow="despesa"><span>Saiu, ver tudo ›</span><b class="out">${brl(des)}</b></div></div>${compareHtml()}${catFixHtml()}
  <section><h2>Últimos 6 meses</h2>${chart()}</section>
  <section><div class="tabs" id="txseg">${[['todos','Tudo'],['despesa','Saídas'],['receita','Entradas']].map(([k,l])=>`<button data-f="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>
  ${list.length?list.map(txRowMain).join(''):'<p class="empty">Nenhum lançamento aqui neste mês.</p>'}</section>${(S.cardAhead||[]).length?`<section id="aheadsec"><h2>No cartão, para a próxima fatura</h2><small class="muted" style="display:block;margin:-4px 0 6px">Compras feitas neste mês que só entram no mês da fatura.</small>${aheadRows(S.cardAhead)}</section>`:''}
  <section><h2>Empréstimos entre vocês</h2>${S.loans.length?S.loans.slice(0,10).map(loanLine).join(''):'<p class="empty">Quando uma emprestar dinheiro para a outra, registre aqui com a data e o valor.</p>'}<button class="btn sec loanbtn" data-newloan="1">Registrar empréstimo</button></section>`+recvHtml();
}

function vOrc(){
  const spent=limitByCat(), ciclo=limiteNoCartao(), prox=MONTHS[addMonths(S.y,S.m,1)[1]-1];
  const fatura=new Map(); if(ciclo) S.tx.forEach(t=>{ if(t.kind==='despesa'&&t.card_id) fatura.set(t.category_id,(fatura.get(t.category_id)||0)+ +t.amount); }); const exp=S.cats.filter(c=>c.kind==='despesa');
  const withLim=exp.filter(c=>c.monthly_limit>0), noLim=exp.filter(c=>!(c.monthly_limit>0));
  const limTot=withLim.reduce((s,c)=>s+ +c.monthly_limit,0), sp=withLim.reduce((s,c)=>s+(spent.get(c.id)||0),0);
  const semCat=S.tx.filter(t=>t.kind==='despesa'&&!t.category_id).reduce((s,t)=>s+ +t.amount,0);
  const line=c=>{ const s=spent.get(c.id)||0, l=+c.monthly_limit||0, col=catColor(c); return `<button class="row cat" data-cat="${c.id}"><span class="ic tint" style="--c:${col[1]}">${esc(c.icon)}</span><span class="t"><span class="spaced"><span>${esc(c.name)}</span><span class="v">${brl(s)}${l?` <small class="muted">de ${brl(l)}</small>`:''}</span></span>${l?barHtml(s/l)+(s>l?`<small class="out">Passou ${brl(s-l)} do limite</small>`:`<small>Ainda dá para gastar ${brl(l-s)}</small>`):'<small>Sem limite. Toque para definir.</small>'}${ciclo?(fatura.get(c.id)?`<small class="cmp">Na fatura de ${MONTHS[S.m-1]}, a pagar agora: ${brl(fatura.get(c.id))}</small>`:''):cmpHtml(c.id)}</span></button>`; };
  return `${ciclo?`<p class="muted">O limite conta o que vocês compram agora: no cartão, entra na fatura de ${prox}; fora do cartão, em ${MONTHS[S.m-1]}.</p>`:''}<div class="pair"><div><span>${ciclo?'Já usado do limite':'Gasto nas categorias com limite'}</span><b>${brl(sp)} <small class="muted" style="font-size:16px">de ${brl(limTot)}</small></b></div></div>${limTot?barHtml(sp/limTot):''}
  <section><h2>Com limite</h2>${withLim.length?withLim.map(line).join(''):'<p class="empty">Toque numa categoria abaixo para definir quanto podem gastar por mês.</p>'}</section>
  ${econCard()}${suggestHtml()}<section><h2>Sem limite</h2>${noLim.map(line).join('')}${semCat?`<div class="row cat"><span class="ic">📦</span><span class="t"><span class="spaced"><span>Sem categoria</span><span class="v">${brl(semCat)}</span></span></span></div>`:''}</section>
  <section><h2>Entradas</h2>${S.cats.filter(c=>c.kind==='receita').map(c=>`<button class="row cat" data-cat="${c.id}"><span class="ic">${esc(c.icon)}</span><span class="t"><span class="spaced"><span>${esc(c.name)}</span><span class="v in">${brl(S.tx.filter(t=>t.category_id===c.id).reduce((s,t)=>s+ +t.amount,0))}</span></span>${cmpHtml(c.id)}</span></button>`).join('')}</section>${subsHtml()}`+incomesHtml()+eventsHtml();
}

// o que termina e quanto libera por mês (contas parceladas e compras parceladas no cartão)
function fimParcelas(){
  const n=new Date(), agora=n.getFullYear()*12+n.getMonth(), l=[];
  for(const b of S.bills){ if(b.kind!=='parcelada'||!b.active) continue; const [y,m]=b.start_month.split('-').map(Number); const fim=y*12+m-1+b.installments-1; if(fim>=agora) l.push({nome:b.name,v:+b.amount,fim}); }
  const g=new Map();
  for(const t of S.cardOpen||[]){ if(t.bill_id||!t.group_id||!(t.inst_total>1)) continue; const [y,m]=t.occurred_on.split('-').map(Number); const fim=y*12+m-1+(t.inst_total-t.inst_n); g.set(t.group_id,{nome:t.description||'Compra no cartão',v:+t.amount,fim}); }
  return l.concat([...g.values()]).filter(x=>x.fim>=agora).sort((a,b)=>a.fim-b.fim);
}
function fimParcelasHtml(){
  const l=fimParcelas(); if(!l.length) return '';
  const meses=new Map(); l.forEach(x=>{ if(!meses.has(x.fim)) meses.set(x.fim,[]); meses.get(x.fim).push(x); });
  const nomeMes=i=>MONTHS[i%12]+' de '+Math.floor(i/12);
  let soma=0;
  return `<section id="fimparc"><h2>Parcelas que vão acabar</h2>${[...meses].map(([fim,xs])=>{ const v=xs.reduce((a,x)=>a+x.v,0); soma+=v;
    return `<div class="split"><div class="t"><b>A partir de ${nomeMes(fim+1)}</b><small>${xs.map(x=>esc(x.nome)).join(', ')}: última em ${nomeMes(fim)}</small></div><b class="in">+ ${brl(soma)}</b></div>`; }).join('')}
  <p class="note" style="margin-top:8px">Quanto sobra a mais por mês, somando o que já terminou.</p></section>`;
}
function vContas(){
  const bills=monthBills(); const tot=bills.reduce((s,b)=>s+ +b.amount,0), paid=bills.filter(b=>b.paid).reduce((s,b)=>s+ +b.amount,0);
  const fix=bills.filter(b=>b.kind==='fixa'), par=bills.filter(b=>b.kind==='parcelada');
  const ended=S.bills.filter(b=>!billForMonth(b)&&b.kind!=='anual');
  return `<div class="pair"><div><span>Já pagas</span><b class="in">${brl(paid)}</b></div><div><span>Falta pagar</span><b>${brl(tot-paid)}</b></div></div>${calHtml()}
  <section><h2>Faturas do cartão</h2>${S.cards.length?faturas().map(f=>fatRow(f)+casaRow(f)).join(''):'<p class="empty">Cadastre o cartão que vocês usam. As compras caem na fatura certa e as parcelas aparecem mês a mês.</p>'}<button class="btn sec loanbtn" data-newcard="1">Cadastrar cartão</button></section>
  <section><h2>Todo mês</h2>${fix.length?fix.map(billRow).join(''):'<p class="empty">Aluguel, luz, água, internet, celular. Toque em Conta para cadastrar.</p>'}</section>
  <section><h2>Parceladas</h2>${par.length?par.map(billRow).join(''):'<p class="empty">Compras parceladas no cartão e carnês aparecem aqui, uma parcela por mês.</p>'}</section>${fimParcelasHtml()}${subsHtml()}${annualHtml(true)}
  ${ended.length?`<section><h2>Fora deste mês</h2>${ended.map(b=>`<button class="row" data-billedit="${b.id}"><span class="ic">${esc(catById(b.category_id)?.icon||'🗓️')}</span><span class="t"><div>${esc(b.name)}</div><small>${b.kind==='parcelada'?`${b.installments}x de ${brl(b.amount)}, a partir de ${b.start_month.slice(5,7)}/${b.start_month.slice(0,4)}`:(b.active?`começa em ${b.start_month.slice(5,7)}/${b.start_month.slice(0,4)}`:'desativada')}</small></span><span class="v">${brl(b.amount)}</span></button>`).join('')}</section>`:''}
  <p class="note">Toque numa conta para marcar como paga. O pagamento entra no extrato sozinho.</p>`;
}

function boxCard(g){ const s=goalSaved(g.id), mine=g.owner===S.user.id, can=g.kind==='junta'||mine; const last=S.entries.filter(e=>e.goal_id===g.id).slice(0,3);
  const kindTxt=g.kind==='junta'?'':g.kind==='surpresa'?'Só você vê':(mine?'Sua':'Da '+esc(memberName(g.owner)));
  return `<div class="goal"><div class="head"><span class="kind">${g.kind==='individual'?avatar(g.owner,18):''}${kindTxt}</span>${can?`<button class="textbtn" data-goaledit="${g.id}">Editar</button>`:''}</div>
    <h3 style="margin-top:4px">${esc(g.icon)} ${esc(g.name)}</h3>
    <div class="amt">${brl(s)} <small>de ${brl(g.target)}</small></div>${barHtml(s/g.target,'goal')}
    <small class="muted">${eta(g)}${goalPlan(g)}${g.deadline?` Prazo: ${MONTHS[+g.deadline.slice(5,7)-1]} de ${g.deadline.slice(0,4)}.`:''}</small>
    ${last.map(e=>`<button class="row" data-entry="${e.id}" ${can?'':'disabled'}>${dayCell(e.occurred_on)}<span class="t"><div>${esc(e.note||(e.amount<0?'Retirada':'Guardado'))}</div><small>${avatar(e.created_by,16)} ${esc(memberName(e.created_by))}</small></span><span class="v ${e.amount<0?'out':'in'}">${e.amount<0?'−':'+'} ${brl(Math.abs(e.amount))}</span></button>`).join('')}
    ${can?`<div class="actions"><button class="btn sm" data-aporte="${g.id}">Guardar</button><button class="btn sm sec" data-retirar="${g.id}">Retirar</button>${g.kind==='surpresa'?`<button class="btn sm sec" data-reveal="${g.id}">Revelar</button>`:''}</div>`:''}</div>`; }
function vMetas(){ return reserveHtml()+goalsHtml()+debtsHtml(); }
function goalsHtml(){
  const j=S.goals.filter(g=>g.kind==='junta'), ind=S.goals.filter(g=>g.kind==='individual'), sur=S.goals.filter(g=>g.kind==='surpresa');
  const hid=S.hidden.flatMap(h=>Array(h.total).fill(h.owner));
  if(!S.goals.length&&!hid.length) return `<section><h2>Nenhuma caixinha ainda</h2><p class="empty">Toque em Caixinha para criar a primeira. Pode ser de vocês duas, só sua, ou uma surpresa que só você vê.</p></section>`+wishesHtml();
  return `${j.length?`<section><h2>De vocês duas</h2>${j.map(boxCard).join('')}</section>`:''}
  ${ind.length?`<section><h2>Individuais</h2>${ind.map(boxCard).join('')}</section>`:''}
  ${sur.length||hid.length?`<section><h2>Surpresas</h2>${sur.map(boxCard).join('')}${hid.map(uid=>`<div class="secret">${avatar(uid,36)}<span>🎁 ${esc(memberName(uid))} está guardando uma surpresa.</span></div>`).join('')}</section>`:''}${wishesHtml()}`;
}

function bindRows(){
  const M=$('#main');
  M.querySelectorAll('[data-tx]').forEach(el=>el.onclick=()=>txForm(S.tx.find(t=>t.id===el.dataset.tx)));
  M.querySelectorAll('[data-flow]').forEach(el=>{ el.onclick=()=>flowSheet(el.dataset.flow,!!el.dataset.money); el.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); el.onclick(); } }; });
  M.querySelectorAll('[data-bill]').forEach(el=>el.onclick=()=>billAction(el.dataset.bill));
  M.querySelectorAll('[data-billedit]').forEach(el=>el.onclick=()=>billForm(S.bills.find(b=>b.id===el.dataset.billedit)));
  M.querySelectorAll('[data-cat]').forEach(el=>el.onclick=()=>catForm(catById(el.dataset.cat)));
  M.querySelectorAll('[data-go]').forEach(el=>el.onclick=()=>{S.tab=el.dataset.go;render();});
  M.querySelectorAll('[data-aporte]').forEach(el=>el.onclick=()=>entryForm(el.dataset.aporte,1));
  M.querySelectorAll('[data-retirar]').forEach(el=>el.onclick=()=>entryForm(el.dataset.retirar,-1));
  M.querySelectorAll('[data-goaledit]').forEach(el=>el.onclick=()=>goalForm(S.goals.find(g=>g.id===el.dataset.goaledit)));
  M.querySelectorAll('[data-entry]').forEach(el=>el.onclick=async()=>{ if(confirm('Apagar este registro da meta?')){ const {error}=await sb.from('goal_entries').delete().eq('id',el.dataset.entry); if(error) return toast(errText(error)); refresh(true);} });
  M.querySelectorAll('[data-settle]').forEach(el=>el.onclick=async()=>{ const [f,to,a]=el.dataset.settle.split('|'); if(!confirm(`Registrar que ${memberName(f)} passou ${brl(a)} para ${memberName(to)}?`)) return; const {error}=await sb.from('settlements').insert({household_id:S.hh.id,from_user:f,to_user:to,amount:+a,month:monthStart()}); if(error) return toast(errText(error)); toast('Acerto registrado'); refresh(); });
  M.querySelectorAll('[data-reveal]').forEach(el=>el.onclick=async()=>{ if(!confirm('Revelar a surpresa? Ela passa a aparecer para a outra pessoa como caixinha sua.')) return; const {error}=await sb.from('goals').update({kind:'individual'}).eq('id',el.dataset.reveal); if(error) return toast(errText(error)); toast('Surpresa revelada'); refresh(true); });
  M.querySelectorAll('[data-month]').forEach(el=>el.onclick=()=>{ const [y,m]=el.dataset.month.split('-').map(Number); S.y=y; S.m=m; refresh(); });
  M.querySelectorAll('[data-loan]').forEach(el=>el.onclick=()=>loanAction(S.loans.find(l=>l.id===el.dataset.loan)));
  M.querySelectorAll('[data-vale]').forEach(el=>el.onclick=()=>{ const [u,w]=el.dataset.vale.split('|'); valeForm(u,w); });
  M.querySelectorAll('[data-vales]').forEach(el=>el.onclick=async()=>{ const miss=vales().filter(x=>x.conf>0&&x.inc===0);
    const d=(()=>{ const td=todayStr(); return td.startsWith(monthStart().slice(0,7))?td:monthStart(); })();
    if(!confirm('Lançar '+miss.map(x=>WAL[x.w]+' de '+x.m.display_name+' ('+brl(x.conf)+')').join(', ')+'?')) return;
    const {error}=await sb.from('transactions').insert(miss.map(x=>({household_id:S.hh.id,kind:'receita',amount:x.conf,description:WAL[x.w],occurred_on:d,paid_by:x.m.user_id,wallet:x.w,scope:'casa'})));
    if(error) return toast(errText(error)); toast('Vales lançados'); refresh(); });
  M.querySelectorAll('[data-fat]').forEach(el=>el.onclick=()=>fatAction(el.dataset.fat));
  M.querySelectorAll('[data-newcard]').forEach(el=>el.onclick=()=>cardForm());
  M.querySelectorAll('[data-extra]').forEach(el=>el.onclick=()=>el.dataset.extra==='buy'?buySheet():smallSheet());
  M.querySelectorAll('[data-econ]').forEach(el=>el.onclick=()=>econSheet());
  M.querySelectorAll('[data-shop]').forEach(el=>el.onclick=()=>shopSheet());
  M.querySelectorAll('[data-retro]').forEach(el=>el.onclick=()=>retroSheet());
  M.querySelectorAll('[data-invnew]').forEach(el=>el.onclick=()=>invForm());
  M.querySelectorAll('[data-invedit]').forEach(el=>el.onclick=()=>invForm((S.invests||[]).find(x=>x.id===el.dataset.invedit)));
  M.querySelectorAll('[data-wnew]').forEach(el=>el.onclick=()=>wishForm());
  M.querySelectorAll('[data-wdel]').forEach(el=>el.onclick=async()=>{ if(!confirm('Apagar esta vontade?')) return; await sb.from('wishes').delete().eq('id',el.dataset.wdel); refresh(true); });
  M.querySelectorAll('[data-wno]').forEach(el=>el.onclick=async()=>{ await sb.from('wishes').update({decision:'desistiu',decided_at:new Date().toISOString()}).eq('id',el.dataset.wno); toast('Boa. Dinheiro que ficou'); refresh(true); });
  M.querySelectorAll('[data-wbuy]').forEach(el=>el.onclick=async()=>{ const w=S.wishes.find(x=>x.id===el.dataset.wbuy); await sb.from('wishes').update({decision:'comprou',decided_at:new Date().toISOString()}).eq('id',w.id); w.decision='comprou'; txForm(null,{description:w.name,amount:w.price}); });
  M.querySelectorAll('[data-subign]').forEach(el=>el.onclick=()=>{ try{ localStorage.setItem('ign_subs',JSON.stringify([...ignSubs(),el.dataset.subign])); }catch{} render(); });
  M.querySelectorAll('[data-subfix]').forEach(el=>el.onclick=async()=>{ const x=subscriptions().find(s=>s.k===el.dataset.subfix); if(!x||!confirm(`Cadastrar ${x.l[0].description} como conta de todo mês, ${brl(x.amount)}?`)) return;
    const [ny,nm]=addMonths(S.y,S.m,1); const {error}=await sb.from('bills').insert({household_id:S.hh.id,name:x.l[0].description,amount:x.amount,due_day:+x.last.slice(8,10),kind:'fixa',start_month:ymd(ny,nm,1),category_id:x.l[x.l.length-1].category_id}); if(error) return toast(errText(error)); toast('Agora está em Contas'); refresh(true); });
  M.querySelectorAll('[data-newloan]').forEach(el=>el.onclick=()=>loanForm());
  M.querySelectorAll('#txseg button').forEach(el=>el.onclick=()=>{S.txFilter=el.dataset.f;render();});
}
