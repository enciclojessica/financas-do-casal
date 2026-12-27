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

/* ---------- categoria automática ---------- */
const descKey=s=>nrm(s).replace(/\(\d+\/\d+\)/g,'').replace(/\s+/g,' ').trim();
const isOther=id=>!id||/^outr/.test(nrm(catById(id)?.name||'outros'));
function suggestCat(desc,kind='despesa'){
  const k=descKey(desc); if(k.length<2) return null;
  // o lançamento mais recente com a mesma descrição e uma categoria de verdade
  const past=(S.catMem||[]).find(t=>t.kind===kind&&!isOther(t.category_id)&&catById(t.category_id)&&descKey(t.description)===k);
  if(past) return past.category_id;
  const cats=S.cats.filter(c=>c.kind===kind);
  for(const w of k.split(' ')) for(const [key,words] of Object.entries(SYN)){ if(!words.includes(w)) continue; const c=cats.find(c=>nrm(c.name).includes(key)); if(c) return c.id; }
  return null;
}
function catFixList(){ return (S.catMem||[]).filter(t=>t.kind==='despesa'&&isOther(t.category_id)).map(t=>({t,cat:suggestCat(t.description)})).filter(x=>x.cat); }
function catFixHtml(){ const n=catFixList().length; if(!n) return '';
  return `<div class="card"><h3>Organizar "Outros"</h3><small class="muted">${n===1?'1 lançamento tem':n+' lançamentos têm'} uma categoria melhor.</small><div class="actions" style="margin-top:10px"><button class="btn sm" data-catfix="1">Ver sugestões</button></div></div>`; }
function catFixForm(){ const list=catFixList(); if(!list.length) return;
  sheet(`<h3>Sugestões de categoria</h3><p class="muted" style="margin:0">Desmarque o que não quiser mudar.</p>${list.map((x,i)=>{ const c=catById(x.cat); return `<label style="display:flex;gap:10px;align-items:center;padding:8px 0"><input type="checkbox" data-i="${i}" checked style="width:auto"><span>${esc(x.t.description)}<small class="muted" style="display:block">${esc(c.icon)} ${esc(c.name)}</small></span></label>`; }).join('')}<div class="actions"><button class="btn" id="cf-ok">Mudar categorias</button></div>`,
  (el,close)=>{ el.querySelector('#cf-ok').onclick=async()=>{ let n=0;
    for(const b of el.querySelectorAll('input[data-i]:checked')){ const x=list[+b.dataset.i]; const {error}=await sb.from('transactions').update({category_id:x.cat}).eq('id',x.t.id); if(error) return toast(errText(error)); n++; }
    close(); toast(n===1?'1 categoria atualizada':n+' categorias atualizadas'); refresh(true); }; }); }
document.addEventListener('click',e=>{ if(e.target.closest('[data-catfix]')) catFixForm(); });

/* ---------- lançamento rápido por texto ---------- */
const SYN={assinatura:['assinatura','meli','google','netflix','spotify','prime','icloud','youtube'],alimenta:['ifood','delivery','lanche','almoco','janta','jantar','restaurante','pizza','hamburguer','padaria','cafe','marmita','rappi'],mercado:['supermercado','feira','atacadao','assai','carrefour','compras'],transporte:['uber','99','gasolina','combustivel','onibus','metro','estacionamento','pedagio','posto'],saude:['farmacia','remedio','consulta','exame','dentista','medico'],lazer:['cinema','show','bar','netflix','spotify','passeio','viagem','praia'],'contas da casa':['luz','agua','internet','gas','celular','energia'],moradia:['aluguel','condominio','iptu'],salario:['salario','pagamento','holerite'],pets:['racao','veterinario','petshop'],compras:['shopee','shein','roupa','roupas','amazon','mercadolivre','presente'],educa:['escola','curso','faculdade','livro','livros','material','mensalidade','unisantos']};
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
  // a descrição já usada antes vale mais que a palavra conhecida
  if(r.desc){ const s=suggestCat(r.desc,kind); if(s) r.cat=s; }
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

/* ---------- 3. lançar de novo ---------- */
let favCache=null;
async function loadFavs(){ const d=new Date(); d.setMonth(d.getMonth()-4);
  const {data}=await sb.from('transactions').select('description,category_id,amount,wallet,paid_by,card_id,occurred_on,scope').eq('household_id',S.hh.id).eq('kind','despesa').is('bill_id',null).is('inst_n',null).gte('occurred_on',ymd(d.getFullYear(),d.getMonth()+1,1)).order('occurred_on',{ascending:false}).limit(400);
  const g=new Map(); (data||[]).forEach(t=>{ if(!t.description&&!t.category_id) return; const k=nrm(t.description||catById(t.category_id)?.name||''); const x=g.get(k)||{n:0,t}; x.n++; g.set(k,x); });
  favCache=[...g.values()].filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).slice(0,8).map(x=>x.t); }

/* ---------- antes de um gasto grande ---------- */
const bigLimit=()=>+(S.hh.big_tx??200)||0;
