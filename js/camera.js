/* CineCam Pro core: state, events, real camera (getUserMedia + track constraints), mic, recorder, still. */
(()=>{
const CC=window.CC={
  $:s=>document.querySelector(s),
  S:{res:'1080',fps:30,facing:'environment',dev:'',codec:'auto',bit:25,timer:0,interval:0,mic:false,gain:0,wind:false,mirror:true,mode:'video',torch:false,
     peak:false,peakS:.5,zebra:false,zthr:95,fc:false,hist:true,wave:false,loupe:false,level:false,grid:'off',guide:'off',safe:false,sq:1},
  tools:[],_e:{},
  on(e,f){(CC._e[e]=CC._e[e]||[]).push(f)},
  emit(e,d){(CC._e[e]||[]).forEach(f=>f(d))},
  save(){try{localStorage.setItem('cinecam.s',JSON.stringify(CC.S))}catch(e){}},
  toast(t,ms=2600){const n=CC.$('#toast');n.textContent=t;n.hidden=false;clearTimeout(CC._t);CC._t=setTimeout(()=>n.hidden=true,ms)},
  stamp:()=>new Date().toISOString().replace(/[-:T]/g,'').slice(0,14),
  download(name,blob,quiet){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4e3);if(!quiet)CC.emit('saved',{name,blob})},
  vname(ext){const S=CC.S,n=x=>String(x).padStart(2,'0'),s=`${S.prefix||'CINECAM'}_S${n(S.scene||1)}_T${n(S.take||1)}.${ext}`;S.take=(S.take||1)+1;CC.save();return s}
};
try{Object.assign(CC.S,JSON.parse(localStorage.getItem('cinecam.s')||'{}'))}catch(e){}
CC.S.torch=false;

const RES={'720':[1280,720],'1080':[1920,1080],'4k':[3840,2160]};
CC.cam={stream:null,track:null,caps:{},devs:[],man:{},busy:false,pend:0,
  async start(){
    if(CC.rec&&CC.rec.on){CC._restart=true;CC.toast('Applies when recording stops · రికార్డింగ్ ఆపిన తర్వాత');return}
    this.stop();
    const [w,h]=RES[CC.S.res]||RES['1080'],v={width:{ideal:w},height:{ideal:h},frameRate:{ideal:+CC.S.fps}};
    if(CC.S.dev)v.deviceId={exact:CC.S.dev};else v.facingMode={ideal:CC.S.facing};
    try{this.stream=await navigator.mediaDevices.getUserMedia({video:v,audio:false})}
    catch(e){if(CC.S.dev){CC.S.dev='';return this.start()}CC.emit('error',e);return}
    this.track=this.stream.getVideoTracks()[0];
    this.caps=this.track.getCapabilities?this.track.getCapabilities():{};
    this.man={};
    if(CC.S.torch&&this.caps.torch)this.set({torch:true});else CC.S.torch=false;
    const el=CC.$('#v');el.srcObject=this.stream;try{await el.play()}catch(e){}
    try{this.devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput')}catch(e){}
    CC.emit('start');
  },
  stop(){if(this.stream)this.stream.getTracks().forEach(t=>t.stop());this.stream=this.track=null},
  get st(){return this.track?this.track.getSettings():{}},
  unset(...k){k.forEach(x=>delete this.man[x])},
  /* Constraints are merged and re-sent together; calls are coalesced so sliders never flood the driver. */
  set(p){
    for(const k in p){if(p[k]===undefined)delete this.man[k];else this.man[k]=p[k]}
    if(!this.track)return;this.pend=1;if(this.busy)return;this.busy=true;
    const go=()=>{this.pend=0;return this.track.applyConstraints({advanced:[{...this.man}]}).catch(()=>{}).then(()=>this.pend?go():(this.busy=false))};go();
  }
};

CC.mic={on:false,dest:null,
  async start(){
    if(this.on)return;
    try{
      const st=await navigator.mediaDevices.getUserMedia({audio:{...(CC.S.micDev&&{deviceId:{exact:CC.S.micDev}}),echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:2}});
      const c=this.ctx=new(window.AudioContext||window.webkitAudioContext)();await c.resume();
      this.hp=c.createBiquadFilter();this.hp.type='highpass';this.g=c.createGain();
      this.an=c.createAnalyser();this.an.fftSize=1024;this.buf=new Float32Array(1024);this.dest=c.createMediaStreamDestination();
      c.createMediaStreamSource(st).connect(this.hp);this.cp=c.createDynamicsCompressor();this.hp.connect(this.g);this.g.connect(this.cp);this.cp.connect(this.an);this.cp.connect(this.dest);
      this.st=st;this.on=true;this.apply();CC.emit('mic');
    }catch(e){CC.S.mic=false;CC.save();CC.toast('Microphone blocked · మైక్ అనుమతి లేదు');CC.emit('mic')}
  },
  stop(){if(!this.on)return;this.st.getTracks().forEach(t=>t.stop());this.ctx.close();this.on=false;this.dest=null;CC.emit('mic')},
  apply(){if(!this.on)return;this.hp.frequency.value=CC.S.wind?140:10;this.g.gain.value=Math.pow(10,CC.S.gain/20);if(this.cp){const l=CC.S.limit;this.cp.threshold.value=l?-10:0;this.cp.ratio.value=l?20:1;this.cp.knee.value=l?3:0;this.cp.attack.value=.003;this.cp.release.value=.2}},
  peak(){if(!this.on)return -90;this.an.getFloatTimeDomainData(this.buf);let p=0;for(const v of this.buf)p=Math.max(p,Math.abs(v));return 20*Math.log10(Math.max(p,1e-4))}
};

CC.rec={on:false,t0:0,
  mime(){const l=CC.S.codec==='auto'?['video/mp4;codecs=avc1','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']:[CC.S.codec];return l.find(t=>MediaRecorder.isTypeSupported(t))||''},
  /* stream(): camera track, or the processed canvas track (LUT / burn-in / slate) when a module needs it */
  stream(){const tr=[(CC.recTrack&&CC.recTrack())||CC.cam.track];if(CC.mic.dest)tr.push(...CC.mic.dest.stream.getAudioTracks());return new MediaStream(tr)},
  /* make(): one running recorder. The pre-record buffer keeps a few of these armed and hands one over. */
  make(){
    const mt=this.mime(),o={ch:[],bytes:0,t0:performance.now()};
    o.r=new MediaRecorder(this.stream(),{...(mt&&{mimeType:mt}),videoBitsPerSecond:CC.S.bit*1e6});
    o.r.ondataavailable=e=>{if(e.data.size){o.ch.push(e.data);o.bytes+=e.data.size;if(o===CC.rec.cur)CC.rec.bytes=o.bytes}};
    o.r.start(500);return o;
  },
  start(){
    if(!window.MediaRecorder||!CC.cam.track){CC.toast('Recording not supported here');return}
    let o=CC.preroll&&CC.preroll.take();
    if(!o)try{o=this.make()}catch(e){CC.toast('This video format is not supported here. Try "Auto".');CC.emit('recfail');return}
    this.cur=o;this.r=o.r;this.bytes=o.bytes;this.t0=o.t0;this.pre=(performance.now()-o.t0)/1000;this.on=true;
    o.r.onstop=()=>{const t=(o.r.mimeType||'video/webm').split(';')[0];CC.download(CC.vname(t.includes('mp4')?'mp4':'webm'),new Blob(o.ch,{type:t}))};
    CC.emit('rec');
  },
  stop(){this.dur=((this.paused?this.pa:performance.now())-this.t0)/1000;this.r.stop();this.on=false;this.paused=false;CC.emit('rec');if(CC._restart){CC._restart=false;setTimeout(()=>CC.cam.start(),400)}},
  toggle(){if(!this.on)return;const r=this.r;if(r.state==='recording'){r.pause();this.pa=performance.now();this.paused=true}else{r.resume();this.t0+=performance.now()-this.pa;this.paused=false}CC.emit('rec')}
};

/* Clean feed: aids live on a separate overlay canvas, so stills and recordings never contain zebra/peaking/guides. */
CC.still=async()=>{
  let b;
  try{if(window.ImageCapture)b=await new ImageCapture(CC.cam.track).takePhoto()}catch(e){}
  if(!b){const v=CC.$('#v'),c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);b=await new Promise(r=>c.toBlob(r,'image/jpeg',.95))}
  CC.download(`${CC.S.prefix||'CINECAM'}_${CC.stamp()}.jpg`,b);
  const f=CC.$('#flash');f.classList.add('on');setTimeout(()=>f.classList.remove('on'),120);
};
})();
