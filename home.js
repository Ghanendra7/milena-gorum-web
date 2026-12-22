/**
 * Milena Gorum - Homepage Infinite Horizontal Gallery Engine
 * Hosted on Cloudflare Pages (home.js)
 */

(function () {
  let homeRafId = null;
  let homeAbortController = null;
  let homeResizeObserver = null;
  let homeScope = null;
  let wheelIdleTimer = null;
  let fadeTimer = null;
  let curtainSafetyTimer = null;
  let homeMarqueeDelayTimer = null;
  let homeProjectsPreloadTimer = null;
  let homeProjectsPreloadIdleId = null;
  let hasPreloadedProjects = false;
  const preloadedProjectImgs = [];
  let homeActiveVideoPool = [];

  function initHome(container) {
    const scope = container || document.querySelector(".home-section") || document;
    const section = (scope && scope.classList && scope.classList.contains("home-section")) ? scope : (scope ? scope.querySelector(".home-section") : null);
    if (!section) return;
    if (scope && scope._isHomeMounted) return;
    if (section && section._isHomeMounted) return;

    destroyHome();

    if (scope) {
      scope._isHomeMounted = true;
      scope._isMounted = true;
    }
    if (section) {
      section._isHomeMounted = true;
      section._isMounted = true;
    }
    homeScope = section;

    const BUNNY_CDN_HOST = "vz-ada4eb16-135.b-cdn.net";
    const MAX_VIDEO_SECONDS = 30;

    const MINIMUM_LOADER_TIME = 350;
    const MAX_SAFETY_TIME = 800;
    const MAX_ACTIVE_DECODERS = 4;

    const BASE_MARQUEE_SPEED = 0.55;
    const MARQUEE_DECEL_RATE = 0.16;
    const MARQUEE_ACCEL_RATE = 0.16;
    const MARQUEE_START_DELAY = 1500;

    const WHEEL_MULTIPLIER = 1.15;
    const WHEEL_SMOOTH_STAGE1 = 0.22;
    const WHEEL_SMOOTH_STAGE2 = 0.14;
    const DRAG_MULTIPLIER = 1.25;
    const DRAG_LERP_FACTOR = 0.14;
    const DRAG_MOMENTUM = 4.5;
    const MOBILE_SNAP_LERP = 0.15;

    const curtain = scope.querySelector(".home-curtain") || document.querySelector(".home-curtain");
    const wrapper = scope.querySelector(".home-track-wrapper") || scope.querySelector(".home-gallery-stage .w-dyn-list");
    const track = scope.querySelector(".home-track") || (wrapper ? wrapper.querySelector(".w-dyn-items") : null);
    const infoBox = scope.querySelector(".home-project-info") || document.querySelector(".home-project-info");
    const clientEl = scope.querySelector(".home-client-name") || document.querySelector(".home-client-name");
    const subtitleEl = scope.querySelector(".home-project-subtitle") || document.querySelector(".home-project-subtitle");

    if (!wrapper || !track) {
      if (curtain) curtain.classList.add("is-revealed");
      return;
    }

    homeAbortController = new AbortController();
    const { signal } = homeAbortController;

    const rawSlides = Array.from(track.children).filter(
      (el) => el.classList.contains("home-slide") || el.classList.contains("w-dyn-item")
    );
    if (!rawSlides.length) {
      if (curtain) curtain.classList.add("is-revealed");
      return;
    }

    const TOTAL_SETS = 3;
    const CENTER_SET = 1;
    const origCount = rawSlides.length;
    const centerStartIndex = CENTER_SET * origCount;
    const allSlides = [];
    const activeVideoPool = [];
    homeActiveVideoPool = activeVideoPool;

    let isMobile = checkIsMobile();
    let viewportW = window.innerWidth;
    let singleSetWidth = 0;
    let slideMetrics = [];
    let userInteracted = false;
    let isInitialLayoutDone = false;

    let currentX = 0;
    let targetX = 0;
    let rawTargetX = 0;
    let currentMarqueeSpeed = 0;
    let isWheelActive = false;
    let lastFrameTime = performance.now();
    let mobileIndex = centerStartIndex;
    let activeCenterSlide = null;
    let activeOrigIndex = -1;

    let isMarqueeDelayed = true;
    let wasTransitioning = false;

    function startMarqueeDelay() {
      if (homeMarqueeDelayTimer) clearTimeout(homeMarqueeDelayTimer);
      isMarqueeDelayed = true;
      homeMarqueeDelayTimer = setTimeout(() => {
        isMarqueeDelayed = false;
        homeMarqueeDelayTimer = null;
      }, MARQUEE_START_DELAY);
    }

    function scheduleProjectsPreload() {
      if (hasPreloadedProjects || signal.aborted) return;
      if (navigator.connection && navigator.connection.saveData) return;
      if (homeProjectsPreloadTimer || homeProjectsPreloadIdleId !== null) return;

      const runPreload = async () => {
        homeProjectsPreloadTimer = null;
        homeProjectsPreloadIdleId = null;
        if (hasPreloadedProjects || signal.aborted || window.__mgIsTransitioning) return;

        // Resolve /projects URL from the page nav if available
        let projectsUrl = "/projects";
        const navLinks = scope.querySelectorAll(".home-nav-links a[href], .navbar-home a[href]");
        for (let i = 0; i < navLinks.length; i++) {
          const href = navLinks[i].getAttribute("href") || "";
          try {
            const parsed = new URL(href, window.location.origin);
            if (parsed.origin === window.location.origin && parsed.pathname.replace(/\/+$/, "").endsWith("/projects")) {
              projectsUrl = parsed.pathname + parsed.search;
              break;
            }
          } catch (_) { }
        }

        try {
          hasPreloadedProjects = true;
          const fetchOpts = { signal };
          try {
            if ("priority" in Request.prototype) fetchOpts.priority = "low";
          } catch (_) { }
          const resp = await fetch(projectsUrl, fetchOpts);
          if (!resp.ok || signal.aborted) {
            hasPreloadedProjects = false;
            return;
          }
          const html = await resp.text();
          if (signal.aborted) {
            hasPreloadedProjects = false;
            return;
          }

          const doc = new DOMParser().parseFromString(html, "text/html");
          const candidates = Array.from(
            doc.querySelectorAll(".projects-track > .project-card, .projects-track > .w-dyn-item, .project-card")
          );
          const seenKeys = new Set();
          const ordered = [];

          for (let i = 0; i < candidates.length; i++) {
            const el = candidates[i];
            if (el.getAttribute("aria-hidden") === "true") continue;
            const imgEl = el.querySelector(".project-img") || el.querySelector("img");
            if (!imgEl) continue;

            const linkHref = (el.querySelector(".project-link")?.getAttribute("href") || "").toLowerCase().trim();
            const slug = linkHref.split("/").filter(Boolean).pop() || "";
            const numText = el.querySelector(".project-number-text, .project-num, .project-number")?.textContent?.trim() || "";
            const seq = parseInt(numText, 10);
            const key = slug || `${linkHref}|${numText}|${i}`;
            if (seenKeys.has(key)) continue;
            seenKeys.add(key);

            ordered.push({
              imgEl,
              seq: !isNaN(seq) && seq > 0 ? seq : 999999,
              order: i
            });
          }

          ordered.sort((a, b) => (a.seq - b.seq) || (a.order - b.order));
          const isDesktopView = window.innerWidth > 1024;
          const maxPreload = isDesktopView ? 6 : 3;
          const desktopMaxCardW = Math.max(420, Math.round(window.innerHeight * 0.75 * 1.45));
          const desktopSizes = `(max-width: 1024px) 100vw, ${desktopMaxCardW}px`;

          preloadedProjectImgs.length = 0;
          const targets = ordered.slice(0, maxPreload);
          for (let i = 0; i < targets.length; i++) {
            const { imgEl } = targets[i];
            const srcAttr = imgEl.getAttribute("src") || "";
            const srcsetAttr = imgEl.getAttribute("srcset") || "";
            if (!srcAttr && !srcsetAttr) continue;

            const pre = new Image();
            pre.decoding = "async";
            if (isDesktopView && srcsetAttr) {
              pre.sizes = desktopSizes;
            }
            // Set srcset before src so the browser fetches only the matching candidate once
            if (srcsetAttr) pre.srcset = srcsetAttr;
            if (srcAttr) pre.src = srcAttr;
            if (typeof pre.decode === "function") {
              pre.decode().catch(() => { });
            }
            preloadedProjectImgs.push(pre);
          }
        } catch (_) {
          if (!signal.aborted) {
            hasPreloadedProjects = false;
          }
        }
      };

      // Give Home's own curtain/images breathing room first
      homeProjectsPreloadTimer = setTimeout(() => {
        homeProjectsPreloadTimer = null;
        if (signal.aborted || hasPreloadedProjects) return;
        if (typeof window.requestIdleCallback === "function") {
          homeProjectsPreloadIdleId = window.requestIdleCallback(runPreload, { timeout: 2500 });
        } else {
          runPreload();
        }
      }, 600);
    }

    let isDragging = false;
    let dragDistance = 0;
    let curtainRevealed = !curtain || curtain.classList.contains("is-revealed");
    if (curtainRevealed) {
      if (scope && scope.classList) {
        scope.classList.add("is-marquee-active");
      }
      startMarqueeDelay();
      scheduleProjectsPreload();
    }
    const startTime = performance.now();

    function checkIsMobile() {
      const w = wrapper ? wrapper.clientWidth : window.innerWidth;
      const h = window.innerHeight;
      return w <= 767 || (w <= 1024 && h > w);
    }

    function getBunnyUrl(rawVal) {
      if (!rawVal) return "";
      const val = rawVal.trim();
      if (!val) return "";
      if (val.startsWith("http")) return val;
      const match = val.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
      const cleanId = match ? match[0] : val;
      return "https://" + BUNNY_CDN_HOST + "/" + cleanId + "/play_1080p.mp4";
    }

    function lockNaturalAspect(img, mediaWrap) {
      if (!img || !mediaWrap || isMobile || mediaWrap.classList.contains("is-fill") || (mediaWrap.closest && mediaWrap.closest(".is-fill"))) return;
      if (img.naturalWidth && img.naturalHeight) {
        mediaWrap.style.aspectRatio = img.naturalWidth + " / " + img.naturalHeight;
      }
    }

    function revealCurtain() {
      if (curtainRevealed) return;
      measureGeometry();
      curtainRevealed = true;
      if (curtain) {
        curtain.classList.add("is-revealed");
      }
      if (scope && scope.classList) {
        scope.classList.add("is-marquee-active");
      }
      startMarqueeDelay();
      scheduleProjectsPreload();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          measureGeometry();
        });
      });
    }

    if (curtain && !curtainRevealed && !window.__mgHomeEntranceActive) {
      curtainSafetyTimer = setTimeout(revealCurtain, MAX_SAFETY_TIME);
    }

    window.addEventListener(
      "mg-home-entrance-revealed",
      () => {
        revealCurtain();
      },
      { signal }
    );

    rawSlides.forEach((slide, idx) => {
      slide.classList.add("home-slide");
      slide.setAttribute("data-orig-index", String(idx));

      const fillFlag = slide.querySelector(".fill-screen-flag");
      const isFill = Boolean(fillFlag && !fillFlag.classList.contains("w-condition-invisible"));
      slide.classList.toggle("is-fill", isFill);

      const rawMediaWrap = slide.querySelector(".home-media-wrap");
      if (rawMediaWrap) {
        rawMediaWrap.classList.toggle("is-fill", isFill);
        if (isFill) {
          rawMediaWrap.style.aspectRatio = "";
        }
      }

      const fxRaw = slide.getAttribute("data-focus-x");
      const fyRaw = slide.getAttribute("data-focus-y");
      const fx = fxRaw !== null && fxRaw.trim() !== "" && !isNaN(fxRaw) ? parseFloat(fxRaw) + "%" : "50%";
      const fy = fyRaw !== null && fyRaw.trim() !== "" && !isNaN(fyRaw) ? parseFloat(fyRaw) + "%" : "50%";
      const objPos = fx + " " + fy;

      const link = slide.querySelector(".home-slide-link") || slide.querySelector("a");
      const slug = slide.getAttribute("data-slug");
      let projectUrl = slide.getAttribute("data-url") || "";

      if (link) {
        link.classList.add("home-slide-link");
        link.setAttribute("draggable", "false");
        if (link.getAttribute("href")) {
          projectUrl = link.getAttribute("href");
          link.removeAttribute("href");
        }
      }

      if (!projectUrl && slug) {
        projectUrl = "/projects/" + slug.trim();
      }

      if (projectUrl) {
        slide.setAttribute("data-project-url", projectUrl);
      }

      const mediaWrap = slide.querySelector(".home-media-wrap");
      const img = slide.querySelector(".home-media-img") || slide.querySelector("img");
      if (img) {
        img.classList.add("home-media-img");
        img.setAttribute("decoding", "async");
        img.setAttribute("draggable", "false");
        img.style.objectPosition = objPos;

        if (img.complete) {
          lockNaturalAspect(img, mediaWrap);
        } else {
          img.addEventListener("load", () => lockNaturalAspect(img, mediaWrap), { once: true });
        }
      }

      const embedWrap = slide.querySelector(".home-video-embed");
      const hasValidEmbed = !embedWrap || !embedWrap.classList.contains("w-condition-invisible");
      const video = slide.querySelector(".home-slide-video") || slide.querySelector("video");

      if (video && hasValidEmbed) {
        video.classList.add("home-slide-video");
        video.style.objectPosition = objPos;
        video.removeAttribute("poster");
        video.setAttribute("preload", "none");

        const rawId = video.getAttribute("data-video-id") || video.getAttribute("data-video-src");
        const resolvedUrl = getBunnyUrl(rawId);
        if (resolvedUrl) {
          video.setAttribute("data-resolved-src", resolvedUrl);
        }
      }
    });

    track.innerHTML = "";

    for (let s = 0; s < TOTAL_SETS; s++) {
      rawSlides.forEach((origSlide, idx) => {
        const clone = origSlide.cloneNode(true);
        if (s !== CENTER_SET) clone.setAttribute("aria-hidden", "true");

        const img = clone.querySelector(".home-media-img") || clone.querySelector("img");
        if (img) {
          img.setAttribute("loading", "eager");
          img.setAttribute("decoding", "async");
          if (s === CENTER_SET) {
            img.setAttribute("fetchpriority", "high");
          }
        }

        track.appendChild(clone);
        allSlides.push(clone);
      });
    }

    activeCenterSlide = allSlides[centerStartIndex] || allSlides[0];

    allSlides.forEach((slide) => {
      const mediaWrap = slide.querySelector(".home-media-wrap");
      const isFill = slide.classList.contains("is-fill");
      if (mediaWrap) {
        mediaWrap.classList.toggle("is-fill", isFill);
        if (isFill) {
          mediaWrap.style.aspectRatio = "";
        }
      }

      const img = slide.querySelector("img");
      if (img && mediaWrap && !isFill) {
        const origIdx = slide.getAttribute("data-orig-index");
        const applyAspect = () => {
          if (isMobile) return;
          if (img.naturalWidth && img.naturalHeight) {
            const ratio = img.naturalWidth + " / " + img.naturalHeight;
            if (origIdx !== null) {
              allSlides.forEach((s) => {
                if (s.getAttribute("data-orig-index") === origIdx) {
                  const w = s.querySelector(".home-media-wrap");
                  if (w && !s.classList.contains("is-fill")) {
                    w.style.aspectRatio = ratio;
                  }
                }
              });
            } else {
              mediaWrap.style.aspectRatio = ratio;
            }
            measureGeometry();
          }
        };

        if (img.complete && img.naturalWidth) {
          applyAspect();
        } else {
          img.addEventListener("load", applyAspect, { once: true });
        }
      }

      const video = slide.querySelector(".home-slide-video") || slide.querySelector("video");
      if (!video) return;

      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.setAttribute("webkit-playsinline", "true");
      video.setAttribute("muted", "");
      video.setAttribute("loop", "");
      video.setAttribute("controlsList", "nodownload");
      video.setAttribute("disablePictureInPicture", "true");
      video.setAttribute("oncontextmenu", "return false;");
      video.setAttribute("draggable", "false");

      video.addEventListener("playing", () => {
        slide.classList.add("is-video-playing");
      }, { signal });

      video.addEventListener("timeupdate", () => {
        if (video.currentTime >= MAX_VIDEO_SECONDS) {
          video.currentTime = 0.05;
        }
      }, { signal });

      const FALLBACK_QUALITIES = ["play_1080p.mp4", "play_720p.mp4", "play_480p.mp4", "play_360p.mp4"];
      video.addEventListener("error", () => {
        if (signal.aborted) return;
        const currentSrc = video.getAttribute("src") || "";
        if (!currentSrc) return;
        const currentIdx = FALLBACK_QUALITIES.findIndex((q) => currentSrc.includes(q));
        if (currentIdx === -1 || currentIdx >= FALLBACK_QUALITIES.length - 1) return;

        const nextUrl = currentSrc.replace(FALLBACK_QUALITIES[currentIdx], FALLBACK_QUALITIES[currentIdx + 1]);
        video.setAttribute("data-resolved-src", nextUrl);
        const metric = slideMetrics.find((item) => item && item.video === video);
        if (metric) metric.videoSrc = nextUrl;

        const isNearScreen = metric
          ? ((metric.left + currentX + metric.width) > -150 && (metric.left + currentX) < viewportW + 150)
          : false;
        const poolIdx = activeVideoPool.findIndex((p) => p && p.video === video);
        if (!isNearScreen || poolIdx === -1 || window.__mgIsTransitioning) {
          if (poolIdx !== -1) activeVideoPool.splice(poolIdx, 1);
          if (!video.paused) video.pause();
          video.removeAttribute("src");
          video.load();
          slide.classList.remove("is-video-playing");
          return;
        }

        video.src = nextUrl;
        video.load();
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => { });
        }
      }, { signal });
    });

    function getRestoredCenterSlide() {
      let restoreSlug = "";
      let restoreUrl = "";
      try {
        if (sessionStorage.getItem("mg_restore_from_detail") !== "true") {
          return null;
        }
        restoreSlug = (sessionStorage.getItem("mg_restore_project_slug") || "").trim().toLowerCase();
        restoreUrl = (sessionStorage.getItem("mg_restore_project_url") || "").trim().toLowerCase();
      } catch (_) { }

      if (!restoreSlug && !restoreUrl) return null;

      const centerSlides = allSlides.slice(centerStartIndex, centerStartIndex + origCount);
      const matched = centerSlides.find((s) => {
        const sSlug = (s.getAttribute("data-slug") || "").trim().toLowerCase();
        const sUrl = (s.getAttribute("data-project-url") || "").trim().toLowerCase();
        return (
          (restoreSlug && sSlug === restoreSlug) ||
          (restoreUrl && (sUrl.includes(restoreUrl) || restoreUrl.includes(sSlug)))
        );
      }) || null;

      if (matched) {
        try {
          sessionStorage.removeItem("mg_restore_from_detail");
          sessionStorage.removeItem("mg_restore_project_slug");
          sessionStorage.removeItem("mg_restore_project_url");
        } catch (_) { }
      }
      return matched;
    }

    function measureGeometry() {
      const wasMobile = isMobile;
      isMobile = checkIsMobile();
      viewportW = wrapper ? wrapper.clientWidth : (document.documentElement.clientWidth || window.innerWidth);

      if (isMobile) {
        const slideW = viewportW;
        allSlides.forEach((el) => {
          el.style.setProperty("width", slideW + "px", "important");
          el.style.setProperty("min-width", slideW + "px", "important");
          el.style.setProperty("max-width", slideW + "px", "important");
          el.style.setProperty("flex", "0 0 " + slideW + "px", "important");
          const mw = el.querySelector(".home-media-wrap");
          if (mw) mw.style.aspectRatio = "";
        });

        const trackRect = track.getBoundingClientRect();
        slideMetrics = allSlides.map((el, idx) => {
          const elRect = el.getBoundingClientRect();
          const left = (typeof el.offsetLeft === "number" && el.offsetParent === track)
            ? el.offsetLeft
            : (elRect.left - trackRect.left);
          const w = elRect.width || slideW;
          const video = el.querySelector(".home-slide-video") || el.querySelector("video");
          const videoSrc = video ? video.getAttribute("data-resolved-src") || "" : "";
          return {
            el: el,
            left: left,
            width: w,
            center: left + w * 0.5,
            origIndex: parseInt(el.getAttribute("data-orig-index") || "0", 10),
            video: videoSrc ? video : null,
            videoSrc: videoSrc
          };
        });

        const set1Start = slideMetrics[origCount];
        const set0Start = slideMetrics[0];
        singleSetWidth = (set1Start && set0Start && (set1Start.left - set0Start.left) > 0)
          ? (set1Start.left - set0Start.left)
          : (origCount * slideW);

        if (!isInitialLayoutDone) {
          const restoredSlide = getRestoredCenterSlide();
          mobileIndex = restoredSlide ? allSlides.indexOf(restoredSlide) : centerStartIndex;
          activeCenterSlide = allSlides[mobileIndex];
          const curMetric = slideMetrics[mobileIndex] || slideMetrics[centerStartIndex] || slideMetrics[0];
          targetX = curMetric ? -curMetric.left : -mobileIndex * slideW;
          rawTargetX = targetX;
          currentX = targetX;
          track.style.transform = "translate3d(" + currentX.toFixed(2) + "px, 0, 0)";
          updateActiveProject(true);
          manageVideoPlayback();
          isInitialLayoutDone = true;
        } else if (wasMobile !== isMobile) {
          const currentActiveIdx = allSlides.indexOf(activeCenterSlide);
          mobileIndex = currentActiveIdx !== -1 ? currentActiveIdx : centerStartIndex;
          const curMetric = slideMetrics[mobileIndex] || slideMetrics[centerStartIndex] || slideMetrics[0];
          targetX = curMetric ? -curMetric.left : -mobileIndex * slideW;
          rawTargetX = targetX;
          currentX = targetX;
          track.style.transform = "translate3d(" + currentX.toFixed(2) + "px, 0, 0)";
        } else {
          const curMetric = slideMetrics[mobileIndex] || slideMetrics[centerStartIndex] || slideMetrics[0];
          targetX = curMetric ? -curMetric.left : -mobileIndex * slideW;
          rawTargetX = targetX;
        }
      } else {
        if (wasMobile) {
          allSlides.forEach((el) => {
            el.style.removeProperty("width");
            el.style.removeProperty("min-width");
            el.style.removeProperty("max-width");
            el.style.removeProperty("flex");
          });
        }
        const computedGap = parseFloat(window.getComputedStyle(track).columnGap || window.getComputedStyle(track).gap);
        const gap = !isNaN(computedGap) ? computedGap : 5;
        let runningLeft = 0;

        const prevMetric = activeCenterSlide ? slideMetrics.find((m) => m.el === activeCenterSlide) : null;
        const hasPrevMetric = Boolean(prevMetric);
        const prevCurrOffset = hasPrevMetric ? viewportW * 0.5 - currentX - prevMetric.center : 0;
        const prevTargOffset = hasPrevMetric ? viewportW * 0.5 - targetX - prevMetric.center : 0;

        slideMetrics = allSlides.map((el) => {
          const isFillSlide = el.classList.contains("is-fill");
          let w = isFillSlide ? Math.round(viewportW * 1.02) : el.getBoundingClientRect().width;
          if (!isFillSlide && w < 40) {
            w = Math.round(viewportW * 0.55);
          }
          const video = el.querySelector(".home-slide-video") || el.querySelector("video");
          const videoSrc = video ? video.getAttribute("data-resolved-src") || "" : "";

          const metric = {
            el: el,
            left: runningLeft,
            width: w,
            center: runningLeft + w * 0.5,
            origIndex: parseInt(el.getAttribute("data-orig-index") || "0", 10),
            video: videoSrc ? video : null,
            videoSrc: videoSrc
          };
          runningLeft += w + gap;
          return metric;
        });

        const set1Start = slideMetrics[origCount];
        const set0Start = slideMetrics[0];
        singleSetWidth = set1Start ? set1Start.left - set0Start.left : runningLeft / TOTAL_SETS;

        if (singleSetWidth <= 0) return;

        if (!isInitialLayoutDone) {
          const restoredSlide = getRestoredCenterSlide();
          const targetMetric =
            (restoredSlide && slideMetrics.find((m) => m.el === restoredSlide)) ||
            slideMetrics.find((m) => m.el === activeCenterSlide) ||
            slideMetrics[centerStartIndex] ||
            slideMetrics[0];

          if (targetMetric) {
            activeCenterSlide = targetMetric.el;
            currentX = viewportW * 0.5 - targetMetric.center;
            targetX = currentX;
            rawTargetX = currentX;
            track.style.transform = "translate3d(" + currentX.toFixed(2) + "px, 0, 0)";
            updateActiveProject(true);
            manageVideoPlayback();
            isInitialLayoutDone = true;
          }
        } else if (wasMobile !== isMobile) {
          const newMetric = slideMetrics.find((m) => m.el === activeCenterSlide) || slideMetrics[centerStartIndex];
          if (newMetric) {
            activeCenterSlide = newMetric.el;
            currentX = viewportW * 0.5 - newMetric.center;
            targetX = currentX;
            rawTargetX = currentX;
            track.style.transform = "translate3d(" + currentX.toFixed(2) + "px, 0, 0)";
          }
        } else {
          const newMetric = activeCenterSlide ? slideMetrics.find((m) => m.el === activeCenterSlide) : null;
          if (newMetric && hasPrevMetric) {
            currentX = viewportW * 0.5 - (newMetric.center + prevCurrOffset);
            targetX = viewportW * 0.5 - (newMetric.center + prevTargOffset);
            rawTargetX = targetX;
            track.style.transform = "translate3d(" + currentX.toFixed(2) + "px, 0, 0)";
          }
        }
      }
    }

    if ("ResizeObserver" in window) {
      homeResizeObserver = new ResizeObserver(() => {
        measureGeometry();
      });
      if (wrapper) {
        homeResizeObserver.observe(wrapper);
      }
    }

    measureGeometry();
    requestAnimationFrame(measureGeometry);
    window.addEventListener("resize", measureGeometry, { passive: true, signal });

    const initialSlideIndices = [];
    for (let i = 0; i < origCount; i++) {
      initialSlideIndices.push(centerStartIndex + i);
    }

    const decodePromises = initialSlideIndices.map((idx) => {
      const slide = allSlides[idx];
      if (!slide) return Promise.resolve();
      const img = slide.querySelector("img");
      if (img) {
        const mediaWrap = slide.querySelector(".home-media-wrap");
        if (img.complete && img.naturalWidth > 0) {
          lockNaturalAspect(img, mediaWrap);
          return Promise.resolve();
        }
        if (typeof img.decode === "function") {
          // Cap image decode at 200ms so Safari never hangs curtain reveal
          const timeoutCap = new Promise((res) => setTimeout(res, 200));
          return Promise.race([
            img.decode().then(() => { lockNaturalAspect(img, mediaWrap); }),
            timeoutCap
          ]).catch(() => { });
        }
        return new Promise((res) => {
          const done = () => { lockNaturalAspect(img, mediaWrap); res(); };
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", res, { once: true });
          setTimeout(res, 200);
        });
      }
      return Promise.resolve();
    });

    if (!window.__mgHomeEntranceActive) {
      curtainSafetyTimer = setTimeout(revealCurtain, MAX_SAFETY_TIME);
      Promise.allSettled(decodePromises).then(() => {
        clearTimeout(curtainSafetyTimer);
        measureGeometry();
        const elapsed = performance.now() - startTime;
        const remainingHold = Math.max(0, MINIMUM_LOADER_TIME - elapsed);
        setTimeout(() => {
          measureGeometry();
          revealCurtain();
        }, remainingHold);
      });
    } else {
      Promise.allSettled(decodePromises).then(() => {
        measureGeometry();
      });
    }

    function syncClonesOnWrap(direction) {
      const fromSet = direction > 0 ? 2 : 0;
      const toSet = CENTER_SET;

      for (let j = 0; j < origCount; j++) {
        const fromSlide = allSlides[fromSet * origCount + j];
        const toSlide = allSlides[toSet * origCount + j];
        if (!fromSlide || !toSlide) continue;

        const fromVid = fromSlide.querySelector(".home-slide-video") || fromSlide.querySelector("video");
        const toVid = toSlide.querySelector(".home-slide-video") || toSlide.querySelector("video");
        if (!fromVid || !toVid) continue;

        const resolvedSrc = fromVid.getAttribute("data-resolved-src") || toVid.getAttribute("data-resolved-src");
        if (!resolvedSrc) continue;

        const time = fromVid.currentTime;
        const wasPlaying = !fromVid.paused;

        if (toVid.getAttribute("src") !== resolvedSrc) {
          toVid.src = resolvedSrc;
        }

        try {
          if (time > 0.05 && time < MAX_VIDEO_SECONDS) {
            toVid.currentTime = time;
          }
        } catch (e) { }

        if (wasPlaying) {
          toSlide.classList.add("is-video-playing");
          toVid.muted = true;
          toVid.defaultMuted = true;
          toVid.play().catch(() => { });
          fromVid.pause();
          fromSlide.classList.remove("is-video-playing");
        }
      }
    }

    function wrapTrack() {
      if (singleSetWidth <= 0) return;

      if (isMobile) {
        if (mobileIndex >= (CENTER_SET + 1) * origCount) {
          mobileIndex -= origCount;
          const shift = singleSetWidth;
          currentX += shift;
          targetX += shift;
          rawTargetX += shift;
          syncClonesOnWrap(+1);
          const closest = getClosestSlide(currentX);
          if (closest) activeCenterSlide = closest.el;
        } else if (mobileIndex < (CENTER_SET - 1) * origCount) {
          mobileIndex += origCount;
          const shift = singleSetWidth;
          currentX -= shift;
          targetX -= shift;
          rawTargetX -= shift;
          syncClonesOnWrap(-1);
          const closest = getClosestSlide(currentX);
          if (closest) activeCenterSlide = closest.el;
        }
      } else {
        const centerSetFirst = slideMetrics[centerStartIndex];
        const centerRef = centerSetFirst ? viewportW * 0.5 - centerSetFirst.center : -singleSetWidth * CENTER_SET;

        const diff = currentX - centerRef;
        const wrapThreshold = singleSetWidth * 0.85;

        if (diff > wrapThreshold) {
          currentX -= singleSetWidth;
          targetX -= singleSetWidth;
          rawTargetX -= singleSetWidth;
          syncClonesOnWrap(-1);
          const closest = getClosestSlide(currentX);
          if (closest) activeCenterSlide = closest.el;
        } else if (diff < -wrapThreshold) {
          currentX += singleSetWidth;
          targetX += singleSetWidth;
          rawTargetX += singleSetWidth;
          syncClonesOnWrap(+1);
          const closest = getClosestSlide(currentX);
          if (closest) activeCenterSlide = closest.el;
        }
      }
    }

    function getClosestSlide(refX) {
      if (!slideMetrics.length) return null;
      const screenMidInTrack = viewportW * 0.5 - refX;
      let best = slideMetrics[0];
      let minDist = Infinity;

      for (let i = 0; i < slideMetrics.length; i++) {
        const d = Math.abs(slideMetrics[i].center - screenMidInTrack);
        if (d < minDist) {
          minDist = d;
          best = slideMetrics[i];
        }
      }
      return best;
    }

    function updateActiveProject(instant) {
      let closest = null;
      if (isMobile) {
        closest = slideMetrics[mobileIndex] || slideMetrics[0];
      } else {
        closest = getClosestSlide(currentX);
      }
      if (!closest) return;

      activeCenterSlide = closest.el;

      if (activeOrigIndex !== closest.origIndex) {
        activeOrigIndex = closest.origIndex;
        const slideEl = closest.el;
        const clientName = slideEl.getAttribute("data-client") || "";
        const subtitle = slideEl.getAttribute("data-subtitle") || "";
        const targetHref = slideEl.getAttribute("data-project-url") || "";
        const slug = slideEl.getAttribute("data-slug") || "";

        if (infoBox && targetHref) {
          infoBox.setAttribute("href", targetHref);
        }

        if (instant || !infoBox) {
          if (clientEl) clientEl.textContent = clientName;
          if (subtitleEl) subtitleEl.textContent = subtitle;
        } else {
          infoBox.classList.add("is-switching");
          clearTimeout(fadeTimer);
          fadeTimer = setTimeout(() => {
            if (clientEl) clientEl.textContent = clientName;
            if (subtitleEl) subtitleEl.textContent = subtitle;
            infoBox.classList.remove("is-switching");
          }, 140);
        }
      }
    }

    function manageVideoPlayback() {
      if (!slideMetrics.length) return;
      if (window.__mgIsTransitioning) return;

      const BUFFER = 150;
      const screenLeftBound = -BUFFER;
      const screenRightBound = viewportW + BUFFER;

      const activeIndices = [];
      slideMetrics.forEach((m, idx) => {
        if (!m.video || !m.videoSrc) return;
        const screenLeft = m.left + currentX;
        const screenRight = screenLeft + m.width;
        if (screenRight > screenLeftBound && screenLeft < screenRightBound) {
          activeIndices.push(idx);
        }
      });

      // Pause videos that are out of view without stripping src (so their currentTime is naturally retained!)
      for (let i = 0; i < activeVideoPool.length; i++) {
        const item = activeVideoPool[i];
        if (!activeIndices.includes(item.index)) {
          if (item.video && !item.video.paused) {
            item.video.pause();
          }
          if (item.el) {
            item.el.classList.remove("is-video-playing");
          }
        }
      }

      // Mount and resume all visible / near-screen videos from where they left off
      activeIndices.forEach((idx) => {
        const m = slideMetrics[idx];
        if (!m || !m.video) return;

        const isMounted = activeVideoPool.some((p) => p.index === idx);

        if (!isMounted) {
          // Enforce MAX_ACTIVE_DECODERS before mounting a new video
          while (activeVideoPool.length >= MAX_ACTIVE_DECODERS) {
            const offScreenIdx = activeVideoPool.findIndex((p) => !activeIndices.includes(p.index));
            if (offScreenIdx === -1) break;
            const evicted = activeVideoPool.splice(offScreenIdx, 1)[0];
            if (evicted && evicted.video) {
              if (!evicted.video.paused) evicted.video.pause();
              evicted.video.removeAttribute("src");
              evicted.video.load();
              if (evicted.el) {
                evicted.el.classList.remove("is-video-playing");
              }
            }
          }

          if (m.video.getAttribute("src") !== m.videoSrc) {
            m.video.src = m.videoSrc;
            m.video.load();
          }

          activeVideoPool.push({ index: idx, video: m.video, el: m.el });
        }

        if (m.video.readyState >= 2) {
          m.el.classList.add("is-video-playing");
        }

        if (m.video.paused) {
          m.video.muted = true;
          m.video.defaultMuted = true;
          const playPromise = m.video.play();
          if (playPromise !== undefined) {
            playPromise.catch(() => { });
          }
        }
      });
    }

    function stepSlide(dir) {
      userInteracted = true;
      if (isMarqueeDelayed) {
        isMarqueeDelayed = false;
        if (homeMarqueeDelayTimer) {
          clearTimeout(homeMarqueeDelayTimer);
          homeMarqueeDelayTimer = null;
        }
      }
      if (isMobile) {
        mobileIndex = Math.max(0, Math.min(allSlides.length - 1, mobileIndex + dir));
        const targetMetric = slideMetrics[mobileIndex];
        targetX = targetMetric ? -targetMetric.left : -mobileIndex * viewportW;
        rawTargetX = targetX;
      } else {
        const closest = getClosestSlide(targetX);
        if (!closest) return;
        const curIdx = slideMetrics.indexOf(closest);
        const nextIdx = Math.max(0, Math.min(slideMetrics.length - 1, curIdx + dir));
        const nextMetric = slideMetrics[nextIdx];
        if (nextMetric) {
          rawTargetX = viewportW * 0.5 - nextMetric.center;
          targetX = rawTargetX;
        }
      }
    }

    window.addEventListener(
      "wheel",
      (e) => {
        if (isMobile) return;
        if (e.ctrlKey || e.metaKey) return;

        userInteracted = true;
        if (isMarqueeDelayed) {
          isMarqueeDelayed = false;
          if (homeMarqueeDelayTimer) {
            clearTimeout(homeMarqueeDelayTimer);
            homeMarqueeDelayTimer = null;
          }
        }
        e.preventDefault();

        let delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (e.deltaMode === 1) delta *= 32;
        else if (e.deltaMode === 2) delta *= window.innerHeight;
        if (Math.abs(delta) < 0.2) return;

        if (!isWheelActive) {
          isWheelActive = true;
        }
        clearTimeout(wheelIdleTimer);
        wheelIdleTimer = setTimeout(() => {
          isWheelActive = false;
        }, 140);

        const clampedDelta = Math.sign(delta) * Math.min(Math.abs(delta), 120);
        rawTargetX -= clampedDelta * WHEEL_MULTIPLIER;
      },
      { passive: false, signal }
    );

    let startX = 0;
    let lastX = 0;
    let velocityX = 0;

    function isInteractiveUI(target) {
      if (!target || !target.closest) return false;
      return Boolean(
        target.closest(
          ".navbar-home a, .navbar-home button, .home-logo a, .home-nav-links a, .home-project-info"
        )
      );
    }

    window.addEventListener("dragstart", (e) => e.preventDefault(), { signal });

    window.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (isInteractiveUI(e.target)) return;

      userInteracted = true;
      if (isMarqueeDelayed) {
        isMarqueeDelayed = false;
        if (homeMarqueeDelayTimer) {
          clearTimeout(homeMarqueeDelayTimer);
          homeMarqueeDelayTimer = null;
        }
      }
      isDragging = true;
      isWheelActive = false;
      clearTimeout(wheelIdleTimer);
      dragDistance = 0;
      startX = e.clientX;
      lastX = e.clientX;
      velocityX = 0;
      rawTargetX = targetX;
      wrapper.classList.add("is-dragging");
    }, { signal });

    window.addEventListener("pointermove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      dragDistance += Math.abs(dx);
      lastX = e.clientX;
      velocityX = dx;

      if (isMobile) {
        rawTargetX += dx;
        targetX = rawTargetX;
      } else {
        rawTargetX += dx * DRAG_MULTIPLIER;
        targetX = rawTargetX;
      }
    }, { passive: true, signal });

    function onPointerEnd(e) {
      if (!isDragging) return;
      isDragging = false;
      wrapper.classList.remove("is-dragging");

      const endX = typeof e.clientX === "number" && e.clientX !== 0 ? e.clientX : lastX;

      if (isMobile) {
        const swipeDelta = endX - startX;
        if (dragDistance > 14) {
          if (swipeDelta < -35 || velocityX < -2.5) {
            stepSlide(1);
          } else if (swipeDelta > 35 || velocityX > 2.5) {
            stepSlide(-1);
          } else {
            stepSlide(0);
          }
        } else {
          if (startX < viewportW * 0.5) {
            stepSlide(-1);
          } else {
            stepSlide(1);
          }
        }
      } else {
        if (dragDistance > 8 && Math.abs(velocityX) > 1.2) {
          rawTargetX += velocityX * DRAG_MOMENTUM;
        }
      }
    }

    window.addEventListener("pointerup", onPointerEnd, { passive: true, signal });
    window.addEventListener("pointercancel", onPointerEnd, { passive: true, signal });

    window.addEventListener("keydown", (e) => {
      if (isMarqueeDelayed) {
        isMarqueeDelayed = false;
        if (homeMarqueeDelayTimer) {
          clearTimeout(homeMarqueeDelayTimer);
          homeMarqueeDelayTimer = null;
        }
      }
      if (e.key === "ArrowRight") stepSlide(1);
      else if (e.key === "ArrowLeft") stepSlide(-1);
    }, { signal });

    let lastActiveCheck = 0;
    let lastVideoCheck = 0;
    let lastRenderedX = null;

    function rafLoop(now) {
      if (window.__mgIsTransitioning) {
        wasTransitioning = true;
        lastFrameTime = now;
        homeRafId = requestAnimationFrame(rafLoop);
        return;
      }

      if (wasTransitioning) {
        wasTransitioning = false;
        startMarqueeDelay();
      }

      const dt = Math.min(34, Math.max(4, now - lastFrameTime));
      lastFrameTime = now;
      const dtScale = dt / 16.667;

      if (singleSetWidth > 0) {
        wrapTrack();

        if (!isMobile) {
          const isMarqueePausedClass = Boolean(
            scope && scope.classList && scope.classList.contains("is-marquee-paused")
          );

          if (isMarqueePausedClass) {
            currentMarqueeSpeed = 0;
            rawTargetX = currentX;
            targetX = currentX;
          } else if (isMarqueeDelayed) {
            currentMarqueeSpeed = 0;
          }

          const isPaused = !curtainRevealed || isMarqueeDelayed || isDragging || isWheelActive || isMarqueePausedClass;
          const desiredMarqueeSpeed = isPaused ? 0 : BASE_MARQUEE_SPEED;

          const rate = isPaused ? MARQUEE_DECEL_RATE : MARQUEE_ACCEL_RATE;
          const speedAlpha = 1 - Math.pow(1 - rate, dtScale);
          currentMarqueeSpeed += (desiredMarqueeSpeed - currentMarqueeSpeed) * speedAlpha;

          rawTargetX -= currentMarqueeSpeed * dtScale;

          if (isDragging) {
            targetX = rawTargetX;
            const dragAlpha = 1 - Math.pow(1 - DRAG_LERP_FACTOR, dtScale);
            currentX += (targetX - currentX) * dragAlpha;
          } else {
            const stage1Alpha = 1 - Math.pow(1 - WHEEL_SMOOTH_STAGE1, dtScale);
            const stage2Alpha = 1 - Math.pow(1 - WHEEL_SMOOTH_STAGE2, dtScale);
            targetX += (rawTargetX - targetX) * stage1Alpha;
            currentX += (targetX - currentX) * stage2Alpha;
          }
        } else {
          currentMarqueeSpeed = 0;
          const lerpFactor = isDragging ? 0.35 : MOBILE_SNAP_LERP;
          const mobileAlpha = 1 - Math.pow(1 - lerpFactor, dtScale);
          currentX += (targetX - currentX) * mobileAlpha;
        }

        if (lastRenderedX === null || Math.abs(currentX - lastRenderedX) >= 0.01) {
          lastRenderedX = currentX;
          track.style.transform = "translate3d(" + currentX.toFixed(2) + "px, 0, 0)";
        }

        if (!window.__mgIsTransitioning) {
          if (isDragging || now - lastActiveCheck > 100) {
            lastActiveCheck = now;
            updateActiveProject(false);
          }
          if (now - lastVideoCheck > 100) {
            lastVideoCheck = now;
            manageVideoPlayback();
          }
        }
      }

      homeRafId = requestAnimationFrame(rafLoop);
    }

    window.addEventListener("mg-transition-complete", () => {
      manageVideoPlayback();
    }, { signal });

    homeRafId = requestAnimationFrame(rafLoop);
  }

  function destroyHome() {
    if (homeScope) {
      homeScope._isHomeMounted = false;
      homeScope._isMounted = false;
      if (homeScope.classList) {
        homeScope.classList.remove("is-marquee-active");
      }
      homeScope = null;
    }
    if (homeRafId) {
      cancelAnimationFrame(homeRafId);
      homeRafId = null;
    }
    if (homeAbortController) {
      homeAbortController.abort();
      homeAbortController = null;
    }
    if (homeResizeObserver) {
      homeResizeObserver.disconnect();
      homeResizeObserver = null;
    }
    if (wheelIdleTimer) {
      clearTimeout(wheelIdleTimer);
      wheelIdleTimer = null;
    }
    if (fadeTimer) {
      clearTimeout(fadeTimer);
      fadeTimer = null;
    }
    if (curtainSafetyTimer) {
      clearTimeout(curtainSafetyTimer);
      curtainSafetyTimer = null;
    }
    if (homeMarqueeDelayTimer) {
      clearTimeout(homeMarqueeDelayTimer);
      homeMarqueeDelayTimer = null;
    }
    if (homeProjectsPreloadTimer) {
      clearTimeout(homeProjectsPreloadTimer);
      homeProjectsPreloadTimer = null;
    }
    if (homeProjectsPreloadIdleId !== null && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(homeProjectsPreloadIdleId);
      homeProjectsPreloadIdleId = null;
    }
    homeActiveVideoPool.forEach((item) => {
      if (item.video) {
        if (!item.video.paused) item.video.pause();
        item.video.removeAttribute("src");
        item.video.load();
        if (item.el) item.el.classList.remove("is-video-playing");
      }
    });
    homeActiveVideoPool.length = 0;
  }

  window.initHome = initHome;
  window.destroyHome = destroyHome;

  // Auto-boot if page loaded directly
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      if (document.querySelector(".home-section")) initHome();
    });
  } else {
    if (document.querySelector(".home-section")) initHome();
  }
})();