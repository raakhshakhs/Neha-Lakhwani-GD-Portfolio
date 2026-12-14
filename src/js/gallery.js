import {
  appState,
  getEffectiveCategories,
  escapeHtml
} from "./state.js";
import { refreshVisibilityObserver } from "./viewport-observer.js";

const PAGE_STEP = 24;
let currentFilteredItems = [];
let activeLightboxIdx = -1;
let lightboxInitialized = false;

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "";
}

export function applySiteConfig() {
  const cfg = appState.siteConfig;
  const r = document.documentElement.style;

  r.setProperty("--bg-black", cfg.colBg || "#000000");
  r.setProperty("--accent-purple", cfg.colAccent || "#AC58E9");
  r.setProperty("--accent-lavender", cfg.colAccentSoft || "#D4A5FF");
  r.setProperty("--text-white", cfg.colText || "#FFFFFF");
  r.setProperty("--font-display", cfg.displayFont || "'Syne', 'Space Grotesk', system-ui, sans-serif");
  r.setProperty("--font-sans", cfg.bodyFont || "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif");

  document.body.classList.toggle("no-scroll-anim", !cfg.fxScroll);

  setText("el-nav-brand", cfg.name || "Neha Lakhwani");
  setText("nav-work-count", String(appState.items.length));

  const roles = Array.isArray(cfg.roles) ? cfg.roles : ["Graphic Designer", "UX Specialist"];
  setText("el-role-1", roles[0] || "Graphic Designer");
  setText("el-role-2", roles[1] || "UX Specialist");

  const heroWord = document.getElementById("el-hero-word");
  const heroTitleText = cfg.heroTitle || "PORTFOLIO";
  if (heroWord) {
    heroWord.textContent = heroTitleText;
    heroWord.setAttribute("data-text", heroTitleText);
  }

  const stats = Array.isArray(cfg.stats) ? cfg.stats : [];
  setText("stat-exp-val", stats[0]?.value ?? "2.5+");
  setText("stat-exp-label", stats[0]?.label ?? "Years Experience");
  setText("stat-proj-val", stats[1]?.value ?? "80+");
  setText("stat-proj-label", stats[1]?.label ?? "Projects Completed");
  setText("stat-clients-val", stats[2]?.value ?? "100+");
  setText("stat-clients-label", stats[2]?.label ?? "Satisfied Clients");

  setText("el-name-kicker", cfg.nameKicker || "Visual Identity & Product Experience");
  setText("el-hero-name", cfg.name || "Neha Lakhwani");
  setText("el-name-subline", cfg.nameSubline || "Graphic Designer • UX Specialist");

  setText("el-about-heading", cfg.aboutHeading || "Designing Visual Stories That Convert");
  setText("el-about-sub", cfg.aboutSub || "");

  setText("el-gallery-heading", cfg.galleryHeading || "Selected Portfolio Works");
  setText("el-gallery-sub", cfg.gallerySub || "");

  setText("el-contact-heading", cfg.contactHeading || "Let’s Design Something Memorable Together");
  setText("el-contact-desc", cfg.contactDesc || "");

  const email = cfg.email || "lakhwanin0016@gmail.com";
  const emailLink = document.getElementById("contact-email-link");
  if (emailLink) emailLink.href = `mailto:${email}`;
  setText("el-contact-email-text", email);

  const driveLink = document.getElementById("contact-drive-link");
  if (driveLink && cfg.driveUrl) driveLink.href = cfg.driveUrl;

  setText("el-footer-text", cfg.footerText || "© 2026 Neha Lakhwani — Graphic Designer & UX Specialist");

  renderFilterTabs();
  renderGallery();
}

export function renderFilterTabs() {
  const tabsEl = document.getElementById("filter-tabs");
  if (!tabsEl) return;

  const categories = getEffectiveCategories();
  if (appState.activeFilter !== "all" && !categories.includes(appState.activeFilter)) {
    appState.activeFilter = "all";
  }

  const counts = new Map();
  for (const item of appState.items) {
    const c = String(item?.category || "").trim();
    if (c) counts.set(c, (counts.get(c) || 0) + 1);
  }

  const allActive = appState.activeFilter === "all";
  const tabsHtml = [
    `<button type="button" role="tab" aria-selected="${allActive}" class="filter-tab ${allActive ? "active" : ""}" data-filter="all">All Works (${appState.items.length})</button>`,
    ...categories.map((cat) => {
      const isActive = appState.activeFilter === cat;
      const count = counts.get(cat) || 0;
      return `<button type="button" role="tab" aria-selected="${isActive}" class="filter-tab ${isActive ? "active" : ""}" data-filter="${escapeHtml(cat)}">${escapeHtml(cat)}${count ? ` (${count})` : ""}</button>`;
    })
  ].join("");

  tabsEl.innerHTML = tabsHtml;
}

export function getFilteredItems() {
  const q = appState.searchQuery.trim().toLowerCase();
  return appState.items.filter((item) => {
    const matchCat = appState.activeFilter === "all" || item.category === appState.activeFilter;
    if (!matchCat) return false;
    if (!q) return true;
    const haystack = [
      item.title,
      item.project,
      item.category,
      item.description,
      Array.isArray(item.tags) ? item.tags.join(" ") : ""
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function renderGallery() {
  const gridEl = document.getElementById("portfolio-grid");
  const emptyEl = document.getElementById("gallery-empty");
  const loadMoreWrap = document.getElementById("gallery-load-more-wrap");
  const loadMoreBtn = document.getElementById("load-more-btn");
  const countPill = document.getElementById("gallery-count-pill");
  if (!gridEl) return;

  setText("nav-work-count", String(appState.items.length));

  currentFilteredItems = getFilteredItems();
  const totalFiltered = currentFilteredItems.length;
  const visibleItems = currentFilteredItems.slice(0, appState.visibleLimit);

  if (countPill) {
    if (!appState.remoteLoaded && appState.items.length === 0) {
      countPill.textContent = "Loading works...";
    } else if (visibleItems.length < totalFiltered) {
      countPill.textContent = `Showing ${visibleItems.length} of ${totalFiltered} works`;
    } else {
      countPill.textContent = `${totalFiltered} ${totalFiltered === 1 ? "Work" : "Works"}`;
    }
  }

  if (totalFiltered === 0) {
    gridEl.innerHTML = "";
    if (emptyEl) {
      emptyEl.hidden = !(appState.remoteLoaded || appState.searchQuery.trim() || appState.activeFilter !== "all");
    }
    if (loadMoreWrap) loadMoreWrap.hidden = true;
    refreshVisibilityObserver();
    return;
  }

  if (emptyEl) emptyEl.hidden = true;

  gridEl.innerHTML = visibleItems
    .map((item, idx) => {
      const isWide = Boolean(item.wide) && appState.activeFilter === "all" && !appState.searchQuery.trim();
      const title = item.title || "Untitled Work";
      const category = item.category || "Portfolio";
      const desc = item.description || category;
      return `
        <button
          type="button"
          class="work-card ${isWide ? "is-wide" : ""}"
          data-vis-anim="card"
          data-item-id="${escapeHtml(item.id)}"
          data-filtered-idx="${idx}"
          aria-label="Inspect ${escapeHtml(title)} in lightbox"
        >
          <div class="work-card-media">
            <img
              src="${escapeHtml(item.image)}"
              alt="${escapeHtml(title)}"
              loading="lazy"
              decoding="async"
            />
            <div class="work-card-sheen"></div>
            <span class="work-card-badge">${escapeHtml(category)}</span>
            <span class="work-card-zoom-hint" aria-hidden="true">&#8599;</span>
          </div>
          <div class="work-card-body">
            <h3 class="work-card-title">${escapeHtml(title)}</h3>
            <p class="work-card-desc">${escapeHtml(desc)}</p>
          </div>
        </button>`;
    })
    .join("");

  if (loadMoreWrap && loadMoreBtn) {
    const remaining = totalFiltered - visibleItems.length;
    loadMoreWrap.hidden = remaining <= 0;
    if (remaining > 0) {
      loadMoreBtn.textContent = `Load More Projects (${remaining} remaining)`;
    }
  }

  refreshVisibilityObserver();
}

export function loadMoreGalleryItems() {
  appState.visibleLimit += PAGE_STEP;
  renderGallery();
}

function renderLightboxItem() {
  if (activeLightboxIdx < 0 || activeLightboxIdx >= currentFilteredItems.length) return;
  const item = currentFilteredItems[activeLightboxIdx];
  const mediaWrap = document.getElementById("lightbox-media-wrap");
  if (mediaWrap) mediaWrap.classList.remove("is-zoomed");

  const zoomBtn = document.getElementById("lightbox-zoom-btn");
  if (zoomBtn) zoomBtn.textContent = "🔍 Zoom";

  const imgEl = document.getElementById("lightbox-img");
  if (imgEl) {
    imgEl.src = item.image || "";
    imgEl.alt = item.title || "Portfolio artwork";
  }

  setText("lightbox-category", item.category || "Portfolio");
  setText("lightbox-counter", `${activeLightboxIdx + 1} / ${currentFilteredItems.length}`);
  setText("lightbox-title", item.title || "Untitled Work");
  setText("lightbox-desc", item.description || "");
}

export function openLightbox(filteredIdx) {
  if (!currentFilteredItems.length) return;
  activeLightboxIdx = Math.max(0, Math.min(filteredIdx, currentFilteredItems.length - 1));
  renderLightboxItem();

  const backdrop = document.getElementById("lightbox-backdrop");
  if (backdrop) {
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
  }
}

export function closeLightbox() {
  const backdrop = document.getElementById("lightbox-backdrop");
  if (!backdrop || !backdrop.classList.contains("open")) return;
  backdrop.classList.remove("open");
  backdrop.setAttribute("aria-hidden", "true");
  const mediaWrap = document.getElementById("lightbox-media-wrap");
  if (mediaWrap) mediaWrap.classList.remove("is-zoomed");
  activeLightboxIdx = -1;
}

function stepLightbox(delta) {
  if (!currentFilteredItems.length) return;
  activeLightboxIdx =
    (activeLightboxIdx + delta + currentFilteredItems.length) % currentFilteredItems.length;
  renderLightboxItem();
}

function toggleLightboxZoom() {
  const mediaWrap = document.getElementById("lightbox-media-wrap");
  const zoomBtn = document.getElementById("lightbox-zoom-btn");
  if (!mediaWrap) return;
  const zoomed = mediaWrap.classList.toggle("is-zoomed");
  if (zoomBtn) zoomBtn.textContent = zoomed ? "🔍 Reset" : "🔍 Zoom";
}

export function initLightbox() {
  if (lightboxInitialized) return;
  lightboxInitialized = true;

  document.getElementById("portfolio-grid")?.addEventListener("click", (e) => {
    const card = e.target.closest(".work-card");
    if (!card) return;
    const idx = Number(card.dataset.filteredIdx);
    if (Number.isFinite(idx)) openLightbox(idx);
  });

  document.getElementById("lightbox-close-btn")?.addEventListener("click", closeLightbox);
  document.getElementById("lightbox-prev-btn")?.addEventListener("click", () => stepLightbox(-1));
  document.getElementById("lightbox-next-btn")?.addEventListener("click", () => stepLightbox(1));
  document.getElementById("lightbox-zoom-btn")?.addEventListener("click", toggleLightboxZoom);
  document.getElementById("lightbox-img")?.addEventListener("click", toggleLightboxZoom);

  document.getElementById("lightbox-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "lightbox-backdrop") closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    const backdrop = document.getElementById("lightbox-backdrop");
    if (!backdrop || !backdrop.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowLeft") stepLightbox(-1);
    else if (e.key === "ArrowRight") stepLightbox(1);
  });
}
