/* Shoot (v6): shot list with file naming, digital clapperboard with sync beep (burned into the take),
   pre-record buffer, multi-point rack focus queue A → B → C → D. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o),V=$('#v');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const p2=n=>String(Math.floor(n)).padStart(2,'0');
const D={clap:false,prod:'',roll:'A001',dir:'',dop:'',preroll:0,rfN:3,rf0:.5,rf1:1.5,rf2:4,rf3:8,rfMove:2,rfHold:2,rfAuto:false,shot:''};
for(const k in D)if(!(k in S))S[k]=D[k];
const tg=(tab,k,label,o={})=>T({tab,k,label,type:'toggle',...o});
const sel=(tab,k,label,opts,o={})=>T({tab,k,label,type:'select',opts,...o});
const rg=(tab,k,label,min,max,step,fmt,o={})=>T({tab,k,label,type:'range',min,max,step,fmt,...o});
const btn=(tab,label,fn,o={})=>T({tab,label,type:'btn',fn,...o});
const fps=()=>Math.round(cam.st.frameRate||+S.fps||30);
const tc=()=>{const d=new Date(),f=fps();return`${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}:${p2(Math.min(f-1,d.getMilliseconds()/1000*f))}`};

/* ══ Shot list ══ */
const SK='cinecam.shots';
let shots=[];try{shots=JSON.parse(localStorage.getItem(SK)||'[]')}catch(e){}
const saveShots=()=>{try{localStorage.setItem(SK,JSON.stringify(shots))}catch(e){}};
const active=()=>shots.find(s=>s.key===S.shot&&!s.done)||null;
const clean=s=>String(s).replace(/[^\w-]/g,'').slice(0,8);
const baseName=CC.vname;
CC.vname=ext=>{
  const a=active();if(!a)return baseName(ext);
  const n=`${S.prefix||'CINECAM'}_S${p2(a.sc)}_${a.id}_T${p2(a.take)}.${ext}`;a.takes.push(n);a.take++;saveShots();return n;
};
CC.slateText=()=>{const a=active();return a?`${S.prefix||'CINECAM'} S${p2(a.sc)} ${a.id} T${p2(a.take)}`:`${S.prefix||'CINECAM'} S${p2(S.scene||1)} T${p2(S.take||1)}`};
const slateInfo=()=>{const a=active();return{scene:p2(a?a.sc:S.scene||1),shot:a?a.id:'—',take:p2(a?a.take:S.take||1),desc:a?a.desc:''}};

T({tab:'SHOTS',type:'custom',render:()=>{
  const box=h('div','pre'),add=h('div','prow'),sc=h('input','txt'),id=h('input','txt'),ds=h('input','txt');
  sc.type='number';sc.min=1;sc.max=999;sc.value=S.scene||1;sc.style.width='64px';sc.setAttribute('aria-label','Scene');
  id.placeholder='Shot (1A)';id.maxLength=8;id.style.width='84px';ds.placeholder='Description (wide, CU, insert…)';ds.maxLength=60;
  const b=(l,fn,c='btn')=>{const x=h('button',c,l);x.onclick=fn;return x};
  add.append(sc,id,ds,b('Add',()=>{
    const i=clean(id.value)||String.fromCharCode(65+shots.filter(s=>s.sc==(+sc.value||1)).length%26);
    const s={key:Date.now().toString(36),sc:clamp(+sc.value||1,1,999),id:i,desc:ds.value.trim(),take:1,takes:[],done:false};
    shots.push(s);if(!active())S.shot=s.key;CC.save();saveShots();CC.sheet();
  }));
  box.append(h('div','info',shots.length?'Tap a shot to make it active. Files are named PREFIX_S01_1A_T01.':'Write your shot list before the shoot. The active shot names the files and fills the slate.'),add);
  shots.forEach((s,k)=>{
    const r=h('div','prow shot'+(s.key===S.shot&&!s.done?' on':'')+(s.done?' done':'')),t=h('span','pn',`S${p2(s.sc)} · ${s.id}${s.desc?' · '+s.desc:''}`);
    t.title=s.desc;t.onclick=()=>{if(s.done)return;S.shot=S.shot===s.key?'':s.key;CC.save();CC.sheet()};
    const tk=h('small','',s.takes.length?`${s.takes.length} take${s.takes.length>1?'s':''}`:'');
    r.append(t,tk,b(s.done?'↺':'✓',()=>{s.done=!s.done;if(s.done&&S.shot===s.key){const n=shots.find(x=>!x.done&&x!==s);S.shot=n?n.key:'';CC.save()}saveShots();CC.sheet()}),
      b('✕',()=>{shots.splice(k,1);saveShots();CC.sheet()}));
    box.append(r);
  });
  if(shots.length){const f=h('div','prow');f.append(
    b('Export CSV',()=>{const q=v=>`"${String(v).replace(/"/g,'""')}"`;
      const csv=['Scene,Shot,Description,Status,Takes,Files'].concat(shots.map(s=>[s.sc,s.id,s.desc,s.done?'Done':'Open',s.takes.length,s.takes.join(' ')].map(q).join(','))).join('\n');
      CC.download('CINECAM_shotlist_'+CC.stamp()+'.csv',new Blob([csv],{type:'text/csv'}),1)}),
    b('Clear list',()=>{if(confirm('Delete the whole shot list?')){shots=[];S.shot='';CC.save();saveShots();CC.sheet()}}));box.append(f)}
  return box;
}});

/* ══ Digital clapperboard ══ */
const lensName=()=>{const b=document.querySelector('#lenses [data-d][aria-pressed=true]'),z=cam.st.zoom;return(b?b.textContent:'Main')+(z?` ${(+z).toFixed(1)}×`:'')};
let sl=null; /* {t0, beeped} while the slate is up */
const SLATE_CLAP=1.6,SLATE_END=2.3;
function drawSlate(g,W,H,u,ph){
  /* ph: seconds since slate start. Sticks open until SLATE_CLAP, then closed. */
  const i=slateInfo(),closed=ph>=SLATE_CLAP,m=Math.round(40*u),bw=W-2*m,stH=Math.round(H*.13),bx=m,by=m+stH+Math.round(10*u),bh=H-by-m;
  g.save();g.fillStyle='#000';g.fillRect(0,0,W,H);
  /* sticks */
  const stripes=(y,ang)=>{g.save();g.translate(bx,y+stH);g.rotate(ang);g.beginPath();g.rect(0,-stH,bw,stH);g.clip();g.fillStyle='#fff';g.fillRect(0,-stH,bw,stH);
    g.fillStyle='#111';for(let x=-stH;x<bw+stH;x+=stH*1.2){g.beginPath();g.moveTo(x,-stH);g.lineTo(x+stH*.6,-stH);g.lineTo(x+stH*.6-stH*.6,0);g.lineTo(x-stH*.6,0);g.closePath();g.fill()}g.restore()};
  stripes(by-stH-Math.round(6*u),closed?0:-.2);
  /* board */
  g.strokeStyle='#fff';g.lineWidth=Math.max(2,3*u);g.strokeRect(bx,by,bw,bh);
  const font=(s,w=600)=>g.font=`${w} ${Math.round(s*u)}px ui-monospace,Menlo,monospace`;
  const cell=(x,y,w,hh,lab,val,vs)=>{g.strokeRect(x,y,w,hh);font(16);g.fillStyle='#ffb224';g.textBaseline='top';g.fillText(lab,x+10*u,y+8*u);
    font(vs,700);g.fillStyle='#fff';g.textBaseline='middle';let t=String(val);while(g.measureText(t).width>w-20*u&&t.length>1)t=t.slice(0,-1);g.fillText(t,x+10*u,y+hh*.6)};
  const r1=bh*.17,r2=bh*.38,r3=bh*.15,r4=bh-r1-r2-r3;let y=by;
  cell(bx,y,bw*.62,r1,'PRODUCTION',S.prod||'—',38);cell(bx+bw*.62,y,bw*.38,r1,'ROLL',S.roll||'—',38);y+=r1;
  cell(bx,y,bw/3,r2,'SCENE',i.scene,110);cell(bx+bw/3,y,bw/3,r2,'SHOT',i.shot,110);cell(bx+2*bw/3,y,bw/3,r2,'TAKE',i.take,110);y+=r2;
  cell(bx,y,bw*.25,r3,'FPS',fps(),36);cell(bx+bw*.25,y,bw*.35,r3,'LENS',lensName(),30);cell(bx+bw*.6,y,bw*.4,r3,'DATE',(d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)(new Date()),34);y+=r3;
  cell(bx,y,bw*.3,r4,'DIRECTOR',S.dir||'—',30);cell(bx+bw*.3,y,bw*.3,r4,'CAMERA',S.dop||'—',30);cell(bx+bw*.6,y,bw*.4,r4,'TIMECODE',tc(),40);
  if(closed&&ph<SLATE_CLAP+.09){g.fillStyle='rgba(255,255,255,.85)';g.fillRect(0,0,W,H)} /* 2-3 frame flash = visual sync point */
  g.restore();
}
CC.recNeed.push(()=>S.clap);
CC.recLayers.push((g,W,H,u)=>{if(sl){const ph=(performance.now()-sl.t0)/1000;if(ph<SLATE_END)drawSlate(g,W,H,u,ph)}});
const pv=h('canvas');pv.id='slatec';pv.hidden=true;$('#frame').append(pv);
function beep(){
  const m=CC.mic;if(!m.on||!m.ctx)return;const c=m.ctx,o=c.createOscillator(),gn=c.createGain(),t=c.currentTime;
  o.frequency.value=1000;gn.gain.setValueAtTime(.0001,t);gn.gain.exponentialRampToValueAtTime(.7,t+.005);gn.gain.setValueAtTime(.7,t+.1);gn.gain.exponentialRampToValueAtTime(.0001,t+.12);
  o.connect(gn);gn.connect(m.dest);if(S.hp)gn.connect(c.destination);o.start(t);o.stop(t+.13);
}
function slate(){
  sl={t0:performance.now(),beeped:false};pv.hidden=false;
  if(!CC.mic.on)CC.toast('Turn on the microphone to record the sync beep',3000);
  const loop=()=>{if(!sl)return;const ph=(performance.now()-sl.t0)/1000;
    if(ph>=SLATE_CLAP&&!sl.beeped){sl.beeped=true;beep();navigator.vibrate&&navigator.vibrate(40)}
    if(ph>=SLATE_END||!CC.rec.on){sl=null;pv.hidden=true;CC.emit('slated');return}
    const r=pv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*dpr),hh=Math.round(r.height*dpr);
    if(pv.width!==w||pv.height!==hh){pv.width=w;pv.height=hh}drawSlate(pv.getContext('2d'),w,hh,hh/1080,ph);requestAnimationFrame(loop)};
  requestAnimationFrame(loop);
}
let was=false;
CC.on('rec',()=>{
  if(CC.rec.on&&!was){if(S.clap)slate();else CC.emit('slated');}
  if(!CC.rec.on){sl=null;pv.hidden=true}
  was=CC.rec.on;
});
tg('SLATE','clap','Digital clapperboard at the start of each take');
T({tab:'SLATE',type:'custom',render:()=>{
  const box=h('div','');
  [['prod','Production',30],['roll','Roll / card',8],['dir','Director',24],['dop','Camera operator',24]].forEach(([k,l,n])=>{
    const r=h('label','row'),i=h('input','txt');i.type='text';i.maxLength=n;i.value=S[k]||'';i.oninput=()=>{S[k]=i.value;CC.save()};r.append(h('span','',l),i);box.append(r)});
  const d=h('div','info');d.append(h('p','','The slate is burned into the first 2 seconds of the take. The sticks close with a white flash and a 1 kHz beep in the audio: line those up in your editor to sync sound. Clapperboard recording goes through the processing pipeline, which uses more battery.'));box.append(d);
  return box;
}});

/* ══ Pre-record buffer ══ */
const chip=h('span');chip.id='prc';$('#bat').before(chip);
const need=()=>CC.recNeed.some(f=>f());
const sig=()=>[cam.track&&cam.track.id,CC.mic.on,need(),S.bit,S.codec,S.preroll].join('|');
const PR=CC.preroll={armed:false,list:[],iv:0,sig:'',
  arm(){
    if(this.armed)return;this.armed=true;this.sig=sig();this.spawn();
    this.iv=setInterval(()=>{if(!this.armed)return;const now=performance.now(),N=S.preroll*1000;
      this.list=this.list.filter(o=>{if(now-o.t0>=2*N-300){try{o.r.stop()}catch(e){}return false}return true});this.spawn()},S.preroll*1000);
  },
  spawn(){try{this.list.push(CC.rec.make())}catch(e){this.disarm();S.preroll=0;CC.save();CC.toast('Pre-record is not supported here')}},
  take(){if(!this.armed||!this.list.length)return null;const o=this.list.shift();this.list.forEach(x=>{try{x.r.stop()}catch(e){}});this.list=[];clearInterval(this.iv);this.armed=false;return o},
  disarm(){clearInterval(this.iv);this.list.forEach(x=>{try{x.r.stop()}catch(e){}});this.list=[];this.armed=false}
};
setInterval(()=>{
  const want=+S.preroll>0&&S.mode==='video'&&!CC.rec.on&&cam.track&&V.videoWidth&&window.MediaRecorder&&!document.hidden;
  if(PR.armed&&(!want||PR.sig!==sig()))PR.disarm();
  else if(!PR.armed&&want)PR.arm();
  const age=PR.list.length?(performance.now()-PR.list[0].t0)/1000:0;
  chip.textContent=PR.armed?`PRE-REC ${Math.min(age,+S.preroll*2).toFixed(0)}s`:'';
},500);
sel('CAPTURE','preroll','Pre-record buffer (keeps recording before you press)',[[0,'Off'],[2,'2–4 seconds'],[3,'3–6 seconds'],[5,'5–10 seconds']]);

/* ══ Rack focus queue A → B → C → D ══ */
let rtok=0;const L='ABCD';
const tween=(a,b,dur,id)=>new Promise(res=>{const t0=performance.now(),st=now=>{if(id!==rtok)return res();const p=Math.min(1,(now-t0)/(dur*1000)),e=p*p*(3-2*p);
  cam.set({focusMode:'manual',focusDistance:a*Math.pow(b/a,e)});if(p<1)requestAnimationFrame(st);else res()};requestAnimationFrame(st)});
async function runQueue(){
  const c=cam.caps.focusDistance;if(!c)return CC.toast('Manual focus not available on this camera');
  const id=++rtok,lo=Math.max(c.min,.01),pts=[...Array(+S.rfN)].map((_,i)=>clamp(+S['rf'+i],lo,c.max));$('#sheet').hidden=true;
  cam.set({focusMode:'manual',focusDistance:pts[0]});CC.toast(`Focus A · ${pts[0].toFixed(2)} m`,1200);await sleep(S.rfHold*1000);
  for(let i=1;i<pts.length;i++){if(id!==rtok)return;CC.toast(`Focus → ${L[i]} · ${pts[i].toFixed(2)} m`,1200);await tween(pts[i-1],pts[i],+S.rfMove,id);if(id!==rtok)return;await sleep(S.rfHold*1000)}
  if(id===rtok)CC.toast('Focus queue done',1200);
}
CC.focusQueue={run:runQueue,stop:()=>{rtok++}};
sel('MOTION','rfN','Rack focus queue points',[[2,'A → B'],[3,'A → B → C'],[4,'A → B → C → D']],{on:()=>CC.sheet()});
T({tab:'MOTION',type:'custom',render:()=>{
  const box=h('div',''),c=cam.caps.focusDistance,lo=c?Math.max(c.min,.01):.05,hi=c?Math.min(c.max,20):20;
  for(let i=0;i<+S.rfN;i++){
    const k='rf'+i,r=h('div','row col'),top=h('div','rl'),o=h('output','',(+S[k]).toFixed(2)+' m'),rr=h('input'),g=h('button','btn','◎ Now');
    rr.type='range';rr.min=0;rr.max=1000;const toT=v=>Math.round(Math.log(clamp(v,lo,hi)/lo)/Math.log(hi/lo)*1000),toV=t=>lo*Math.pow(hi/lo,t/1000);
    rr.value=toT(+S[k]);rr.oninput=()=>{S[k]=+toV(rr.value).toFixed(3);o.textContent=S[k].toFixed(2)+' m';CC.save()};
    g.style.padding='4px 10px';g.onclick=()=>{const v=cam.st.focusDistance;if(v==null)return CC.toast('Focus distance not reported by this camera');S[k]=+(+v).toFixed(3);CC.save();CC.sheet()};
    const lab=h('span','',`Point ${L[i]}`);top.append(lab,h('span','sp2'),o,g);r.append(top,rr);box.append(r);
  }
  return box;
}});
rg('MOTION','rfMove','Time per move',.5,10,.5,v=>v+' s');rg('MOTION','rfHold','Hold at each point',0,10,.5,v=>v+' s');
tg('MOTION','rfAuto','Run queue when recording starts (after slate)');
btn('MOTION','Run focus queue',runQueue);btn('MOTION','Stop focus queue',()=>{rtok++;CC.toast('Stopped',1000)});
CC.on('slated',()=>{if(S.rfAuto&&CC.rec.on&&cam.caps.focusDistance)runQueue()});
CC.on('rec',()=>{if(!CC.rec.on&&S.rfAuto)rtok++});

CC.tools.sort((a,b)=>(a.tab==='INFO')-(b.tab==='INFO'));
})();
