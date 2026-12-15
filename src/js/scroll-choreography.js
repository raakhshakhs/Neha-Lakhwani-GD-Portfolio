import { appState } from "./state.js";
import { createSmoothScrollEngine } from "./smooth-scroll.js";

/* ============================================================================
   MULTI-ACT SCROLL CHOREOGRAPHY + VERTICAL-TO-HORIZONTAL GLIDE
   - Drives `:root` CSS vars strictly inside smooth scroll frames (zero idle CPU).
   - Act 1 (#act-intro): PORTFOLIO + stats rise & dissolve upward (0..0.30).
   - Act 2 (#act-craft): Designer mastery panel rises & dissolves (0.24..0.64).
   - Act 3 (#act-signature): Delayed Neha Lakhwani signature reveal (0.58..0.92).
   - Act 4 (#horizontal-stage): Translates #horizontal-track sideways (--h-track-x)
     while vertical scrolling pins #horizontal-sticky, then releases smoothly.
   ============================================================================ */

let metrics = {
  heroTop: 0,
  heroTravel: 1,
  hTop: 0,
  hTravel: 1,
  maxShift: 0
};

let scrollEngine = null;

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function measureChoreographyMetrics() {
  const heroStage = document.getElementById("hero-stage");
  const heroSticky = document.getElementById("hero-sticky");
  const hStage = document.getElementById("horizontal-stage");
  const hSticky = document.getElementById("horizontal-sticky");
  const hTrack = document.getElementById("horizontal-track");

  if (heroStage && heroSticky) {
    const stageRect = heroStage.getBoundingClientRect();
    const stickyRect = heroSticky.getBoundingClientRect();
    metrics.heroTop = stageRect.top + window.scrollY;
    metrics.heroTravel = Math.max(1, stageRect.height - stickyRect.height);
  }

  if (hStage && hSticky && hTrack && hTrack.parentElement) {
    const hStageRect = hStage.getBoundingClientRect();
    const hStickyRect = hSticky.getBoundingClientRect();
    metrics.hTop = hStageRect.top + window.scrollY;
    metrics.hTravel = Math.max(1, hStageRect.height - hStickyRect.height);
    metrics.maxShift = Math.max(0, hTrack.scrollWidth - hTrack.parentElement.clientWidth);
  }
}

function renderChoreographyAtScroll(scrollY) {
  const root = document.documentElement.style;
  const maxDocScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const scrollProgress = clamp(scrollY / maxDocScroll, 0, 1);
  root.setProperty("--scroll-progress", scrollProgress.toFixed(4));

  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!appState.siteConfig.fxScroll || prefersReduced) {
    root.setProperty("--stage-progress", "0");
    root.setProperty("--act1-opacity", "1");
    root.setProperty("--act1-y", "0px");
    root.setProperty("--act2-opacity", "0");
    root.setProperty("--act2-y", "0px");
    root.setProperty("--act2-scale", "1");
    root.setProperty("--act3-opacity", "0");
    root.setProperty("--act3-y", "0px");
    root.setProperty("--act3-scale", "1");
    root.setProperty("--act3-glow", "0");
    root.setProperty("--h-progress", "0");
    root.setProperty("--h-track-x", "0px");
    return;
  }

  const stageProgress = clamp((scrollY - metrics.heroTop) / metrics.heroTravel, 0, 1);
  root.setProperty("--stage-progress", stageProgress.toFixed(4));

  // Act 1: PORTFOLIO + stats dissolve upward (0.00 -> 0.30)
  const t1 = clamp(stageProgress / 0.3, 0, 1);
  const act1Opacity = 1 - easeOutCubic(t1);
  const act1Y = -48 * easeInOutCubic(t1);
  root.setProperty("--act1-opacity", act1Opacity.toFixed(4));
  root.setProperty("--act1-y", `${act1Y.toFixed(2)}px`);

  // Act 2: Craft & Mastery panel rises in (0.24 -> 0.38), holds, dissolves (0.50 -> 0.64)
  const in2 = clamp((stageProgress - 0.24) / 0.14, 0, 1);
  const out2 = clamp((stageProgress - 0.5) / 0.14, 0, 1);
  const eIn2 = easeOutCubic(in2);
  const eOut2 = easeOutCubic(out2);
  const act2Opacity = eIn2 * (1 - eOut2);
  const act2Y = 48 * (1 - eIn2) - 42 * easeInOutCubic(out2);
  const act2Scale = 0.96 + 0.04 * eIn2 - 0.02 * eOut2;
  root.setProperty("--act2-opacity", act2Opacity.toFixed(4));
  root.setProperty("--act2-y", `${act2Y.toFixed(2)}px`);
  root.setProperty("--act2-scale", act2Scale.toFixed(4));

  // Act 3: Delayed creative Neha Lakhwani signature reveal (0.58 -> 0.92)
  const t3 = clamp((stageProgress - 0.58) / 0.28, 0, 1);
  const e3 = easeOutCubic(t3);
  const glow3 = easeOutCubic(clamp((stageProgress - 0.66) / 0.28, 0, 1));
  const act3Y = 44 * (1 - e3);
  const act3Scale = 0.9 + 0.1 * e3;
  root.setProperty("--act3-opacity", e3.toFixed(4));
  root.setProperty("--act3-y", `${act3Y.toFixed(2)}px`);
  root.setProperty("--act3-scale", act3Scale.toFixed(4));
  root.setProperty("--act3-glow", glow3.toFixed(4));

  // Act 4: Vertical-to-Horizontal glide
  const hProgress = clamp((scrollY - metrics.hTop) / metrics.hTravel, 0, 1);
  const trackX = -(hProgress * metrics.maxShift);
  root.setProperty("--h-progress", hProgress.toFixed(4));
  root.setProperty("--h-track-x", `${trackX.toFixed(1)}px`);
}

export function refreshScrollChoreography() {
  measureChoreographyMetrics();
  if (scrollEngine) {
    scrollEngine.snapNow();
  } else {
    renderChoreographyAtScroll(window.scrollY);
  }
}

export function initScrollChoreography() {
  measureChoreographyMetrics();
  scrollEngine = createSmoothScrollEngine(renderChoreographyAtScroll);
  window.addEventListener(
    "resize",
    () => {
      measureChoreographyMetrics();
      scrollEngine.snapNow();
    },
    { passive: true }
  );
  scrollEngine.snapNow();
}
