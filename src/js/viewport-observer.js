import { appState } from "./state.js";

/* ============================================================================
   VIEWPORT-ONLY INTERSECTION OBSERVER
   - Adds `.is-in-view` ONLY while elements are inside the viewport.
   - Removes `.is-in-view` when elements scroll offscreen so zero offscreen
     or idle animations ever run.
   ============================================================================ */

let visObserver = null;

function getObservedTargets() {
  return document.querySelectorAll("[data-vis-anim], .stat-glass-card");
}

export function refreshVisibilityObserver() {
  if (visObserver) {
    visObserver.disconnect();
    visObserver = null;
  }

  const targets = getObservedTargets();
  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!appState.siteConfig.fxScroll || prefersReduced || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-in-view"));
    return;
  }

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

export function initViewportObserver() {
  refreshVisibilityObserver();
}
