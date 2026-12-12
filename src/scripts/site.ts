// Client-side behaviour. Runs once; listeners use event delegation or
// `astro:page-load` so they keep working across page transitions.

// ---- Clicks: theme toggle, mobile menu, YouTube embeds -----------------------

function setMenu(open: boolean) {
  const button = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  const menu = document.getElementById("mobile-menu");
  if (!button || !menu) return;
  button.setAttribute("aria-expanded", String(open));
  button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  menu.toggleAttribute("data-open", open);
}

const YOUTUBE_ORIGIN = "https://www.youtube-nocookie.com";

/** Replaces the thumbnail placeholder with the playing YouTube player. */
function playYouTube(button: HTMLElement, muted: boolean) {
  const id = button.dataset.youtube;
  if (!id || button.parentElement?.querySelector("iframe")) return;
  const params = new URLSearchParams({
    autoplay: "1",
    mute: muted ? "1" : "0", // browsers only autoplay without a click when muted
    playsinline: "1",
    rel: "0",
    loop: "1",
    playlist: id, // required for loop
    enablejsapi: "1", // lets us pause/resume it on scroll
    origin: window.location.origin,
  });
  const iframe = document.createElement("iframe");
  iframe.src = `${YOUTUBE_ORIGIN}/embed/${encodeURIComponent(id)}?${params}`;
  iframe.title = button.dataset.title ?? "YouTube video";
  iframe.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.allowFullscreen = true;
  if (muted) {
    // Autoplay: keep the thumbnail visible until the player has loaded and
    // started, then fade the player in over it (avoids a black flash).
    iframe.className = "absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700";
    iframe.addEventListener(
      "load",
      () =>
        setTimeout(() => {
          iframe.classList.remove("opacity-0");
          setTimeout(() => button.remove(), 800);
        }, 700),
      { once: true },
    );
    button.after(iframe);
  } else {
    iframe.className = "absolute inset-0 h-full w-full";
    button.replaceWith(iframe);
  }
}

document.addEventListener("click", (event) => {
  const target = event.target as Element;

  if (target.closest("[data-theme-toggle]")) {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {}
    return;
  }

  const menuButton = target.closest("[data-menu-toggle]");
  if (menuButton) {
    setMenu(menuButton.getAttribute("aria-expanded") !== "true");
    return;
  }

  const video = target.closest<HTMLElement>("[data-youtube]");
  if (video) playYouTube(video, false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setMenu(false);
});

// ---- Reveal elements with [data-reveal] when they scroll into view ----------

let observer: IntersectionObserver | undefined;

function initReveal() {
  observer?.disconnect();
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer?.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  document
    .querySelectorAll("[data-reveal]:not(.is-visible)")
    .forEach((el) => observer!.observe(el));
}

// ---- Timeline line grows as you scroll through it ---------------------------

let ticking = false;

function updateTimelines() {
  ticking = false;
  const viewportAnchor = window.innerHeight * 0.7;

  // Independently scrolling panels: mark start and end (hide the matching fade)
  document.querySelectorAll<HTMLElement>("[data-scroll-panel]").forEach((panel) => {
    const atEnd = panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 2;
    panel.toggleAttribute("data-at-end", atEnd);
    panel.toggleAttribute("data-at-start", panel.scrollTop <= 1);
  });

  document.querySelectorAll<HTMLElement>("[data-timeline]").forEach((el) => {
    const rect = el.getBoundingClientRect();
    let anchor = viewportAnchor;
    let complete = false;

    // Inside a scrolling panel the line follows the panel's own scroll position
    const panel = el.closest<HTMLElement>("[data-scroll-panel]");
    if (panel && panel.scrollHeight > panel.clientHeight + 1) {
      const panelRect = panel.getBoundingClientRect();
      anchor = Math.min(viewportAnchor, panelRect.top + panelRect.height * 0.7);
      complete = panel.hasAttribute("data-at-end") && panelRect.bottom <= window.innerHeight + 1;
    }

    const progress = complete ? 1 : Math.min(1, Math.max(0, (anchor - rect.top) / rect.height));
    el.style.setProperty("--progress", progress.toFixed(3));
  });
}

function requestTimelineUpdate() {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(updateTimelines);
  }
}

// Capture phase also catches scrolling inside panels (element scroll events don't bubble)
document.addEventListener("scroll", requestTimelineUpdate, { capture: true, passive: true });
window.addEventListener("resize", requestTimelineUpdate, { passive: true });

// ---- Preview videos play only while visible (and not with reduced motion) ---

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let videoObserver: IntersectionObserver | undefined;

function initVideos() {
  videoObserver?.disconnect();
  const videos = document.querySelectorAll<HTMLVideoElement>("video[data-autoplay]");
  if (reducedMotion.matches) {
    // Previews get controls to play by hand; background videos keep their still image
    videos.forEach((video) => (video.controls = !video.hasAttribute("data-background")));
    return;
  }
  videoObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        // isIntersecting stays true while partly visible, so compare the ratio
        if (entry.intersectionRatio >= 0.25) video.play().catch(() => {});
        else video.pause();
      }
    },
    { threshold: [0, 0.25] },
  );
  videos.forEach((video) => videoObserver!.observe(video));
}

// ---- YouTube videos autoplay (muted) while in view --------------------------

let youTubeObserver: IntersectionObserver | undefined;

function youTubeCommand(iframe: HTMLIFrameElement, func: "playVideo" | "pauseVideo") {
  iframe.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), YOUTUBE_ORIGIN);
}

function initYouTube() {
  youTubeObserver?.disconnect();
  if (reducedMotion.matches) return; // stays click-to-play
  youTubeObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const box = entry.target as HTMLElement;
        const iframe = box.querySelector("iframe");
        if (entry.intersectionRatio >= 0.6) {
          if (iframe) youTubeCommand(iframe, "playVideo");
          else {
            const button = box.querySelector<HTMLElement>("[data-youtube]");
            if (button) playYouTube(button, true);
          }
          box.dataset.inView = "";
        } else {
          if (iframe) youTubeCommand(iframe, "pauseVideo");
          delete box.dataset.inView;
        }
      }
    },
    { threshold: [0, 0.6] },
  );
  document.querySelectorAll("[data-youtube-box]").forEach((box) => youTubeObserver!.observe(box));
}

document.addEventListener("astro:page-load", () => {
  initReveal();
  updateTimelines();
  initVideos();
  initYouTube();
});
