import "../css/tokens.css";
import "../css/typography.css";
import "../css/glass.css";
import "../css/base.css";
import "../css/home-cinema.css";

import {
  appState,
  DEFAULT_SITE_CONFIG,
  getEffectiveCategories,
  fetchInitialRemotePortfolio,
  applyThemeAndCommonConfig,
  wireContactCopyButtons,
  formatNameWithItalicLast,
  setText,
  escapeHtml
} from "./state.js";
import { syncHeroWordLetters, initHeroIntro } from "./hero-intro.js";
import { initViewportObserver, refreshVisibilityObserver } from "./viewport-observer.js";
import { initScrollChoreography, refreshScrollChoreography } from "./scroll-choreography.js";

function pickFeaturedReelItems(items, categories, maxCount = 12) {
  if (!items.length) return [];
  const buckets = new Map();
  for (const cat of categories) buckets.set(cat, []);
  for (const item of items) {
    const cat = item.category || "Other";
    if (!buckets.has(cat)) buckets.set(cat, []);
    buckets.get(cat).push(item);
  }

  // Sort each bucket so featured/wide items come first
  for (const list of buckets.values()) {
    list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  const picked = [];
  const usedIds = new Set();
  let round = 0;
  while (picked.length < maxCount) {
    let addedInRound = false;
    for (const list of buckets.values()) {
      if (round < list.length) {
        const candidate = list[round];
        if (!usedIds.has(candidate.id)) {
          usedIds.add(candidate.id);
          picked.push(candidate);
          addedInRound = true;
          if (picked.length >= maxCount) break;
        }
      }
    }
    if (!addedInRound) break;
    round++;
  }
  return picked;
}

function renderHorizontalReel(categories) {
  const trackEl = document.getElementById("horizontal-track");
  if (!trackEl) return;

  const reelItems = pickFeaturedReelItems(appState.items, categories, 12);
  if (!reelItems.length) {
    trackEl.innerHTML = "";
    return;
  }

  trackEl.innerHTML = reelItems
    .map((item) => {
      const cat = item.category || "Portfolio";
      const imgSrc = item.thumb || item.image || "";
      const title = item.title || "Portfolio Artwork";
      const desc = item.description || cat;
      const href = `./work.html?category=${encodeURIComponent(cat)}`;
      return `
        <a href="${href}" class="h-reel-card">
          <div class="h-reel-media">
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(title)}" loading="lazy" decoding="async" />
            <span class="h-reel-badge">${escapeHtml(cat)}</span>
          </div>
          <div class="h-reel-body">
            <h3>${escapeHtml(title)}</h3>
            <p>${escapeHtml(desc)}</p>
          </div>
        </a>`;
    })
    .join("");
}

function renderCategoryPortals(categories) {
  const gridEl = document.getElementById("home-portals-grid");
  if (!gridEl) return;

  const counts = new Map();
  const sampleProject = new Map();
  for (const item of appState.items) {
    const cat = item.category || "";
    if (!cat) continue;
    counts.set(cat, (counts.get(cat) || 0) + 1);
    if (!sampleProject.has(cat)) {
      sampleProject.set(cat, item.project || item.title || "");
    }
  }

  gridEl.innerHTML = categories
    .map((cat) => {
      const count = counts.get(cat) || 0;
      const sample = sampleProject.get(cat);
      const desc = sample
        ? `Featuring ${sample} and ${Math.max(0, count - 1)} more curated visuals.`
        : `Explore curated ${cat} designs and brand storytelling.`;
      const href = `./work.html?category=${encodeURIComponent(cat)}`;
      return `
        <a href="${href}" class="glow-box portal-card" data-vis-anim="card">
          <div>
            <div class="portal-top" style="margin-bottom:14px;">
              <span class="portal-count">${count} ${count === 1 ? "Work" : "Works"}</span>
              <span aria-hidden="true" style="color:var(--accent-lavender);font-size:16px;">&#8599;</span>
            </div>
            <h3>${escapeHtml(cat)}</h3>
            <p style="margin-top:8px;">${escapeHtml(desc)}</p>
          </div>
          <span class="portal-cta">Open Collection &rarr;</span>
        </a>`;
    })
    .join("");
}

function hydrateHomePage() {
  const cfg = appState.siteConfig;
  applyThemeAndCommonConfig();

  const roles = Array.isArray(cfg.roles) && cfg.roles.length
    ? cfg.roles
    : DEFAULT_SITE_CONFIG.roles;
  setText("el-hero-roles", roles.join(" • "));

  syncHeroWordLetters(cfg.heroTitle || "PORTFOLIO");

  const stats = Array.isArray(cfg.stats) ? cfg.stats : DEFAULT_SITE_CONFIG.stats;
  setText("stat-exp-val", stats[0]?.value ?? "2.5+");
  setText("stat-exp-label", stats[0]?.label ?? "Years Experience");
  setText("stat-proj-val", stats[1]?.value ?? "80+");
  setText("stat-proj-label", stats[1]?.label ?? "Projects Completed");
  setText("stat-clients-val", stats[2]?.value ?? "100+");
  setText("stat-clients-label", stats[2]?.label ?? "Satisfied Clients");

  const toolsEl = document.getElementById("el-craft-tools");
  const tools = Array.isArray(cfg.tools) && cfg.tools.length
    ? cfg.tools
    : DEFAULT_SITE_CONFIG.tools;
  if (toolsEl && tools.length) {
    toolsEl.innerHTML = tools
      .map((t) => `<span class="glass-pill">${escapeHtml(t)}</span>`)
      .join("");
  }

  setText("el-name-kicker", cfg.nameKicker || DEFAULT_SITE_CONFIG.nameKicker);
  const heroNameEl = document.getElementById("el-hero-name");
  if (heroNameEl) {
    heroNameEl.innerHTML = formatNameWithItalicLast(cfg.name || DEFAULT_SITE_CONFIG.name);
  }
  setText("el-name-subline", cfg.nameSubline || roles.join(" • "));

  const videoEl = document.getElementById("home-teaser-video");
  if (videoEl && cfg.showreelUrl && videoEl.getAttribute("src") !== cfg.showreelUrl) {
    videoEl.setAttribute("src", cfg.showreelUrl);
  }

  const categories = getEffectiveCategories();
  renderHorizontalReel(categories);
  renderCategoryPortals(categories);
}

async function bootstrap() {
  wireContactCopyButtons();
  hydrateHomePage();
  initHeroIntro();
  initViewportObserver();
  initScrollChoreography();

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      refreshScrollChoreography();
    });
  }

  const updated = await fetchInitialRemotePortfolio();
  if (updated) {
    hydrateHomePage();
    refreshScrollChoreography();
    refreshVisibilityObserver();
  } else {
    appState.remoteLoaded = true;
  }
}

bootstrap();
