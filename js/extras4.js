/* Extras 4 (advanced): RGB parade, focus score meter, skin zebra, burn-in recording (timecode / slate / look / text),
   shot markers + sidecar CSV, grey-card white balance, shutter angle, headphone monitoring, dBFS peak meter,
   live preview fps, timecode display, pre-flight check. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o);
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const D={parade:false,fmeter:false,zebra2:false,z2lo:60,z2hi:75,burn:false,burnTC:true,burnSlate:true,burnLook:false,burnText:'',
  mkSide:true,angle:false,hp:false,hpVol:.8,dbm:true,fpsm:false,tc:false};
for(const k in D)if(!(k in S))S[k]=D[k];
S.hp=false; /* never start with monitoring on: speakers would feed back */
const tg=(tab,k,label,o={})=>T({tab,k,label,type:'toggle',...o});
const rg=(tab,k,label,min,max,step,fmt,o={})=>T({tab,k,label,type:'range',min,max,step,fmt,...o});
const btn=(tab,label,fn,o={})=>T({tab,label,type:'btn',fn,...o});

const p2=n=>String(Math.floor(n)).padStart(2,'0');
const fpsNow=()=>cam.st.frameRate||+S.fps||30;
const tcOf=(sec,fps)=>{const f=Math.round(fps)||30,t=Math.floor(sec);return`${p2(t/3600)}:${p2(t/60%60)}:${p2(t%60)}:${p2(Math.min(f-1,(sec-t)*f))}`};
const tod=()=>{const d=new Date();return d.getHours()*3600+d.getMinutes()*60+d.getSeconds()+d.getMilliseconds()/1000};
const recSec=()=>CC.rec.on?((CC.rec.paused?CC.rec.pa:performance.now())-CC.rec.t0)/1000:0;
const chip=id=>{const e=h('span');e.id=id;$('#bat').before(e);return e};
const tcEl=chip('tcc'),fpsEl=chip('fpsm'),dbEl=chip('dbm');
const V=$('#v');

/* ── ASSIST: RGB parade, focus score meter, skin zebra ── */
tg('ASSIST','parade','RGB parade');
tg('ASSIST','fmeter','Focus score meter (peak hold, tap to reset)');
tg('ASSIST','zebra2','Skin zebra (second band, orange)');
rg('ASSIST','z2lo','Skin zebra from',40,90,1,v=>v+'%');rg('ASSIST','z2hi','Skin zebra to',45,95,1,v=>v+'%');

const pc=h('canvas');pc.id='parade';pc.width=288;pc.height=96;pc.hidden=true;$('#mon').append(pc);
const ps=h('canvas');ps.width=96;ps.height=54;
const px=ps.getContext('2d',{willReadFrequently:true}),pg=pc.getContext('2d'),pimg=pg.createImageData(288,96),acc=new Uint16Array(288*96);
function parade(){
  px.drawImage(V,0,0,96,54);const d=px.getImageData(0,0,96,54).data,o=pimg.data;acc.fill(0);
  for(let y=0;y<54;y++)for(let x=0;x<96;x++){const k=(y*96+x)*4;for(let c=0;c<3;c++)acc[(95-(d[k+c]*95/255|0))*288+c*96+x]++}
  for(let i=0;i<acc.length;i++){const a=acc[i],c=(i%288)/96|0,j=i*4,b=a?Math.min(255,90+a*40):0;
    o[j]=c===0?b:b*.22;o[j+1]=c===1?b:b*.22;o[j+2]=c===2?b:b*.22;o[j+3]=a?255:160}
  pg.putImageData(pimg,0,0);pg.fillStyle='#fff3';[24,48,72].forEach(y=>pg.fillRect(0,y,288,1));pg.fillRect(96,0,1,96);pg.fillRect(192,0,1,96);
}

const fm=h('div');fm.id='fmeter';fm.hidden=true;const fmT=h('span'),fmB=h('b'),fmI=h('i');fmI.append(fmB);fm.append(fmT,fmI);$('#frame').append(fm);
const fs=h('canvas');fs.width=fs.height=96;const fx=fs.getContext('2d',{willReadFrequently:true}),FL=new Float32Array(96*96);
let fS=0,fPeak=0;
function fscore(){
  const vw=V.videoWidth,vh=V.videoHeight,sw=Math.min(vw,vh)/5,x0=clamp(CC.focus.x*vw-sw/2,0,vw-sw),y0=clamp(CC.focus.y*vh-sw/2,0,vh-sw);
  fx.drawImage(V,x0,y0,sw,sw,0,0,96,96);const d=fx.getImageData(0,0,96,96).data;let m=0,e=0;
  for(let i=0;i<FL.length;i++){FL[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;m+=FL[i]}m/=FL.length;
  for(let y=1;y<95;y++)for(let x=1;x<95;x++){const i=y*96+x,l=4*FL[i]-FL[i-1]-FL[i+1]-FL[i-96]-FL[i+96];e+=l*l}
  return e/(94*94)/Math.max(16,m)*10; /* Laplacian energy, normalised for brightness */
}
$('#frame').addEventListener('pointerdown',()=>{fPeak=0;fS=0});
CC.on('start',()=>{fPeak=0;fS=0});

setInterval(()=>{
  pc.hidden=!S.parade;fm.hidden=!S.fmeter;
  if(!V.videoWidth)return;
  if(S.parade)parade();
  if(S.fmeter){
    fS=fS?fS*.6+fscore()*.4:fscore();fPeak=Math.max(fPeak,fS);const r=fPeak?fS/fPeak:0;
    fmT.textContent=`FOCUS ${Math.round(fS)} · PEAK ${Math.round(fPeak)}`;fmB.style.transform=`scaleX(${r})`;fm.classList.toggle('hit',r>.95&&fPeak>5);
  }
},150);

/* ── PRO: shutter angle, grey-card white balance ── */
tg('PRO','angle','Show shutter as angle (180° = 1 / 2×fps)');
const pick=()=>{ /* average RGB of a small patch at the focus point */
  const vw=V.videoWidth,vh=V.videoHeight,sw=Math.min(vw,vh)/8,x0=clamp(CC.focus.x*vw-sw/2,0,vw-sw),y0=clamp(CC.focus.y*vh-sw/2,0,vh-sw);
  fx.drawImage(V,x0,y0,sw,sw,0,0,24,24);const d=fx.getImageData(0,0,24,24).data,a=[0,0,0];
  for(let i=0;i<d.length;i+=4){a[0]+=d[i];a[1]+=d[i+1];a[2]+=d[i+2]}return a.map(x=>x/(d.length/4));
};
let wbBusy=false;
btn('PRO','Grey card WB (aim focus point at grey/white)',async()=>{
  const c=cam.caps.colorTemperature;if(!c)return CC.toast('Manual white balance not available on this camera');
  if(wbBusy||!V.videoWidth)return;$('#sheet').hidden=true;
  const g=pick(),l=(g[0]+g[1]+g[2])/3;if(l<35||l>245)return CC.toast(l<35?'Card too dark · add light or raise exposure':'Card is clipping · lower exposure');
  wbBusy=true;CC.toast('Measuring white balance…',9000);
  let lo=c.min,hi=c.max,K=0;
  for(let i=0;i<9;i++){
    K=Math.round((lo+hi)/2);cam.set({whiteBalanceMode:'manual',colorTemperature:K});await sleep(450);
    const[r,,b]=pick();if(Math.abs(r-b)<1.5)break;if(r>b)hi=K;else lo=K; /* warm image → set a lower Kelvin */
  }
  wbBusy=false;CC.toast('White balance set · '+K+' K');
},{dis:()=>!cam.caps.colorTemperature});

/* ── BURN-IN: render timecode / slate / look / text into the recording ── */
let bc=null,bx=null,bst=null,brun=false;
/* Shared processing pipeline. Modules add: CC.recNeed (should the recording be processed?), CC.recSrc (graded source),
   CC.recLayers (draw on top: slate etc.). One canvas stream is reused by every recorder, including pre-record ones. */
CC.recNeed=[()=>S.burn,()=>+S.fps===24&&Math.round(cam.st.frameRate||24)>25];CC.recLayers=[]; /* 24 fps chosen but camera gives 30: the pipeline outputs true 24p */
CC.slateText=()=>`${S.prefix||'CINECAM'} S${p2(S.scene||1)} T${p2(S.take||1)}`;
const need=()=>CC.recNeed.some(f=>f());
CC.recTrack=()=>{
  if(!need()||!V.videoWidth||!HTMLCanvasElement.prototype.captureStream)return null;
  const live=brun&&bst&&bst.getVideoTracks()[0].readyState==='live';
  if(live&&bc.width===V.videoWidth&&bc.height===V.videoHeight)return bst.getVideoTracks()[0];
  if(brun)endBurn();
  bc=h('canvas');bc.width=V.videoWidth;bc.height=V.videoHeight;bx=bc.getContext('2d');
  const fps=Math.min(fpsNow(),+S.fps||30);
  const draw=()=>{
    const W=bc.width,H=bc.height,u=Math.max(.5,H/1080);
    bx.filter=(S.burn&&S.burnLook&&CC.LOOKS&&CC.LOOKS[S.look])||'none';bx.drawImage((CC.recSrc&&CC.recSrc())||V,0,0,W,H);bx.filter='none';
    CC.recLayers.forEach(f=>f(bx,W,H,u));
    if(!S.burn)return;
    const L=[];if(S.burnTC)L.push(`TC ${tcOf(tod(),fps)}   REC ${tcOf(recSec(),fps)}`);if(S.burnSlate)L.push(CC.slateText()+'   '+(d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)(new Date()));if(S.burnText)L.push(S.burnText);
    if(!L.length)return;
    const fz=Math.round(28*u),pad=Math.round(10*u),lh=Math.round(fz*1.3);bx.font=`600 ${fz}px ui-monospace,Menlo,monospace`;bx.textBaseline='top';
    const w=Math.max(...L.map(s=>bx.measureText(s).width))+pad*2,hh=lh*(L.length-1)+fz+pad*2,x=Math.round(24*u),y=H-hh-Math.round(24*u);
    bx.fillStyle='rgba(0,0,0,.55)';bx.fillRect(x,y,w,hh);bx.fillStyle='#fff';L.forEach((s,i)=>bx.fillText(s,x+pad,y+pad+i*lh));
  };
  brun=true;const b0=performance.now(),loop=()=>{if(!brun)return;if(!CC.rec.on&&!(CC.preroll&&CC.preroll.armed)&&performance.now()-b0>3000){endBurn();return}draw();V.requestVideoFrameCallback?V.requestVideoFrameCallback(loop):requestAnimationFrame(loop)};loop();
  bst=bc.captureStream(fps);return bst.getVideoTracks()[0];
};
const endBurn=()=>{if(!brun)return;brun=false;const s=bst;setTimeout(()=>s&&s.getTracks().forEach(t=>t.stop()),1500)};
CC.on('recfail',()=>{if(!(CC.preroll&&CC.preroll.armed))endBurn()});
CC.endPipe=endBurn;
tg('BURN-IN','burn','Burn overlays into the recording (heavier at 4K)');
tg('BURN-IN','burnTC','Timecode (time of day + record run)');
tg('BURN-IN','burnSlate','Slate (prefix, scene, take, date)');
tg('BURN-IN','burnLook','Record with the monitor look');
T({tab:'BURN-IN',type:'custom',render:()=>{
  const r=h('label','row'),i=h('input','txt');i.type='text';i.maxLength=40;i.placeholder='e.g. Camera A · Director name';i.value=S.burnText;
  i.oninput=()=>{S.burnText=i.value.slice(0,40);CC.save()};r.append(h('span','','Custom text'),i);return r}});
T({tab:'BURN-IN',type:'custom',render:()=>{const d=h('div','info');d.append(h('p','','Off by default, so recordings stay a clean feed. When on, the video is redrawn through a canvas, so use 1080p on older phones. Front-camera mirroring is not burned in.'));return d}});

/* ── Shot markers during recording (◆ button or K key) + sidecar CSV ── */
const mk=h('button','pill','◆ MARK');mk.id='mark';mk.hidden=true;mk.setAttribute('aria-label','Add marker');$('#pause').after(mk);
let marks=[],pend=null,was=false;
const addMark=()=>{if(!CC.rec.on)return;const t=recSec();marks.push([t,tcOf(tod(),fpsNow())]);CC.toast(`Marker ${marks.length} · ${tcOf(t,fpsNow())}`,1200);navigator.vibrate&&navigator.vibrate(12)};
mk.addEventListener('click',addMark);
CC.on('rec',()=>{mk.hidden=!CC.rec.on;if(CC.rec.on&&!was)marks=[];if(!CC.rec.on&&was){pend=marks;marks=[]}was=CC.rec.on});
CC.on('saved',({name,blob})=>{
  if(blob.type.startsWith('image')||!pend)return;const m=pend,f=fpsNow();pend=null;if(!m.length)return;
  try{const all=JSON.parse(localStorage.getItem('cinecam.markers')||'{}');all[name]=m;localStorage.setItem('cinecam.markers',JSON.stringify(all))}catch(e){}
  CC.toast(`${m.length} marker${m.length>1?'s':''} saved with ${name}`);
  if(S.mkSide){const csv='Marker,Clip timecode,Seconds,Time of day\n'+m.map(([t,d],i)=>`${i+1},${tcOf(t,f)},${t.toFixed(2)},${d}`).join('\n');
    setTimeout(()=>CC.download(name.replace(/\.\w+$/,'')+'_markers.csv',new Blob([csv],{type:'text/csv'}),1),800)}
});
tg('CAPTURE','mkSide','Save markers as a CSV next to each clip');

/* ── AUDIO: headphone monitoring + dBFS peak meter ── */
let hpG=null,hpCtx=null;
const hpApply=()=>{const m=CC.mic;
  if(hpG&&(!S.hp||!m.on||hpCtx!==m.ctx)){try{hpG.disconnect()}catch(e){}hpG=null}
  if(S.hp&&m.on&&m.cp&&!hpG){hpCtx=m.ctx;hpG=m.ctx.createGain();m.cp.connect(hpG);hpG.connect(m.ctx.destination)}
  if(hpG)hpG.gain.value=S.hpVol};
CC.on('mic',hpApply);
tg('AUDIO','hp','Headphone monitoring (headphones only, speakers feed back)',{on:v=>{if(v&&!CC.mic.on){S.mic=true;CC.save();CC.mic.start()}hpApply()}});
rg('AUDIO','hpVol','Monitor volume',0,1,.05,v=>Math.round(v*100)+'%',{on:hpApply});
tg('AUDIO','dbm','Peak level in dBFS (2 s hold)');
let pk=-90,pkT=0;
setInterval(()=>{
  if(!S.dbm||!CC.mic.on){dbEl.textContent='';return}
  const p=CC.mic.peak(),n=performance.now();if(p>pk||n-pkT>2000){pk=p;pkT=n}
  dbEl.textContent=(pk<=-60?'−∞':Math.round(pk))+' dBFS';dbEl.style.color=pk>-1?'var(--rec)':pk>-6?'var(--acc)':'';
},100);

/* ── SYSTEM: live preview fps, timecode display ── */
tg('SYSTEM','fpsm','Show live preview fps (red = dropping frames)');
tg('SYSTEM','tc','Show time-of-day timecode');
let fc=0,ft=performance.now();
if(V.requestVideoFrameCallback){const cb=()=>{fc++;V.requestVideoFrameCallback(cb)};V.requestVideoFrameCallback(cb)}
setInterval(()=>{
  const n=performance.now(),m=fc*1000/(n-ft);fc=0;ft=n;
  if(!S.fpsm||!V.requestVideoFrameCallback||!cam.track){fpsEl.textContent='';return}
  fpsEl.textContent=`LIVE ${m.toFixed(1)} fps`;fpsEl.style.color=m<fpsNow()*.9?'var(--rec)':'';
},1000);
setInterval(()=>{tcEl.textContent=S.tc?'TC '+tcOf(tod(),fpsNow()):''},1000/12);

/* ── Keys: K = marker ── */
addEventListener('keydown',e=>{
  if(!$('#sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||(e.target.closest&&e.target.closest('input,textarea,select')))return;
  if(e.code==='KeyK')addMark();
});

/* ── CHECK: pre-flight before a take ── */
let diskFree=null;const du=async()=>{const u=CC.disk&&CC.disk.ok&&await CC.disk.usage();diskFree=u?u.free:null};CC.on('disk',du);setInterval(du,15000);
let bat=null;if(navigator.getBattery)navigator.getBattery().then(b=>bat=b).catch(()=>{});
T({tab:'CHECK',type:'custom',render:()=>{
  const d=h('div','info'),s=cam.st,c=cam.caps,L=(ok,t)=>d.append(h('div',ok?'ok':'no',(ok?'✓ ':'! ')+t));
  if(!cam.track){L(false,'Camera not running');return d}
  const [rw]={'720':[1280],'1080':[1920],'4k':[3840]}[S.res]||[1920];
  L(s.width>=rw,`Resolution ${s.width}×${s.height}`+(s.width<rw?` (asked for ${S.res==='4k'?'4K':S.res+'p'}, camera gave less)`:''));
  L(Math.round(s.frameRate||0)>=+S.fps,`Frame rate ${Math.round(s.frameRate||0)} fps`+(Math.round(s.frameRate||0)<+S.fps?` (asked for ${S.fps})`:''));
  L(CC.mic.on,CC.mic.on?'Microphone on':'Microphone off · video will have no sound');
  if(bat)L(bat.charging||bat.level>.3,`Battery ${Math.round(bat.level*100)}%`+(bat.charging?' · charging':''));
  const br=CC.bitrate(),mbm=br/8*60,mem=navigator.deviceMemory;
  if(CC.disk&&CC.disk.ok&&diskFree!=null){const mins=Math.floor(diskFree/1e6/mbm);L(mins>=10,`Storage: ${(diskFree/1e9).toFixed(1)} GB free · about ${mins} min at ${br} Mbps (recording goes to storage, not memory)`)}
  else if(mem){const mins=Math.floor(mem*1024*.25/mbm);L(mins>=10||+S.autoStop>0,`Memory allows about ${mins} min at ${br} Mbps`+(+S.autoStop?` · auto-stop ${S.autoStop/60>=1?S.autoStop/60+' min':S.autoStop+' s'}`:''))}
  else L(true,`About ${Math.round(mbm)} MB per minute at ${br} Mbps`);
  if(CC.clip)L(CC.clip[0]<=2,`Highlights clipping ${CC.clip[0].toFixed(1)}%`);
  L(!!(c.iso||c.exposureTime),c.iso||c.exposureTime?'Manual exposure available':'Exposure is automatic only on this camera');
  L(cam.man.exposureMode==='manual',cam.man.exposureMode==='manual'?'Exposure locked':'Exposure on auto · may shift during the take');
  L(cam.man.whiteBalanceMode==='manual'||!c.colorTemperature,cam.man.whiteBalanceMode==='manual'?'White balance locked':c.colorTemperature?'White balance on auto · may shift during the take':'White balance automatic only');
  if(S.burn)L(true,'Burn-in is on · overlays will be recorded');
  const b=h('button','btn','Refresh');b.style.marginTop='12px';b.onclick=()=>CC.sheet();d.append(b);
  return d;
}});

T({tab:'SYSTEM',type:'custom',render:()=>{const d=h('div','info');d.append(h('div','','More keys: K add marker while recording'));return d}});
CC.tools.sort((a,b)=>(a.tab==='INFO')-(b.tab==='INFO'));
})();
