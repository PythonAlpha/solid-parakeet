"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const state = {items:[], filtered:[], mode:"all", type:"all", query:"", viewerIndex:0, objectUrls:new Set()};
  const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const toast = msg => {const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),3000);};
  const isYT = u => /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)/i.test(u);
  const ytId = u => {try{const x=new URL(u);return x.hostname.includes("youtu.be")?x.pathname.slice(1):x.searchParams.get("v")||x.pathname.split("/").pop();}catch{return "";}};
  const normalizeUrl = raw => {let u=raw.trim().replace(/[),.;]+$/g,"");if(!/^https?:\/\//i.test(u))return u;try{const x=new URL(u);if((x.hostname==="github.com"||x.hostname==="www.github.com")&&x.pathname.includes("/blob/")){x.hostname="raw.githubusercontent.com";x.pathname=x.pathname.replace("/blob/","/");return x.href;}return x.href;}catch{return u;}};
  const typeOf = u => {if(isYT(u))return "youtube";const path=(new URL(u,location.href)).pathname.toLowerCase();if(/\.(jpe?g|png|gif|webp|avif|bmp|heic)$/.test(path))return "photo";if(/\.(mp4|m4v|webm|mov|m3u8|mpd)$/.test(path))return "video";if(/\.(mp3|m4a|aac|wav|ogg|flac)$/.test(path))return "audio";return "document";};
  const dateFromName = u => {const name=decodeURIComponent((u.split(/[?#]/)[0].split("/").pop()||""));const m=name.match(/(20\d{2})[-_. ]?(0[1-9]|1[0-2])[-_. ]?([0-2]\d|3[01])/);if(!m)return null;const d=new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00`);return Number.isNaN(+d)?null:d.toISOString();};
  const parseDate = s => {const d=new Date(s);return Number.isNaN(+d)?null:d.toISOString();};
  function parseText(text){
    const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/);let blocks=[],current=[],manualDate=null;
    const flush=()=>{if(current.length){blocks.push({lines:current,manualDate});current=[];manualDate=null;}};
    for(const raw of lines){const line=raw.trim();if(!line||line.startsWith("#"))continue;
      const dm=line.match(/^\$date\s+([^$]+)\$(.*)$/i);
      if(dm){if(current.length)flush();manualDate=parseDate(dm[1].trim());const rest=dm[2].trim();if(rest)current.push(rest);continue;}
      if(line==="$" ){flush();continue;}
      current.push(line);
    }flush();
    const items=[];
    for(const block of blocks){let title="",urls=[];for(const line of block.lines){const found=line.match(/https?:\/\/[^\s<>"']+/g)||[];if(found.length){urls.push(...found.map(normalizeUrl));}else if(!title)title=line.replace(/^title\s*:\s*/i,"");}
      for(const url of urls){const type=typeOf(url);items.push({id:url,type,url,title:title||decodeURIComponent(url.split(/[?#]/)[0].split("/").pop()||url),manualDate:block.manualDate,detectedDate:dateFromName(url)});}}
    return items;
  }
  async function exifDate(url){
    if(!/\.jpe?g(?:[?#]|$)/i.test(url))return null;
    try{const r=await fetch(url,{mode:"cors"});if(!r.ok)return null;const b=await r.arrayBuffer();const v=new DataView(b);if(v.byteLength<4||v.getUint16(0)!==0xffd8)return null;let off=2;
      while(off+4<v.byteLength){if(v.getUint8(off)!==0xff)break;const marker=v.getUint8(off+1),len=v.getUint16(off+2);if(marker===0xe1&&v.getUint32(off+4)===0x45786966){const t=off+10,le=v.getUint16(t)===0x4949;const u16=(p)=>v.getUint16(p,le),u32=(p)=>v.getUint32(p,le);if(u16(t+2)!==42)return null;const ifd=t+u32(t+4);let exif=null;for(let i=0,n=u16(ifd);i<n;i++){const e=ifd+2+i*12;if(u16(e)===0x8769)exif=t+u32(e+8);}const readIfd=(base,wanted)=>{if(!base)return null;for(let i=0,n=u16(base);i<n;i++){const e=base+2+i*12;if(u16(e)===wanted){const ptr=u32(e+8);return t+ptr;}}return null;};const ptr=readIfd(exif,0x9003)||readIfd(ifd,0x0132);if(ptr){let str="";for(let i=0;i<19&&ptr+i<v.byteLength;i++){const c=v.getUint8(ptr+i);if(!c)break;str+=String.fromCharCode(c);}const m=str.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);if(m){const d=new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`);if(!Number.isNaN(+d))return d.toISOString();}}return null;}off+=2+len;
      }
    }catch{}return null;
  }
  async function loadManifest(){
    try{const r=await fetch(`./photos.txt?v=${Date.now()}`,{cache:"no-store"});if(!r.ok)throw new Error(`photos.txt returned ${r.status}`);const txt=await r.text();const fromFile=parseText(txt);
      await Promise.all(fromFile.map(async item=>{if(item.type==="photo"&&!item.manualDate&&!item.detectedDate)item.detectedDate=await exifDate(item.url)||null;}));
      const stored=await AlphaData.all().catch(()=>[]);const long=stored.filter(x=>x.type==="segmented");const seen=new Set(fromFile.map(x=>x.url));state.items=[...fromFile,...long.filter(x=>!seen.has(x.id)).map(x=>({...x,id:x.id,url:""}))];
    }catch(e){console.error(e);state.items=[];toast("Could not load photos.txt. Make sure it is published beside index.html.");}
    render();
  }
  function effective(i){return i.manualDate||i.detectedDate||i.effectiveDate||null;}
  function dateLabel(value,mode){if(!value)return "Undated";const d=new Date(value);if(mode==="year")return String(d.getFullYear());if(mode==="month")return d.toLocaleDateString(undefined,{month:"long",year:"numeric"});if(mode==="day")return d.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"});const now=new Date(),y=new Date(now);y.setDate(now.getDate()-1);if(d.toDateString()===now.toDateString())return "Today";if(d.toDateString()===y.toDateString())return "Yesterday";return d.toLocaleDateString(undefined,{month:"long",day:"numeric",year:"numeric"});}
  function filtered(){const from=$("dateFrom").value,to=$("dateTo").value,q=state.query.toLowerCase();return state.items.filter(i=>{if(state.type!=="all"&&i.type!==state.type)return false;const d=effective(i),day=d?d.slice(0,10):"";if(from&&(!day||day<from))return false;if(to&&(!day||day>to))return false;if(q&&!`${i.title} ${i.url} ${i.type}`.toLowerCase().includes(q))return false;return true;}).sort((a,b)=>(effective(b)||"").localeCompare(effective(a)));}
  function render(){const list=filtered();state.filtered=list;const gallery=$("gallery");gallery.innerHTML="";$("itemCount").textContent=`${list.length.toLocaleString()} ${list.length===1?"memory":"memories"}`;$("emptyState").classList.toggle("hidden",list.length>0);gallery.classList.toggle("hidden",!list.length);
    const groups=new Map();for(const item of list){const key=dateLabel(effective(item),state.mode);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    for(const [label,items] of groups){const section=document.createElement("section");section.className="date-group";const h=document.createElement("h2");h.className="date-heading";h.textContent=label;section.append(h);const grid=document.createElement("div");grid.className="media-grid";items.forEach(i=>grid.append(tile(i)));section.append(grid);gallery.append(section);}
  }
  function tile(item){const b=document.createElement("button");b.className="media-tile";b.type="button";b.setAttribute("aria-label",item.title||item.type);let content="";
    if(item.type==="photo"||item.thumbnail){const src=item.thumbnail||item.url;content=`<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(src)}" alt="">`;}
    else if(item.type==="youtube"){const id=ytId(item.url);content=`<img loading="lazy" decoding="async" src="https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg" alt="">`;}
    else {const icon={video:"▶",segmented:"▶",audio:"♫",document:"▤"}[item.type]||"◇";content=`<div class="tile-placeholder"><span>${icon}</span><small>${esc(item.title||item.type)}</small></div>`;}
    b.innerHTML=content+`<span class="tile-badge">${item.type==="photo"?"":item.type.toUpperCase()}</span>`;
    const img=b.querySelector("img");if(img)img.addEventListener("error",()=>{img.remove();const p=document.createElement("div");p.className="tile-placeholder broken";p.innerHTML=`<span>▧</span><small>Image unavailable</small>`;b.prepend(p);},{once:true});
    b.onclick=()=>openViewer(item);return b;
  }
  function openViewer(item){state.viewerIndex=state.filtered.findIndex(x=>x.id===item.id);showViewer();$("viewerDialog").showModal();}
  function showViewer(){const item=state.filtered[state.viewerIndex];if(!item)return;const body=$("viewerBody");body.innerHTML="";const title=esc(item.title||item.type);
    if(item.type==="photo"){const img=document.createElement("img");img.src=item.url;img.alt=item.title||"";img.referrerPolicy="no-referrer";body.append(img);}
    else if(item.type==="video"){const v=document.createElement("video");v.controls=true;v.playsInline=true;v.preload="metadata";v.src=item.url;body.append(v);}
    else if(item.type==="youtube"){const f=document.createElement("iframe");f.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";f.allowFullscreen=true;f.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId(item.url))}`;body.append(f);}
    else if(item.type==="audio"){const a=document.createElement("audio");a.controls=true;a.src=item.url;body.append(a);}
    else if(item.type==="segmented"){mountSegmented(item,body);}
    else{const a=document.createElement("a");a.href=item.url;a.target="_blank";a.rel="noopener";a.textContent="Open file";body.append(a);}
    const date=effective(item);$("viewerMeta").textContent=`${item.title||item.type}${date?" · "+new Date(date).toLocaleString():" · Undated"}`;
  }
  function mountSegmented(item,host){const v=document.createElement("video");v.controls=true;v.playsInline=true;v.preload="auto";host.append(v);const segs=item.segments||[];if(!window.MediaSource){toast("This browser does not support segmented playback.");return;}const mime=item.mimeType||'video/mp4; codecs="avc1.42E01E, mp4a.40.2"';if(!MediaSource.isTypeSupported(mime)){toast("Unsupported video codec.");return;}const ms=new MediaSource();v.src=URL.createObjectURL(ms);ms.addEventListener("sourceopen",async()=>{try{const sb=ms.addSourceBuffer(mime);const append=buf=>new Promise((res,rej)=>{const done=()=>{sb.removeEventListener("updateend",done);res();};sb.addEventListener("updateend",done,{once:true});try{sb.appendBuffer(buf);}catch(e){rej(e);}});if(item.initUrl){const r=await fetch(item.initUrl);if(!r.ok)throw Error("Init segment unavailable");await append(await r.arrayBuffer());}for(const s of segs){const r=await fetch(s.url);if(!r.ok)throw Error(`Segment HTTP ${r.status}`);await append(await r.arrayBuffer());}if(ms.readyState==="open")ms.endOfStream();}catch(e){console.error(e);toast("Long video could not be loaded. Check segment URLs and CORS.");}});}
  function showLongVideo(){$("longVideoDialog").showModal();}
  $("longVideoForm").addEventListener("submit",async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const segments=String(fd.get("segments")).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(url=>({url:normalizeUrl(url)}));if(!segments.length)return;const item={id:AlphaData.uid(),type:"segmented",title:String(fd.get("title")).trim(),thumbnail:String(fd.get("thumbnail")||""),mimeType:String(fd.get("mimeType")||""),initUrl:String(fd.get("init")||""),segments,effectiveDate:fd.get("date")?new Date(fd.get("date")).toISOString():null,createdAt:Date.now()};await AlphaData.save(item);$("longVideoDialog").close();e.currentTarget.reset();await loadManifest();toast("Long video added on this browser.");});
  function bind(){$("longVideoButton").onclick=showLongVideo;$("longVideoClose").onclick=$("longVideoCancel").onclick=()=>$("longVideoDialog").close();$("filterToggle").onclick=()=>$("filterPanel").classList.toggle("hidden");$("searchInput").oninput=e=>{state.query=e.target.value;render();};$("timelineMode").onchange=e=>{state.mode=e.target.value;render();};$("typeFilter").onchange=e=>{state.type=e.target.value;render();};["dateFrom","dateTo"].forEach(id=>$(id).onchange=render);$("clearFilters").onclick=()=>{$("dateFrom").value=$("dateTo").value="";$("typeFilter").value="all";state.type="all";render();};$("viewerClose").onclick=()=>$("viewerDialog").close();$("viewerPrev").onclick=()=>{state.viewerIndex=(state.viewerIndex-1+state.filtered.length)%state.filtered.length;showViewer();};$("viewerNext").onclick=()=>{state.viewerIndex=(state.viewerIndex+1)%state.filtered.length;showViewer();};window.addEventListener("keydown",e=>{if(!$("viewerDialog").open)return;if(e.key==="ArrowLeft")$("viewerPrev").click();if(e.key==="ArrowRight")$("viewerNext").click();});}
  bind();loadManifest();
})();
