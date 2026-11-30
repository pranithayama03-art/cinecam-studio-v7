/* Look library (v8), shared by the camera and the editor.
   Procedural 33³ colour LUTs (no files to download) and one-tap look presets that combine colour with lens/film effects. */
(()=>{
const sc=x=>x*x*(3-2*x),cl=x=>x<0?0:x>1?1:x,mx=(a,b,t)=>a+(b-a)*t,lum=(r,g,b)=>.2126*r+.7152*g+.0722*b;
const sat=(c,l,s)=>c.map(x=>l+(x-l)*s);
const LK_=30,LB=.09,LS=.84,L31=Math.log2(1+LK_);
const logEnc=x=>LB+LS*Math.log2(1+LK_*Math.max(0,x))/L31,logDec=y=>(Math.pow(2,Math.max(0,(y-LB)/LS)*L31)-1)/LK_;
/* every function maps display-referred RGB 0..1 → RGB 0..1 */
const LUTS={
  cine:['Cinema (soft film contrast)',(r,g,b)=>{let c=[r,g,b].map(x=>.02+.97*mx(x,sc(x),.38));const l=lum(...c),sh=(1-l)*(1-l),hi=l*l;
    c=[c[0]-.012*sh+.022*hi,c[1]+.004*sh+.006*hi,c[2]+.016*sh-.018*hi];return sat(c,lum(...c),.92)}],
  teal:['Teal & orange',(r,g,b)=>{const l=lum(r,g,b),w=sc(cl(l));let c=[mx(r,sc(r),.45)+.075*w-.05*(1-w),g+.012*w+.015*(1-w),mx(b,sc(b),.45)-.075*w+.065*(1-w)];return sat(c,lum(...c),1.05)}],
  soft:['Soft wedding (warm pastel)',(r,g,b)=>{let c=[r*1.03,g,b*.95].map(x=>.045+.93*mx(x,sc(x),.12));const l=lum(...c),hi=l*l;c=[c[0]+.01*hi,c[1]+.004*hi,c[2]-.02*hi];return sat(c,lum(...c),.86)}],
  film:['Warm vintage film',(r,g,b)=>[r,g,b].map((c,i)=>.035+.93*mx(c,sc(c),.35)*[1.04,1,.92][i])],
  moody:['Moody (cool, low saturation)',(r,g,b)=>{let c=[r,g,b].map(x=>Math.pow(mx(x,sc(x),.5),1.08));const l=lum(...c),sh=(1-l)*(1-l);c=[c[0]-.01*sh,c[1]+.012*sh,c[2]+.03*sh];return sat(c,lum(...c),.72)}],
  night:['Clean night',(r,g,b)=>{let c=[r,g,b].map(x=>.02+.97*mx(x,sc(x),.22));const l=lum(...c),sh=(1-l)*(1-l);c=[c[0]-.008*sh,c[1],c[2]+.02*sh];return sat(c,lum(...c),.88)}],
  vivid:['Vivid (YouTube / Reels)',(r,g,b)=>{const c=[r,g,b].map(x=>mx(x,sc(x),.25)),l=lum(...c),s0=Math.max(...c)-Math.min(...c);return sat(c,l,1.32-.45*s0)}],
  gold:['Golden hour',(r,g,b)=>{const c=[r*1.06,g*1.0,b*.86].map(x=>mx(x,sc(x),.3));return sat(c,lum(...c),1.04)}],
  mono:['Black & white',(r,g,b)=>{const l=mx(lum(r,g,b),sc(lum(r,g,b)),.6);return[l,l,l]}],
  bleach:['Bleach bypass',(r,g,b)=>{const l=lum(r,g,b);return[r,g,b].map(c=>sc(mx(c,l,.55)))}],
  /* CineCam Log: a flat, log-style curve (lifted blacks, compressed highlights, less saturation) for grading later.
     log709 is its exact inverse (undo saturation, then decode), for the editor or for DaVinci Resolve etc. */
  log:['CineCam Log (flat, for grading)',(r,g,b)=>{const c=[r,g,b].map(logEnc);return sat(c,lum(...c),.8)}],
  log709:['CineCam Log → Rec.709',(r,g,b)=>sat([r,g,b],lum(r,g,b),1.25).map(y=>cl(logDec(y)))]
};
/* a .cube text file of any built-in LUT (33³), e.g. to use CineCam Log → Rec.709 in DaVinci Resolve */
function cube(id){const L=gen(id);if(!L)return'';const f=x=>x.toFixed(6),o=[`TITLE "${(LUTS[id]||[id])[0]}"`,'LUT_3D_SIZE 33','DOMAIN_MIN 0 0 0','DOMAIN_MAX 1 1 1'];
  for(let i=0;i<L.data.length;i+=3)o.push(`${f(L.data[i])} ${f(L.data[i+1])} ${f(L.data[i+2])}`);return o.join('\n')+'\n'}
function gen(id){
  const f=(LUTS[id]||[])[1];if(!f)return null;const N=33,o=new Float32Array(N*N*N*3);
  for(let b=0,j=0;b<N;b++)for(let g=0;g<N;g++)for(let r=0;r<N;r++,j+=3){const c=f(r/32,g/32,b/32);o[j]=cl(c[0]);o[j+1]=cl(c[1]);o[j+2]=cl(c[2])}
  return{N,data:o,dmin:[0,0,0],dmax:[1,1,1]};
}
/* Neutral values for every look control. A preset starts from these, then sets its own. */
const NEUTRAL={lut:'',lutOn:false,lutMix:1,halo:0,haloThr:.72,flare:0,flareC:'blue',vig:0,ca:0,grain:0,mist:0,hdr:0,clarity:0,sharp:0,bokeh:0,crop:0,nr:0,gCon:1,gSat:1,gTemp:0,skin:0,light:0};
const LIST=[
  {id:'natural',te:'సహజం',en:'Natural',dte:'ఫోన్ ఇచ్చిన రంగులు, ఏ ఎఫెక్ట్ లేదు.',den:'The phone’s own picture, no effects.',set:{}},
  {id:'cinema',te:'సినిమా',en:'Cinema',dte:'సినిమా రంగులు, మృదువైన హైలైట్స్, ఫిల్మ్ గ్రెయిన్, 2.39 సినిమా బార్స్.',den:'Film colour, soft highlights, grain and 2.39 cinema bars.',
    set:{lut:'b:cine',lutOn:true,lutMix:.9,hdr:.35,clarity:.1,halo:.2,mist:.08,grain:.2,vig:.3,crop:2.39,skin:.35}},
  {id:'blockbuster',te:'బ్లాక్‌బస్టర్',en:'Blockbuster',dte:'టీల్-ఆరెంజ్ రంగులు, బలమైన కాంట్రాస్ట్, బ్లూ ఫ్లేర్, సినిమా బార్స్.',den:'Teal-orange colour, punchy contrast, blue flare, cinema bars.',
    set:{lut:'b:teal',lutOn:true,lutMix:1,hdr:.3,clarity:.25,flare:.25,flareC:'blue',vig:.35,grain:.15,crop:2.39,skin:.3}},
  {id:'portrait',te:'5D పోర్ట్రెయిట్',en:'5D portrait',dte:'వ్యక్తి షార్ప్‌గా, వెనుక బ్లర్ (పెద్ద లెన్స్ లాగా), మృదువైన చర్మం రంగు.',den:'Sharp subject, blurred background like a big lens, soft skin tones.',
    set:{lut:'b:soft',lutOn:true,lutMix:.6,bokeh:.85,mist:.12,halo:.1,grain:.08,vig:.2,skin:.4,light:.35}},
  {id:'wedding',te:'పెళ్లి',en:'Wedding',dte:'వెచ్చని పాస్టెల్ రంగులు, మెరిసే హైలైట్స్ (ప్రో-మిస్ట్).',den:'Warm pastel colour with a glowing pro-mist feel.',
    set:{lut:'b:soft',lutOn:true,lutMix:.9,mist:.3,halo:.15,hdr:.25,vig:.2,grain:.08,skin:.4}},
  {id:'film',te:'ఫిల్మ్',en:'Vintage film',dte:'పాత సినిమా ఫిల్మ్: వెచ్చని రంగు, హాలేషన్, ఎక్కువ గ్రెయిన్.',den:'Old film stock: warm colour, halation and heavy grain.',
    set:{lut:'b:film',lutOn:true,lutMix:.9,halo:.45,grain:.45,vig:.4,ca:.15,mist:.12,crop:1.85}},
  {id:'moody',te:'మూడీ',en:'Moody',dte:'తక్కువ రంగు, చల్లని నీడలు, డార్క్ మూడ్.',den:'Low saturation, cool shadows, dark mood.',
    set:{lut:'b:moody',lutOn:true,lutMix:.9,hdr:.25,clarity:.15,vig:.5,grain:.25,crop:2.39}},
  {id:'golden',te:'గోల్డెన్',en:'Golden hour',dte:'సాయంత్రం బంగారు వెలుగు లాంటి వెచ్చదనం.',den:'Warm golden-hour glow.',
    set:{lut:'b:gold',lutOn:true,lutMix:.8,halo:.25,mist:.15,grain:.12,vig:.25}},
  {id:'vivid',te:'వివిడ్',en:'Vivid',dte:'రీల్స్/యూట్యూబ్ కోసం ప్రకాశవంతమైన రంగులు, షార్ప్ వివరాలు.',den:'Bright colour and crisp detail for Reels and YouTube.',
    set:{lut:'b:vivid',lutOn:true,lutMix:.8,hdr:.4,clarity:.3,sharp:.25}},
  {id:'night',te:'రాత్రి',en:'Night clean',dte:'తక్కువ వెలుతురులో నాయిస్ (గ్రెయిన్స్) తగ్గించి, నీడల్లో వివరాలు చూపిస్తుంది.',den:'Cleans low-light noise and opens up the shadows.',
    set:{nr:.75,hdr:.5,clarity:.1,sharp:.1,lut:'b:night',lutOn:true,lutMix:.5}},
  {id:'log',te:'Log (ఫ్లాట్)',en:'Log (flat)',dte:'ఎడిటింగ్‌లో కలర్ గ్రేడింగ్ కోసం ఫ్లాట్ ప్రొఫైల్. ఎడిటర్‌లో "Log → Rec.709" తో సహజ రంగులు తిరిగి వస్తాయి.',den:'Flat profile for grading later; "Log → Rec.709" in the editor restores normal colour.',
    set:{lut:'b:log',lutOn:true,lutMix:1,hdr:.3}},
  {id:'bw',te:'బ్లాక్ & వైట్',en:'Black & white',dte:'క్లాసిక్ నలుపు-తెలుపు, గ్రెయిన్‌తో.',den:'Classic black and white with grain.',
    set:{lut:'b:mono',lutOn:true,lutMix:1,grain:.35,vig:.35,hdr:.25,clarity:.2}}
];
window.LOOKS={LUTS,gen,cube,NEUTRAL,LIST,logEnc,logDec,get:id=>LIST.find(l=>l.id===id)};
})();
