/* ---------- estilos ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
.quick{display:flex;gap:8px;align-items:center;background:var(--acc2);border-radius:14px;padding:4px 4px 4px 12px;margin:12px 0 0}
.quick input{border:0;background:none;padding:10px 0;flex:1;min-width:0;color:var(--ink)}
.quick input:focus{outline:none}.quick:focus-within{box-shadow:0 0 0 2px var(--acc)}
#x-qinfo{display:block;color:var(--acc2ink);font-size:13.5px;margin:6px 2px 0;min-height:1.2em}
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:8px}
.cal .h{font-size:12px;color:var(--muted);text-align:center;font-weight:600;padding-bottom:2px}
.cal button{aspect-ratio:1;border:0;border-radius:10px;background:var(--soft);color:var(--ink);font:inherit;font-size:14px;font-weight:600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:0}
.cal button.today{box-shadow:inset 0 0 0 2px var(--acc)}.cal button.sel{background:var(--acc);color:#fff}
.cal .dots{display:flex;gap:3px;height:6px}.cal .dots i{width:6px;height:6px;border-radius:50%}
.cal i.b{background:var(--out)}.cal i.p{background:var(--muted)}.cal i.f{background:var(--acc)}.cal i.n{background:var(--in)}.cal i.c{background:var(--warn)}
.cal button.sel i{background:#fff}
.calleg{display:flex;flex-wrap:wrap;gap:12px;font-size:12.5px;color:var(--muted);margin-top:8px}.calleg i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px}
.rcimg{width:100%;border-radius:12px;margin-top:8px}
</style>`);
const nrm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();

/* ---------- lançamento rápido por texto ---------- */
const SYN={alimenta:['ifood','delivery','lanche','almoco','janta','jantar','restaurante','pizza','hamburguer','padaria','cafe','marmita','rappi'],mercado:['supermercado','feira','atacadao','assai','carrefour','compras'],transporte:['uber','99','gasolina','combustivel','onibus','metro','estacionamento','pedagio','posto'],saude:['farmacia','remedio','consulta','exame','dentista','medico'],lazer:['cinema','show','bar','netflix','spotify','passeio','viagem','praia'],'contas da casa':['luz','agua','internet','gas','celular','energia'],moradia:['aluguel','condominio','iptu'],salario:['salario','pagamento','holerite'],pets:['racao','veterinario','petshop'],compras:['shopee','shein','roupa','roupas','amazon','mercadolivre','presente'],educa:['escola','curso','faculdade','livro','livros','material','mensalidade','unisantos']};
function quickParse(text){
  const toks=nrm(text).split(/\s+/).filter(Boolean); const used=new Set(); const r={};
  toks.forEach((w,i)=>{ if(r.amount==null&&/^(r\$)?\d+([.,]\d{3})*([.,]\d{1,2})?$/.test(w)){ r.amount=parseMoney(w.replace('r$','')); used.add(i); }
    else if(/^\d{1,2}x$/.test(w)){ r.inst=parseInt(w,10); used.add(i); } });
  toks.forEach((w,i)=>{ if(used.has(i)) return;
    if(/^(recebi|entrada|entrou|ganhei)$/.test(w)){ r.kind='receita'; used.add(i); }
    else if(w==='va'||w==='vr'){ r.wal=w; used.add(i); }
    else if(w==='dinheiro'||w==='pix'||w==='debito'){ r.wal='conta'; if(w!=='dinheiro') r.pay=w==='pix'?'Pix':'Débito'; used.add(i); }
    else if(w==='cartao'||w==='credito'){ r.wal=S.cards.find(c=>c.active)?'card:'+S.cards.find(c=>c.active).id:r.wal; used.add(i); }
    else if(w==='ontem'||w==='anteontem'||w==='hoje'){ const d=new Date(); d.setDate(d.getDate()-(w==='ontem'?1:w==='anteontem'?2:0)); r.date=ymd(d.getFullYear(),d.getMonth()+1,d.getDate()); used.add(i); }
    else if(/^\d{1,2}\/\d{1,2}$/.test(w)){ const [d,m]=w.split('/').map(Number); if(d>=1&&d<=31&&m>=1&&m<=12){ const y=new Date().getFullYear(); r.date=ymd(m>new Date().getMonth()+1?y-1:y,m,d); used.add(i); } }
    else { const card=S.cards.find(c=>c.active&&nrm(c.name).split(/\s+/).some(p=>p.length>3&&p!=='cartao'&&p===w)); if(card){ r.wal='card:'+card.id; used.add(i); return; }
      const mem=S.members.find(m=>nrm(m.display_name).split(/\s+/)[0]===w); if(mem){ r.who=mem.user_id; used.add(i); } } });
  const kind=r.kind||'despesa'; const cats=S.cats.filter(c=>c.kind===kind);
  toks.forEach((w,i)=>{ if(used.has(i)||r.cat||w.length<3) return;
    let c=cats.find(c=>nrm(c.name)===w)||cats.find(c=>nrm(c.name).split(/\s+/).some(p=>p.length>3&&(p.startsWith(w)||w.startsWith(p))));
    if(!c){ const k=Object.keys(SYN).find(k=>SYN[k].includes(w)); if(k) c=cats.find(c=>nrm(c.name).includes(k)); }
    if(c){ r.cat=c.id; if(nrm(c.name)===w) used.add(i); } });
  const rest=String(text).trim().split(/\s+/).filter((_,i)=>!used.has(i)).join(' ');
  if(rest) r.desc=rest[0].toUpperCase()+rest.slice(1);
  return r;
}
function quickApply(sh,r){ const q=x=>sh.querySelector(x); const click=sel=>{ const b=q(sel); if(b&&!b.classList.contains('on')) b.click(); };
  sh._qd=sh._qd||{date:q('#x-date').value};
  click(`#k [data-k="${r.kind||'despesa'}"]`);
  click(`#x-who [data-u="${r.who||S.user.id}"]`);
  if(r.cat) click(`#x-cats [data-c="${r.cat}"]`); else { const on=q('#x-cats .chip.on'); if(on) on.click(); }
  if(!r.wal){ const w=q('#x-wal .chip.on'); if(w&&w.dataset.w!=='conta'&&!/^(va|vr)$/.test(w.dataset.w)) click('#x-wal [data-w="conta"]'); }
  if(r.wal) click(`#x-wal [data-w="${r.wal}"]`);
  if(r.amount>0) q('#x-amt').value=moneyIn(r.amount);
  if(r.inst&&q('#x-inst')) q('#x-inst').value=r.inst;
  q('#x-desc').value=r.desc||''; q('#x-date').value=r.date||sh._qd.date; if(q('#x-inst')&&!r.inst) q('#x-inst').value=1;
  if(r.pay){ const o=[...q('#x-pay').options].find(o=>o.text===r.pay); if(o) q('#x-pay').value=o.value; }
  const info=[r.amount>0?brl(r.amount)+(r.inst>1?` em ${r.inst}x`:''):'',r.kind==='receita'?'entrada':'',catById(r.cat)?.name,r.wal?(r.wal.startsWith('card:')?cardById(r.wal.slice(5))?.name:WAL[r.wal]):'',r.who?memberName(r.who):'',r.date&&r.date!==todayStr()?fmtDate(r.date):'',r.desc?`“${r.desc}”`:''].filter(Boolean);
  q('#x-qinfo').textContent=info.length?'Entendi: '+info.join(', '):''; }

/* ---------- comprovante ---------- */
async function shrinkImg(file){ const img=await createImageBitmap(file); const k=Math.min(1,1600/Math.max(img.width,img.height)); const cv=document.createElement('canvas'); cv.width=Math.round(img.width*k); cv.height=Math.round(img.height*k); cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height); return await new Promise(res=>cv.toBlob(res,'image/jpeg',.82)); }
async function showReceipt(path){ const {data,error}=await sb.storage.from('comprovantes').createSignedUrl(path,600); if(error||!data?.signedUrl) return toast('Não consegui abrir o comprovante');
  window.open(data.signedUrl,'_blank'); }
const _sbFrom3=sb.from;
sb.from=function(t){ const q=_sbFrom3(t);
  if(t==='transactions'&&q.insert&&q.update){ const fix=r=>{ if(S._rcPend!==undefined) r.receipt_path=S._rcPend; return r; }; const ins=q.insert.bind(q), upd=q.update.bind(q);
    q.insert=(v,o)=>ins(Array.isArray(v)?v.map(fix):fix(v),o); q.update=(v,o)=>upd(fix({...v}),o); }
  return q; };

/* ---------- formulário de lançamento: encaixes ---------- */
const _txForm3=txForm;
txForm=function(t,pre){ _txForm3(t,pre); const sh=document.querySelector('.sheet'); if(!sh) return; const isEdit=!!t; const q=x=>sh.querySelector(x);
  if(!isEdit){ q('#k').insertAdjacentHTML('afterend',`<div class="quick"><span aria-hidden="true">⚡</span><input id="x-quick" placeholder="Escreva rápido: mercado 132 va" autocomplete="off" enterkeyhint="done" aria-label="Lançamento rápido"></div><small id="x-qinfo"></small>`);
    let tm; q('#x-quick').oninput=e=>{ clearTimeout(tm); const v=e.target.value; tm=setTimeout(()=>{ if(v.trim()) quickApply(sh,quickParse(v)); else q('#x-qinfo').textContent=''; },250); };
    q('#x-quick').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); quickApply(sh,quickParse(e.target.value)); e.target.blur(); } }; }
  let rc=t?.receipt_path||null, changed=false;
  const anchor=q('#x-scan')||q('.amt-in');
  anchor.insertAdjacentHTML('afterend',`<div id="x-rcw" style="padding-top:6px"></div><input type="file" id="x-rcf" accept="image/*" class="hidden">`);
  const paintRc=(busy)=>{ q('#x-rcw').innerHTML=busy?'<span class="muted">Enviando a foto…</span>':rc?`<button class="link" id="x-rcv" style="padding:0">🧾 Ver comprovante</button> <button class="link" id="x-rcx" style="padding:0 0 0 10px;color:var(--muted)">Tirar</button>`:'<button class="link" id="x-rca" style="padding:0">📎 Anexar comprovante</button>';
    q('#x-rca')&&(q('#x-rca').onclick=()=>q('#x-rcf').click()); q('#x-rcv')&&(q('#x-rcv').onclick=()=>showReceipt(rc)); q('#x-rcx')&&(q('#x-rcx').onclick=()=>{ rc=null; changed=true; paintRc(); }); };
  paintRc();
  q('#x-rcf').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; paintRc(true);
    try{ const blob=await shrinkImg(f); const path=`${S.hh.id}/${crypto.randomUUID()}.jpg`; const {error}=await sb.storage.from('comprovantes').upload(path,blob,{contentType:'image/jpeg'}); if(error) throw error; rc=path; changed=true; toast('Comprovante anexado'); }
    catch(err){ toast('Não consegui enviar a foto'); } paintRc(); };
  const btn=q('#x-save'), old=btn.onclick; btn.onclick=async()=>{ if(changed) S._rcPend=rc; try{ await old(); } finally{ S._rcPend=undefined; } };
  if(!isEdit&&pre?.quick) setTimeout(()=>q('#x-quick')?.focus(),150);
};

/* ---------- calendário do mês ---------- */
let calSel=null;
function calItems(){ const D=daysIn(S.y,S.m), by={}; const add=(d,it)=>{ (by[d]=by[d]||[]).push(it); };
  monthBills().filter(b=>!b.card_id).forEach(b=>add(+b.due.slice(8,10),{t:b.paid?'p':'b',name:b.name,v:b.amount,s:b.paid?'paga':'conta a pagar',bill:b.id}));
  faturas().filter(f=>f.total).forEach(f=>add(+f.due.slice(8,10),{t:f.paid?'p':'f',name:'Fatura '+f.c.name,v:f.total,s:f.paid?'paga':'vence a fatura',fat:f.c.id}));
  S.cards.filter(c=>c.active).forEach(c=>add(Math.min(c.closing_day,D),{t:'c',name:'Fecha a fatura '+c.name,s:'compras a partir daqui caem no mês seguinte'}));
  (S.incomes||[]).filter(i=>i.active).forEach(i=>{ const got=S.tx.some(t=>t.income_id===i.id); add(Math.min(i.day,D),{t:'n',name:i.name,v:i.amount,s:got?'já entrou':i.variable?'valor muda, confirmar quando cair':'entra sozinho'}); });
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

/* ---------- limite sugerido ---------- */
function catAvg(id){ const tot=[]; for(let k=1;k<=3;k++){ const [y,m]=addMonths(S.y,S.m,-k); const p=ymd(y,m,1).slice(0,7); tot.push(S.hist.filter(t=>t.kind==='despesa'&&t.category_id===id&&t.occurred_on.startsWith(p)).reduce((a,t)=>a+ +t.amount,0)); }
  const n=tot.filter(v=>v>0).length; return n?tot.reduce((a,b)=>a+b,0)/n:0; }
const roundUp=v=>v>=100?Math.ceil(v/50)*50:Math.ceil(v/10)*10;
function suggestHtml(){ const list=S.cats.filter(c=>c.kind==='despesa'&&!(c.monthly_limit>0)).map(c=>({c,a:catAvg(c.id)})).filter(x=>x.a>0).sort((a,b)=>b.a-a.a);
  if(!list.length) return '';
  return `<div class="card" id="sugcard"><h3>Limite sugerido</h3><small class="muted">Pela média dos últimos 3 meses. Toque em Usar para virar o limite da categoria.</small>${list.map(x=>`<div class="split"><div class="t"><b style="filter:none">${esc(x.c.icon)} ${esc(x.c.name)}</b><small>média de ${brl(x.a)} por mês</small></div><button class="btn sm sec" data-sug="${x.c.id}:${roundUp(x.a)}">Usar ${brl(roundUp(x.a))}</button></div>`).join('')}${list.length>1?`<button class="btn sm" style="margin-top:10px" data-sug="all">Usar em todas</button>`:''}</div>`; }
const _catForm3=catForm;
catForm=function(c){ _catForm3(c); const sh=document.querySelector('.sheet'); const lim=sh?.querySelector('#c-lim'); if(!lim||!c) return; const a=catAvg(c.id); if(!a) return;
  lim.insertAdjacentHTML('afterend',`<small class="muted" style="display:block;margin-top:6px">Nos últimos 3 meses, a média foi ${brl(a)} por mês. <button class="link" id="c-sug" style="padding:0">Usar ${brl(roundUp(a))}</button></small>`);
  sh.querySelector('#c-sug').onclick=()=>{ lim.value=moneyIn(roundUp(a)); }; };

/* ---------- telas ---------- */
const _render3=render;
render=function(){ _render3(); const M=$('#main');
  if(S.tab==='contas'){ const p=M.querySelector('.pair'); if(p){ p.insertAdjacentHTML('afterend',calHtml()); bindCal(); } }
  if(S.tab==='orc'){ const s=[...M.querySelectorAll('section')].find(x=>x.querySelector('h2')?.textContent.startsWith('Sem limite')); const h=suggestHtml(); if(h){ if(s) s.insertAdjacentHTML('beforebegin',h); else M.insertAdjacentHTML('beforeend',h); } }
  M.querySelectorAll('[data-tx]').forEach(el=>{ const t=S.tx.find(x=>x.id===el.dataset.tx); if(t?.receipt_path){ const sm=el.querySelector('.t small'); if(sm) sm.insertAdjacentText('afterbegin','🧾 '); } });
};
document.addEventListener('click',async e=>{
  const c=e.target.closest('[data-cal]'); if(c){ const d=+c.dataset.cal; calSel=calSel===d?null:d; const sec=$('#calsec'); if(sec){ sec.outerHTML=calHtml(); bindCal(); } return; }
  const s=e.target.closest('[data-sug]'); if(s){ const v=s.dataset.sug; const rows=v==='all'?S.cats.filter(c=>c.kind==='despesa'&&!(c.monthly_limit>0)).map(c=>[c.id,roundUp(catAvg(c.id))]).filter(x=>x[1]>0):[v.split(':')];
    s.disabled=true; for(const [id,l] of rows){ const {error}=await sb.from('categories').update({monthly_limit:+l}).eq('id',id); if(error){ s.disabled=false; return toast(errText(error)); } }
    toast(rows.length>1?'Limites definidos':'Limite definido'); refresh(true); }
});
['#m-prev','#m-next'].forEach(id=>$(id)?.addEventListener('click',()=>{ calSel=null; }));

/* ---------- atalho do ícone ---------- */
const _boot3=boot;
boot=async function(){ await _boot3(); try{ const u=new URL(location.href); if(u.searchParams.has('lancar')&&S.hh){ history.replaceState(null,'','/'); if(!$('#lock')) txForm(null,{quick:true}); else { const iv=setInterval(()=>{ if(!$('#lock')){ clearInterval(iv); txForm(null,{quick:true}); } },400); } } }catch(e){} };
