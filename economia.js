/* ---------- onde dá para economizar no próximo mês ---------- */
// só o que não é obrigatório: nada de conta fixa, parcela, vale, mercado, saúde ou transporte
const ECON_CATS=/fora|delivery|lazer|beleza|compras|roupa|presente|viage|bar\b/i;
const ECON_OP=[['Manter',0],['Metade',.5],['Cortar',1]];
function econBase(){ const n=new Date(); let y=n.getFullYear(), m=n.getMonth()+1;
  if(n.getDate()<15) [y,m]=addMonths(y,m,-1); // começo do mês ainda diz pouco
  return [y,m]; }
function econCard(){ if(!isCur()) return ''; const [,pm]=addMonths(...econBase(),1);
  return `<div class="card" data-econ="1" role="button" tabindex="0"><h3>✂️ Onde economizar</h3><small class="muted">Veja o que dá para diminuir em ${MONTHS[pm-1]}.</small></div>`; }
async function econSheet(){
  const [y,m]=econBase(), [ny,nm]=addMonths(y,m,1), a=ymd(y,m,1), z=ymd(ny,nm,1);
  const {data,error}=await sb.from('transactions').select('amount,kind,wallet,category_id,description,occurred_on,purchased_on,bill_id,inst_total').eq('household_id',S.hh.id).eq('kind','despesa')
    .or(`occurred_on.gte.${a},purchased_on.gte.${a}`).limit(2000);
  if(error) return toast(errText(error));
  const noMes=(data||[]).filter(t=>{ const d=t.purchased_on||t.occurred_on; return d>=a&&d<z; });
  const groups=S.cats.filter(c=>c.kind==='despesa'&&ECON_CATS.test(c.name)).map(c=>{
    const all=noMes.filter(t=>t.category_id===c.id);
    const itens=all.filter(t=>isMoney(t)&&!t.bill_id&&!(t.inst_total>1)).sort((x,y)=>y.amount-x.amount);
    const v=itens.reduce((s,t)=>s+ +t.amount,0);
    return {c,itens,v,resto:all.reduce((s,t)=>s+ +t.amount,0)-v,f:0,open:false}; }).filter(g=>g.v>0).sort((x,y)=>y.v-x.v);
  const total=groups.reduce((s,g)=>s+g.v,0);
  sheet(`<h3>Onde economizar em ${MONTHS[nm-1]}</h3><div id="econ"></div>`,(el,close)=>{
    const box=el.querySelector('#econ');
    const draw=()=>{ const eco=groups.reduce((s,g)=>s+g.v*g.f,0);
      box.innerHTML=!groups.length?`<p class="empty">Nada para cortar em ${MONTHS[m-1]}.</p><div class="actions"><button class="btn sec" id="e-ok">Fechar</button></div>`:
      `<div class="hero" style="margin-top:8px"><p class="lbl">${eco?'Vocês economizam':'Dá para mexer em'}</p><p class="big">${brl(eco||total)}</p><small style="color:inherit;opacity:.92">Pelos gastos de ${MONTHS[m-1]}, sem contas fixas, parcelas e vales.</small></div>
      ${groups.map((g,i)=>`<section style="margin-top:16px"><button class="row" data-eg="${i}"><span class="ic tint" style="--c:${catColor(g.c)[1]}">${esc(g.c.icon)}</span><span class="t"><div>${esc(g.c.name)}</div><small>${g.itens.length} ${g.itens.length===1?'compra':'compras'} ${g.open?'▴':'▾'}</small></span><span class="v">${brl(g.v)}</span></button>
        ${g.open?g.itens.map(t=>`<div class="spaced" style="padding:4px 0 4px 52px"><small>${fmtDia(t.purchased_on||t.occurred_on)} ${esc(t.description||g.c.name)}</small><small>${brl(t.amount)}</small></div>`).join(''):''}
        <div class="chips" style="margin-top:4px">${ECON_OP.map(([n,f])=>`<button type="button" data-ef="${i}|${f}" class="chip ${g.f===f?'on':''}">${n}</button>`).join('')}</div></section>`).join('')}
      <div class="actions"><button class="btn sec" id="e-ok">Fechar</button><button class="btn" id="e-lim" ${eco?'':'disabled'}>Usar como limite</button></div>`;
      box.querySelector('#e-ok').onclick=close;
      box.querySelectorAll('[data-eg]').forEach(b=>b.onclick=()=>{ const g=groups[+b.dataset.eg]; g.open=!g.open; draw(); });
      box.querySelectorAll('[data-ef]').forEach(b=>b.onclick=()=>{ const [i,f]=b.dataset.ef.split('|'); groups[+i].f=+f; draw(); });
      const lim=box.querySelector('#e-lim'); if(lim) lim.onclick=async()=>{
        const novo=groups.filter(g=>g.f).map(g=>({g,l:Math.max(1,Math.round((g.resto+g.v*(1-g.f))*100)/100)}));
        if(!confirm('Definir o limite mensal?\n'+novo.map(x=>x.g.c.name+': '+brl(x.l)).join('\n'))) return;
        for(const x of novo){ const {error}=await sb.from('categories').update({monthly_limit:x.l}).eq('id',x.g.c.id); if(error) return toast(errText(error)); }
        close(); toast('Limites definidos'); refresh(true); };
    };
    draw(); });
}
const fmtDia=d=>d.slice(8,10)+'/'+d.slice(5,7);
