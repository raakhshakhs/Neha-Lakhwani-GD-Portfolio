import { appState, DEFAULT_SITE_CONFIG, getEffectiveCategories, escapeHtml } from "./state.js";
import { triggerDownloadFile } from "./github-sync.js";

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function resolveEmbeddedDataUrl(url) {
  if (!url) return "";
  if (url.startsWith("data:")) return url;
  try {
    const resp = await fetch(url, { cache: "force-cache" });
    if (!resp.ok) return url;
    const blob = await resp.blob();
    return await blobToDataUrl(blob);
  } catch {
    return url;
  }
}

function buildExportHtmlDocument(safeConfig, embeddedItems, categories) {
  const payloadJson = JSON.stringify({
    siteConfig: safeConfig,
    categories,
    items: embeddedItems
  }).replace(/<\//g, "<\\/");

  const titleSafe = escapeHtml(`${safeConfig.name} — Graphic Designer, Website Designer & UX Specialist`);
  const rolesLine = escapeHtml((safeConfig.roles || []).join(" • "));
  const heroWord = safeConfig.heroTitle || "PORTFOLIO";
  const lettersHtml = Array.from(heroWord)
    .map(
      (ch, idx) =>
        `<span class="p-letter" style="--i:${idx}">${ch === " " ? "&nbsp;" : escapeHtml(ch)}</span>`
    )
    .join("");

  const stats = Array.isArray(safeConfig.stats) ? safeConfig.stats : DEFAULT_SITE_CONFIG.stats;
  const tools = Array.isArray(safeConfig.tools) ? safeConfig.tools : DEFAULT_SITE_CONFIG.tools;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="${escapeHtml(safeConfig.colBg || "#000000")}" />
<title>${titleSafe}</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='18' fill='%23000'/%3E%3Crect x='2' y='2' width='60' height='60' rx='16' fill='none' stroke='%23AC58E9' stroke-width='3'/%3E%3Ctext x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' fill='%23FFF' font-family='system-ui,sans-serif' font-weight='800' font-size='26'%3ENL%3C/text%3E%3C/svg%3E" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,600;0,6..96,700;1,6..96,600&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Syne:wght@700;800&display=swap" rel="stylesheet" />
<style>
:root{
  --bg:${escapeHtml(safeConfig.colBg || "#000000")};
  --accent:${escapeHtml(safeConfig.colAccent || "#AC58E9")};
  --lavender:${escapeHtml(safeConfig.colAccentSoft || "#D4A5FF")};
  --text:${escapeHtml(safeConfig.colText || "#FFFFFF")};
  --muted:rgba(255,255,255,.76);
  --font-serif:'Bodoni Moda','Cormorant Garamond',Georgia,serif;
  --font-display:${safeConfig.displayFont || "'Syne','Plus Jakarta Sans',system-ui,sans-serif"};
  --font-sans:${safeConfig.bodyFont || "'Plus Jakarta Sans',system-ui,sans-serif"};
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;background:var(--bg);color:var(--text);font-family:var(--font-sans)}
body{min-height:100dvh;background:var(--bg);background-image:radial-gradient(ellipse 80% 45% at 50% 0%,rgba(172,88,233,.18),transparent 65%),radial-gradient(circle 480px at 12% 45%,rgba(172,88,233,.08),transparent 70%);color:var(--text);line-height:1.6;overflow-x:clip}
img{display:block;max-width:100%}
a,button,input{font-family:inherit}
.wrap{max-width:1280px;margin:0 auto;padding:0 22px}
.hdr{position:fixed;top:14px;left:0;right:0;z-index:120;padding:0 20px;pointer-events:none}
.nav{pointer-events:auto;max-width:1280px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 14px;border-radius:999px;background:rgba(8,5,14,.74);backdrop-filter:blur(22px) saturate(180%);-webkit-backdrop-filter:blur(22px) saturate(180%);border:1px solid rgba(212,165,255,.26);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 0 28px rgba(172,88,233,.18),0 16px 40px rgba(0,0,0,.7)}
.brand{display:inline-flex;align-items:center;gap:10px;background:none;border:none;color:var(--text);font-family:var(--font-display);font-weight:700;font-size:14.5px;cursor:pointer}
.mono{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:11.5px;font-weight:800;background:linear-gradient(135deg,var(--accent),rgba(212,165,255,.5));border:1px solid rgba(255,255,255,.35);box-shadow:0 0 16px rgba(172,88,233,.6)}
.nav-btns{display:flex;align-items:center;gap:6px}
.nbtn{padding:8px 16px;min-height:36px;border-radius:999px;border:1px solid transparent;background:transparent;color:var(--muted);font-size:13px;font-weight:600;cursor:pointer;transition:.2s}
.nbtn:hover{color:#fff;background:rgba(172,88,233,.2);border-color:rgba(212,165,255,.35)}
.nbtn.active{color:#fff;background:linear-gradient(135deg,rgba(172,88,233,.42),rgba(123,44,191,.46));border-color:rgba(212,165,255,.6);box-shadow:0 0 18px rgba(172,88,233,.35)}
main{padding-top:96px;padding-bottom:64px}
.view{display:none}.view.active{display:block}
.glow{background:rgba(14,10,22,.66);backdrop-filter:blur(20px) saturate(165%);-webkit-backdrop-filter:blur(20px) saturate(165%);border:1px solid rgba(212,165,255,.32);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 0 32px rgba(172,88,233,.2),0 20px 50px rgba(0,0,0,.75);border-radius:26px}
.pill{display:inline-flex;align-items:center;gap:8px;padding:7px 15px;border-radius:999px;background:rgba(172,88,233,.16);border:1px solid rgba(212,165,255,.42);color:#fff;font-size:12px;font-weight:600}
.btnp{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 20px;min-height:42px;border-radius:999px;border:1px solid rgba(255,255,255,.28);background:linear-gradient(135deg,var(--accent),#7b2cbf);color:#fff;font-size:13.5px;font-weight:700;text-decoration:none;cursor:pointer;box-shadow:0 0 24px rgba(172,88,233,.4)}
.btng{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 18px;min-height:42px;border-radius:999px;border:1px solid rgba(212,165,255,.32);background:rgba(255,255,255,.06);color:#fff;font-size:13px;font-weight:600;text-decoration:none;cursor:pointer}
.hero{text-align:center;padding:42px 0 34px}
.p-title{font-family:var(--font-display);font-size:clamp(2.3rem,10vw,7.4rem);font-weight:800;line-height:.96;letter-spacing:-.04em;margin:20px 0 24px}
.p-word{position:relative;display:inline-flex;padding:6px 14px;border-radius:22px}
.p-word::before{content:"";position:absolute;inset:-2px;border-radius:24px;padding:1.5px;background:linear-gradient(115deg,transparent 15%,rgba(172,88,233,.8) 40%,rgba(255,255,255,.92) 50%,rgba(212,165,255,.7) 62%,transparent 85%);background-size:260% 100%;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;animation:sweep 4.2s linear infinite}
.p-letter{display:inline-block;background:linear-gradient(115deg,#fff 22%,#f3e2ff 45%,#ac58e9 56%,#fff 72%);background-size:240% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 18px rgba(172,88,233,.58));opacity:0;transform:translateY(20px);animation:fadeIn .55s cubic-bezier(.22,1,.36,1) forwards,sweep 4.2s linear infinite;animation-delay:calc(var(--i)*100ms),0s}
@keyframes sweep{0%{background-position:200% 0}100%{background-position:-60% 0}}
@keyframes fadeIn{to{opacity:1;transform:none}}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;max-width:780px;margin:0 auto 28px}
.stat{padding:16px 14px;border-radius:18px}
.stat strong{display:block;font-family:var(--font-display);font-size:clamp(1.35rem,2.8vw,2rem);background:linear-gradient(135deg,#fff,var(--lavender));-webkit-background-clip:text;background-clip:text;color:transparent}
.stat span{font-size:12px;color:var(--muted);font-weight:600}
.sig{padding:34px 26px;max-width:860px;margin:0 auto 34px}
.sig h2{font-family:var(--font-serif);font-size:clamp(2.1rem,6vw,4.4rem);line-height:1.04;margin:8px 0 10px}
.sig h2 em{font-style:italic;color:var(--lavender)}
.h-strip{display:flex;gap:16px;overflow-x:auto;padding:8px 2px 18px;margin-bottom:32px}
.h-card{width:290px;flex-shrink:0;border-radius:20px;overflow:hidden;background:rgba(12,9,18,.92);border:1px solid rgba(212,165,255,.28);cursor:pointer;text-align:left;color:#fff}
.h-card img{width:100%;aspect-ratio:4/3;object-fit:cover}
.h-card div{padding:12px 14px}
.h-card h3{font-family:var(--font-display);font-size:15px;margin-bottom:2px}
.h-card p{font-size:12px;color:var(--muted)}
.portals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:34px}
.portal{padding:22px;cursor:pointer;text-align:left;color:#fff;display:flex;flex-direction:column;justify-content:space-between;gap:12px}
.portal h3{font-family:var(--font-display);font-size:18px}
.toolbar{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;padding:12px 14px;margin-bottom:24px;border-radius:20px}
.tabs{display:flex;flex-wrap:wrap;gap:8px}
.tab{padding:8px 15px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:var(--muted);font-size:13px;font-weight:600;cursor:pointer}
.tab.active{background:linear-gradient(135deg,var(--accent),#7b2cbf);color:#fff;border-color:rgba(255,255,255,.35)}
.search{padding:9px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.6);color:#fff;min-width:220px;outline:none}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.wcard{border-radius:22px;overflow:hidden;background:rgba(12,9,18,.92);border:1px solid rgba(212,165,255,.22);cursor:pointer;text-align:left;color:#fff;display:flex;flex-direction:column}
.wcard.wide{grid-column:span 2}
.wcard img{width:100%;aspect-ratio:4/3;object-fit:cover}
.wcard.wide img{aspect-ratio:16/9}
.wcard .wb{padding:14px 16px}
.wcard h3{font-family:var(--font-display);font-size:15.5px;margin-bottom:4px}
.wcard p{font-size:12.5px;color:var(--muted)}
.cinema-box{padding:20px;margin-bottom:28px}
.cinema-stage{position:relative;aspect-ratio:21/9;min-height:300px;border-radius:18px;overflow:hidden;background:#000;border:1px solid rgba(212,165,255,.38);display:grid;place-items:center}
.cinema-stage img{max-height:100%;max-width:100%;object-fit:contain}
.about-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:22px}
.tool{padding:24px}
.contact{padding:34px 28px;margin-top:34px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:22px}
.lb{position:fixed;inset:0;z-index:250;background:rgba(0,0,0,.88);backdrop-filter:blur(16px);display:none;align-items:center;justify-content:center;padding:18px}
.lb.open{display:flex}
.lb-in{max-width:1040px;width:100%;max-height:92dvh;display:flex;flex-direction:column;border-radius:22px;overflow:hidden;background:rgba(12,9,20,.92);border:1px solid rgba(212,165,255,.45)}
.lb-top,.lb-bot{padding:14px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px}
.lb-mid{position:relative;flex:1;min-height:240px;display:grid;place-items:center;padding:14px 48px;background:rgba(0,0,0,.6)}
.lb-mid img{max-height:64dvh;object-fit:contain;border-radius:10px}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);padding:10px 20px;border-radius:999px;background:rgba(14,10,22,.92);border:1px solid var(--accent);color:#fff;font-size:13px;font-weight:600;opacity:0;pointer-events:none;transition:.25s;z-index:400}
.toast.show{opacity:1}
@media(max-width:900px){.portals,.grid,.about-grid{grid-template-columns:repeat(2,1fr)}.wcard.wide{grid-column:span 2}}
@media(max-width:640px){.stats,.portals,.grid,.about-grid{grid-template-columns:1fr}.wcard.wide{grid-column:span 1}.p-title{font-size:clamp(2rem,10vw,3.4rem)}}
</style>
</head>
<body>
<header class="hdr">
  <nav class="nav" aria-label="Portfolio Navigation">
    <button type="button" class="brand" id="go-home-btn"><span class="mono">NL</span><span>${escapeHtml(safeConfig.name)}</span></button>
    <div class="nav-btns">
      <button type="button" class="nbtn" data-view="work">Work</button>
      <button type="button" class="nbtn" data-view="play">Play</button>
      <button type="button" class="nbtn" data-view="about">About</button>
    </div>
  </nav>
</header>

<main class="wrap">
  <section class="view active" id="view-home">
    <div class="hero">
      <span class="pill">${rolesLine}</span>
      <h1 class="p-title"><span class="p-word">${lettersHtml}</span></h1>
      <div class="stats">
        ${stats.map((s) => `<div class="glow stat"><strong>${escapeHtml(s.value)}</strong><span>${escapeHtml(s.label)}</span></div>`).join("")}
      </div>
      <div class="glow sig">
        <span style="font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:var(--lavender);font-weight:700">${escapeHtml(safeConfig.nameKicker)}</span>
        <h2>${escapeHtml(safeConfig.name)}</h2>
        <p style="color:var(--muted);font-size:13.5px;margin-bottom:18px">${escapeHtml(safeConfig.nameSubline)}</p>
        <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px">
          ${tools.map((t) => `<span class="pill">${escapeHtml(t)}</span>`).join("")}
        </div>
      </div>
    </div>

    <h2 style="font-family:var(--font-display);font-size:24px;margin-bottom:12px">Featured Visuals</h2>
    <div class="h-strip" id="home-reel"></div>

    <h2 style="font-family:var(--font-display);font-size:24px;margin-bottom:12px">Explore by Category</h2>
    <div class="portals" id="home-portals"></div>
  </section>

  <section class="view" id="view-work">
    <div class="glow toolbar">
      <div class="tabs" id="work-tabs"></div>
      <input type="search" class="search" id="work-search" placeholder="Search works..." />
    </div>
    <div class="grid" id="work-grid"></div>
  </section>

  <section class="view" id="view-play">
    <div class="glow cinema-box">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px">
        <h2 style="font-family:var(--font-display);font-size:24px">Cinema Film Anthology</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btnp" id="film-play-btn">&#9654; Play Film</button>
          <button type="button" class="btng" id="film-prev-btn">&#10094; Prev</button>
          <button type="button" class="btng" id="film-next-btn">Next &#10095;</button>
        </div>
      </div>
      <div class="cinema-stage"><img id="film-img" alt="Portfolio Cinema Slide" /></div>
      <div style="display:flex;justify-content:space-between;margin-top:12px;font-size:13.5px;color:var(--muted)">
        <strong id="film-title" style="color:#fff"></strong>
        <span id="film-counter"></span>
      </div>
    </div>
  </section>

  <section class="view" id="view-about">
    <div class="glow" style="padding:32px">
      <span class="pill" style="margin-bottom:12px">Designer Profile</span>
      <h2 style="font-family:var(--font-display);font-size:clamp(1.8rem,4vw,2.8rem);margin-bottom:12px">${escapeHtml(safeConfig.aboutHeading)}</h2>
      <p style="color:var(--muted);max-width:780px">${escapeHtml(safeConfig.aboutBio)}</p>
    </div>
    <div class="about-grid">
      ${tools.map((t) => `<div class="glow tool"><h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:6px">${escapeHtml(t)}</h3><p style="color:var(--muted);font-size:13.5px">Applied across luxury product visuals, A+ brand storytelling, and responsive UX design.</p></div>`).join("")}
    </div>
  </section>

  <section class="glow contact">
    <div style="max-width:540px">
      <h2 style="font-family:var(--font-display);font-size:clamp(1.5rem,3vw,2.2rem);margin-bottom:8px">${escapeHtml(safeConfig.contactHeading)}</h2>
      <p style="color:var(--muted);font-size:14.5px">${escapeHtml(safeConfig.contactDesc)}</p>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;min-width:280px">
      <a class="btnp" href="mailto:${escapeHtml(safeConfig.email)}">&#9993; ${escapeHtml(safeConfig.email)}</a>
      <a class="btng" href="tel:${escapeHtml(String(safeConfig.phone || "").replace(/[^+\\d]/g, ""))}">&#9742; ${escapeHtml(safeConfig.phone)}</a>
      <a class="btng" href="${escapeHtml(safeConfig.driveUrl)}" target="_blank" rel="noopener noreferrer">&#128193; Open Google Drive Archive &#8599;</a>
    </div>
  </section>
</main>

<div class="lb" id="lb" aria-hidden="true">
  <div class="lb-in">
    <div class="lb-top">
      <span class="pill" id="lb-cat"></span>
      <div style="display:flex;gap:8px">
        <button type="button" class="btng" id="lb-prev">&#10094;</button>
        <button type="button" class="btng" id="lb-next">&#10095;</button>
        <button type="button" class="btng" id="lb-close">Close &#10005;</button>
      </div>
    </div>
    <div class="lb-mid"><img id="lb-img" alt="" /></div>
    <div class="lb-bot"><strong id="lb-title"></strong><span id="lb-count" style="color:var(--muted);font-size:12.5px"></span></div>
  </div>
</div>
<div class="toast" id="toast"></div>

<script id="portfolio-payload" type="application/json">${payloadJson}</script>
<script>
(function(){
  const data = JSON.parse(document.getElementById("portfolio-payload").textContent);
  const items = data.items || [];
  const cats = data.categories || [];
  let activeCat = "all", query = "", lbIdx = -1, filtered = items.slice(), filmIdx = 0, filmTimer = null;

  function showView(v){
    document.querySelectorAll(".view").forEach(el => el.classList.toggle("active", el.id === "view-" + v));
    document.querySelectorAll(".nbtn").forEach(b => b.classList.toggle("active", b.dataset.view === v));
    window.scrollTo({top:0, behavior:"smooth"});
  }
  document.getElementById("go-home-btn").addEventListener("click", () => showView("home"));
  document.querySelectorAll(".nbtn").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));

  const reelEl = document.getElementById("home-reel");
  reelEl.innerHTML = items.slice(0, 12).map((it, i) =>
    '<button type="button" class="h-card" data-open-idx="'+i+'"><img loading="lazy" src="'+it.thumb+'" alt="" /><div><h3>'+esc(it.title)+'</h3><p>'+esc(it.category)+'</p></div></button>'
  ).join("");
  reelEl.addEventListener("click", (e) => {
    const c = e.target.closest("[data-open-idx]");
    if (c) { filtered = items; openLb(Number(c.dataset.openIdx)); }
  });

  const portalsEl = document.getElementById("home-portals");
  portalsEl.innerHTML = cats.map(cat => {
    const count = items.filter(x => x.category === cat).length;
    return '<button type="button" class="glow portal" data-cat="'+esc(cat)+'"><div><span class="pill" style="margin-bottom:10px">'+count+' Works</span><h3>'+esc(cat)+'</h3></div><span style="color:var(--lavender);font-weight:700;font-size:13px">Open Collection &rarr;</span></button>';
  }).join("");
  portalsEl.addEventListener("click", (e) => {
    const p = e.target.closest("[data-cat]");
    if (p) { activeCat = p.dataset.cat; renderTabs(); renderGrid(); showView("work"); }
  });

  function esc(s){ return String(s||"").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
  function renderTabs(){
    const el = document.getElementById("work-tabs");
    el.innerHTML = '<button type="button" class="tab '+(activeCat==="all"?"active":"")+'" data-cat="all">All ('+items.length+')</button>' +
      cats.map(c => '<button type="button" class="tab '+(activeCat===c?"active":"")+'" data-cat="'+esc(c)+'">'+esc(c)+'</button>').join("");
  }
  function renderGrid(){
    const q = query.trim().toLowerCase();
    filtered = items.filter(it => (activeCat === "all" || it.category === activeCat) && (!q || (it.title+" "+it.category+" "+it.description).toLowerCase().includes(q)));
    document.getElementById("work-grid").innerHTML = filtered.map((it, i) =>
      '<button type="button" class="wcard '+(it.wide && activeCat==="all" && !q ? "wide":"")+'" data-idx="'+i+'"><img loading="lazy" src="'+it.thumb+'" alt="" /><div class="wb"><h3>'+esc(it.title)+'</h3><p>'+esc(it.category)+'</p></div></button>'
    ).join("");
  }
  document.getElementById("work-tabs").addEventListener("click", (e) => {
    const b = e.target.closest(".tab");
    if (b) { activeCat = b.dataset.cat; renderTabs(); renderGrid(); }
  });
  document.getElementById("work-search").addEventListener("input", (e) => { query = e.target.value; renderGrid(); });
  document.getElementById("work-grid").addEventListener("click", (e) => {
    const c = e.target.closest(".wcard");
    if (c) openLb(Number(c.dataset.idx));
  });

  function openLb(i){
    if (!filtered.length) return;
    lbIdx = (i + filtered.length) % filtered.length;
    const it = filtered[lbIdx];
    document.getElementById("lb-img").src = it.thumb;
    document.getElementById("lb-cat").textContent = it.category;
    document.getElementById("lb-title").textContent = it.title;
    document.getElementById("lb-count").textContent = (lbIdx+1)+" / "+filtered.length;
    document.getElementById("lb").classList.add("open");
  }
  document.getElementById("lb-close").addEventListener("click", () => document.getElementById("lb").classList.remove("open"));
  document.getElementById("lb-prev").addEventListener("click", () => openLb(lbIdx - 1));
  document.getElementById("lb-next").addEventListener("click", () => openLb(lbIdx + 1));

  function showFilm(i){
    if (!items.length) return;
    filmIdx = (i + items.length) % items.length;
    const it = items[filmIdx];
    document.getElementById("film-img").src = it.thumb;
    document.getElementById("film-title").textContent = it.title + " — " + it.category;
    document.getElementById("film-counter").textContent = (filmIdx+1) + " / " + items.length;
  }
  document.getElementById("film-prev-btn").addEventListener("click", () => showFilm(filmIdx - 1));
  document.getElementById("film-next-btn").addEventListener("click", () => showFilm(filmIdx + 1));
  document.getElementById("film-play-btn").addEventListener("click", () => {
    const btn = document.getElementById("film-play-btn");
    if (filmTimer) { clearInterval(filmTimer); filmTimer = null; btn.innerHTML = "&#9654; Play Film"; }
    else { btn.innerHTML = "&#10074;&#10074; Pause"; filmTimer = setInterval(() => showFilm(filmIdx + 1), 3200); }
  });

  renderTabs();
  renderGrid();
  showFilm(0);
})();
</script>
</body>
</html>`;
}

export async function exportSingleFileViewOnlyHtml(onProgress) {
  const cfg = JSON.parse(JSON.stringify(appState.siteConfig));
  // Strip any GitHub repo/admin metadata before exporting to clients
  delete cfg.ghOwner;
  delete cfg.ghRepo;
  delete cfg.ghBranch;

  const categories = getEffectiveCategories();
  const total = appState.items.length;
  const embeddedItems = new Array(total);
  let completed = 0;
  let nextIndex = 0;

  const workerCount = Math.min(6, Math.max(1, total));
  async function worker() {
    while (nextIndex < total) {
      const idx = nextIndex++;
      const item = appState.items[idx];
      const src = item.thumb || item.image || "";
      const dataUrl = await resolveEmbeddedDataUrl(src);
      embeddedItems[idx] = {
        id: item.id,
        title: item.title || "Untitled",
        category: item.category || "Portfolio",
        description: item.description || "",
        wide: Boolean(item.wide),
        thumb: dataUrl
      };
      completed++;
      if (onProgress && (completed % 5 === 0 || completed === total)) {
        onProgress(completed, total);
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const html = buildExportHtmlDocument(cfg, embeddedItems, categories);
  triggerDownloadFile(
    "Neha-Lakhwani-Portfolio-ViewOnly.html",
    html,
    "text/html;charset=utf-8"
  );
  return { count: embeddedItems.length, bytes: html.length };
}
