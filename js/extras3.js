/* Extras 3: triggers (sound, motion), teleprompter, AE/AF long-press lock, audio limiter, selfie screen flash, battery warning. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const D={peakC:'green',sound:false,soundT:-14,motion:false,motionS:5,tp:false,tpAuto:true,tpSpeed:40,tpSize:28,tpMirror:false,limit:false,sflash:true,soundPhoto:true};
for(const k in D)if(!(k in S))S[k]=D[k];
const tg=(tab,k,label,o={})=>T({tab,k,label,type:'toggle',...o});
const sel=(tab,k,label,opts,o={})=>T({tab,k,label,type:'select',opts,...o});
const rg=(tab,k,label,min,max,step,fmt,o={})=>T({tab,k,label,type:'range',min,max,step,fmt,...o});
const btn=(tab,label,fn,o={})=>T({tab,label,type:'btn',fn,...o});

sel('ASSIST','peakC','Peaking color',[['green','Green'],['red','Red'],['blue','Blue'],['yellow','Yellow'],['white','White']]);

/* Sound trigger: a loud clap presses the shutter */
let sLast=0;
tg('TRIGGER','sound','Sound trigger (clap = shutter)',{on:v=>{if(v&&!CC.mic.on){S.mic=true;CC.save();CC.mic.start()}}});
tg('TRIGGER','soundPhoto','Sound trigger in photo mode only');
rg('TRIGGER','soundT','Sound threshold',-40,-5,1,v=>v+' dB');
setInterval(()=>{if(S.sound&&(!S.soundPhoto||S.mode==='photo')&&CC.mic.on&&cam.track&&performance.now()-sLast>2500&&CC.mic.peak()>S.soundT){sLast=performance.now();$('#shut').click()}},60);

/* Motion trigger: photo mode only */
const mc=document.createElement('canvas');mc.width=64;mc.height=36;
const mx=mc.getContext('2d',{willReadFrequently:true});let prev=null,mLast=0;
tg('TRIGGER','motion','Motion trigger (photo mode)');
rg('TRIGGER','motionS','Motion sensitivity',1,10,1,v=>v);
setInterval(()=>{
  const v=$('#v');if(!S.motion||S.mode!=='photo'||+S.interval>0||!cam.track||!v.videoWidth){prev=null;return}
  mx.drawImage(v,0,0,64,36);const d=mx.getImageData(0,0,64,36).data,cur=new Uint8Array(64*36);let ch=0;
  for(let i=0;i<cur.length;i++){cur[i]=(d[i*4]+d[i*4+1]+d[i*4+2])/3;if(prev&&Math.abs(cur[i]-prev[i])>28)ch++}
  const f=prev?ch/cur.length:0;prev=cur;
  if(f>.15-.013*S.motionS&&performance.now()-mLast>3000){mLast=performance.now();$('#shut').click()}
},200);

/* Long-press the viewfinder to lock / unlock exposure + focus + WB */
const tool=s=>CC.tools.find(t=>t.label&&t.label.startsWith(s)),chip=h('span');chip.id='lockc';$('#bat').before(chip);
let locked=false,lt=0,lx=0,ly=0;const fr=$('#frame');
fr.addEventListener('pointerdown',e=>{
  clearTimeout(lt);if(!e.isPrimary)return;lx=e.clientX;ly=e.clientY;
  lt=setTimeout(()=>{
    if(!locked){if(!(cam.caps.iso||cam.caps.focusDistance||cam.caps.colorTemperature))return CC.toast('No manual controls to lock');tool('Lock exposure').fn();locked=true}
    else{tool('Unlock all').fn();locked=false}
    chip.textContent=locked?'AE/AF LOCK':'';if(navigator.vibrate)navigator.vibrate(30);
  },650);
});
fr.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-lx,e.clientY-ly)>12)clearTimeout(lt)});
['pointerup','pointercancel','pointerleave'].forEach(t=>fr.addEventListener(t,()=>clearTimeout(lt)));
CC.on('start',()=>{locked=false;chip.textContent=''});

/* Audio limiter */
tg('AUDIO','limit','Limiter (protects against clipping)',{on:()=>CC.mic.apply()});

/* Selfie screen flash */
const sf=h('div');sf.id='sflash';sf.hidden=true;document.body.append(sf);
const b0=CC.still;
CC.still=async()=>{if(S.sflash&&cam.st.facingMode==='user'){sf.hidden=false;await sleep(350)}try{return await b0()}finally{sf.hidden=true}};
tg('CAPTURE','sflash','Screen flash for front camera photos');

/* Low battery warning */
if(navigator.getBattery)navigator.getBattery().then(b=>{let w=false;const u=()=>{if(b.level<=.15&&!b.charging&&!w){w=true;CC.toast('Battery low · '+Math.round(b.level*100)+'%',5000)}if(b.charging||b.level>.25)w=false};b.addEventListener('levelchange',u);b.addEventListener('chargingchange',u);u()});

/* Teleprompter (preview only, never recorded) */
const TK='cinecam.tp';let txt='';try{txt=localStorage.getItem(TK)||''}catch(e){}
const tp=h('div'),tx=h('div');tp.id='tp';tp.append(tx);$('#stage').append(tp);
let y=0,playing=false,last=0;const top=()=>($('#stage').clientHeight||400)*.3;y=top();
const draw=()=>{tp.hidden=!S.tp;tx.textContent=txt||'Open Settings → PROMPTER and paste your script.';tx.style.fontSize=S.tpSize+'px';tx.style.transform=`translateY(${y}px) scaleX(${S.tpMirror?-1:1})`};
function loop(t){if(!playing)return;y-=S.tpSpeed*(t-last)/1000;last=t;draw();requestAnimationFrame(loop)}
const play=on=>{playing=on;if(on){last=performance.now();requestAnimationFrame(loop)}};
const redraw=()=>{y=top();draw()};
T({tab:'PROMPTER',type:'custom',render:()=>{const a=h('textarea','txt');a.rows=6;a.placeholder='Paste your script here';a.value=txt;a.style.margin='10px 0';
  a.oninput=()=>{txt=a.value;try{localStorage.setItem(TK,txt)}catch(e){}draw()};return a}});
tg('PROMPTER','tp','Show teleprompter',{on:redraw});
tg('PROMPTER','tpAuto','Start scrolling when recording starts');
rg('PROMPTER','tpSpeed','Scroll speed',10,200,5,v=>v+' px/s');rg('PROMPTER','tpSize','Text size',16,64,2,v=>v+' px',{on:draw});
tg('PROMPTER','tpMirror','Mirror text (beam splitter rigs)',{on:draw});
btn('PROMPTER','Play / pause scroll',()=>{if(!S.tp){S.tp=true;CC.save();redraw()}play(!playing);$('#sheet').hidden=true});
btn('PROMPTER','Restart from top',()=>{play(false);redraw()});
CC.on('rec',()=>{if(S.tp&&S.tpAuto&&CC.rec.on&&!CC.rec.paused){redraw();play(true)}else if(!CC.rec.on)play(false)});
draw();
CC.tools.sort((a,b)=>(a.tab==='INFO')-(b.tab==='INFO'));
})();
