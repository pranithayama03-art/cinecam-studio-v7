/* Look engine (v8): WebGL2 multi-pass pipeline on the live picture, the recording and photos.
   Night noise reduction (temporal) → background blur (AI person mask or lens focus area) → HDR-style local tone + highlight
   roll-off → clarity / pro-mist → 3D LUT → contrast / saturation / warmth → halation, anamorphic flare → vignette → grain →
   cinema bars. Looks are one-tap presets from js/looks.js; every control is also adjustable in Settings → LOOK. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,T=o=>CC.tools.push(o),V=$('#v'),LK=window.LOOKS;
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const te=()=>S.lang!=='en',tr=(a,b)=>te()?a:b;
const D={...LK.NEUTRAL,gradeRec:true,split:false,fcMode:'ire',lookId:'natural',lookAmt:1,bokehMode:'auto',focusR:.22,stab:0,
  liftX:0,liftY:0,liftL:0,gamX:0,gamY:0,gamL:0,gainX:0,gainY:0,gainL:0};
for(const k in D)if(!(k in S))S[k]=D[k];
S.split=false;
const tg=(tab,k,label,o={})=>T({tab,k,label,type:'toggle',...o});
const sel=(tab,k,label,opts,o={})=>T({tab,k,label,type:'select',opts,...o});
const rg=(tab,k,label,min,max,step,fmt,o={})=>T({tab,k,label,type:'range',min,max,step,fmt,...o});
const btn=(tab,label,fn,o={})=>T({tab,label,type:'btn',fn,...o});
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

/* ── user LUT library in IndexedDB ── */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('cinecam',1);r.onupgradeneeded=()=>r.result.createObjectStore('luts');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const tx=async(mode,fn)=>{const db=await idb();return new Promise((res,rej)=>{const t=db.transaction('luts',mode),q=fn(t.objectStore('luts'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
let userLuts=[];const refreshLib=async()=>{try{userLuts=(await tx('readonly',s=>s.getAllKeys())).sort()}catch(e){userLuts=[]}};

/* ══════════ WebGL2 ══════════ */
const gc=document.createElement('canvas');gc.id='gl';gc.hidden=true;V.after(gc);
const gl=gc.getContext('webgl2',{preserveDrawingBuffer:true,alpha:false,antialias:false});
let ok=false,lut=null,P={},vt,stillT,black,white,lt,maskT,F={},prevOk=false;
const VS=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}`;
const DN=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D cur,prev;uniform vec2 px;uniform float amt;
void main(){vec3 c=texture(cur,uv).rgb,a=texture(cur,uv+vec2(px.x,0.)).rgb,b=texture(cur,uv-vec2(px.x,0.)).rgb,d=texture(cur,uv+vec2(0.,px.y)).rgb,e=texture(cur,uv-vec2(0.,px.y)).rgb;
vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e)));vec3 p=clamp(texture(prev,uv).rgb,mn-.025,mx+.025);float df=length(c-p);
o=vec4(mix(c,p,amt*.9*exp(-df*df*70.)),1.);}`;
const DOWN=`#version 300 es
precision mediump float;in vec2 uv;out vec4 o;uniform sampler2D t;uniform vec2 px;
void main(){o=vec4((texture(t,uv+px*vec2(-1.,-1.)).rgb+texture(t,uv+px*vec2(1.,-1.)).rgb+texture(t,uv+px*vec2(-1.,1.)).rgb+texture(t,uv+px*vec2(1.,1.)).rgb)*.25,1.);}`;
const BRIGHT=`#version 300 es
precision mediump float;in vec2 uv;out vec4 o;uniform sampler2D t;uniform float thr;
void main(){vec3 c=texture(t,uv).rgb;float l=dot(c,vec3(.2126,.7152,.0722));o=vec4(c*smoothstep(thr,1.,l),1.);}`;
const BLUR=`#version 300 es
precision mediump float;in vec2 uv;out vec4 o;uniform sampler2D t;uniform vec2 d;
void main(){vec3 s=texture(t,uv).rgb*.227;s+=(texture(t,uv+d*1.384).rgb+texture(t,uv-d*1.384).rgb)*.316;s+=(texture(t,uv+d*3.23).rgb+texture(t,uv-d*3.23).rgb)*.07;o=vec4(s,1.);}`;
const STAB=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D t;uniform vec3 st;
void main(){o=vec4(texture(t,(uv-.5)/st.x+.5+st.yz).rgb,1.);}`;
const FINAL=`#version 300 es
precision highp float;precision highp sampler3D;in vec2 uv;out vec4 o;
uniform sampler2D base,qb,bk,halo,streak,mask;uniform sampler3D lut;
uniform vec2 bpx,res,foc;uniform vec3 fcol,dmin,dmax,uLift,uGam,uGain,stab;
uniform float uLut,mixA,N,uHalo,uFlare,uVig,uCA,uGrain,uMist,uHdr,uClar,uSharp,uBokeh,uAi,uCrop,uCon,uSat,uTemp,split,frame,focR,uSkin,uLight;
const vec3 W=vec3(.2126,.7152,.0722);
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 shoulder(vec3 x){vec3 k=vec3(.78);return mix(x,k+(1.-k)*(1.-exp(-(x-k)/(1.-k))),step(k,x));}
/* skin tones sit in a small region of the chroma plane, for every skin colour; brightness limits keep out walls and highlights */
float skinMask(vec3 c){float y=dot(c,W);vec2 d=(vec2((c.b-y)*.564,(c.r-y)*.713)-vec2(-.068,.10))/vec2(.06,.055);
  return (1.-smoothstep(.6,1.2,length(d)))*smoothstep(.08,.2,y)*(1.-smoothstep(.9,.99,y));}
void main(){
  vec2 c=uv-.5,suv=(uv-.5)/stab.x+.5+stab.yz;vec3 col; /* suv: where this pixel was in the camera picture before stabilization */
  if(uCA>0.){vec2 k=c*uCA*.014;col=vec3(texture(base,uv+k).r,texture(base,uv).g,texture(base,uv-k).b);}else col=texture(base,uv).rgb;
  vec3 orig=col;
  if(uSharp>0.){vec3 n=texture(base,uv+vec2(bpx.x,0.)).rgb+texture(base,uv-vec2(bpx.x,0.)).rgb+texture(base,uv+vec2(0.,bpx.y)).rgb+texture(base,uv-vec2(0.,bpx.y)).rgb;col+=(col-n*.25)*uSharp*1.6;}
  float m=1.;if(uBokeh>0.||uLight>0.){if(uAi>.5)m=texture(mask,suv).r;else{vec2 d=(suv-foc)*vec2(res.x/res.y,1.);m=1.-smoothstep(focR,focR*2.4,length(d));}}
  if(uBokeh>0.){vec3 bg=texture(bk,uv).rgb;bg+=max(bg-.62,0.)*1.3;col=mix(col,bg,(1.-m)*uBokeh);}
  vec3 q=texture(qb,uv).rgb;
  if(uHdr>0.){float la=max(dot(q,W),.03);float g=clamp(pow(.42/la,.5),.6,2.2);col*=mix(1.,g,uHdr*.8);col=shoulder(col);}
  if(uClar>0.)col+=(col-q)*uClar*.9;
  if(uMist>0.)col=mix(col,1.-(1.-col)*(1.-q*.8),uMist*.55);
  if(uLight>0.){col=col*(1.+.4*uLight*m)+vec3(.03,.017,0.)*uLight*m;col*=1.-.22*uLight*(1.-m);} /* subject light: brighter, warmer subject; slightly darker surroundings */
  col=clamp(col,0.,1.);
  vec3 nat=col;float sk=uSkin>0.?skinMask(orig):0.;
  if(uLut>0.){vec3 qq=clamp((col-dmin)/(dmax-dmin),0.,1.);col=mix(col,texture(lut,qq*((N-1.)/N)+.5/N).rgb,mixA);}
  col=col+uLift*(1.-col);col=pow(max(col,0.),exp2(-uGam));col*=1.+uGain; /* colour wheels: lift (shadows), gamma (mids), gain (highlights) */
  col=(col-.5)*uCon+.5;float l=dot(col,W);col=mix(vec3(l),col,uSat);col*=vec3(1.+uTemp*.1,1.+uTemp*.02,1.-uTemp*.1);
  if(sk>0.)col=mix(col,nat,sk*uSkin); /* skin protection: faces keep their natural colour under strong looks */
  if(uHalo>0.){float hl=dot(texture(halo,uv).rgb,W);col+=hl*vec3(1.,.3,.1)*uHalo*1.8;}
  if(uFlare>0.)col+=dot(texture(streak,uv).rgb,vec3(.3,.5,.2))*fcol*uFlare*3.;
  if(uVig>0.)col*=1.-uVig*smoothstep(.12,.75,dot(c,c)*2.);
  col=clamp(col,0.,1.);
  if(uGrain>0.){float s=max(1.,res.y/900.);float n=hash(floor(uv*res/s)+frame*vec2(17.31,9.73));float lu=dot(col,W);col+=(n-.5)*uGrain*.18*(1.-abs(lu-.45)*1.3);}
  if(uCrop>0.){float ar=res.x/res.y;if(uCrop>ar){if(abs(c.y)>ar/uCrop*.5)col=vec3(0.);}else if(abs(c.x)>uCrop/ar*.5)col=vec3(0.);}
  if(split>0.&&uv.x<.5)col=orig;
  if(split>0.&&abs(uv.x-.5)<.0015)col=vec3(1.,.7,.14);
  o=vec4(clamp(col,0.,1.),1.);
}`;
const SAMP={stab:{t:0},dn:{cur:0,prev:1},down:{t:0},bright:{t:0},blur:{t:0},final:{base:0,qb:1,bk:2,halo:3,streak:4,mask:5,lut:6}};
function prog(fs,samp){
  const mk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
  const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,VS));gl.attachShader(p,mk(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);for(const n in samp){const l=gl.getUniformLocation(p,n);if(l)gl.uniform1i(l,samp[n])}
  const L={};return{p,u:(n,...a)=>{const l=n in L?L[n]:(L[n]=gl.getUniformLocation(p,n));if(l===null)return;
    if(a.length===1)gl.uniform1f(l,a[0]);else if(a.length===2)gl.uniform2f(l,a[0],a[1]);else gl.uniform3f(l,a[0],a[1],a[2])}};
}
const tex=(w,hh,fmt)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  if(fmt==='r8')gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,hh,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(w*hh).fill(255));
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,hh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR));[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE));return t};
function fbo(name,w,hh){const x=F[name];if(x&&x.w===w&&x.h===hh)return x;if(x){gl.deleteTexture(x.t);gl.deleteFramebuffer(x.f)}
  const t=tex(w,hh),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return F[name]={t,f,w,h:hh}}
if(gl)try{
  P.stab=prog(STAB,SAMP.stab);P.dn=prog(DN,SAMP.dn);P.down=prog(DOWN,SAMP.down);P.bright=prog(BRIGHT,SAMP.bright);P.blur=prog(BLUR,SAMP.blur);P.final=prog(FINAL,SAMP.final);
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  vt=tex(1,1);stillT=tex(1,1);black=tex(1,1);white=tex(1,1,'r8');maskT=tex(1,1,'r8');lt=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,black);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
  ok=true;loadLut({N:2,data:new Float32Array([0,0,0,1,0,0,0,1,0,1,1,0,0,0,1,1,0,1,0,1,1,1,1,1]),dmin:[0,0,0],dmax:[1,1,1]});lut=null; /* identity, so the sampler is never empty */
}catch(e){console.warn('grade: WebGL2 unavailable',e)}

function loadLut(L){
  lut=L;if(!ok||!L)return;gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_3D,lt);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB16F,L.N,L.N,L.N,0,gl.RGB,gl.FLOAT,L.data);
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR));
  [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R].forEach(k=>gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE));
}
async function selectLut(name){
  S.lut=name;CC.save();if(!name){lut=null;return}
  try{if(name.startsWith('b:')){const L=LK.gen(name.slice(2));if(!L)throw 0;loadLut(L)}else{const L=await tx('readonly',s=>s.get(name.slice(2)));if(!L)throw 0;loadLut(L)}}
  catch(e){lut=null;S.lut='';CC.save()}
}

/* effective values: every effect is scaled by the look strength */
const A=()=>+S.lookAmt;
const E=k=>Math.max(0,+S[k]||0)*A();
const WK=['liftX','liftY','liftL','gamX','gamY','gamL','gainX','gainY','gainL'];
const active=()=>!!ok&&!!((S.lutOn&&lut)||['halo','flare','vig','ca','grain','mist','hdr','clarity','sharp','bokeh','nr','light','stab'].some(k=>+S[k]>0)||+S.crop>0||+S.gCon!==1||+S.gSat!==1||+S.gTemp!==0||WK.some(k=>+S[k]));
/* colour wheel position (x, y in the unit circle, 0° = red at the top) + its brightness → an RGB adjustment */
const hsv=h=>[5,3,1].map(n=>{const k=(n+h/60)%6;return 1-Math.max(0,Math.min(k,4-k,1))});
const wheel=(x,y,l,str,lum)=>{const r=Math.min(1,Math.hypot(x,y)),c=hsv((Math.atan2(x,y)*180/Math.PI+360)%360),m=(c[0]+c[1]+c[2])/3;return c.map(v=>(v-m)*r*str+l*lum)};
const recording=()=>CC.rec.on||(CC.preroll&&CC.preroll.armed);
const FC={blue:[.35,.6,1],amber:[1,.62,.22],neutral:[.85,.85,.85]};
const pass=(pr,f,w,hh)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f?f.f:null);gl.viewport(0,0,w,hh);gl.useProgram(pr.p);gl.drawArrays(gl.TRIANGLES,0,3)};
const bind=(unit,t,kind=gl.TEXTURE_2D)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(kind,t)};
let frameN=0;

/* render one image (video frame or photo) of size sw×sh from texture src into the canvas at W×H */
function renderTo(src,sw,sh,W,H,o={}){
  if(gc.width!==W||gc.height!==H){gc.width=W;gc.height=H}
  const nr=o.still?0:E('nr'),bok=E('bokeh'),hdr=E('hdr'),cla=E('clarity'),mist=E('mist'),halo=E('halo'),flare=E('flare');
  let base=src,bw=sw,bh=sh;
  const sz=!o.still&&+S.stab>0?STB.z:1,sx=sz>1?STB.off.x:0,sy=sz>1?STB.off.y:0;
  if(sz>1){const s0=fbo('STB',W,H);bind(0,src);gl.useProgram(P.stab.p);P.stab.u('st',sz,sx,sy);pass(P.stab,s0,W,H);base=s0.t;bw=W;bh=H}
  if(F.dnW!==W||F.dnH!==H){prevOk=false;F.dnW=W;F.dnH=H}
  if(nr>0){const cur=fbo(F.flip?'D0':'D1',W,H),prv=fbo(F.flip?'D1':'D0',W,H);
    bind(0,base);bind(1,prevOk&&prv.w===W?prv.t:base);gl.useProgram(P.dn.p);P.dn.u('px',1/bw,1/bh);P.dn.u('amt',prevOk?nr:0);pass(P.dn,cur,W,H);
    F.flip=!F.flip;prevOk=true;base=cur.t;bw=W;bh=H}
  else prevOk=false;
  const qw=Math.max(16,W>>2),qh=Math.max(16,H>>2);
  const blur=(a,b,dx,dy)=>{bind(0,a.t);gl.useProgram(P.blur.p);P.blur.u('d',dx/qw,dy/qh);pass(P.blur,b,qw,qh)};
  let QB=null,BK=null,HL=null,ST=null;
  if(hdr>0||cla>0||mist>0||bok>0){
    const q=fbo('Q',qw,qh);bind(0,base);gl.useProgram(P.down.p);P.down.u('px',1/bw,1/bh);pass(P.down,q,qw,qh);
    const a=fbo('QB1',qw,qh),b=fbo('QB2',qw,qh);blur(q,a,1.5,0);blur(a,b,0,1.5);QB=b;
    if(bok>0){const c=fbo('BK1',qw,qh),d=fbo('BK2',qw,qh);blur(b,c,3,0);blur(c,d,0,3);blur(d,c,6,0);blur(c,d,0,6);BK=d}
  }
  if(halo>0||flare>0){
    const B=fbo('B',qw,qh);bind(0,base);gl.useProgram(P.bright.p);P.bright.u('thr',+S.haloThr);pass(P.bright,B,qw,qh);
    if(halo>0){const a=fbo('H1',qw,qh),b=fbo('H2',qw,qh);blur(B,a,1.5,0);blur(a,b,0,1.5);blur(b,a,4,0);blur(a,b,0,4);HL=b}
    if(flare>0){const a=fbo('S1',qw,qh),b=fbo('S2',qw,qh);blur(B,a,2,0);blur(a,b,6,0);blur(b,a,16,0);blur(a,b,40,0);ST=b}
  }
  const f=P.final;gl.useProgram(f.p);
  bind(0,base);bind(1,QB?QB.t:black);bind(2,BK?BK.t:black);bind(3,HL?HL.t:black);bind(4,ST?ST.t:black);
  const ai=(bok>0||E('light')>0)&&useAI();bind(5,ai?maskT:white);bind(6,lt,gl.TEXTURE_3D);
  const L=S.lutOn&&lut,amt=A();
  f.u('uLut',L?1:0);f.u('N',L?L.N:2);f.u('mixA',(+S.lutMix)*amt);f.u('dmin',...(L?L.dmin:[0,0,0]));f.u('dmax',...(L?L.dmax:[1,1,1]));
  f.u('uHalo',halo);f.u('uFlare',flare);f.u('fcol',...(FC[S.flareC]||FC.blue));f.u('uVig',E('vig'));f.u('uCA',E('ca'));f.u('uGrain',E('grain'));
  f.u('uMist',QB?mist:0);f.u('uHdr',QB?hdr:0);f.u('uClar',QB?cla:0);f.u('uSharp',E('sharp'));f.u('uBokeh',BK?bok:0);f.u('uAi',ai?1:0);
  /* where the subject is: a tracked face (face tracking on), else the focus point (tap); mirrored front-camera preview flips x */
  const mir=/scaleX\(-1\)/.test(V.style.transform||''),fc=S.track&&CC.face&&performance.now()-CC.face.t<900?CC.face:null;
  if(fc){f.u('foc',fc.x+fc.w/2,fc.y+fc.h/2);f.u('focR',Math.max(.1,fc.h*.9))}
  else{let fx=mir?1-CC.focus.x:CC.focus.x,fy=CC.focus.y;if(sz>1){fx=(fx-.5)/sz+.5+sx;fy=(fy-.5)/sz+.5+sy}f.u('foc',fx,fy);f.u('focR',+S.focusR)}
  f.u('stab',sz,sx,sy);f.u('uSkin',E('skin'));f.u('uLight',E('light'));
  f.u('uLift',...wheel(+S.liftX,+S.liftY,+S.liftL,.12,.1));f.u('uGam',...wheel(+S.gamX,+S.gamY,+S.gamL,.35,.4));f.u('uGain',...wheel(+S.gainX,+S.gainY,+S.gainL,.25,.3));
  f.u('uCrop',+S.crop||0);f.u('uCon',1+((+S.gCon)-1)*amt);f.u('uSat',1+((+S.gSat)-1)*amt);f.u('uTemp',(+S.gTemp)*amt);
  f.u('bpx',1/bw,1/bh);f.u('res',W,H);f.u('frame',(frameN=(frameN+1)%977));f.u('split',S.split&&!recording()&&!o.still?1:0);
  pass(f,null,W,H);
}
function renderVideo(){
  const vw=V.videoWidth,vh=V.videoHeight;if(!vw)return;
  const full=recording()&&S.gradeRec,s=full?1:Math.min(1,1280/Math.max(vw,vh)),W=Math.round(vw*s),H=Math.round(vh*s);
  bind(0,vt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,V);
  renderTo(vt,vw,vh,W,H);
}

/* ══════════ AI person mask (MediaPipe, loaded from the internet the first time it is used) ══════════ */
const MP='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODELS=['https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
  'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square/resolve/main/selfie_segmenter.tflite'];
const AI={state:'off',seg:null,busy:false,last:0,inv:null,votes:0,m8:null,w:0,h:0,err:'',fails:0};
let mpP=null;CC.mp=()=>mpP||(mpP=(async()=>{const mod=await import(MP+'/vision_bundle.mjs');return{mod,fs:await mod.FilesetResolver.forVisionTasks(MP+'/wasm')}})().catch(e=>{mpP=null;throw e}));
const aiC=document.createElement('canvas'),aiX=aiC.getContext('2d',{willReadFrequently:false});
const useAI=()=>AI.state==='ready'&&S.bokehMode!=='lens'&&AI.m8;
async function aiLoad(force){
  if(force&&AI.state==='failed'&&!AI.seg)AI.state='off';
  if(AI.state!=='off'||S.bokehMode==='lens')return;
  if(!navigator.onLine){AI.state='failed';AI.err='offline';CC.toast(tr('AI బ్లర్‌కి మొదటిసారి ఇంటర్నెట్ కావాలి. ప్రస్తుతం లెన్స్ బ్లర్ వాడుతున్నాం.','AI blur needs internet the first time. Using lens blur for now.'),4500);return}
  AI.state='loading';CC.toast(tr('AI బ్యాక్‌గ్రౌండ్ బ్లర్ లోడ్ అవుతోంది…','Loading AI background blur…'),3500);
  try{
    const{mod,fs}=await CC.mp();let seg=null,err=null;
    for(const url of MODELS){for(const delegate of ['GPU','CPU']){try{seg=await mod.ImageSegmenter.createFromOptions(fs,{baseOptions:{modelAssetPath:url,delegate},runningMode:'VIDEO',outputCategoryMask:false,outputConfidenceMasks:true});break}catch(e){err=e}}if(seg)break}
    if(!seg)throw err||new Error('model not loaded');
    AI.seg=seg;AI.state='ready';AI.fails=0;CC.toast(tr('AI బ్లర్ సిద్ధం: వ్యక్తి షార్ప్, వెనుక బ్లర్','AI blur ready: person sharp, background blurred'),3000);
  }catch(e){AI.state='failed';AI.err=String(e&&e.message||e);CC.toast(tr('AI బ్లర్ లోడ్ కాలేదు. లెన్స్ బ్లర్ వాడుతున్నాం.','AI blur could not load. Using lens blur.'),4500);console.warn('AI blur',e)}
}
/* segment a small copy of the frame; keep the person probability as an 8-bit texture (smoothed over time) */
function aiSegment(img,iw,ih,stillMode){
  if(AI.state!=='ready'||!iw)return false;
  const w=256,hh=Math.max(64,Math.round(256*ih/iw));if(aiC.width!==w||aiC.height!==hh){aiC.width=w;aiC.height=hh;AI.m8=null}
  aiX.drawImage(img,0,0,w,hh);let got=false;
  try{AI.seg.segmentForVideo(aiC,performance.now(),r=>{
    const ms=r&&r.confidenceMasks;if(!ms||!ms.length)return;const m=ms.length>1?ms[1]:ms[0],f=m.getAsFloat32Array(),n=f.length,mw=m.width||w,mh=m.height||hh;
    if(ms.length===1&&AI.votes<12){let cIn=0,cOut=0,ni=0,no=0;for(let y=0;y<mh;y+=4)for(let x=0;x<mw;x+=4){const v=f[y*mw+x],ed=x<mw*.15||x>mw*.85||y<mh*.1;if(ed){cOut+=v;no++}else if(x>mw*.3&&x<mw*.7&&y>mh*.3){cIn+=v;ni++}}
      AI.votes++;if(ni&&no)AI.inv=(cIn/ni)<(cOut/no)}
    const inv=ms.length===1&&AI.inv===true;if(!AI.m8||AI.m8.length!==n||stillMode){AI.m8=new Uint8Array(n);AI.w=mw;AI.h=mh}
    const k=stillMode?1:.55;for(let i=0;i<n;i++){const v=inv?1-f[i]:f[i];AI.m8[i]=AI.m8[i]*(1-k)+v*255*k}
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,maskT);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,mw,mh,0,gl.RED,gl.UNSIGNED_BYTE,AI.m8);got=true;
  })}catch(e){if(++AI.fails>20){AI.state='failed';AI.err=String(e&&e.message||e);CC.toast(tr('AI బ్లర్ ఆగిపోయింది. లెన్స్ బ్లర్ వాడుతున్నాం.','AI blur stopped. Using lens blur.'))}}
  return got;
}

/* ══════════ digital stabilization (image based) ══════════
   Each frame is shrunk to 96×54 and matched against the previous one (±8 px search, sub-pixel refine) to find how far the
   picture moved. The camera path is smoothed; the difference between the real and the smooth path is undone by shifting
   the picture inside a 12% crop. Handles hand shake (up / down / left / right); slow pans pass through. */
const STB={z:1.12,prev:null,pos:{x:0,y:0},sm:{x:0,y:0},off:{x:0,y:0},w:96,h:54,c:document.createElement('canvas')};
STB.c.width=STB.w;STB.c.height=STB.h;const stx=STB.c.getContext('2d',{willReadFrequently:true});
STB.reset=()=>{STB.prev=null;STB.pos={x:0,y:0};STB.sm={x:0,y:0};STB.off={x:0,y:0}};
CC.stab=STB;CC.on('start',STB.reset);
function stabStep(){
  const W=STB.w,H=STB.h;stx.drawImage(V,0,0,W,H);const d=stx.getImageData(0,0,W,H).data,L=new Float32Array(W*H);
  for(let i=0;i<L.length;i++)L[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
  const P0=STB.prev;STB.prev=L;if(!P0)return;
  let tex=0;for(let y=1;y<H;y+=3)for(let x=1;x<W;x+=3)tex+=Math.abs(L[y*W+x]-L[y*W+x-1])+Math.abs(L[y*W+x]-L[(y-1)*W+x]);tex/=(H/3)*(W/3);
  const R=8,N2=2*R+1,C=new Float32Array(N2*N2);let best=Infinity,bx=0,by=0,n=0;
  for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){let s=0;n=0;
    for(let y=R+1;y<H-R-1;y+=2)for(let x=R+1;x<W-R-1;x+=2){s+=Math.abs(L[y*W+x]-P0[(y-dy)*W+x-dx]);n++}
    C[(dy+R)*N2+dx+R]=s;if(s<best){best=s;bx=dx;by=dy}}
  let fx=0,fy=0;
  if(tex>1.5&&best/n<22){ /* enough detail and a clear match; otherwise (dark, flat or a cut) assume no movement */
    const at=(x,y)=>C[(y+R)*N2+x+R],sub=(a,b,c)=>{const q=a-2*b+c;return q>0?Math.max(-.5,Math.min(.5,.5*(a-c)/q)):0};
    fx=bx+(Math.abs(bx)<R?sub(at(bx-1,by),best,at(bx+1,by)):0);fy=by+(Math.abs(by)<R?sub(at(bx,by-1),best,at(bx,by+1)):0);
  }else{STB.sm.x=STB.pos.x;STB.sm.y=STB.pos.y}
  STB.pos.x+=fx/W;STB.pos.y+=fy/H;
  const a=.8+.17*Math.min(1,+S.stab),mx=(1-1/STB.z)/2;
  STB.sm.x=STB.sm.x*a+STB.pos.x*(1-a);STB.sm.y=STB.sm.y*a+STB.pos.y*(1-a);
  let ox=STB.pos.x-STB.sm.x,oy=STB.pos.y-STB.sm.y;
  if(Math.abs(ox)>mx){ox=Math.sign(ox)*mx;STB.sm.x=STB.pos.x-ox}if(Math.abs(oy)>mx){oy=Math.sign(oy)*mx;STB.sm.y=STB.pos.y-oy}
  STB.off={x:ox,y:oy};
}

/* ══════════ main loop ══════════ */
let fpsN=0,fpsT=performance.now();CC.lookFps=0;
const tick=()=>{
  const a=active();gc.hidden=!a;
  if(a){gc.style.transform=V.style.transform;gc.style.filter=V.style.filter;
    if((E('bokeh')>0||E('light')>0)&&S.bokehMode!=='lens'){if(AI.state==='off')aiLoad();else if(AI.state==='ready'&&performance.now()-AI.last>60){AI.last=performance.now();aiSegment(V,V.videoWidth,V.videoHeight,false)}}
    if(+S.stab>0&&!busyStill)try{stabStep()}catch(e){}
    if(!busyStill)try{renderVideo();fpsN++}catch(e){console.warn(e)}}
  const n=performance.now();if(n-fpsT>1000){CC.lookFps=a?fpsN*1000/(n-fpsT):0;fpsN=0;fpsT=n}
};
let busyStill=false;
if(V.requestVideoFrameCallback){const cb=()=>{tick();V.requestVideoFrameCallback(cb)};V.requestVideoFrameCallback(cb)}
else{const cb=()=>{tick();requestAnimationFrame(cb)};requestAnimationFrame(cb)}
setInterval(()=>{if(!active())gc.hidden=true},500);

/* feed the recording */
CC.recNeed.push(()=>active()&&S.gradeRec);
const base0=CC.recSrc;CC.recSrc=()=>active()&&S.gradeRec?gc:(base0?base0():null);

/* photos get the same look, at full photo resolution (up to the GPU texture limit) */
CC.processStill=async blob=>{
  if(!active()||!S.gradeRec)return blob;
  let bmp;try{bmp=await createImageBitmap(blob,{imageOrientation:'from-image'})}catch(e){try{bmp=await createImageBitmap(blob)}catch(x){return blob}}
  const lim=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),8192),s=Math.min(1,lim/Math.max(bmp.width,bmp.height)),W=Math.round(bmp.width*s),H=Math.round(bmp.height*s);
  busyStill=true;
  try{
    if(E('bokeh')>0&&useAI())aiSegment(bmp,bmp.width,bmp.height,true);
    bind(0,stillT);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bmp);
    renderTo(stillT,bmp.width,bmp.height,W,H,{still:true});
    const out=await new Promise(r=>gc.toBlob(r,'image/jpeg',.95));return out||blob;
  }catch(e){console.warn('still look',e);return blob}
  finally{busyStill=false;prevOk=false;if(bmp.close)bmp.close()}
};

/* ══════════ looks ══════════ */
function applyLook(id,quiet){
  const L=LK.get(id);if(!L)return;Object.assign(S,LK.NEUTRAL,L.set,{lookId:id});
  S.lookAmt=1;CC.save();selectLut(S.lut);
  if((E('bokeh')>0||E('light')>0)&&S.bokehMode!=='lens')aiLoad(true);
  if(!quiet)CC.toast(tr(`లుక్: ${L.te}. ${L.dte}`,`Look: ${L.en}. ${L.den}`),3200);
  CC.emit('look',id);
}
/* speed check: how many frames per second this phone can render the current look at the full recording size */
function bench(){
  if(!ok||!V.videoWidth||!active())return 0;const vw=V.videoWidth,vh=V.videoHeight;busyStill=true;let n=0,t0=0;
  const px=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); /* a 1-pixel read waits until the GPU has really finished (gl.finish does not in Chrome) */
  try{bind(0,vt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,V);renderTo(vt,vw,vh,vw,vh);sync();
    t0=performance.now();do{bind(0,vt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,V);renderTo(vt,vw,vh,vw,vh);sync();n++}while(n<3&&performance.now()-t0<150);
    return 1000/((performance.now()-t0)/n);
  }catch(e){return 0}finally{busyStill=false;prevOk=false}
}
/* the current camera frame through the look at full quality (timelapse frames); returns the canvas holding it */
function frameFull(){
  if(!ok||!V.videoWidth)return null;busyStill=true;
  try{bind(0,vt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,V);renderTo(vt,V.videoWidth,V.videoHeight,V.videoWidth,V.videoHeight,{still:true});return gc}
  catch(e){return null}finally{busyStill=false;prevOk=false}
}
CC.grade={active,parseCube,applyLook,get ai(){return AI.state},aiLoad,get ok(){return ok},renderTo,bench,frameFull};

/* ══════════ Settings → LOOK ══════════ */
T({tab:'LOOK',type:'custom',ess:1,render:()=>{
  const box=h('div','lookgrid');
  LK.LIST.forEach(L=>{const b=h('button','lk'+(S.lookId===L.id?' on':''));b.append(h('b','',te()?L.te:L.en),h('small','',te()?L.dte:L.den));b.onclick=()=>{applyLook(L.id);CC.sheet()};box.append(b)});
  if(!ok)box.prepend(h('div','info',tr('ఈ బ్రౌజర్‌లో WebGL2 లేదు, కాబట్టి లుక్స్ పనిచేయవు.','WebGL2 is not available in this browser, so looks cannot run.')));
  return box;
}});
rg('LOOK','lookAmt','Look strength',0,1,.05,pct,{ess:1});
rg('LOOK','bokeh','Background blur (5D portrait)',0,1,.05,pct,{ess:1,on:v=>{if(v>0&&S.bokehMode!=='lens')aiLoad(true)}});
sel('LOOK','bokehMode','Background blur method',[['auto','Auto: AI person, else lens'],['ai','AI person (needs internet once)'],['lens','Lens: sharp around the focus point']],{str:1,ess:1,on:v=>{if(v!=='lens'&&E('bokeh')>0)aiLoad(true)}});
rg('LOOK','focusR','Sharp area size (lens blur)',.08,.5,.01,pct);
sel('LOOK','crop','Cinema bars (recorded)',[[0,'Off'],[1.85,'1.85 : 1 Flat'],[2,'2 : 1'],[2.39,'2.39 : 1 Scope'],[2.76,'2.76 : 1 Ultra']],{ess:1});
tg('LOOK','gradeRec','Record with the look (video and photos)',{dis:()=>!ok,ess:1});
tg('LOOK','split','Before / after split (preview only)',{dis:()=>!ok});
rg('LOOK','hdr','HDR-style dynamic range',0,1,.05,pct);
rg('LOOK','nr','Night noise reduction',0,1,.05,pct);
rg('LOOK','clarity','Clarity (local contrast)',0,1,.05,pct);
rg('LOOK','sharp','Sharpness',0,1,.05,pct);
rg('LOOK','mist','Pro-mist glow',0,1,.05,pct);
rg('LOOK','halo','Film halation',0,1,.05,pct);rg('LOOK','haloThr','Halation threshold',.4,.95,.01,pct);
rg('LOOK','flare','Anamorphic streak flare',0,1,.05,pct);
sel('LOOK','flareC','Flare colour',[['blue','Blue'],['amber','Amber'],['neutral','Neutral']],{str:1});
rg('LOOK','grain','Film grain',0,1,.05,pct);
rg('LOOK','vig','Vignette',0,1,.05,pct);rg('LOOK','ca','Chromatic aberration',0,1,.05,pct);
rg('LOOK','skin','Skin tone protection',0,1,.05,pct,{ess:1});
rg('LOOK','light','Subject light (portrait lighting)',0,1,.05,pct,{ess:1,on:v=>{if(v>0&&S.bokehMode!=='lens')aiLoad(true)}});
T({tab:'LOOK',type:'custom',render:()=>{
  const box=h('div','wheels');
  [['lift',tr('నీడలు (Lift)','Shadows (Lift)')],['gam',tr('మధ్య టోన్లు (Gamma)','Midtones (Gamma)')],['gain',tr('ప్రకాశం (Gain)','Highlights (Gain)')]].forEach(([k,name])=>{
    const col=h('div','wcol'),wh=h('div','wheel'),dot=h('i'),sl=h('input');sl.type='range';sl.min=-1;sl.max=1;sl.step=.02;sl.value=S[k+'L'];
    const place=()=>{dot.style.left=(50+S[k+'X']*50)+'%';dot.style.top=(50-S[k+'Y']*50)+'%'};place();
    const setXY=e=>{const r=wh.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*2-1,y=-((e.clientY-r.top)/r.height*2-1);const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}S[k+'X']=+x.toFixed(3);S[k+'Y']=+y.toFixed(3);place()};
    wh.onpointerdown=e=>{wh.setPointerCapture(e.pointerId);setXY(e)};wh.onpointermove=e=>{if(e.buttons)setXY(e)};wh.onpointerup=()=>CC.save();
    wh.ondblclick=()=>{S[k+'X']=0;S[k+'Y']=0;place();CC.save()};
    sl.oninput=()=>{S[k+'L']=+sl.value};sl.onchange=()=>CC.save();
    wh.append(dot);col.append(h('b','',name),wh,sl);box.append(col)});
  const rs=h('button','btn',tr('వీల్స్ రీసెట్','Reset wheels'));rs.onclick=()=>{WK.forEach(k=>S[k]=0);CC.save();CC.sheet()};
  const d=h('div','');d.append(h('h4','sec',tr('కలర్ వీల్స్','Colour wheels')),box,h('small','hint',tr('చుక్కని లాగి ఆ రంగు జోడించండి (రెండుసార్లు నొక్కితే మధ్యకు). కింది స్లైడర్ = ప్రకాశం. నీడల్లో నీలం + ప్రకాశంలో నారింజ = సినిమా లుక్.','Drag a dot to add that colour (double-tap to centre); the slider sets brightness. Blue shadows + orange highlights = classic film look.')),rs);return d}});
btn('LOOK','Download Log → Rec.709 LUT (.cube)',()=>CC.download('CineCam_Log_to_Rec709.cube',new Blob([LK.cube('log709')],{type:'text/plain'}),true));
rg('CAPTURE','stab','Digital stabilization',0,1,.05,v=>v>0?pct(v):tr('ఆఫ్','Off'),{ess:1,on:v=>{STB.reset();if(v>0)CC.toast(tr('స్టెబిలైజేషన్ ఆన్: చిత్రం 12% జూమ్ అవుతుంది (వణుకు తీసేయడానికి అంచుల్లో స్థలం).','Stabilization on: the picture is zoomed 12% to leave room for removing shake.'),3500)}});
rg('LOOK','gCon','Contrast',.6,1.5,.01,pct);rg('LOOK','gSat','Saturation',0,2,.01,pct);rg('LOOK','gTemp','Warmth (cool ↔ warm)',-1,1,.02,v=>(v>0?'+':'')+Math.round(v*100));
T({tab:'LOOK',type:'custom',render:()=>{
  const box=h('div','pre');
  if(!ok)return box;
  const r1=h('label','row'),s=h('select'),opt=(v,l)=>{const o=h('option','',l);o.value=v;return o};
  s.append(opt('',tr('ఏదీ లేదు','None')),...Object.entries(LK.LUTS).map(([k,[n]])=>opt('b:'+k,'★ '+n)),...userLuts.map(n=>opt('u:'+n,n)));
  s.value=S.lut;s.onchange=async()=>{await selectLut(s.value);S.lutOn=!!s.value;CC.save();CC.sheet()};
  r1.append(h('span','',tr('రంగు LUT','Colour LUT')),s);
  const r2=h('div','prow'),fi=h('input');fi.type='file';fi.accept='.cube,.CUBE';fi.hidden=true;
  const b=(l,fn)=>{const x=h('button','btn',l);x.onclick=fn;return x};
  fi.onchange=async()=>{
    const f=fi.files[0];if(!f)return;
    try{if(f.size>40e6)throw new Error('File is larger than 40 MB');
      const L=parseCube(await f.text()),name=(L.title||f.name.replace(/\.cube$/i,'')).slice(0,40);
      await tx('readwrite',st=>st.put(L,name));await refreshLib();await selectLut('u:'+name);S.lutOn=true;CC.save();CC.toast(`Imported ${name} · ${L.N}³`);CC.sheet();
    }catch(e){CC.toast(tr('LUT ఇంపోర్ట్ కాలేదు: ','Could not import: ')+(e.message||e),4000)}
  };
  r2.append(b(tr('.cube LUT ఇంపోర్ట్','Import .cube LUT'),()=>fi.click()),fi);
  if(S.lut.startsWith('u:'))r2.append(b(tr('తొలగించు','Delete'),async()=>{const n=S.lut.slice(2);await tx('readwrite',st=>st.delete(n));await refreshLib();await selectLut('');S.lutOn=false;CC.save();CC.sheet()}));
  box.append(r1,r2);return box;
}});
tg('LOOK','lutOn','Apply LUT',{dis:()=>!ok});
rg('LOOK','lutMix','LUT strength',0,1,.05,pct);
T({tab:'LOOK',type:'custom',render:()=>{const d=h('div','info');
  const st={off:tr('ఇంకా లోడ్ కాలేదు','not loaded yet'),loading:tr('లోడ్ అవుతోంది…','loading…'),ready:tr('సిద్ధం ✓','ready ✓'),failed:tr('అందుబాటులో లేదు, లెన్స్ బ్లర్ వాడుతున్నాం','not available, lens blur is used')}[AI.state];
  d.append(h('div','',tr('AI బ్లర్: ','AI blur: ')+st+(CC.lookFps?` · ${tr('లుక్ వేగం','look speed')} ${CC.lookFps.toFixed(0)} fps`:'')),
    h('p','',tr('ఫోన్ వీడియో Rec.709 (సాధారణ రంగులు). LOG నుండి మార్చే LUTలు కాదు, క్రియేటివ్/ఫిల్మ్ LUTలు వాడండి. 4K లో ఎక్కువ ఎఫెక్ట్స్‌కి కొత్త ఫోన్ కావాలి; వేగం తగ్గితే 1080p వాడండి.',
      'Phone video is Rec.709: use creative / film LUTs, not LOG conversion LUTs. Many effects at 4K need a recent phone; if the look speed drops, use 1080p.')));return d}});

/* ── stop-based false colour (EL zones) ── */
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
