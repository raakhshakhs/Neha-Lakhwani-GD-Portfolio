import { appState, escapeHtml } from "./state.js";

/* ============================================================================
   HERO INTRO CONTROLLER
   - Staggers `.portfolio-letter` fade-in one-by-one on load.
   - Keeps `body.intro-locked` briefly (~1.75s) while letters reveal, then
     unlocks scrolling cleanly (or immediately on reduced motion / scrolled load).
   - Uses IntersectionObserver on `#hero-stage` to toggle `.is-hero-visible`
     so the moving edge glow pauses whenever the hero scrolls offscreen.
   ============================================================================ */

let heroObserver = null;
let unlockTimer = null;

export function syncHeroWordLetters(titleText) {
  const wordEl = document.getElementById("el-hero-word");
  const titleEl = document.getElementById("el-hero-title");
  if (!wordEl) return;

  const word = String(titleText || "PORTFOLIO").trim() || "PORTFOLIO";
  if (titleEl) titleEl.setAttribute("aria-label", word);

  const existing = Array.from(wordEl.querySelectorAll(".portfolio-letter"))
    .map((el) => el.textContent)
    .join("");

  if (existing === word) return;

  wordEl.innerHTML = Array.from(word)
    .map(
      (ch, idx) =>
        `<span class="portfolio-letter" style="--letter-idx:${idx}">${ch === " " ? "&nbsp;" : escapeHtml(ch)}</span>`
    )
    .join("");
}

export function initHeroIntro() {
  const heroStage = document.getElementById("hero-stage");
  const wordEl = document.getElementById("el-hero-word");
  if (!heroStage || !wordEl) {
    document.body.classList.remove("intro-locked");
    return;
  }

  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const unlockScroll = () => {
    document.body.classList.remove("intro-locked");
    if (unlockTimer) {
      clearTimeout(unlockTimer);
      unlockTimer = null;
    }
  };

  if (prefersReduced || !appState.siteConfig.fxScroll || window.scrollY > 12) {
    wordEl.classList.add("is-revealed");
    unlockScroll();
  } else {
    requestAnimationFrame(() => {
      wordEl.classList.add("is-revealed");
    });

    const letterCount = Math.max(1, wordEl.querySelectorAll(".portfolio-letter").length);
    const totalMs = Math.min(2000, Math.max(1200, letterCount * 110 + 620));
    unlockTimer = setTimeout(unlockScroll, totalMs);
  }

  if (heroObserver) heroObserver.disconnect();
  if ("IntersectionObserver" in window) {
    heroObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          heroStage.classList.toggle("is-hero-visible", entry.isIntersecting);
        }
      },
      { threshold: 0.02 }
    );
    heroObserver.observe(heroStage);
  } else {
    heroStage.classList.add("is-hero-visible");
  }
}
