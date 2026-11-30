/* Face tracking (v9): finds faces with the MediaPipe face detector (downloaded from the internet the first time, then cached)
   or the browser's own FaceDetector where it exists. Draws a box on the face and keeps the camera's focus + exposure point,
   the lens blur and the subject light on it. Manual focus (dial, focus pull, queue) is never overridden. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o),V=$('#v');
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const tr=(a,b)=>S.lang!=='en'?a:b;
if(!('track' in S))S.track=false;
const FM=['https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite'];
const st={state:'off',det:null,kind:'',busy:false,errs:0,lastPoi:0,poi:null};
const box=h('div');box.id='facebox';box.hidden=true;$('#frame').append(box);
const sc=document.createElement('canvas'),sx=sc.getContext('2d');
CC.face=null;

async function load(){
  if(st.state==='loading'||st.state==='ready')return;st.state='loading';
  CC.toast(tr('ఫేస్ ట్రాకింగ్ సిద్ధమవుతోంది…','Preparing face tracking…'),2500);
  if(navigator.onLine&&CC.mp){try{const{mod,fs}=await CC.mp();
    for(const url of FM){for(const delegate of ['GPU','CPU']){try{st.det=await mod.FaceDetector.createFromOptions(fs,{baseOptions:{modelAssetPath:url,delegate},runningMode:'VIDEO',minDetectionConfidence:.5});st.kind='mp';break}catch(e){}}if(st.det)break}
  }catch(e){console.warn('face tracking',e)}}
  if(!st.det&&'FaceDetector' in window){try{st.det=new window.FaceDetector({fastMode:true,maxDetectedFaces:4});st.kind='native'}catch(e){}}
  if(st.det){st.state='ready';CC.toast(tr('ఫేస్ ట్రాకింగ్ ఆన్: ఫోకస్, వెలుతురు ముఖాన్ని అనుసరిస్తాయి','Face tracking on: focus and exposure follow the face'),3000)}
  else{st.state='failed';S.track=false;CC.save();CC.toast(tr('ఫేస్ ట్రాకింగ్ లోడ్ కాలేదు: మొదటిసారి ఇంటర్నెట్ కావాలి.','Face tracking could not load: it needs internet the first time.'),5000)}
}
async function detect(){
  if(st.busy||!V.videoWidth)return;st.busy=true;
  try{
    const vw=V.videoWidth,vh=V.videoHeight,w=320,hh=Math.round(320*vh/vw);if(sc.width!==w||sc.height!==hh){sc.width=w;sc.height=hh}sx.drawImage(V,0,0,w,hh);
    let faces=[];
    if(st.kind==='mp'){const r=st.det.detectForVideo(sc,performance.now());faces=((r&&r.detections)||[]).map(d=>{const b=d.boundingBox;return{x:b.originX/w,y:b.originY/hh,w:b.width/w,h:b.height/hh}})}
    else{const r=await st.det.detect(sc);faces=r.map(f=>{const b=f.boundingBox;return{x:b.x/w,y:b.y/hh,w:b.width/w,h:b.height/hh}})}
    use(faces);st.errs=0;
  }catch(e){if(++st.errs>25){st.state='failed';S.track=false;CC.save();CC.toast(tr('ఫేస్ ట్రాకింగ్ ఆగిపోయింది.','Face tracking stopped.'))}}
  finally{st.busy=false}
}
/* faces in video coordinates (0..1, x right, y down) */
function use(faces){
  const now=performance.now();
  if(!faces.length){if(CC.face&&now-CC.face.t>900){CC.face=null;box.hidden=true}return}
  let f=faces[0];
  if(CC.face){let bd=1e9;const p=CC.face;faces.forEach(x=>{const d=Math.hypot(x.x+x.w/2-p.x-p.w/2,x.y+x.h/2-p.y-p.h/2);if(d<bd){bd=d;f=x}})}
  else faces.forEach(x=>{if(x.w*x.h>f.w*f.h)f=x});
  const p=CC.face,k=p?.5:1,m=(a,b)=>p?a+(b-a)*k:b;
  const s={x:m(p&&p.x,f.x),y:m(p&&p.y,f.y),w:m(p&&p.w,f.w),h:m(p&&p.h,f.h),t:now};CC.face=s;
  const d=toScreen(s);box.style.left=d.x*100+'%';box.style.top=d.y*100+'%';box.style.width=d.w*100+'%';box.style.height=d.h*100+'%';box.hidden=false;
  CC.focus={x:d.x+d.w/2,y:d.y+d.h/2}; /* spot meter, loupe and focus ring follow the face */
  const cx=s.x+s.w/2,cy=s.y+s.h/2,c=cam.caps||{};
  if(c.focusMode&&cam.man.focusMode!=='manual'&&(!st.poi||Math.hypot(cx-st.poi.x,cy-st.poi.y)>.04||now-st.lastPoi>2500)&&now-st.lastPoi>700){
    st.poi={x:cx,y:cy};st.lastPoi=now;
    cam.set({pointsOfInterest:[{x:cx,y:cy}],focusMode:c.focusMode.includes('continuous')?'continuous':'single-shot'});
  }
}
/* video coordinates → screen: undo stabilization zoom/shift, mirror the front camera preview */
function toScreen(s){
  const on=+S.stab>0&&CC.stab,z=on?CC.stab.z:1,o=on?CC.stab.off:{x:0,y:0};
  let x=(s.x-.5-o.x)*z+.5,y=(s.y-.5-o.y)*z+.5;const w=s.w*z,hh=s.h*z;
  if(/scaleX\(-1\)/.test(V.style.transform||''))x=1-x-w;return{x,y,w,h:hh};
}
setInterval(()=>{if(S.track&&st.state==='ready')detect();else if(!S.track&&!box.hidden){box.hidden=true;CC.face=null}},110);
CC.faceInput=use; /* other detectors (or tests) can feed faces */
CC.faceState=()=>st.state;
T({tab:'CAPTURE',k:'track',label:'Face tracking (focus, light and blur follow the face)',type:'toggle',ess:1,on:v=>{if(v)load();else{CC.face=null;box.hidden=true}}});
if(S.track)CC.on('start',()=>load());
})();
