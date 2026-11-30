/* Tool registry: every item here becomes a row in the settings sheet. To add a feature, push one more entry. */
(()=>{
const CC=window.CC,T=o=>CC.tools.push(o);
const tg=(tab,k,label,o={})=>T({tab,k,label,type:'toggle',...o});
const sel=(tab,k,label,opts,o={})=>T({tab,k,label,type:'select',opts,...o});
const rg=(tab,k,label,min,max,step,fmt,o={})=>T({tab,k,label,type:'range',min,max,step,fmt,...o});
const btn=(tab,label,fn,o={})=>T({tab,label,type:'btn',fn,...o});

tg('ASSIST','peak','Focus peaking');rg('ASSIST','peakS','Peaking sensitivity',.1,1,.05,v=>Math.round(v*100)+'%');
tg('ASSIST','zebra','Zebra stripes');rg('ASSIST','zthr','Zebra level',70,100,1,v=>v+'%');
tg('ASSIST','fc','False color');tg('ASSIST','hist','Histogram');tg('ASSIST','wave','Waveform');
tg('ASSIST','loupe','Focus loupe (6×)');
tg('ASSIST','level','Level horizon',{on:()=>{if(window.DeviceOrientationEvent&&DeviceOrientationEvent.requestPermission)DeviceOrientationEvent.requestPermission().catch(()=>{})}});

sel('FRAME','grid','Grid',[['off','Off'],['thirds','Rule of thirds'],['golden','Golden ratio'],['cross','Center cross'],['diag','Diagonals']]);
sel('FRAME','guide','Frame guide',[['off','Off'],['16:9','16:9 YouTube'],['9:16','9:16 Reels'],['1:1','1:1 Square'],['4:5','4:5 Portrait'],['2.39:1','2.39:1 Cinema'],['1.85:1','1.85:1 Flat'],['2:1','2:1 Univisium'],['21:9','21:9 Ultra-wide'],['3:2','3:2 Photo']]);
tg('FRAME','safe','Safe zones (90% / 80%)');
sel('FRAME','sq','Anamorphic de-squeeze',[[1,'Off'],[1.33,'1.33×'],[1.5,'1.5×'],[1.55,'1.55×'],[1.8,'1.8×'],[2,'2.0×']],{on:()=>CC.frame()});
tg('FRAME','mirror','Mirror front camera',{on:()=>CC.frame()});

sel('CAPTURE','res','Resolution',[['max','Best available (up to 4K)'],['4k','4K UHD'],['1080','Full HD 1080p'],['720','HD 720p']],{str:1,ess:1,on:()=>CC.cam.start()});
sel('CAPTURE','fps','Frame rate',[[24,'24 fps · cinema'],[25,'25 fps'],[30,'30 fps · normal'],[60,'60 fps · smooth / slow motion']],{ess:1,on:()=>CC.cam.start()});
sel('CAPTURE','codec','Video format',[['auto','Auto (best)'],['video/mp4;codecs=avc1','MP4 · H.264'],['video/webm;codecs=vp9','WebM · VP9'],['video/webm;codecs=vp8','WebM · VP8']]);
sel('CAPTURE','bit','Bitrate',[['auto','Auto (best for the resolution)'],[8,'8 Mbps · ~60 MB/min'],[25,'25 Mbps · ~190 MB/min'],[50,'50 Mbps · ~375 MB/min'],[100,'100 Mbps · ~750 MB/min']]);
sel('CAPTURE','timer','Countdown timer',[[0,'Off'],[3,'3 s'],[10,'10 s']],{ess:1});
sel('CAPTURE','interval','Intervalometer (photo mode)',[[0,'Off'],[1,'Every 1 s'],[2,'Every 2 s'],[5,'Every 5 s'],[10,'Every 10 s']]);
tg('CAPTURE','torch','Torch / light',{ess:1,dis:()=>!CC.cam.caps.torch,on:v=>CC.cam.set({torch:v})});
btn('CAPTURE','Lock exposure + focus + WB',()=>{
  const s=CC.cam.st,c=CC.cam.caps,p={};
  if(c.iso&&s.iso){p.exposureMode='manual';p.iso=s.iso;p.exposureTime=s.exposureTime}
  if(c.focusDistance&&s.focusDistance!=null){p.focusMode='manual';p.focusDistance=s.focusDistance}
  if(c.colorTemperature&&s.colorTemperature){p.whiteBalanceMode='manual';p.colorTemperature=s.colorTemperature}
  CC.cam.set(p);CC.toast(Object.keys(p).length?'Locked':'This camera exposes no manual controls');
});
btn('CAPTURE','Unlock all (back to Auto)',()=>{CC.cam.man={};CC.cam.set({exposureMode:'continuous',focusMode:'continuous',whiteBalanceMode:'continuous',exposureCompensation:0});CC.toast('Auto')});

tg('AUDIO','mic','Microphone (record audio)',{ess:1,on:v=>v?CC.mic.start():CC.mic.stop()});
rg('AUDIO','gain','Mic gain',-12,24,1,v=>(v>0?'+':'')+v+' dB',{ess:1,on:()=>CC.mic.apply()});
tg('AUDIO','wind','Wind cut (140 Hz high-pass)',{ess:1,on:()=>CC.mic.apply()});

T({tab:'INFO',type:'custom',render:()=>{
  const c=CC.cam.caps,s=CC.cam.st,d=document.createElement('div');d.className='info';
  const line=(t,cls)=>{const x=document.createElement('div');if(cls)x.className=cls;x.textContent=t;d.append(x)};
  line((CC.cam.track&&CC.cam.track.label)||'No camera');
  line(`${s.width||'—'}×${s.height||'—'} @ ${Math.round(s.frameRate||0)} fps`);
  [['ISO','iso'],['Shutter speed','exposureTime'],['Exposure compensation','exposureCompensation'],['Manual focus','focusDistance'],['White balance (Kelvin)','colorTemperature'],['Optical/digital zoom','zoom'],['Torch','torch'],['Tap to focus','pointsOfInterest']]
    .forEach(([n,k])=>line((c[k]?'✓ ':'✕ ')+n,c[k]?'ok':'no'));
  const p=document.createElement('p');
  p.textContent='ISO, shutter, focus and WB are real sensor controls. They work where the browser exposes them (Chrome on Android over HTTPS). Safari on iPhone exposes fewer; those controls show N/A. · సెన్సార్ కంట్రోల్స్ బ్రౌజర్ సపోర్ట్ ఉన్నప్పుడే పనిచేస్తాయి (Android Chrome + HTTPS).';
  d.append(p);
  const b=document.createElement('button');b.className='btn';b.style.marginTop='12px';b.textContent='Reset all settings';
  b.onclick=()=>{try{localStorage.removeItem('cinecam.s')}catch(e){}location.reload()};d.append(b);
  return d;
}});
})();
