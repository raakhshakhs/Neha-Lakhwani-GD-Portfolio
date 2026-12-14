import { appState } from "./state.js";

/* ============================================================================
   SCROLL-ONLY CHOREOGRAPHY ENGINE
   - Zero continuous idle requestAnimationFrame loop!
   - Schedules at most ONE frame inside passive `scroll` and `resize` listeners.
   - Smoothly translates "Neha Lakhwani" upward to exact viewport center and
     scales it big while fading the intro group as the user scrolls.
   ============================================================================ */

let rafPending = false;
let targetOffsetY = 0;
let targetScale = 1.72;
let stageTop = 0;
let stageTravel = 1;

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function measureScrollMetrics() {
  const rootStyle = document.documentElement.style;
  const stageEl = document.getElementById("hero-stage");
  const stickyEl = document.getElementById("hero-sticky");
  const nameEl = document.getElementById("hero-name-lockup");

  if (!stageEl || !stickyEl || !nameEl) return;

  const computedTargetScale = parseFloat(
    getComputedStyle(nameEl).getPropertyValue("--name-target-scale")
  );
  targetScale = Number.isFinite(computedTargetScale) && computedTargetScale > 1
    ? computedTargetScale
    : 1.72;

  // Temporarily reset transform variables to measure true resting center
  const prevY = rootStyle.getPropertyValue("--name-y");
  const prevScale = rootStyle.getPropertyValue("--name-scale");
  rootStyle.setProperty("--name-y", "0px");
  rootStyle.setProperty("--name-scale", "1");

  const stickyRect = stickyEl.getBoundingClientRect();
  const nameRect = nameEl.getBoundingClientRect();
  const stageRect = stageEl.getBoundingClientRect();

  const stickyCenterY = stickyRect.top + stickyRect.height / 2;
  const nameRestCenterY = nameRect.top + nameRect.height / 2;

  targetOffsetY = stickyCenterY - nameRestCenterY;
  stageTop = stageRect.top + window.scrollY;
  stageTravel = Math.max(1, stageRect.height - stickyRect.height);

  if (prevY) rootStyle.setProperty("--name-y", prevY);
  if (prevScale) rootStyle.setProperty("--name-scale", prevScale);
}

export function updateScrollVars() {
  const rootStyle = document.documentElement.style;
  const maxDocScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const scrollProgress = clamp(window.scrollY / maxDocScroll, 0, 1);
  rootStyle.setProperty("--scroll-progress", scrollProgress.toFixed(4));

  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!appState.siteConfig.fxScroll || prefersReduced) {
    rootStyle.setProperty("--stage-progress", "0");
    rootStyle.setProperty("--hero-fade", "1");
    rootStyle.setProperty("--name-y", "0px");
    rootStyle.setProperty("--name-scale", "1");
    rootStyle.setProperty("--name-glow", "0.35");
    return;
  }

  const stageProgress = clamp((window.scrollY - stageTop) / stageTravel, 0, 1);

  // Fade out PORTFOLIO + roles + stats over early stage scroll (0..0.44)
  const fadeT = clamp(stageProgress / 0.44, 0, 1);
  const heroFade = 1 - easeOutCubic(fadeT);

  // Move Neha Lakhwani upward to exact viewport center and scale up (0.04..0.58)
  const moveT = clamp((stageProgress - 0.04) / 0.54, 0, 1);
  const easedMove = easeInOutCubic(moveT);
  const nameY = targetOffsetY * easedMove;
  const nameScale = 1 + (targetScale - 1) * easedMove;

  // Activate lavender aura & subline as name approaches center
  const glowT = clamp((stageProgress - 0.18) / 0.44, 0, 1);
  const nameGlow = easeOutCubic(glowT);

  rootStyle.setProperty("--stage-progress", stageProgress.toFixed(4));
  rootStyle.setProperty("--hero-fade", heroFade.toFixed(4));
  rootStyle.setProperty("--name-y", `${nameY.toFixed(2)}px`);
  rootStyle.setProperty("--name-scale", nameScale.toFixed(4));
  rootStyle.setProperty("--name-glow", nameGlow.toFixed(4));
}

function scheduleScrollFrame() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    updateScrollVars();
  });
}

function handleResize() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    measureScrollMetrics();
    updateScrollVars();
  });
}

export function refreshScrollChoreography() {
  measureScrollMetrics();
  updateScrollVars();
}

export function initScrollChoreography() {
  window.addEventListener("scroll", scheduleScrollFrame, { passive: true });
  window.addEventListener("resize", handleResize, { passive: true });
  measureScrollMetrics();
  updateScrollVars();
}
