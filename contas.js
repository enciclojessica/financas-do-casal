/* ---------- contas anuais ---------- */
function nextAnnual(b){ const [sy,sm]=b.start_month.split('-').map(Number); const n=new Date(); let y=Math.max(sy,n.getFullYear()); if(y===n.getFullYear()&&(sm<n.getMonth()+1)) y++; if(y<sy) y=sy; return {y,m:sm,months:Math.max(1,(y-n.getFullYear())*12+(sm-(n.getMonth()+1)))}; }
function annualHtml(list){ const an=S.bills.filter(b=>b.kind==='anual'&&b.active); if(!an.length&&!list) return '';
  return `<section><h2>Anuais <small>IPVA, IPTU, seguro</small></h2>${an.length?an.map(b=>{ const x=nextAnnual(b), cur=x.y===S.y&&x.m===S.m; const fb=cur?billForMonth(b):null; if(fb) return billRow(fb);
    return `<button class="row" data-billedit="${b.id}"><span class="d">${b.due_day}<small>${MON[x.m-1]}</small></span><span class="t"><div>${esc(b.name)}</div><small>Separem ${brl(b.amount/x.months)} por mês até ${MONTHS[x.m-1]}</small></span><span class="v">${brl(b.amount)}</span></button>`; }).join(''):'<p class="empty">Contas que vencem uma vez por ano. O app diz quanto separar por mês para não levar susto.</p>'}</section>`; }
function annualHint(){ const soon=S.bills.filter(b=>b.kind==='anual'&&b.active).map(b=>({b,...nextAnnual(b)})).filter(x=>x.months<=4&&!(x.y===S.y&&x.m===S.m&&S.billPaid.has(x.b.id))); if(!soon.length) return '';
  const tot=soon.reduce((a,x)=>a+ +x.b.amount/x.months,0);
  return `<div class="card"><h3>Contas do ano chegando</h3>${soon.map(x=>`<div class="spaced" style="padding:4px 0"><span>${esc(x.b.name)}, ${MONTHS[x.m-1]}</span><b>${brl(x.b.amount)}</b></div>`).join('')}<small class="muted">Separando ${brl(tot)} por mês, dá para pagar sem aperto.</small></div>`; }

/* ---------- calendário do mês ---------- */
let calSel=null;
function calItems(){ const D=daysIn(S.y,S.m), by={}; const add=(d,it)=>{ (by[d]=by[d]||[]).push(it); };
  monthBills().filter(b=>!b.card_id).forEach(b=>add(+b.due.slice(8,10),{t:b.paid?'p':'b',name:b.name,v:b.amount,s:b.paid?'paga':'conta a pagar',bill:b.id}));
  faturas().filter(f=>f.total).forEach(f=>add(+f.due.slice(8,10),{t:f.paid?'p':'f',name:'Fatura '+f.c.name,v:f.total,s:f.paid?'paga':'vence a fatura',fat:f.c.id}));
  S.cards.filter(c=>c.active).forEach(c=>add(Math.min(c.closing_day,D),{t:'c',name:'Fecha a fatura '+c.name,s:'compras a partir daqui caem no mês seguinte'}));
  (S.incomes||[]).filter(i=>i.active&&incValendo(i)).forEach(i=>{ const got=S.tx.some(t=>t.income_id===i.id); add(Math.min(i.day,D),{t:'n',name:i.name,v:i.amount,s:got?'já entrou':i.variable?'valor muda, confirmar quando cair':'entra sozinho'}); });
  return by; }
function calHtml(){ const by=calItems(), D=daysIn(S.y,S.m), first=new Date(S.y,S.m-1,1).getDay(); const t=todayStr();
  let cells='DSTQQSS'.split('').map(x=>`<span class="h">${x}</span>`).join('')+'<span></span>'.repeat(first);
  for(let d=1;d<=D;d++){ const it=by[d]||[]; const kinds=[...new Set(it.map(x=>x.t))].slice(0,3); const iso=ymd(S.y,S.m,d);
    cells+=`<button data-cal="${d}" class="${iso===t?'today':''} ${calSel===d?'sel':''}" aria-label="Dia ${d}${it.length?', '+it.length+' item':''}">${d}<span class="dots">${kinds.map(k=>`<i class="${k}"></i>`).join('')}</span></button>`; }
  const sel=calSel&&by[calSel]?by[calSel]:null;
  return `<section id="calsec"><h2>Calendário</h2><div class="cal">${cells}</div>
    <div class="calleg"><span><i class="b" style="background:var(--out)"></i>conta</span><span><i style="background:var(--acc)"></i>fatura</span><span><i style="background:var(--in)"></i>entrada</span><span><i style="background:var(--warn)"></i>fecha cartão</span><span><i style="background:var(--muted)"></i>paga</span></div>
    ${calSel?`<div style="margin-top:10px"><b>${calSel} de ${MONTHS[S.m-1]}</b>${sel?sel.map(x=>`<div class="spaced" style="padding:8px 0;border-bottom:1px solid var(--line)" ${x.bill?`data-bill="${x.bill}" role="button"`:x.fat?`data-fat="${x.fat}" role="button"`:''}><span>${esc(x.name)}<br><small class="muted">${esc(x.s)}</small></span>${x.v?`<b class="${x.t==='n'?'in':''}">${brl(x.v)}</b>`:''}</div>`).join(''):'<p class="empty">Nada marcado para esse dia.</p>'}</div>`:''}</section>`; }

function bindCal(){ const c=$('#calsec'); if(!c) return; c.querySelectorAll('[data-bill]').forEach(el=>el.onclick=()=>billAction(el.dataset.bill)); c.querySelectorAll('[data-fat]').forEach(el=>el.onclick=()=>fatAction(el.dataset.fat)); }

document.addEventListener('click',async e=>{
  const c=e.target.closest('[data-cal]'); if(c){ const d=+c.dataset.cal; calSel=calSel===d?null:d; const sec=$('#calsec'); if(sec){ sec.outerHTML=calHtml(); bindCal(); } return; }
  const s=e.target.closest('[data-sug]'); if(s){ const v=s.dataset.sug; const rows=v==='all'?S.cats.filter(c=>c.kind==='despesa'&&!(c.monthly_limit>0)).map(c=>[c.id,roundUp(catAvg(c.id))]).filter(x=>x[1]>0):[v.split(':')];
    s.disabled=true; for(const [id,l] of rows){ const {error}=await sb.from('categories').update({monthly_limit:+l}).eq('id',id); if(error){ s.disabled=false; return toast(errText(error)); } }
    toast(rows.length>1?'Limites definidos':'Limite definido'); refresh(true); }
});
['#m-prev','#m-next'].forEach(id=>$(id)?.addEventListener('click',()=>{ calSel=null; }));
