/* ---------- posso comprar? / gastinhos / assinaturas / lançamento repetido ---------- */
const cardTool=(k,t,s)=>`<div class="card" data-extra="${k}" role="button" tabindex="0"><h3>${t}</h3><small class="muted">${s}</small></div>`;
function buyCard(){ return isCur()?cardTool('buy','🤔 Posso comprar?','Veja o peso das parcelas nos próximos meses antes de comprar.'):''; }

/* gastinhos: compras avulsas abaixo de R$ 30 no mês */
const GASTINHO=30;
const gastinhos=()=>S.tx.filter(t=>t.kind==='despesa'&&isMoney(t)&&!t.bill_id&&!(t.inst_total>1)&&+t.amount<GASTINHO).sort((a,b)=>b.amount-a.amount);
function smallCard(){ const l=gastinhos(); if(l.length<3) return ''; const v=l.reduce((a,t)=>a+ +t.amount,0);
  return cardTool('small',`🪙 Gastinhos: ${brl(v)}`,`${l.length} compras abaixo de ${brl(GASTINHO)} em ${MONTHS[S.m-1]}. Toque para ver.`); }
function smallSheet(){ const l=gastinhos(), v=l.reduce((a,t)=>a+ +t.amount,0);
  sheet(`<h3>Gastinhos de ${MONTHS[S.m-1]}</h3><p style="margin:6px 0 10px">${l.length} compras pequenas somam <b>${brl(v)}</b>.</p>
    ${l.map(t=>{ const d=t.purchased_on||t.occurred_on; return `<div class="spaced" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${d.slice(8,10)}/${d.slice(5,7)} ${esc(t.description||catById(t.category_id)?.name||'Sem descrição')}</span><b>${brl(t.amount)}</b></div>`; }).join('')}
    <div class="actions"><button class="btn sec" id="g-ok">Fechar</button></div>`,(el,close)=>{ el.querySelector('#g-ok').onclick=close; }); }

/* assinaturas: quanto custam no ano e o que veio mais caro */
function subsHtml(){
  const cat=S.cats.find(c=>/assinatura/i.test(c.name)); if(!cat) return '';
  const bills=S.bills.filter(b=>b.active&&b.category_id===cat.id); if(!bills.length) return '';
  const ano=bills.reduce((a,b)=>a+ +b.amount*(b.kind==='anual'?1:12),0);
  const [py,pm]=addMonths(S.y,S.m,-1), cur=ymd(S.y,S.m,1).slice(0,7), prev=ymd(py,pm,1).slice(0,7);
  const de=p=>new Map((S.hist||[]).filter(t=>t.category_id===cat.id&&t.description&&t.occurred_on.startsWith(p)).map(t=>[t.description.trim().toLowerCase(),t]));
  const antes=de(prev), caras=[...de(cur)].filter(([k,t])=>antes.has(k)&&+t.amount>+antes.get(k).amount+.009).map(([k,t])=>({t,a:+antes.get(k).amount}));
  return `<div class="card"><h3>${esc(cat.icon)} Assinaturas no ano</h3><p style="margin:6px 0 0"><b>${brl(ano)}</b> em 12 meses, ${brl(ano/12)} por mês.</p>
    ${caras.map(x=>`<div class="msg err" style="margin-top:10px">${esc(x.t.description)} veio mais cara: de ${brl(x.a)} para ${brl(x.t.amount)}.</div>`).join('')}</div>`; }

/* posso comprar: o que já está comprometido nos próximos meses, com e sem a compra */
const billNoMes=(b,y,m)=>{ const [sy,sm]=b.start_month.split('-').map(Number), i=(y-sy)*12+(m-sm); if(i<0||!b.active) return 0;
  if(b.kind==='parcelada'&&i>=b.installments) return 0; if(b.kind==='anual'&&i%12) return 0; return +b.amount; };
function buySheet(){
  const n=new Date(), y0=n.getFullYear(), m0=n.getMonth()+1; let card=S.cards.find(c=>c.active)?.id||'';
  sheet(`<h3>Posso comprar?</h3>
    <label for="p-v">Valor total</label><input id="p-v" inputmode="decimal" placeholder="0,00">
    <label for="p-n">Em quantas vezes</label><input id="p-n" inputmode="numeric" value="1">
    <label>Como pagaria</label><div class="chips" id="p-c">${S.cards.filter(c=>c.active).map(c=>`<button type="button" class="chip" data-k="${c.id}">💳 ${esc(c.name)}</button>`).join('')}<button type="button" class="chip" data-k="">À vista</button></div>
    <div id="p-r" style="margin-top:14px"></div><div class="actions"><button class="btn sec" id="p-ok">Fechar</button></div>`,
  async(el,close)=>{ const q=x=>el.querySelector(x); q('#p-ok').onclick=close;
    const [ny,nm]=addMonths(y0,m0,1);
    const {data,error}=await sb.from('transactions').select('amount,occurred_on,bill_id,kind,card_id').eq('household_id',S.hh.id).eq('kind','despesa').gte('occurred_on',ymd(ny,nm,1)).limit(2000);
    if(error) return toast(errText(error));
    const draw=()=>{
      el.querySelectorAll('#p-c .chip').forEach(b=>b.classList.toggle('on',b.dataset.k===card));
      const v=parseMoney(q('#p-v').value)||0, x=card?Math.max(1,Math.min(36,parseInt(q('#p-n').value,10)||1)):1;
      q('#p-n').disabled=!card;
      const parc=new Map(); if(v>0) for(let k=0;k<x;k++){ const d=card?cardDue(cardById(card),todayStr(),k):todayStr(); parc.set(d.slice(0,7),(parc.get(d.slice(0,7))||0)+v/x); }
      const meses=[]; for(let k=card?1:0;k<=6;k++){ const [y,m]=addMonths(y0,m0,k), key=ymd(y,m,1).slice(0,7);
        if(k===0&&!parc.has(key)) continue;
        const entra=(S.incomes||[]).filter(i=>i.active&&isMoney(i)&&(!i.starts_on||ymd(y,m,1)>=i.starts_on)).reduce((a,i)=>a+ +i.amount,0);
        const fixo=S.bills.reduce((a,b)=>a+billNoMes(b,y,m),0)+(data||[]).filter(t=>!t.bill_id&&t.occurred_on.startsWith(key)).reduce((a,t)=>a+ +t.amount,0);
        meses.push({y,m,entra,fixo,p:parc.get(key)||0}); }
      q('#p-r').innerHTML=(v>0?`<p style="margin:0 0 8px">${x>1?`${x}x de <b>${brl(v/x)}</b>`:`<b>${brl(v)}</b> de uma vez`}${x>6?'. Mostrando os primeiros 6 meses':''}.</p>`:'')+
        meses.map(s=>{ const sobra=s.entra-s.fixo-s.p; return `<div style="padding:9px 0;border-bottom:1px solid var(--line)"><div class="spaced"><b>${MONTHS[s.m-1][0].toUpperCase()+MONTHS[s.m-1].slice(1)}</b><b class="${sobra<0?'out':'in'}">${sobra<0?'faltam ':'sobram '}${brl(Math.abs(sobra))}</b></div><small class="muted">Já comprometido ${brl(s.fixo)}${s.p?`, mais ${brl(s.p)} desta compra`:''}</small></div>`; }).join('')+
        `<small class="muted" style="display:block;margin-top:8px">Conta só as entradas fixas cadastradas, menos contas fixas e parcelas. Não inclui o gasto do dia a dia nem entradas avulsas.</small>`;
    };
    q('#p-v').oninput=draw; q('#p-n').oninput=draw; q('#p-c').onclick=e=>{ const b=e.target.closest('.chip'); if(b){ card=b.dataset.k; draw(); } };
    draw(); }); }

/* lançamento repetido: mesmo valor, mesmo dia */
async function repetido(row,total){
  const d=row.occurred_on;
  const {data}=await sb.from('transactions').select('amount,kind,description,occurred_on,purchased_on,inst_total').eq('household_id',S.hh.id).eq('kind',row.kind).or(`occurred_on.eq.${d},purchased_on.eq.${d}`).limit(300);
  const x=(data||[]).find(t=>(t.purchased_on||t.occurred_on)===d&&Math.abs(+t.amount*(t.inst_total||1)-total)<=.05);
  return !x||confirm(`Já existe um lançamento de ${brl(total)} em ${d.slice(8,10)}/${d.slice(5,7)}${x.description?` (${x.description})`:''}.\n\nLançar de novo?`);
}
