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
  if (!key) { lock.dataset.why = "none"; lock.hidden = false; app.hidden = true; shown = site = null; return; }
  if (shown === location.hash) return;
  try { site = site && site.key === key ? site : Object.assign(await open("site.bin"), { key }); }
  catch (e) { lock.dataset.why = e instanceof TypeError ? "net" : "bad"; lock.hidden = false; app.hidden = true; shown = site = null; return; }
  shown = location.hash;
  document.documentElement.lang = L; document.documentElement.dir = L === "ar" ? "rtl" : "ltr"; document.title = site.title[+(L === "ar")];
  life?.abort(); app.innerHTML = site[L];   // authenticated by AES-GCM, so only our own build gets here
  for (const i of app.querySelectorAll("[data-src]")) i.src = cache[i.dataset.src] ??= URL.createObjectURL(new Blob([bytes(site.img[i.dataset.src])], { type: "image/webp" }));
  app.querySelector(".lang").href = "#" + key + (L === "ar" ? ".en" : "");
  lock.hidden = true; app.hidden = false; scrollTo(0, 0);
  motion();
}

app.addEventListener("click", async e => {
  const a = e.target.closest('a[href^="#"]:not(.lang)'), pdf = e.target.closest("[data-pdf]");
  if (a) {   // the address must keep its key, so section links scroll without touching it
    e.preventDefault(); const to = document.getElementById(a.getAttribute("href").slice(1));
    to.scrollIntoView(); to.tabIndex = -1; to.focus({ preventScroll: true });
  }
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
    turn(sheet, btn.closest("li,.entry"), false);
  } catch { note.textContent = note.dataset.fail; }
}
async function shut(box) {
  const sheet = box.querySelector("canvas"); box.classList.add("out");
  if (!sheet.hidden) await turn(sheet, from.closest("li,.entry"), true);
  box.close(); box.classList.remove("out"); sheet.getAnimations().forEach(a => a.cancel()); sheet.width = 0; from.focus({ preventScroll: true });
}
app.addEventListener("click", e => {
  const btn = e.target.closest("[data-cert]"), box = e.target.closest("#viewer");
  if (btn) view(btn); else if (box && e.target.tagName !== "CANVAS") shut(box);
});
app.addEventListener("cancel", e => { e.preventDefault(); shut(e.target); }, true);
app.addEventListener("contextmenu", e => { if (e.target.closest("#viewer")) e.preventDefault(); });
addEventListener("hashchange", show);
document.getElementById("again").addEventListener("click", show);

function motion() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const band = document.querySelector(".weave"), cv = document.createElement("canvas"), ctx = cv.getContext("2d");
  life = new AbortController(); const signal = life.signal;
  const STEP = 4, H = 16, ROOM = 14, tile = new Image();
  let W = 0, n = 0, y, v, strip, raf = 0, last = 0;

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2); W = band.clientWidth; n = Math.ceil(W / STEP) + 1;
    y = new Float32Array(n); v = new Float32Array(n);
    cv.width = W * dpr; cv.height = (H + ROOM * 2) * dpr;
    strip = document.createElement("canvas"); strip.width = W * dpr; strip.height = H * dpr;
    const s = strip.getContext("2d"); s.scale(dpr * .5, dpr * .5); s.fillStyle = s.createPattern(tile, "repeat"); s.fillRect(0, 0, W * 2, H * 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  };
  const draw = () => {
    ctx.clearRect(0, 0, W, H + ROOM * 2);
    const k = strip.width / W;
    for (let i = 0; i < n; i++) {
      const x = i * STEP, top = ROOM + y[i], w = Math.min(STEP, W - x); if (w <= 0) break;
      ctx.drawImage(strip, x * k, 0, w * k, H * k, x, top, w, H);
      const slope = (y[Math.min(i + 1, n - 1)] - y[Math.max(i - 1, 0)]) * .09;   // folds catch or lose light
      ctx.fillStyle = slope > 0 ? `rgba(13,58,66,${Math.min(slope, .45)})` : `rgba(255,255,255,${Math.min(-slope, .4)})`;
      ctx.fillRect(x, top, w, H);
      if (y[i] < 0) { ctx.fillStyle = "#fff"; ctx.fillRect(x, top + H, w, -y[i] + .5); }
    }
  };
  const tick = t => {
    const steps = Math.min(4, Math.max(1, Math.round((t - last) / 8))); last = t; let energy = 0;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < n; i++) v[i] = (v[i] + .22 * ((y[i - 1] ?? y[i]) + (y[i + 1] ?? y[i]) - 2 * y[i]) - .012 * y[i]) * .972;
      for (let i = 0; i < n; i++) y[i] = Math.max(-ROOM + 1, Math.min(ROOM - 1, y[i] + v[i]));
    }
    for (let i = 0; i < n; i++) energy = Math.max(energy, Math.abs(y[i]), Math.abs(v[i]) * 4);
    if (energy < .06) { y.fill(0); v.fill(0); draw(); raf = 0; return; }   // asleep: no work while still
    draw(); raf = requestAnimationFrame(tick);
  };
  const pluck = (x, force, spread) => {
    if (!y) return;
    for (let i = 0; i < n; i++) { const d = (i * STEP - x) / spread; if (d > -3 && d < 3) v[i] += force * Math.exp(-d * d); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  };

  tile.onload = () => {
    size(); band.append(cv); band.classList.add("live");
    new ResizeObserver(() => { if (band.clientWidth !== W) size(); }).observe(band);
    const me = document.querySelector(".me");
    me.addEventListener("animationend", () => { const r = me.getBoundingClientRect(); pluck(r.left + r.width / 2 - band.getBoundingClientRect().left, 2.6, r.width / 3.2); }, { once: true });
    let px = 0, py = 0;
    addEventListener("pointermove", e => {
      const r = band.getBoundingClientRect(), near = 1 - Math.abs(e.clientY - r.top - H / 2) / 70;
      const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
      if (near > 0) pluck(e.clientX - r.left, Math.max(-1.6, Math.min(1.6, dy * .12 + Math.abs(dx) * .035)) * near, 26);
    }, { passive: true, signal });
    let sy = scrollY;
    addEventListener("scroll", () => {
      const d = scrollY - sy; sy = scrollY;
      if (scrollY < innerHeight * 1.5 && Math.abs(d) > 2) for (const f of [.15, .5, .85]) pluck(W * f, Math.max(-.5, Math.min(.5, -d * .02)), W / 14);
    }, { passive: true, signal });
  };
  tile.src = document.querySelector('link[rel="icon"]').href;

  const card = document.querySelector(".licence");
  if (matchMedia("(hover: hover)").matches) {
    card.addEventListener("pointermove", e => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, z = (e.clientY - r.top) / r.height;
      card.style.setProperty("--ry", (x - .5) * 9 + "deg"); card.style.setProperty("--rx", (.5 - z) * 9 + "deg");
      card.style.setProperty("--x", x * 100 + "%"); card.style.setProperty("--y", z * 100 + "%");
    });
    card.addEventListener("pointerleave", () => { card.style.setProperty("--ry", "0deg"); card.style.setProperty("--rx", "0deg"); });
  }

  // Initiatives: each object rises and turns upright as its card scrolls into view.
  const panels = document.querySelectorAll(".panel");
  const story = () => { for (const p of panels) {
    const near = Math.max(0, Math.min(1, (innerHeight - p.getBoundingClientRect().top) / (innerHeight * .6)));
    p.style.setProperty("--near", (1 - (1 - near) ** 2).toFixed(3));
  } };
  let queued = 0;
  addEventListener("scroll", () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; story(); }); }, { passive: true, signal });
  addEventListener("resize", story, { signal }); story();
}

show();
