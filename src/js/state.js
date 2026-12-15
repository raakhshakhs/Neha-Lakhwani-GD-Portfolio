export const DEFAULT_SITE_CONFIG = {
  name: "Neha Lakhwani",
  heroTitle: "PORTFOLIO",
  role: "Graphic Designer • Website Designer • UX Specialist • Portfolio Artist",
  roles: [
    "Graphic Designer",
    "Website Designer",
    "UX Specialist",
    "Portfolio Artist"
  ],
  tools: [
    "Adobe Photoshop",
    "Adobe Illustrator",
    "AI Image Generation & Research"
  ],
  nameKicker: "Creative Direction & Experience By",
  nameSubline: "Graphic Designer • Website Designer • UX Specialist • Portfolio Artist",
  stats: [
    { id: "exp", value: "2.5+", label: "Years Experience" },
    { id: "projects", value: "80+", label: "Projects Completed" },
    { id: "clients", value: "100+", label: "Satisfied Clients" }
  ],
  aboutHeading: "Crafting Visual Identity & Human-Centered UX",
  aboutBio:
    "I’m Neha Lakhwani — a multidisciplinary Graphic Designer, Website Designer, UX Specialist, and Portfolio Artist with 2.5+ years of hands-on experience shaping high-converting brand stories, digital interfaces, and luxury product visuals across 80+ projects and 100+ satisfied clients.",
  galleryHeading: "Curated Creative Works",
  gallerySub:
    "Explore categorized graphic designs, A+ brand storytelling, packaging, luxury creatives, and UX visuals. Tap any artwork for high-resolution inspection.",
  categories: [
    "Food & Beverages",
    "Home & Lifestyle",
    "Jewelry & Luxury",
    "Clothing & Apparel",
    "Beauty & Skincare",
    "Kids & Toys"
  ],
  showreelUrl: "./assets/video/showreel.mp4",
  contactHeading: "Let’s Craft Something Unforgettable",
  contactDesc:
    "Available for graphic design, website & UX architecture, A+ brand storytelling, and AI-assisted creative direction.",
  email: "lakhwanin0016@gmail.com",
  phone: "+91 92578 28990",
  driveUrl: "https://drive.google.com/drive/folders/1ZjzlmJvPHI_vThdVjJMUcacnDQbAZOPe",
  footerText: "© 2026 Neha Lakhwani — Graphic Designer, Website Designer & UX Specialist",
  ghOwner: "raakhshakhs",
  ghRepo: "Neha-Lakhwani-GD-Portfolio",
  ghBranch: "main",
  colBg: "#000000",
  colAccent: "#AC58E9",
  colAccentSoft: "#D4A5FF",
  colText: "#FFFFFF",
  displayFont: "'Syne', 'Plus Jakarta Sans', system-ui, sans-serif",
  bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
  fxScroll: true
};

const ITEMS_KEY = "neha_portfolio_items_v2";
const CFG_KEY = "neha_portfolio_cfg_v2";
const GH_CFG_KEY = "neha_portfolio_gh_creds_v2";
const META_KEY = "neha_portfolio_sync_meta_v2";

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
    // Ignore storage quota or private-mode errors
  }
}

export const isAdminStudio =
  window.location.pathname.endsWith("/admin.html") ||
  Boolean(document.getElementById("admin-studio"));

function cloneDefaultConfig() {
  return JSON.parse(JSON.stringify(DEFAULT_SITE_CONFIG));
}

function mergeConfig(base, incoming) {
  const merged = { ...base, ...(incoming || {}) };
  if (Array.isArray(incoming?.roles) && incoming.roles.length) {
    merged.roles = [...incoming.roles];
  }
  if (Array.isArray(incoming?.tools) && incoming.tools.length) {
    merged.tools = [...incoming.tools];
  }
  if (Array.isArray(incoming?.stats) && incoming.stats.length >= 3) {
    merged.stats = incoming.stats.map((s, idx) => ({
      id: s?.id ?? base.stats[idx].id,
      value: s?.value ?? base.stats[idx].value,
      label: s?.label ?? base.stats[idx].label
    }));
  }
  if (Array.isArray(incoming?.categories) && incoming.categories.length) {
    merged.categories = [...incoming.categories];
  }
  if (incoming?.aboutSub && !incoming?.aboutBio) {
    merged.aboutBio = incoming.aboutSub;
  }
  return merged;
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

const initialMeta = loadSyncMeta();
const shouldReadLocalOnLoad = isAdminStudio || initialMeta.hasUnsavedChanges;

function loadInitialConfig() {
  const defaults = cloneDefaultConfig();
  if (!shouldReadLocalOnLoad) return defaults;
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
  if (!shouldReadLocalOnLoad) return [];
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

export const appState = {
  siteConfig: loadInitialConfig(),
  items: loadInitialItems(),
  ghCreds: loadGhCreds(),
  syncMeta: initialMeta,
  activeFilter: "all",
  searchQuery: "",
  visibleLimit: 24,
  remoteLoaded: false
};

export function getEffectiveCategories() {
  const configured = Array.isArray(appState.siteConfig.categories)
    ? appState.siteConfig.categories.map((c) => String(c || "").trim()).filter(Boolean)
    : [];
  const itemCats = [];
  const seenItems = new Set();
  for (const item of appState.items) {
    const cat = String(item?.category || "").trim();
    if (cat && !seenItems.has(cat)) {
      seenItems.add(cat);
      itemCats.push(cat);
    }
  }
  if (!appState.items.length) return configured;

  // Keep configured categories that actually exist in items, plus any extra item categories
  const ordered = configured.filter((c) => seenItems.has(c));
  const seenOrdered = new Set(ordered);
  for (const c of itemCats) {
    if (!seenOrdered.has(c)) {
      seenOrdered.add(c);
      ordered.push(c);
    }
  }
  return ordered.length ? ordered : configured;
}

export function saveAllToLocal(markDirty = true) {
  if (!isAdminStudio) return;
  safeSet(ITEMS_KEY, JSON.stringify(appState.items));
  safeSet(CFG_KEY, JSON.stringify(appState.siteConfig));
  if (markDirty) {
    appState.syncMeta.hasUnsavedChanges = true;
    saveSyncMeta();
  }
}

export function saveGhCreds() {
  if (!isAdminStudio) return;
  safeSet(GH_CFG_KEY, JSON.stringify(appState.ghCreds));
}

export function saveSyncMeta() {
  if (!isAdminStudio) return;
  safeSet(META_KEY, JSON.stringify(appState.syncMeta));
}

export function applyRemotePayload(remoteData, forceOverride = false) {
  if (!remoteData || typeof remoteData !== "object") return false;
  if (!forceOverride && appState.syncMeta.hasUnsavedChanges && appState.items.length > 0) {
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

  if (isAdminStudio) {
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

export function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "";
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

export function formatNameWithItalicLast(name) {
  const clean = String(name || "Neha Lakhwani").trim();
  const parts = clean.split(/\s+/);
  if (parts.length < 2) return escapeHtml(clean);
  const last = parts.pop();
  return `${escapeHtml(parts.join(" "))} <em>${escapeHtml(last)}</em>`;
}

export function applyThemeAndCommonConfig() {
  const cfg = appState.siteConfig;
  const r = document.documentElement.style;

  r.setProperty("--bg-black", cfg.colBg || "#000000");
  r.setProperty("--accent-purple", cfg.colAccent || "#AC58E9");
  r.setProperty("--accent-lavender", cfg.colAccentSoft || "#D4A5FF");
  r.setProperty("--text-white", cfg.colText || "#FFFFFF");
  r.setProperty("--font-display", cfg.displayFont || DEFAULT_SITE_CONFIG.displayFont);
  r.setProperty("--font-sans", cfg.bodyFont || DEFAULT_SITE_CONFIG.bodyFont);

  document.body.classList.toggle("no-scroll-anim", !cfg.fxScroll);

  setText("el-nav-brand", cfg.name || DEFAULT_SITE_CONFIG.name);
  setText("el-footer-text", cfg.footerText || DEFAULT_SITE_CONFIG.footerText);

  if (cfg.contactHeading && cfg.contactHeading !== DEFAULT_SITE_CONFIG.contactHeading) {
    setText("el-contact-heading", cfg.contactHeading);
  }
  if (cfg.contactDesc && cfg.contactDesc !== DEFAULT_SITE_CONFIG.contactDesc) {
    setText("el-contact-desc", cfg.contactDesc);
  }

  const email = cfg.email || DEFAULT_SITE_CONFIG.email;
  const emailLink = document.getElementById("contact-email-link");
  if (emailLink) emailLink.href = `mailto:${email}`;
  setText("el-contact-email-text", email);

  const phone = cfg.phone || DEFAULT_SITE_CONFIG.phone;
  const phoneDigits = phone.replace(/[^+\d]/g, "");
  const phoneLink = document.getElementById("contact-phone-link");
  if (phoneLink) phoneLink.href = `tel:${phoneDigits}`;
  setText("el-contact-phone-text", phone);

  const driveLink = document.getElementById("contact-drive-link");
  if (driveLink && cfg.driveUrl) driveLink.href = cfg.driveUrl;
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const tmp = document.createElement("textarea");
  tmp.value = text;
  tmp.setAttribute("readonly", "");
  tmp.style.position = "fixed";
  tmp.style.opacity = "0";
  document.body.appendChild(tmp);
  tmp.select();
  document.execCommand("copy");
  document.body.removeChild(tmp);
}

export function wireContactCopyButtons() {
  document.getElementById("copy-email-btn")?.addEventListener("click", async () => {
    const email = appState.siteConfig.email || DEFAULT_SITE_CONFIG.email;
    try {
      await copyText(email);
      showToast(`Copied ${email}`);
    } catch {
      showToast(`Email: ${email}`);
    }
  });

  document.getElementById("copy-phone-btn")?.addEventListener("click", async () => {
    const phone = appState.siteConfig.phone || DEFAULT_SITE_CONFIG.phone;
    try {
      await copyText(phone);
      showToast(`Copied ${phone}`);
    } catch {
      showToast(`Phone: ${phone}`);
    }
  });
}

export function showToast(msg) {
  const el = document.getElementById("toast-msg");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(el._toastTimer);
  el._toastTimer = setTimeout(() => el.classList.remove("visible"), 2600);
}
