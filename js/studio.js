/* CineCam Studio hub (v7): up to 6 camera phones in a star. Proxy live grid, program tally, ALL REC on a shared clock,
   live cut log, and clip transfer into this device (IndexedDB) for the editor. No server: pairing is QR / pasted code. */
(()=>{
const $=s=>document.querySelector(s),LK=window.LINK,ST=window.STORE;
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const p2=n=>String(Math.floor(n)).padStart(2,'0');
const now=()=>performance.timeOrigin+performance.now();
let tt=0;const toast=(t,ms=2400)=>{const n=$('#toast');n.textContent=t;n.hidden=false;clearTimeout(tt);tt=setTimeout(()=>n.hidden=true,ms)};
const SLOTS='ABCDEF'.split(''),NAMES=['Wide','Close-up','Left','Right','Over-shoulder','Top'];
const cams={};SLOTS.forEach((s,i)=>cams[s]={slot:s,name:NAMES[i],pc:null,dc:null,st:{},off:0,rtt:999,tile:null,video:null,prog:0});
let pgm='',rec=null,overlay=null;
const live=()=>SLOTS.map(s=>cams[s]).filter(c=>c.dc&&c.dc.readyState==='open');
const send=(c,o)=>{if(c.dc&&c.dc.readyState==='open')c.dc.send(JSON.stringify(o))};
const slate=()=>({sc:Math.max(1,+$('#sc').value||1),shot:($('#shot').value||'1A').replace(/[^\w-]/g,'').slice(0,6)||'1A',take:Math.max(1,+$('#tk').value||1)});
const takeKey=s=>`S${p2(s.sc)}_${s.shot}_T${p2(s.take)}`;

/* ── grid ── */
function tiles(){
  const g=$('#grid');g.replaceChildren();
  const shown=SLOTS.filter(s=>cams[s].pc);const next=SLOTS.find(s=>!cams[s].pc);
  shown.forEach(s=>g.append(tile(cams[s])));
  if(next){const e=h('div','tile empty',`+ ADD CAM ${next}`);e.onclick=()=>pair(cams[next]);g.append(e)}
  const n=g.children.length;g.style.gridTemplateRows=`repeat(${Math.ceil(n/(matchMedia('(min-aspect-ratio:1/1)').matches?3:2))},minmax(0,1fr))`;
}
function tile(c){
  if(!c.tile){
    const t=h('div','tile'),v=h('video');v.muted=true;v.playsInline=true;v.autoplay=true;
    const lab=h('span','lab'),st=h('div','st'),ctl=h('div','ctl'),bar=h('div','bar');bar.style.width='0';
    const more=h('button','','⋯');more.onclick=e=>{e.stopPropagation();camSheet(c)};ctl.append(more);
    t.append(v,lab,st,ctl,bar);t.onclick=()=>setPgm(c.slot);
    c.tile=t;c.video=v;c.lab=lab;c.stEl=st;c.bar=bar;
  }
  c.lab.textContent=`CAM ${c.slot} · ${c.name}`;c.tile.classList.toggle('pgm',pgm===c.slot);
  return c.tile;
}
function setPgm(s){
  pgm=s;live().forEach(c=>send(c,{t:'tally',s:c.slot===pgm?'pgm':''}));
  SLOTS.forEach(x=>cams[x].tile&&cams[x].tile.classList.toggle('pgm',x===pgm));
  if(rec)rec.cuts.push({t:now(),cam:s});
}
addEventListener('keydown',e=>{if(e.target.closest('input,textarea'))return;const i='123456'.indexOf(e.key);if(i>=0&&cams[SLOTS[i]].pc)setPgm(SLOTS[i]);
  if(e.code==='Space'){e.preventDefault();$('#allrec').click()}if(e.code==='KeyK')$('#mark').click()});

/* ── pairing: hub makes the offer (one per camera), camera scans with its own camera app ── */
async function pair(c){
  close(c);
  const pc=c.pc=new RTCPeerConnection(LK.ICE);
  const dc=c.dc=pc.createDataChannel('ctl');
  dc.onopen=()=>{connected(c)};dc.onclose=()=>lost(c);dc.onmessage=e=>{try{msg(c,JSON.parse(e.data))}catch(x){}};
  LK.preferCodecs(pc.addTransceiver('video',{direction:'recvonly'}));
  pc.ontrack=e=>{tile(c);c.video.srcObject=new MediaStream([e.track]);c.video.play().catch(()=>{})};
  pc.ondatachannel=e=>receive(c,e.channel);
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')lost(c)};
  await pc.setLocalDescription(await pc.createOffer());await LK.iceDone(pc);
  const code=await LK.enc({t:'s',s:LK.slim(pc.localDescription.sdp),slot:c.slot,name:c.name});
  c.joinUrl=new URL('index.html',location.href).href+'#j='+code;
  showPair(c);tiles();
}
function showPair(c){
  hideOverlay();
  const o=overlay=h('div','ov'),hd=h('div','gh'),b=h('div','body'),x=h('button','btn','Close');
  x.onclick=()=>{hideOverlay();if(!(c.dc&&c.dc.readyState==='open')){close(c);tiles()}};
  hd.append(h('b','',`Add CAM ${c.slot}`),x);
  const nm=h('input','txt');nm.value=c.name;nm.maxLength=16;nm.oninput=()=>{c.name=nm.value||NAMES[SLOTS.indexOf(c.slot)]};
  const cv=h('canvas','qr');try{QR.draw(cv,QR.make(c.joinUrl,'L'),8)}catch(e){cv.hidden=true}
  const cp=h('button','btn','Copy camera link');cp.onclick=()=>navigator.clipboard&&navigator.clipboard.writeText(c.joinUrl).then(()=>toast('Link copied'));
  const sc=h('button','btn acc','Scan camera code'),ta=h('textarea','txt'),go=h('button','btn','Connect');ta.rows=2;ta.placeholder='…or paste the camera’s code';
  sc.onclick=()=>scan(c,b,sc);go.onclick=()=>answer(c,ta.value);
  if(!('BarcodeDetector' in window)){sc.disabled=true;sc.textContent='Scanning not supported here · paste below'}
  b.append(h('div','',`Angle name`),nm,
    h('b','','1 · Scan this with the camera phone'),h('small','','Use the phone’s normal camera app. All phones on the same Wi-Fi or hotspot. అన్ని ఫోన్లు ఒకే Wi-Fi లో ఉండాలి.'),cv,cp,
    h('b','','2 · Then scan the code the camera shows'),sc,ta,go);
  o.append(hd,b);document.body.append(o);
}
function hideOverlay(){if(overlay){const v=overlay.querySelector('video.scan');if(v&&v.srcObject)v.srcObject.getTracks().forEach(t=>t.stop());overlay.remove();overlay=null}}
async function scan(c,body,btn){
  let det,st;try{det=new BarcodeDetector({formats:['qr_code']});st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})}catch(e){return toast('Camera or QR scanning not available here')}
  const v=h('video','scan');v.muted=true;v.playsInline=true;v.srcObject=st;btn.after(v);await v.play().catch(()=>{});btn.disabled=true;
  while(v.isConnected&&!(c.dc&&c.dc.readyState==='open')){
    try{const r=await det.detect(v),q=r.find(x=>/[#&?]a=/.test(x.rawValue));if(q){st.getTracks().forEach(t=>t.stop());v.remove();btn.disabled=false;return answer(c,q.rawValue)}}catch(e){}
    await new Promise(r=>setTimeout(r,250));
  }
  st.getTracks().forEach(t=>t.stop());
}
async function answer(c,text){
  try{const a=await LK.dec(text);if(a.t!=='a')throw new Error('Not a camera code');await c.pc.setRemoteDescription({type:'answer',sdp:a.s});toast(`Connecting CAM ${c.slot}…`)}
  catch(e){toast(e.message||'Could not read the code',3500)}
}
function connected(c){
  hideOverlay();toast(`CAM ${c.slot} connected · కెమెరా కనెక్ట్ అయ్యింది`);
  send(c,{t:'hello',slot:c.slot,name:c.name});sync(c);if(!pgm)setPgm(c.slot);else send(c,{t:'tally',s:c.slot===pgm?'pgm':''});
  tiles();$('#allrec').disabled=false;
  const next=SLOTS.find(s=>!cams[s].pc);if(next&&live().length<6)setTimeout(()=>{if(!overlay)toast(`Tap “+ ADD CAM ${next}” for the next phone`)},1500);
}
function lost(c){if(!c.pc)return;toast(`CAM ${c.slot} disconnected`,4000);c.stEl&&(c.stEl.textContent='offline');if(!live().length)$('#allrec').disabled=!rec}
function close(c){try{c.dc&&c.dc.close()}catch(e){}try{c.pc&&c.pc.close()}catch(e){}c.pc=c.dc=null;if(c.video)c.video.srcObject=null}

/* ── clock sync: 8 pings, keep the fastest round trip ── */
async function sync(c){c.samples=[];c.rtt=999;for(let i=0;i<8;i++){send(c,{t:'ping',h:now()});await new Promise(r=>setTimeout(r,120))}}
setInterval(()=>live().forEach(c=>{if(!rec)sync(c)}),30000);
function msg(c,m){
  if(m.t==='pong'){const t=now(),rtt=t-m.h;if(rtt<c.rtt||!c.samples||c.samples.length<1){c.rtt=rtt;c.off=(m.h+t)/2-m.c}(c.samples=c.samples||[]).push(rtt);return}
  if(m.t==='st'){c.st=m;status(c);return}
  if(m.t==='clip'){c.lastClip=m;onClip(c,m);return}
  if(m.t==='nofile'){toast(`CAM ${c.slot}: ${m.name} is no longer on the phone`)}
}
function status(c){
  if(!c.stEl)return;const s=c.st;c.stEl.replaceChildren();
  if(s.rec)c.stEl.append(h('span','r','● '+(s.time||'').replace(/^● REC /,'').split(' ·')[0]));
  c.stEl.append(h('span','',s.res?`${s.res.split('×')[1]}p${s.fps}`:''),h('span','',s.bat||''),h('span','',c.rtt<999?`${Math.round(c.rtt)} ms`:''));
  if(s.clip&&s.clip[0]>2)c.stEl.append(h('span','r',`CLIP ${s.clip[0]}%`));
}

/* ── ALL REC / STOP ── */
$('#allrec').onclick=()=>{
  if(rec){
    live().forEach(c=>send(c,{t:'stop'}));
    rec.end=now();ST.put('takes',{...rec,cams:rec.cams}).catch(()=>{});toast(`Take ${rec.key} saved`);
    rec=null;$('#tk').value=+$('#tk').value+1;$('#allrec').textContent='● ALL REC';$('#allrec').classList.remove('on');$('#mark').disabled=true;return;
  }
  const L=live();if(!L.length)return toast('No cameras connected');
  const s=slate(),at=now()+800; /* 0.8 s lead so every phone gets the message first */
  L.forEach(c=>send(c,{t:'recAt',at:at-c.off,hubAt:at,...s}));
  rec={key:takeKey(s),...s,hubStart:at,cams:L.map(c=>({slot:c.slot,name:c.name,off:c.off,rtt:c.rtt})),cuts:[{t:at,cam:pgm||L[0].slot}],marks:[],created:Date.now()};
  $('#allrec').textContent='■ STOP ALL';$('#allrec').classList.add('on');$('#mark').disabled=false;
};
$('#mark').onclick=()=>{if(!rec)return;rec.marks.push(now());live().forEach(c=>send(c,{t:'mark'}));toast(`Marker ${rec.marks.length}`,900)};
setInterval(()=>{const t=$('#stime');if(!rec){t.textContent='';return}const s=Math.max(0,(now()-rec.hubStart)/1000);t.textContent=`● ${rec.key} ${p2(s/60)}:${p2(s%60)}`},250);

/* ── clip transfer ── */
const queue=[];let pulling=false;
function onClip(c,m){if($('#autopull').checked){queue.push([c,m.name]);pump()}}
async function pump(){if(pulling)return;pulling=true;while(queue.length){const[c,n]=queue.shift();if(c.dc&&c.dc.readyState==='open'){send(c,{t:'pull',name:n});await new Promise(r=>{c.done=r;setTimeout(r,10*60e3)})}}pulling=false}
function receive(c,ch){
  if(!ch.label.startsWith('f:'))return;ch.binaryType='arraybuffer';let meta=null,parts=[],got=0;const t0=performance.now();
  ch.onmessage=async e=>{
    if(typeof e.data==='string'){
      if(e.data==='EOF'){const blob=new Blob(parts,{type:meta.type});parts=[];c.bar.style.width='0';
        try{await ST.put('clips',{...meta,blob,received:Date.now()});const s=(performance.now()-t0)/1000;toast(`CAM ${c.slot}: ${meta.name} · ${(blob.size/1e6).toFixed(1)} MB in ${s.toFixed(1)} s`)}
        catch(err){toast('Could not store clip: '+(err.message||err),5000)}
        ch.close();c.done&&c.done();refreshClips();return}
      meta=JSON.parse(e.data);return;
    }
    parts.push(e.data);got+=e.data.byteLength;if(meta)c.bar.style.width=(got/meta.size*100).toFixed(1)+'%';
  };
}

/* ── per-camera remote sheet ── */
function camSheet(c){
  document.querySelectorAll('.sheetc').forEach(x=>x.remove());
  const s=c.st,sh=h('div','sheetc'),top=h('div','r'),x=h('button','btn','Close');x.onclick=()=>sh.remove();
  top.append(h('b','',`CAM ${c.slot} · ${c.name}`),h('span','grow'),x);sh.append(top);
  const slider=(lab,range,val,log,fmt,cb)=>{const r=h('div','r'),i=h('input'),o=h('output','',val!=null?fmt(val):'—');i.type='range';i.min=0;i.max=1000;
    const toV=t=>log?range[0]*Math.pow(range[1]/range[0],t/1000):range[0]+(range[1]-range[0])*t/1000,toT=v=>log?Math.log(v/range[0])/Math.log(range[1]/range[0])*1000:(v-range[0])/(range[1]-range[0])*1000;
    if(val!=null)i.value=toT(val);i.oninput=()=>{const v=toV(+i.value);o.textContent=fmt(v);cb(v)};r.append(h('label','',lab),i,o);return r};
  if(s.fdR)sh.append(slider('FOCUS',s.fdR,s.fd,1,v=>v>=9.5?'∞':v.toFixed(2)+' m',v=>send(c,{t:'focus',v})));
  if(s.zR)sh.append(slider('ZOOM',s.zR,s.zoom,0,v=>v.toFixed(1)+'×',v=>send(c,{t:'zoom',v})));
  const r=h('div','r'),b=(l,fn)=>{const y=h('button','btn',l);y.onclick=fn;return y};
  r.append(b('Auto focus',()=>send(c,{t:'af'})),b('Program',()=>setPgm(c.slot)),b('Remove',()=>{close(c);c.tile=null;sh.remove();if(pgm===c.slot)pgm='';tiles()}));
  sh.append(r);if(!s.fdR&&!s.zR)sh.append(h('small','','This phone’s browser does not expose manual focus or zoom.'));
  document.body.append(sh);
}

/* ── clips panel ── */
async function refreshClips(){try{const n=(await ST.all('clips')).filter(c=>c.kind!=='audio').length;$('#clipsb').textContent=`Clips (${n})`}catch(e){}}
$('#clipsb').onclick=async()=>{
  hideOverlay();const o=overlay=h('div','ov'),hd=h('div','gh'),b=h('div','body'),x=h('button','btn','Close');x.onclick=hideOverlay;
  hd.append(h('b','','Clips on this device'),x);const list=h('div','list');
  const clips=(await ST.all('clips')).filter(c=>c.kind!=='audio').sort((a,b)=>a.name<b.name?-1:1),takes={};clips.forEach(c=>(takes[c.take]=takes[c.take]||[]).push(c));
  if(!clips.length)list.append(h('small','','No clips yet. Record with ALL REC; clips arrive here after each take.'));
  Object.keys(takes).sort().forEach(k=>{
    const hh=h('h4','',k+' '),ed=h('a','btn','Edit take');ed.href='editor.html#take='+encodeURIComponent(k);ed.style.marginLeft='8px';hh.append(ed);list.append(hh);
    takes[k].forEach(c=>{const it=h('div','it'),dl=h('button','btn','Save'),rm=h('button','btn','✕');
      dl.onclick=()=>{const a=h('a');a.href=URL.createObjectURL(c.blob);a.download=c.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};
      rm.onclick=async()=>{await ST.del('clips',c.name);it.remove();refreshClips()};
      it.append(h('span','pn',`CAM ${c.cam} · ${c.name}`),h('small','',`${(c.blob.size/1e6).toFixed(1)} MB · ${(+c.dur).toFixed(1)} s`),dl,rm);list.append(it)});
  });
  b.append(list);o.append(hd,b);document.body.append(o);
};

if(navigator.wakeLock)navigator.wakeLock.request('screen').catch(()=>{});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
addEventListener('resize',tiles);
tiles();refreshClips();
window.STUDIO={cams,pair,answer,setPgm,live}; /* used by tests */
})();
