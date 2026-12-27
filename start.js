document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{ S.tab=b.dataset.tab; render(); window.scrollTo(0,0); });
$('#m-prev').onclick=()=>{ S.m--; if(S.m<1){S.m=12;S.y--;} refresh(); };
$('#m-next').onclick=()=>{ S.m++; if(S.m>12){S.m=1;S.y++;} refresh(); };
$('#h-settings').onclick=settings;
sb.auth.onAuthStateChange((ev,session)=>{
  if(ev==='PASSWORD_RECOVERY'){ setTimeout(async()=>{ const p=prompt('Nova senha (mínimo 8 caracteres):'); if(p&&p.length>=8){ const {error}=await sb.auth.updateUser({password:p}); toast(error?errText(error):'Senha alterada'); } },300); }
  if(ev==='SIGNED_OUT') try{ window.caches?.delete('aduas-dados'); }catch{}  // ao sair da conta, apaga os dados guardados no celular
  const u=session?.user||null;
  if(!S.booted || (u?.id)!==(S.user?.id)){ S.booted=true; S.user=u; setTimeout(boot,0); }
});

// centavos menores nos valores em destaque
new MutationObserver(()=>{ document.querySelectorAll('.hero .big,.today-card .n,.pair>div>b,.hero .flow b').forEach(el=>{ if(el.querySelector('.cents')) return; const t=el.firstChild; if(!t||t.nodeType!==3) return; const m=t.textContent.match(/,\d{2}$/); if(!m) return; const s=document.createElement('span'); s.className='cents'; s.textContent=m[0]; t.textContent=t.textContent.slice(0,-3); t.after(s); }); }).observe(document.querySelector('#main'),{childList:true,subtree:true});

// movimento: anima só quando muda de aba ou de mês (não a cada atualização dos dados)
let animAba, animMes, animT;
new MutationObserver(()=>{ const M=document.querySelector('#main'), mes=S.y*12+S.m; if(!M.children.length||(S.tab===animAba&&mes===animMes)) return;
  const lado=animMes===undefined||mes===animMes?'':mes>animMes?'dir':'esq'; animAba=S.tab; animMes=mes;
  M.classList.remove('anima','dir','esq'); void M.offsetWidth; M.classList.add('anima'); if(lado) M.classList.add(lado);
  clearTimeout(animT); animT=setTimeout(()=>M.classList.remove('anima','dir','esq'),1100); }).observe(document.querySelector('#main'),{childList:true});
