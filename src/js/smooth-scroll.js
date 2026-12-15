/* ============================================================================
   SMOOTH SCROLL ENGINE (ZERO IDLE CPU)
   - Interpolates scroll position ONLY while scrollY is changing after a passive
     scroll / resize event.
   - Snaps and cancels requestAnimationFrame immediately once at rest.
   ============================================================================ */

export function createSmoothScrollEngine(onFrame) {
  let currentY = window.scrollY;
  let targetY = window.scrollY;
  let rafId = null;
  let lastTs = 0;

  const prefersReduced = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function step(ts) {
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;

    targetY = window.scrollY;
    const diff = targetY - currentY;

    if (
      prefersReduced() ||
      Math.abs(diff) <= 1.2 ||
      Math.abs(diff) > window.innerHeight * 0.65
    ) {
      currentY = targetY;
      onFrame(currentY);
      rafId = null;
      lastTs = 0;
      return;
    }

    const alpha = 1 - Math.exp(-32 * dt);
    currentY += diff * alpha;
    onFrame(currentY);
    rafId = requestAnimationFrame(step);
  }

  function schedule() {
    targetY = window.scrollY;
    if (!rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(step);
    }
  }

  function snapNow() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
      lastTs = 0;
    }
    currentY = window.scrollY;
    targetY = currentY;
    onFrame(currentY);
  }

  window.addEventListener("scroll", schedule, { passive: true });
  return { schedule, snapNow };
}

export function initScrollProgressBar() {
  const update = (scrollY) => {
    const maxDoc = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, scrollY / maxDoc));
    document.documentElement.style.setProperty("--scroll-progress", p.toFixed(4));
  };

  const engine = createSmoothScrollEngine(update);
  window.addEventListener("resize", () => engine.snapNow(), { passive: true });
  engine.snapNow();
  return engine;
}
