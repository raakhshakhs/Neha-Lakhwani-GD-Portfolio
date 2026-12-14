import "../css/tokens.css";
import "../css/base.css";
import "../css/hero-stage.css";
import "../css/gallery.css";
import "../css/contact.css";

import {
  appState,
  hasAdminParam,
  isEffectiveViewOnly,
  fetchInitialRemotePortfolio,
  showToast
} from "./state.js";
import {
  applySiteConfig,
  renderFilterTabs,
  renderGallery,
  loadMoreGalleryItems,
  initLightbox
} from "./gallery.js";
import { initViewportObserver, refreshVisibilityObserver } from "./viewport-observer.js";
import { initScrollChoreography, refreshScrollChoreography } from "./scroll-choreography.js";

if (isEffectiveViewOnly) {
  document.body.classList.add("view-only-mode");
}

let adminModulePromise = null;

async function ensureAndOpenAdmin() {
  if (!adminModulePromise) {
    adminModulePromise = import("./admin.js").then((mod) => {
      mod.initAdminDashboard();
      return mod;
    });
  }
  const adminMod = await adminModulePromise;
  adminMod.openAdminDashboard();
}

function wirePublicEvents() {
  document.getElementById("filter-tabs")?.addEventListener("click", (e) => {
    const tab = e.target.closest(".filter-tab");
    if (!tab) return;
    appState.activeFilter = tab.dataset.filter || "all";
    appState.visibleLimit = 24;
    renderFilterTabs();
    renderGallery();
  });

  document.getElementById("portfolio-search")?.addEventListener("input", (e) => {
    appState.searchQuery = e.target.value || "";
    appState.visibleLimit = 24;
    renderGallery();
  });

  document.getElementById("load-more-btn")?.addEventListener("click", () => {
    loadMoreGalleryItems();
  });

  document.getElementById("copy-email-btn")?.addEventListener("click", async () => {
    const email = appState.siteConfig.email || "lakhwanin0016@gmail.com";
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(email);
      } else {
        const tmp = document.createElement("textarea");
        tmp.value = email;
        tmp.setAttribute("readonly", "");
        tmp.style.position = "fixed";
        tmp.style.opacity = "0";
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        document.body.removeChild(tmp);
      }
      showToast(`Copied ${email} to clipboard`);
    } catch {
      showToast(`Email: ${email}`);
    }
  });

  ["open-admin-btn", "footer-admin-btn"].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", () => {
      ensureAndOpenAdmin();
    });
  });
}

async function bootstrap() {
  wirePublicEvents();
  applySiteConfig();
  initLightbox();
  initViewportObserver();
  initScrollChoreography();

  // Re-measure scroll lockup center once webfonts settle
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      refreshScrollChoreography();
    });
  }

  // Fetch portfolio-data.json (from public/ or GitHub Pages)
  const updated = await fetchInitialRemotePortfolio();
  if (updated) {
    applySiteConfig();
    refreshScrollChoreography();
    refreshVisibilityObserver();
  } else {
    appState.remoteLoaded = true;
    renderGallery();
  }

  // Auto-open Admin Dashboard when visited via ?admin=1, #admin, or admin.html
  if (hasAdminParam) {
    await ensureAndOpenAdmin();
  }
}

bootstrap();
