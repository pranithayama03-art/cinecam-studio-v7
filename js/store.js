/* Studio storage shared by the hub and the editor: received clips and take records (live cut list, sync times) in IndexedDB. */
(()=>{
let dbp=null;
const db=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open('cinecam-studio',1);
  r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('clips',{keyPath:'name'});d.createObjectStore('takes',{keyPath:'key'});d.createObjectStore('projects',{keyPath:'id'})};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const run=async(store,mode,fn)=>{const d=await db();return new Promise((res,rej)=>{const t=d.transaction(store,mode),q=fn(t.objectStore(store));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})};
window.STORE={
  put:(s,v)=>run(s,'readwrite',o=>o.put(v)),
  get:(s,k)=>run(s,'readonly',o=>o.get(k)),
  all:(s)=>run(s,'readonly',o=>o.getAll()),
  del:(s,k)=>run(s,'readwrite',o=>o.delete(k))
};
})();
