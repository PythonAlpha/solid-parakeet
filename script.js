"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const state = {items:[], filtered:[], mode:"all", type:"all", query:"", viewerIndex:0};
  const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const toast = msg => {const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),3000);};
  const isYT = u => /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)/i.test(u);
  const ytId = u => {try{const x=new URL(u);return x.hostname.includes("youtu.be")?x.pathname.slice(1):x.searchParams.get("v")||x.pathname.split("/").pop();}catch{return "";}};
  const normalizeUrl = raw => {let u=raw.trim().replace(/[),.;]+$/g,"");if(!/^https?:\/\//i.test(u))return u;try{const x=new URL(u);if((x.hostname==="github.com"||x.hostname==="www.github.com")&&x.pathname.includes("/blob/")){x.hostname="raw.githubusercontent.com";x.pathname=x.pathname.replace("/blob/","/");return x.href;}return x.href;}catch{return u;}};
  const typeOf = u => {if(isYT(u))return "youtube";let path="";try{path=new URL(u,location.href).pathname.toLowerCase();}catch{}if(/\.(jpe?g|png|gif|webp|avif|bmp|heic)$/.test(path))return "photo";if(/\.(mp4|m4v|webm|mov|m3u8|mpd)$/.test(path))return "video";if(/\.(mp3|m4a|aac|wav|ogg|flac)$/.test(path))return "audio";return "document";};
  function validDate(y,m,d){const x=new Date(Number(y),Number(m)-1,Number(d),12);return x.getFullYear()===Number(y)&&x.getMonth()===Number(m)-1&&x.getDate()===Number(d)?`${y}-${m}-${d}`:null;}
  const dateFromName = u => {const name=decodeURIComponent((u.split(/[?#]/)[0].split("/").pop()||""));const m=name.match(/(20\d{2})[-_. ]?(0[1-9]|1[0-2])[-_. ]?([0-2]\d|3[01])/);return m?validDate(m[1],m[2],m[3]):null;};
  function parseText(text){
    const items=[];
    for(const raw of text.replace(/^\uFEFF/,"").split(/\r?\n/)){
      const line=raw.trim();if(!line||line.startsWith("#"))continue;
      // One media item per line. Optional date prefix: YYYY-MM-DD | URL
      const m=line.match(/^(20\d{2})-(0[1-9]|1[0-2])-([0-2]\d|3[01])\s*\|\s*(https?:\/\/\S+)$/i);
      const urlMatch=line.match(/https?:\/\/[^\s<>"']+/i);if(!urlMatch)continue;
      const url=normalizeUrl(urlMatch[0]);const explicit=m?validDate(m[1],m[2],m[3]):null;
      items.push({id:url,type:typeOf(url),url,title:decodeURIComponent(url.split(/[?#]/)[0].split("/").pop()||url),manualDate:explicit,detectedDate:dateFromName(url),dateSource:explicit?"file":null});
    }
    return items;
  }
  async function exifDate(url){
    if(!/\.jpe?g(?:[?#]|$)/i.test(url))return null;
    try{const r=await fetch(url,{mode:"cors"});if(!r.ok)return null;const b=await r.arrayBuffer();const v=new DataView(b);if(v.byteLength<4||v.getUint16(0)!==0xffd8)return null;let off=2;
      while(off+4<v.byteLength){if(v.getUint8(off)!==0xff)break;const marker=v.getUint8(off+1),len=v.getUint16(off+2);if(marker===0xe1&&v.getUint32(off+4)===0x45786966){const t=off+10,le=v.getUint16(t)===0x4949,u16=p=>v.getUint16(p,le),u32=p=>v.getUint32(p,le);if(u16(t+2)!==42)return null;const ifd=t+u32(t+4);let exif=null;for(let i=0,n=u16(ifd);i<n;i++){const e=ifd+2+i*12;if(u16(e)===0x8769)exif=t+u32(e+8);}const read=(base,tag)=>{if(!base)return null;for(let i=0,n=u16(base);i<n;i++){const e=base+2+i*12;if(u16(e)===tag)return t+u32(e+8);}return null;};const ptr=read(exif,0x9003)||read(ifd,0x0132);if(ptr){let s="";for(let i=0;i<19&&ptr+i<v.byteLength;i++){const c=v.getUint8(ptr+i);if(!c)break;s+=String.fromCharCode(c);}const m=s.match(/^(\d{4}):(\d{2}):(\d{2})/);if(m)return validDate(m[1],m[2],m[3]);}return null;}off+=2+len;}
    }catch{}return null;
  }
  function inferMissingDates(items){
    // Keep manifest order for inference. Unknown items inherit the nearest dated
    // neighbour; ties prefer the following item. Items after the last date inherit it.
    const known=items.map((x,i)=>x.manualDate||x.detectedDate?{i,date:x.manualDate||x.detectedDate}:null).filter(Boolean);
    for(let i=0;i<items.length;i++){
      const item=items[i];if(item.manualDate||item.detectedDate)continue;
      let before=null,after=null;for(const k of known){if(k.i<i)before=k;else if(k.i>i){after=k;break;}}
      const chosen=!before?after:!after?before:(i-before.i)<(after.i-i)?before:after;
      item.inferredDate=chosen?.date||null;item.dateSource=chosen?"nearby":"undated";
    }
  }
  async function loadManifest(){
    try{const r=await fetch(`./media.txt?v=${Date.now()}`,{cache:"no-store"});if(!r.ok)throw new Error(`media.txt returned ${r.status}`);const items=parseText(await r.text());
      await Promise.all(items.map(async item=>{if(!item.manualDate&&!item.detectedDate&&item.type==="photo")item.detectedDate=await exifDate(item.url);}));
      inferMissingDates(items);state.items=items;
    }catch(e){console.error(e);state.items=[];toast("Could not load media.txt. Publish it beside index.html.");}
    render();
  }
  function effective(i){return i.manualDate||i.detectedDate||i.inferredDate||null;}
  function dateLabel(value,mode){if(!value)return "Undated";const [y,m,d]=value.split("-").map(Number),date=new Date(y,m-1,d,12);if(mode==="year")return String(y);if(mode==="month")return date.toLocaleDateString(undefined,{month:"long",year:"numeric"});if(mode==="day")return date.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"});const now=new Date();if(date.toDateString()===now.toDateString())return "Today";const yesterday=new Date(now);yesterday.setDate(now.getDate()-1);if(date.toDateString()===yesterday.toDateString())return "Yesterday";return date.toLocaleDateString(undefined,{month:"long",day:"numeric",year:"numeric"});}
  function filtered(){const from=$("dateFrom").value,to=$("dateTo").value,q=state.query.toLowerCase();return state.items.filter(i=>{if(state.type!=="all"&&i.type!==state.type)return false;const d=effective(i)||"";if(from&&(!d||d<from))return false;if(to&&(!d||d>to))return false;if(q&&!`${i.title} ${i.url} ${i.type}`.toLowerCase().includes(q))return false;return true;}).sort((a,b)=>(effective(b)||"").localeCompare(effective(a)));}
  function render(){const list=filtered();state.filtered=list;const gallery=$("gallery");gallery.innerHTML="";$("itemCount").textContent=`${list.length.toLocaleString()} ${list.length===1?"memory":"memories"}`;$("emptyState").classList.toggle("hidden",list.length>0);gallery.classList.toggle("hidden",!list.length);const groups=new Map();for(const item of list){const key=dateLabel(effective(item),state.mode);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}for(const [label,items] of groups){const section=document.createElement("section");section.className="date-group";const h=document.createElement("h2");h.className="date-heading";h.textContent=label;section.append(h);const grid=document.createElement("div");grid.className="media-grid";items.forEach(i=>grid.append(tile(i)));section.append(grid);gallery.append(section);}}
  function tile(item){const b=document.createElement("button");b.className="media-tile";b.type="button";b.setAttribute("aria-label",item.title||item.type);let content="";if(item.type==="photo"){content=`<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(item.url)}" alt="">`;}else if(item.type==="youtube"){content=`<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="https://i.ytimg.com/vi/${encodeURIComponent(ytId(item.url))}/hqdefault.jpg" alt="">`;}else{const icon={video:"▶",audio:"♫",document:"▤"}[item.type]||"◇";content=`<div class="tile-placeholder"><span>${icon}</span><small>${esc(item.title||item.type)}</small></div>`;}b.innerHTML=content+`<span class="tile-badge">${item.type==="photo"?"":item.type.toUpperCase()}</span>`;const img=b.querySelector("img");if(img)img.addEventListener("error",()=>{img.remove();const p=document.createElement("div");p.className="tile-placeholder broken";p.innerHTML=`<span>▧</span><small>Preview unavailable</small>`;b.prepend(p);},{once:true});b.onclick=()=>openViewer(item);return b;}
  function openViewer(item){state.viewerIndex=state.filtered.findIndex(x=>x.id===item.id);showViewer();$("viewerDialog").showModal();}
  function showViewer(){const item=state.filtered[state.viewerIndex];if(!item)return;const body=$("viewerBody");body.innerHTML="";if(item.type==="photo"){const img=document.createElement("img");img.src=item.url;img.alt=item.title||"";img.referrerPolicy="no-referrer";body.append(img);}else if(item.type==="video"){const v=document.createElement("video");v.controls=true;v.playsInline=true;v.preload="metadata";v.src=item.url;body.append(v);}else if(item.type==="youtube"){const f=document.createElement("iframe");f.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";f.allowFullscreen=true;f.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId(item.url))}`;body.append(f);}else if(item.type==="audio"){const a=document.createElement("audio");a.controls=true;a.src=item.url;body.append(a);}else{const a=document.createElement("a");a.href=item.url;a.target="_blank";a.rel="noopener";a.textContent="Open file";body.append(a);}const date=effective(item);$("viewerMeta").textContent=`${item.title||item.type}${date?" · "+date:" · Undated"}`;}
  function bind(){
    $("filterToggle").onclick=()=>$("filterPanel").classList.toggle("hidden");$("searchInput").oninput=e=>{state.query=e.target.value;render();};$("timelineMode").onchange=e=>{state.mode=e.target.value;render();};$("typeFilter").onchange=e=>{state.type=e.target.value;render();};["dateFrom","dateTo"].forEach(id=>$(id).onchange=render);$("clearFilters").onclick=()=>{$("dateFrom").value=$("dateTo").value="";$("typeFilter").value="all";state.type="all";render();};$("viewerClose").onclick=()=>$("viewerDialog").close();$("viewerPrev").onclick=()=>{state.viewerIndex=(state.viewerIndex-1+state.filtered.length)%state.filtered.length;showViewer();};$("viewerNext").onclick=()=>{state.viewerIndex=(state.viewerIndex+1)%state.filtered.length;showViewer();};window.addEventListener("keydown",e=>{if(!$("viewerDialog").open)return;if(e.key==="ArrowLeft")$("viewerPrev").click();if(e.key==="ArrowRight")$("viewerNext").click();});
    // Header hides as the page moves down and returns when the reader scrolls back up.
    let lastY=window.scrollY,downTravel=0,raf=false;const header=$("siteHeader");
    window.addEventListener("scroll",()=>{if(raf)return;raf=true;requestAnimationFrame(()=>{const y=window.scrollY,delta=y-lastY;if(y<36){header.classList.remove("header-hidden");downTravel=0;}else if(delta>0){downTravel=0;header.classList.add("header-hidden");}else if(delta<0){downTravel+=-delta;if(downTravel>=22){header.classList.remove("header-hidden");}}lastY=y;raf=false;});},{passive:true});
  }
  bind();loadManifest();
})();
