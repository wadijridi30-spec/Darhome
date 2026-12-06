/* Dar Accueil — shared extras for every style and the screensaver:
   - what is new right now in the installed apps (TMDB for Netflix, Prime Video, Disney+, Shahid; YouTube trending)
   - a poster "shelf" that shows those titles while an app tile is focused (Apple TV, Couleurs vives, Tunisie)
   - long press on OK: options of the app (open, home, move, close, info, uninstall) + "add an app" tile
   - Turbo (close the apps left in the background) and the light mode of small TVs */
(function(){
const TV=window.DarTV||null;
const STREAMS=[[/netflix/,8,"Netflix"],[/amazonvideo|prime ?video/,119,"Prime Video"],[/disney/,337,"Disney+"],[/shahid/,1715,"Shahid"],[/apple ?tv|com\.apple\.atve/,350,"Apple TV+"]];
const INV=["https://inv.nadeko.net","https://invidious.nerdvpn.de","https://yewtu.be"];
const getJ=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()});
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tmdbKey=()=>window.DAR_TMDB||"";
const ytKey=()=>window.DAR_YT||"";

function kindOf(a){const s=((a.pkg||"")+" "+(a.label||"")).toLowerCase();
  if(/youtube/.test(s))return{k:"yt",key:"yt",pkg:a.pkg,app:"YouTube"};
  const st=STREAMS.find(x=>x[0].test(s));return st?{k:"tm",id:st[1],key:"tm_"+st[1],pkg:a.pkg,app:a.label||st[2]}:null}

function tmdbNew(prov,regsIn){
  const key=tmdbKey();if(!key)return Promise.resolve([]);
  const since=new Date(Date.now()-300*864e5).toISOString().slice(0,10);
  const q=(type,reg,all)=>getJ("https://api.themoviedb.org/3/discover/"+type+"?api_key="+encodeURIComponent(key)+"&language=fr-FR&sort_by=popularity.desc&with_watch_providers="+prov+"&watch_region="+reg+"&with_watch_monetization_types=flatrate"+(all?"":"&"+(type==="tv"?"first_air_date.gte=":"primary_release_date.gte=")+since))
    .then(j=>(j.results||[]).filter(x=>x.backdrop_path).map(x=>({t:x.title||x.name,d:((x.release_date||x.first_air_date||"").slice(0,4)+(type==="tv"?" · Série":" · Film")+(x.overview?" · "+x.overview:"")),a:"https://image.tmdb.org/t/p/w1280"+x.backdrop_path,i:"",w:false,s:"Source : TMDB"}))).catch(()=>[]);
  const both=(reg,all)=>Promise.all([q("tv",reg,all),q("movie",reg,all)]).then(([t,m])=>{const out=[];for(let i=0;i<Math.max(t.length,m.length);i++){if(t[i])out.push(t[i]);if(m[i])out.push(m[i])}return out});
  const regs=regsIn&&regsIn.length?regsIn:(prov===1715?["TN","AE","SA","EG"]:["TN","FR"]),steps=[];regs.forEach(r=>steps.push([r,false]));regs.forEach(r=>steps.push([r,true]));
  let i=0;const acc=[],seen={};
  const next=()=>{if(acc.length>=8||i>=steps.length)return Promise.resolve(acc);const st=steps[i++];
    return both(st[0],st[1]).then(l=>{l.forEach(x=>{if(!seen[x.t]){seen[x.t]=1;acc.push(x)}});return next()})};
  return next();
}
function ytTrending(pkg){
  const mk=v=>({t:v.t,d:v.c?"Chaîne : "+v.c:"",a:"https://i.ytimg.com/vi/"+v.id+"/maxresdefault.jpg",f:"https://i.ytimg.com/vi/"+v.id+"/hqdefault.jpg",
    i:"intent://www.youtube.com/watch?v="+v.id+"#Intent;scheme=https;action=android.intent.action.VIEW;package="+(pkg||"com.google.android.youtube.tv")+";end",w:false,s:"Tendances YouTube"});
  const yk=ytKey();
  if(yk)return getJ("https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&regionCode=TN&maxResults=15&key="+encodeURIComponent(yk))
    .then(j=>(j.items||[]).map(x=>mk({id:x.id,t:x.snippet.title,c:x.snippet.channelTitle})));
  let i=0;const next=()=>i>=INV.length?Promise.resolve([]):getJ(INV[i++]+"/api/v1/trending?region=TN").then(j=>{if(!Array.isArray(j)||!j.length)throw 0;
    return j.filter(v=>v.videoId&&!(v.lengthSeconds<60)).slice(0,15).map(v=>mk({id:v.videoId,t:v.title,c:v.author}))}).catch(next);
  return next();
}
/* same cache as the Cinéma style: one list per service, refreshed every 3 hours, old list shown while the new one loads */
function newsOf(kd){
  if(!kd)return Promise.resolve([]);if(kd.k==="tm"&&!tmdbKey())return Promise.resolve([]);
  const ck="darnw2_"+kd.key;let c=null;try{c=JSON.parse(localStorage.getItem(ck)||"null")}catch(e){}
  const has=c&&c.list&&c.list.length;
  if(has&&Date.now()-c.at<3*3600e3)return Promise.resolve(c.list);
  const p=(kd.k==="yt"?ytTrending(kd.pkg):tmdbNew(kd.id,kd.regs)).then(list=>{list=list.slice(0,12);if(list.length)try{localStorage.setItem(ck,JSON.stringify({at:Date.now(),list}))}catch(e){}return list});
  return has?(p.catch(()=>{}),Promise.resolve(c.list)):p.catch(()=>[]);
}
const norm=x=>String(x||"").toLowerCase().replace(/\b(tv|app|android|vip|for)\b/g,"").replace(/plus/g,"+").replace(/[^a-z0-9+]/g,"");
let PROV=null;
function providers(){
  if(PROV)return PROV;
  try{const c=JSON.parse(localStorage.getItem("darprov")||"null");if(c&&c.list&&Date.now()-c.at<7*864e5)return PROV=Promise.resolve(c.list)}catch(e){}
  const key=tmdbKey();if(!key)return Promise.resolve([]);
  const regs=["TN","AE","SA","EG","FR"],map={};
  PROV=Promise.all(regs.map(r=>Promise.all(["tv","movie"].map(t=>getJ("https://api.themoviedb.org/3/watch/providers/"+t+"?api_key="+encodeURIComponent(key)+"&watch_region="+r).catch(()=>({results:[]}))))
    .then(js=>js.forEach(j=>(j.results||[]).forEach(x=>{const m=map[x.provider_id]||(map[x.provider_id]={id:x.provider_id,n:x.provider_name,regs:[]});if(m.regs.indexOf(r)<0)m.regs.push(r)})))))
    .then(()=>{const list=Object.values(map).filter(x=>!/channel/i.test(x.n));if(list.length)try{localStorage.setItem("darprov",JSON.stringify({at:Date.now(),list}))}catch(e){}return list})
    .catch(()=>{PROV=null;return[]});
  return PROV;
}
/* known services at once, the others looked up in the TMDB catalogue by the name of the app */
function resolveKind(a){
  const k=kindOf(a);if(k)return Promise.resolve(k);if(!tmdbKey())return Promise.resolve(null);
  const ln=norm(a.label);if(ln.length<3)return Promise.resolve(null);
  return providers().then(list=>{
    let m=list.find(x=>norm(x.n)===ln)||list.filter(x=>{const n=norm(x.n);return n.indexOf(ln)===0||ln.indexOf(n)===0&&n.length>=3}).sort((x,y)=>x.n.length-y.n.length)[0];
    return m?{k:"tm",id:m.id,key:"tm_"+m.id,pkg:a.pkg,app:a.label,regs:m.regs}:null});
}
function newsForApp(a){return resolveKind(a).then(newsOf).catch(()=>[])}
/* real photos that match the app (same themes as the Cinéma style) */
const THEMES=[
 ["sport",/bein|sport|kooora|dazn|foot|espn|eurosport|fifa|ssc|alkass|yalla/,["football stadium","football match","stadium night lights","basketball game","tennis court"]],
 ["musique",/spotify|anghami|deezer|music|musique|soundcloud|radio|tidal|shazam/,["concert stage lights","electric guitar","piano keys","vinyl record","music festival crowd"]],
 ["enfants",/kids|enfant|junior|cartoon|toon|spacetoon|baby|majid|nick/,["colorful balloons","toys","amusement park carousel","fireworks","colorful kites"]],
 ["coran",/quran|coran|islam|muslim|athan|adhan|azan|prayer|mosque|hadith|salat/,["mosque interior","Great Mosque of Kairouan","mosque dome","Islamic architecture","Masjid al-Haram"]],
 ["jeux",/game|jeux|xbox|playstation|steam|nvidia|geforce|arcade|asphalt/,["video game controller","arcade games","esports","gaming setup"]],
 ["arabe",/shahid|osn|starz|watch.?it|tod|mbc|aljazeera|al.?jazeera|alarabiya|tunisna|elhiwar|attessia|wataniya|tunisie|aflam/,["Dubai skyline night","Sidi Bou Said","Medina of Tunis","Cairo at night","Arabic coffee"]],
 ["cinema",/netflix|prime|amazon|disney|hbo|max|apple ?tv|mubi|plex|kodi|vlc|iptv|smarters|tivimate|stremio|film|movie|cinema|video|crunchyroll|paramount|canal|iqiyi|viu|weyyak/,["cinema auditorium","movie theater","film projector","popcorn","film set camera","theatre red curtain"]]
];
function photosForApp(a){
  const SV=window.DarSaver;if(!SV)return Promise.resolve([]);
  const s=((a.pkg||"")+" "+(a.label||"")).toLowerCase(),th=THEMES.find(t=>t[1].test(s));
  const mixed=()=>Promise.all(["pnature","pfutur","pauto"].map(f=>SV.photos(f).catch(()=>[]))).then(l=>[].concat(...l));
  return(th&&SV.theme?SV.theme(th[0],th[2]).then(l=>l.length>=3?l:mixed()).catch(mixed):mixed())
    .then(l=>{l=l.slice().sort(()=>Math.random()-.5).slice(0,12);return l.map(x=>({a:String(x.u).replace(/\/1920px-/,"/1280px-"),t:a.label,d:"",s:"Photo : "+x.a+" · "+x.l,ph:1}))});
}
function installed(){if(!TV)return null;try{return JSON.parse(TV.apps())}catch(e){return[]}}
/* every new title of every installed service, mixed (used by the screensaver) */
function allNews(){
  const apps=installed();
  const kp=apps?Promise.all(apps.map(a=>resolveKind(a).catch(()=>null))).then(ks=>{const seen={};return ks.filter(k=>k&&!seen[k.key]&&(seen[k.key]=1))})
    :Promise.resolve([{k:"yt",key:"yt",app:"YouTube"}].concat(STREAMS.slice(0,4).map(s=>({k:"tm",id:s[1],key:"tm_"+s[1],app:s[2]}))));
  return kp.then(kinds=>Promise.all(kinds.map(k=>newsOf(k).then(l=>l.map(x=>Object.assign({app:k.app},x))).catch(()=>[])))).then(ls=>{
    const out=[];for(let i=0;i<12;i++)ls.forEach(l=>{if(l[i])out.push(l[i])});return out});
}

/* ---------------- poster shelf (styles without the big Cinéma card) ---------------- */
let A=null; // adapter given by the style
const SH={el:null,t:0,rot:0,pkg:"",list:[],i:0};
function shelfCss(r){
  const s=document.createElement("style");
  s.textContent='#darShelf{position:fixed;z-index:40;top:'+r.top+';left:'+r.left+';right:'+r.right+';bottom:'+r.bottom+';border-radius:2.2rem;overflow:hidden;background:#000;'+
  'box-shadow:0 2.4rem 5rem -1.6rem #000c,0 0 0 .1rem #ffffff24 inset;opacity:0;transform:translateY(.8rem) scale(.985);transition:opacity .35s,transform .35s;pointer-events:none}'+
  '#darShelf.on{opacity:1;transform:none}'+
  '#darShelf .ly{position:absolute;inset:0;opacity:0;transition:opacity .9s}#darShelf .ly.on{opacity:1}'+
  /* blurred copy behind: blurred while small, then scaled up (cheap for the TV) */
  '#darShelf .bg{position:absolute;left:0;top:0;width:10%;height:10%;object-fit:cover;filter:blur(2.5px) brightness(.45) saturate(1.2);transform-origin:0 0;transform:scale(10.2)}'+
  /* the poster itself, whole (16:9), on the side */
  '#darShelf .pv{position:absolute;top:0;right:0;height:100%;aspect-ratio:16/9;max-width:72%;object-fit:cover;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 24%);mask-image:linear-gradient(90deg,transparent 0,#000 24%)}'+
  '#darShelf .g{position:absolute;inset:0;background:linear-gradient(90deg,#000a 0%,#0005 40%,transparent 62%)}'+
  '#darShelf .tx{position:absolute;left:2.6rem;top:50%;transform:translateY(-50%);max-width:46%;color:#fff}'+
  '#darShelf .k{font-size:1.15rem;font-weight:700;letter-spacing:.04em;color:#ffffffc0;text-transform:uppercase}'+
  '#darShelf .tt{display:block;font-size:3rem;font-weight:800;line-height:1.08;margin:.4rem 0 .6rem;text-shadow:0 .2rem 1.2rem #0008}'+
  '#darShelf .d{font-size:1.25rem;line-height:1.4;color:#ffffffd0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'+
  '#darShelf .src{position:absolute;right:2rem;bottom:1rem;font-size:.85rem;color:#ffffff90}'+
  '#darShelf .dots{position:absolute;right:2rem;top:1.6rem;display:flex;gap:.4rem}#darShelf .dots i{width:.6rem;height:.6rem;border-radius:50%;background:#ffffff66}#darShelf .dots i.on{width:1.6rem;border-radius:99rem;background:#fff}'+
  (r.rtl?'#darShelf .pv{right:auto;left:0;-webkit-mask-image:linear-gradient(270deg,transparent 0,#000 24%);mask-image:linear-gradient(270deg,transparent 0,#000 24%)}#darShelf .g{background:linear-gradient(270deg,#000a 0%,#0005 40%,transparent 62%)}#darShelf .tx{left:auto;right:2.6rem;text-align:right}#darShelf .src{right:auto;left:2rem}#darShelf .dots{right:auto;left:2rem}':"")+
  '.lite #darShelf .bg{filter:brightness(.4)}'+
  '.lite #darShelf,.lite #darShelf .ly{transition-duration:.15s}';
  document.head.appendChild(s);
  SH.el=document.createElement("div");SH.el.id="darShelf";SH.el.setAttribute("aria-hidden","true");
  SH.el.innerHTML='<div class="ly"><img class="bg" alt=""><img class="pv" alt=""></div><div class="ly"><img class="bg" alt=""><img class="pv" alt=""></div><div class="g"></div><div class="tx"><span class="k"></span><b class="tt"></b><div class="d"></div></div><div class="dots"></div><div class="src"></div>';
  document.body.appendChild(SH.el);
}
function shelfHide(){clearTimeout(SH.t);clearInterval(SH.rot);SH.pkg="";if(SH.el)SH.el.classList.remove("on")}
function shelfFor(pkg){
  clearTimeout(SH.t);if(!SH.el)return;
  const a=(A.apps()||[]).find(x=>x.pkg===pkg);
  if(!a){shelfHide();return}
  if(SH.pkg===pkg)return;
  SH.t=setTimeout(()=>newsForApp(a).then(l=>l.filter(x=>x.a).length?l:photosForApp(a)).then(list=>{
    const ae=document.activeElement;if(!ae||ae.dataset.pkg!==pkg||A.busy())return;
    list=list.filter(x=>x.a);if(!list.length){shelfHide();return}
    SH.pkg=pkg;SH.list=list;SH.i=0;SH.app=(kindOf(a)||{}).app||a.label;shelfDraw(true);SH.el.classList.add("on");
    clearInterval(SH.rot);if(list.length>1)SH.rot=setInterval(()=>{if(SH.pkg!==pkg){clearInterval(SH.rot);return}if(window.darPaused||document.hidden||A.busy())return;SH.i=(SH.i+1)%SH.list.length;shelfDraw(false)},7000);
  }),450);
}
function shelfDraw(first){
  const p=SH.list[SH.i],lys=SH.el.querySelectorAll(".ly"),ly=lys[SH.i%2],old=lys[1-SH.i%2],ar=A.ar,im=ly.querySelector(".pv"),bg=ly.querySelector(".bg");
  const show=()=>{bg.src=im.src;ly.classList.add("on");old.classList.remove("on");
    SH.el.querySelector(".k").textContent=p.ph?(ar?"اضغط OK باش تحلّ":"Appuyez sur OK pour ouvrir"):(ar?(SH.app==="YouTube"?"الرائج على YouTube":"جديد على "+SH.app):(SH.app==="YouTube"?"Tendances sur YouTube":"Nouveautés sur "+SH.app));
    SH.el.querySelector(".tt").textContent=p.t;SH.el.querySelector(".d").textContent=(p.d||"").slice(0,140);
    SH.el.querySelector(".src").textContent=p.s||"";
    SH.el.querySelector(".dots").innerHTML=SH.list.length>1?SH.list.map((x,k)=>'<i class="'+(k===SH.i?"on":"")+'"></i>').join(""):""};
  im.onload=show;im.onerror=()=>{if(p.f&&im.src!==p.f)im.src=p.f};
  if(first)old.classList.remove("on");im.src=p.a;
}

/* ---------------- long press on OK: options of the app ---------------- */
const LP={el:null,t:0,done:false};
const T=k=>{const fr={open:"Ouvrir",pin:"Ajouter à l'accueil",unpin:"Retirer de l'accueil",left:"◀ Déplacer à gauche",right:"Déplacer à droite ▶",close:"Fermer l'appli",info:"Infos de l'appli",del:"Désinstaller",
  max:"Maximum atteint",added:" ajoutée à l'accueil",removed:" retirée de l'accueil",closed:" fermée",sys:"Appli installée avec la TV : elle ne peut pas être désinstallée, seulement désactivée dans « Infos de l'appli ».",
  add:"Ajouter",freed:"Turbo : {n} Mo libérés",fullmem:"Déjà au maximum",free:"{g} Go libres",prev:"Aperçu"};
  const ar={open:"حلّ",pin:"زيد للشاشة الرئيسية",unpin:"نحّي من الشاشة الرئيسية",left:"◀ حرّك لليسار",right:"حرّك لليمين ▶",close:"سكّر التطبيق",info:"معلومات التطبيق",del:"فسّخ التطبيق",
  max:"وصلت للحد الأقصى",added:" تزاد للشاشة",removed:" تنحّى من الشاشة",closed:" تسكّر",sys:"تطبيق جا مع التلفزة: ما يتفسخش، تنجم توقّفو من «معلومات التطبيق».",
  add:"زيد",freed:"Turbo: تفرّغو {n} Mo",fullmem:"الذاكرة فارغة من قبل",free:"{g} Go فارغة",prev:"معاينة"};
  return(A&&A.ar?ar:fr)[k]||k};
function lpTarget(){const a=document.activeElement;return a&&a.dataset&&a.dataset.pkg&&a.classList.contains("tile")?a:null}
function appMenu(pkg){
  const S=A.S(),apps=A.apps(),a=apps.find(x=>x.pkg===pkg);if(!a)return;shelfHide();
  const max=A.max||9,i=S.pins.indexOf(pkg),pinned=i>=0,rm=!TV||!TV.canRemove||TV.canRemove(pkg);
  const o=[["open",T("open")],[pinned?"unpin":"pin",T(pinned?"unpin":"pin")]];
  if(pinned&&i>0)o.push(["left",T("left")]);if(pinned&&i<S.pins.length-1)o.push(["right",T("right")]);
  o.push(["close",T("close")],["info",T("info")]);if(rm)o.push(["del",T("del")]);
  if(A.isOpen())A.closeModal();
  A.openModal("<h2>"+esc(a.label)+'</h2><div class="cgrid" id="dxm">'+o.map(x=>'<button type="button" class="opt f" data-v="'+x[0]+'">'+x[1]+"</button>").join("")+"</div>"+(rm?"":'<p style="margin-top:1rem;opacity:.7">'+T("sys")+"</p>"),box=>{
    box.querySelector("#dxm").addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(!b)return;const v=b.dataset.v;A.closeModal();
      if(v==="open")A.openApp(pkg);
      else if(v==="pin"){if(S.pins.length>=max){A.toast(T("max")+" : "+max);return}S.pins.push(pkg);A.save();A.render();A.toast(a.label+T("added"))}
      else if(v==="unpin"){S.pins=S.pins.filter(p=>p!==pkg);A.save();A.render();A.toast(a.label+T("removed"))}
      else if(v==="left"||v==="right"){const j=i+(v==="left"?-1:1);S.pins.splice(i,1);S.pins.splice(j,0,pkg);A.save();A.render();const c=document.querySelector('#apps [data-pkg="'+pkg+'"]');if(c)c.focus()}
      else if(v==="close"){if(TV&&TV.close)TV.close(pkg);A.toast(a.label+T("closed"))}
      else if(v==="info"){if(TV&&TV.appInfo)TV.appInfo(pkg);else A.toast(T("prev"))}
      else if(v==="del"){if(TV&&TV.uninstall)TV.uninstall(pkg);else A.toast(T("prev"))}
    });
  });
}
function turbo(btn){
  if(!(TV&&TV.freeAll)){A.toast(T("prev"));return}
  btn.classList.add("busy");setTimeout(()=>{let n=0;try{n=TV.freeAll()}catch(e){}btn.classList.remove("busy");
    let g="";try{const m=JSON.parse(TV.mem());if(m.avail)g=" · "+T("free").replace("{g}",(m.avail/1024).toFixed(1).replace(".",","))}catch(e){}
    A.toast((n>0?T("freed").replace("{n}",n):T("fullmem"))+g)},50);
}

/* ---------------- iPhone remote (Safari on the same Wi-Fi) ---------------- */
const fn=n=>(A&&A[n])||window[n];
window.darRemote=c=>{
  const keys={L:"ArrowLeft",R:"ArrowRight",U:"ArrowUp",D:"ArrowDown"};
  if(keys[c]){document.dispatchEvent(new KeyboardEvent("keydown",{key:keys[c],bubbles:true,cancelable:true}));return}
  const ae=document.activeElement;
  if(c==="OK"){if(window.DarSaver&&DarSaver.on&&!DarSaver.dream){DarSaver.stop();return}if(ae&&ae!==document.body)ae.click();return}
  if(c==="BACK"){if(window.darBack)darBack();else document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));return}
  if(c==="MENU"){if(ae&&ae.dataset&&ae.dataset.pkg){if(A)appMenu(ae.dataset.pkg);else if(window.appMenu)window.appMenu(ae.dataset.pkg)}return}
  if(c==="SAVER"){if(window.startSaver)startSaver();else if(window.DarSaver)DarSaver.start();return}
  if(c==="TURBO"){if(TV&&TV.freeAll){let n=0;try{n=TV.freeAll()}catch(e){}const t=fn("toast");if(t)t(n>0?T("freed").replace("{n}",n):T("fullmem"))}}
};
function showRemote(){
  const om=fn("openModal"),ar=A&&A.ar;if(!om)return;
  let r={url:"",pin:"----",over:true};try{if(TV&&TV.remoteInfo)r=JSON.parse(TV.remoteInfo())}catch(e){}
  if(!TV)r={url:"http://192.168.1.20:8090",pin:"4821",over:true};
  const full=r.url?r.url+"/?k="+r.pin:"";
  const qr=full?'<img alt="" style="width:15rem;height:15rem;border-radius:1rem;background:#fff;padding:.8rem;flex:none" src="https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data='+encodeURIComponent(full)+'">':"";
  const txt=ar?
    '<p>صوّر الكود بكاميرا الـiPhone (لازم نفس الـWi-Fi متاع التلفزة)، وإلا اكتب في Safari:</p><p style="font-size:1.6rem;font-weight:800;direction:ltr">'+(r.url||"Wi-Fi ؟")+'</p><p>الكود: <b style="font-size:1.8rem;letter-spacing:.2em">'+r.pin+"</b></p>"
   :'<p>Scannez avec l\'appareil photo de l\'iPhone (même Wi-Fi que la TV), ou tapez dans Safari :</p><p style="font-size:1.6rem;font-weight:800">'+(r.url||"Wi-Fi introuvable")+'</p><p>Code : <b style="font-size:1.8rem;letter-spacing:.2em">'+r.pin+"</b></p>";
  const over=r.over?"":'<button type="button" class="opt f" id="rmOver" style="margin-top:1rem">'+(ar?"سماح باش الـiPhone يحلّ التطبيقات":"Autoriser l\'iPhone à ouvrir les applis")+"</button>";
  om("<h2>"+(ar?"ريموت بالـiPhone":"Télécommande iPhone")+'</h2><div style="display:flex;gap:2rem;align-items:center">'+qr+"<div>"+txt+over+"</div></div>",box=>{
    const b=box.querySelector("#rmOver");if(b){b.addEventListener("click",()=>{if(TV&&TV.askOverlay)TV.askOverlay()});b.focus()}
  });
}
function remoteBtn(){
  const sv=document.getElementById("saverBtn");if(!sv||document.getElementById("remoteBtn"))return;
  const b=document.createElement("button");b.type="button";b.id="remoteBtn";b.className=sv.className.indexOf("ib")>=0||sv.className.indexOf("round")>=0?sv.className:sv.className+" ib";b.setAttribute("aria-label","Télécommande iPhone");
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>';
  sv.parentNode.insertBefore(b,sv);b.addEventListener("click",showRemote);
}

/* ---------------- updates (GitHub releases) ---------------- */
const UPD={url:"",ver:""};
const isAr=()=>!!(A&&A.ar)||document.documentElement.lang==="ar";
function checkUpdate(force){if(TV&&TV.checkUpdate)TV.checkUpdate(!!force);else{const t=fn("toast");if(t)t(isAr()?"معاينة":"Aperçu : ici la TV cherchera une nouvelle version")}}
window.darUpdate=j=>{
  const t=fn("toast"),om=fn("openModal"),ar=isAr();
  if(!j.has){if(j.force&&t)t(j.error?(ar?"ما نجمتش نشوف التحديثات":"Impossible de vérifier (Internet ?)"):(ar?"عندك آخر نسخة":"Dar Accueil est à jour")+" ("+(j.cur||"")+")");return}
  let skip="";try{skip=localStorage.getItem("darupdskip")||""}catch(e){}
  if(!j.force&&skip===j.ver)return;
  if(!om||(window.DarSaver&&DarSaver.on)||(fn("isOpen")&&fn("isOpen")()&&!j.force))return;
  UPD.url=j.url;UPD.ver=j.ver;shelfHide();
  om("<h2>"+(ar?"نسخة جديدة ":"Nouvelle version ")+esc(j.ver)+"</h2><p>"+(j.notes?esc(j.notes):"")+"</p><p style=\"opacity:.7\">"+(ar?"عندك ":"Version actuelle : ")+esc(j.cur||"")+'</p><p id="updSt" style="font-weight:700"></p><div class="cgrid"><button type="button" class="opt f" id="updGo">'+(ar?"نزّل التحديث":"Installer maintenant")+'</button><button type="button" class="opt f" id="updNo">'+(ar?"من بعد":"Plus tard")+"</button></div>",box=>{
    box.querySelector("#updGo").addEventListener("click",()=>{box.querySelector("#updSt").textContent=ar?"جاري التنزيل…":"Téléchargement…";if(TV&&TV.installUpdate)TV.installUpdate(UPD.url)});
    box.querySelector("#updNo").addEventListener("click",()=>{try{localStorage.setItem("darupdskip",UPD.ver)}catch(e){}fn("closeModal")()});
    setTimeout(()=>{const b=box.querySelector("#updGo");if(b)b.focus()},50);
  });
};
window.darUpdProg=(p,st)=>{
  const el=document.getElementById("updSt"),ar=isAr(),t=fn("toast");
  const msg=p===-2?(ar?"فعّل «Dar Accueil» في «مصادر غير معروفة» ورجع انزل «نزّل التحديث»":"Activez « Dar Accueil » dans la page qui s'ouvre, puis revenez et appuyez encore sur « Installer maintenant »")
    :p===-1?(ar?"صار مشكل: ":"Échec : ")+(st||""):st==="install"?(ar?"أكّد «تثبيت» في الشاشة":"Confirmez « Installer » sur l'écran de la TV")
    :st==="ok"?(ar?"تم التحديث":"Mise à jour installée"):(ar?"تنزيل… ":"Téléchargement… ")+p+" %";
  if(el)el.textContent=msg;else if(t&&(p<0||st==="ok"))t(msg);
};

/* called by the Apple TV, Couleurs vives and Tunisie styles */
function setup(ad){
  A=ad;
  try{if(TV&&TV.lite&&TV.lite())document.documentElement.classList.add("lite")}catch(e){}
  if(ad.shelf)shelfCss(ad.shelf);
  // Turbo button next to the screensaver button
  const sv=document.getElementById("saverBtn");
  if(sv){const b=document.createElement("button");b.type="button";b.id="turboBtn";b.className=sv.className;b.setAttribute("aria-label","Turbo");
    b.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
    sv.parentNode.insertBefore(b,sv);b.addEventListener("click",()=>turbo(b))}
  remoteBtn();
  // shelf follows the focus
  document.addEventListener("focusin",e=>{const t=e.target;if(!ad.shelf)return;
    if(t&&t.dataset&&t.dataset.pkg&&t.closest("#apps"))shelfFor(t.dataset.pkg);else shelfHide()});
  // long press on OK
  document.addEventListener("keydown",e=>{
    if(e.key!=="Enter"||A.busy())return;const el=lpTarget();if(!el)return;
    e.preventDefault();e.stopPropagation();if(e.repeat||LP.el)return;
    LP.el=el;LP.done=false;LP.t=setTimeout(()=>{LP.done=true;appMenu(el.dataset.pkg)},650);
  },true);
  document.addEventListener("keyup",e=>{
    if(e.key!=="Enter"||!LP.el)return;e.preventDefault();clearTimeout(LP.t);const el=LP.el;LP.el=null;if(!LP.done)el.click();
  },true);
  document.addEventListener("contextmenu",e=>{const t=e.target.closest&&e.target.closest(".tile[data-pkg]");if(t){e.preventDefault();appMenu(t.dataset.pkg)}});
  // "+" tile: add an app to the home row
  document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("#addBtn")){e.stopPropagation();A.allApps(true)}},true);
  const op=window.darPause;window.darPause=()=>{shelfHide();if(op)op()};
}
function addTile(n,max,ar){return n<max?'<button class="tile f" type="button" id="addBtn"><span class="art" style="background:#ffffff14;border:.15rem dashed #ffffff55"><b style="font-weight:300">+</b></span><span class="tl">'+(ar?"زيد":"Ajouter")+"</span></button>":""}

// look for an update a few seconds after Dar Accueil opens (the TV side limits it to every 6 hours)
if(TV&&TV.checkUpdate&&!/#veille/.test(location.hash))setTimeout(()=>checkUpdate(false),6000);
window.DarX={checkUpdate,version:()=>{try{return TV&&TV.version?TV.version():""}catch(e){return""}},remoteBtn,showRemote,allNews,newsOf,newsForApp,resolveKind,kindOf,setup,addTile,shelfHide};
})();
