export const DEFAULT_SITE_CONFIG = {
  name: "Neha Lakhwani",
  heroTitle: "PORTFOLIO",
  role: "Graphic Designer & UX Specialist",
  roles: ["Graphic Designer", "UX Specialist"],
  nameKicker: "Visual Identity & Product Experience",
  nameSubline: "Graphic Designer • UX Specialist",
  stats: [
    { value: "2.5+", label: "Years Experience" },
    { value: "80+", label: "Projects Completed" },
    { value: "100+", label: "Satisfied Clients" }
  ],
  aboutHeading: "Designing Visual Stories That Convert",
  aboutSub:
    "Combining 2.5+ years of visual storytelling, A+ ecommerce brand architecture, and human-centered UX craft across 80+ projects and 100+ satisfied clients.",
  galleryHeading: "Selected Portfolio Works",
  gallerySub:
    "Filter by discipline or tap any creative piece to inspect in high-resolution lightbox view.",
  categories: [
    "A+ Brand Stories & Lifestyle",
    "Packaging & Food Creatives",
    "Jewelry & Luxury Visuals",
    "Fashion & Accessories",
    "Beauty & Skincare"
  ],
  contactHeading: "Let’s Design Something Memorable Together",
  contactDesc:
    "Available for graphic design, A+ brand store visuals, and UX consulting. Reach out directly via email or explore the complete raw archive on Google Drive.",
  email: "lakhwanin0016@gmail.com",
  driveUrl: "https://drive.google.com/drive/folders/1ZjzlmJvPHI_vThdVjJMUcacnDQbAZOPe",
  footerText: "© 2026 Neha Lakhwani — Graphic Designer & UX Specialist",
  ghOwner: "divyanshmishint-wq",
  ghRepo: "Neha-Lakhwani-Portfolio",
  ghBranch: "main",
  colBg: "#000000",
  colAccent: "#AC58E9",
  colAccentSoft: "#D4A5FF",
  colText: "#FFFFFF",
  displayFont: "'Syne', 'Space Grotesk', system-ui, sans-serif",
  bodyFont: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
  fxScroll: true
};

const ITEMS_KEY = "neha_portfolio_items_v1";
const CFG_KEY = "neha_portfolio_cfg_v1";
const GH_CFG_KEY = "neha_portfolio_gh_creds_v1";
const META_KEY = "neha_portfolio_sync_meta_v1";

export function safeGet(key) {
  try {
    return window.localStorage ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeSet(key, value) {
  try {
    if (window.localStorage) window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode errors cleanly
  }
}

const params = new URLSearchParams(window.location.search || "");
export const hasAdminParam =
  params.has("admin") ||
  (window.location.hash || "").toLowerCase().includes("admin") ||
  window.location.pathname.endsWith("/admin.html");
export const isHttpHosted =
  window.location.protocol === "http:" || window.location.protocol === "https:";
export const isEffectiveViewOnly = isHttpHosted && !hasAdminParam;

let adminUnlocked = !isEffectiveViewOnly;

export function unlockAdminPersistence() {
  adminUnlocked = true;
}

function cloneDefaultConfig() {
  return JSON.parse(JSON.stringify(DEFAULT_SITE_CONFIG));
}

function mergeConfig(base, incoming) {
  const merged = { ...base, ...(incoming || {}) };
  if (Array.isArray(incoming?.roles) && incoming.roles.length >= 2) {
    merged.roles = [...incoming.roles];
  } else if (incoming?.role1 || incoming?.role2) {
    merged.roles = [incoming.role1 || base.roles[0], incoming.role2 || base.roles[1]];
  } else if (incoming?.role && !incoming?.roles) {
    const parts = String(incoming.role)
      .split(/&|•|\|/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 2) merged.roles = [parts[0], parts[1]];
  }
  if (Array.isArray(incoming?.stats) && incoming.stats.length >= 3) {
    merged.stats = incoming.stats.map((s, idx) => ({
      value: s?.value ?? base.stats[idx].value,
      label: s?.label ?? base.stats[idx].label
    }));
  }
  if (Array.isArray(incoming?.categories) && incoming.categories.length) {
    merged.categories = [...incoming.categories];
  }
  return merged;
}

function loadInitialConfig() {
  const defaults = cloneDefaultConfig();
  if (isEffectiveViewOnly) return defaults;
  const raw = safeGet(CFG_KEY);
  if (raw) {
    try {
      return mergeConfig(defaults, JSON.parse(raw));
    } catch {
      return defaults;
    }
  }
  return defaults;
}

function loadInitialItems() {
  if (isEffectiveViewOnly) return [];
  const raw = safeGet(ITEMS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return [];
    }
  }
  return [];
}

function loadGhCreds() {
  const defaults = {
    owner: DEFAULT_SITE_CONFIG.ghOwner,
    repo: DEFAULT_SITE_CONFIG.ghRepo,
    branch: DEFAULT_SITE_CONFIG.ghBranch,
    token: ""
  };
  const raw = safeGet(GH_CFG_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      return {
        owner: parsed.owner || defaults.owner,
        repo: parsed.repo || defaults.repo,
        branch: parsed.branch || defaults.branch,
        token: parsed.token || ""
      };
    } catch {
      return defaults;
    }
  }
  return defaults;
}

function loadSyncMeta() {
  const raw = safeGet(META_KEY);
  if (raw) {
    try {
      return { loadedRemoteUpdatedAt: "", hasUnsavedChanges: false, ...JSON.parse(raw) };
    } catch {
      return { loadedRemoteUpdatedAt: "", hasUnsavedChanges: false };
    }
  }
  return { loadedRemoteUpdatedAt: "", hasUnsavedChanges: false };
}

export const appState = {
  siteConfig: loadInitialConfig(),
  items: loadInitialItems(),
  ghCreds: loadGhCreds(),
  syncMeta: loadSyncMeta(),
  activeFilter: "all",
  searchQuery: "",
  visibleLimit: 24,
  remoteLoaded: false
};

export function getEffectiveCategories() {
  const configured = Array.isArray(appState.siteConfig.categories)
    ? appState.siteConfig.categories.map((c) => String(c || "").trim()).filter(Boolean)
    : [];
  const seen = new Set(configured);
  for (const item of appState.items) {
    const cat = String(item?.category || "").trim();
    if (cat && !seen.has(cat)) {
      seen.add(cat);
      configured.push(cat);
    }
  }
  return configured;
}

export function saveAllToLocal(markDirty = true) {
  if (!adminUnlocked) return;
  safeSet(ITEMS_KEY, JSON.stringify(appState.items));
  safeSet(CFG_KEY, JSON.stringify(appState.siteConfig));
  if (markDirty) {
    appState.syncMeta.hasUnsavedChanges = true;
    saveSyncMeta();
  }
}

export function saveGhCreds() {
  if (!adminUnlocked) return;
  safeSet(GH_CFG_KEY, JSON.stringify(appState.ghCreds));
}

export function saveSyncMeta() {
  if (!adminUnlocked) return;
  safeSet(META_KEY, JSON.stringify(appState.syncMeta));
}

export function applyRemotePayload(remoteData, forceOverride = false) {
  if (!remoteData || typeof remoteData !== "object") return false;
  if (!forceOverride && !isEffectiveViewOnly && appState.syncMeta.hasUnsavedChanges && appState.items.length > 0) {
    return false;
  }

  if (remoteData.siteConfig) {
    appState.siteConfig = mergeConfig(cloneDefaultConfig(), remoteData.siteConfig);
    if (!appState.ghCreds.owner && appState.siteConfig.ghOwner) {
      appState.ghCreds.owner = appState.siteConfig.ghOwner;
    }
    if (!appState.ghCreds.repo && appState.siteConfig.ghRepo) {
      appState.ghCreds.repo = appState.siteConfig.ghRepo;
    }
    if (!appState.ghCreds.branch && appState.siteConfig.ghBranch) {
      appState.ghCreds.branch = appState.siteConfig.ghBranch;
    }
  }

  const incomingItems = Array.isArray(remoteData.items)
    ? remoteData.items
    : Array.isArray(remoteData.projects)
      ? remoteData.projects
      : null;

  if (incomingItems) {
    appState.items = incomingItems;
  }

  appState.syncMeta.loadedRemoteUpdatedAt = remoteData.updatedAt || "";
  appState.syncMeta.hasUnsavedChanges = false;
  appState.remoteLoaded = true;

  if (adminUnlocked) {
    saveAllToLocal(false);
    saveSyncMeta();
  }
  return true;
}

export async function fetchInitialRemotePortfolio() {
  try {
    const resp = await fetch(`./portfolio-data.json?t=${Date.now()}`, { cache: "no-store" });
    if (!resp.ok) return false;
    const remote = await resp.json();
    return applyRemotePayload(remote, false);
  } catch {
    return false;
  }
}

export function showToast(msg) {
  const el = document.getElementById("toast-msg");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(el._toastTimer);
  el._toastTimer = setTimeout(() => el.classList.remove("visible"), 2600);
}

export function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}
