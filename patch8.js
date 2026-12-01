/* ---------- compras no cartão que vão para a próxima fatura ---------- */
S.cardAhead=[];
async function loadCardAhead(){ const a=monthStart(), [ny,nm]=addMonths(S.y,S.m,1), z=ymd(ny,nm,1);
  const {data}=await sb.from('transactions').select('*').eq('household_id',S.hh.id).not('card_id','is',null).gte('purchased_on',a).lt('purchased_on',z).gte('occurred_on',z).order('purchased_on',{ascending:false}).limit(200);
  S.cardAhead=(data||[]).filter(t=>!t.inst_n||t.inst_n===1); }
const _lm8=loadMonth;
loadMonth=async function(){ await _lm8(); try{ await loadCardAhead(); }catch(e){ S.cardAhead=[]; } };
const aheadLabel=t=>{ const m=+t.occurred_on.slice(5,7); return `💳 vai na fatura de ${MONTHS[m-1]}`; };
function aheadRows(list){ return list.map(t=>txRow(t).replace(/<small>/,`<small><span class="pill soon">${aheadLabel(t)}</span> `)).join(''); }
const _render8=render;
render=function(){ _render8(); const M=$('#main'); const l=S.cardAhead||[]; if(!l.length) return;
  if(S.tab==='lanc'){ const seg=M.querySelector('#txseg')?.closest('section'); if(seg) seg.insertAdjacentHTML('afterend',`<section id="aheadsec"><h2>No cartão, para a próxima fatura</h2><small class="muted" style="display:block;margin:-4px 0 6px">Compras feitas neste mês que só entram no mês da fatura.</small>${aheadRows(l)}</section>`); }
  if(S.tab==='inicio'){ const cut=Date.now()-3*864e5; const recent=l.filter(t=>new Date(t.created_at).getTime()>=cut).slice(0,4);
    const sec=[...M.querySelectorAll('section')].find(s=>s.querySelector('h2')?.textContent.startsWith('Últimos lançamentos'));
    if(sec&&recent.length){ sec.querySelector('h2').insertAdjacentHTML('afterend',`<div id="aheadin">${aheadRows(recent)}</div>`); sec.querySelector('.empty')?.remove(); } }
  M.querySelectorAll('#aheadsec [data-tx],#aheadin [data-tx]').forEach(el=>el.onclick=()=>txForm(l.find(t=>t.id===el.dataset.tx)));
};
const _txForm8=txForm;
txForm=function(t,pre){ _txForm8(t,pre); if(t) return; const sh=document.querySelector('.sheet'); if(!sh) return; const btn=sh.querySelector('#x-save'), old=btn.onclick;
  btn.onclick=async()=>{ const w=sh.querySelector('#x-walw')?.classList.contains('hidden')?'conta':(sh.querySelector('#x-wal .chip.on')?.dataset.w||'conta'); const kind=sh.querySelector('#k button.on')?.dataset.k;
    let due=null; if(kind==='despesa'&&w.startsWith('card:')){ try{ due=cardDue(cardById(w.slice(5)),sh.querySelector('#x-date').value||todayStr(),0); }catch{} }
    await old(); if(due&&due.slice(0,7)!==todayStr().slice(0,7)&&!document.querySelector('#x-save')) setTimeout(()=>toast(`Lançado. Vai na fatura de ${MONTHS[+due.slice(5,7)-1]}.`),400); }; };

/* ---------- atualizar o app sempre que abrir ---------- */
let appVer=null, verBusy=false;
async function checkVersion(){ if(verBusy) return; verBusy=true;
  try{ const r=await fetch('/version.txt?t='+Date.now(),{cache:'no-store'}); if(r.ok){ const v=(await r.text()).trim();
      if(appVer===null) appVer=v; else if(v&&v!==appVer){ if(!$('#sheet-root').innerHTML.trim()&&!$('#lock')){ location.reload(); return; } } } }catch(e){}
  verBusy=false; }
checkVersion();
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) checkVersion(); });
setInterval(()=>{ if(!document.hidden) checkVersion(); },5*60000);
