/* ALPHA GALLERY data helpers — no external dependencies. */
"use strict";
window.AlphaData = (() => {
  const DB_NAME = "alpha-gallery-db", DB_VERSION = 1;
  let dbPromise;
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve,reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("media")) {
          const s = db.createObjectStore("media",{keyPath:"id"});
          s.createIndex("date","effectiveDate");
          s.createIndex("type","type");
          s.createIndex("favorite","favorite");
          s.createIndex("trashed","trashed");
        }
        if (!db.objectStoreNames.contains("albums")) db.createObjectStore("albums",{keyPath:"id"});
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function tx(store,mode,action) {
    const db=await openDB();
    return new Promise((resolve,reject)=>{
      const t=db.transaction(store,mode), s=t.objectStore(store);
      let result;
      try { result=action(s); } catch(e){reject(e);return;}
      t.oncomplete=()=>resolve(result);
      t.onerror=()=>reject(t.error);
      t.onabort=()=>reject(t.error||new Error("Database transaction aborted"));
    });
  }
  const request = req => new Promise((res,rej)=>{req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error);});
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "ag-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2));
  async function all(){const db=await openDB();return request(db.transaction("media").objectStore("media").getAll());}
  async function save(item){item.updatedAt=Date.now();await tx("media","readwrite",s=>s.put(item));return item;}
  async function remove(id){await tx("media","readwrite",s=>s.delete(id));}
  async function get(id){const db=await openDB();return request(db.transaction("media").objectStore("media").get(id));}
  async function albums(){const db=await openDB();return request(db.transaction("albums").objectStore("albums").getAll());}
  async function saveAlbum(a){await tx("albums","readwrite",s=>s.put(a));}
  function dateFromName(name){
    const m=String(name||"").match(/(20\d{2})[-_. ]?(0[1-9]|1[0-2])[-_. ]?([0-2]\d|3[01])/);
    if(!m)return null;const d=new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00`);return Number.isNaN(+d)?null:d.toISOString();
  }
  function typeFrom(file){
    const t=file.type||"",n=file.name.toLowerCase();
    if(t.startsWith("image/"))return "photo";
    if(t.startsWith("video/"))return "video";
    if(t.startsWith("audio/"))return "audio";
    if(t==="application/pdf"||/\.(pdf|txt|docx?|xlsx?|pptx?)$/.test(n))return "document";
    return "file";
  }
  function dateLabel(iso,mode){
    const d=new Date(iso||Date.now());
    if(mode==="year")return d.getFullYear().toString();
    if(mode==="month")return d.toLocaleDateString(undefined,{month:"long",year:"numeric"});
    if(mode==="week"){
      const start=new Date(d);start.setDate(d.getDate()-((d.getDay()+6)%7));const end=new Date(start);end.setDate(start.getDate()+6);
      return `${start.toLocaleDateString(undefined,{month:"short",day:"numeric"})} – ${end.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}`;
    }
    if(mode==="day"){
      return d.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"});
    }
    const now=new Date(),y=new Date(now);y.setDate(now.getDate()-1);
    if(d.toDateString()===now.toDateString())return "Today";
    if(d.toDateString()===y.toDateString())return "Yesterday";
    return d.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"});
  }
  return {uid,all,save,remove,get,albums,saveAlbum,dateFromName,typeFrom,dateLabel};
})();