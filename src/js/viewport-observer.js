import { appState } from "./state.js";

/* ============================================================================
   VIEWPORT-ONLY INTERSECTION OBSERVER
   - Toggles `.is-in-view` on `[data-vis-anim]` strictly while inside viewport.
   - Auto-plays/pauses `[data-viewport-video]` strictly while inside viewport.
   ============================================================================ */

let visObserver = null;
let videoObserver = null;

export function refreshVisibilityObserver() {
  if (visObserver) {
    visObserver.disconnect();
    visObserver = null;
  }

  const targets = document.querySelectorAll("[data-vis-anim]");
  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!appState.siteConfig.fxScroll || prefersReduced || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-in-view"));
  } else {
    visObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in-view");
          } else {
            entry.target.classList.remove("is-in-view");
          }
        }
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -16px 0px"
      }
    );
    targets.forEach((el) => visObserver.observe(el));
  }

  refreshVideoObserver();
}

export function refreshVideoObserver() {
  if (videoObserver) {
    videoObserver.disconnect();
    videoObserver = null;
  }

  const videos = document.querySelectorAll("video[data-viewport-video]");
  if (!videos.length || !("IntersectionObserver" in window)) return;

  videoObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const video = entry.target;
        if (entry.isIntersecting) {
          if (video.paused) {
            video.play().catch(() => {});
          }
        } else {
          if (!video.paused) {
            video.pause();
          }
        }
      }
    },
    { threshold: 0.25 }
  );

  videos.forEach((v) => videoObserver.observe(v));
}

export function initViewportObserver() {
  refreshVisibilityObserver();
}
