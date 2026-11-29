/* Director's Monitor, director side: answer the camera's offer, show the answer as QR, then live view + remote controls. */
(async()=>{
const $=s=>document.querySelector(s),LK=window.LINK,pair=$('#pair'),msg=$('#pmsg'),rv=$('#rv');
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
let tt=0;const toast=(t,ms=2200)=>{const n=$('#toast');n.textContent=t;n.hidden=false;clearTimeout(tt);tt=setTimeout(()=>n.hidden=true,ms)};
let dc=null,st={},drag=0;
const send=o=>{if(dc&&dc.readyState==='open')dc.send(JSON.stringify(o))};

function askForCode(err){
  pair.hidden=false;pair.replaceChildren();
  pair.append(h('b','',"CineCam Director's Monitor"),h('p','',err||'On the camera phone open Settings → REMOTE → Start director link, then scan its QR code with this device. ఒకే Wi-Fi లో ఉండాలి.'));
  const ta=h('textarea','txt');ta.rows=3;ta.placeholder='…or paste the director link here';const b=h('button','btn','Open link');
  b.onclick=()=>{const m=ta.value.match(/#o=[\w-]+/);if(m){location.hash=m[0].slice(1);location.reload()}else toast('That is not a director link')};
  pair.append(ta,b);
}
const m=location.hash.match(/o=([\w-]+)/);
if(!m)return askForCode();
if(!window.RTCPeerConnection||!window.CompressionStream)return askForCode('This browser cannot open a director link. Use a recent Chrome, Edge or Safari.');

let offer;try{offer=await LK.dec('#o='+m[1]);if(offer.t!=='o')throw 0}catch(e){return askForCode('This link is damaged or incomplete. Start a new link on the camera.')}
const pc=new RTCPeerConnection(LK.ICE);
pc.ontrack=e=>{rv.srcObject=e.streams[0]||new MediaStream([e.track]);rv.play().catch(()=>{})};
pc.ondatachannel=e=>{dc=e.channel;dc.onopen=connected;dc.onmessage=x=>{try{const d=JSON.parse(x.data);if(d.t==='st')status(d)}catch(err){}};dc.onclose=lost};
pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')lost()};
try{
  await pc.setRemoteDescription({type:'offer',sdp:offer.s});
  await pc.setLocalDescription(await pc.createAnswer());await LK.iceDone(pc);
}catch(e){return askForCode('Could not answer this link ('+(e.message||e)+'). Start a new link on the camera.')}
const code=await LK.enc({t:'a',s:LK.slim(pc.localDescription.sdp)});
const answerUrl=location.origin+location.pathname+'#a='+code;window.DIRECTOR={answerUrl};
pair.replaceChildren();
const cv=h('canvas');try{window.QR.draw(cv,window.QR.make(answerUrl,'L'),8)}catch(e){cv.hidden=true}
const cp=h('button','btn','Copy code');cp.onclick=()=>navigator.clipboard?navigator.clipboard.writeText(code).then(()=>toast('Code copied'),()=>toast('Copy failed')):toast('Copy not supported');
pair.append(h('b','','Step 2 · Show this to the camera'),
  h('p','','On the camera phone tap “Scan director’s code” and point it at this screen. కెమెరా ఫోన్‌తో ఈ QR స్కాన్ చేయండి.'),cv,
  h('small','','Can’t scan? Copy the code and paste it on the camera phone.'),cp);

function connected(){pair.hidden=true;$('#dctl').hidden=false;toast('Connected · కనెక్ట్ అయ్యింది');
  if(navigator.wakeLock)navigator.wakeLock.request('screen').catch(()=>{});history.replaceState(null,'',location.pathname)}
function lost(){$('#dctl').hidden=true;askForCode('Connection to the camera was lost. Start a new link on the camera phone. కనెక్షన్ పోయింది.')}

/* ── status ── */
const logMap=(r,t)=>r[0]*Math.pow(r[1]/r[0],t/1000),logInv=(r,v)=>Math.round(Math.log(Math.max(r[0],Math.min(r[1],v))/r[0])/Math.log(r[1]/r[0])*1000);
const linMap=(r,t)=>r[0]+(r[1]-r[0])*t/1000,linInv=(r,v)=>Math.round((v-r[0])/(r[1]-r[0])*1000);
function status(d){
  st=d;
  $('#dtime').textContent=d.rec?d.time:(d.pre?'PRE-REC armed':'');
  $('#dslate').textContent=d.slate||'';
  $('#dinfo').innerHTML='';$('#dinfo').append(h('b','',d.res?`${d.res} · ${d.fps} fps`:'—'));
  $('#dexp').textContent=[d.iso!=null&&'ISO '+d.iso,d.ss,d.wb&&d.wb+' K',d.clip&&`HI ${d.clip[0]}%`].filter(Boolean).join(' · ');
  $('#dbat').textContent=d.bat?'CAM '+d.bat:'';
  const r=$('#drec');r.classList.toggle('on',d.rec);r.textContent=d.rec?'■ STOP':'● REC';
  $('#dmark').disabled=!d.rec;$('#dphoto').disabled=d.rec;
  $('#rowf').hidden=!d.fdR;$('#daf').disabled=!d.fdR;$('#dq').disabled=$('#dqs').disabled=!d.fdR||!d.q;$('#rowz').hidden=!d.zR;
  if(d.fdR&&d.fd!=null&&performance.now()-drag>1200){$('#dfocus').value=logInv(d.fdR,d.fd);$('#dfv').textContent=d.fd>=9.5?'∞':d.fd.toFixed(2)+' m'}
  if(d.zR&&d.zoom!=null&&performance.now()-drag>1200){$('#dzoom').value=linInv(d.zR,d.zoom);$('#dzv').textContent=d.zoom.toFixed(1)+'×'}
}

/* ── controls ── */
$('#drec').onclick=()=>{send({t:'rec'});navigator.vibrate&&navigator.vibrate(20)};
$('#dmark').onclick=()=>{send({t:'mark'});toast('Marker',900)};
$('#dphoto').onclick=()=>{send({t:'photo'});toast('Photo',900)};
$('#daf').onclick=()=>{send({t:'af'});toast('Auto focus',900)};
$('#dq').onclick=()=>send({t:'queue'});$('#dqs').onclick=()=>send({t:'stopq'});
$('#dfocus').oninput=e=>{if(!st.fdR)return;drag=performance.now();const v=logMap(st.fdR,+e.target.value);$('#dfv').textContent=v>=9.5?'∞':v.toFixed(2)+' m';send({t:'focus',v})};
$('#dzoom').oninput=e=>{if(!st.zR)return;drag=performance.now();const v=linMap(st.zR,+e.target.value);$('#dzv').textContent=v.toFixed(1)+'×';send({t:'zoom',v})};
addEventListener('keydown',e=>{if(e.target.closest('input,textarea'))return;if(e.code==='Space'){e.preventDefault();$('#drec').click()}else if(e.code==='KeyK')$('#dmark').click()});
/* tap to focus: map the tap into the video picture (object-fit: contain) */
rv.addEventListener('pointerdown',e=>{
  const r=rv.getBoundingClientRect(),vw=rv.videoWidth,vh=rv.videoHeight;if(!vw)return;
  const s=Math.min(r.width/vw,r.height/vh),w=vw*s,hh=vh*s,ox=(r.width-w)/2,oy=(r.height-hh)/2,x=(e.clientX-r.left-ox)/w,y=(e.clientY-r.top-oy)/hh;
  if(x<0||x>1||y<0||y>1)return;send({t:'tap',x,y});
  const g=$('#dring');g.hidden=false;g.style.left=(e.clientX-r.left)+'px';g.style.top=(e.clientY-r.top)+'px';clearTimeout(g._t);g._t=setTimeout(()=>g.hidden=true,1200);
});
})();
