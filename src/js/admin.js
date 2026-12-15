import "../css/tokens.css";
import "../css/typography.css";
import "../css/glass.css";
import "../css/base.css";
import "../css/admin.css";

import {
  appState,
  DEFAULT_SITE_CONFIG,
  getEffectiveCategories,
  fetchInitialRemotePortfolio,
  saveAllToLocal,
  saveGhCreds,
  showToast,
  escapeHtml
} from "./state.js";
import {
  buildPortfolioDataPayload,
  triggerDownloadFile,
  testGhConnection,
  pullLatestFromGitHub,
  pushPortfolioToGitHub
} from "./github-sync.js";
import { exportSingleFileViewOnlyHtml } from "./view-only-exporter.js";

let pendingNewThumbData = "";
let pendingNewFullData = "";
let pendingNewDims = { w: 1200, h: 900 };
let pendingRowItemId = null;

function getRequiredDimensions(isWide) {
  return isWide
    ? { w: 1600, h: 900, label: "1600 × 900 px (Featured Wide 16:9)" }
    : { w: 1200, h: 900, label: "1200 × 900 px (Standard 4:3)" };
}

function resizeCanvasDataUrl(img, maxDim, preferPng) {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Prefer WebP for ultra-light weight, fallback to JPEG/PNG
  const mime = preferPng ? "image/png" : "image/webp";
  let dataUrl = canvas.toDataURL(mime, 0.8);
  if (!dataUrl.startsWith("data:image/webp") && !preferPng) {
    dataUrl = canvas.toDataURL("image/jpeg", 0.84);
  }
  return { dataUrl, w: canvas.width, h: canvas.height };
}

function processUploadedImage(file, maxW, maxH) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (file.type === "image/svg+xml") {
        resolve({
          thumbUrl: reader.result,
          fullUrl: reader.result,
          origW: maxW,
          origH: maxH,
          outW: maxW,
          outH: maxH
        });
        return;
      }
      const img = new Image();
      img.onload = () => {
        const preferPng = file.type === "image/png";
        const full = resizeCanvasDataUrl(img, Math.max(maxW, maxH), preferPng);
        const thumb = resizeCanvasDataUrl(img, 560, false);
        resolve({
          thumbUrl: thumb.dataUrl,
          fullUrl: full.dataUrl,
          origW: img.width,
          origH: img.height,
          outW: full.w,
          outH: full.h
        });
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function setInputValue(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val ?? "";
}

function getInputValue(id) {
  const el = document.getElementById(id);
  return el ? el.value : "";
}

function setSelectWithFallback(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  const hasOption = Array.from(el.options).some((opt) => opt.value === val);
  el.value = hasOption ? val : el.options[0]?.value || "";
}

function updateGhStatusPill() {
  const pill = document.getElementById("gh-status-pill");
  if (!pill) return;
  const { owner, repo, branch, token } = appState.ghCreds;
  if (owner && repo && token) {
    pill.textContent = `Connected: ${owner}/${repo} (${branch || "main"})`;
    pill.style.borderColor = "rgba(54, 211, 153, 0.55)";
    pill.style.color = "#a7f3d0";
  } else if (owner && repo) {
    pill.textContent = `${owner}/${repo} — Add Token`;
    pill.style.borderColor = "rgba(212, 165, 255, 0.45)";
    pill.style.color = "#D4A5FF";
  } else {
    pill.textContent = "Not Connected";
    pill.style.borderColor = "rgba(245, 158, 11, 0.45)";
    pill.style.color = "#fcd34d";
  }
}

function showGhLog(msg, color = "#d1d5db") {
  const box = document.getElementById("gh-log-box");
  if (!box) return;
  box.style.display = "block";
  box.style.color = color;
  box.textContent = msg;
}

function syncCategorySelectOptions() {
  const cats = getEffectiveCategories();
  const catSel = document.getElementById("new-item-category");
  if (catSel) {
    const prev = catSel.value;
    catSel.innerHTML = cats
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join("");
    if (cats.includes(prev)) catSel.value = prev;
  }
}

function populateAdminInputs() {
  const cfg = appState.siteConfig;
  syncCategorySelectOptions();

  setInputValue("cfg-name", cfg.name || DEFAULT_SITE_CONFIG.name);
  setInputValue("cfg-hero-title", cfg.heroTitle || DEFAULT_SITE_CONFIG.heroTitle);
  setInputValue(
    "cfg-roles",
    (Array.isArray(cfg.roles) ? cfg.roles : DEFAULT_SITE_CONFIG.roles).join(", ")
  );
  setInputValue(
    "cfg-tools",
    (Array.isArray(cfg.tools) ? cfg.tools : DEFAULT_SITE_CONFIG.tools).join(", ")
  );
  setInputValue("cfg-name-kicker", cfg.nameKicker || DEFAULT_SITE_CONFIG.nameKicker);
  setInputValue("cfg-name-subline", cfg.nameSubline || DEFAULT_SITE_CONFIG.nameSubline);

  const stats = Array.isArray(cfg.stats) ? cfg.stats : DEFAULT_SITE_CONFIG.stats;
  setInputValue("cfg-stat-exp-val", stats[0]?.value ?? "2.5+");
  setInputValue("cfg-stat-exp-label", stats[0]?.label ?? "Years Experience");
  setInputValue("cfg-stat-proj-val", stats[1]?.value ?? "80+");
  setInputValue("cfg-stat-proj-label", stats[1]?.label ?? "Projects Completed");
  setInputValue("cfg-stat-clients-val", stats[2]?.value ?? "100+");
  setInputValue("cfg-stat-clients-label", stats[2]?.label ?? "Satisfied Clients");

  setInputValue("cfg-about-heading", cfg.aboutHeading || DEFAULT_SITE_CONFIG.aboutHeading);
  setInputValue("cfg-about-bio", cfg.aboutBio || DEFAULT_SITE_CONFIG.aboutBio);
  setInputValue("cfg-gallery-heading", cfg.galleryHeading || DEFAULT_SITE_CONFIG.galleryHeading);
  setInputValue("cfg-gallery-sub", cfg.gallerySub || DEFAULT_SITE_CONFIG.gallerySub);
  setInputValue("cfg-categories", getEffectiveCategories().join(", "));
  setInputValue("cfg-showreel-url", cfg.showreelUrl || DEFAULT_SITE_CONFIG.showreelUrl);

  setInputValue("cfg-contact-heading", cfg.contactHeading || DEFAULT_SITE_CONFIG.contactHeading);
  setInputValue("cfg-contact-desc", cfg.contactDesc || DEFAULT_SITE_CONFIG.contactDesc);
  setInputValue("cfg-email", cfg.email || DEFAULT_SITE_CONFIG.email);
  setInputValue("cfg-phone", cfg.phone || DEFAULT_SITE_CONFIG.phone);
  setInputValue("cfg-drive-url", cfg.driveUrl || DEFAULT_SITE_CONFIG.driveUrl);
  setInputValue("cfg-footer-text", cfg.footerText || DEFAULT_SITE_CONFIG.footerText);

  setInputValue("cfg-col-bg", cfg.colBg || "#000000");
  setInputValue("cfg-col-accent", cfg.colAccent || "#AC58E9");
  setInputValue("cfg-col-accent-soft", cfg.colAccentSoft || "#D4A5FF");
  setInputValue("cfg-col-text", cfg.colText || "#FFFFFF");

  setSelectWithFallback("cfg-display-font", cfg.displayFont || DEFAULT_SITE_CONFIG.displayFont);
  setSelectWithFallback("cfg-body-font", cfg.bodyFont || DEFAULT_SITE_CONFIG.bodyFont);

  const fxCheckbox = document.getElementById("cfg-fx-scroll");
  if (fxCheckbox) fxCheckbox.checked = Boolean(cfg.fxScroll);

  setInputValue("gh-owner", appState.ghCreds.owner || DEFAULT_SITE_CONFIG.ghOwner);
  setInputValue("gh-repo", appState.ghCreds.repo || DEFAULT_SITE_CONFIG.ghRepo);
  setInputValue("gh-branch", appState.ghCreds.branch || DEFAULT_SITE_CONFIG.ghBranch);
  setInputValue("gh-token", appState.ghCreds.token || "");
  updateGhStatusPill();
}

function collectAdminConfigFromInputs() {
  const cfg = appState.siteConfig;
  cfg.name = getInputValue("cfg-name").trim() || DEFAULT_SITE_CONFIG.name;
  cfg.heroTitle = getInputValue("cfg-hero-title").trim() || DEFAULT_SITE_CONFIG.heroTitle;

  const parsedRoles = getInputValue("cfg-roles")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parsedRoles.length) {
    cfg.roles = parsedRoles;
    cfg.role = parsedRoles.join(" • ");
  }

  const parsedTools = getInputValue("cfg-tools")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parsedTools.length) cfg.tools = parsedTools;

  cfg.nameKicker = getInputValue("cfg-name-kicker").trim();
  cfg.nameSubline = getInputValue("cfg-name-subline").trim();

  cfg.stats = [
    {
      id: "exp",
      value: getInputValue("cfg-stat-exp-val").trim() || "2.5+",
      label: getInputValue("cfg-stat-exp-label").trim() || "Years Experience"
    },
    {
      id: "projects",
      value: getInputValue("cfg-stat-proj-val").trim() || "80+",
      label: getInputValue("cfg-stat-proj-label").trim() || "Projects Completed"
    },
    {
      id: "clients",
      value: getInputValue("cfg-stat-clients-val").trim() || "100+",
      label: getInputValue("cfg-stat-clients-label").trim() || "Satisfied Clients"
    }
  ];

  cfg.aboutHeading = getInputValue("cfg-about-heading").trim();
  cfg.aboutBio = getInputValue("cfg-about-bio").trim();
  cfg.galleryHeading = getInputValue("cfg-gallery-heading").trim();
  cfg.gallerySub = getInputValue("cfg-gallery-sub").trim();

  const parsedCats = getInputValue("cfg-categories")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parsedCats.length) cfg.categories = parsedCats;

  cfg.showreelUrl = getInputValue("cfg-showreel-url").trim() || DEFAULT_SITE_CONFIG.showreelUrl;
  cfg.contactHeading = getInputValue("cfg-contact-heading").trim();
  cfg.contactDesc = getInputValue("cfg-contact-desc").trim();
  cfg.email = getInputValue("cfg-email").trim() || DEFAULT_SITE_CONFIG.email;
  cfg.phone = getInputValue("cfg-phone").trim() || DEFAULT_SITE_CONFIG.phone;
  cfg.driveUrl = getInputValue("cfg-drive-url").trim() || DEFAULT_SITE_CONFIG.driveUrl;
  cfg.footerText = getInputValue("cfg-footer-text").trim();

  cfg.colBg = getInputValue("cfg-col-bg") || "#000000";
  cfg.colAccent = getInputValue("cfg-col-accent") || "#AC58E9";
  cfg.colAccentSoft = getInputValue("cfg-col-accent-soft") || "#D4A5FF";
  cfg.colText = getInputValue("cfg-col-text") || "#FFFFFF";
  cfg.displayFont = getInputValue("cfg-display-font") || DEFAULT_SITE_CONFIG.displayFont;
  cfg.bodyFont = getInputValue("cfg-body-font") || DEFAULT_SITE_CONFIG.bodyFont;

  const fxCheckbox = document.getElementById("cfg-fx-scroll");
  cfg.fxScroll = fxCheckbox ? fxCheckbox.checked : true;

  syncCategorySelectOptions();
}

function collectGhInputs() {
  appState.ghCreds.owner = getInputValue("gh-owner").trim() || DEFAULT_SITE_CONFIG.ghOwner;
  appState.ghCreds.repo = getInputValue("gh-repo").trim() || DEFAULT_SITE_CONFIG.ghRepo;
  appState.ghCreds.branch = getInputValue("gh-branch").trim() || "main";
  appState.ghCreds.token = getInputValue("gh-token").trim();
  saveGhCreds();
  updateGhStatusPill();
}

function renderAdminItemList() {
  const listEl = document.getElementById("admin-item-list");
  const countEl = document.getElementById("admin-item-count");
  if (!listEl) return;

  if (countEl) countEl.textContent = String(appState.items.length);

  const filterText = (getInputValue("admin-item-filter") || "").trim().toLowerCase();
  const cats = getEffectiveCategories();

  const indexedItems = appState.items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      if (!filterText) return true;
      return (
        String(item.title || "").toLowerCase().includes(filterText) ||
        String(item.project || "").toLowerCase().includes(filterText) ||
        String(item.category || "").toLowerCase().includes(filterText) ||
        String(item.description || "").toLowerCase().includes(filterText)
      );
    });

  if (!indexedItems.length) {
    listEl.innerHTML = `<div style="padding:20px; text-align:center; color:var(--text-muted); font-size:13px;">No portfolio items match your filter.</div>`;
    return;
  }

  listEl.innerHTML = indexedItems
    .map(({ item, idx }) => {
      const catOpts = cats
        .map(
          (c) =>
            `<option value="${escapeHtml(c)}" ${item.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`
        )
        .join("");
      const thumbSrc = item.thumb || item.image || "";
      const thumb = thumbSrc
        ? `<img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
        : `<span>No Image</span>`;
      const dimsLabel = item.width && item.height ? `${item.width}×${item.height} px` : "Auto";

      return `
        <div class="manage-row" data-row-id="${escapeHtml(item.id)}" data-item-idx="${idx}">
          <div class="manage-thumb">${thumb}</div>
          <div style="display:flex; flex-direction:column; gap:5px;">
            <input type="text" class="edit-title" value="${escapeHtml(item.title || "")}" placeholder="Project Title" />
            <select class="edit-cat">${catOpts}</select>
          </div>
          <div style="display:flex; flex-direction:column; gap:5px;">
            <input type="text" class="edit-desc" value="${escapeHtml(item.description || "")}" placeholder="Short Description" />
            <select class="edit-layout">
              <option value="standard" ${!item.wide ? "selected" : ""}>Standard Card (4:3)</option>
              <option value="wide" ${item.wide ? "selected" : ""}>Featured Wide (16:9)</option>
            </select>
          </div>
          <div style="font-size:11.5px; color:var(--text-muted); line-height:1.4;">
            <div>ID: <code>${escapeHtml(item.id)}</code></div>
            <div>Size: ${escapeHtml(dimsLabel)}</div>
          </div>
          <div style="display:flex; gap:5px; flex-wrap:wrap; justify-content:flex-end;">
            <button type="button" class="mini-btn row-up-btn" data-idx="${idx}" title="Move Up" ${idx === 0 ? "disabled" : ""}>&uarr;</button>
            <button type="button" class="mini-btn row-down-btn" data-idx="${idx}" title="Move Down" ${idx === appState.items.length - 1 ? "disabled" : ""}>&darr;</button>
            <button type="button" class="mini-btn row-upload-btn" data-id="${escapeHtml(item.id)}">&#8679; Image</button>
            <button type="button" class="mini-btn danger row-delete-btn" data-id="${escapeHtml(item.id)}">Delete</button>
          </div>
        </div>`;
    })
    .join("");

  listEl.querySelectorAll(".manage-row").forEach((row) => {
    const idx = Number(row.dataset.itemIdx);
    const item = appState.items[idx];
    if (!item) return;

    row.querySelector(".edit-title")?.addEventListener("input", (e) => {
      item.title = e.target.value;
    });
    row.querySelector(".edit-cat")?.addEventListener("change", (e) => {
      item.category = e.target.value;
      saveAllToLocal(true);
    });
    row.querySelector(".edit-desc")?.addEventListener("input", (e) => {
      item.description = e.target.value;
    });
    row.querySelector(".edit-layout")?.addEventListener("change", (e) => {
      item.wide = e.target.value === "wide";
      saveAllToLocal(true);
    });
  });

  listEl.querySelectorAll(".row-up-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.idx);
      if (i > 0) {
        [appState.items[i - 1], appState.items[i]] = [appState.items[i], appState.items[i - 1]];
        saveAllToLocal(true);
        renderAdminItemList();
      }
    });
  });

  listEl.querySelectorAll(".row-down-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.idx);
      if (i < appState.items.length - 1) {
        [appState.items[i + 1], appState.items[i]] = [appState.items[i], appState.items[i + 1]];
        saveAllToLocal(true);
        renderAdminItemList();
      }
    });
  });

  listEl.querySelectorAll(".row-upload-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      pendingRowItemId = btn.dataset.id;
      const item = appState.items.find((x) => x.id === pendingRowItemId);
      if (!item) return;
      const spec = getRequiredDimensions(item.wide);
      const titleEl = document.getElementById("prompt-item-title");
      const sizeEl = document.getElementById("prompt-exact-size");
      if (titleEl) titleEl.textContent = `Upload Image for ${item.title}`;
      if (sizeEl) sizeEl.textContent = `Recommended: ${spec.label}`;
      const modal = document.getElementById("size-prompt-backdrop");
      if (modal) {
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
      }
    });
  });

  listEl.querySelectorAll(".row-delete-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      appState.items = appState.items.filter((x) => x.id !== btn.dataset.id);
      saveAllToLocal(true);
      renderAdminItemList();
      showToast("Portfolio item removed.");
    });
  });
}

function closeSizePrompt() {
  const modal = document.getElementById("size-prompt-backdrop");
  if (modal) {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }
  pendingRowItemId = null;
}

function wireAdminEvents() {
  document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".admin-tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".admin-tab-pane").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab)?.classList.add("active");
    });
  });

  document.getElementById("admin-item-filter")?.addEventListener("input", renderAdminItemList);

  const layoutSelect = document.getElementById("new-item-layout");
  layoutSelect?.addEventListener("change", () => {
    const spec = getRequiredDimensions(layoutSelect.value === "wide");
    const badge = document.getElementById("new-card-size-badge");
    const reqText = document.getElementById("new-upload-req-text");
    if (badge) badge.textContent = `Recommended: ${spec.label}`;
    if (reqText) reqText.textContent = `Recommended max size: ${spec.label}`;
  });

  document.getElementById("new-upload-trigger-btn")?.addEventListener("click", () => {
    document.getElementById("new-item-image-input")?.click();
  });

  document.getElementById("new-item-image-input")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isWide = layoutSelect?.value === "wide";
    const spec = getRequiredDimensions(isWide);
    const res = await processUploadedImage(file, spec.w, spec.h);
    pendingNewThumbData = res.thumbUrl;
    pendingNewFullData = res.fullUrl;
    pendingNewDims = { w: res.outW, h: res.outH };

    const preview = document.getElementById("new-upload-preview");
    const meta = document.getElementById("new-upload-meta");
    const fb = document.getElementById("new-upload-feedback");
    if (preview) preview.src = res.thumbUrl;
    if (meta) {
      meta.innerHTML = `<strong>Image Loaded (${res.origW} &times; ${res.origH} px)</strong> &mdash; WebP thumbnail + ${res.outW} &times; ${res.outH} px full-res ready.`;
    }
    fb?.classList.add("visible");
  });

  document.getElementById("add-item-btn")?.addEventListener("click", () => {
    const title = getInputValue("new-item-title").trim();
    if (!title) {
      showToast("Please enter a Project Title.");
      return;
    }
    if (!pendingNewFullData) {
      showToast("Please upload an image for the new portfolio item.");
      return;
    }

    const isWide = layoutSelect?.value === "wide";
    const category = getInputValue("new-item-category") || getEffectiveCategories()[0] || "Portfolio";
    const desc = getInputValue("new-item-desc").trim() || `${category} showcase piece`;
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    const id = `${slug || "work"}-${Date.now().toString(36).slice(-4)}`;

    appState.items.unshift({
      id,
      title,
      project: title,
      category,
      folder: "custom",
      thumb: pendingNewThumbData,
      image: pendingNewFullData,
      width: pendingNewDims.w,
      height: pendingNewDims.h,
      aspectRatio: isWide ? "16 / 9" : "4 / 3",
      wide: isWide,
      featured: true,
      tags: [category],
      description: desc
    });

    saveAllToLocal(true);
    renderAdminItemList();

    setInputValue("new-item-title", "");
    setInputValue("new-item-desc", "");
    const fileInput = document.getElementById("new-item-image-input");
    if (fileInput) fileInput.value = "";
    pendingNewThumbData = "";
    pendingNewFullData = "";
    document.getElementById("new-upload-feedback")?.classList.remove("visible");
    document.getElementById("publish-ready-banner")?.classList.remove("visible");
    showToast(`Added "${title}" to portfolio.`);
  });

  document.getElementById("cancel-size-prompt-btn")?.addEventListener("click", closeSizePrompt);
  document.getElementById("size-prompt-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "size-prompt-backdrop") closeSizePrompt();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSizePrompt();
  });

  document.getElementById("proceed-file-picker-btn")?.addEventListener("click", () => {
    document.getElementById("row-image-picker")?.click();
  });

  document.getElementById("row-image-picker")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file || !pendingRowItemId) return;
    const item = appState.items.find((x) => x.id === pendingRowItemId);
    if (!item) return;

    const spec = getRequiredDimensions(item.wide);
    const res = await processUploadedImage(file, spec.w, spec.h);
    item.thumb = res.thumbUrl;
    item.image = res.fullUrl;
    item.width = res.outW;
    item.height = res.outH;
    e.target.value = "";
    closeSizePrompt();

    saveAllToLocal(true);
    renderAdminItemList();
    showToast(`Updated image for "${item.title}".`);
  });

  document.getElementById("reset-theme-colors-btn")?.addEventListener("click", () => {
    appState.siteConfig.colBg = "#000000";
    appState.siteConfig.colAccent = "#AC58E9";
    appState.siteConfig.colAccentSoft = "#D4A5FF";
    appState.siteConfig.colText = "#FFFFFF";
    populateAdminInputs();
    saveAllToLocal(true);
    showToast("Reset palette to Pure Black & Vibe Purple.");
  });

  document.getElementById("gh-toggle-token-btn")?.addEventListener("click", () => {
    const inp = document.getElementById("gh-token");
    const btn = document.getElementById("gh-toggle-token-btn");
    if (!inp || !btn) return;
    const isPwd = inp.type === "password";
    inp.type = isPwd ? "text" : "password";
    btn.textContent = isPwd ? "Hide" : "Show";
  });

  document.getElementById("gh-save-creds-btn")?.addEventListener("click", () => {
    collectGhInputs();
    showGhLog("GitHub credentials saved privately in this browser.", "#a7f3d0");
  });

  document.getElementById("gh-test-btn")?.addEventListener("click", async () => {
    collectGhInputs();
    if (!appState.ghCreds.owner || !appState.ghCreds.repo || !appState.ghCreds.token) {
      showGhLog(
        "Please fill in GitHub Username, Repository Name, and Personal Access Token.",
        "#fcd34d"
      );
      return;
    }
    showGhLog("Testing connection to GitHub...", "#d1d5db");
    try {
      const check = await testGhConnection();
      const count = check.data?.items?.length ?? check.data?.projects?.length ?? 0;
      showGhLog(
        check.exists
          ? `✓ Connected! Found portfolio-data.json (${count} works stored).`
          : "✓ Connected to repository! portfolio-data.json will be created on your next update.",
        "#a7f3d0"
      );
    } catch (err) {
      showGhLog(`Connection failed: ${err.message}`, "#fda4af");
    }
  });

  document.getElementById("gh-pull-btn")?.addEventListener("click", async () => {
    collectGhInputs();
    if (!appState.ghCreds.owner || !appState.ghCreds.repo || !appState.ghCreds.token) {
      showGhLog("Enter GitHub credentials above first.", "#fcd34d");
      return;
    }
    showGhLog("Pulling latest live data from GitHub...", "#d1d5db");
    try {
      const data = await pullLatestFromGitHub();
      if (!data) {
        showGhLog("No portfolio-data.json found on GitHub yet.", "#fcd34d");
        return;
      }
      populateAdminInputs();
      renderAdminItemList();
      showGhLog(
        `✓ Pulled latest data (${appState.items.length} works). Your editor is now up to date!`,
        "#a7f3d0"
      );
    } catch (err) {
      showGhLog(`Pull failed: ${err.message}`, "#fda4af");
    }
  });

  document.getElementById("gh-download-json-btn")?.addEventListener("click", () => {
    collectAdminConfigFromInputs();
    const payload = buildPortfolioDataPayload(new Date().toISOString());
    triggerDownloadFile("portfolio-data.json", JSON.stringify(payload, null, 2));
    showToast("Downloaded portfolio-data.json");
  });

  document.getElementById("save-local-btn")?.addEventListener("click", () => {
    collectAdminConfigFromInputs();
    saveAllToLocal(true);
    const titleEl = document.getElementById("publish-banner-title");
    const subEl = document.getElementById("publish-banner-sub");
    if (titleEl) titleEl.textContent = "Portfolio Saved Locally!";
    if (subEl) {
      subEl.textContent =
        "Saved in this browser. Click 'Preview Public Site' or 'Update Website (GitHub)' to publish live.";
    }
    document.getElementById("publish-ready-banner")?.classList.add("visible");
    showToast("Changes saved locally.");
  });

  document.getElementById("gh-update-website-btn")?.addEventListener("click", async () => {
    collectGhInputs();
    if (!appState.ghCreds.owner || !appState.ghCreds.repo || !appState.ghCreds.token) {
      document.querySelectorAll(".admin-tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".admin-tab-pane").forEach((p) => p.classList.remove("active"));
      document.querySelector('[data-tab="tab-github"]')?.classList.add("active");
      document.getElementById("tab-github")?.classList.add("active");
      showGhLog(
        "Enter your GitHub Username, Repository Name, and Fine-Grained Personal Access Token once to enable 1-click live updates.",
        "#fcd34d"
      );
      return;
    }

    collectAdminConfigFromInputs();
    saveAllToLocal(true);

    const btn = document.getElementById("gh-update-website-btn");
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = "Updating GitHub...";
    showGhLog("Checking existing data on GitHub before publishing...", "#d1d5db");

    try {
      const result = await pushPortfolioToGitHub();
      if (result.action === "pulled_newer") {
        populateAdminInputs();
        renderAdminItemList();
        showGhLog(
          "✓ Pulled newer GitHub data! Review your updates and click 'Update Website (GitHub)' again.",
          "#a7f3d0"
        );
        return;
      }
      showGhLog(
        `✓ Published to GitHub! Live site (${result.liveUrl}) updates in ~30–60 seconds.`,
        "#a7f3d0"
      );
      const titleEl = document.getElementById("publish-banner-title");
      const subEl = document.getElementById("publish-banner-sub");
      if (titleEl) titleEl.textContent = "Live Website Updated on GitHub!";
      if (subEl) {
        subEl.innerHTML = `Your live portfolio at <a href="${escapeHtml(result.liveUrl)}" target="_blank" rel="noopener noreferrer" style="color:#D4A5FF; text-decoration:underline;">${escapeHtml(result.liveUrl)}</a> will refresh in ~30–60s. Data is synced in <code>portfolio-data.json</code>.`;
      }
      document.getElementById("publish-ready-banner")?.classList.add("visible");
    } catch (err) {
      showGhLog(`Update failed: ${err.message}`, "#fda4af");
      showToast(`Could not update GitHub: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  });

  document.getElementById("download-view-only-btn")?.addEventListener("click", async () => {
    const btn = document.getElementById("download-view-only-btn");
    const prog = document.getElementById("export-progress-msg");
    collectAdminConfigFromInputs();
    saveAllToLocal(false);

    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = "Packing Standalone Website...";
    if (prog) {
      prog.classList.add("visible");
      prog.textContent = `Preparing ${appState.items.length} artworks for single-file export...`;
    }

    try {
      const res = await exportSingleFileViewOnlyHtml((done, total) => {
        if (prog) prog.textContent = `Embedding artwork ${done} / ${total}...`;
      });
      const mb = (res.bytes / (1024 * 1024)).toFixed(2);
      if (prog) {
        prog.textContent = `✓ Downloaded Neha-Lakhwani-Portfolio-ViewOnly.html (${res.count} works, ${mb} MB, zero Admin UI).`;
      }
      showToast("Single-file view-only website downloaded!");
    } catch (err) {
      if (prog) prog.textContent = `Export failed: ${err.message}`;
      showToast(`Export failed: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  });
}

async function bootstrap() {
  wireAdminEvents();
  populateAdminInputs();
  renderAdminItemList();

  const updated = await fetchInitialRemotePortfolio();
  if (updated) {
    populateAdminInputs();
    renderAdminItemList();
  }
}

bootstrap();
