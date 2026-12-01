const sb = supabase.createClient('https://zagvmuqoqqpqzznzchxp.supabase.co', 'sb_publishable__y8AE_uUvIXmTtOsZuiX4w_6QBJKbp5');
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = n => (Number(n)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const parseMoney = s => { s=String(s||'').trim().replace(/[R$\s]/g,''); if(s.includes(',')) s=s.replace(/\./g,'').replace(',','.'); const n=parseFloat(s); return isFinite(n)?Math.round(n*100)/100:NaN; };
const moneyIn = n => n==null||n===''?'':Number(n).toFixed(2).replace('.',',');
const pad = n => String(n).padStart(2,'0');
const ymd = (y,m,d) => `${y}-${pad(m)}-${pad(d)}`;
const todayStr = () => { const d=new Date(); return ymd(d.getFullYear(),d.getMonth()+1,d.getDate()); };
const fmtDate = s => { const [y,m,d]=s.split('-'); return `${d}/${m}`; };
const daysIn = (y,m) => new Date(y,m,0).getDate();
const PAY = ['Pix','Débito','Crédito','Dinheiro','Boleto','Transferência'];
const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const MON=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const dayCell = s => { const [,m,d]=s.split('-'); return `<span class="d">${+d}<small>${MON[+m-1]}</small></span>`; };
const parts = a => a.filter(Boolean).map(esc).join(', ');

const S = { user:null, hh:null, members:[], cats:[], bills:[], goals:[], entries:[], tx:[], billPaid:new Map(), tab:'inicio', y:0, m:0, txFilter:'todos', avatars:{}, hidden:[], settles:[], recent:[], hist:[], loans:[], cards:[], cardPays:[], shop:[], wishes:[] };
{ const d=new Date(); S.y=d.getFullYear(); S.m=d.getMonth()+1; }
const monthStart = () => ymd(S.y,S.m,1);
const nextMonthStart = () => S.m===12?ymd(S.y+1,1,1):ymd(S.y,S.m+1,1);
const catById = id => S.cats.find(c=>c.id===id);
const memberName = uid => S.members.find(m=>m.user_id===uid)?.display_name || '';
const avatar = (uid,sz=28) => { const i=S.members.findIndex(m=>m.user_id===uid); const m=S.members[i]; const u=S.avatars[uid]; const st=`width:${sz}px;height:${sz}px;font-size:${Math.round(sz*.42)}px`;
  return u?`<img class="av" style="${st}" src="${esc(u)}" alt="${esc(m?.display_name||'')}">`:`<span class="av c${i<0?0:i%2}" style="${st}" aria-label="${esc(m?.display_name||'')}">${esc((m?.display_name||'?')[0].toUpperCase())}</span>`; };
const other = () => S.members.find(m=>m.user_id!==S.user.id);
const PAL=[['#e8f0fe','#2b59c3'],['#e6f4ea','#1f8a5b'],['#fdecea','#c5221f'],['#fef3e0','#b7791f'],['#f3e8fd','#7b3fc4'],['#e0f5f5','#127a7a'],['#fde7f1','#c2185b'],['#eef1f4','#4a5568']];
const catColor = c => { if(!c) return PAL[7]; let h=0; for(const ch of c.name) h=(h*31+ch.charCodeAt(0))>>>0; return PAL[h%7]; };
const WAL={conta:'Dinheiro',va:'Vale-alimentação',vr:'Vale-refeição'};
const WALI={va:'🛒',vr:'🍽️'};
const WALS={va:'VA',vr:'VR'};
const FOOD=/mercad|aliment|comida|refei|restaur|lanche|padaria|feira|a[cç]ougue|ifood|delivery|hortifr|almo[cç]o|janta/i;
const VAFOOD=/mercad|feira|a[cç]ougue|padaria|hortifr/i;
function getTheme(){ try{ return localStorage.getItem('tema')||'auto'; }catch{ return 'auto'; } }
function applyTheme(){ const t=getTheme(); const d=t==='escuro'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme=d?'dark':'light'; document.querySelector('meta[name=theme-color]').content=d?'#121418':'#ffffff'; }
applyTheme(); try{ matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme); }catch{}
const shortDate = s => { const [,m,d]=s.split('-'); return `${+d} ${MON[+m-1]}`; };

function toast(t){ const el=document.createElement('div'); el.className='toast'; el.textContent=t; document.body.appendChild(el); setTimeout(()=>el.remove(),2200); }
function show(v){ ['v-auth','v-onb','v-app'].forEach(id=>$('#'+id).classList.toggle('hidden', id!==v)); }
function msg(el,t,ok){ $(el).innerHTML = t?`<div class="msg ${ok?'ok':'err'}">${esc(t)}</div>`:''; }
function errText(e){ const m=e?.message||String(e); if(/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.'; if(/Email not confirmed/i.test(m)) return 'Falta confirmar o e-mail. Abra o link que enviamos e depois entre.'; if(/already registered/i.test(m)) return 'Este e-mail já tem conta. Use Entrar.'; return m; }

/* ---------- entrada ---------- */
let authMode='login';
function setAuthMode(m){ authMode=m; $('#t-login').classList.toggle('on',m==='login'); $('#t-signup').classList.toggle('on',m==='signup'); $('#a-btn').textContent=m==='login'?'Entrar':'Criar conta'; $('#a-pass').autocomplete=m==='login'?'current-password':'new-password'; msg('#a-msg',''); }
$('#t-login').onclick=()=>setAuthMode('login'); $('#t-signup').onclick=()=>setAuthMode('signup');
$('#f-auth').onsubmit=async e=>{
  e.preventDefault(); const email=$('#a-email').value.trim(), password=$('#a-pass').value; $('#a-btn').disabled=true;
  try{
    if(authMode==='login'){ const {error}=await sb.auth.signInWithPassword({email,password}); if(error) throw error; }
    else { const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin}}); if(error) throw error;
      if(!data.session){ msg('#a-msg','Conta criada. Abra o e-mail de confirmação e depois volte aqui para entrar.',true); setAuthMode('login'); } }
  }catch(err){ msg('#a-msg',errText(err)); } finally{ $('#a-btn').disabled=false; }
};
$('#a-forgot').onclick=async()=>{ const email=$('#a-email').value.trim(); if(!email) return msg('#a-msg','Digite seu e-mail no campo acima.');
  const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin}); msg('#a-msg',error?errText(error):'Enviamos um link para criar uma senha nova.',!error); };


async function boot(){
  if(!S.user){ show('v-auth'); return; }
  const {data,error}=await sb.from('members').select('household_id, display_name, households(id,name,invite_code)').eq('user_id',S.user.id).limit(1);
  if(error){ show('v-auth'); msg('#a-msg',errText(error)); return; }
  if(!data.length){ show('v-onb'); return; }
  S.hh=data[0].households; show('v-app'); await loadAll(); render();
}

$('#o-create').onclick=async()=>{ const name=$('#o-name').value.trim(); if(!name) return msg('#o-msg','Digite seu nome.');
  const {error}=await sb.rpc('create_household',{p_name:$('#o-hh').value,p_display_name:name}); if(error) return msg('#o-msg',errText(error)); boot(); };
$('#o-join').onclick=async()=>{ const name=$('#o-name').value.trim(), code=$('#o-code').value.trim(); if(!name) return msg('#o-msg','Digite seu nome.'); if(!code) return msg('#o-msg','Digite o código de convite.');
  const {error}=await sb.rpc('join_household',{p_code:code,p_display_name:name}); if(error) return msg('#o-msg',errText(error)); boot(); };
$('#o-logout').onclick=()=>sb.auth.signOut();

/* ---------- dados ---------- */
async function loadAll(){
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
  const {data:rc}=await sb.from('transactions').select('amount,kind,category_id,occurred_on').eq('household_id',hh).eq('kind','despesa').gte('occurred_on',ymd(d14.getFullYear(),d14.getMonth()+1,d14.getDate())); S.recent=rc||[];
  const [cd,sh,wi]=await Promise.all([sb.from('cards').select('*').eq('household_id',hh).order('created_at'),sb.from('shopping_items').select('*').eq('household_id',hh).order('created_at'),sb.from('wishes').select('*').eq('household_id',hh).order('created_at')]);
  S.cards=cd.data||[]; S.shop=sh.data||[]; S.wishes=wi.data||[];
  const {data:lo}=await sb.from('loans').select('*').eq('household_id',hh).order('lent_on',{ascending:false}); S.loans=lo||[];
  const {data:hhd}=await sb.from('households').select('*').eq('id',hh).single(); if(hhd) S.hh=hhd;
  await loadMonth();
}
async function loadMonth(){
  const hh=S.hh.id;
  const h0=new Date(S.y,S.m-6,1); const histStart=ymd(h0.getFullYear(),h0.getMonth()+1,1);
  const [t,p,st,hi,cp]=await Promise.all([
    sb.from('transactions').select('*').eq('household_id',hh).gte('occurred_on',monthStart()).lt('occurred_on',nextMonthStart()).order('occurred_on',{ascending:false}).order('created_at',{ascending:false}),
    sb.from('transactions').select('id,bill_id').eq('household_id',hh).eq('bill_month',monthStart()).not('bill_id','is',null),
    sb.from('settlements').select('*').eq('household_id',hh).eq('month',monthStart()),
    sb.from('transactions').select('amount,kind,occurred_on,category_id,description,bill_id,card_id').eq('household_id',hh).gte('occurred_on',histStart).lt('occurred_on',nextMonthStart()),
    sb.from('card_payments').select('*').eq('household_id',hh).eq('month',monthStart()),
  ]);
  if(t.error) toast(errText(t.error));
  S.tx=t.data||[]; S.billPaid=new Map((p.data||[]).map(r=>[r.bill_id,r.id])); S.settles=st.data||[]; S.hist=hi.data||[]; S.cardPays=cp.data||[];
}
async function refresh(full){ if(full) await loadAll(); else await loadMonth(); render(); }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && S.hh && S.user) refresh(true); });

/* ---------- contas do mês ---------- */
function billForMonth(b){
  const [sy,sm]=b.start_month.split('-').map(Number); const idx=(S.y-sy)*12+(S.m-sm);
  if(idx<0) return null; if(b.kind==='parcelada' && idx>=b.installments) return null; if(!b.active && !S.billPaid.has(b.id)) return null;
  const day=Math.min(b.due_day,daysIn(S.y,S.m)); const due=ymd(S.y,S.m,day);
  const paid=S.billPaid.has(b.id); const t=todayStr();
  let status='pend'; if(paid) status='ok'; else if(due<t) status='late'; else { const diff=(new Date(due)-new Date(t))/864e5; if(diff<=5) status='soon'; }
  return { ...b, due, idx, paid, status, label: b.kind==='parcelada'?`parcela ${idx+1} de ${b.installments}`:'' };
}
const monthBills = () => S.bills.map(billForMonth).filter(Boolean).sort((a,b)=>a.due.localeCompare(b.due));

