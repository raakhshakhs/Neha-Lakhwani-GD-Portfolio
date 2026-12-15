import "../css/tokens.css";
import "../css/typography.css";
import "../css/glass.css";
import "../css/base.css";
import "../css/about.css";

import {
  appState,
  DEFAULT_SITE_CONFIG,
  fetchInitialRemotePortfolio,
  applyThemeAndCommonConfig,
  wireContactCopyButtons,
  setText,
  escapeHtml
} from "./state.js";
import { initScrollProgressBar } from "./smooth-scroll.js";
import { initViewportObserver, refreshVisibilityObserver } from "./viewport-observer.js";

function hydrateAboutPage() {
  const cfg = appState.siteConfig;
  applyThemeAndCommonConfig();

  if (cfg.aboutHeading && cfg.aboutHeading !== DEFAULT_SITE_CONFIG.aboutHeading) {
    setText("el-about-heading", cfg.aboutHeading);
  }
  if (cfg.aboutBio && cfg.aboutBio !== DEFAULT_SITE_CONFIG.aboutBio) {
    setText("el-about-bio", cfg.aboutBio);
  }

  const rolesWrap = document.getElementById("about-roles-wrap");
  const roles = Array.isArray(cfg.roles) && cfg.roles.length ? cfg.roles : DEFAULT_SITE_CONFIG.roles;
  if (rolesWrap) {
    rolesWrap.innerHTML = roles.map((r) => `<span class="glass-pill">${escapeHtml(r)}</span>`).join("");
  }

  const stats = Array.isArray(cfg.stats) ? cfg.stats : DEFAULT_SITE_CONFIG.stats;
  setText("stat-exp-val", stats[0]?.value ?? "2.5+");
  setText("stat-exp-label", stats[0]?.label ?? "Years Experience");
  setText("stat-proj-val", stats[1]?.value ?? "80+");
  setText("stat-proj-label", stats[1]?.label ?? "Projects Completed");
  setText("stat-clients-val", stats[2]?.value ?? "100+");
  setText("stat-clients-label", stats[2]?.label ?? "Satisfied Clients");

  // Keep rich default 4 tool cards unless user added custom tools beyond the standard studio suite
  const toolsGrid = document.getElementById("tools-grid");
  const standardToolPatterns = [
    /^adobe photoshop$/i,
    /^adobe illustrator$/i,
    /ai image generation/i,
    /ux|web architecture/i
  ];
  const customTools = Array.isArray(cfg.tools) ? cfg.tools : DEFAULT_SITE_CONFIG.tools;
  const hasOnlyStandardTools =
    customTools.length > 0 &&
    customTools.length <= 4 &&
    customTools.every((t) => standardToolPatterns.some((re) => re.test(t)));

  if (toolsGrid && !hasOnlyStandardTools && customTools.length) {
    toolsGrid.innerHTML = customTools
      .map((tool, i) => {
        const badge =
          /photoshop/i.test(tool) ? "Ps" :
          /illustrator/i.test(tool) ? "Ai" :
          /ai/i.test(tool) ? "AI" :
          /ux|web/i.test(tool) ? "UX" :
          String(i + 1).padStart(2, "0");
        return `
          <article class="glow-box tool-card" data-vis-anim="card">
            <div class="tool-badge" aria-hidden="true">${escapeHtml(badge)}</div>
            <h3>${escapeHtml(tool)}</h3>
            <p>Core studio capability applied across brand design, ecommerce visual storytelling, and human-centered interfaces.</p>
          </article>`;
      })
      .join("");
  }

  refreshVisibilityObserver();
}

async function bootstrap() {
  wireContactCopyButtons();
  initScrollProgressBar();
  hydrateAboutPage();
  initViewportObserver();

  const updated = await fetchInitialRemotePortfolio();
  if (updated) {
    hydrateAboutPage();
  } else {
    appState.remoteLoaded = true;
  }
}

bootstrap();
