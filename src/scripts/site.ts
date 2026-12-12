// Client-side behaviour. Runs once; listeners use event delegation or
// `astro:page-load` so they keep working across page transitions.

// ---- Clicks: theme toggle, mobile menu, photo lightbox ----------------------

function setMenu(open: boolean) {
  const button = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  const menu = document.getElementById("mobile-menu");
  if (!button || !menu) return;
  button.setAttribute("aria-expanded", String(open));
  button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  menu.toggleAttribute("data-open", open);
}

// ---- Photo lightbox (Lightbox.astro, Gallery.astro) ------------------------

let gallery: HTMLElement[] = []; // the [data-lightbox-item] buttons of the open gallery
let current = 0;
let lightboxOpener: HTMLElement | null = null; // gets the focus back on close

const lightboxPart = <T extends HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-lightbox] [data-lightbox-${name}]`);

/** Fills the lightbox with photo `index` of the open gallery (wrapping around). */
function showPhoto(index: number) {
  const image = lightboxPart<HTMLImageElement>("image");
  if (!image || gallery.length === 0) return;
  current = (index + gallery.length) % gallery.length;
  const photo = gallery[current].dataset;

  image.classList.add("is-loading");
  image.width = Number(photo.width);
  image.height = Number(photo.height);
  image.sizes = "100vw";
  image.srcset = photo.srcset ?? "";
  image.src = photo.src ?? "";
  image.alt = photo.alt ?? "";
  if (image.complete) image.classList.remove("is-loading");

  lightboxPart("caption")!.textContent = photo.caption ?? "";
  lightboxPart("credit")!.textContent = photo.credit ?? "";
  lightboxPart("counter")!.textContent = gallery.length > 1 ? `${current + 1} / ${gallery.length}` : "";
  for (const button of ["prev", "next"]) lightboxPart(button)!.hidden = gallery.length < 2;

  // Load the next photo in the background, so paging forward is instant
  const next = gallery[(current + 1) % gallery.length].dataset;
  if (gallery.length > 1) Object.assign(new Image(), { sizes: "100vw", srcset: next.srcset ?? "", src: next.src ?? "" });
}

function openLightbox(item: HTMLElement) {
  const dialog = document.querySelector<HTMLDialogElement>("dialog[data-lightbox]");
  const group = item.closest("[data-lightbox-group]");
  if (!dialog || !group) return;
  gallery = [...group.querySelectorAll<HTMLElement>("[data-lightbox-item]")];
  lightboxOpener = item;
  showPhoto(gallery.indexOf(item));
  dialog.showModal();
}

function closeLightbox() {
  document.querySelector<HTMLDialogElement>("dialog[data-lightbox]")?.close();
}

// Image finished loading: fade it in
document.addEventListener(
  "load",
  (event) => (event.target as Element).matches?.("[data-lightbox-image]") && (event.target as Element).classList.remove("is-loading"),
  true,
);
// Closed by any means (also Escape): focus the photo that was opened
document.addEventListener(
  "close",
  (event) => {
    if ((event.target as Element).matches("[data-lightbox]")) lightboxOpener?.focus();
  },
  true,
);

// Swipe left or right to page through the photos
let touchX: number | null = null;
document.addEventListener("touchstart", (event) => {
  touchX = (event.target as Element).closest("[data-lightbox]") ? event.touches[0].clientX : null;
}, { passive: true });
document.addEventListener("touchend", (event) => {
  if (touchX === null) return;
  const distance = event.changedTouches[0].clientX - touchX;
  if (Math.abs(distance) > 50) showPhoto(current + (distance < 0 ? 1 : -1));
  touchX = null;
}, { passive: true });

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

  const photo = target.closest<HTMLElement>("[data-lightbox-item]");
  if (photo) return openLightbox(photo);
  if (target.closest("[data-lightbox-close]")) return closeLightbox();
  if (target.closest("[data-lightbox-prev]")) return showPhoto(current - 1);
  if (target.closest("[data-lightbox-next]")) return showPhoto(current + 1);
  // A click next to the photo (on the dark backdrop) closes the lightbox
  if (target.matches("[data-lightbox], [data-lightbox-stage]")) closeLightbox();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setMenu(false);
  if (document.querySelector("dialog[data-lightbox][open]")) {
    if (event.key === "ArrowLeft") showPhoto(current - 1);
    if (event.key === "ArrowRight") showPhoto(current + 1);
  }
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

document.addEventListener("astro:page-load", () => {
  initReveal();
  updateTimelines();
  initVideos();
});
