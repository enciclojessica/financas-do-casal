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
