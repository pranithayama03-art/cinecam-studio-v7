/* Grade (v6): real .cube 3D LUTs + film halation + anamorphic flare + vignette + chromatic aberration, rendered with WebGL2
   on the live preview and (optionally) into the recording. Stop-based EL-zone false colour legend. LUT library in IndexedDB. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,T=o=>CC.tools.push(o),V=$('#v');
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const D={lut:'',lutOn:false,lutMix:1,gradeRec:true,halo:0,haloThr:.72,flare:0,flareC:'blue',vig:0,ca:0,split:false,fcMode:'ire'};
for(const k in D)if(!(k in S))S[k]=D[k];
S.split=false;
const tg=(tab,k,label,o={})=>T({tab,k,label,type:'toggle',...o});
const sel=(tab,k,label,opts,o={})=>T({tab,k,label,type:'select',opts,...o});
const rg=(tab,k,label,min,max,step,fmt,o={})=>T({tab,k,label,type:'range',min,max,step,fmt,...o});
const pct=v=>Math.round(v*100)+'%';

/* ── .cube parser (3D, and 1D converted to 3D) ── */
function parseCube(txt){
  let N=0,N1=0,dmin=[0,0,0],dmax=[1,1,1],title='';const d=[];
  for(const raw of txt.split(/\r?\n/)){
    const s=raw.trim();if(!s||s[0]==='#')continue;const p=s.split(/\s+/),k=p[0].toUpperCase();
    if(k==='TITLE')title=s.slice(5).trim().replace(/^"|"$/g,'');
    else if(k==='LUT_3D_SIZE')N=+p[1];else if(k==='LUT_1D_SIZE')N1=+p[1];
    else if(k==='DOMAIN_MIN')dmin=p.slice(1,4).map(Number);else if(k==='DOMAIN_MAX')dmax=p.slice(1,4).map(Number);
    else if(k==='LUT_3D_INPUT_RANGE'||k==='LUT_1D_INPUT_RANGE'){dmin=[+p[1],+p[1],+p[1]];dmax=[+p[2],+p[2],+p[2]]}
    else if(/^[-+.\d]/.test(k)&&p.length>=3)d.push(+p[0],+p[1],+p[2]);
  }
  if(N){if(N<2||N>129||d.length!==N*N*N*3)throw new Error('Wrong number of values for LUT size '+N);return{N,data:new Float32Array(d),dmin,dmax,title}}
  if(N1){if(d.length!==N1*3)throw new Error('Wrong number of values for 1D LUT');
    const M=33,o=new Float32Array(M*M*M*3),f=(x,c)=>{const t=x*(N1-1),i=Math.min(N1-2,Math.floor(t)),a=t-i;return d[i*3+c]*(1-a)+d[(i+1)*3+c]*a};
    for(let b=0,j=0;b<M;b++)for(let g=0;g<M;g++)for(let r=0;r<M;r++,j+=3){o[j]=f(r/(M-1),0);o[j+1]=f(g/(M-1),1);o[j+2]=f(b/(M-1),2)}
    return{N:M,data:o,dmin,dmax,title}}
  throw new Error('No LUT_3D_SIZE found. Is this a .cube file?');
}

/* ── Built-in looks, generated so the app needs no extra files ── */
const sc=x=>x*x*(3-2*x),cl=x=>Math.max(0,Math.min(1,x)),mx=(a,b,t)=>a+(b-a)*t;
const BUILT={
  teal:['Teal & Orange',(r,g,b)=>{const l=.2126*r+.7152*g+.0722*b,w=sc(cl(l));return[mx(r,sc(r),.4)+.07*w-.05*(1-w),g+.01*w+.015*(1-w),mx(b,sc(b),.4)-.07*w+.06*(1-w)]}],
  bleach:['Bleach bypass',(r,g,b)=>{const l=.2126*r+.7152*g+.0722*b;return[r,g,b].map(c=>sc(mx(c,l,.55)))}],
  film:['Warm film',(r,g,b)=>[r,g,b].map((c,i)=>.035+.93*mx(c,sc(c),.35)*[1.04,1,.92][i])],
  night:['Cool night',(r,g,b)=>{const l=.2126*r+.7152*g+.0722*b;return[mx(r,l,.5)*.82,mx(g,l,.5)*.92,mx(b,l,.5)*1.05+.02]}],
  mono:['Mono contrast',(r,g,b)=>{const l=sc(.2126*r+.7152*g+.0722*b);return[l,l,l]}]
};
const gen=f=>{const N=33,o=new Float32Array(N*N*N*3);for(let b=0,j=0;b<N;b++)for(let g=0;g<N;g++)for(let r=0;r<N;r++,j+=3){const c=f(r/32,g/32,b/32);o[j]=cl(c[0]);o[j+1]=cl(c[1]);o[j+2]=cl(c[2])}return{N,data:o,dmin:[0,0,0],dmax:[1,1,1]}};

/* ── LUT library in IndexedDB (big .cube files do not fit in localStorage) ── */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('cinecam',1);r.onupgradeneeded=()=>r.result.createObjectStore('luts');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const tx=async(mode,fn)=>{const db=await idb();return new Promise((res,rej)=>{const t=db.transaction('luts',mode),q=fn(t.objectStore('luts'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
let userLuts=[];const refreshLib=async()=>{try{userLuts=(await tx('readonly',s=>s.getAllKeys())).sort()}catch(e){userLuts=[]}};

/* ── WebGL2 ── */
const gc=document.createElement('canvas');gc.id='gl';gc.hidden=true;V.after(gc);
const gl=gc.getContext('webgl2',{preserveDrawingBuffer:true,alpha:false,antialias:false});
let lut=null;
const VS=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}`;
const BRIGHT=`#version 300 es
precision mediump float;in vec2 uv;out vec4 o;uniform sampler2D v;uniform float thr;
void main(){vec3 c=texture(v,uv).rgb;float l=dot(c,vec3(.2126,.7152,.0722));o=vec4(c*smoothstep(thr,1.,l),1);}`;
const BLUR=`#version 300 es
precision mediump float;in vec2 uv;out vec4 o;uniform sampler2D t;uniform vec2 d;
void main(){vec3 s=texture(t,uv).rgb*.227;s+=(texture(t,uv+d*1.384).rgb+texture(t,uv-d*1.384).rgb)*.316;s+=(texture(t,uv+d*3.23).rgb+texture(t,uv-d*3.23).rgb)*.07;o=vec4(s,1);}`;
const FINAL=`#version 300 es
precision highp float;precision highp sampler3D;in vec2 uv;out vec4 o;
uniform sampler2D v,halo,streak;uniform sampler3D lut;
uniform float uLut,mixA,uHalo,uFlare,uVig,uCA,N,split;uniform vec3 fcol,dmin,dmax;
void main(){
  vec2 c=uv-.5;vec3 base;
  if(uCA>0.){vec2 k=c*uCA*.014;base=vec3(texture(v,uv+k).r,texture(v,uv).g,texture(v,uv-k).b);}else base=texture(v,uv).rgb;
  vec3 col=base;
  if(uLut>0.){vec3 q=clamp((col-dmin)/(dmax-dmin),0.,1.);col=mix(col,texture(lut,q*((N-1.)/N)+.5/N).rgb,mixA);}
  if(uHalo>0.){float hl=dot(texture(halo,uv).rgb,vec3(.2126,.7152,.0722));col+=hl*vec3(1.,.3,.1)*uHalo*1.8;}
  if(uFlare>0.)col+=dot(texture(streak,uv).rgb,vec3(.3,.5,.2))*fcol*uFlare*3.;
  if(uVig>0.)col*=1.-uVig*smoothstep(.12,.75,dot(c,c)*2.);
  if(split>0.&&uv.x<.5)col=texture(v,uv).rgb;
  if(split>0.&&abs(uv.x-.5)<.0015)col=vec3(1.,.7,.14);
  o=vec4(clamp(col,0.,1.),1);
}`;
let P={},vt,black,lt,fb={},sw=0,sh=0;
function prog(fs){
  const mk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
  const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,VS));gl.attachShader(p,mk(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const L={};return{p,u:(n,...a)=>{const l=L[n]!==undefined?L[n]:(L[n]=gl.getUniformLocation(p,n));if(l===null)return;
    if(a.length===1)(Number.isInteger(a[0])&&/^(v|t|halo|streak|lut)$/.test(n)?gl.uniform1i:gl.uniform1f).call(gl,l,a[0]);else if(a.length===2)gl.uniform2f(l,...a);else gl.uniform3f(l,...a)}};
}
const tex=(w,hh)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,hh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR));[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE));return t};
const fbo=(w,hh)=>{const t=tex(w,hh),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f}};
let ok=false;
if(gl)try{
  P.b=prog(BRIGHT);P.bl=prog(BLUR);P.f=prog(FINAL);
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  vt=tex(1,1);black=tex(1,1);lt=gl.createTexture();ok=true;
}catch(e){console.warn('grade: WebGL2 unavailable',e)}

function loadLut(L){
  lut=L;if(!ok||!L)return;gl.bindTexture(gl.TEXTURE_3D,lt);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB16F,L.N,L.N,L.N,0,gl.RGB,gl.FLOAT,L.data);
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR));
  [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R].forEach(k=>gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE));
}
async function selectLut(name){
  S.lut=name;CC.save();if(!name){lut=null;return}
  try{
    if(name.startsWith('b:')){const b=BUILT[name.slice(2)];if(!b)throw 0;loadLut(gen(b[1]))}
    else{const L=await tx('readonly',s=>s.get(name.slice(2)));if(!L)throw 0;loadLut(L)}
  }catch(e){lut=null;S.lut='';CC.save()}
}

const active=()=>ok&&((S.lutOn&&lut)||S.halo>0||S.flare>0||S.vig>0||S.ca>0);
const recording=()=>CC.rec.on||(CC.preroll&&CC.preroll.armed);
const FC={blue:[.35,.6,1],amber:[1,.62,.22],neutral:[.85,.85,.85]};
const pass=(pr,target,w,hh)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,w,hh);gl.useProgram(pr.p);gl.drawArrays(gl.TRIANGLES,0,3)};
const bind=(unit,t,kind=gl.TEXTURE_2D)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(kind,t)};
function render(){
  const vw=V.videoWidth,vh=V.videoHeight;if(!vw)return;
  const full=recording()&&S.gradeRec,s=full?1:Math.min(1,1280/Math.max(vw,vh)),w=Math.round(vw*s),hh=Math.round(vh*s);
  if(gc.width!==w||gc.height!==hh){gc.width=w;gc.height=hh}
  const nw=Math.max(16,w>>2),nh=Math.max(16,hh>>2);
  if(nw!==sw||nh!==sh){sw=nw;sh=nh;Object.values(fb).forEach(x=>{gl.deleteTexture(x.t);gl.deleteFramebuffer(x.f)});fb={B:fbo(sw,sh),H1:fbo(sw,sh),H2:fbo(sw,sh),S1:fbo(sw,sh),S2:fbo(sw,sh)}}
  bind(0,vt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,V);
  const blur=(src,dst,dx,dy)=>{bind(0,src.t);gl.useProgram(P.bl.p);P.bl.u('t',0);P.bl.u('d',dx/sw,dy/sh);pass(P.bl,dst.f,sw,sh)};
  if(S.halo>0||S.flare>0){
    bind(0,vt);gl.useProgram(P.b.p);P.b.u('v',0);P.b.u('thr',+S.haloThr);pass(P.b,fb.B.f,sw,sh);
    if(S.halo>0){blur(fb.B,fb.H1,1.5,0);blur(fb.H1,fb.H2,0,1.5);blur(fb.H2,fb.H1,4,0);blur(fb.H1,fb.H2,0,4)}
    if(S.flare>0){blur(fb.B,fb.S1,2,0);blur(fb.S1,fb.S2,6,0);blur(fb.S2,fb.S1,16,0);blur(fb.S1,fb.S2,40,0)}
  }
  const f=P.f;gl.useProgram(f.p);
  bind(0,vt);bind(1,S.halo>0?fb.H2.t:black);bind(2,S.flare>0?fb.S2.t:black);bind(3,lt,gl.TEXTURE_3D);
  f.u('v',0);f.u('halo',1);f.u('streak',2);f.u('lut',3);
  const L=S.lutOn&&lut;f.u('uLut',L?1:0);f.u('N',L?L.N:2);f.u('mixA',+S.lutMix);
  f.u('dmin',...(L?L.dmin:[0,0,0]));f.u('dmax',...(L?L.dmax:[1,1,1]));
  f.u('uHalo',+S.halo);f.u('uFlare',+S.flare);f.u('fcol',...(FC[S.flareC]||FC.blue));f.u('uVig',+S.vig);f.u('uCA',+S.ca);
  f.u('split',S.split&&!recording()?1:0);
  pass(f,null,w,hh);
}
const tick=()=>{
  const a=active();gc.hidden=!a;
  if(a){gc.style.transform=V.style.transform;gc.style.filter=V.style.filter;try{render()}catch(e){console.warn(e)}}
};
if(V.requestVideoFrameCallback){const cb=()=>{tick();V.requestVideoFrameCallback(cb)};V.requestVideoFrameCallback(cb)}
else{const cb=()=>{tick();requestAnimationFrame(cb)};requestAnimationFrame(cb)}
setInterval(()=>{if(!active())gc.hidden=true},500);

/* Feed the recording */
CC.recNeed.push(()=>active()&&S.gradeRec);
const base=CC.recSrc;CC.recSrc=()=>active()&&S.gradeRec?gc:(base?base():null);
CC.grade={active,parseCube};

/* ── UI: LOOK tab ── */
T({tab:'LOOK',type:'custom',render:()=>{
  const box=h('div','pre');
  if(!ok){box.append(h('div','info','WebGL2 is not available in this browser, so LUTs and lens effects cannot run.'));return box}
  const r1=h('label','row'),s=h('select');
  const opt=(v,l)=>{const o=h('option','',l);o.value=v;return o};
  s.append(opt('','None'),...Object.entries(BUILT).map(([k,[n]])=>opt('b:'+k,'★ '+n)),...userLuts.map(n=>opt('u:'+n,n)));
  s.value=S.lut;s.onchange=async()=>{await selectLut(s.value);if(s.value&&!S.lutOn){S.lutOn=true;CC.save();CC.sheet()}};
  r1.append(h('span','','LUT'),s);
  const r2=h('div','prow'),fi=h('input');fi.type='file';fi.accept='.cube,.CUBE';fi.hidden=true;
  const b=(l,fn)=>{const x=h('button','btn',l);x.onclick=fn;return x};
  fi.onchange=async()=>{
    const f=fi.files[0];if(!f)return;
    try{
      if(f.size>40e6)throw new Error('File is larger than 40 MB');
      const L=parseCube(await f.text()),name=(L.title||f.name.replace(/\.cube$/i,'')).slice(0,40);
      await tx('readwrite',st=>st.put(L,name));await refreshLib();await selectLut('u:'+name);S.lutOn=true;CC.save();
      CC.toast(`Imported ${name} · ${L.N}³`);CC.sheet();
    }catch(e){CC.toast('Could not import: '+(e.message||e),4000)}
  };
  r2.append(b('Import .cube',()=>fi.click()),fi);
  if(S.lut.startsWith('u:'))r2.append(b('Delete',async()=>{const n=S.lut.slice(2);await tx('readwrite',st=>st.delete(n));await refreshLib();await selectLut('');CC.toast('Deleted '+n);CC.sheet()}));
  box.append(r1,r2);return box;
}});
tg('LOOK','lutOn','Apply LUT',{dis:()=>!ok});
rg('LOOK','lutMix','LUT strength',0,1,.05,pct);
tg('LOOK','gradeRec','Record with LUT & lens effects',{dis:()=>!ok});
tg('LOOK','split','Before / after split (preview only)',{dis:()=>!ok});
rg('LOOK','halo','Film halation',0,1,.05,pct);rg('LOOK','haloThr','Halation threshold',.4,.95,.01,pct);
rg('LOOK','flare','Anamorphic streak flare',0,1,.05,pct);
sel('LOOK','flareC','Flare colour',[['blue','Blue'],['amber','Amber'],['neutral','Neutral']],{str:1});
rg('LOOK','vig','Vignette',0,1,.05,pct);rg('LOOK','ca','Chromatic aberration',0,1,.05,pct);
T({tab:'LOOK',type:'custom',render:()=>{const d=h('div','info');d.append(h('p','',
  'Phone video is Rec.709, so use LUTs made for Rec.709 input (creative / film-look LUTs), not LOG-to-Rec.709 conversion LUTs. Scopes and false colour measure the camera signal before the LUT. Lens effects at 4K need a recent phone.'));return d}});

/* ── EL-zone false colour legend ── */
sel('ASSIST','fcMode','False color scale',[['ire','IRE (classic)'],['stops','Stops (EL zones, 0 = 18% grey)']],{str:1});
const zl=h('div');zl.id='zleg';zl.hidden=true;
[['≤−5','#5a008c'],['−4','#1438dc'],['−3','#008ce6'],['−2','#00aa96'],['−1','#28aa3c'],['0','#808080'],['+1','#bec83c'],['+2','#f0dc28'],['CLIP','#ffffff']]
  .forEach(([t,c])=>{const i=h('i','',t);i.style.background=c;if(t==='CLIP'||t==='+2'||t==='+1')i.style.color='#000';zl.append(i)});
$('#frame').append(zl);
setInterval(()=>{zl.hidden=!(S.fc&&S.fcMode==='stops')},300);

if(S.lut)selectLut(S.lut);
refreshLib();
CC.tools.sort((a,b)=>(a.tab==='INFO')-(b.tab==='INFO'));
})();
