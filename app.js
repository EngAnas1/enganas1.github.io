"use strict";
/* The profile is encrypted. The key sits after # in the QR code's link; browsers never send that part to a server. */
const app = document.getElementById("app"), lock = document.getElementById("lock"), cache = {};
let life, site, shown;
const parts = () => { const [key, lang] = location.hash.slice(1).split("."); return { key, L: lang === "en" ? "en" : "ar" }; };
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function open(name) {
  const raw = bytes(parts().key.replace(/-/g, "+").replace(/_/g, "/"));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const r = await fetch(name); if (!r.ok) throw new TypeError("network");
  const b = new Uint8Array(await r.arrayBuffer());
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12), additionalData: new TextEncoder().encode(name) }, key, b.subarray(12));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function show() {
  const { key, L } = parts();
  if (!key) { lock.dataset.why = "none"; lock.hidden = false; app.hidden = true; document.documentElement.classList.remove("staged"); shown = site = null; return; }
  if (shown === location.hash) return;
  try { site = site && site.key === key ? site : Object.assign(await open("site.bin"), { key }); }
  catch (e) { lock.dataset.why = e instanceof TypeError ? "net" : "bad"; lock.hidden = false; app.hidden = true; document.documentElement.classList.remove("staged"); shown = site = null; return; }
  shown = location.hash;
  document.documentElement.lang = L; document.documentElement.dir = L === "ar" ? "rtl" : "ltr"; document.title = site.title[+(L === "ar")];
  life?.abort(); app.innerHTML = site[L];   // authenticated by AES-GCM, so only our own build gets here
  for (const i of app.querySelectorAll("[data-src]")) i.src = cache[i.dataset.src] ??= URL.createObjectURL(new Blob([bytes(site.img[i.dataset.src])], { type: "image/webp" }));
  app.querySelector(".lang").href = "#" + key + (L === "ar" ? ".en" : "");
  lock.hidden = true; app.hidden = false; document.documentElement.classList.add("staged");
  stage();
}

app.addEventListener("click", async e => {
  const pdf = e.target.closest("[data-pdf]"), all = document.getElementById("all");
  if (e.target.closest("[data-all]")) all.showModal();
  if (e.target === all || e.target.closest("[data-shut]")) all.close();
  if (pdf) {
    pdf.disabled = true;
    try {
      const f = await open(`cv-${pdf.dataset.pdf}.bin`), link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([bytes(f.data)], { type: "application/pdf" })); link.download = f.name; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch { pdf.textContent = pdf.dataset.pdf === "ar" ? "تعذّر التنزيل، حاول مرة ثانية" : "Download failed, try again"; }
    pdf.disabled = false;
  }
});
// Certificates: the sheet grows out of the tapped card, turning to face the reader, and goes back into it.
// Drawn on a canvas with no file link. shortcut: a screenshot still works, no web page can block one.
let from;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function turn(sheet, card, back) {
  if (calm()) return Promise.resolve();
  const a = card.getBoundingClientRect(), b = sheet.getBoundingClientRect();
  const start = { opacity: 0, transform: `perspective(1400px) translate(${a.x + a.width / 2 - b.x - b.width / 2}px,${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${Math.max(.1, a.width / b.width * .8)}) rotateY(-80deg)` };
  const end = { opacity: 1, transform: "perspective(1400px)" };
  return sheet.animate(back ? [end, start] : [start, { opacity: 1, offset: .35 }, end], { duration: back ? 280 : 620, easing: "cubic-bezier(.2,.8,.2,1)", fill: back ? "forwards" : "none" }).finished;
}
async function view(btn) {
  const box = document.getElementById("viewer"), sheet = box.querySelector("canvas"), note = box.querySelector("p");
  from = btn; sheet.hidden = true; note.textContent = note.dataset.wait; box.showModal();
  try {
    const pic = await createImageBitmap(new Blob([bytes((await open(`doc-${btn.dataset.cert}.bin`)).data)], { type: "image/webp" }));
    if (!box.open || from !== btn) return;
    sheet.width = pic.width; sheet.height = pic.height; sheet.style.setProperty("--r", pic.width / pic.height); sheet.setAttribute("aria-label", btn.textContent);
    sheet.getContext("2d").drawImage(pic, 0, 0); note.textContent = ""; sheet.hidden = false;
    turn(sheet, btn.closest("li,.entry,.licence"), false);
  } catch { note.textContent = note.dataset.fail; }
}
async function shut(box) {
  const sheet = box.querySelector("canvas"); box.classList.add("out");
  if (!sheet.hidden) await turn(sheet, from.closest("li,.entry,.licence"), true);
  box.close(); box.classList.remove("out"); sheet.getAnimations().forEach(a => a.cancel()); sheet.width = 0; from.focus({ preventScroll: true });
}
app.addEventListener("click", e => {
  const btn = e.target.closest("[data-cert]"), box = e.target.closest("#viewer");
  if (btn) view(btn); else if (box && e.target.tagName !== "CANVAS") shut(box);
});
app.addEventListener("cancel", e => { if (e.target.id === "viewer") { e.preventDefault(); shut(e.target); } }, true);
app.addEventListener("contextmenu", e => { if (e.target.closest("#viewer")) e.preventDefault(); });
addEventListener("hashchange", show);
document.getElementById("again").addEventListener("click", show);

// Full-screen scenes. p runs from 0 to 8; between two whole numbers the next scene is wiped in over the last one.
function stage() {
  life = new AbortController();
  const $=(q,r=app)=>[...r.querySelectorAll(q)],S=$('.s'),O=$('#objs img'),N=S.length-1,band=$('#band')[0],next=$('#next')[0],[ros]=$('#ros'),[tow]=$('#tow'),[me]=$('.me'),on={signal:life.signal,passive:true},rtl=document.documentElement.dir==='rtl';
  const LABEL=next.dataset.labels.split('|');
  $('.c').forEach(s=>$('.in>*,li',s).forEach((e,i)=>e.style.setProperty('--i',i)));
  /* backdrops drawn in code: a certificate rosette, and transmission towers */
  {let d='';for(let k=0;k<14;k++){let q='';for(let a=0;a<=360;a+=3){const t=a*Math.PI/180,r=(200+k*26)*(1+.13*Math.cos(12*t+k*.45));q+=(a?'L':'M')+(Math.cos(t)*r).toFixed(1)+' '+(Math.sin(t)*r).toFixed(1)}d+=q}
  ros.setAttribute('viewBox','-700 -450 1400 900');ros.setAttribute('preserveAspectRatio','xMidYMid slice');ros.innerHTML=`<path d="${d}" fill="none" stroke="#0D3A42" stroke-opacity=".17"/>`;
  const T=[[150,1],[560,.62],[1040,.62],[1450,1]],G=860;let h='',w='';
  T.forEach(([x,s],i)=>{const X=a=>x+a*s,Y=b=>G-b*s;h+=`M${X(-62)} ${G}L${X(-15)} ${Y(330)}L${X(0)} ${Y(520)}L${X(15)} ${Y(330)}L${X(62)} ${G}`;
  for(const[a,b,c,e]of[[-62,0,45,110],[62,0,-45,110],[-45,110,30,220],[45,110,-30,220],[-30,220,15,330],[30,220,-15,330]])h+=`M${X(a)} ${Y(b)}L${X(c)} ${Y(e)}`;
  for(const[b,r]of[[330,120],[395,95],[455,70]]){h+=`M${X(-r)} ${Y(b)}L${X(r)} ${Y(b)}M${X(-r)} ${Y(b)}L${X(0)} ${Y(b+28)}L${X(r)} ${Y(b)}`;
  if(T[i+1]){const[u,z]=T[i+1];for(const g of[-1,1])w+=`M${X(g*r)} ${Y(b)}Q${(x+u)/2} ${G-b*(s+z)/2+70} ${u+g*r*z} ${G-b*z}`}}});
  tow.innerHTML=`<path d="${w}" fill="none" stroke="#9DBDBF" stroke-opacity=".55" stroke-width="1.3"/><path d="${h}" fill="none" stroke="#041417" stroke-width="5"/><path d="M0 858h1600v60H0z" fill="#041417"/>`}
  /* where each object sits in each scene: [x vw, y vh, scale, turn] */
  let OFF,out;
  const pos=()=>{const M=a=>rtl?a:[100-a[0],a[1],a[2],-a[3]];OFF=M([50,150,1,20]);out=M([-50,70,.9,-50]);const m=innerWidth<761||innerWidth<innerHeight;
   const hero=m?[[86,46,.38,8],[13,47,.4,-8],[12,64,.27,-6],[89,62,.27,8]]:[[76,54,.46,8],[24,58,.54,-7],[9,47,.34,-10],[92,42,.32,10]].map(M);
   const mid=M(m?[50,55,1.02,0]:[50,61,.92,0]),side=M(m?[50,16.5,.33,-5]:[18,54,.95,-7]),phone=M(m?[50,27,.7,-6]:[19,54,1.02,-6]);
   return O.map((_,i)=>{const t=2*i+1;return S.map((_,n)=>n===0?hero[i]:i===3?(n<8?OFF:phone):n<t?OFF:n===t?mid:n===t+1?side:out)})};
  /* each title is sized to fill the width */
  const fit=()=>{$('.big').forEach(h=>{h.style.fontSize='100px';const s=h.firstElementChild;h.style.fontSize=Math.min(innerWidth*.9/s.offsetWidth*100,innerHeight*.5)+'px'});tow.setAttribute('viewBox',innerWidth<innerHeight?'40 0 1600 900':'0 0 1600 900')};
  let P=pos(),p=0,raf=0,mx=0,my=0;
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,lerp=(a,b,t)=>a+(b-a)*t,cl=(a,b,t)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
  const disc=(x,y,r)=>r<=0?'':`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
  /* eight ways in, one for each boundary */
  const IN={
  1:(f,W,H,o)=>`circle(${f*Math.hypot(W,H)}px at ${o.x}px ${o.y}px)`,
  2:(f,W,H)=>`polygon(0 ${100-100*cl(.18,1,f)}%,100% ${100-100*cl(0,.82,f)}%,100% 100%,0 100%)`,
  3:(f,W)=>rtl?`inset(0 0 0 ${lerp(W*1.1,-W*.1,f)}px)`:`inset(0 ${lerp(W*1.1,-W*.1,f)}px 0 0)`,
  4:(f,W,H)=>{let d='';for(let i=0;i<8;i++){const w=W*ease(cl(i*.06,.58+i*.06,f)),h=H/8+1,y=i*H/8,x=i%2?0:W-w;d+=`M${x} ${y}h${w}v${h}h${-w}Z`}return`path("${d}")`},
  5:(f,W,H)=>{const y=lerp(H*1.35,-H*.35,f),b=H*.34*Math.sin(Math.PI*f);return`path("M0 ${y+b}Q${W/2} ${y-b} ${W} ${y+b}V${H+9}H0Z")`},
  6:(f,W,H,o)=>{let d='';const R=Math.hypot(W,H);[[0,0,.95],[.16,-.1,.5],[.3,.05,.5],[-.2,.12,.5],[.45,-.18,.6],[.1,.24,.5],[-.28,-.16,.5],[.62,.2,.7]].forEach(([x,y,r],i)=>{const g=cl(i*.05,.62+i*.05,f);d+=disc(o.x+x*W*Math.min(1,g*2),o.y+y*H*Math.min(1,g*2),r*g**1.7*R)});return`path("${d||'M0 0'}")`},
  7:(f,W,H)=>{let d='';for(let i=0;i<6;i++){const g=ease(cl((rtl?i:5-i)*.07,.65+(rtl?i:5-i)*.07,f)),w=W/6;d+=`M${W-(i+1)*w-1} ${i%2?0:H*(1-g)}h${w+2}v${H*g}h${-w-2}Z`}return`path("${d}")`},
  8:(f,W,H)=>`circle(${f*Math.hypot(W/2,H*1.15)}px at 50% 112%)`};
  function draw(){
   const W=innerWidth,H=innerHeight,v=Math.min(W,H)/100,k=Math.min(Math.floor(p),N),f=p-k,near=Math.round(p);
   const at=O.map((e,i)=>{const a=P[i][k],b=P[i][Math.min(k+1,N)],away=b===out,t=away?cl(0,.7,f):f,arc=(a===OFF||b===OFF||away)?0:Math.sin(Math.PI*t)*-6;
    const c={x:lerp(a[0],b[0],t)*W/100,y:(lerp(a[1],b[1],t)+arc)*H/100,s:lerp(a[2],b[2],t),r:lerp(a[3],b[3],t)};
    const w=e.offsetWidth,h=e.offsetHeight,d=(1+i%3)*.35,slid=f?0:S[k].firstElementChild.scrollTop;e.style.opacity=slid&&innerWidth<761?Math.max(0,1-slid/70):1;
    e.style.transform=`translate3d(${c.x-w/2+mx*d*v}px,${c.y-h/2+my*d*v}px,0) rotate(${c.r+mx*2}deg) scale(${c.s})`;return c});
   S.forEach((s,i)=>{const live=i===k||(i===k+1&&f>0);s.style.visibility=live?'visible':'hidden';s.inert=i!==near;if(!live){s.classList.remove('on');if(s.firstElementChild.scrollTop)s.firstElementChild.scrollTop=0;return}
    const o=at[Math.max(0,Math.min(3,Math.floor((i-1)/2)))],box=s.firstElementChild,title=s.querySelector('.big');
    s.style.clipPath=i===k+1?IN[i](f,W,H,o):'none';
    if(title)title.style.transform=i===k+1?`translateY(${(1-f)*22}vh) scale(${lerp(1.35,1,f)})`:`translateY(${-f*14}vh) scale(${1+f*.12})`;
    else box.style.transform=i===k?`translateY(${-f*7}vh)`:'none';
    if(i===k||f>.4)s.classList.add('on');else s.classList.remove('on')});
   const b=k===2&&f>0&&f<1;band.style.visibility=b?'visible':'hidden';if(b)band.style.transform=`translateX(${(rtl?lerp(W*1.1,-W*.1,f):lerp(-W*.1,W*1.1,f))-band.offsetWidth/2}px)`;
   document.documentElement.style.setProperty('--tone',S[near].hasAttribute('data-tone')?'#0D3A42':'#fff');
   $('.nav button').forEach(x=>{const g=+x.dataset.go;g&&(near===g||near===g+1&&g<8)?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current')});
   next.firstElementChild.textContent=LABEL[near];next.classList.toggle('end',near===N)}
  $('.in').forEach(b=>b.addEventListener('scroll',()=>{if(!raf)draw()},on));
  let goal=0;
  const busy=()=>raf||app.querySelector('dialog[open]');
  function go(n,talk){n=Math.max(0,Math.min(N,n));if(n===goal&&!raf)return;goal=n;const a=p,t0=performance.now(),D=calm()?0:Math.min(2200,1050+(Math.abs(n-a)-1)*240);cancelAnimationFrame(raf);
   const step=t=>{const q=D?cl(0,D,t-t0):1;p=q<1?lerp(a,n,ease(q)):n;draw();raf=q<1?requestAnimationFrame(step):0;if(q===1&&talk){const h=$('h1,h2',S[n])[0];h.tabIndex=-1;h.focus({preventScroll:true})}};raf=requestAnimationFrame(step)}
  const roomy=(el,d)=>{const b=el.closest?.('.in');return b&&b.scrollHeight>b.clientHeight+2&&(d>0?b.scrollTop+b.clientHeight<b.scrollHeight-2:b.scrollTop>1)};
  /* one gesture, one scene: leftover trackpad momentum is ignored */
  let lw=0,ld=0;addEventListener('wheel',e=>{const t=e.timeStamp,d=e.deltaY,fresh=t-lw>140||Math.abs(d)>Math.abs(ld)*1.6+8;lw=t;ld=d;if(busy()||Math.abs(d)<4||!fresh||roomy(e.target,d))return;go(goal+Math.sign(d))},on);
  let ty,tx,up,dn;addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY;up=roomy(e.target,-1);dn=roomy(e.target,1)},on);
  addEventListener('touchend',e=>{const d=ty-e.changedTouches[0].clientY,x=tx-e.changedTouches[0].clientX;if(!busy()&&Math.abs(d)>44&&Math.abs(d)>Math.abs(x)&&!(d>0?dn:up))go(goal+Math.sign(d))},on);
  addEventListener('keydown',e=>{if(app.querySelector('dialog[open]'))return;const k={ArrowDown:1,PageDown:1,ArrowUp:-1,PageUp:-1}[e.key];if(k){e.preventDefault();go(goal+k)}else if(e.key==='Home')go(0);else if(e.key==='End')go(N)},{signal:life.signal});
  $('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go,true));next.onclick=()=>go(goal===N?0:goal+1);
  if(matchMedia('(hover:hover)').matches&&!calm())addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5;if(!raf)draw()},on);
  addEventListener('resize',()=>{fit();P=pos();draw()},on);
  Promise.all([...O.map(i=>i.decode()),document.fonts.load(rtl?'800 9px Alexandria':'700 9px Tinos',rtl?'ا':'A')]).finally(()=>{fit();draw();if(!calm()){O.forEach((o,i)=>o.animate([{opacity:0,scale:.6},{opacity:1,scale:1}],{duration:700,delay:250+i*90,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));me.animate([{translate:'0 30%',opacity:0},{translate:'0 0',opacity:1}],{duration:900,easing:'cubic-bezier(.2,.8,.2,1)'})}});
}

show();
