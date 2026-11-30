/* Remote (v6): Wi-Fi Director's Monitor, camera side. Pairing: camera shows a QR (link to director.html with the offer),
   director's screen shows a QR answer, camera scans it (or the code is pasted). Then live view + remote REC / MARK / focus / zoom. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o),V=$('#v'),LK=window.LINK;
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const D={rBit:2.5,rGrade:true};for(const k in D)if(!(k in S))S[k]=D[k];
const chip=h('span');chip.id='dirc';$('#bat').before(chip);
let lastUrl='',pc=null,dc=null,sender=null,cur=null,glStream=null,modal=null,scanning=false,status='Not connected';
const supported=!!(window.RTCPeerConnection&&window.CompressionStream&&LK);

const srcTrack=()=>{
  if(S.rGrade&&CC.grade&&CC.grade.active()){const g=$('#gl');if(!glStream||glStream.getVideoTracks()[0].readyState!=='live')glStream=g.captureStream(30);return glStream.getVideoTracks()[0]}
  return cam.track;
};
const enc=()=>{const w=V.videoWidth||1280,H=V.videoHeight||720;return{maxBitrate:Math.round(S.rBit*1e6),scaleResolutionDownBy:Math.max(1,Math.max(w,H)/1280)}};
function setStatus(t){status=t;chip.textContent=dc&&dc.readyState==='open'?'DIR ●':'';const s=document.querySelector('#rstat');if(s)s.textContent=t}
function close(){try{dc&&dc.close()}catch(e){}try{pc&&pc.close()}catch(e){}pc=dc=sender=cur=null;scanning=false;setStatus('Not connected')}

async function start(){
  if(!supported)return CC.toast('This browser cannot make a director link');
  if(!cam.track)return CC.toast('Camera is not running');
  close();$('#sheet').hidden=true;setStatus('Preparing link…');
  pc=new RTCPeerConnection(LK.ICE);
  dc=pc.createDataChannel('ctl');dc.onmessage=e=>{try{onMsg(JSON.parse(e.data))}catch(x){}};
  dc.onopen=()=>{setStatus('Director connected');CC.toast('Director connected · డైరెక్టర్ కనెక్ట్ అయ్యారు');hideModal()};
  dc.onclose=()=>{if(pc){setStatus('Director disconnected');CC.toast('Director disconnected')}};
  pc.onconnectionstatechange=()=>{if(pc&&pc.connectionState==='failed'){setStatus('Connection failed');CC.toast('Director link failed · same Wi-Fi?',4000)}};
  cur=srcTrack();
  const tr=pc.addTransceiver(cur,{direction:'sendonly',streams:[new MediaStream([cur])],sendEncodings:[enc()]});
  LK.preferCodecs(tr);sender=tr.sender;
  await pc.setLocalDescription(await pc.createOffer());await LK.iceDone(pc);
  const code=await LK.enc({t:'o',s:LK.slim(pc.localDescription.sdp)});
  const url=new URL('director.html',location.href).href+'#o='+code;
  setStatus('Waiting for the director');lastUrl=url;showModal(url);
}
async function answer(text){
  try{
    const a=await LK.dec(text);if(!a||a.t!=='a')throw new Error('That is not a director answer code');
    if(!pc||pc.signalingState!=='have-local-offer')throw new Error('Start a new link first');
    await pc.setRemoteDescription({type:'answer',sdp:a.s});setStatus('Connecting…');return true;
  }catch(e){CC.toast(e.message||'Could not read the code',3500);return false}
}

/* ── pairing modal ── */
function hideModal(){scanning=false;if(modal){modal.remove();modal=null}const b=$('#scanb');if(b)b.remove()}
function showModal(url){
  hideModal();
  modal=h('div','gv');const hd=h('div','gh'),x=h('button','btn','Close'),body=h('div','pair');x.onclick=()=>hideModal();
  hd.append(h('b','',"Director's Monitor · డైరెక్టర్ మానిటర్"),x);
  const cv=h('canvas','qr');try{window.QR.draw(cv,window.QR.make(url,'L'),8)}catch(e){cv.hidden=true}
  const s1=h('div','step');s1.append(h('b','','1 · Director scans this'),h('small','','With the phone camera (or open the link on a laptop). Both devices on the same Wi-Fi. ఒకే Wi-Fi లో ఉండాలి.'),cv);
  const row=h('div','prow'),cp=h('button','btn','Copy link');cp.onclick=()=>navigator.clipboard?navigator.clipboard.writeText(url).then(()=>CC.toast('Link copied'),()=>CC.toast('Copy failed')):CC.toast('Copy not supported');row.append(cp);
  if(navigator.share){const sh=h('button','btn','Share link');sh.onclick=()=>navigator.share({title:'CineCam director link',url}).catch(()=>{});row.append(sh)}
  s1.append(row);
  const s2=h('div','step'),sc=h('button','btn acc','Scan director’s code'),ta=h('textarea','txt'),go=h('button','btn','Connect');
  ta.rows=2;ta.placeholder='…or paste the director’s code here';
  sc.onclick=scan;go.onclick=async()=>{if(await answer(ta.value))CC.toast('Connecting…')};
  if(!('BarcodeDetector' in window))sc.disabled=true,sc.textContent='Scanning not supported here · paste below';
  s2.append(h('b','','2 · Then scan the code on the director’s screen'),sc,ta,go);
  body.append(s1,s2);modal.append(hd,body);document.body.append(modal);
}
async function scan(){
  let det;try{det=new BarcodeDetector({formats:['qr_code']})}catch(e){return CC.toast('QR scanning not supported here')}
  modal.hidden=true;scanning=true;
  const bar=h('div');bar.id='scanb';const c=h('button','btn','Cancel');c.onclick=()=>{scanning=false;bar.remove();if(modal)modal.hidden=false};
  bar.append(h('span','','Point the camera at the director’s QR code · డైరెక్టర్ QR వైపు చూపించండి'),c);$('#stage').append(bar);
  while(scanning){
    try{const r=await det.detect(V);const q=r.find(x=>/[#&?]a=|^[\w-]{40,}$/.test(x.rawValue));
      if(q){scanning=false;bar.remove();if(await answer(q.rawValue)){CC.toast('Connecting…');setTimeout(()=>{if(!(dc&&dc.readyState==='open')&&modal)modal.hidden=false},6000)}else if(modal)modal.hidden=false;return}}catch(e){}
    await new Promise(r=>setTimeout(r,250));
  }
}

/* ── commands from the director ── */
function onMsg(m){
  switch(m.t){
    case'rec':if(S.mode!=='video'){const b=document.querySelector('#modes [data-m=video]');b&&b.click()}$('#shut').click();break;
    case'photo':if(S.mode!=='photo'&&!CC.rec.on){const b=document.querySelector('#modes [data-m=photo]');b&&b.click()}if(!CC.rec.on)$('#shut').click();break;
    case'pause':CC.rec.toggle();break;
    case'mark':$('#mark').click();break;
    case'focus':if(cam.caps.focusDistance)cam.set({focusMode:'manual',focusDistance:+m.v});break;
    case'af':cam.unset('focusDistance');cam.set({focusMode:'continuous'});break;
    case'zoom':if(cam.caps.zoom)cam.set({zoom:+m.v});break;
    case'tap':{const x=Math.max(0,Math.min(1,+m.x)),y=Math.max(0,Math.min(1,+m.y));CC.focus={x,y};
      if(cam.caps.focusMode&&cam.caps.focusMode.includes('single-shot')&&cam.man.focusMode!=='manual'){cam.set({pointsOfInterest:[{x,y}],focusMode:'single-shot'});setTimeout(()=>{if(cam.man.focusMode==='single-shot')cam.set({focusMode:'continuous'})},1500)}break}
    case'queue':CC.focusQueue&&CC.focusQueue.run();break;
    case'stopq':CC.focusQueue&&CC.focusQueue.stop();break;
  }
}
/* ── status to the director + keep the sent picture current ── */
setInterval(()=>{
  if(!pc||!sender)return;
  const want=srcTrack();if(want&&want!==cur&&want.readyState==='live'){cur=want;sender.replaceTrack(want).catch(()=>{})}
  try{const p=sender.getParameters();if(p.encodings&&p.encodings[0]){const e=enc();if(Math.abs((p.encodings[0].scaleResolutionDownBy||1)-e.scaleResolutionDownBy)>.01||p.encodings[0].maxBitrate!==e.maxBitrate){Object.assign(p.encodings[0],e);sender.setParameters(p).catch(()=>{})}}}catch(e){}
},1000);
setInterval(()=>{
  if(!dc||dc.readyState!=='open')return;
  dc.send(JSON.stringify(statusObj()));
},400);
function statusObj(){
  const s=cam.st,c=cam.caps;
  return({t:'st',rec:CC.rec.on,paused:!!CC.rec.paused,time:CC.rec.on?$('#recT').textContent:'',mode:S.mode,
    res:s.width?`${s.width}×${s.height}`:'',fps:Math.round(s.frameRate||0),iso:s.iso!=null?Math.round(s.iso):null,ss:s.exposureTime?'1/'+Math.round(1e4/s.exposureTime):null,
    wb:s.colorTemperature?Math.round(s.colorTemperature):null,fd:s.focusDistance!=null?+s.focusDistance:null,zoom:s.zoom!=null?+s.zoom:null,
    bat:$('#bat').textContent,clip:CC.clip?CC.clip.map(x=>+x.toFixed(1)):null,slate:CC.slateText?CC.slateText():'',pre:!!(CC.preroll&&CC.preroll.armed),
    fdR:c.focusDistance?[Math.max(c.focusDistance.min,.01),Math.min(c.focusDistance.max,20)]:null,zR:c.zoom?[c.zoom.min,c.zoom.max]:null,q:!!CC.focusQueue});
}

/* ── REMOTE tab ── */
T({tab:'REMOTE',type:'custom',render:()=>{
  const d=h('div','info'),st=h('div','');st.id='rstat';st.textContent=status;d.append(st);
  const r=h('div','prow'),b=(l,fn)=>{const x=h('button','btn',l);x.onclick=fn;return x};
  r.append(b(pc?'New director link':'Start director link',start));if(pc)r.append(b('Disconnect',()=>{close();CC.sheet()}));
  if(pc&&pc.signalingState==='have-local-offer')r.append(b('Show pairing',()=>{$('#sheet').hidden=true;if(modal)modal.hidden=false;else start()}));
  d.append(r);
  const lk=h('div','prow');[['studio.html','Open Studio hub (director, up to 6 phones)'],['editor.html','Open Editor']].forEach(([u,t])=>{const a=h('a','btn',t);a.href=u;a.style.textDecoration='none';a.style.color='inherit';lk.append(a)});d.append(lk);
  d.append(h('p','',supported?'Director watches the live picture on another phone or laptop and can start/stop recording, add markers, pull focus and zoom. Works best when both devices are on the same Wi-Fi network. No server or account is used.':'This browser does not support WebRTC pairing.'));
  return d;
}});
T({tab:'REMOTE',k:'rBit',label:'Monitor stream quality',type:'select',opts:[[1,'Low · 1 Mbps'],[2.5,'Medium · 2.5 Mbps'],[5,'High · 5 Mbps']]});
T({tab:'REMOTE',k:'rGrade',label:'Send the graded picture (LUT & effects)',type:'toggle'});
CC.remoteCmd=onMsg;CC.remoteStatus=statusObj;
CC.director={start,answer,close,get url(){return lastUrl},get open(){return!!(dc&&dc.readyState==='open')}};
CC.tools.sort((a,b)=>(a.tab==='INFO')-(b.tab==='INFO'));
})();
