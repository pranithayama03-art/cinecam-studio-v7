/* Disk recording (v8): every recording is written piece by piece into the browser's private storage (OPFS) from a
   background worker, instead of being kept in memory. Long 4K takes no longer run out of memory, and if the app is closed
   or crashes in the middle of a take, the part recorded so far is offered again the next time (gallery → "Recovered"). */
(()=>{
const CC=window.CC,S=CC.S;
const WK=`let h=null,pos=0,n=0;
onmessage=async e=>{const m=e.data;try{
  if(m.op==='open'){const r=await navigator.storage.getDirectory(),d=await r.getDirectoryHandle('cinecam',{create:true}),f=await d.getFileHandle(m.name,{create:true});h=await f.createSyncAccessHandle();h.truncate(0);pos=0}
  else if(m.op==='write'){pos+=h.write(new Uint8Array(m.buf),{at:pos});if(++n%6===0)h.flush()}
  else if(m.op==='close'){if(h){h.flush();h.close();h=null}}
  postMessage({id:m.id,ok:1});
}catch(err){postMessage({id:m.id,err:String(err&&err.message||err)})}};`;
const SK='cinecam.saved',opened=new Set();
const savedList=()=>{try{return new Set(JSON.parse(localStorage.getItem(SK)||'[]'))}catch(e){return new Set()}};
const keepSaved=s=>{try{localStorage.setItem(SK,JSON.stringify([...s].slice(-400)))}catch(e){}};
let url=null;
const dir=()=>navigator.storage.getDirectory().then(r=>r.getDirectoryHandle('cinecam',{create:true}));

function writer(ext){
  const name=`rec_${Date.now()}_${Math.random().toString(36).slice(2,7)}.${ext}`,w=new Worker(url);let id=0;const pend={};
  opened.add(name);
  w.onmessage=e=>{const p=pend[e.data.id];delete pend[e.data.id];if(p)e.data.err?p[1](new Error(e.data.err)):p[0]()};
  w.onerror=e=>{Object.values(pend).forEach(p=>p[1](new Error('disk worker failed')))};
  const call=(op,extra={},tr=[])=>new Promise((res,rej)=>{const i=++id;pend[i]=[res,rej];w.postMessage({id:i,op,...extra},tr)});
  const open=call('open',{name});open.catch(()=>{});
  return{name,
    write:async blob=>{await open;const buf=await blob.arrayBuffer();await call('write',{buf},[buf])},
    close:async()=>{try{await open;await call('close')}finally{w.terminate();opened.delete(name)}},
    file:async()=>(await (await dir()).getFileHandle(name)).getFile(),
    remove:async()=>{try{w.terminate()}catch(e){}try{await (await dir()).removeEntry(name)}catch(e){}opened.delete(name)}};
}
CC.disk={ok:false,writer,
  markSaved(name){const s=savedList();s.add(name);keepSaved(s)},
  async usage(){try{const e=await navigator.storage.estimate();return{used:e.usage||0,free:Math.max(0,(e.quota||0)-(e.usage||0))}}catch(e){return null}},
  async clear(){ /* delete temporary copies that are not being recorded right now */
    let n=0;try{const d=await dir(),names=[];for await(const [name,hd] of d.entries())if(hd.kind==='file'&&!opened.has(name))names.push(name);
      for(const name of names){try{await d.removeEntry(name);n++}catch(e){}}}catch(e){}
    keepSaved(new Set());return n}
};

/* probe: a real write + read through the worker, so we only switch to disk recording where it truly works */
async function probe(){
  if(!navigator.storage||!navigator.storage.getDirectory||!window.Worker)return false;
  try{
    url=URL.createObjectURL(new Blob([WK],{type:'text/javascript'}));
    const t=writer('probe');await t.write(new Blob([new Uint8Array([1,2,3,4])]));await t.close();const f=await t.file();const okk=f.size===4;await t.remove();return okk;
  }catch(e){return false}
}
/* on start: offer takes that were never finished (crash / app closed), remove old temporary copies */
async function recover(){
  const s=savedList(),now=Date.now(),found=[];
  try{const d=await dir();
    for await(const [name,hd] of d.entries()){
      if(hd.kind!=='file'||opened.has(name))continue;const f=await hd.getFile();
      if(s.has(name)){if(now-f.lastModified>24*3600e3){await d.removeEntry(name);s.delete(name)}}
      else if(f.size<4096||now-f.lastModified>3*24*3600e3)await d.removeEntry(name);
      else{found.push(f);s.add(name)}
    }
  }catch(e){}
  keepSaved(s);
  if(found.length){
    found.forEach(f=>CC.galleryAdd&&CC.galleryAdd('RECOVERED_'+f.name.replace(/^rec_/,''),new Blob([f],{type:f.name.endsWith('.mp4')?'video/mp4':'video/webm'})));
    CC.toast(S.lang==='en'?`${found.length} unfinished recording(s) recovered: open the gallery to save them (kept for 24 h).`:`పూర్తికాని ${found.length} రికార్డింగ్(లు) తిరిగి దొరికాయి. గ్యాలరీలో సేవ్ చేసుకోండి (24 గంటలు ఉంటాయి).`,7000);
  }
}
(async()=>{CC.disk.ok=await probe();if(document.readyState!=='complete')await new Promise(r=>addEventListener('load',r,{once:true}));
  if(CC.disk.ok){try{navigator.storage.persist&&navigator.storage.persist()}catch(e){}recover()}CC.emit('disk')})();
})();
