/* A Duas: utilitários, estado e entrada. */
// Sem internet ao abrir, o login guardado pode estar vencido, e renová-lo exige rede: a biblioteca seguraria cada consulta
// por até 30 s. Nesse caso (e só nele) ela enxerga o login como válido, apenas na memória, e o app lê os dados guardados
// no celular. Nada muda no que fica gravado; quando a internet volta, o app recarrega (sistema.js) e renova o login.
const AUTH_KEY='sb-zagvmuqoqqpqzznzchxp-auth-token', startedOffline=!navigator.onLine;
const offlineAuthStorage={
  getItem(k){ const v=localStorage.getItem(k); if(k!==AUTH_KEY||!v) return v;
    try{ const s=JSON.parse(v); if(s.expires_at&&s.expires_at*1000<Date.now()+120000){ s.expires_at=Math.floor(Date.now()/1000)+3600; return JSON.stringify(s); } }catch{} return v; },
  setItem(k,v){ if(k===AUTH_KEY){ try{ const s=JSON.parse(v), real=JSON.parse(localStorage.getItem(k)||'null'); if(real&&real.access_token===s.access_token){ s.expires_at=real.expires_at; v=JSON.stringify(s); } }catch{} } localStorage.setItem(k,v); },
  removeItem(k){ localStorage.removeItem(k); },
};
const sb = (()=>{ let useOffline=false; try{ useOffline=startedOffline&&!!localStorage.getItem(AUTH_KEY); }catch{}
  return useOffline?supabase.createClient('https://zagvmuqoqqpqzznzchxp.supabase.co', 'sb_publishable__y8AE_uUvIXmTtOsZuiX4w_6QBJKbp5',{auth:{storage:offlineAuthStorage}})
    :supabase.createClient('https://zagvmuqoqqpqzznzchxp.supabase.co', 'sb_publishable__y8AE_uUvIXmTtOsZuiX4w_6QBJKbp5'); })();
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
const S = { user:null, hh:null, members:[], cats:[], bills:[], goals:[], entries:[], tx:[], billPaid:new Map(), tab:'inicio', y:0, m:0, txFilter:'todos', avatars:{}, hidden:[], settles:[], recent:[], hist:[], loans:[], cards:[], cardPays:[], shop:[], wishes:[], invests:[],
  incomes:[], events:[], evSpent:new Map(), challenges:[], chTx:{}, recv:[], prevSobra:null, ccount:new Map(), checkins:[], lanDays:[], debts:[], shopUrls:{}, cardAhead:[], loanPays:[], ctr:null };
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
function errText(e){ const m=e?.message||String(e); if(/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.'; if(/Email not confirmed/i.test(m)) return 'Falta confirmar o e-mail. Abra o link que enviamos e depois entre.'; if(/already registered/i.test(m)) return 'Este e-mail já tem conta. Use Entrar.'; if(!navigator.onLine||/Failed to fetch|NetworkError|Load failed|Network request failed/i.test(m)) return 'Sem internet. Tente de novo quando a conexão voltar.'; return m; }
/* ---------- utilitários compartilhados ---------- */
const cardById = id => S.cards.find(c=>c.id===id);
function addMonths(y,m,k){ const d=new Date(y,m-1+k,1); return [d.getFullYear(),d.getMonth()+1]; }
const DAY=864e5;
const curMonthIdx=()=>{ const n=new Date(); return (S.y-n.getFullYear())*12+(S.m-n.getMonth()-1); };
const ls=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch{ return null; } };
const nrm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const isMoney=t=>t.wallet!=='va'&&t.wallet!=='vr';
const isCur=()=>{ const n=new Date(); return S.y===n.getFullYear()&&S.m===n.getMonth()+1; };
const DOW=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const isoD=d=>ymd(d.getFullYear(),d.getMonth()+1,d.getDate());
const weekStart=(d=new Date())=>{ const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()); x.setDate(x.getDate()-((x.getDay()+6)%7)); return isoD(x); };

/* ---------- entrada ---------- */
let authMode='login';
function setAuthMode(m){ authMode=m; $('#t-login').classList.toggle('on',m==='login'); $('#t-signup').classList.toggle('on',m==='signup'); $('#a-btn').textContent=m==='login'?'Entrar':'Criar conta'; $('#a-pass').autocomplete=m==='login'?'current-password':'new-password'; if(m==='signup') $('#a-pass').minLength=8; else $('#a-pass').removeAttribute('minlength'); msg('#a-msg',''); }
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
  await enterApp();
  if(S.user) showLock();
  try{ const u=new URL(location.href); if(u.searchParams.has('lancar')&&S.hh){ history.replaceState(null,'','/'); if(!$('#lock')) txForm(null,{quick:true}); else { const iv=setInterval(()=>{ if(!$('#lock')){ clearInterval(iv); txForm(null,{quick:true}); } },400); } } }catch(e){}
}
async function enterApp(){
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
