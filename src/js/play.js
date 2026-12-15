import "../css/tokens.css";
import "../css/typography.css";
import "../css/glass.css";
import "../css/base.css";
import "../css/play.css";

import {
  appState,
  getEffectiveCategories,
  fetchInitialRemotePortfolio,
  applyThemeAndCommonConfig,
  setText,
  escapeHtml
} from "./state.js";
import { initScrollProgressBar } from "./smooth-scroll.js";
import { initViewportObserver, refreshVideoObserver } from "./viewport-observer.js";

let playlist = [];
let chapters = [];
let currentIdx = 0;
let isPlaying = false;
let slideTimer = null;
let chapterTimer = null;
let paceMs = 4500;
let kenBurnsToggle = false;
let lastAnnouncedChapter = -1;

// Optional Web Audio ambient synth pad (started only on user gesture)
let audioCtx = null;
let audioGain = null;
let audioNodes = [];
let audioEnabled = false;

function buildPlaylistAndChapters() {
  const categories = getEffectiveCategories();
  const byCat = new Map();
  for (const cat of categories) byCat.set(cat, []);

  for (const item of appState.items) {
    const cat = item.category || "Portfolio";
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat).push(item);
  }

  playlist = [];
  chapters = [];
  let chapterNum = 1;

  for (const [category, items] of byCat.entries()) {
    if (!items.length) continue;
    chapters.push({
      chapterNum,
      category,
      startIndex: playlist.length,
      count: items.length
    });
    playlist.push(...items);
    chapterNum++;
  }
}

function getChapterForIndex(idx) {
  let found = chapters[0] || null;
  for (const ch of chapters) {
    if (idx >= ch.startIndex) found = ch;
    else break;
  }
  return found;
}

function renderChapterPills() {
  const strip = document.getElementById("cinema-chapter-pills");
  if (!strip) return;

  const activeChapter = getChapterForIndex(currentIdx);
  strip.innerHTML = chapters
    .map((ch) => {
      const isActive = activeChapter && activeChapter.chapterNum === ch.chapterNum;
      const numStr = String(ch.chapterNum).padStart(2, "0");
      return `<button type="button" class="btn-glass btn-xs ${isActive ? "active" : ""}" data-chapter-start="${ch.startIndex}" style="${isActive ? "border-color:var(--accent-lavender);background:rgba(172,88,233,0.28);" : ""}">Ch ${numStr} &middot; ${escapeHtml(ch.category)} (${ch.count})</button>`;
    })
    .join("");
}

function showChapterOverlay(chapter) {
  const card = document.getElementById("cinema-chapter-card");
  if (!card || !chapter) return;

  clearTimeout(chapterTimer);
  setText("cinema-chapter-num", `Chapter ${String(chapter.chapterNum).padStart(2, "0")}`);
  setText("cinema-chapter-title", chapter.category);
  setText("cinema-status-pill", `Chapter ${String(chapter.chapterNum).padStart(2, "0")}`);
  card.classList.add("visible");

  chapterTimer = setTimeout(() => {
    card.classList.remove("visible");
    setText("cinema-status-pill", isPlaying ? "Now Playing" : "Paused");
  }, 1350);
}

function renderFrame(idx, announceChapter = false) {
  if (!playlist.length) {
    setText("cinema-item-title", "No portfolio frames loaded yet");
    setText("cinema-time", "0 / 0");
    return;
  }

  currentIdx = ((idx % playlist.length) + playlist.length) % playlist.length;
  const item = playlist[currentIdx];
  const chapter = getChapterForIndex(currentIdx);

  const stageImg = document.getElementById("cinema-stage-img");
  const backdropImg = document.getElementById("cinema-backdrop-img");
  const fullSrc = item.image || item.thumb || "";

  if (backdropImg && fullSrc) {
    backdropImg.src = item.thumb || fullSrc;
  }

  if (stageImg && fullSrc) {
    stageImg.classList.remove("ken-burns-a", "ken-burns-b");
    stageImg.src = fullSrc;
    stageImg.alt = item.title || "Portfolio Cinema Frame";
    void stageImg.offsetWidth;
    kenBurnsToggle = !kenBurnsToggle;
    stageImg.classList.add(kenBurnsToggle ? "ken-burns-a" : "ken-burns-b");
  }

  setText("cinema-item-title", item.title || "Untitled Artwork");
  setText("cinema-item-category", item.category || "Portfolio");
  setText("cinema-time", `${currentIdx + 1} / ${playlist.length}`);

  const scrubber = document.getElementById("cinema-scrubber");
  if (scrubber) {
    scrubber.max = String(Math.max(0, playlist.length - 1));
    scrubber.value = String(currentIdx);
  }

  if (chapter && (announceChapter || chapter.chapterNum !== lastAnnouncedChapter)) {
    const isBoundary = currentIdx === chapter.startIndex;
    if (announceChapter || (isPlaying && isBoundary)) {
      lastAnnouncedChapter = chapter.chapterNum;
      showChapterOverlay(chapter);
    } else {
      lastAnnouncedChapter = chapter.chapterNum;
    }
  }

  renderChapterPills();
}

function scheduleNextSlide() {
  clearTimeout(slideTimer);
  if (!isPlaying || !playlist.length) return;
  slideTimer = setTimeout(() => {
    renderFrame(currentIdx + 1, false);
    scheduleNextSlide();
  }, paceMs);
}

function setPlaying(nextState, showChapter = false) {
  isPlaying = nextState && playlist.length > 0;
  const playBtn = document.getElementById("cinema-play-btn");
  if (playBtn) {
    playBtn.innerHTML = isPlaying ? "&#10074;&#10074; Pause Film" : "&#9654; Play Film";
  }
  setText("cinema-status-pill", isPlaying ? "Now Playing" : "Paused");

  clearTimeout(slideTimer);
  if (isPlaying) {
    if (showChapter) {
      const ch = getChapterForIndex(currentIdx);
      showChapterOverlay(ch);
    }
    scheduleNextSlide();
  }
}

function toggleAmbientAudio() {
  const btn = document.getElementById("cinema-audio-btn");
  if (!audioEnabled) {
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) {
        audioCtx = new AudioContextCtor();
        audioGain = audioCtx.createGain();
        audioGain.gain.value = 0.0001;

        const filter = audioCtx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 520;

        // Warm C-minor / lavender pad chord: C3, G3, Eb4, Bb4
        const freqs = [130.81, 196.0, 311.13, 466.16];
        audioNodes = freqs.map((f, i) => {
          const osc = audioCtx.createOscillator();
          osc.type = i % 2 === 0 ? "sine" : "triangle";
          osc.frequency.value = f;
          const oscGain = audioCtx.createGain();
          oscGain.gain.value = 0.045 / (i + 1);
          osc.connect(oscGain);
          oscGain.connect(filter);
          osc.start();
          return osc;
        });

        filter.connect(audioGain);
        audioGain.connect(audioCtx.destination);
      }

      if (audioCtx.state === "suspended") audioCtx.resume();
      audioGain.gain.setTargetAtTime(0.38, audioCtx.currentTime, 0.35);
      audioEnabled = true;
      if (btn) btn.innerHTML = "&#127925; Ambient Score: On";
    } catch {
      audioEnabled = false;
    }
  } else {
    if (audioCtx && audioGain) {
      audioGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.25);
    }
    audioEnabled = false;
    if (btn) btn.innerHTML = "&#127925; Ambient Score: Off";
  }
}

function wirePlayEvents() {
  document.getElementById("cinema-play-btn")?.addEventListener("click", () => {
    setPlaying(!isPlaying, !isPlaying && currentIdx === 0);
  });

  document.getElementById("cinema-prev-btn")?.addEventListener("click", () => {
    renderFrame(currentIdx - 1, false);
    if (isPlaying) scheduleNextSlide();
  });

  document.getElementById("cinema-next-btn")?.addEventListener("click", () => {
    renderFrame(currentIdx + 1, false);
    if (isPlaying) scheduleNextSlide();
  });

  document.getElementById("cinema-scrubber")?.addEventListener("input", (e) => {
    const val = Number(e.target.value);
    if (Number.isFinite(val)) {
      renderFrame(val, false);
      if (isPlaying) scheduleNextSlide();
    }
  });

  document.getElementById("cinema-speed-select")?.addEventListener("change", (e) => {
    const val = Number(e.target.value);
    if (Number.isFinite(val) && val >= 800) {
      paceMs = val;
      if (isPlaying) scheduleNextSlide();
    }
  });

  document.getElementById("cinema-chapter-pills")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-chapter-start]");
    if (!btn) return;
    const startIdx = Number(btn.dataset.chapterStart);
    if (Number.isFinite(startIdx)) {
      renderFrame(startIdx, true);
      if (isPlaying) scheduleNextSlide();
    }
  });

  document.getElementById("cinema-audio-btn")?.addEventListener("click", toggleAmbientAudio);

  document.getElementById("cinema-fullscreen-btn")?.addEventListener("click", () => {
    const frame = document.getElementById("cinema-frame");
    if (!frame) return;
    if (!document.fullscreenElement) {
      frame.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.code === "Space") {
      e.preventDefault();
      setPlaying(!isPlaying, false);
    } else if (e.key === "ArrowLeft") {
      renderFrame(currentIdx - 1, false);
      if (isPlaying) scheduleNextSlide();
    } else if (e.key === "ArrowRight") {
      renderFrame(currentIdx + 1, false);
      if (isPlaying) scheduleNextSlide();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && isPlaying) {
      setPlaying(false, false);
    }
  });
}

function hydratePlayPage() {
  const cfg = appState.siteConfig;
  applyThemeAndCommonConfig();

  const videoEl = document.getElementById("showreel-video");
  if (videoEl && cfg.showreelUrl && videoEl.getAttribute("src") !== cfg.showreelUrl) {
    videoEl.setAttribute("src", cfg.showreelUrl);
  }

  buildPlaylistAndChapters();
  renderFrame(0, false);
  refreshVideoObserver();
}

async function bootstrap() {
  wirePlayEvents();
  initScrollProgressBar();
  hydratePlayPage();
  initViewportObserver();

  const updated = await fetchInitialRemotePortfolio();
  if (updated) {
    hydratePlayPage();
  } else {
    appState.remoteLoaded = true;
  }
}

bootstrap();
