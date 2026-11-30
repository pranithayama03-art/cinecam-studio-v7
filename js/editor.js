/* CineCam Editor (v7, Phase B): multi-camera editing in the browser.
   Angles are placed on one shared "group" clock (studio timestamps, refined by audio waveform sync). The program is a list of
   segments {cam, in, out (group seconds), speed, transition, audio offset, pan}. Preview and export use the same WebGL renderer
   and Web Audio mixer; export records the program in real time (MediaRecorder), as 16:9 or 9:16. */
(async()=>{
const $=s=>document.querySelector(s),ST=window.STORE;
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
let tt=0;const toast=(t,ms=2400)=>{const n=$('#toast');n.textContent=t;n.hidden=false;clearTimeout(tt);tt=setTimeout(()=>n.hidden=true,ms)};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fmt=s=>{s=Math.max(0,s||0);const m=Math.floor(s/60);return String(m).padStart(2,'0')+':'+(s-m*60).toFixed(2).padStart(5,'0')};
const SL='ABCDEF',COL={A:'#ffb224',B:'#3ddc97',C:'#6a8cff',D:'#ff6b9a',E:'#b38cff',F:'#4fd1e0'},RATE=200,FR=1/30;
const pool=$('#pool');

/* ════════ project model ════════ */
let P=null,sel=-1,undoStack=[],saveT=0,T=0,T0=0,wall0=0,lastT=0,playing=false,exporting=null,tab='EDIT',lastExport=null;
const M={}; /* per angle: video element, texture, audio nodes, envelope */
const pd=s=>Math.max(0,(s.out-s.in)/s.speed);
const total=()=>P?P.segs.reduce((a,s)=>a+pd(s),0):0;
const camOf=sl=>P&&P.cams.find(c=>c.slot===sl);
const segStart=i=>{let a=0;for(let k=0;k<i;k++)a+=pd(P.segs[k]);return a};
function locate(t){let acc=0;const n=P.segs.length;for(let i=0;i<n;i++){const d=pd(P.segs[i]);if(t<acc+d||i===n-1)return{i,start:acc,local:clamp(t-acc,0,d)};acc+=d}return{i:-1,start:0,local:0}}
const seg=(cam,a,b)=>({cam,in:a,out:b,speed:1,tr:{type:'cut',d:.5},aOff:0,pan:null});
const defaults=()=>({grade:{exp:0,con:1,sat:1,temp:0,lut:null,lutName:'',lutMix:1,grain:0,vig:0,crop:0,sharp:0,hdr:0,look:'',skin:0,liftX:0,liftY:0,liftL:0,gamX:0,gamY:0,gamL:0,gainX:0,gainY:0,gainL:0},
  audio:{mode:'master',master:'A',dlg:1,hp:80,eq:[0,0,0,0,0],comp:true,gate:false,gthr:-50,bgm:null,bgmGain:.35,bgmAt:0,duck:true,duckDb:-12,sfx:[]},
  out:{aspect:'16:9',h:1080,auto:true}});
function changed(rebuild=true){clearTimeout(saveT);saveT=setTimeout(save,700);drawTL();if(rebuild)panel()}
async function save(){if(!P)return;P.updated=Date.now();try{await ST.put('projects',P)}catch(e){toast('Could not save the project: '+(e.message||e),4000)}}
function pushUndo(){if(!P)return;undoStack.push(JSON.stringify({segs:P.segs,starts:P.cams.map(c=>c.start)}));if(undoStack.length>80)undoStack.shift()}
function undo(){const u=undoStack.pop();if(!u)return toast('Nothing to undo');const o=JSON.parse(u);P.segs=o.segs;o.starts.forEach((s,i)=>{if(P.cams[i])P.cams[i].start=s});sel=Math.min(sel,P.segs.length-1);T=clamp(T,0,total());changed()}
function tidy(){ /* merge neighbours that are the same angle, continuous and untouched; drop slivers */
  P.segs=P.segs.filter(s=>pd(s)>.02);
  for(let i=P.segs.length-1;i>0;i--){const a=P.segs[i-1],b=P.segs[i];
    if(a.cam===b.cam&&Math.abs(a.out-b.in)<1e-3&&a.speed===b.speed&&b.tr.type==='cut'&&!b.aOff&&a.pan===b.pan){a.out=b.out;P.segs.splice(i,1);if(sel>=i)sel--}}
}

/* ════════ WebGL renderer: two sources, dissolve / dip, grade, 3D LUT, cover-crop with pan ════════ */
const cv=$('#out'),gl=cv.getContext('webgl2',{preserveDrawingBuffer:true,alpha:false,antialias:false});
let G=null;
if(gl)try{
  const VS=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}`;
  const FS=`#version 300 es
precision highp float;precision highp sampler3D;in vec2 uv;out vec4 o;
uniform sampler2D ta,tb;uniform sampler3D lut;uniform vec4 ra,rb;uniform vec2 pxa,pxb,res;
uniform float hasA,hasB,mixv,bright,ex,con,sat,temp,uLut,lmix,N,uGrain,uVig,uCrop,uSharp,uHdr,frame,uSkin;uniform vec3 uLift,uGam,uGain;
const vec3 W=vec3(.2126,.7152,.0722);
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 shoulder(vec3 x){vec3 k=vec3(.78);return mix(x,k+(1.-k)*(1.-exp(-(x-k)/(1.-k))),step(k,x));}
vec3 samp(sampler2D t,vec4 r,vec2 px){vec2 q=r.xy+uv*r.zw;vec3 c=texture(t,q).rgb;
  if(uSharp>0.){vec3 n=texture(t,q+vec2(px.x,0.)).rgb+texture(t,q-vec2(px.x,0.)).rgb+texture(t,q+vec2(0.,px.y)).rgb+texture(t,q-vec2(0.,px.y)).rgb;c+=(c-n*.25)*uSharp*1.6;}return c;}
float skinMask(vec3 c){float y=dot(c,W);vec2 d=(vec2((c.b-y)*.564,(c.r-y)*.713)-vec2(-.068,.10))/vec2(.06,.055);
  return (1.-smoothstep(.6,1.2,length(d)))*smoothstep(.08,.2,y)*(1.-smoothstep(.9,.99,y));}
vec3 grade(vec3 c){vec3 o0=c;c*=exp2(ex);
  if(uHdr>0.){float l=dot(c,W);c*=mix(1.,clamp(pow(.42/max(l,.03),.35),.7,1.8),uHdr*.7);c=shoulder(c);}
  vec3 nat=clamp(c,0.,1.);
  c=(c-.5)*con+.5;float l=dot(c,W);c=mix(vec3(l),c,sat);
  c*=vec3(1.+temp*.12,1.+temp*.02,1.-temp*.12);c=clamp(c,0.,1.);if(uLut>.5)c=mix(c,texture(lut,c*((N-1.)/N)+.5/N).rgb,lmix);
  c=c+uLift*(1.-c);c=pow(max(c,0.),exp2(-uGam));c*=1.+uGain;
  if(uSkin>0.)c=mix(c,nat,skinMask(o0)*uSkin);
  return c;}
void main(){vec3 a=hasA>.5?samp(ta,ra,pxa):vec3(0);vec3 b=hasB>.5?samp(tb,rb,pxb):vec3(0);
  vec3 c=grade(mix(a,b,mixv)*bright);vec2 d=uv-.5;
  if(uVig>0.)c*=1.-uVig*smoothstep(.12,.75,dot(d,d)*2.);
  if(uGrain>0.){float s=max(1.,res.y/900.);float n=hash(floor(uv*res/s)+frame*vec2(17.31,9.73));float lu=dot(c,W);c+=(n-.5)*uGrain*.18*(1.-abs(lu-.45)*1.3);}
  if(uCrop>0.){float ar=res.x/res.y;if(uCrop>ar){if(abs(d.y)>ar/uCrop*.5)c=vec3(0.);}else if(abs(d.x)>uCrop/ar*.5)c=vec3(0.);}
  o=vec4(clamp(c,0.,1.),1);}`;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
  const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const L={},U=(n,...v)=>{const l=n in L?L[n]:(L[n]=gl.getUniformLocation(p,n));if(l===null)return;if(v.length===1)gl.uniform1f(l,v[0]);else if(v.length===2)gl.uniform2f(l,v[0],v[1]);else if(v.length===3)gl.uniform3f(l,v[0],v[1],v[2]);else gl.uniform4f(l,...v)};
  const tex=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
    [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR));[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE));return t};
  gl.useProgram(p);gl.uniform1i(gl.getUniformLocation(p,'ta'),0);gl.uniform1i(gl.getUniformLocation(p,'tb'),1);gl.uniform1i(gl.getUniformLocation(p,'lut'),2);
  G={p,U,tex,black:tex(),lut:gl.createTexture(),lutN:0};
}catch(e){console.warn('editor: WebGL2',e);G=null}
function loadLut(L){if(!G)return;if(!L){G.lutN=0;return}gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_3D,G.lut);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB16F,L.N,L.N,L.N,0,gl.RGB,gl.FLOAT,L.data instanceof Float32Array?L.data:new Float32Array(L.data));
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR));[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R].forEach(k=>gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE));G.lutN=L.N}
function parseCube(txt){let N=0,d=[];for(const raw of txt.split(/\r?\n/)){const s=raw.trim();if(!s||s[0]==='#')continue;const q=s.split(/\s+/),k=q[0].toUpperCase();
  if(k==='LUT_3D_SIZE')N=+q[1];else if(/^[-+.\d]/.test(k)&&q.length>=3)d.push(+q[0],+q[1],+q[2])}
  if(!N||d.length!==N*N*N*3)throw new Error('Only 3D .cube LUTs are supported here');return{N,data:new Float32Array(d)}}
const outSize=ex=>{const s=ex?P.out.h:480,v=P.out.aspect==='9:16';const W=v?s:Math.round(s*16/9/2)*2,H=v?Math.round(s*16/9/2)*2:s;return[W,H]};
function rectFor(m,W,H,pan){const vw=m&&m.v.videoWidth||16,vh=m&&m.v.videoHeight||9,As=vw/vh,Ao=W/H;
  if(As>Ao+1e-3){const sx=Ao/As;return[clamp(pan-sx/2,0,1-sx),0,sx,1]}if(As<Ao-1e-3){const sy=As/Ao;return[0,(1-sy)/2,1,sy]}return[0,0,1,1]}
/* colour wheel position → RGB adjustment (same as the camera) */
const hsv=h=>[5,3,1].map(n=>{const k=(n+h/60)%6;return 1-Math.max(0,Math.min(k,4-k,1))});
const wheel=(x,y,l,str,lum)=>{x=+x||0;y=+y||0;l=+l||0;const r=Math.min(1,Math.hypot(x,y)),c=hsv((Math.atan2(x,y)*180/Math.PI+360)%360),m=(c[0]+c[1]+c[2])/3;return c.map(v=>(v-m)*r*str+l*lum)};
function render(r){
  if(!G)return;const[W,H]=outSize(!!exporting);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(G.p);
  const src=(unit,s,hn,rn)=>{
    const m=s&&M[s.slot];let on=false;gl.activeTexture(gl.TEXTURE0+unit);
    if(m&&m.vis){if(m.v.readyState>=2&&m.v.videoWidth&&(playing||m.up!==m.v.currentTime)){gl.bindTexture(gl.TEXTURE_2D,m.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m.v);m.up=m.v.currentTime;m.has=true}on=!!m.has}
    gl.bindTexture(gl.TEXTURE_2D,on?m.tex:G.black);G.U(hn,on?1:0);
    const sg=s&&P.segs[s.si],pan=sg&&sg.pan!=null?sg.pan:(P.out.aspect==='9:16'&&P.out.auto&&m?m.cx:.5);G.U(rn,...rectFor(m,W,H,pan));
    G.U(unit?'pxb':'pxa',1/((m&&m.v.videoWidth)||1920),1/((m&&m.v.videoHeight)||1080));
  };
  src(0,r&&r.a,'hasA','ra');src(1,r&&r.b,'hasB','rb');
  const g=P.grade,ma=r&&M[r.a.slot],sh=ma&&ma.v.videoHeight?Math.min(ma.v.videoWidth,ma.v.videoHeight):0,up=sh&&Math.min(W,H)>sh*1.25?.3:0; /* upscaling (e.g. 1080p → 4K): add sharpening */
  G.U('mixv',r?r.mix:0);G.U('bright',r?r.bright:0);G.U('ex',g.exp);G.U('con',g.con);G.U('sat',g.sat);G.U('temp',g.temp);
  G.U('uSkin',g.skin||0);G.U('uLift',...wheel(g.liftX,g.liftY,g.liftL,.12,.1));G.U('uGam',...wheel(g.gamX,g.gamY,g.gamL,.35,.4));G.U('uGain',...wheel(g.gainX,g.gainY,g.gainL,.25,.3));
  G.U('uGrain',g.grain||0);G.U('uVig',g.vig||0);G.U('uCrop',+g.crop||0);G.U('uSharp',(g.sharp||0)+up);G.U('uHdr',g.hdr||0);G.U('res',W,H);G.U('frame',(G.fr=((G.fr||0)+1)%977));
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_3D,G.lut);G.U('uLut',g.lut&&G.lutN?1:0);G.U('N',G.lutN||2);G.U('lmix',g.lutMix);
  gl.drawArrays(gl.TRIANGLES,0,3);
}

/* ════════ what is on screen at program time t ════════ */
function compose(t){
  if(!P||!P.segs.length)return null;const L=locate(t),i=L.i,s=P.segs[i],g=s.in+L.local*s.speed,d0=pd(s);
  const r={a:{slot:s.cam,g,speed:s.speed,si:i},b:null,mix:0,bright:1,aud:audioSlot(t)};
  const tin=i>0&&s.tr.type!=='cut'?s.tr:null,nx=P.segs[i+1],tout=nx&&nx.tr.type!=='cut'?nx.tr:null;
  if(tin&&L.local<tin.d/2){const p=P.segs[i-1],x=L.local,half=tin.d/2;
    if(tin.type==='dissolve'&&Math.abs(p.out-s.in)<.02){r.a={slot:p.cam,g:p.out+x*p.speed,speed:p.speed,si:i-1};r.b={slot:s.cam,g,speed:s.speed,si:i};r.mix=(x+half)/tin.d}
    else r.bright=x/half;
  }else if(tout&&d0-L.local<tout.d/2){const x=d0-L.local,half=tout.d/2;
    if(tout.type==='dissolve'&&Math.abs(s.out-nx.in)<.02){r.b={slot:nx.cam,g:nx.in-x*nx.speed,speed:nx.speed,si:i+1};r.mix=(half-x)/tout.d}
    else r.bright=x/half;
  }
  return r;
}
function audioSlot(t){
  if(P.audio.mode==='master'&&camOf(P.audio.master))return P.audio.master;
  let acc=0,slot=P.segs[0].cam;for(let i=0;i<P.segs.length;i++){const s=P.segs[i];if(i>0&&t>=acc+(s.aOff||0))slot=s.cam;acc+=pd(s)}return slot;
}

/* ════════ media ════════ */
async function addMedia(c){
  const r=await ST.get('clips',c.clip).catch(()=>null);if(!r){c.missing=true;toast('Clip missing on this device: '+c.clip,4000);return}
  const v=h('video');v.playsInline=true;v.preload='auto';v.muted=true;v.setAttribute('playsinline','');v.src=URL.createObjectURL(r.blob);pool.append(v);
  const m=M[c.slot]={v,blob:r.blob,cx:.5,prev:null,n:0,up:-1,has:false,vis:false,tex:G?G.tex():null};
  await new Promise(res=>{v.onloadedmetadata=res;v.onerror=res;setTimeout(res,8000)});
  if(!isFinite(v.duration)){await new Promise(res=>{const f=()=>{if(isFinite(v.duration)){v.removeEventListener('durationchange',f);res()}};v.addEventListener('durationchange',f);try{v.currentTime=1e101}catch(e){}setTimeout(res,4000)});try{v.currentTime=0}catch(e){}}
  if(isFinite(v.duration)&&v.duration>0)c.dur=v.duration;
  if(A.ctx)connectCam(c.slot);
}
function drive(c,m,g,speed){
  const raw=g-c.start,dur=c.dur||0,v=m.v;
  if(raw<-.03||(dur&&raw>dur+.3)){m.vis=false;if(!v.paused)v.pause();return}
  m.vis=true;
  /* near the clip's end: hold the last frame (a video that has ended would restart from 0 if played again) */
  const tail=dur&&raw>dur-.06,ct=tail?Math.max(0,dur-.06):Math.max(0,raw);
  if(playing&&!tail){
    if(v.paused){if(Math.abs(v.currentTime-ct)>.08)v.currentTime=ct;v.playbackRate=speed;v.play().catch(()=>{})}
    else if(!v.seeking){const dr=v.currentTime-ct;if(Math.abs(dr)>.35)v.currentTime=ct;else{const pr=clamp(speed*(1-dr*.8),speed*.8,speed*1.2);if(Math.abs(pr-v.playbackRate)>.01)v.playbackRate=pr}}
  }else{if(!v.paused)v.pause();if(!v.seeking&&Math.abs(v.currentTime-ct)>.02)v.currentTime=ct}
}
async function envOf(slot){
  const m=M[slot];if(!m)return null;if(m.env!==undefined)return m.env;
  try{const buf=await new OfflineAudioContext(1,8000,8000).decodeAudioData(await m.blob.arrayBuffer());
    const d=buf.getChannelData(0),W=8000/RATE,n=Math.floor(d.length/W),e=new Float32Array(n);
    for(let k=0;k<n;k++){let s=0;for(let j=0;j<W;j++){const x=d[k*W+j];s+=x*x}e[k]=Math.sqrt(s/W)}m.env=e}catch(e){m.env=null}
  return m.env;
}
async function computeEnvs(){for(const c of P.cams){await envOf(c.slot);drawTL()}}

/* ════════ audio: per-angle gains → dialogue bus (HP, 5-band EQ, gate, compressor) + BGM with ducking + SFX ════════ */
const A={ctx:null,sfx:{},live:[]};
const GATE=`class G extends AudioWorkletProcessor{static get parameterDescriptors(){return[{name:'thr',defaultValue:-50},{name:'on',defaultValue:0}]}
constructor(){super();this.e=0;this.g=1}
process(i,o,p){const a=i[0],b=o[0];if(!a||!a.length)return true;const on=p.on[0]>.5,t=Math.pow(10,p.thr[0]/20),n=a[0].length;
for(let k=0;k<n;k++){let m=0;for(let c=0;c<a.length;c++){const v=Math.abs(a[c][k]);if(v>m)m=v}this.e=m>this.e?m:this.e*.9997;
const tg=!on||this.e>t?1:.06;this.g+=(tg-this.g)*(tg>this.g?.02:.0004);for(let c=0;c<b.length;c++)b[c][k]=(a[c]||a[0])[k]*this.g}return true}}
registerProcessor('cc-gate',G);`;
function gesture(){ /* must run inside a click: creates/resumes audio and unlocks every video for sound playback */
  if(!A.ctx){
    const c=A.ctx=new(window.AudioContext||window.webkitAudioContext)();
    A.master=c.createGain();A.dest=c.createMediaStreamDestination();A.master.connect(c.destination);A.master.connect(A.dest);
    A.dlg=c.createGain();A.hp=c.createBiquadFilter();A.hp.type='highpass';
    A.eq=[['lowshelf',100],['peaking',300],['peaking',1000],['peaking',3500],['highshelf',9000]].map(([t,f])=>{const b=c.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=1;return b});
    A.gIn=c.createGain();A.gOut=c.createGain();A.comp=c.createDynamicsCompressor();A.dlgOut=c.createGain();A.an=c.createAnalyser();A.an.fftSize=1024;A.buf=new Float32Array(1024);
    let n=A.dlg;[A.hp,...A.eq,A.gIn].forEach(x=>{n.connect(x);n=x});A.gIn.connect(A.gOut);A.gOut.connect(A.comp);A.comp.connect(A.dlgOut);A.dlgOut.connect(A.master);A.dlgOut.connect(A.an);
    A.bgmG=c.createGain();A.duck=c.createGain();A.bgmG.connect(A.duck);A.duck.connect(A.master);A.sfxG=c.createGain();A.sfxG.connect(A.master);
    if(c.audioWorklet)c.audioWorklet.addModule(URL.createObjectURL(new Blob([GATE],{type:'text/javascript'}))).then(()=>{
      A.gate=new AudioWorkletNode(c,'cc-gate',{outputChannelCount:[2]});A.gIn.disconnect();A.gIn.connect(A.gate);A.gate.connect(A.gOut);applyAudio()}).catch(()=>{});
    Object.keys(M).forEach(connectCam);loadBgm();P&&P.audio.sfx.forEach(s=>sfxBuf(s.name));applyAudio();
  }
  if(A.ctx.state!=='running')A.ctx.resume().catch(()=>{});
  Object.values(M).forEach(m=>{if(!m.unlocked){m.unlocked=true;const v=m.v;v.play().then(()=>{if(!playing||!m.vis)v.pause()}).catch(()=>{})}});
}
function connectCam(slot){const m=M[slot];if(!A.ctx||!m||m.src)return;try{m.src=A.ctx.createMediaElementSource(m.v);m.gain=A.ctx.createGain();m.gain.gain.value=0;m.gt=0;m.src.connect(m.gain);m.gain.connect(A.dlg);m.v.muted=false}catch(e){}}
function applyAudio(){
  if(!A.ctx||!P)return;const a=P.audio,t=A.ctx.currentTime;
  A.dlg.gain.setTargetAtTime(a.dlg,t,.02);A.hp.frequency.value=a.hp||10;A.eq.forEach((b,i)=>b.gain.value=a.eq[i]||0);
  if(A.gate){A.gate.parameters.get('on').value=a.gate?1:0;A.gate.parameters.get('thr').value=a.gthr}
  A.comp.threshold.value=a.comp?-24:0;A.comp.ratio.value=a.comp?4:1;A.comp.knee.value=a.comp?8:0;A.comp.attack.value=.005;A.comp.release.value=.2;
  A.dlgOut.gain.value=a.comp?1.6:1;A.bgmG.gain.setTargetAtTime(a.bgmGain,t,.05);
}
async function loadBgm(){
  if(A.bgmEl){A.bgmEl.pause();URL.revokeObjectURL(A.bgmEl.src);A.bgmEl=null}if(A.bgmSrc){try{A.bgmSrc.disconnect()}catch(e){}A.bgmSrc=null}
  const b=P&&P.audio.bgm;if(!b||!A.ctx)return;const r=await ST.get('clips',b.name).catch(()=>null);if(!r)return;
  const el=new Audio();el.src=URL.createObjectURL(r.blob);el.preload='auto';A.bgmSrc=A.ctx.createMediaElementSource(el);A.bgmSrc.connect(A.bgmG);A.bgmEl=el;
}
async function sfxBuf(name){if(!A.ctx)return null;if(A.sfx[name])return A.sfx[name];try{const r=await ST.get('clips',name);return A.sfx[name]=await A.ctx.decodeAudioData(await r.blob.arrayBuffer())}catch(e){return null}}
function playSfx(s){const b=A.sfx[s.name];if(!b)return;const n=A.ctx.createBufferSource(),g=A.ctx.createGain();n.buffer=b;g.gain.value=s.gain;n.connect(g);g.connect(A.sfxG);n.start();A.live.push(n);n.onended=()=>{A.live=A.live.filter(x=>x!==n)}}
function stopSfx(){A.live.forEach(n=>{try{n.stop()}catch(e){}});A.live=[]}
function audioTick(r){
  if(!A.ctx||!P)return;const now=A.ctx.currentTime;
  for(const c of P.cams){const m=M[c.slot];if(!m||!m.gain)continue;const on=r&&c.slot===r.aud&&m.vis?1:0;if(m.gt!==on){m.gt=on;m.gain.gain.setTargetAtTime(on,now,.015)}}
  const el=A.bgmEl;
  if(el&&P.audio.bgm){const bt=T-P.audio.bgmAt;if(playing&&bt>=0&&!(el.duration&&bt>=el.duration)){if(el.paused){el.currentTime=bt;el.play().catch(()=>{})}else if(Math.abs(el.currentTime-bt)>.3)el.currentTime=bt}else if(!el.paused)el.pause()}
  let tgt=1;if(P.audio.duck&&playing){A.an.getFloatTimeDomainData(A.buf);let s=0;for(const x of A.buf)s+=x*x;if(10*Math.log10(s/A.buf.length+1e-12)>-38)tgt=Math.pow(10,P.audio.duckDb/20)}
  if(A.dt!==tgt){A.dt=tgt;A.duck.gain.setTargetAtTime(tgt,now,tgt<1?.06:.5)}
  if(playing)for(const s of P.audio.sfx)if(s.at>lastT&&s.at<=T)playSfx(s);
}

/* ════════ transport ════════ */
function seek(t){T=clamp(t,0,total());T0=T;wall0=performance.now();lastT=T-1e-3;stopSfx()}
function play(){if(!P||!P.segs.length)return;gesture();if(T>=total()-.02)T=0;playing=true;T0=T;wall0=performance.now();lastT=T-1e-3;$('#play').textContent='❚❚'}
function pause(){playing=false;Object.values(M).forEach(m=>{if(!m.v.paused)m.v.pause()});if(A.bgmEl)A.bgmEl.pause();stopSfx();$('#play').textContent='▶';drawTL()}
$('#play').onclick=()=>playing?pause():play();
$('#home').onclick=()=>{seek(0);drawTL()};
$('#scrub').oninput=e=>{if(!P)return;seek(+e.target.value/10000*total());drawTL()};
$('#undo').onclick=()=>{pause();undo()};
$('#pname').oninput=e=>{if(P){P.name=e.target.value.slice(0,40)||'Untitled';changed(false)}};
$('#openb').onclick=()=>openDialog();

/* ════════ editing ════════ */
function splitAt(t){const L=locate(t),s=P.segs[L.i];if(!s)return-1;if(L.local<.03)return L.i;if(pd(s)-L.local<.03)return L.i+1;
  const g=s.in+L.local*s.speed,b={...s,in:g,tr:{type:'cut',d:s.tr.d},aOff:0};s.out=g;P.segs.splice(L.i+1,0,b);return L.i+1}
function angle(slot){
  if(!P||!camOf(slot))return;gesture();pushUndo();const i=splitAt(T);
  if(i>=0&&i<P.segs.length){P.segs[i].cam=slot;sel=i;tidy();sel=locate(T).i}
  changed(!playing);
}
function split(){if(!P)return;pushUndo();const i=splitAt(T);sel=i>=0&&i<P.segs.length?i:sel;changed()}
function trim(end){
  if(!P)return;const L=locate(T),s=P.segs[L.i];if(!s)return;if(L.local<.03||pd(s)-L.local<.03)return toast('Move the playhead inside the clip first');
  pushUndo();const g=s.in+L.local*s.speed;if(end)s.out=g;else{s.in=g;seek(L.start)}sel=L.i;changed();
}
function del(){if(!P||sel<0||!P.segs[sel])return toast('Select a clip on the timeline first');if(P.segs.length===1)return toast('The last clip cannot be deleted');
  pushUndo();const st=segStart(sel);P.segs.splice(sel,1);if(P.segs[sel]&&sel===0)P.segs[0].tr={type:'cut',d:.5};sel=-1;tidy();seek(Math.min(st,total()));changed()}
function useLive(take,minH){
  const cuts=take.cuts.map(c=>({g:Math.max(0,(c.t-minH)/1000),cam:c.cam})).filter(c=>camOf(c.cam)).sort((a,b)=>a.g-b.g);
  const end=Math.max(...P.cams.map(c=>c.start+(c.dur||0)));const segs=[];
  cuts.forEach((c,i)=>{const a=i?c.g:0,b=i+1<cuts.length?cuts[i+1].g:end;if(b-a>.05)segs.push(seg(c.cam,a,b))});return segs;
}
async function syncAudio(){
  if(!P||P.cams.length<2)return toast('Add at least two angles first');
  const mc=camOf(P.audio.master)||P.cams[0];toast('Syncing angles by audio…',20000);await sleep(30);
  const em=await envOf(mc.slot);if(!em)return toast('The master angle has no readable audio');
  const on=e=>{const o=new Float32Array(e.length);for(let k=1;k<e.length;k++)o[k]=Math.max(0,e[k]-e[k-1]);return o};
  const om=on(em),K=Math.min(om.length,RATE*90),R=Math.round(P.take?RATE*.5:RATE*10),res=[],pm=new Float64Array(K+1);for(let k=0;k<K;k++)pm[k+1]=pm[k]+om[k]*om[k];pushUndo();
  for(const c of P.cams){if(c===mc)continue;const ec=await envOf(c.slot);if(!ec){res.push(`${c.slot}: no audio`);continue}
    const oc=on(ec),pre=new Float64Array(oc.length+1);for(let k=0;k<oc.length;k++)pre[k+1]=pre[k]+oc[k]*oc[k];
    const base=Math.round((mc.start-c.start)*RATE),sc=new Float32Array(2*R+1).fill(-1);let best=-1,bl=0;
    for(let l=-R;l<=R;l++){const sh=base+l,k0=Math.max(0,-sh),k1=Math.min(K,oc.length-sh);if(k1-k0<RATE*2)continue;let num=0;for(let k=k0;k<k1;k++)num+=om[k]*oc[k+sh];
      const v=num/Math.sqrt((pm[k1]-pm[k0]+1e-9)*(pre[k1+sh]-pre[k0+sh]+1e-9));sc[l+R]=v;if(v>best){best=v;bl=l}}
    let far=0;for(let l=-R;l<=R;l++)if(Math.abs(l-bl)>RATE*.05&&sc[l+R]>far)far=sc[l+R]; /* best score away from the peak */
    if(best>.3&&best>far*1.25){c.start-=bl/RATE;res.push(`${c.slot}: ${bl>0?'−':'+'}${Math.abs(bl/RATE*1000).toFixed(0)} ms`)}else res.push(`${c.slot}: no clear match, unchanged`);
    await sleep(0);
  }
  toast('Audio sync · '+res.join(' · '),6000);changed();
}
function nudge(c,d){pushUndo();c.start+=d;changed()}

/* ════════ files ════════ */
const pick=(accept,multi)=>new Promise(res=>{const i=h('input');i.type='file';i.accept=accept;i.multiple=!!multi;i.onchange=()=>res([...i.files]);i.click()});
async function storeFile(f,kind,take,cam){const name=`${kind==='audio'?'AUD':'VID'}_${Date.now().toString(36)}_${f.name}`;await ST.put('clips',{name,take,cam,label:f.name.replace(/\.\w+$/,''),blob:f,hubStart:0,dur:0,kind,received:Date.now()});return name}
async function newFromFiles(){
  const files=(await pick('video/*',true)).slice(0,6);if(!files.length)return;const key='IMPORT_'+Date.now().toString(36);toast('Importing…');
  const cams=[];for(let i=0;i<files.length;i++)cams.push({slot:SL[i],name:files[i].name.replace(/\.\w+$/,'').slice(0,24),clip:await storeFile(files[i],'video',key,SL[i]),start:0,dur:0});
  const p={id:'p'+Date.now().toString(36),name:'Edit '+new Date().toLocaleDateString(),take:'',cams,segs:[seg('A',0,1)],...defaults(),fresh:true,created:Date.now()};
  closeOverlay();await load(p);if(cams.length>1)toast('Tip: EDIT → “Sync angles by audio” lines the angles up',5000);
}
async function addAngle(){
  const slot=SL.split('').find(s=>!camOf(s));if(!slot)return toast('Six angles is the maximum');const[f]=await pick('video/*');if(!f)return;
  const c={slot,name:f.name.replace(/\.\w+$/,'').slice(0,24),clip:await storeFile(f,'video',P.take||'IMPORT',slot),start:0,dur:0};P.cams.push(c);await addMedia(c);angles();changed();envOf(slot).then(drawTL);
  toast(`Added CAM ${slot}. Use “Sync angles by audio” to line it up.`,4000);
}

/* ════════ open / load ════════ */
let overlay=null;const closeOverlay=()=>{if(overlay){overlay.remove();overlay=null}};
async function openTake(key){
  const projs=(await ST.all('projects')).filter(p=>p.take===key).sort((a,b)=>b.updated-a.updated);if(projs[0])return load(projs[0]);
  const clips=(await ST.all('clips')).filter(c=>c.take===key&&c.kind!=='audio').sort((a,b)=>a.cam<b.cam?-1:1);
  if(!clips.length){toast('No clips for '+key+' on this device',4000);return openDialog()}
  const take=await ST.get('takes',key).catch(()=>null),minH=Math.min(...clips.map(c=>+c.hubStart||0));
  const cams=clips.map(c=>({slot:c.cam,name:c.label||'CAM '+c.cam,clip:c.name,start:((+c.hubStart||0)-minH)/1000,dur:+c.dur||0}));
  const p={id:'p'+Date.now().toString(36),name:key,take:key,minH,cams,segs:[],...defaults(),fresh:true,created:Date.now()};p.audio.master=cams[0].slot;
  P=p;if(take&&take.cuts&&take.cuts.length)p.segs=useLive(take,minH);if(!p.segs.length)p.segs=[seg(p.audio.master,0,1)];
  await load(p);
}
async function load(p){
  closeOverlay();pause();for(const k in M){const m=M[k];m.v.pause();m.v.remove();URL.revokeObjectURL(m.v.src);if(m.src)try{m.src.disconnect()}catch(e){}delete M[k]}
  const D0=defaults();p.grade={...D0.grade,...p.grade};p.audio={...D0.audio,...p.audio};p.out={...D0.out,...p.out}; /* projects saved by older versions */
  P=p;sel=-1;undoStack=[];T=0;$('#pname').value=P.name;loadLut(P.grade.lut);
  $('#vmsg').hidden=false;$('#vmsg').textContent='Loading clips… · క్లిప్స్ లోడ్ అవుతున్నాయి';
  for(const c of P.cams)await addMedia(c);
  if(P.fresh){const end=Math.max(...P.cams.map(c=>c.start+(c.dur||0)));const last=P.segs[P.segs.length-1];if(last&&end>last.out)last.out=end;delete P.fresh}
  $('#vmsg').hidden=true;angles();if(A.ctx){loadBgm();P.audio.sfx.forEach(s=>sfxBuf(s.name));applyAudio()}
  history.replaceState(null,'','#p='+P.id);seek(0);changed();computeEnvs();
}
async function openDialog(){
  closeOverlay();pause();const o=overlay=h('div','ov'),hd=h('div','gh'),b=h('div','body'),x=h('button','btn','Close');x.onclick=closeOverlay;
  hd.append(h('b','','Open · తెరవండి'),x);const list=h('div','list'),it=(txt,sub,...btns)=>{const r=h('div','it');r.append(h('span','pn',txt),h('small','',sub),...btns);return r};
  const bt=(l,fn,c)=>{const y=h('button','btn'+(c?' '+c:''),l);y.onclick=fn;return y};
  list.append(h('h4','','NEW'),it('Edit your own video files','up to 6 angles',bt('Choose files',newFromFiles,'acc')));
  const clips=(await ST.all('clips')).filter(c=>c.kind!=='audio'&&c.take&&!String(c.take).startsWith('IMPORT')),takes={};clips.forEach(c=>(takes[c.take]=takes[c.take]||[]).push(c));
  list.append(h('h4','','STUDIO TAKES'));const tk=Object.keys(takes).sort();if(!tk.length)list.append(h('small','','No studio takes on this device yet.'));
  tk.forEach(k=>list.append(it(k,`${takes[k].length} angle${takes[k].length>1?'s':''}`,bt('Edit',()=>{closeOverlay();openTake(k)}))));
  const projs=(await ST.all('projects')).sort((a,b)=>b.updated-a.updated);list.append(h('h4','','PROJECTS'));if(!projs.length)list.append(h('small','','No saved projects yet.'));
  projs.forEach(p=>{const r=it(p.name,`${p.cams.length} angle${p.cams.length>1?'s':''} · ${new Date(p.updated||p.created).toLocaleString()}`,bt('Open',()=>{closeOverlay();load(p)}),bt('✕',async()=>{if(confirm('Delete project “'+p.name+'”? (clips stay)')){await ST.del('projects',p.id);r.remove()}}));list.append(r)});
  b.append(list);o.append(hd,b);document.body.append(o);
}

/* ════════ timeline ════════ */
const tl=$('#tl'),tlw=$('#tlw');let pps=40;
function drawTL(){
  if(!P)return;const tot=total();pps=Math.max(4,(tlw.clientWidth-20)/(tot||1))*Math.pow(2,(+$('#zoom').value)/100*6);
  const dpr=Math.min(2,devicePixelRatio||1),W=Math.max(tlw.clientWidth,Math.ceil(tot*pps)+20),H=96;
  if(tl.width!==Math.round(W*dpr)||tl.height!==H*dpr){tl.width=Math.round(W*dpr);tl.height=H*dpr;tl.style.width=W+'px';tl.style.height=H+'px'}
  const g=tl.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  g.fillStyle='#14181c';g.fillRect(0,0,W,16);g.fillStyle='#7f8b95';g.font='9px ui-monospace,monospace';
  const step=[.5,1,2,5,10,15,30,60,120,300,600].find(s=>s*pps>=64)||600;
  for(let t=0;t<=tot+1e-6;t+=step){const x=t*pps;g.fillRect(x,10,1,6);g.fillText(fmt(t).slice(0,step<1?8:5),x+3,9)}
  let acc=0;P.segs.forEach((s,i)=>{const x=acc*pps,w=pd(s)*pps,c=COL[s.cam]||'#999';
    g.fillStyle=c+'44';g.fillRect(x,18,w,44);g.fillStyle=c;g.fillRect(x,18,w,5);
    if(w>18){g.fillStyle='#fff';g.font='bold 11px ui-monospace,monospace';g.fillText(s.cam+(s.speed!==1?' '+s.speed+'×':''),x+4,37)}
    if(i>0&&s.tr.type!=='cut'){const tw=s.tr.d*pps/2;g.fillStyle='#ffffff40';g.beginPath();g.moveTo(x-tw,62);g.lineTo(x,22);g.lineTo(x+tw,62);g.closePath();g.fill();
      if(s.tr.type==='dip'){g.fillStyle='#000';g.fillRect(x-2,24,4,38)}}
    if(i>0&&s.aOff){g.fillStyle='#fff';g.fillRect(x+s.aOff*pps-1,62,2,30)}
    g.strokeStyle=i===sel?'#fff':'#0008';g.lineWidth=i===sel?2:1;g.strokeRect(x+.5,18.5,Math.max(1,w-1),43);acc+=pd(s)});
  g.fillStyle='#3ddc9799';const mid=78,X=Math.min(W,tot*pps);
  for(let x=0;x<X;x+=2){const r=compose(x/pps);if(!r)break;const c=camOf(r.aud),m=M[r.aud];if(!c||!m||!m.env)continue;const k=Math.floor((r.a.g-c.start)*RATE),a=k>=0&&k<m.env.length?m.env[k]:0,hh=Math.min(15,a*70);g.fillRect(x,mid-hh,2,hh*2+1)}
  P.audio.sfx.forEach(s=>{g.fillStyle='#b38cff';g.fillRect(s.at*pps-1,64,3,30)});
  if(P.audio.bgm){g.fillStyle='#6a8cff55';g.fillRect(P.audio.bgmAt*pps,92,Math.max(0,X-P.audio.bgmAt*pps),4)}
  const px=T*pps;g.fillStyle='#ff3b30';g.fillRect(px-1,0,2,H);
  if(playing&&(px<tlw.scrollLeft+20||px>tlw.scrollLeft+tlw.clientWidth-40))tlw.scrollLeft=Math.max(0,px-40);
}
tl.addEventListener('click',e=>{if(!P)return;const t=clamp(e.offsetX/pps,0,total());seek(t);sel=locate(t).i;drawTL();if(tab==='EDIT')panel()});
$('#zoom').oninput=drawTL;addEventListener('resize',drawTL);

/* ════════ angle buttons ════════ */
function angles(){const box=$('#angles');box.replaceChildren();if(!P)return;P.cams.forEach((c,i)=>{const b=h('button','',c.slot);b.style.setProperty('--c',COL[c.slot]);b.title=`${c.name} (key ${i+1})`;b.onclick=()=>angle(c.slot);b.dataset.s=c.slot;box.append(b)})}

/* ════════ panels ════════ */
const row=(label,ctl)=>{const r=h('label','row');r.append(h('span','',label),ctl);return r};
const rng=(label,min,max,step,val,f,on)=>{const r=h('div','row col'),top=h('div','rl'),o=h('output','',f(val)),i=h('input');i.type='range';i.min=min;i.max=max;i.step=step;i.value=val;
  i.oninput=()=>{const v=+i.value;o.textContent=f(v);on(v)};i.onchange=()=>changed(false);top.append(h('span','',label),o);r.append(top,i);return r};
const sel_=(label,opts,val,on)=>{const s=h('select');opts.forEach(([v,l])=>{const o=h('option','',l);o.value=v;s.append(o)});s.value=String(val);s.onchange=()=>on(s.value);return row(label,s)};
const tog=(label,val,on)=>{const i=h('input');i.type='checkbox';i.className='sw';i.checked=!!val;i.onchange=()=>on(i.checked);return row(label,i)};
const btns=(...b)=>{const d=h('div','btns');b.filter(Boolean).forEach(([l,fn,c])=>{const x=h('button','btn'+(c?' '+c:''),l);x.onclick=fn;d.append(x)});return d};
const hint=t=>h('div','hint',t);
function panel(){
  $('#etabs').replaceChildren(...['EDIT','COLOR','AUDIO','EXPORT'].map(t=>{const b=h('button','',t);b.setAttribute('aria-selected',String(t===tab));b.onclick=()=>{tab=t;panel()};return b}));
  const p=$('#panel');p.replaceChildren();if(!P){p.append(hint('Open a studio take or choose your own video files. · స్టూడియో టేక్ లేదా మీ వీడియో ఫైల్స్ తెరవండి.'),btns(['Open',openDialog,'acc']));return}
  ({EDIT:pEdit,COLOR:pColor,AUDIO:pAudio,EXPORT:pExport})[tab](p);
}
function pEdit(p){
  const s=P.segs[sel];
  p.append(hint(s?`Clip ${sel+1} of ${P.segs.length} · CAM ${s.cam} · source ${fmt(s.in)} → ${fmt(s.out)} · ${pd(s).toFixed(2)} s on the timeline`
    :'Press an angle button (or keys 1–6) to cut to that angle at the playhead, also while playing. Tap a clip on the timeline to select it.'));
  p.append(btns(['✂ Split (S)',split],['[ Trim start',()=>trim(false)],['] Trim end',()=>trim(true)],['Delete',del]));
  if(s){
    p.append(sel_('Angle of this clip',P.cams.map(c=>[c.slot,`CAM ${c.slot} · ${c.name}`]),s.cam,v=>{pushUndo();s.cam=v;tidy();changed()}));
    p.append(sel_('Speed',[[.25,'0.25× slow motion'],[.5,'0.5×'],[.75,'0.75×'],[1,'1× normal'],[1.25,'1.25×'],[1.5,'1.5×'],[2,'2× fast']],s.speed,v=>{pushUndo();s.speed=+v;changed()}));
    if(sel>0){
      p.append(sel_('Transition into this clip',[['cut','Cut'],['dissolve','Cross dissolve'],['dip','Dip to black']],s.tr.type,v=>{pushUndo();s.tr.type=v;changed()}));
      if(s.tr.type!=='cut')p.append(sel_('Transition length',[[.25,'0.25 s'],[.5,'0.5 s'],[1,'1 s'],[1.5,'1.5 s'],[2,'2 s']],s.tr.d,v=>{pushUndo();s.tr.d=Math.min(+v,pd(s),pd(P.segs[sel-1]));changed()}));
      p.append(rng('Audio offset (J-cut ← · → L-cut)',-1.5,1.5,.05,s.aOff||0,v=>v===0?'0 s':(v<0?'J ':'L ')+Math.abs(v).toFixed(2)+' s',v=>{s.aOff=v;drawTL()}));
      if(P.audio.mode==='master')p.append(hint('J/L cuts change which angle you hear. Set AUDIO → “Audio follows the picture” to use them.'));
    }
    if(P.out.aspect==='9:16'){const auto=s.pan==null;p.append(tog('Auto-centre the subject (9:16)',auto,v=>{s.pan=v?null:.5;changed()}));
      if(!auto)p.append(rng('Reframe left ↔ right',0,1,.01,s.pan,v=>Math.round(v*100)+'%',v=>{s.pan=v}))}
  }
  p.append(h('h4','','ANGLES & SYNC'));
  P.cams.forEach(c=>{const r=h('div','prow'),lab=h('span','pn',`CAM ${c.slot} · ${c.name}${c.missing?' (missing)':''} · starts ${c.start>=0?'+':''}${c.start.toFixed(3)} s`);lab.style.color=COL[c.slot];
    const b=(l,fn)=>{const x=h('button','btn',l);x.style.padding='4px 9px';x.onclick=fn;return x};r.append(lab,b('−1f',()=>nudge(c,-FR)),b('+1f',()=>nudge(c,FR)));p.append(r)});
  p.append(btns(['Sync angles by audio',syncAudio,'acc'],P.cams.length<6&&['+ Add angle from file',addAngle],P.take&&['Use the studio live cuts',async()=>{const t=await ST.get('takes',P.take).catch(()=>null);if(!t||!t.cuts)return toast('No live cuts were recorded for this take');pushUndo();P.segs=useLive(t,P.minH||Math.min(...t.cams.map(()=>t.hubStart)));if(!P.segs.length)P.segs=[seg(P.cams[0].slot,0,Math.max(...P.cams.map(c=>c.start+c.dur)))];changed()}]));
  p.append(hint('Keys: Space play · 1–6 angles · S split · Delete · [ ] trim · ← → one frame · Ctrl+Z undo'));
}
function pColor(p){
  const g=P.grade,LK=window.LOOKS;
  if(LK){const box=h('div','looks');
    const lb=h('button','chip'+(g.look==='log709'?' on':''),'Log → Rec.709');lb.title='Footage shot with the Log look: restore normal colour';
    lb.onclick=()=>{const Lt=LK.gen('log709');Object.assign(g,{lut:Lt,lutName:'CineCam Log → Rec.709',lutMix:1,look:'log709'});loadLut(Lt);changed();toast('Log → Rec.709')};box.append(lb);
    LK.LIST.filter(L=>L.id!=='log').forEach(L=>{const b=h('button','chip'+(g.look===L.id?' on':''),L.en);b.title=L.den;b.onclick=()=>{
      const s={...LK.NEUTRAL,...L.set},Lt=s.lut&&s.lut.startsWith('b:')?LK.gen(s.lut.slice(2)):null;
      Object.assign(g,{exp:0,con:1,sat:1,temp:0,lut:Lt,lutName:Lt?(LK.LUTS[s.lut.slice(2)]||[''])[0]:'',lutMix:s.lutMix,grain:s.grain,vig:s.vig,crop:s.crop,sharp:s.sharp,hdr:Math.min(1,s.hdr+s.clarity*.5),skin:s.skin||0,look:L.id});
      loadLut(Lt);changed();toast('Look: '+L.en)};box.append(b)});
    p.append(h('h4','','LOOKS (same as the camera)'),box,hint('Colour, HDR-style tone, grain, vignette, sharpness and cinema bars. Glow, flare and background blur are made in the camera.'))}
  p.append(h('h4','','ADJUST'),rng('Exposure',-2,2,.05,g.exp,v=>(v>0?'+':'')+v.toFixed(2)+' EV',v=>g.exp=v),rng('Contrast',.5,1.6,.01,g.con,v=>Math.round(v*100)+'%',v=>g.con=v),
    rng('Saturation',0,2,.01,g.sat,v=>Math.round(v*100)+'%',v=>g.sat=v),rng('Temperature (cool ↔ warm)',-1,1,.02,g.temp,v=>(v>0?'warm ':v<0?'cool ':'')+Math.round(Math.abs(v)*100),v=>g.temp=v));
  p.append(h('h4','','LUT'),hint(g.lut?`Loaded: ${g.lutName} (${g.lut.N}³)`:'Import a 3D .cube LUT (DaVinci Resolve, film looks). For LOG/flat footage use a LOG-to-Rec.709 LUT here.'));
  p.append(btns(['Import .cube',async()=>{const[f]=await pick('.cube,.CUBE');if(!f)return;try{const L=parseCube(await f.text());g.lut=L;g.lutName=f.name.replace(/\.cube$/i,'');loadLut(L);changed();toast('LUT loaded')}catch(e){toast(e.message,4000)}}],
    g.lut&&['Remove LUT',()=>{g.lut=null;g.lutName='';loadLut(null);changed()}],['Reset colour',()=>{Object.assign(g,{exp:0,con:1,sat:1,temp:0});changed()}]));
  if(g.lut)p.append(rng('LUT strength',0,1,.05,g.lutMix,v=>Math.round(v*100)+'%',v=>g.lutMix=v));
  /* colour wheels: drag a dot to tint shadows / midtones / highlights; slider = brightness; double-tap to centre */
  const wb=h('div','wheels');[['lift','Shadows (Lift)'],['gam','Midtones (Gamma)'],['gain','Highlights (Gain)']].forEach(([k,name])=>{
    const col=h('div','wcol'),wh=h('div','wheel'),dot=h('i'),sl=h('input');sl.type='range';sl.min=-1;sl.max=1;sl.step=.02;sl.value=g[k+'L']||0;
    const place=()=>{dot.style.left=(50+(g[k+'X']||0)*50)+'%';dot.style.top=(50-(g[k+'Y']||0)*50)+'%'};place();
    const setXY=e=>{const r=wh.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*2-1,y=-((e.clientY-r.top)/r.height*2-1);const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}g[k+'X']=+x.toFixed(3);g[k+'Y']=+y.toFixed(3);place()};
    wh.onpointerdown=e=>{wh.setPointerCapture(e.pointerId);setXY(e)};wh.onpointermove=e=>{if(e.buttons)setXY(e)};wh.onpointerup=()=>changed(false);
    wh.ondblclick=()=>{g[k+'X']=0;g[k+'Y']=0;place();changed(false)};sl.oninput=()=>{g[k+'L']=+sl.value};sl.onchange=()=>changed(false);
    wh.append(dot);col.append(h('b','',name),wh,sl);wb.append(col)});
  p.append(h('h4','','COLOUR WHEELS'),wb,btns(['Reset wheels',()=>{['liftX','liftY','liftL','gamX','gamY','gamL','gainX','gainY','gainL'].forEach(k=>g[k]=0);changed()}]),
    rng('Skin tone protection',0,1,.05,g.skin||0,v=>Math.round(v*100)+'%',v=>g.skin=v));
  p.append(h('h4','','FILM & LENS'),rng('HDR-style (open shadows, soft highlights)',0,1,.05,g.hdr,v=>Math.round(v*100)+'%',v=>g.hdr=v),
    rng('Sharpness',0,1,.05,g.sharp,v=>Math.round(v*100)+'%',v=>g.sharp=v),rng('Film grain',0,1,.05,g.grain,v=>Math.round(v*100)+'%',v=>g.grain=v),
    rng('Vignette',0,1,.05,g.vig,v=>Math.round(v*100)+'%',v=>g.vig=v),
    sel_('Cinema bars',[[0,'Off'],[1.85,'1.85 : 1'],[2,'2 : 1'],[2.39,'2.39 : 1 Scope'],[2.76,'2.76 : 1']],g.crop,v=>{g.crop=+v;changed(false)}));
}
function pAudio(p){
  const a=P.audio,ap=()=>applyAudio();
  p.append(sel_('Dialogue source',[['master','One master mic for the whole film'],['follow','Audio follows the picture angle']],a.mode,v=>{a.mode=v;changed()}));
  if(a.mode==='master')p.append(sel_('Master mic angle',P.cams.map(c=>[c.slot,`CAM ${c.slot} · ${c.name}`]),a.master,v=>{a.master=v;changed()}));
  p.append(rng('Dialogue level',0,2,.05,a.dlg,v=>Math.round(v*100)+'%',v=>{a.dlg=v;ap()}));
  p.append(sel_('Low cut (rumble, wind)',[[0,'Off'],[80,'80 Hz'],[120,'120 Hz'],[200,'200 Hz']],a.hp,v=>{a.hp=+v;ap();changed(false)}));
  const eq=h('div','eq');['100','300','1k','3.5k','9k'].forEach((f,i)=>{const l=h('label'),o=h('span','',(a.eq[i]>0?'+':'')+a.eq[i]),r=h('input');r.type='range';r.min=-12;r.max=12;r.step=1;r.value=a.eq[i];
    r.oninput=()=>{a.eq[i]=+r.value;o.textContent=(a.eq[i]>0?'+':'')+a.eq[i];ap()};r.onchange=()=>changed(false);l.append(o,r,h('span','',f));eq.append(l)});
  p.append(h('h4','','EQUALIZER (dB)'),eq);
  p.append(tog('Compressor (even voice levels)',a.comp,v=>{a.comp=v;ap();changed(false)}));
  p.append(tog('Noise reduction (gate between words)',a.gate,v=>{a.gate=v;ap();changed()}));
  if(a.gate)p.append(rng('Noise gate threshold',-70,-25,1,a.gthr,v=>v+' dB',v=>{a.gthr=v;ap()}));
  p.append(h('h4','','MUSIC (BGM)'));
  p.append(btns(['Import music',async()=>{const[f]=await pick('audio/*');if(!f)return;a.bgm={name:await storeFile(f,'audio','_audio',''),label:f.name};a.bgmAt=0;gesture();await loadBgm();changed()}],
    a.bgm&&['Start at playhead',()=>{a.bgmAt=T;changed()}],a.bgm&&['Remove',()=>{a.bgm=null;loadBgm();changed()}]));
  if(a.bgm){p.append(hint(`${a.bgm.label} · starts at ${fmt(a.bgmAt)}`),rng('Music level',0,1,.01,a.bgmGain,v=>Math.round(v*100)+'%',v=>{a.bgmGain=v;ap()}),
    tog('Duck music under dialogue',a.duck,v=>{a.duck=v;changed()}));if(a.duck)p.append(rng('Ducking amount',-24,-3,1,a.duckDb,v=>v+' dB',v=>a.duckDb=v))}
  p.append(h('h4','','SOUND EFFECTS'),btns(['+ Add effect at playhead',async()=>{const[f]=await pick('audio/*');if(!f)return;const s={name:await storeFile(f,'audio','_audio',''),label:f.name,at:T,gain:1};a.sfx.push(s);gesture();sfxBuf(s.name);changed()}]));
  a.sfx.slice().sort((x,y)=>x.at-y.at).forEach(s=>{const r=h('div','prow'),x=h('button','btn','✕');x.onclick=()=>{a.sfx.splice(a.sfx.indexOf(s),1);changed()};
    const go=h('button','btn','Go');go.onclick=()=>{seek(s.at);drawTL()};r.append(h('span','pn',`${s.label} @ ${fmt(s.at)}`),go,x);p.append(r)});
}
function pExport(p){
  const o=P.out,[W,H]=outSize(true);
  p.append(sel_('Format',[['16:9','16:9 · YouTube / cinema'],['9:16','9:16 · Reels / Shorts']],o.aspect,v=>{o.aspect=v;changed()}),
    sel_('Resolution',[[720,'720p'],[1080,'1080p'],[2160,'4K (2160p)']],o.h,v=>{o.h=+v;changed()}));
  if(o.h>=2160)p.append(hint('4K export: clips smaller than 4K are upscaled with extra sharpening. Real-time 4K encoding needs a strong device (a laptop or PC works best).'));
  if(o.aspect==='9:16')p.append(tog('Auto-centre the subject',o.auto,v=>{o.auto=v;changed()}));
  p.append(hint(`${W}×${H} · ${fmt(total())} · Export plays the film once in real time, so it takes ${fmt(total())}. Keep this screen on and the app open.`));
  if(exporting){const pr=h('div','prog'),i=h('i');i.id='xprog';pr.append(i);p.append(pr,btns(['Cancel export',()=>{exporting.cancel=true;finishExport()}]))}
  else p.append(btns(['Export video',exportFilm,'acc']));
  if(lastExport){const a=h('a','btn','Save video');a.href=lastExport.url;a.download=lastExport.name;const d=btns(navigator.canShare&&['Share',()=>{const f=new File([lastExport.blob],lastExport.name,{type:lastExport.blob.type});navigator.canShare({files:[f]})?navigator.share({files:[f]}).catch(()=>{}):toast('Sharing not supported')}]);d.prepend(a);
    p.append(hint(`Ready: ${lastExport.name} · ${(lastExport.blob.size/1e6).toFixed(1)} MB`),d)}
}

/* ════════ export (real time) ════════ */
async function exportFilm(){
  if(exporting||!P||!P.segs.length)return;if(!G)return toast('This browser cannot render video (WebGL2 needed)');gesture();pause();
  const mime=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1,opus','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t));
  if(!mime)return toast('Video recording is not supported in this browser');
  exporting={chunks:[]};const[W,H]=outSize(true);cv.width=W;cv.height=H;seek(0);panel();await sleep(800);
  const tr=[...cv.captureStream(30).getVideoTracks(),...A.dest.stream.getAudioTracks()];
  const rec=exporting.rec=new MediaRecorder(new MediaStream(tr),{mimeType:mime,videoBitsPerSecond:Math.min(W,H)>=2000?40e6:Math.min(W,H)>=1080?12e6:6e6,audioBitsPerSecond:192000});
  rec.ondataavailable=e=>{if(e.data.size)exporting&&exporting.chunks.push(e.data)};
  rec.onstop=()=>{const x=exporting;exporting=null;if(x.wl)x.wl.release().catch(()=>{});
    if(!x.cancel){if(lastExport)URL.revokeObjectURL(lastExport.url);const type=mime.split(';')[0],blob=new Blob(x.chunks,{type}),name=`${(P.name||'film').replace(/[^\w-]+/g,'_')}_${P.out.aspect.replace(':','x')}_${P.out.h}p.${type.includes('mp4')?'mp4':'webm'}`;
      lastExport={blob,url:URL.createObjectURL(blob),name};toast('Export finished · ఎక్స్‌పోర్ట్ పూర్తయింది',4000)}else toast('Export cancelled');tab='EXPORT';panel()};
  try{exporting.wl=await navigator.wakeLock.request('screen')}catch(e){}
  rec.start(1000);play();
}
function finishExport(){if(!exporting)return;pause();try{exporting.rec.stop()}catch(e){exporting=null;panel()}}

/* ════════ main loop ════════ */
const sc=document.createElement('canvas');sc.width=48;sc.height=27;const sx=sc.getContext('2d',{willReadFrequently:true});
function saliency(m){ /* motion + edges → horizontal centre of interest, smoothed (for 9:16 auto reframing) */
  if(!m||!m.v.videoWidth||m.v.readyState<2||++m.n%3)return;sx.drawImage(m.v,0,0,48,27);const d=sx.getImageData(0,0,48,27).data,L=new Float32Array(48*27);
  for(let i=0;i<L.length;i++)L[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;let sw=0,sxw=0;
  for(let y=1;y<26;y++)for(let x=1;x<47;x++){const i=y*48+x;let w=(Math.abs(L[i+1]-L[i-1])+Math.abs(L[i+48]-L[i-48]))*.15;if(m.prev)w+=Math.abs(L[i]-m.prev[i])*1.2;sw+=w;sxw+=w*x/47}
  m.prev=L;m.cx+=((sw>400?sxw/sw:.5)-m.cx)*.08;
}
let uiT=0;
function frame(){
  requestAnimationFrame(frame);
  if(!P||!P.segs.length){if(G){gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT)}return}
  const tot=total();
  if(playing){T=T0+(performance.now()-wall0)/1000;if(T>=tot){T=tot;if(exporting){finishExport();return}pause()}}
  const r=compose(Math.min(T,tot-1e-4)),need=new Map();
  if(r){need.set(r.a.slot,r.a);if(r.b)need.set(r.b.slot,r.b);if(!need.has(r.aud))need.set(r.aud,{g:r.a.g,speed:r.a.speed});
    if(playing){const L=locate(T),n=P.segs[L.i+1];if(n&&!need.has(n.cam)){const left=pd(P.segs[L.i])-L.local;if(left<1.5)need.set(n.cam,{g:n.in-left*n.speed,speed:n.speed})}
      if($('#allang').checked&&!exporting)for(const c of P.cams)if(!need.has(c.slot))need.set(c.slot,{g:r.a.g,speed:r.a.speed})}}
  for(const c of P.cams){const m=M[c.slot];if(!m)continue;const n=need.get(c.slot);if(n)drive(c,m,n.g,n.speed);else{m.vis=false;if(!m.v.paused)m.v.pause()}}
  if(r&&P.out.aspect==='9:16'&&P.out.auto){saliency(M[r.a.slot]);if(r.b)saliency(M[r.b.slot])}
  render(r);audioTick(r);lastT=T;
  const now=performance.now();if(now-uiT>(playing?100:250)){uiT=now;$('#tc').textContent=`${fmt(T)} / ${fmt(tot)}`;if(document.activeElement!==$('#scrub'))$('#scrub').value=tot?T/tot*10000:0;
    const pg=r&&(r.mix>.5&&r.b?r.b.slot:r.a.slot);document.querySelectorAll('#angles button').forEach(b=>b.classList.toggle('on',b.dataset.s===pg));
    if(playing)drawTL();const xp=$('#xprog');if(xp&&exporting)xp.style.width=(T/tot*100).toFixed(1)+'%'}
}
requestAnimationFrame(frame);

/* ════════ keys ════════ */
addEventListener('keydown',e=>{
  if(!P||e.target.closest('input,textarea,select')||overlay)return;
  if(e.code==='Space'){e.preventDefault();playing?pause():play()}
  else if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();pause();undo()}
  else if('123456'.includes(e.key)&&e.key){const c=P.cams[+e.key-1];if(c)angle(c.slot)}
  else if(e.code==='KeyS')split();else if(e.code==='Delete'||e.code==='Backspace')del();
  else if(e.key==='[')trim(false);else if(e.key===']')trim(true);
  else if(e.code==='ArrowLeft'&&!playing){seek(T-FR);drawTL()}else if(e.code==='ArrowRight'&&!playing){seek(T+FR);drawTL()}
});

if(!G){$('#vmsg').hidden=false;$('#vmsg').textContent='This browser cannot run the editor: WebGL2 is needed (recent Chrome, Edge, Firefox or Safari 15+).'}
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
panel();
const hk=location.hash,mt=hk.match(/take=([^&]+)/),mp=hk.match(/p=([\w]+)/);
if(mt)openTake(decodeURIComponent(mt[1]));
else if(mp){const p=await ST.get('projects',mp[1]).catch(()=>null);p?load(p):openDialog()}
else openDialog();
window.EDITOR={get P(){return P},M,A,seek,play,pause,angle,split,trim,del,syncAudio,exportFilm,openTake,load,compose,get T(){return T},get last(){return lastExport},get exporting(){return!!exporting},setTab:t=>{tab=t;panel()}};
})();
