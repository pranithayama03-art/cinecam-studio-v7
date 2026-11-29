/* Studio camera (v7): joins a CineCam Studio hub. Opened from the hub's QR (index.html#j=…).
   Sends a low-res proxy picture, follows synced ALL REC / STOP, shows tally, names files per camera, sends clips to the hub. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,V=$('#v'),LK=window.LINK;
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const p2=n=>String(Math.floor(n)).padStart(2,'0');
const now=()=>performance.timeOrigin+performance.now();
let lastAns='',pc=null,dc=null,sender=null,slot='',label='',modal=null,take=null,lastTake=null;
const clips=new Map();
const chip=h('span');chip.id='stc';$('#bat').before(chip);
const tally=h('div');tally.id='tally';tally.hidden=true;document.body.append(tally);
const send=o=>{if(dc&&dc.readyState==='open')dc.send(JSON.stringify(o))};

/* File names: PREFIX_S03_2B_T01_CAMA.mp4, same take name on every camera */
const baseName=CC.vname;
CC.vname=ext=>{const t=take||lastTake;if(!slot||!t)return baseName(ext);return`${S.prefix||'CINECAM'}_S${p2(t.sc)}_${t.shot}_T${p2(t.take)}_CAM${slot}.${ext}`};
const baseSlate=CC.slateText;
CC.slateText=()=>take?`S${p2(take.sc)} ${take.shot} T${p2(take.take)} · CAM ${slot}`:baseSlate();

async function join(code){
  let o;try{o=await LK.dec('#o='+code);if(o.t!=='s')throw 0}catch(e){return CC.toast('This studio link is damaged. Ask the director for a new QR.',4000)}
  if(!cam.track){CC.toast('Camera is not running');return}
  pc=new RTCPeerConnection(LK.ICE);
  pc.ondatachannel=e=>{if(e.channel.label==='ctl'){dc=e.channel;dc.onmessage=x=>{try{onMsg(JSON.parse(x.data))}catch(err){}};dc.onopen=opened;dc.onclose=closed}};
  pc.onconnectionstatechange=()=>{if(pc&&pc.connectionState==='failed')closed()};
  await pc.setRemoteDescription({type:'offer',sdp:o.s});
  const tr=pc.getTransceivers().find(t=>t.receiver.track&&t.receiver.track.kind==='video');
  tr.direction='sendonly';await tr.sender.replaceTrack(cam.track);sender=tr.sender;LK.preferCodecs(tr);
  await pc.setLocalDescription(await pc.createAnswer());await LK.iceDone(pc);
  const ans=await LK.enc({t:'a',s:LK.slim(pc.localDescription.sdp)});
  slot=o.slot||'';label=o.name||'';
  lastAns=new URL('studio.html',location.href).href+'#a='+ans;showAnswer(lastAns,ans);
}
function showAnswer(url,code){
  modal=h('div','gv');const hd=h('div','gh'),body=h('div','pair'),cv=h('canvas','qr');
  hd.append(h('b','',`Join studio as CAM ${slot}${label?' · '+label:''}`));
  try{window.QR.draw(cv,window.QR.make(url,'L'),8)}catch(e){cv.hidden=true}
  const cp=h('button','btn','Copy code');cp.onclick=()=>navigator.clipboard&&navigator.clipboard.writeText(code).then(()=>CC.toast('Code copied'));
  const x=h('button','btn','Cancel');x.onclick=()=>{close();modal&&modal.remove();modal=null};
  body.append(h('b','','Show this to the director’s phone'),h('small','','On the studio screen tap “Scan camera code”. డైరెక్టర్ ఫోన్‌కి ఈ QR చూపించండి.'),cv,cp,x);
  modal.append(hd,body);document.body.append(modal);
}
function opened(){
  if(modal){modal.remove();modal=null}
  chip.textContent=`STUDIO · CAM ${slot}`;CC.toast(`Connected to studio as CAM ${slot} · స్టూడియోకి కనెక్ట్ అయ్యింది`);
  /* proxy picture: about 640 px, 600 kbps, so six cameras fit on one phone */
  setTimeout(()=>{try{const p=sender.getParameters();if(p.encodings&&p.encodings[0]){p.encodings[0].maxBitrate=600000;p.encodings[0].scaleResolutionDownBy=Math.max(1,Math.max(V.videoWidth,V.videoHeight)/640);sender.setParameters(p).catch(()=>{})}}catch(e){}},500);
  if(navigator.wakeLock)navigator.wakeLock.request('screen').catch(()=>{});
}
function closed(){if(!pc)return;chip.textContent='STUDIO · offline';tally.hidden=true;CC.toast('Studio connection lost',4000);close()}
function close(){try{dc&&dc.close()}catch(e){}try{pc&&pc.close()}catch(e){}pc=dc=sender=null}

/* Start exactly at a time given in this phone's clock (hub converts using the measured offset) */
function startAt(at){
  const go=()=>{if(CC.rec.on)return;if(S.mode!=='video'){const b=document.querySelector('#modes [data-m=video]');b&&b.click()}
    const t=now();CC.rec.start();if(take)take.late=t-at};
  const wait=()=>{const d=at-now();if(d<=1)return go();if(d>40)setTimeout(wait,d-30);else{while(now()<at);go()}};
  wait();
}
function onMsg(m){
  switch(m.t){
    case'hello':slot=m.slot;label=m.name||'';chip.textContent=`STUDIO · CAM ${slot}`;break;
    case'ping':send({t:'pong',h:m.h,c:now()});break;
    case'recAt':if(CC.rec.on)return;take={sc:m.sc,shot:m.shot,take:m.take,hubAt:m.hubAt,at:m.at,late:0};startAt(m.at);break;
    case'stop':if(CC.rec.on)CC.rec.stop();break;
    case'tally':tally.hidden=!m.s;tally.className=m.s||'';if(m.s==='pgm'&&navigator.vibrate)navigator.vibrate(15);break;
    case'pull':sendFile(m.name);break;
    default:CC.remoteCmd&&CC.remoteCmd(m);
  }
}
CC.on('rec',()=>{if(!CC.rec.on&&take){lastTake=take;take=null}});
CC.on('saved',({name,blob})=>{
  if(!slot||blob.type.startsWith('image')||!lastTake)return;
  const t=lastTake,pre=CC.rec.pre||0,hubStart=t.hubAt+t.late-pre*1000;
  clips.set(name,{blob,hubStart,dur:CC.rec.dur||0,take:`S${p2(t.sc)}_${t.shot}_T${p2(t.take)}`});
  while(clips.size>12)clips.delete(clips.keys().next().value);
  send({t:'clip',name,size:blob.size,dur:CC.rec.dur||0,hubStart,take:`S${p2(t.sc)}_${t.shot}_T${p2(t.take)}`,type:blob.type});
  lastTake=null;
});

/* Clip transfer over its own data channel, with back-pressure. 60 KB messages work on every browser. */
async function sendFile(name){
  const c=clips.get(name);if(!c||!pc)return send({t:'nofile',name});
  const ch=pc.createDataChannel('f:'+name,{ordered:true});ch.binaryType='arraybuffer';
  await new Promise((r,j)=>{ch.onopen=r;ch.onerror=j});
  ch.send(JSON.stringify({name,size:c.blob.size,type:c.blob.type,hubStart:c.hubStart,dur:c.dur,take:c.take,cam:slot,label}));
  const CH=60000;ch.bufferedAmountLowThreshold=1<<20;
  for(let o=0;o<c.blob.size;o+=CH){
    if(ch.readyState!=='open')return;
    if(ch.bufferedAmount>(4<<20))await new Promise(r=>{ch.onbufferedamountlow=()=>{ch.onbufferedamountlow=null;r()}});
    ch.send(await c.blob.slice(o,o+CH).arrayBuffer());
  }
  ch.send('EOF');
}
setInterval(()=>{if(dc&&dc.readyState==='open'&&CC.remoteStatus)send(CC.remoteStatus())},500);
setInterval(()=>{if(sender&&cam.track&&sender.track!==cam.track&&cam.track.readyState==='live')sender.replaceTrack(cam.track).catch(()=>{})},1000);

/* Joined from the hub's QR: index.html#j=CODE */
const m=location.hash.match(/j=([\w-]+)/);
if(m){history.replaceState(null,'',location.pathname);let done=false;CC.on('start',()=>{if(!done){done=true;setTimeout(()=>join(m[1]),300)}});if(cam.track){done=true;join(m[1])}}
CC.studio={join,get answerUrl(){return lastAns},get slot(){return slot},get open(){return!!(dc&&dc.readyState==='open')}};
})();
