/* Extras: presets, session gallery, slate naming, spot meter UI, focus pull, zoom ramp, bracket/burst, pinch zoom, wake lock. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o);
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const D={prefix:'CINECAM',scene:1,take:1,look:'off',burst:0,bracket:false,haptic:true,wake:true,spot:false,clean:false,pullA:.3,pullB:3,pullDur:3,zoomTo:3,zoomDur:3};
for(const k in D)if(!(k in S))S[k]=D[k];
const tg=(tab,k,label,o={})=>T({tab,k,label,type:'toggle',...o});
const sel=(tab,k,label,opts,o={})=>T({tab,k,label,type:'select',opts,...o});
const rg=(tab,k,label,min,max,step,fmt,o={})=>T({tab,k,label,type:'range',min,max,step,fmt,...o});
const btn=(tab,label,fn,o={})=>T({tab,label,type:'btn',fn,...o});

/* Monitor look (preview only, never recorded) */
const LOOKS={off:'',bw:'grayscale(1) contrast(1.1)',contrast:'contrast(1.35) saturate(1.2)',flat:'contrast(.8) saturate(.75) brightness(1.1)'};
CC.LOOKS=LOOKS;
const look=v=>$('#v').style.filter=LOOKS[v]||'';look(S.look);
$('#app').classList.toggle('clean',!!S.clean);

tg('ASSIST','spot','Spot meter at focus point');
sel('ASSIST','look','Monitor look (preview only)',[['off','Normal'],['bw','Black & white'],['contrast','High contrast'],['flat','Flat / low contrast']],{on:look});

/* Photo: burst + exposure bracket wrap the base still */
const base=CC.still;
CC.still=async()=>{
  const c=cam.caps.exposureCompensation;
  if(S.bracket&&c){
    const e0=cam.man.exposureCompensation||0;
    for(const d of [-1,0,1]){cam.set({exposureCompensation:clamp(e0+d,c.min,c.max)});await sleep(500);await base()}
    cam.set({exposureCompensation:e0});return;
  }
  for(let i=0;i<(+S.burst||1);i++){await base();await sleep(150)}
};
sel('CAPTURE','burst','Burst photos',[[0,'Single'],[3,'3 shots'],[5,'5 shots'],[10,'10 shots']]);
tg('CAPTURE','bracket','Exposure bracket (−1 / 0 / +1 EV)',{dis:()=>!cam.caps.exposureCompensation});

/* Slate: file names become PREFIX_S01_T03.mp4, take auto-increments */
T({tab:'SLATE',k:'prefix',label:'File prefix (A-Z, 0-9)',type:'text'});
rg('SLATE','scene','Scene',1,99,1,v=>v);rg('SLATE','take','Next take',1,99,1,v=>v);
btn('SLATE','Reset take to 1',()=>{S.take=1;CC.save();CC.sheet()});

/* Motion: real focus pull + zoom ramp, usable while recording */
let tok=0;
const ramp=(dur,fn)=>{const id=++tok,t0=performance.now();$('#sheet').hidden=true;
  const step=now=>{if(id!==tok)return;const p=Math.min(1,(now-t0)/(dur*1000));fn(p*p*(3-2*p));if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)};
rg('MOTION','pullA','Focus point A (m)',.1,5,.05,v=>(+v).toFixed(2));rg('MOTION','pullB','Focus point B (m)',.1,5,.05,v=>(+v).toFixed(2));
rg('MOTION','pullDur','Pull duration',1,10,.5,v=>v+' s');
btn('MOTION','Run focus pull A → B',()=>{
  const c=cam.caps.focusDistance;if(!c)return CC.toast('Manual focus not available on this camera');
  const lo=Math.max(c.min,.01),a=clamp(S.pullA,lo,c.max),b=clamp(S.pullB,lo,c.max);
  ramp(S.pullDur,e=>cam.set({focusMode:'manual',focusDistance:a*Math.pow(b/a,e)}));
});
rg('MOTION','zoomTo','Zoom ramp target',1,10,.1,v=>(+v).toFixed(1)+'×');rg('MOTION','zoomDur','Ramp duration',1,10,.5,v=>v+' s');
btn('MOTION','Run zoom ramp',()=>{
  const c=cam.caps.zoom;if(!c)return CC.toast('Zoom not available on this camera');
  const f=cam.st.zoom||1,t=clamp(S.zoomTo,c.min,c.max);ramp(S.zoomDur,e=>cam.set({zoom:f+(t-f)*e}));
});
btn('MOTION','Stop motion',()=>{tok++});

/* System */
let wl=null;
const lock=async()=>{try{if(S.wake&&navigator.wakeLock&&!wl){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>wl=null)}}catch(e){}};
CC.on('start',lock);document.addEventListener('visibilitychange',()=>{if(!document.hidden)lock()});
tg('SYSTEM','wake','Keep screen awake',{on:v=>v?lock():(wl&&wl.release())});
tg('SYSTEM','haptic','Vibrate on shutter');
tg('SYSTEM','clean','Clean monitor (hide parameter strip)',{on:v=>$('#app').classList.toggle('clean',v)});
$('#shut').addEventListener('click',()=>S.haptic&&navigator.vibrate&&navigator.vibrate(18));

/* Pause / resume recording */
$('#pause').addEventListener('click',()=>CC.rec.toggle());
CC.on('rec',()=>{const p=$('#pause');p.hidden=!CC.rec.on;p.textContent=CC.rec.paused?'▶':'❚❚'});

/* Pinch to zoom on the viewfinder */
const pts=new Map(),fr=$('#frame');let d0=0,z0=1;
const dist=()=>{const[a,b]=[...pts.values()];return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
fr.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);if(pts.size===2){d0=dist();z0=cam.man.zoom||cam.st.zoom||1}});
fr.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,e);const c=cam.caps.zoom;if(pts.size===2&&c&&d0)cam.set({zoom:clamp(z0*dist()/d0,c.min,c.max)})});
['pointerup','pointercancel','pointerleave'].forEach(t=>fr.addEventListener(t,e=>{pts.delete(e.pointerId);d0=0}));

/* Session gallery */
const items=[];
function thumb(){
  const g=$('#gal');if(!items.length)return;g.hidden=false;g.replaceChildren();
  if(items[0].blob.type.startsWith('image')){const i=h('img');i.src=items[0].url;g.append(i)}else g.textContent='▶';
}
CC.galleryAdd=(name,blob)=>{items.unshift({name,blob,url:URL.createObjectURL(blob)});while(items.length>24)URL.revokeObjectURL(items.pop().url);thumb()};
CC.on('saved',({name,blob})=>CC.galleryAdd(name,blob));
$('#gal').addEventListener('click',()=>{
  const g=h('div','gv'),hd=h('div','gh'),x=h('button','btn','Close'),grid=h('div','gg');
  x.onclick=()=>g.remove();hd.append(h('b','',`Session captures (${items.length})`),x);g.append(hd,grid);
  items.forEach(it=>{
    const c=h('div','gc'),vid=!it.blob.type.startsWith('image'),m=h(vid?'video':'img'),bs=h('div','prow'),s=h('button','btn','Save');
    m.src=it.url;if(vid){m.controls=true;m.playsInline=true}
    s.onclick=()=>CC.download(it.name,it.blob,1);bs.append(s);
    if(navigator.canShare){const sh=h('button','btn','Share');sh.onclick=()=>{const f=new File([it.blob],it.name,{type:it.blob.type});navigator.canShare({files:[f]})?navigator.share({files:[f]}).catch(()=>{}):CC.toast('Sharing not supported')};bs.append(sh)}
    c.append(m,h('small','',it.name),bs);grid.append(c);
  });
  document.body.append(g);
});

/* Presets: save / apply / export code / import code */
const PK='cinecam.presets',ld=()=>{try{return JSON.parse(localStorage.getItem(PK)||'[]')}catch(e){return[]}},sv=l=>{try{localStorage.setItem(PK,JSON.stringify(l))}catch(e){}};
const enc=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))),dec=s=>JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
async function apply(p){
  const r=S.res!=p.s.res||S.fps!=p.s.fps||S.dev!==p.s.dev;
  Object.assign(S,p.s);S.torch=false;CC.save();
  if(r)await cam.start();
  cam.man={};cam.set({exposureMode:'continuous',focusMode:'continuous',whiteBalanceMode:'continuous',exposureCompensation:0,...p.m});
  CC.frame();look(S.look);$('#app').classList.toggle('clean',!!S.clean);
  S.mic?CC.mic.start():CC.mic.stop();CC.mic.apply();CC.toast('Applied '+p.n);CC.sheet();
}
T({tab:'PRESETS',type:'custom',render:()=>{
  const box=h('div','pre'),name=h('input','txt'),code=h('textarea','txt'),top=h('div','prow');
  name.placeholder='Preset name';name.maxLength=24;code.placeholder='Paste a preset code to import';code.rows=2;
  const b=(l,fn)=>{const x=h('button','btn',l);x.onclick=fn;return x};
  top.append(name,b('Save',()=>{const s={...S};delete s.torch;delete s.take;const l=ld();l.push({n:name.value.trim()||'Look '+(l.length+1),s,m:{...cam.man}});sv(l);CC.toast('Saved');CC.sheet()}));box.append(top);
  ld().forEach((p,i)=>{const r=h('div','prow');r.append(h('span','pn',p.n),b('Apply',()=>apply(p)),
    b('Code',()=>{const c=enc(p);code.value=c;navigator.clipboard?navigator.clipboard.writeText(c).then(()=>CC.toast('Code copied'),()=>code.select()):code.select()}),
    b('✕',()=>{const l=ld();l.splice(i,1);sv(l);CC.sheet()}));box.append(r)});
  box.append(code,b('Import code',()=>{try{const p=dec(code.value);if(!p.s)throw 0;const l=ld();l.push({n:String(p.n||'Imported').slice(0,24),s:p.s,m:p.m||{}});sv(l);CC.sheet()}catch(e){CC.toast('Not a valid preset code')}}));
  return box;
}});
CC.tools.sort((a,b)=>(a.tab==='INFO')-(b.tab==='INFO'));
})();
