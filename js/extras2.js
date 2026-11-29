/* Extras 2: clipping meter, shutter/WB helpers, auto-stop, capture log (CSV), mic select, shortcuts, fullscreen. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const D={vec:false,clip:true,autoStop:0,micDev:'',wbp:'auto'};for(const k in D)if(!(k in S))S[k]=D[k];
const tg=(tab,k,label,o={})=>T({tab,k,label,type:'toggle',...o});
const sel=(tab,k,label,opts,o={})=>T({tab,k,label,type:'select',opts,...o});
const btn=(tab,label,fn,o={})=>T({tab,label,type:'btn',fn,...o});

/* Scopes + exposure warning */
tg('ASSIST','vec','Vectorscope (orange line = skin tone)');
tg('ASSIST','clip','Clipping meter (HI / LO %)');
const clipEl=h('span');clipEl.id='clip';$('#bat').before(clipEl);
setInterval(()=>{
  if(!S.clip||!CC.clip){clipEl.textContent='';return}
  const[hi,lo]=CC.clip;clipEl.textContent=`HI ${hi.toFixed(0)}%  LO ${lo.toFixed(0)}%`;
  clipEl.style.color=hi>2?'#ff3b30':lo>15?'#6a8cff':'';
},400);

/* Exposure helpers: 180° shutter, anti-flicker, WB presets, base ISO */
const setSS=u=>{
  const c=cam.caps.exposureTime;if(!c)return CC.toast('Manual shutter not available on this camera');
  u=clamp(u,c.min,c.max);cam.set({exposureMode:'manual',exposureTime:u,iso:cam.man.iso||cam.st.iso});CC.toast('Shutter 1/'+Math.round(1e4/u));
};
const noSS=()=>!cam.caps.exposureTime;
btn('PRO','180° shutter (1 / 2×fps)',()=>setSS(1e4/(2*(cam.st.frameRate||S.fps))),{dis:noSS});
btn('PRO','Anti-flicker 50 Hz (1/100)',()=>setSS(100),{dis:noSS});
btn('PRO','Anti-flicker 60 Hz (1/120)',()=>setSS(1e4/120),{dis:noSS});
btn('PRO','Base ISO (lowest noise)',()=>{const c=cam.caps.iso;if(!c)return CC.toast('Manual ISO not available');cam.set({exposureMode:'manual',iso:c.min,exposureTime:cam.man.exposureTime||cam.st.exposureTime});CC.toast('ISO '+c.min)},{dis:()=>!cam.caps.iso});
sel('PRO','wbp','White balance preset',[['auto','Auto'],[3200,'Tungsten 3200 K'],[4000,'Fluorescent 4000 K'],[5600,'Daylight 5600 K'],[6500,'Cloudy 6500 K'],[7500,'Shade 7500 K']],{
  dis:()=>!cam.caps.colorTemperature,
  on:v=>{const c=cam.caps.colorTemperature;if(v==='auto')cam.set({whiteBalanceMode:'continuous',colorTemperature:undefined});else cam.set({whiteBalanceMode:'manual',colorTemperature:clamp(v,c.min,c.max)})}
});

/* Auto-stop recording */
sel('CAPTURE','autoStop','Auto-stop recording',[[0,'Off'],[30,'30 seconds'],[60,'1 minute'],[300,'5 minutes'],[600,'10 minutes']]);
setInterval(()=>{if(CC.rec.on&&!CC.rec.paused&&+S.autoStop&&(performance.now()-CC.rec.t0)/1000>=S.autoStop){CC.rec.stop();CC.toast('Auto-stopped')}},500);

/* Microphone source */
let mics=[];
const scan=async()=>{try{mics=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput')}catch(e){}};
scan();CC.on('mic',scan);
sel('AUDIO','micDev','Microphone source',()=>[['','Default'],...mics.map((d,i)=>[d.deviceId,d.label||'Microphone '+(i+1)])],{str:1,on:()=>{if(CC.mic.on){CC.mic.stop();CC.mic.start()}}});

/* Capture log + CSV export */
const LK='cinecam.log',lg=()=>{try{return JSON.parse(localStorage.getItem(LK)||'[]')}catch(e){return[]}};
CC.on('saved',({name,blob})=>{
  const s=cam.st,vid=!blob.type.startsWith('image'),l=lg(),f=(v,d)=>v==null?'':+(+v).toFixed(d);
  l.unshift({n:name,t:new Date().toISOString(),k:vid?'video':'photo',d:vid?Math.round(CC.rec.dur||0):'',w:s.width||'',h:s.height||'',f:Math.round(s.frameRate||0),iso:f(s.iso,0),ss:s.exposureTime?'1/'+Math.round(1e4/s.exposureTime):'',wb:f(s.colorTemperature,0),fd:f(s.focusDistance,2),z:f(s.zoom,2),mb:+(blob.size/1e6).toFixed(1)});
  try{localStorage.setItem(LK,JSON.stringify(l.slice(0,300)))}catch(e){}
});
T({tab:'LOG',type:'custom',render:()=>{
  const box=h('div','info'),l=lg(),top=h('div','prow'),b=(t,fn)=>{const x=h('button','btn',t);x.onclick=fn;return x};
  box.append(h('div','',`${l.length} captures logged on this device`));
  top.append(b('Export CSV',()=>{
    const c=['Name','Time','Type','Duration s','Width','Height','FPS','ISO','Shutter','WB K','Focus m','Zoom','MB'],q=v=>`"${String(v).replace(/"/g,'""')}"`;
    const csv=[c.map(q).join(',')].concat(l.slice().reverse().map(r=>[r.n,r.t,r.k,r.d,r.w,r.h,r.f,r.iso,r.ss,r.wb,r.fd,r.z,r.mb].map(q).join(','))).join('\n');
    CC.download('CINECAM_log_'+CC.stamp()+'.csv',new Blob([csv],{type:'text/csv'}),1);
  }),b('Clear log',()=>{try{localStorage.removeItem(LK)}catch(e){}CC.sheet()}));
  box.append(top);
  l.slice(0,15).forEach(r=>{const p=h('div','prow'),s=h('span','pn',r.n);s.title=r.n;p.append(s,h('small','',`${r.w}×${r.h} · ${r.ss||'auto'} · ISO ${r.iso||'auto'} · ${r.mb} MB`));box.append(p)});
  return box;
}});

/* System: fullscreen + shortcuts */
btn('SYSTEM','Toggle fullscreen',async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch(e){CC.toast('Fullscreen not supported')}});
T({tab:'SYSTEM',type:'custom',render:()=>{const d=h('div','info');d.append(h('div','','Keys: Space shutter · M photo/video · P peaking · Z zebra · F false color · H histogram · W waveform · V vectorscope · L loupe · S spot · E clipping · G grid'));return d}});
const GR=['off','thirds','golden','cross','diag'],K={KeyP:['peak','Peaking'],KeyZ:['zebra','Zebra'],KeyF:['fc','False color'],KeyH:['hist','Histogram'],KeyW:['wave','Waveform'],KeyV:['vec','Vectorscope'],KeyL:['loupe','Loupe'],KeyS:['spot','Spot meter'],KeyE:['clip','Clipping meter']};
addEventListener('keydown',e=>{
  if(!$('#sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||(e.target.closest&&e.target.closest('input,textarea,select')))return;
  if(K[e.code]){const[k,n]=K[e.code];S[k]=!S[k];CC.save();CC.toast(n+(S[k]?' on':' off'),1200)}
  else if(e.code==='KeyG'){S.grid=GR[(GR.indexOf(S.grid)+1)%GR.length];CC.save();CC.toast('Grid: '+S.grid,1200)}
  else if(e.code==='KeyM'&&!CC.rec.on){const b=document.querySelector('#modes button[aria-pressed=false]');b&&b.click()}
});
CC.tools.sort((a,b)=>(a.tab==='INFO')-(b.tab==='INFO'));
})();
