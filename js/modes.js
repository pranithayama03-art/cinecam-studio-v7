/* Modes (v9): SLOW MOTION, TIMELAPSE and dual camera (picture-in-picture).
   Slow motion: records at the highest frame rate the browser offers (60 / 120), then plays the take back 2× / 4× slower into a
   new file at about 30 fps, so every captured frame is kept (no fake in-between frames). Sound is not kept in the slow file.
   Timelapse: takes a frame every few seconds (with the active look), stores them on disk, then builds a 30 fps video.
   Dual camera: opens the second camera if the phone allows two at once and puts it in a corner of the preview and the file. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o),V=$('#v');
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const tr=(a,b)=>S.lang!=='en'?a:b,sleep=ms=>new Promise(r=>setTimeout(r,ms)),pct=v=>Math.round(v*100)+'%';
const D={lapseInt:2,lapseRes:'1080',slowKeep:true,pip:false,pipPos:'tr',pipSize:.3,fpsNormal:30};for(const k in D)if(!(k in S))S[k]=D[k];
const pool=h('div');pool.id='mpool';document.body.append(pool);
const ext=t=>t.includes('mp4')?'mp4':'webm';

/* ── extra mode buttons (app.js listens on the whole strip) ── */
[['slow','SLOW'],['lapse','LAPSE']].forEach(([m,t])=>{const b=h('button','',t);b.dataset.m=m;$('#modes').append(b)});
let lastMode=S.mode;
const fpsMax=()=>(cam.caps&&cam.caps.frameRate&&cam.caps.frameRate.max)||30;
function enterSlow(){
  const mf=fpsMax(),want=mf>=119?120:mf>=59?60:mf>=49?50:30;
  if(+S.fps!==want){if(lastMode!=='slow')S.fpsNormal=+S.fps;S.fps=want;CC.save();cam.start()}
  CC.toast(want>=50?tr(`స్లో మోషన్: ${want} fps లో రికార్డ్ చేసి, ${want>=110?4:2}× నెమ్మదిగా ఉన్న వీడియో కూడా ఇస్తుంది.`,`Slow motion: records at ${want} fps and also saves a ${want>=110?4:2}× slower video.`)
    :tr('ఈ ఫోన్ బ్రౌజర్‌కి 60 fps ఇవ్వడం లేదు, అందుకే స్లో మోషన్ ఆగి ఆగి కనిపిస్తుంది (30 fps → 2× స్లో).','This phone does not give 60 fps to the browser, so slow motion will look choppy (30 fps → 2× slower).'),5000);
}
CC.on('mode',m=>{
  if(m==='slow')enterSlow();
  else if(lastMode==='slow'&&+S.fpsNormal&&+S.fps!==+S.fpsNormal){S.fps=+S.fpsNormal;CC.save();cam.start()}
  if(m==='lapse')CC.toast(tr(`టైమ్-లాప్స్: ప్రతి ${S.lapseInt} సెకన్లకు ఒక frame. ఫోన్‌ని కదలకుండా పెట్టండి (ట్రైపాడ్). ఆపినప్పుడు వీడియో తయారవుతుంది.`,`Timelapse: one frame every ${S.lapseInt} s. Keep the phone still (tripod). The video is made when you stop.`),5000);
  lastMode=m;
});

/* ══════════ slow motion ══════════ */
const jobs=[];let working=false;
CC.onRecorded=(blob,o)=>{
  if(o.mode!=='slow')return false;
  const fps=o.fps||30,factor=fps>=110?4:2,name=CC.vname(ext(blob.type||o.type));
  if(S.slowKeep)CC.download(name,blob);
  jobs.push({blob,factor,name:name.replace(/\.(\w+)$/,'_SLOWMO.$1'),fps});run();return true;
};
async function run(){if(working)return;working=true;while(jobs.length){const j=jobs.shift();try{await slow(j)}catch(e){CC.toast(tr('స్లో మోషన్ ఫైల్ తయారు కాలేదు: ','Could not make the slow motion file: ')+(e.message||e),5000)}}working=false}
async function slow({blob,factor,name,fps}){
  const v=h('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=URL.createObjectURL(blob);pool.append(v);
  try{
    await new Promise(r=>{v.onloadedmetadata=r;v.onerror=r;setTimeout(r,8000)});if(!v.videoWidth)throw new Error('cannot read the take');
    const W=v.videoWidth,H=v.videoHeight,c=h('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),tk=c.captureStream(0).getVideoTracks()[0];
    const mt=CC.rec.mime(),r=new MediaRecorder(new MediaStream([tk]),{...(mt&&{mimeType:mt}),videoBitsPerSecond:CC.bitrate()*1e6,videoKeyFrameIntervalDuration:1000}),ch=[];
    r.ondataavailable=e=>{if(e.data.size)ch.push(e.data)};const stopped=new Promise(res=>r.onstop=res);
    const draw=()=>{g.drawImage(v,0,0,W,H);tk.requestFrame()};
    v.playbackRate=1/factor;r.start(1000);
    const ended=new Promise(res=>{v.onended=res});
    await v.play();
    let alive=true;if(v.requestVideoFrameCallback){const cb=()=>{if(!alive)return;draw();v.requestVideoFrameCallback(cb)};v.requestVideoFrameCallback(cb)}else{const cb=()=>{if(!alive)return;draw();requestAnimationFrame(cb)};requestAnimationFrame(cb)}
    const prog=setInterval(()=>{const d=isFinite(v.duration)?v.duration:0;CC.toast(tr('స్లో మోషన్ ఫైల్ తయారవుతోంది… ','Making the slow motion file… ')+(d?Math.round(v.currentTime/d*100)+'%':''),1500)},1000);
    const lim=isFinite(v.duration)&&v.duration>0?v.duration*factor*1000+15000:30*60e3;
    await Promise.race([ended,sleep(lim)]);alive=false;clearInterval(prog);draw();await sleep(250);r.stop();await stopped;
    const out=new Blob(ch,{type:(r.mimeType||mt||'video/webm').split(';')[0]});
    CC.download(name,out,true);CC.galleryAdd&&CC.galleryAdd(name,out);
    CC.toast(tr(`స్లో మోషన్ సిద్ధం: ${name}`,`Slow motion ready: ${name}`),4000);
  }finally{URL.revokeObjectURL(v.src);v.remove()}
}
CC.slowmo={get busy(){return working||jobs.length>0}};

/* ══════════ timelapse ══════════ */
const L={on:false,n:0,idx:[],off:0,mem:[],disk:null,timer:0,t0:0,c:document.createElement('canvas'),q:Promise.resolve(),rendering:false,pend:0};
function lapseSource(){
  /* the look, at full quality, when it is active and recorded; otherwise the camera picture */
  if(CC.grade&&CC.grade.active()&&S.gradeRec&&CC.grade.frameFull)return CC.grade.frameFull()||V;return V;
}
function capture(){
  if(!L.on||!V.videoWidth)return;
  const src=lapseSource(),sw=src.videoWidth||src.width,sh=src.videoHeight||src.height,cap=S.lapseRes==='4k'?3840:1920,s=Math.min(1,cap/Math.max(sw,sh));
  const W=Math.round(sw*s/2)*2,H=Math.round(sh*s/2)*2;if(L.c.width!==W||L.c.height!==H){L.c.width=W;L.c.height=H}
  L.c.getContext('2d').drawImage(src,0,0,W,H);L.pend++;
  L.c.toBlob(b=>{L.pend--;if(!b||!L.on&&!L.closing)return;const k=L.n++;
    if(L.disk&&!L.diskFail){const off=L.off;L.off+=b.size;L.idx[k]={off,len:b.size};L.q=L.q.then(()=>L.disk.write(b)).catch(()=>{L.diskFail=true})}
    else{L.mem[k]=b;L.idx[k]={mem:true}}
  },'image/jpeg',.9);
}
async function lapseStart(){
  if(L.on||L.rendering)return;Object.assign(L,{on:true,closing:false,n:0,idx:[],off:0,mem:[],diskFail:false,t0:performance.now(),q:Promise.resolve()});
  L.disk=CC.disk&&CC.disk.ok?CC.disk.writer('lapse'):null;capture();L.timer=setInterval(capture,Math.max(.5,+S.lapseInt||2)*1000);
  CC.emit('lapse');CC.ui&&CC.ui();
}
async function lapseStop(){
  if(!L.on)return;clearInterval(L.timer);L.closing=true;L.on=false;CC.emit('lapse');CC.ui&&CC.ui();
  for(let i=0;i<50&&L.pend>0;i++)await sleep(100); /* frames still being encoded */
  await L.q.catch(()=>{});L.closing=false;let file=null;
  if(L.disk){try{await L.disk.close();file=await L.disk.file()}catch(e){file=null}}
  const N=L.n;if(N<2){CC.toast(tr('టైమ్-లాప్స్‌కి కనీసం 2 frames కావాలి.','A timelapse needs at least 2 frames.'));if(L.disk)L.disk.remove();return}
  L.rendering=true;
  try{
    const get=i=>L.idx[i].mem?L.mem[i]:file.slice(L.idx[i].off,L.idx[i].off+L.idx[i].len,'image/jpeg');
    let next=await createImageBitmap(await get(0));const W=next.width,H=next.height,c=h('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),tk=c.captureStream(0).getVideoTracks()[0];
    const mt=CC.rec.mime(),p=Math.min(W,H),r=new MediaRecorder(new MediaStream([tk]),{...(mt&&{mimeType:mt}),videoBitsPerSecond:(p>=2000?45:p>=1000?20:10)*1e6,videoKeyFrameIntervalDuration:1000}),ch=[];
    r.ondataavailable=e=>{if(e.data.size)ch.push(e.data)};const stopped=new Promise(res=>r.onstop=res);r.start(1000);
    const dt=1000/30,t0=performance.now();
    for(let i=0;i<N;i++){
      const bmp=next,pre=i+1<N?createImageBitmap(await get(i+1)):null;
      g.drawImage(bmp,0,0,W,H);tk.requestFrame();if(bmp.close)bmp.close();
      if(i%15===0)CC.toast(tr(`టైమ్-లాప్స్ వీడియో తయారవుతోంది… ${Math.round(i/N*100)}%`,`Making the timelapse video… ${Math.round(i/N*100)}%`),1200);
      const w=t0+(i+1)*dt-performance.now();if(w>0)await sleep(w);next=pre?await pre:null;
    }
    await sleep(dt);r.stop();await stopped;
    const type=(r.mimeType||mt||'video/webm').split(';')[0],out=new Blob(ch,{type});
    CC.download(`${S.prefix||'CINECAM'}_TIMELAPSE_${CC.stamp()}.${ext(type)}`,out);
    CC.toast(tr(`టైమ్-లాప్స్ సిద్ధం: ${N} frames → ${(N/30).toFixed(1)} సెకన్ల వీడియో`,`Timelapse ready: ${N} frames → ${(N/30).toFixed(1)} s video`),5000);
  }catch(e){CC.toast(tr('టైమ్-లాప్స్ వీడియో తయారు కాలేదు: ','Could not make the timelapse: ')+(e.message||e),5000)}
  finally{L.rendering=false;if(L.disk)L.disk.remove();L.mem=[];CC.ui&&CC.ui()}
}
CC.lapse={toggle:()=>L.on?lapseStop():lapseStart(),get on(){return L.on},get rendering(){return L.rendering},
  label:()=>tr(`◉ టైమ్-లాప్స్ · ${L.n} frames · ${(L.n/30).toFixed(1)} సె. వీడియో`,`◉ TIMELAPSE · ${L.n} frames · ${(L.n/30).toFixed(1)} s video`)};

/* ══════════ dual camera (picture-in-picture) ══════════ */
const PIP={v:h('video'),stream:null,front:false,busy:false};PIP.v.id='pipv';PIP.v.muted=true;PIP.v.playsInline=true;PIP.v.hidden=true;$('#frame').append(PIP.v);
function place(){PIP.v.className='pip '+S.pipPos;PIP.v.style.width=(+S.pipSize*100)+'%';PIP.v.style.transform=PIP.front?'scaleX(-1)':''}
PIP.v.addEventListener('pointerdown',e=>{e.stopPropagation();const o=['tr','br','bl','tl'];S.pipPos=o[(o.indexOf(S.pipPos)+1)%4];CC.save();place()});
async function pipOn(){
  if(PIP.stream||PIP.busy||!cam.track)return;PIP.busy=true;
  const st=cam.st,cur=st.deviceId;let s=null;
  try{if(st.facingMode)s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{exact:st.facingMode==='user'?'environment':'user'},width:{ideal:1280},height:{ideal:720}},audio:false})}catch(e){}
  if(!s){try{const ds=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId&&d.deviceId!==cur);
    for(const d of ds){try{s=await navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:d.deviceId},width:{ideal:1280},height:{ideal:720}},audio:false});break}catch(e){}}}catch(e){}}
  PIP.busy=false;
  if(!s){S.pip=false;CC.save();CC.toast(tr('ఈ ఫోన్ బ్రౌజర్ రెండు కెమెరాలను ఒకేసారి తెరవనివ్వడం లేదు (ఇది ఫోన్ పరిమితి).','This phone’s browser does not allow two cameras at once (a phone limit).'),5000);if(!$('#sheet').hidden)CC.sheet();return}
  const t=s.getVideoTracks()[0];if(t&&cur&&t.getSettings().deviceId===cur){s.getTracks().forEach(x=>x.stop());S.pip=false;CC.save();CC.toast(tr('రెండో కెమెరా దొరకలేదు.','No second camera found.'));return}
  PIP.stream=s;PIP.front=(t.getSettings().facingMode||'')==='user';PIP.v.srcObject=s;place();PIP.v.hidden=false;PIP.v.play().catch(()=>{});
  /* some phones silently stop the main camera when a second one opens: check, and undo if so */
  setTimeout(()=>{if(PIP.stream&&(!cam.track||cam.track.readyState!=='live')){pipOff();S.pip=false;CC.save();cam.start();CC.toast(tr('ఈ ఫోన్ రెండు కెమెరాలు ఒకేసారి నడపలేదు; డ్యూయల్ కెమెరా ఆఫ్ చేశాం.','This phone cannot run two cameras at once; dual camera turned off.'),5000)}},1500);
}
function pipOff(){if(PIP.stream)PIP.stream.getTracks().forEach(t=>t.stop());PIP.stream=null;PIP.v.srcObject=null;PIP.v.hidden=true}
CC.recNeed.push(()=>!!(S.pip&&PIP.stream));
CC.recLayers.push((g,W,H,u)=>{
  const v=PIP.v;if(!S.pip||!PIP.stream||!v.videoWidth)return;
  const w=W*+S.pipSize,hh=w*v.videoHeight/v.videoWidth,m=Math.round(W*.025),x=S.pipPos[1]==='l'?m:W-w-m,y=S.pipPos[0]==='t'?m:H-hh-m,r=14*u;
  g.save();g.beginPath();if(g.roundRect)g.roundRect(x,y,w,hh,r);else g.rect(x,y,w,hh);g.clip();g.drawImage(v,x,y,w,hh);g.restore();
  g.save();g.lineWidth=Math.max(2,3*u);g.strokeStyle='#fff';g.beginPath();if(g.roundRect)g.roundRect(x,y,w,hh,r);else g.rect(x,y,w,hh);g.stroke();g.restore();
});
CC.on('start',()=>{if(S.pip){pipOff();setTimeout(pipOn,600)}});
CC.pip={on:pipOn,off:pipOff,get open(){return!!PIP.stream}};

/* ── settings ── */
T({tab:'CAPTURE',k:'lapseInt',label:'Timelapse interval',type:'select',ess:1,opts:[[.5,'0.5 s'],[1,'1 s'],[2,'2 s'],[5,'5 s'],[10,'10 s'],[30,'30 s']]});
T({tab:'CAPTURE',k:'lapseRes',label:'Timelapse frame size',type:'select',str:1,opts:[['1080','1080p'],['4k','4K (big files)']]});
T({tab:'CAPTURE',k:'slowKeep',label:'Slow motion: also keep the normal-speed file',type:'toggle'});
T({tab:'CAPTURE',k:'pip',label:'Dual camera (picture-in-picture)',type:'toggle',ess:1,on:v=>v?pipOn():pipOff()});
T({tab:'CAPTURE',k:'pipPos',label:'Picture-in-picture position',type:'select',str:1,opts:[['tr','Top right'],['tl','Top left'],['br','Bottom right'],['bl','Bottom left']],on:place});
T({tab:'CAPTURE',k:'pipSize',label:'Picture-in-picture size',type:'range',min:.18,max:.45,step:.01,fmt:pct,on:place});
if(S.mode==='slow'||S.mode==='lapse'){/* opened in a special mode: make the camera match */CC.on('start',()=>{if(S.mode==='slow'&&+S.fps<50&&fpsMax()>=50)enterSlow()})}
})();
