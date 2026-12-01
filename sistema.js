/* ---------- privacidade ---------- */
function setPrivacy(on){ document.documentElement.classList.toggle('privacy',on); try{ localStorage.setItem('privacy',on?'1':''); }catch{} const b=$('#h-eye'); if(b) b.innerHTML=eyeSvg(on); }
const eyeSvg=off=>off?'<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/></svg>':'<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
$('#h-settings').insertAdjacentHTML('beforebegin','<button class="textbtn" id="h-eye" aria-label="Esconder ou mostrar valores"></button>');
$('#h-eye').onclick=()=>setPrivacy(!document.documentElement.classList.contains('privacy'));
setPrivacy((()=>{ try{ return !!localStorage.getItem('privacy'); }catch{ return false; } })());

/* ---------- senha ao abrir ---------- */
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
/* ---------- botões das telas (entradas, eventos, segurança, planilha, reserva, desafios, a receber) ---------- */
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

/* ---------- avisos ---------- */
const VAPID='BBA_FjqKJh34n04Zj3p-aGzxVbNDlVJpSS7OgaOPN699bLcW0_nN6qjCzN51_d0r1DHSljJSQn5e6ztL9IQvGbQ';
const b64u=s=>{ const p='='.repeat((4-s.length%4)%4); const r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from([...r].map(c=>c.charCodeAt(0))); };
async function enablePush(){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)) return toast(/iPhone|iPad/.test(navigator.userAgent)?'No iPhone, adicione o app à tela de início e abra por lá':'Este navegador não recebe avisos');
  const perm=await Notification.requestPermission(); if(perm!=='granted') return toast('Os avisos foram bloqueados no celular');
  const reg=await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
  const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(VAPID)}); const j=sub.toJSON();
  const {error}=await sb.from('push_subs').upsert({user_id:S.user.id,household_id:S.hh.id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth},{onConflict:'endpoint'});
  if(error) return toast(errText(error));
  await sb.rpc('test_push'); toast('Avisos ligados neste celular');
}
function avisosHtml(){ const me=S.members.find(m=>m.user_id===S.user.id)||{};
  return `<section><h2>Avisos no celular</h2>
    <button class="btn sm sec" id="s-push">Ligar avisos neste celular</button>
    <label>Me avisar quando a outra lançar</label><div class="chips" id="s-notify">${[['todos','Tudo'],['combinado','Só acima do combinado'],['nada','Nada']].map(([k,l])=>`<button class="chip ${(me.notify||'todos')===k?'on':''}" data-n="${k}">${l}</button>`).join('')}</div><label>Lembrete às 21h se ninguém lançou nada no dia</label><div class="chips" id="s-remind"><button class="chip" data-r="1">Quero</button><button class="chip" data-r="0">Não precisa</button></div><label>Resumo da semana no domingo à noite</label><div class="chips" id="s-weekly"><button class="chip" data-w="1">Quero</button><button class="chip" data-w="0">Não precisa</button></div>
    <label for="s-big">Avisar antes de lançar gastos acima de (R$)</label><input id="s-big" inputmode="decimal" value="${moneyIn(bigLimit())}" placeholder="Ex.: 200,00">
    <label>Nosso momento da semana</label><button class="btn sm sec" id="s-moment" style="width:auto">${S.hh.week_day!=null?`${DOW[S.hh.week_day]}${S.hh.week_hour!=null?` às ${S.hh.week_hour}h`:''}, mudar`:'Escolher dia e horário'}</button>
    <label for="s-alert">Combinado: avisar a outra quando um gasto passar de (R$)</label><input id="s-alert" inputmode="decimal" placeholder="Ex.: 300,00" value="${moneyIn(S.hh.alert_over)}">
    <small class="muted">Contas e faturas vencendo também avisam, de manhã. No iPhone, os avisos só funcionam com o app adicionado à tela de início.</small></section>`; }
function bindAvisos(el){
  el.querySelector('#s-push').onclick=()=>enablePush().catch(e=>toast(errText(e)));
  el.querySelector('#s-notify').onclick=async e=>{ const b=e.target.closest('.chip'); if(!b) return; el.querySelectorAll('#s-notify .chip').forEach(x=>x.classList.toggle('on',x===b));
    const {error}=await sb.from('members').update({notify:b.dataset.n}).eq('household_id',S.hh.id).eq('user_id',S.user.id); if(error) toast(errText(error)); else { const me=S.members.find(m=>m.user_id===S.user.id); if(me) me.notify=b.dataset.n; } };
  el.querySelector('#s-alert').onchange=async e=>{ const v=e.target.value.trim()?parseMoney(e.target.value):null; if(v!==null&&!(v>0)) return toast('Digite um valor maior que zero');
    const {error}=await sb.from('households').update({alert_over:v}).eq('id',S.hh.id); if(error) return toast(errText(error)); S.hh.alert_over=v; toast('Combinado salvo'); };
}

/* ---------- nota fiscal ---------- */
function loadJsQR(){ return window.jsQR?Promise.resolve():new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; s.onload=res; s.onerror=()=>rej(new Error('Não consegui abrir o leitor')); document.head.appendChild(s); }); }
/* ---------- leitura de nota fiscal ---------- */
const hasBD=()=>'BarcodeDetector' in window;
let bdInst=null;
async function bd(){ if(bdInst) return bdInst; try{ const f=await BarcodeDetector.getSupportedFormats(); if(!f.includes('qr_code')) return null; bdInst=new BarcodeDetector({formats:['qr_code']}); return bdInst; }catch{ return null; } }
function jsqrFrom(src,w,h,crop){ const c=document.createElement('canvas'); const s=Math.min(1,900/Math.max(crop.w,crop.h)); c.width=Math.round(crop.w*s); c.height=Math.round(crop.h*s);
  const ctx=c.getContext('2d',{willReadFrequently:true}); ctx.drawImage(src,crop.x,crop.y,crop.w,crop.h,0,0,c.width,c.height); const img=ctx.getImageData(0,0,c.width,c.height);
  const r=jsQR(img.data,img.width,img.height,{inversionAttempts:'attemptBoth'}); return r?.data||null; }
async function decodeFrom(src,w,h){ const d=await bd(); if(d){ try{ const r=await d.detect(src); const hit=r.find(x=>/^https?:\/\//i.test(x.rawValue)); if(hit) return hit.rawValue; }catch{} }
  await loadJsQR(); const side=Math.min(w,h);
  const crops=[{x:(w-side)/2,y:(h-side)/2,w:side,h:side},{x:(w-side*.7)/2,y:(h-side*.7)/2,w:side*.7,h:side*.7},{x:0,y:0,w,h}];
  for(const c of crops){ const v=jsqrFrom(src,w,h,c); if(v&&/^https?:\/\//i.test(v)) return v; } return null; }
function scanNota(){
  let stream=null, stop=false, busy=false;
  const closeAll=()=>{ stop=true; stream?.getTracks().forEach(t=>t.stop()); };
  sheet(`<h3>Ler nota fiscal</h3><p class="muted" style="margin:0 0 10px">Aponte para o QR code da nota, a uns 15 cm, com boa luz.</p>
    <div class="qrbox"><video id="qr-v" playsinline muted></video><div class="aim"></div></div>
    <p id="qr-st" class="muted" style="font-size:14px;min-height:1.3em"></p>
    <div class="actions" style="flex-direction:column"><button class="btn sec" id="qr-photo">📷 Tirar foto da nota</button><button class="btn sec" id="qr-x">Lançar à mão</button></div>
    <input type="file" id="qr-f" accept="image/*" capture="environment" class="hidden">`,
  async(el,close)=>{ const q=x=>el.querySelector(x); const st=t=>{ const p=q('#qr-st'); if(p) p.textContent=t; };
    const done=pre=>{ closeAll(); close(); txForm(null,pre); };
    q('#qr-x').onclick=()=>done({});
    const bg=document.querySelector('.sheet-bg'); bg?.addEventListener('click',e=>{ if(e.target===bg) closeAll(); });
    const consult=async url=>{ if(busy) return; busy=true; stop=true; stream?.getTracks().forEach(t=>t.stop()); st('Nota encontrada. Consultando a SEFAZ…');
      const {data,error}=await sb.functions.invoke('nfce',{body:{url}});
      if(error||!data?.total){ let m='Não consegui ler o valor da nota.'; try{ const b=await error?.context?.json(); if(b?.error) m=b.error; }catch{}
        st(m+' Você pode lançar à mão.'); toast(m); busy=false; return; }
      const mk=S.cats.find(c=>c.kind==='despesa'&&/mercad/i.test(c.name));
      done({amount:data.total,description:data.store?data.store.slice(0,80):'',occurred_on:data.date||undefined,category_id:mk?.id||null}); };
    q('#qr-photo').onclick=()=>q('#qr-f').click();
    q('#qr-f').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; st('Procurando o QR code na foto…');
      try{ const bmp=await createImageBitmap(f); const v=await decodeFrom(bmp,bmp.width,bmp.height); if(v) return consult(v);
        st('Não achei o QR code na foto. Tente de novo mais perto, com a nota reta e sem reflexo.'); }catch{ st('Não consegui abrir a foto.'); } };
    try{ stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}}); }
    catch(e){ st('Não consegui abrir a câmera. Use "Tirar foto da nota" ou verifique a permissão.'); return; }
    const track=stream.getVideoTracks()[0]; try{ const cap=track.getCapabilities?.()||{}; if(cap.focusMode?.includes('continuous')) await track.applyConstraints({advanced:[{focusMode:'continuous'}]}); }catch{}
    const v=q('#qr-v'); v.srcObject=stream; try{ await v.play(); }catch{}
    st('Procurando o QR code…'); let tries=0;
    const loop=async()=>{ if(stop) return; if(v.videoWidth&&!busy){ tries++; const r=await decodeFrom(v,v.videoWidth,v.videoHeight); if(r) return consult(r);
        if(tries===24) st('Está difícil ler. Se a imagem estiver borrada, afaste um pouco ou use "Tirar foto da nota".'); }
      setTimeout(loop,220); };
    loop();
  });
}

/* ---------- atualizar o app sempre que abrir ---------- */
let appVer=null, verBusy=false;
async function checkVersion(){ if(verBusy) return; verBusy=true;
  try{ const r=await fetch('/version.txt?t='+Date.now(),{cache:'no-store'}); if(r.ok){ const v=(await r.text()).trim();
      if(appVer===null) appVer=v; else if(v&&v!==appVer){ if(!$('#sheet-root').innerHTML.trim()&&!$('#lock')){ location.reload(); return; } } } }catch(e){}
  verBusy=false; }
checkVersion();
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) checkVersion(); });
setInterval(()=>{ if(!document.hidden) checkVersion(); },5*60000);

/* ---------- uso sem internet ---------- */
if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
$('header').insertAdjacentHTML('afterend','<div id="offline" class="offline hidden" role="status">Sem internet. Mostrando os últimos dados salvos neste celular; para lançar, espere a conexão voltar.</div>');
function paintOnline(){ $('#offline').classList.toggle('hidden',navigator.onLine); }
paintOnline();
window.addEventListener('offline',paintOnline);
window.addEventListener('online',()=>{ paintOnline(); if(startedOffline) location.reload(); else if(S.hh&&S.user) refresh(true); });
