/* ---------- leitura de nota fiscal: versão mais robusta ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
html,body{overflow-x:hidden}
.qrbox{position:relative;width:100%;max-width:420px;margin:0 auto;aspect-ratio:1;border-radius:16px;overflow:hidden;background:#000}
.qrbox video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.qrbox .aim{position:absolute;inset:14%;border:3px solid rgba(255,255,255,.85);border-radius:18px;box-shadow:0 0 0 999px rgba(0,0,0,.25)}
</style>`);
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
scanNota=function(){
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
};
