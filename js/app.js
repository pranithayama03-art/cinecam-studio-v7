/* UI: pro parameter strip, dial, lens picker, shutter logic, settings sheet. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam;
const el=(t,a={},...c)=>{const e=document.createElement(t);for(const k in a){if(k.startsWith('on'))e.addEventListener(k.slice(2),a[k]);else if(a[k]!==false&&a[k]!=null)e.setAttribute(k,a[k]===true?'':a[k])}e.append(...c.flat().filter(x=>x!=null));return e};
const p2=n=>String(n).padStart(2,'0');

/* ── Manual parameters: each maps a track capability to constraints ── */
const autoExp=()=>{cam.unset('iso','exposureTime');return{exposureMode:'continuous'}};
const P=[
 {id:'iso',lab:'ISO',cap:'iso',f:v=>Math.round(v),on:v=>({exposureMode:'manual',iso:v,exposureTime:cam.man.exposureTime||cam.st.exposureTime}),off:autoExp},
 {id:'ss',lab:'SHUTTER',cap:'exposureTime',log:1,f:v=>S.angle?Math.round(v/1e4*(cam.st.frameRate||S.fps)*360)+'°':'1/'+Math.round(1e4/v),on:v=>({exposureMode:'manual',exposureTime:v,iso:cam.man.iso||cam.st.iso}),off:autoExp},
 {id:'ev',lab:'EV',cap:'exposureCompensation',def:0,f:v=>(v>0?'+':'')+(+v).toFixed(1),on:v=>({exposureCompensation:v}),off:()=>({exposureCompensation:0})},
 {id:'focus',lab:'FOCUS',cap:'focusDistance',log:1,hi:10,f:v=>v>=9.5?'∞':(+v).toFixed(2)+' m',on:v=>({focusMode:'manual',focusDistance:v}),off:()=>{cam.unset('focusDistance');return{focusMode:'continuous'}}},
 {id:'wb',lab:'WB',cap:'colorTemperature',f:v=>Math.round(v)+' K',on:v=>({whiteBalanceMode:'manual',colorTemperature:v}),off:()=>{cam.unset('colorTemperature');return{whiteBalanceMode:'continuous'}}},
 {id:'zoom',lab:'ZOOM',cap:'zoom',def:1,f:v=>(+v).toFixed(1)+'×',on:v=>({zoom:v}),off:()=>({zoom:Math.max(1,cam.caps.zoom.min)})},
 {id:'con',lab:'CONTRAST',cap:'contrast',f:v=>Math.round(v),on:v=>({contrast:v}),off:()=>{cam.unset('contrast');return{}}},
 {id:'sat',lab:'SATURATION',cap:'saturation',f:v=>Math.round(v),on:v=>({saturation:v}),off:()=>{cam.unset('saturation');return{}}},
 {id:'shp',lab:'SHARPNESS',cap:'sharpness',f:v=>Math.round(v),on:v=>({sharpness:v}),off:()=>{cam.unset('sharpness');return{}}}
];
const isMan=p=>p.cap in cam.man&&(p.def==null||cam.man[p.cap]!==p.def);
let sel=null;

function params(){
  const box=$('#params');box.replaceChildren();
  P.forEach(p=>{p.btn=el('button',{class:'pbtn',disabled:!cam.caps[p.cap],onclick:()=>pick(p)},el('small',{},p.lab),el('b',{},'—'));box.append(p.btn)});
  refresh();
}
function refresh(){
  P.forEach(p=>{
    if(!p.btn||!cam.caps[p.cap])return;
    const v=cam.st[p.cap],m=isMan(p);
    p.btn.querySelector('b').textContent=v==null?'—':p.f(v);
    p.btn.querySelector('small').textContent=p.lab+(m?' · M':' · A');
    p.btn.classList.toggle('man',m);p.btn.setAttribute('aria-pressed',String(sel===p));
  });
  const s=cam.st,p=Math.min(s.width||0,s.height||0);$('#sInfo').textContent=s.width?`${p>=2000?'4K':p>=1400?'1440p':p>=1000?'1080p':p+'p'} · ${Math.round(s.frameRate||0)} fps`:'—';
  lensState();
}
function pick(p){sel=sel===p?null:p;$('#dial').hidden=!sel;if(sel)dial();refresh()}
function dial(){
  const p=sel,c=cam.caps[p.cap];if(!c){sel=null;$('#dial').hidden=true;return}
  const lo=p.log?Math.max(c.min,.01):c.min,hi=Math.min(c.max,p.hi||c.max);
  const toV=t=>p.log?lo*Math.pow(hi/lo,t):lo+(hi-lo)*t;
  const toT=v=>Math.min(1,Math.max(0,p.log?Math.log(v/lo)/Math.log(hi/lo):(v-lo)/(hi-lo)));
  const r=$('#dr'),cur=cam.man[p.cap]??cam.st[p.cap]??lo;
  r.value=Math.round(toT(cur)*1000);$('#dl').textContent=p.lab;$('#dv').textContent=p.f(cur);
  r.oninput=()=>{let v=toV(r.value/1000);if(c.step&&!p.log)v=Math.round((v-lo)/c.step)*c.step+lo;v=Math.min(hi,Math.max(lo,v));cam.set(p.on(v));$('#dv').textContent=p.f(v);refresh()};
  $('#da').onclick=()=>{cam.set(p.off());dial();refresh()};
}

/* ── Lens picker: real camera devices + zoom steps ── */
function lensName(d,i,n){
  if(/front|user/i.test(d.label))return'Front';if(/ultra/i.test(d.label))return'0.5× Ultra-wide';if(/tele/i.test(d.label))return'Tele';
  return n===1?'Main':/back camera$/i.test(d.label)?'Main':'Lens '+(i+1);
}
function lenses(){
  const box=$('#lenses');box.replaceChildren();
  const front=cam.st.facingMode==='user',dv=cam.devs.filter(d=>/front|user/i.test(d.label)===front);
  dv.forEach((d,i)=>box.append(el('button',{class:'pill','data-d':d.deviceId,onclick:()=>{S.dev=d.deviceId;CC.save();cam.start()}},lensName(d,i,dv.length))));
  const z=cam.caps.zoom;
  if(z){if(dv.length)box.append(el('span',{class:'sp'}));
    [.5,1,2,3,5,10].filter(v=>v>=z.min-.01&&v<=z.max+.01).forEach(v=>box.append(el('button',{class:'pill','data-z':v,onclick:()=>{cam.set({zoom:v});refresh()}},v+'×')))}
  lensState();
}
function lensState(){
  document.querySelectorAll('#lenses [data-d]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.d===cam.st.deviceId)));
  const z=cam.st.zoom;document.querySelectorAll('#lenses [data-z]').forEach(b=>b.setAttribute('aria-pressed',String(z!=null&&Math.abs(z-+b.dataset.z)<.06)));
}

/* ── Frame geometry ── */
CC.frame=()=>{const v=$('#v');if(!v.videoWidth)return;
  $('#frame').style.setProperty('--ar',v.videoWidth/v.videoHeight*S.sq);
  v.style.transform=(cam.st.facingMode==='user'&&S.mirror)?'scaleX(-1)':'';};
$('#v').addEventListener('loadedmetadata',CC.frame);

/* ── Tap to focus ── */
let rt=0;
$('#frame').addEventListener('pointerdown',e=>{
  const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height,g=$('#ring');
  CC.focus={x,y};g.hidden=false;g.style.left=x*100+'%';g.style.top=y*100+'%';g.classList.remove('pop');void g.offsetWidth;g.classList.add('pop');
  clearTimeout(rt);rt=setTimeout(()=>g.hidden=true,1500);
  if(cam.caps.focusMode&&cam.caps.focusMode.includes('single-shot')&&cam.man.focusMode!=='manual'){
    cam.set({pointsOfInterest:[{x,y}],focusMode:'single-shot'});
    setTimeout(()=>{if(cam.man.focusMode==='single-shot')cam.set({focusMode:'continuous'})},1500);
  }
});

/* ── Shutter: photo / video / countdown / intervalometer ── */
let ivT=0,ivN=0,cd=false;
const countdown=()=>new Promise(r=>{let n=+S.timer;if(!n)return r();cd=true;const c=$('#count');c.hidden=false;c.textContent=n;
  const t=setInterval(()=>{if(--n<=0){clearInterval(t);c.hidden=true;cd=false;r()}else c.textContent=n},1000)});
async function fire(){
  if(!cam.track||cd)return;
  if(S.mode==='photo'){
    if(ivT){clearInterval(ivT);ivT=0;ui();return}
    await countdown();
    if(+S.interval>0){ivN=0;const f=async()=>{await CC.still();ivN++;ui()};f();ivT=setInterval(f,S.interval*1000);ui();return}
    return CC.still();
  }
  if(S.mode==='lapse'){if(!CC.lapse||CC.lapse.rendering)return;if(!CC.lapse.on)await countdown();return CC.lapse.toggle()}
  if(CC.rec.on)return CC.rec.stop(); /* video and slow motion record the same way */
  await countdown();CC.rec.start();
}
const lapseOn=()=>!!(CC.lapse&&(CC.lapse.on||CC.lapse.rendering));
function ui(){
  document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===S.mode)));
  const busy=CC.rec.on||!!ivT||lapseOn(),s=$('#shut');s.className=S.mode==='photo'?'':'vid';s.setAttribute('aria-pressed',String(busy));
  $('#modes').style.pointerEvents=busy?'none':'';$('#recT').hidden=!busy;
}
CC.ui=ui;
/* one listener for the whole strip, so modes added later (slow motion, timelapse) work too */
$('#modes').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b||CC.rec.on||ivT||lapseOn()||S.mode===b.dataset.m)return;S.mode=b.dataset.m;CC.save();ui();CC.emit('mode',S.mode)});
$('#shut').addEventListener('click',fire);
addEventListener('keydown',e=>{if(e.code==='Space'&&$('#sheet').hidden){e.preventDefault();fire()}});
$('#flip').addEventListener('click',()=>{if(CC.rec.on)return;S.facing=cam.st.facingMode==='user'?'environment':'user';S.dev='';CC.save();cam.start()});
setInterval(()=>{
  const t=$('#recT');
  if(CC.rec.on){const s=Math.floor(((CC.rec.paused?CC.rec.pa:performance.now())-CC.rec.t0)/1000);t.textContent=`${CC.rec.paused?'❚❚ PAUSED':'● REC'} ${p2(s/60|0)}:${p2(s%60)} · ${((CC.rec.bytes||0)/1e6).toFixed(0)} MB`}
  else if(ivT)t.textContent=`◉ INTERVAL · ${ivN} shots`;
  else if(CC.lapse&&CC.lapse.on)t.textContent=CC.lapse.label();
  else if(CC.lapse&&CC.lapse.rendering)t.textContent='◉ …';
  refresh();
},400);

/* ── Settings sheet (built from CC.tools) ── */
let tab=null;
const Lt=x=>CC.t?CC.t(x):x;
/* label + one-line explanation (Telugu or English) under every option */
const lab=t=>{const s=el('span',{class:'lbl'},Lt(t.label)),hh=CC.hint?CC.hint(t.label):'';if(hh)s.append(el('small',{class:'hint'},hh));return s};
function sheet(){
  const vis=CC.tools.filter(t=>!CC.visible||CC.visible(t));
  const groups=CC.groups?CC.groups(vis):[...new Set(vis.map(t=>t.tab))].map(x=>({id:x,name:x,tabs:[x]}));
  if(!groups.length)return;
  tab=groups.some(g=>g.id===tab)?tab:groups[0].id;
  $('#tabs').replaceChildren(...groups.map(g=>el('button',{'aria-selected':String(g.id===tab),onclick:()=>{tab=g.id;sheet();$('#tc').scrollTop=0}},g.name)));
  const g=groups.find(x=>x.id===tab),out=[];
  g.tabs.forEach(tb=>{const items=vis.filter(t=>t.tab===tb);if(!items.length)return;if(g.tabs.length>1)out.push(el('h4',{class:'sec'},CC.secName?CC.secName(tb):tb));items.forEach(t=>out.push(row(t)))});
  $('#tc').replaceChildren(...out);
}
CC.openSheet=g=>{if(g)tab=g;sheet();$('#sheet').hidden=false};
function row(t){
  if(t.type==='custom')return t.render();
  const dis=t.dis&&t.dis(),set=v=>{S[t.k]=v;CC.save();t.on&&t.on(v)};let ctl;
  if(t.type==='toggle'){ctl=el('input',{type:'checkbox',class:'sw',disabled:dis,onchange:e=>set(e.target.checked)});ctl.checked=!!S[t.k]}
  else if(t.type==='text'){ctl=el('input',{type:'text',class:'txt',maxlength:12,oninput:e=>set(e.target.value.replace(/[^\w-]/g,'')||'CINECAM')});ctl.value=S[t.k]}
  else if(t.type==='select'){
    ctl=el('select',{disabled:dis,onchange:e=>{const v=e.target.value;set(!t.str&&v!==''&&!isNaN(+v)?+v:v)}},(typeof t.opts==='function'?t.opts():t.opts).map(([v,l])=>el('option',{value:v},Lt(l))));ctl.value=String(S[t.k]);
  }else if(t.type==='range'){
    const o=el('output',{},t.fmt(S[t.k])),r=el('input',{type:'range',min:t.min,max:t.max,step:t.step,oninput:e=>{const v=+e.target.value;o.textContent=t.fmt(v);set(v)}});
    r.value=S[t.k];return el('div',{class:'row col'},el('div',{class:'rl'},lab(t),o),r);
  }else{const hh=CC.hint?CC.hint(t.label):'';return el('div',{class:'row col'},el('button',{class:'btn',disabled:dis,onclick:t.fn},Lt(t.label)),hh?el('small',{class:'hint'},hh):null)}
  return el('label',{class:'row'},lab(t),ctl);
}
CC.sheet=sheet;
$('#menu').addEventListener('click',()=>{sheet();$('#sheet').hidden=false});
$('#close').addEventListener('click',()=>$('#sheet').hidden=true);

/* ── Lifecycle ── */
let first=true;
CC.on('start',()=>{
  $('#msg').hidden=true;CC.frame();params();lenses();
  if(sel){if(cam.caps[sel.cap])dial();else{sel=null;$('#dial').hidden=true}}
  if(first&&S.mic)CC.mic.start();first=false;
});
CC.on('error',e=>{
  $('#msgT').textContent=(e&&e.name==='NotAllowedError'?'Camera permission denied. కెమెరా అనుమతి ఇవ్వండి.':'Camera unavailable. కెమెరా దొరకలేదు.')+' Open this app over https:// or localhost.';
  $('#msg').hidden=false;
});
CC.on('rec',ui);
CC.on('mic',()=>{$('#vu').hidden=!CC.mic.on});
$('#retry').addEventListener('click',()=>cam.start());
if(navigator.getBattery)navigator.getBattery().then(b=>{const u=()=>$('#bat').textContent=Math.round(b.level*100)+'%'+(b.charging?' ⚡':'');u();b.addEventListener('levelchange',u);b.addEventListener('chargingchange',u)});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
ui();
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)CC.emit('error',{});else cam.start();
})();
