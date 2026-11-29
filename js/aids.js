/* Monitoring aids: peaking, zebra, false colour, histogram, waveform, loupe, guides, level. Draws on #ov only. */
(()=>{
const CC=window.CC,W=320,H=180,sm=document.createElement('canvas'),mk=document.createElement('canvas');
sm.width=mk.width=W;sm.height=mk.height=H;
const sx=sm.getContext('2d',{willReadFrequently:true}),mg=mk.getContext('2d'),img=mg.createImageData(W,H),L=new Float32Array(W*H);
const ov=CC.$('#ov'),og=ov.getContext('2d'),hc=CC.$('#hist'),wc=CC.$('#wave'),vc=CC.$('#vec'),vu=CC.$('#vuf');
CC.focus={x:.5,y:.5};CC.roll=0;
addEventListener('deviceorientation',e=>{if(e.gamma==null)return;const a=(screen.orientation&&screen.orientation.angle)||0;CC.roll=a===0?e.gamma:a===180?-e.gamma:a===90?-e.beta:e.beta});
function fcol(l){
  if(l<.04)return[115,0,180];if(l<.15)return[25,50,230];if(l<.38){const g=l*300|0;return[g,g,g]}
  if(l<.46)return[40,190,65];if(l<.55)return[140,140,140];if(l<.72)return[240,140,180];
  if(l<.92)return[180,180,180];if(l<.98)return[255,230,25];return[255,25,12];
}
/* Stop-based false colour (EL-zone style): 0 = 18% grey. sRGB video tops out near +2.5 stops, shown as CLIP. */
const ZT=[];for(let i=0;i<256;i++){const l=i/255,lin=l<=.04045?l/12.92:Math.pow((l+.055)/1.055,2.4),st=Math.log2(Math.max(lin,1e-6)/.18);
  ZT.push(l>=.98?[255,255,255]:st<-4.5?[90,0,140]:st<-3.5?[20,56,220]:st<-2.5?[0,140,230]:st<-1.5?[0,170,150]:st<-.5?[40,170,60]:st<.5?[128,128,128]:st<1.5?[190,200,60]:[240,220,40])}
const PK={green:[50,255,80],red:[255,60,60],blue:[70,140,255],yellow:[255,230,40],white:[255,255,255]};
let n=0;
function tick(){
  requestAnimationFrame(tick);if(++n%2)return;
  const v=CC.$('#v'),S=CC.S;
  if(CC.mic.on)vu.style.transform='scaleX('+Math.max(0,Math.min(1,(CC.mic.peak()+60)/60))+')';
  if(!v.videoWidth)return;
  const r=ov.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),ow=Math.round(r.width*dpr),oh=Math.round(r.height*dpr);
  if(!ow)return;if(ov.width!==ow||ov.height!==oh){ov.width=ow;ov.height=oh}
  og.clearRect(0,0,ow,oh);
  hc.hidden=!S.hist;wc.hidden=!S.wave;vc.hidden=!S.vec;CC.$('#mon').hidden=!(S.hist||S.wave||S.vec||S.parade);
  let d;
  if(S.peak||S.zebra||S.zebra2||S.fc||S.hist||S.wave||S.spot||S.clip||S.vec){
    sx.drawImage(v,0,0,W,H);d=sx.getImageData(0,0,W,H).data;
    let hi=0,lo=0;
    for(let i=0;i<W*H;i++){const l=(d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722)/255;L[i]=l;if(l>.98)hi++;else if(l<.02)lo++}
    CC.clip=[hi/(W*H)*100,lo/(W*H)*100];
  }
  if(S.peak||S.zebra||S.zebra2||S.fc){
    const o=img.data,thr=.16-.12*S.peakS,zt=S.zthr/100,z2a=(S.z2lo||60)/100,z2b=(S.z2hi||75)/100,pk=PK[S.peakC]||PK.green;o.fill(0);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=y*W+x,k=i*4,l=L[i];
      if(S.fc){const c=S.fcMode==='stops'?ZT[l*255|0]:fcol(l);o[k]=c[0];o[k+1]=c[1];o[k+2]=c[2];o[k+3]=255}
      if(S.zebra&&l>zt&&(((x+y+(n>>1))>>2)&1)){o[k]=o[k+1]=o[k+2]=255;o[k+3]=170}
      if(S.zebra2&&l>=z2a&&l<=z2b&&(((x-y+(n>>1))>>2)&1)){o[k]=255;o[k+1]=178;o[k+2]=36;o[k+3]=150}
      if(S.peak&&x>0&&y>0&&x<W-1&&y<H-1&&Math.abs(L[i+1]-L[i-1])+Math.abs(L[i+W]-L[i-W])>thr){o[k]=pk[0];o[k+1]=pk[1];o[k+2]=pk[2];o[k+3]=255}
    }
    mg.putImageData(img,0,0);og.imageSmoothingEnabled=false;og.drawImage(mk,0,0,ow,oh);
  }
  if(S.hist){
    const b=[new Uint32Array(64),new Uint32Array(64),new Uint32Array(64)];
    for(let i=0;i<W*H;i++){b[0][d[i*4]>>2]++;b[1][d[i*4+1]>>2]++;b[2][d[i*4+2]>>2]++}
    const g=hc.getContext('2d'),w=hc.width,h=hc.height,mx=Math.max(...b.map(a=>Math.max(...a)))||1;
    g.clearRect(0,0,w,h);g.fillStyle='#000a';g.fillRect(0,0,w,h);g.globalCompositeOperation='lighter';
    ['#f44','#4f6','#48f'].forEach((c,k)=>{g.strokeStyle=c;g.beginPath();for(let i=0;i<64;i++){const x=i*w/63,y=h-b[k][i]/mx*(h-4);i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()});
    g.globalCompositeOperation='source-over';
  }
  if(S.wave&&n%4===0){
    const g=wc.getContext('2d'),w=wc.width,h=wc.height;g.fillStyle='#000a';g.fillRect(0,0,w,h);
    g.fillStyle='rgba(80,255,150,.35)';
    for(let y=0;y<H;y+=4)for(let x=0;x<W;x++)g.fillRect(x*w/W,(1-L[y*W+x])*(h-2),1,1.5);
    g.fillStyle='#fff3';[.25,.5,.75].forEach(t=>g.fillRect(0,h*t,w,1));
  }
  if(S.vec&&n%4===0){
    const g=vc.getContext('2d'),w=vc.width,c=w/2,a=123*Math.PI/180;
    g.fillStyle='#000a';g.fillRect(0,0,w,w);g.strokeStyle='#fff3';g.beginPath();g.arc(c,c,c-4,0,6.3);g.moveTo(c,0);g.lineTo(c,w);g.moveTo(0,c);g.lineTo(w,c);g.stroke();
    g.strokeStyle='#ffb224aa';g.beginPath();g.moveTo(c,c);g.lineTo(c+Math.cos(a)*(c-4),c-Math.sin(a)*(c-4));g.stroke();
    g.fillStyle='rgba(80,255,150,.45)';
    for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){const k=(y*W+x)*4,r=d[k],gg=d[k+1],b=d[k+2];
      g.fillRect(c+(-.1687*r-.3313*gg+.5*b)/255*w*.9,c-(.5*r-.4187*gg-.0813*b)/255*w*.9,1,1)}
  }
  if(S.spot){
    const px=Math.min(W-3,Math.max(2,CC.focus.x*W|0)),py=Math.min(H-3,Math.max(2,CC.focus.y*H|0));let a=0;
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)a+=L[(py+j)*W+px+i];
    const pc=Math.round(a/25*100),x=CC.focus.x*ow,y=CC.focus.y*oh,rr=12*dpr;
    og.strokeStyle='#fff';og.lineWidth=dpr;og.beginPath();og.arc(x,y,rr,0,6.3);og.stroke();
    og.font=`${12*dpr}px ui-monospace,monospace`;og.fillStyle=pc>95?'#ff3b30':pc<5?'#6a8cff':'#ffb224';og.fillText(pc+'%',x+rr+4*dpr,y+4*dpr);
  }
  /* guides */
  og.lineWidth=Math.max(1,dpr);const ln=(a,b,c,e)=>{og.moveTo(a,b);og.lineTo(c,e)};
  if(S.grid!=='off'){
    og.strokeStyle='rgba(255,255,255,.4)';og.beginPath();
    if(S.grid==='thirds'||S.grid==='golden'){const a=S.grid==='thirds'?1/3:.382;[a,1-a].forEach(t=>{ln(ow*t,0,ow*t,oh);ln(0,oh*t,ow,oh*t)})}
    if(S.grid==='cross'){ln(ow/2,0,ow/2,oh);ln(0,oh/2,ow,oh/2)}
    if(S.grid==='diag'){ln(0,0,ow,oh);ln(ow,0,0,oh)}
    og.stroke();
  }
  if(S.guide!=='off'){
    const q=S.guide.split(':'),ra=q[0]/q[1],fa=ow/oh;let bw=ow,bh=oh;if(ra>fa)bh=ow/ra;else bw=oh*ra;
    const bx=(ow-bw)/2,by=(oh-bh)/2;og.fillStyle='rgba(0,0,0,.55)';
    og.fillRect(0,0,ow,by);og.fillRect(0,by+bh,ow,by);og.fillRect(0,by,bx,bh);og.fillRect(bx+bw,by,bx,bh);
    og.strokeStyle='#ffb224';og.strokeRect(bx,by,bw,bh);
  }
  if(S.safe){og.strokeStyle='rgba(255,255,255,.6)';og.setLineDash([6,5]);[.9,.8].forEach(t=>og.strokeRect(ow*(1-t)/2,oh*(1-t)/2,ow*t,oh*t));og.setLineDash([])}
  if(S.level){
    const L2=ow*.18,cx=ow/2,cy=oh/2;og.save();og.translate(cx,cy);og.rotate(-CC.roll*Math.PI/180);
    og.strokeStyle=Math.abs(CC.roll)<1?'#3ddc97':'#ffb224';og.lineWidth=2*dpr;og.beginPath();ln(-L2,0,-L2*.3,0);ln(L2*.3,0,L2,0);og.stroke();og.restore();
    og.strokeStyle='#fff8';og.lineWidth=dpr;og.beginPath();ln(cx-L2,cy,cx-L2*.3,cy);ln(cx+L2*.3,cy,cx+L2,cy);og.stroke();
  }
  if(S.loupe){
    const bs=Math.min(ow,oh)*.32,vw=v.videoWidth,vh=v.videoHeight,sw=vw/6;
    const x0=Math.max(0,Math.min(vw-sw,CC.focus.x*vw-sw/2)),y0=Math.max(0,Math.min(vh-sw,CC.focus.y*vh-sw/2));
    og.imageSmoothingEnabled=true;og.drawImage(v,x0,y0,sw,sw,ow-bs-10*dpr,10*dpr,bs,bs);
    og.strokeStyle='#ffb224';og.lineWidth=2*dpr;og.strokeRect(ow-bs-10*dpr,10*dpr,bs,bs);
  }
}
requestAnimationFrame(tick);
})();
