/**
 * Milena Gorum - Project Details Template Page Engine
 * Hosted on Cloudflare Pages (project-detail.js)
 */

(function () {
    let detailAbortController = null;
    let detailScope = null;
    let mainSwiperInstance = null;
    let thumbSwiperInstance = null;
    let drawerMatchMedia = null;
    let drawerTimeline = null;
    let detailsMarqueeTimeline = null;

    function initProjectDetails(container) {
        const scope = container || document.querySelector(".gallery-section") || document;
        const gallerySection = scope.classList?.contains("gallery-section") ? scope : scope.querySelector(".gallery-section");
        const mainEl = scope.querySelector(".main-swiper");
        const thumbEl = scope.querySelector(".thumb-swiper");
        const drawer = scope.querySelector(".bottom-stage");
        const topSeqContainer = scope.querySelector(".top-sequence-list");
        const backLink = scope.querySelector(".back-link");

        if (!mainEl || !thumbEl) return;
        if (scope && scope._isDetailsMounted) return;
        destroyProjectDetails();
        if (scope) scope._isDetailsMounted = true;
        detailScope = scope;

        detailAbortController = new AbortController();
        const { signal } = detailAbortController;

        const DESKTOP_SWIPE_SPEED = 750;
        const MOBILE_SWIPE_SPEED = 400;
        const BUNNY_STREAM_BASE = "https://vz-ada4eb16-135.b-cdn.net";

        const padTwoDigits = (val) => {
            if (val === undefined || val === null) return "";
            const str = String(val).trim();
            if (!str) return "";
            return /^\d+$/.test(str) ? str.padStart(2, "0") : str;
        };

        // Ensure back-link has proper accessible attributes and safe fallback href
        if (backLink) {
            backLink.setAttribute("href", "/projects");
            backLink.setAttribute("role", "button");
            backLink.setAttribute("aria-label", "Back to projects");
        }

        const prjNum = gallerySection?.getAttribute("data-project-number") || "";
        const currentSlug = window.location.pathname.split("/").filter(Boolean).pop() || "";
        if (currentSlug && currentSlug !== "projects") {
            try {
                sessionStorage.setItem("mg_restore_project_slug", currentSlug);
                sessionStorage.setItem("mg_restore_project_url", window.location.pathname);
                if (prjNum) sessionStorage.setItem("mg_restore_project_num", prjNum);
            } catch (_) { }
        }

        window.addEventListener("pagehide", () => {
            try {
                const s = window.location.pathname.split("/").filter(Boolean).pop() || "";
                const n = gallerySection?.getAttribute("data-project-number") || "";
                if (s && s !== "projects") {
                    sessionStorage.setItem("mg_restore_project_slug", s);
                    sessionStorage.setItem("mg_restore_project_url", window.location.pathname);
                    sessionStorage.setItem("mg_restore_from_detail", "true");
                    sessionStorage.setItem("mg_index_restore_from_detail", "true");
                    if (n) sessionStorage.setItem("mg_restore_project_num", n);
                }
            } catch (_) { }
        }, { signal });

        const navigateToProjects = () => {
            const targetUrl = "/projects";
            if (typeof barba !== "undefined" && typeof barba.go === "function") {
                if (barba.transitions && barba.transitions.isRunning) {
                    setTimeout(() => {
                        if (barba.transitions && !barba.transitions.isRunning) {
                            try { barba.go(targetUrl); return; } catch (_) { }
                        }
                        window.location.href = targetUrl;
                    }, 100);
                    return;
                }
                try {
                    barba.go(targetUrl);
                    return;
                } catch (err) {
                    console.warn("[Project Details] barba.go failed:", err);
                }
            }
            window.location.href = targetUrl;
        };

        const goBack = (e) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }

            // Preserve current project so Homepage and Projects can restore to this exact slide
            try {
                const currentSlug = window.location.pathname.split("/").filter(Boolean).pop() || "";
                const n = gallerySection?.getAttribute("data-project-number") || "";
                if (currentSlug) {
                    sessionStorage.setItem("mg_restore_project_slug", currentSlug);
                    sessionStorage.setItem("mg_restore_project_url", window.location.pathname);
                    sessionStorage.setItem("mg_restore_from_detail", "true");
                    sessionStorage.setItem("mg_index_restore_from_detail", "true");
                    if (n) sessionStorage.setItem("mg_restore_project_num", n);
                }
            } catch (_) { }

            // Determine if the user navigated to this page within this site session
            let hasInternalHistory = false;
            try {
                const navCount = parseInt(sessionStorage.getItem("mg_session_history_count") || "0", 10);
                if (window.__mgHasInternalHistory || navCount > 0) {
                    hasInternalHistory = true;
                }
            } catch (_) { }

            // Check if document.referrer came from the same host (and is not a self-refresh)
            if (!hasInternalHistory && document.referrer) {
                try {
                    const refUrl = new URL(document.referrer);
                    if (refUrl.host === window.location.host && refUrl.pathname !== window.location.pathname) {
                        hasInternalHistory = true;
                    }
                } catch (_) { }
            }

            const canGoBack = hasInternalHistory && window.history.length > 1;

            if (canGoBack) {
                // Works like a browser back button
                let didNavigate = false;
                const onPageExit = () => { didNavigate = true; };
                window.addEventListener("pagehide", onPageExit, { once: true });
                window.addEventListener("popstate", onPageExit, { once: true });

                window.history.back();

                // Safety fallback: If history.back did not change the page within 350ms, navigate to /projects
                setTimeout(() => {
                    window.removeEventListener("pagehide", onPageExit);
                    window.removeEventListener("popstate", onPageExit);
                    if (!didNavigate && window.location.pathname.indexOf("/projects/") !== -1) {
                        navigateToProjects();
                    }
                }, 350);
            } else {
                // Direct URL entry (or no internal history): by default go to /projects
                navigateToProjects();
            }
        };

        if (backLink) {
            backLink.addEventListener("click", goBack, { signal });
        }

        const extractVideoId = (input) => {
            if (!input) return "";
            const trimmed = input.trim();
            const idMatch = trimmed.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
            return idMatch ? idMatch[0] : trimmed;
        };

        const ensureVideoReady = (videoEl) => {
            if (!videoEl || videoEl._isPrepared) return;
            const rawInput =
                videoEl.getAttribute("data-video-id") ||
                videoEl.getAttribute("data-src") ||
                videoEl.querySelector("source")?.getAttribute("src") ||
                "";
            if (!rawInput.trim()) return;

            const videoId = extractVideoId(rawInput);
            videoEl.playsInline = true;
            videoEl.setAttribute("playsinline", "");
            videoEl.setAttribute("webkit-playsinline", "true");
            videoEl.setAttribute("controlsList", "nodownload");
            videoEl.setAttribute("disablePictureInPicture", "true");
            videoEl.setAttribute("oncontextmenu", "return false;");
            videoEl.setAttribute("draggable", "false");

            if (rawInput.trim().startsWith("http") && videoId === rawInput.trim()) {
                videoEl.src = rawInput.trim();
                videoEl.preload = "metadata";
                videoEl._isPrepared = true;
                return;
            }

            const fallbackUrls = [
                `${BUNNY_STREAM_BASE}/${videoId}/play_1080p.mp4`,
                `${BUNNY_STREAM_BASE}/${videoId}/play_720p.mp4`,
                `${BUNNY_STREAM_BASE}/${videoId}/play_480p.mp4`,
                `${BUNNY_STREAM_BASE}/${videoId}/play_360p.mp4`,
                `${BUNNY_STREAM_BASE}/${videoId}/playlist.m3u8`
            ];

            let attemptIndex = 0;
            if (!videoEl.getAttribute("poster")) {
                videoEl.setAttribute("poster", `${BUNNY_STREAM_BASE}/${videoId}/thumbnail.jpg`);
            }

            videoEl.addEventListener("error", () => {
                if (signal.aborted || !videoEl.getAttribute("src")) return;
                attemptIndex += 1;
                if (attemptIndex < fallbackUrls.length) {
                    const shouldAutoplay = !videoEl.paused || videoEl.closest(".swiper-slide-active");
                    videoEl.src = fallbackUrls[attemptIndex];
                    videoEl.load();
                    if (shouldAutoplay) videoEl.play().catch(() => { });
                }
            }, { signal });

            videoEl.preload = "metadata";
            videoEl.src = fallbackUrls[0];
            videoEl._isPrepared = true;
        };

        const rawProjectNumber = gallerySection?.getAttribute("data-project-number")?.trim() || "";
        const formattedProjectNumber = padTwoDigits(rawProjectNumber);

        scope.querySelectorAll(".project-number-text, .project-num, [data-project-num]").forEach((el) => {
            const txt = el.textContent.trim();
            if (/^\d+$/.test(txt)) {
                el.textContent = padTwoDigits(txt);
            } else if (formattedProjectNumber) {
                el.textContent = formattedProjectNumber;
            }
        });

        const mainSlides = mainEl.querySelectorAll(".swiper-slide");
        const thumbSlides = thumbEl.querySelectorAll(".swiper-slide");
        const totalSlides = thumbSlides.length;
        const topSeqButtons = [];

        const templateSeqItem = topSeqContainer?.querySelector(".top-seq-item");
        if (topSeqContainer) topSeqContainer.innerHTML = "";

        const makeAccessibleButton = (el, label, onActivate) => {
            if (!el) return;
            el.setAttribute("role", "button");
            el.setAttribute("tabindex", "0");
            if (label) el.setAttribute("aria-label", label);
            el.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    onActivate(e);
                }
            }, { signal });
        };

        const parseCoordinate = (slide, attrName) => {
            let raw = slide.getAttribute(attrName);
            if (raw === null || raw.trim() === "") {
                const childWithAttr = slide.querySelector(`[${attrName}]`);
                if (childWithAttr) raw = childWithAttr.getAttribute(attrName);
            }
            if (raw === null || raw.trim() === "") return "50%";
            const cleaned = parseFloat(raw.replace("%", "").trim());
            return !isNaN(cleaned) ? `${cleaned}%` : "50%";
        };

        const checkFlagVisible = (el) => {
            return !!(el && !el.classList.contains("w-condition-invisible"));
        };

        const getSlideFillConfig = (slide) => {
            // Mobile toggle flag:
            const mobileFlag = slide.querySelector(
                ".fill-screen-mobile-flag, .fill-screen-mobile, .fill-mobile-flag, .fill-mobile, .fill-screen-flag.is-mobile, .fill-screen-flag.mobile"
            );

            // Desktop toggle flag:
            const desktopFlag = slide.querySelector(
                ".fill-screen-desktop-flag, .fill-screen-desktop, .fill-desktop-flag, .fill-desktop, .fill-screen-flag.is-desktop, .fill-screen-flag.desktop"
            );
            // Fallback: generic flag if user kept existing .fill-screen-flag for desktop
            const genericFlag = slide.querySelector(
                ".fill-screen-flag:not(.is-mobile):not(.mobile):not(.fill-screen-mobile-flag):not(.fill-screen-mobile)"
            );

            let desktopOn = false;
            let mobileOn = false;

            if (desktopFlag) {
                desktopOn = checkFlagVisible(desktopFlag);
            } else if (genericFlag) {
                desktopOn = checkFlagVisible(genericFlag);
            }

            if (mobileFlag) {
                mobileOn = checkFlagVisible(mobileFlag);
            } else if (!desktopFlag && genericFlag) {
                // Backwards compatibility: If only the single old .fill-screen-flag exists,
                // apply it to both desktop and mobile until the mobile flag is configured in Webflow
                mobileOn = checkFlagVisible(genericFlag);
            }

            // Also check data attributes if bound in Webflow
            const dataDesktop = slide.getAttribute("data-fill-desktop");
            const dataMobile = slide.getAttribute("data-fill-mobile");
            if (dataDesktop !== null) desktopOn = dataDesktop === "true" || dataDesktop === "1";
            if (dataMobile !== null) mobileOn = dataMobile === "true" || dataMobile === "1";

            return { desktop: desktopOn, mobile: mobileOn };
        };

        const applySlideFills = () => {
            const isMobile = window.innerWidth <= 1024;
            const allSlides = mainEl.querySelectorAll(".swiper-slide");

            allSlides.forEach((slide) => {
                const desktopOn = slide.getAttribute("data-fill-desktop") === "true";
                const mobileOn = slide.getAttribute("data-fill-mobile") === "true";
                const isFill = isMobile ? mobileOn : desktopOn;

                slide.classList.toggle("is-fill-slide", isFill);

                slide.querySelectorAll(".image-parallax-container, .image-wrapper, .video-parallax-container, .video-wrapper, .video-embed")
                    .forEach((el) => el.classList.toggle("is-fill", isFill));

                slide.querySelectorAll(".main-media-img, .slide-video")
                    .forEach((media) => media.classList.toggle("is-fill", isFill));
            });
        };

        mainSlides.forEach((slide, index) => {
            slide.setAttribute("aria-label", `Slide ${padTwoDigits(index + 1)} of ${padTwoDigits(totalSlides)}`);

            const focusX = parseCoordinate(slide, "data-focus-x");
            const focusY = parseCoordinate(slide, "data-focus-y");

            const fillConfig = getSlideFillConfig(slide);
            slide.setAttribute("data-fill-desktop", fillConfig.desktop ? "true" : "false");
            slide.setAttribute("data-fill-mobile", fillConfig.mobile ? "true" : "false");

            slide.querySelectorAll(".main-media-img, .slide-video").forEach((media) => {
                media.style.setProperty("object-position", `${focusX} ${focusY}`, "important");
            });

            const video = slide.querySelector(".slide-video") || slide.querySelector("video");
            if (video) {
                const rawVal = video.getAttribute("data-video-id") || video.querySelector("source")?.getAttribute("src") || video.getAttribute("src") || "";
                if (rawVal.trim()) video.setAttribute("data-video-id", rawVal.trim());
                const sourceTag = video.querySelector("source");
                if (sourceTag) sourceTag.remove();
            }
        });

        applySlideFills();

        thumbSlides.forEach((slide, index) => {
            const formattedMediaIndex = padTwoDigits(index + 1);
            const seqText = formattedProjectNumber ? `${formattedProjectNumber}-${formattedMediaIndex}` : formattedMediaIndex;
            const thumbLabel = slide.querySelector(".thumb-seq-label");
            if (thumbLabel) thumbLabel.textContent = seqText;

            const thumbImg = slide.querySelector(".thumb-img") || slide.querySelector("img");
            if (thumbImg && !thumbImg.getAttribute("sizes")) {
                thumbImg.setAttribute("sizes", "160px");
            }

            if (topSeqContainer) {
                const btn = templateSeqItem ? templateSeqItem.cloneNode(true) : document.createElement("span");
                if (!templateSeqItem) btn.className = "top-seq-item";
                btn.classList.remove("is-active");
                btn.textContent = seqText;
                btn.dataset.index = index;
                topSeqContainer.appendChild(btn);
                topSeqButtons.push(btn);
            }
        });

        const thumbGap = 4;

        let targetInitialIndex = 0;
        try {
            const sessionTarget = sessionStorage.getItem("mg_target_slide");
            if (sessionTarget !== null && !isNaN(parseInt(sessionTarget, 10))) {
                targetInitialIndex = parseInt(sessionTarget, 10);
                sessionStorage.removeItem("mg_target_slide");
            } else {
                const urlParams = new URLSearchParams(window.location.search);
                const querySlide = urlParams.get("slide") || urlParams.get("media");
                if (querySlide !== null && !isNaN(parseInt(querySlide, 10))) {
                    const parsed = parseInt(querySlide, 10);
                    targetInitialIndex = parsed > 0 ? parsed - 1 : 0;
                }
            }
        } catch (_) { }

        if (totalSlides > 0) {
            targetInitialIndex = Math.max(0, Math.min(targetInitialIndex, totalSlides - 1));
        } else {
            targetInitialIndex = 0;
        }

        if (typeof Swiper !== "undefined") {
            thumbSwiperInstance = new Swiper(thumbEl, {
                slidesPerView: "auto",
                spaceBetween: thumbGap,
                freeMode: { enabled: true, momentum: true, momentumRatio: 0.8 },
                mousewheel: { enabled: true, forceToAxis: false, sensitivity: 1, releaseOnEdges: true },
                watchSlidesProgress: true,
                grabCursor: true,
                a11y: { enabled: true },
                observer: false,
                observeParents: false
            });

            mainSwiperInstance = new Swiper(mainEl, {
                initialSlide: targetInitialIndex,
                loop: totalSlides > 1,
                speed: DESKTOP_SWIPE_SPEED,
                slidesPerView: 1,
                spaceBetween: 0,
                grabCursor: true,
                keyboard: { enabled: true },
                a11y: { enabled: true },
                noSwiping: true,
                noSwipingSelector: ".swiper-no-swiping",
                breakpoints: {
                    0: { speed: MOBILE_SWIPE_SPEED },
                    768: { speed: DESKTOP_SWIPE_SPEED }
                }
            });
            applySlideFills();
        }

        const scrollThumbToActive = (index, speed = 300) => {
            if (!thumbSwiperInstance || thumbSwiperInstance.destroyed || !thumbEl) return;
            if (!thumbSlides || !thumbSlides.length) return;

            const targetIndex = Math.max(0, Math.min(index, thumbSlides.length - 1));
            const targetSlide = thumbSlides[targetIndex];
            if (!targetSlide) return;

            const wrapper = thumbEl.querySelector(".swiper-wrapper");
            if (!wrapper) return;

            let targetSlideWidth = targetSlide.offsetWidth;
            let targetSlideLeft = targetSlide.offsetLeft;
            let lastSlide = thumbSlides[thumbSlides.length - 1];
            let totalContentWidth = lastSlide ? (lastSlide.offsetLeft + lastSlide.offsetWidth) : wrapper.scrollWidth;

            // If slide width is not yet measured (e.g. drawer is closed with height: 0),
            // temporarily measure with drawer's target height synchronously without any visual paint.
            if ((targetSlideWidth === 0 || totalContentWidth === 0) && drawer) {
                const prevHeight = drawer.style.height;
                const prevVisibility = drawer.style.visibility;
                drawer.style.visibility = "hidden";
                drawer.style.height = (window.innerWidth >= 768 ? 220 : 180) + "px";
                if (thumbSwiperInstance && !thumbSwiperInstance.destroyed) {
                    thumbSwiperInstance.update();
                }
                targetSlideWidth = targetSlide.offsetWidth;
                targetSlideLeft = targetSlide.offsetLeft;
                lastSlide = thumbSlides[thumbSlides.length - 1];
                totalContentWidth = lastSlide ? (lastSlide.offsetLeft + lastSlide.offsetWidth) : wrapper.scrollWidth;
                drawer.style.height = prevHeight;
                drawer.style.visibility = prevVisibility;
            }

            if (targetSlideWidth === 0) return;

            const computed = window.getComputedStyle(thumbEl);
            const paddingLeft = parseFloat(computed.paddingLeft) || 16;
            const paddingRight = parseFloat(computed.paddingRight) || 16;
            const containerWidth = thumbEl.clientWidth || window.innerWidth;
            const innerWidth = containerWidth - paddingLeft - paddingRight;

            if (totalContentWidth <= innerWidth) {
                thumbSwiperInstance.setTransition(speed);
                thumbSwiperInstance.setTranslate(0);
                thumbSwiperInstance.updateProgress();
                return;
            }

            const minTranslate = -(totalContentWidth - innerWidth);
            const maxTranslate = 0;

            const slideCenterInWrapper = targetSlideLeft + (targetSlideWidth / 2);
            const containerCenter = containerWidth / 2;
            const targetTranslate = containerCenter - paddingLeft - slideCenterInWrapper;

            const clampedTranslate = Math.min(maxTranslate, Math.max(minTranslate, targetTranslate));

            thumbSwiperInstance.setTransition(speed);
            thumbSwiperInstance.setTranslate(clampedTranslate);
            thumbSwiperInstance.updateProgress();
        };

        const syncActiveSequence = (activeIndex) => {
            topSeqButtons.forEach((btn, idx) => {
                const isCurrent = idx === activeIndex;
                btn.classList.toggle("is-active", isCurrent);
                if (isCurrent) btn.setAttribute("aria-current", "true");
                else btn.removeAttribute("aria-current");
            });

            thumbSlides.forEach((slide, idx) => {
                const isCurrent = idx === activeIndex;
                slide.classList.toggle("is-active", isCurrent);
                slide.classList.toggle("swiper-slide-thumb-active", isCurrent);
                if (isCurrent) slide.setAttribute("aria-current", "true");
                else slide.removeAttribute("aria-current");

                const label = slide.querySelector(".thumb-seq-label");
                if (label) label.classList.toggle("is-active", isCurrent);
            });

            scrollThumbToActive(activeIndex, 300);
        };

        const handleSlideMedia = () => {
            if (!mainSwiperInstance) return;
            const activeRealIndex = mainSwiperInstance.realIndex;
            const activeDomIndex = mainSwiperInstance.activeIndex;

            syncActiveSequence(activeRealIndex);

            if (window.__mgIsTransitioning) {
                // Defer video play during Barba transitions to prevent Android hardware decoder frame-drops
                return;
            }

            mainSwiperInstance.slides.forEach((slide, idx) => {
                const isNearby = Math.abs(idx - activeDomIndex) <= 1;
                if (isNearby) {
                    const img = slide.querySelector(".main-media-img");
                    if (img && img.getAttribute("loading") === "lazy") img.setAttribute("loading", "eager");
                }

                const videoContainer = slide.querySelector(".video-container") || slide.querySelector(".video-wrapper");
                if (!videoContainer || videoContainer.classList.contains("w-condition-invisible")) return;

                const video = videoContainer.querySelector(".slide-video") || videoContainer.querySelector("video");
                if (!video) return;

                if (isNearby) ensureVideoReady(video);

                if (idx === activeDomIndex) {
                    ensureVideoReady(video);
                    if (video.videoWidth > 0 && video.videoHeight > 0) {
                        const isPortrait = video.videoWidth < video.videoHeight;
                        slide.classList.toggle("is-portrait-video", isPortrait);
                    }
                    video.muted = true;
                    const playPromise = video.play();
                    if (playPromise !== undefined) playPromise.catch(() => { });
                } else {
                    if (!video.paused) video.pause();
                    video.currentTime = 0;
                }
            });
        };

        const jumpToSlideInstant = (index) => {
            if (!mainSwiperInstance) return;
            if (mainSwiperInstance.params.loop) {
                mainSwiperInstance.slideToLoop(index, 0);
            } else {
                mainSwiperInstance.slideTo(index, 0);
            }
            handleSlideMedia();
        };

        topSeqButtons.forEach((btn, index) => {
            const label = `View slide ${btn.textContent} (${padTwoDigits(index + 1)} of ${padTwoDigits(totalSlides)})`;
            btn.addEventListener("click", () => jumpToSlideInstant(index), { signal });
            makeAccessibleButton(btn, label, () => jumpToSlideInstant(index));
        });

        thumbSlides.forEach((slide, index) => {
            const formattedMediaIndex = padTwoDigits(index + 1);
            const seqText = formattedProjectNumber ? `${formattedProjectNumber}-${formattedMediaIndex}` : formattedMediaIndex;
            const label = `Thumbnail ${seqText} (${formattedMediaIndex} of ${padTwoDigits(totalSlides)})`;
            slide.addEventListener("click", () => jumpToSlideInstant(index), { signal });
            makeAccessibleButton(slide, label, () => jumpToSlideInstant(index));
        });

        if (mainSwiperInstance) {
            mainSwiperInstance.on("slideChange", handleSlideMedia);
            if (targetInitialIndex > 0) {
                jumpToSlideInstant(targetInitialIndex);
            } else {
                syncActiveSequence(0);
            }
        }

        window.addEventListener("mg-transition-complete", () => {
            handleSlideMedia();
        }, { signal });

        // ----------------------------------------------------
        // DESKTOP GALLERY NAVIGATION: Click Left/Right & Scroll
        // ----------------------------------------------------
        const mainStage = scope.querySelector(".main-stage") || mainEl;
        let pointerStartX = 0;
        let pointerStartY = 0;

        mainStage.addEventListener("pointerdown", (e) => {
            pointerStartX = e.clientX;
            pointerStartY = e.clientY;
        }, { signal, passive: true });

        mainStage.addEventListener("click", (e) => {
            // Desktop only
            if (window.innerWidth <= 1024) return;
            if (totalSlides <= 1) return;

            // Ignore drag gestures (>8px movement)
            const moveDist = Math.hypot(e.clientX - pointerStartX, e.clientY - pointerStartY);
            if (moveDist > 8) return;

            // Ignore clicks on video controls, seek bar, buttons, links, etc.
            if (e.target.closest(
                ".controls-container, " +
                ".seek-container, " +
                ".btn-project-details, " +
                ".bottom-stage, " +
                ".top-bar, " +
                "button, " +
                "a, " +
                "input, " +
                "select, " +
                "textarea, " +
                "[role='button']"
            )) {
                return;
            }

            if (!mainSwiperInstance) return;

            const rect = mainStage.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const isLeftHalf = clickX < rect.width / 2;

            if (isLeftHalf) {
                mainSwiperInstance.slidePrev(0);
            } else {
                mainSwiperInstance.slideNext(0);
            }
            handleSlideMedia();
        }, { signal });

        // Strict one-slide-per-scroll-gesture (ignores trackpad momentum/inertia)
        let wheelAccumulator = 0;
        let wheelGestureTimer = null;
        let wheelGestureLocked = false;
        let lastWheelDir = 0;
        const WHEEL_THRESHOLD = 35;        // Accumulated delta to trigger 1 slide
        const WHEEL_GESTURE_IDLE_MS = 140; // Idle gap required before the next gesture can trigger

        const galleryTarget = gallerySection || mainStage;
        galleryTarget.addEventListener("wheel", (e) => {
            // Desktop only
            if (window.innerWidth <= 1024) return;
            if (totalSlides <= 1) return;
            if (e.ctrlKey || e.metaKey) return;

            // Ignore scroll inside bottom stage (e.g. thumb gallery)
            if (e.target.closest(".bottom-stage")) return;

            let delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            if (e.deltaMode === 1) delta *= 32;
            else if (e.deltaMode === 2) delta *= window.innerHeight;

            if (Math.abs(delta) < 1) return;

            e.preventDefault();

            const dir = Math.sign(delta);

            // Keep the gesture alive through the entire inertia tail
            clearTimeout(wheelGestureTimer);
            wheelGestureTimer = setTimeout(() => {
                wheelGestureLocked = false;
                wheelAccumulator = 0;
                lastWheelDir = 0;
            }, WHEEL_GESTURE_IDLE_MS);

            // Allow an immediate new trigger if the user reverses scroll direction
            if (lastWheelDir !== 0 && dir !== lastWheelDir) {
                wheelGestureLocked = false;
                wheelAccumulator = 0;
            }
            lastWheelDir = dir;

            if (wheelGestureLocked) return;

            wheelAccumulator += delta;

            if (wheelAccumulator >= WHEEL_THRESHOLD) {
                mainSwiperInstance.slideNext(0);
                handleSlideMedia();
                wheelAccumulator = 0;
                wheelGestureLocked = true;
            } else if (wheelAccumulator <= -WHEEL_THRESHOLD) {
                mainSwiperInstance.slidePrev(0);
                handleSlideMedia();
                wheelAccumulator = 0;
                wheelGestureLocked = true;
            }
        }, { signal, passive: false });

        const processedVideos = new Set();
        const allVideoElements = Array.from(mainEl.querySelectorAll("video.slide-video, video"));

        allVideoElements.forEach((video) => {
            if (processedVideos.has(video)) return;
            processedVideos.add(video);

            try {
                video.setAttribute("controlsList", "nodownload");
                video.setAttribute("disablePictureInPicture", "true");
                video.setAttribute("oncontextmenu", "return false;");
                video.setAttribute("draggable", "false");
                video.controlsList = "nodownload";
                video.disablePictureInPicture = true;
            } catch (_) { }

            const slide = video.closest(".swiper-slide");
            const wrapper = video.closest(".video-wrapper") || video.closest(".video-container") || video.parentElement;
            if (!slide && !wrapper) return;

            const playBtn = (slide || wrapper).querySelector(".btn-play");
            const soundBtn = (slide || wrapper).querySelector(".btn-sound");
            const fullscreenBtn = (slide || wrapper).querySelector(".btn-fullscreen");
            const seekContainer = (slide || wrapper).querySelector(".seek-container");
            const seekFill = (slide || wrapper).querySelector(".seek-fill");

            ensureVideoReady(video);

            // Automatically detect portrait orientation (width < height)
            const setOrientation = (isPortrait) => {
                if (slide) slide.classList.toggle("is-portrait-video", isPortrait);
                if (wrapper) wrapper.classList.toggle("is-portrait-video", isPortrait);

                // Also sync cloned duplicate slides for loop mode
                const slideIdx = slide?.getAttribute("data-swiper-slide-index");
                if (slideIdx !== null && slideIdx !== undefined && mainEl) {
                    mainEl.querySelectorAll(`.swiper-slide[data-swiper-slide-index="${slideIdx}"]`).forEach((s) => {
                        s.classList.toggle("is-portrait-video", isPortrait);
                        const w = s.querySelector(".video-wrapper") || s.querySelector(".video-container");
                        if (w) w.classList.toggle("is-portrait-video", isPortrait);
                    });
                }
            };

            const updatePortraitOrientation = () => {
                if (video.videoWidth > 0 && video.videoHeight > 0) {
                    setOrientation(video.videoWidth < video.videoHeight);
                } else {
                    const posterSrc = video.getAttribute("poster") || video.poster;
                    if (posterSrc) {
                        const img = new Image();
                        img.src = posterSrc;
                        if (img.complete && img.naturalWidth > 0) {
                            if (video.videoWidth === 0) {
                                setOrientation(img.naturalWidth < img.naturalHeight);
                            }
                        } else {
                            img.onload = () => {
                                if (video.videoWidth === 0 && img.naturalWidth > 0) {
                                    setOrientation(img.naturalWidth < img.naturalHeight);
                                }
                            };
                        }
                    }
                }
            };

            updatePortraitOrientation();
            video.addEventListener("loadedmetadata", updatePortraitOrientation, { signal });
            video.addEventListener("loadeddata", updatePortraitOrientation, { signal });
            video.addEventListener("canplay", updatePortraitOrientation, { signal });
            video.addEventListener("playing", updatePortraitOrientation, { signal });

            let isDragging = false;
            let seekRafId = null;
            let lastTapTime = 0;

            const isFullscreenActive = () => {
                const fsEl = document.fullscreenElement ||
                    document.webkitFullscreenElement ||
                    document.mozFullScreenElement ||
                    document.msFullscreenElement;
                return Boolean(fsEl || video.webkitDisplayingFullscreen);
            };

            const updateFullscreenButton = () => {
                if (!fullscreenBtn) return;
                const isFs = isFullscreenActive();
                const label = fullscreenBtn.querySelector("div") || fullscreenBtn;
                label.textContent = isFs ? "Exit" : "Fullscreen";
                fullscreenBtn.setAttribute("aria-label", isFs ? "Exit Fullscreen" : "Fullscreen");
                fullscreenBtn.setAttribute("aria-pressed", String(isFs));
            };

            const updatePlayButton = () => {
                if (!playBtn) return;
                const label = playBtn.querySelector("div") || playBtn;
                label.textContent = video.paused ? "Play" : "Pause";
                playBtn.setAttribute("aria-label", video.paused ? "Play video" : "Pause video");
                playBtn.setAttribute("aria-pressed", String(!video.paused));
            };

            const updateSoundButton = () => {
                if (!soundBtn) return;
                const label = soundBtn.querySelector("div") || soundBtn;
                label.textContent = video.muted ? "Sound on" : "Sound off";
                soundBtn.setAttribute("aria-label", video.muted ? "Unmute video" : "Mute video");
                soundBtn.setAttribute("aria-pressed", String(!video.muted));
            };

            const togglePlay = () => {
                ensureVideoReady(video);
                if (video.paused) {
                    const playPromise = video.play();
                    if (playPromise !== undefined) {
                        playPromise.catch(() => { });
                    }
                } else {
                    video.pause();
                }
                updatePlayButton();
            };

            const toggleSound = () => {
                if (video.muted) {
                    video.muted = false;
                    if (video.volume === 0) video.volume = 1;
                } else {
                    video.muted = true;
                }
                updateSoundButton();
            };

            const toggleFullscreen = () => {
                ensureVideoReady(video);
                const isFs = isFullscreenActive();

                if (isFs) {
                    if (document.exitFullscreen) {
                        document.exitFullscreen().catch(() => { });
                    } else if (document.webkitExitFullscreen) {
                        document.webkitExitFullscreen();
                    } else if (document.mozCancelFullScreen) {
                        document.mozCancelFullScreen();
                    } else if (document.msExitFullscreen) {
                        document.msExitFullscreen();
                    } else if (video.webkitExitFullscreen) {
                        video.webkitExitFullscreen();
                    }
                    return;
                }

                // Target video-container for standard HTML5 fullscreen (Android, desktop, tablets)
                const container = video.closest(".video-container") || wrapper || video;

                if (container.requestFullscreen) {
                    container.requestFullscreen().catch(() => {
                        if (video.requestFullscreen) {
                            video.requestFullscreen().catch(() => {
                                if (video.webkitEnterFullscreen) {
                                    try { video.webkitEnterFullscreen(); } catch (_) { }
                                }
                            });
                        } else if (video.webkitEnterFullscreen) {
                            try { video.webkitEnterFullscreen(); } catch (_) { }
                        }
                    });
                } else if (container.webkitRequestFullscreen) {
                    container.webkitRequestFullscreen();
                } else if (video.webkitEnterFullscreen) {
                    // Native player fallback for iOS Safari (iPhone)
                    try { video.webkitEnterFullscreen(); } catch (_) { }
                }
            };

            const updateSeekProgress = () => {
                if (!isDragging && video.duration && seekFill) {
                    const progress = Math.max(0, Math.min(video.currentTime / video.duration, 1));
                    seekFill.style.transform = `scaleX(${progress})`;
                }
                if (!video.paused) {
                    seekRafId = requestAnimationFrame(updateSeekProgress);
                }
            };

            video.addEventListener("play", () => {
                updatePlayButton();
                cancelAnimationFrame(seekRafId);
                seekRafId = requestAnimationFrame(updateSeekProgress);
            }, { signal });

            video.addEventListener("pause", () => {
                updatePlayButton();
                cancelAnimationFrame(seekRafId);
            }, { signal });

            video.addEventListener("volumechange", () => {
                updateSoundButton();
            }, { signal });

            document.addEventListener("fullscreenchange", updateFullscreenButton, { signal });
            document.addEventListener("webkitfullscreenchange", updateFullscreenButton, { signal });
            document.addEventListener("mozfullscreenchange", updateFullscreenButton, { signal });
            document.addEventListener("MSFullscreenChange", updateFullscreenButton, { signal });
            video.addEventListener("webkitbeginfullscreen", updateFullscreenButton, { signal });
            video.addEventListener("webkitendfullscreen", updateFullscreenButton, { signal });

            // Initialize button states immediately
            updatePlayButton();
            updateSoundButton();
            updateFullscreenButton();

            // Button Click Listeners (standard click with debounce lock to prevent mobile double-triggers)
            if (playBtn) {
                let playLock = false;
                const handlePlayClick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (playLock) return;
                    playLock = true;
                    setTimeout(() => { playLock = false; }, 300);
                    togglePlay();
                };
                playBtn.addEventListener("click", handlePlayClick, { signal });
            }

            if (soundBtn) {
                let soundLock = false;
                const handleSoundClick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (soundLock) return;
                    soundLock = true;
                    setTimeout(() => { soundLock = false; }, 300);
                    toggleSound();
                };
                soundBtn.addEventListener("click", handleSoundClick, { signal });
            }

            if (fullscreenBtn) {
                let fsLock = false;
                const handleFsClick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (fsLock) return;
                    fsLock = true;
                    setTimeout(() => { fsLock = false; }, 800);
                    toggleFullscreen();
                };
                fullscreenBtn.addEventListener("click", handleFsClick, { signal });
            }

            // Seek Bar Drag and Touch Scrub
            if (seekContainer) {
                const getEventClientX = (e) => {
                    if (e.touches && e.touches.length > 0) return e.touches[0].clientX;
                    if (e.changedTouches && e.changedTouches.length > 0) return e.changedTouches[0].clientX;
                    return e.clientX;
                };

                const scrub = (event) => {
                    const rect = seekContainer.getBoundingClientRect();
                    const clientX = getEventClientX(event);
                    if (clientX === undefined) return;
                    const pos = Math.max(0, Math.min(clientX - rect.left, rect.width));
                    const scrubRatio = rect.width > 0 ? pos / rect.width : 0;
                    if (video.duration) video.currentTime = scrubRatio * video.duration;
                    if (seekFill) seekFill.style.transform = `scaleX(${scrubRatio})`;
                };

                // Mouse Drag / Seek
                seekContainer.addEventListener("mousedown", (e) => {
                    e.stopPropagation();
                    isDragging = true;
                    scrub(e);
                }, { signal });

                window.addEventListener("mousemove", (e) => {
                    if (isDragging) scrub(e);
                }, { signal });

                window.addEventListener("mouseup", () => {
                    isDragging = false;
                }, { signal });

                // Touch Drag / Seek
                seekContainer.addEventListener("touchstart", (e) => {
                    e.stopPropagation();
                    isDragging = true;
                    scrub(e);
                }, { signal, passive: true });

                window.addEventListener("touchmove", (e) => {
                    if (isDragging) {
                        scrub(e);
                    }
                }, { signal, passive: true });

                window.addEventListener("touchend", () => {
                    isDragging = false;
                }, { signal, passive: true });

                window.addEventListener("touchcancel", () => {
                    isDragging = false;
                }, { signal, passive: true });
            }

            // Video Direct Click / Tap to Pause/Play
            let touchStartX = 0;
            let touchStartY = 0;
            let touchStartTime = 0;

            const handleVideoWrapperTap = (e) => {
                if (window.innerWidth > 1024) return; // Desktop uses left/right click navigation instead
                if (e.target.closest(".controls-container") || e.target.closest(".seek-container")) return;
                if (performance.now() - lastTapTime < 400) return;
                lastTapTime = performance.now();
                togglePlay();
            };

            // Desktop / Mouse Click
            wrapper.addEventListener("click", handleVideoWrapperTap, { signal });

            // Mobile Touch: detect clean tap (<12px movement, <350ms) so swipes don't trigger play/pause
            wrapper.addEventListener("touchstart", (e) => {
                if (e.target.closest(".controls-container") || e.target.closest(".seek-container")) return;
                const t = e.touches[0];
                if (!t) return;
                touchStartX = t.clientX;
                touchStartY = t.clientY;
                touchStartTime = performance.now();
            }, { signal, passive: true });

            wrapper.addEventListener("touchend", (e) => {
                if (e.target.closest(".controls-container") || e.target.closest(".seek-container")) return;
                const t = e.changedTouches[0];
                if (!t) return;
                const distX = Math.abs(t.clientX - touchStartX);
                const distY = Math.abs(t.clientY - touchStartY);
                const elapsed = performance.now() - touchStartTime;

                if (distX < 12 && distY < 12 && elapsed < 350) {
                    handleVideoWrapperTap(e);
                }
            }, { signal });
        });

        handleSlideMedia();

        // ----------------------------------------------------
        // BOTTOM STAGE DRAWER INTERACTION (.bottom-stage)
        // ----------------------------------------------------
        const trigger = scope.querySelector(".btn-project-details");
        const icon = trigger ? trigger.querySelector(".plus-x") : null;
        const detailsContainer = scope.querySelector(".project-details-container");
        const detailsText = detailsContainer
            ? detailsContainer.querySelector(".details-text, [class*='details-text']") || detailsContainer.firstElementChild
            : null;

        const setupDetailsMarquee = () => {
            if (!detailsContainer || !detailsText) return;

            if (detailsMarqueeTimeline) {
                detailsMarqueeTimeline.kill();
                detailsMarqueeTimeline = null;
            }
            gsap.killTweensOf(detailsText);
            gsap.set(detailsText, { clearProps: "transform,x" });
            detailsContainer.classList.remove("is-overflowing");

            const containerWidth = detailsContainer.clientWidth;
            const textWidth = Math.ceil(detailsText.scrollWidth || detailsText.getBoundingClientRect().width);
            const overflowDistance = textWidth - containerWidth;

            if (overflowDistance > 4) {
                detailsContainer.classList.add("is-overflowing");

                // Subtle reading speed: ~25px per second, min 3.5s
                const duration = Math.max(3.5, overflowDistance / 25);
                const isDrawerOpen = drawerTimeline ? drawerTimeline.isOpen() : false;

                detailsMarqueeTimeline = gsap.timeline({
                    repeat: -1,
                    paused: !isDrawerOpen
                });

                detailsMarqueeTimeline
                    .to(detailsText, {
                        x: -overflowDistance,
                        duration: duration,
                        ease: "sine.inOut",
                        force3D: true
                    }, "+=1.0")
                    .to(detailsText, {
                        x: 0,
                        duration: duration,
                        ease: "sine.inOut",
                        force3D: true
                    }, "+=1.0");
            } else {
                detailsContainer.classList.remove("is-overflowing");
                gsap.set(detailsText, { x: 0 });
            }
        };

        if (trigger && drawer && typeof gsap !== "undefined") {
            // Webflow DOM Safety: If trigger was nested inside .bottom-stage in Webflow navigator,
            // move it outside as an immediate sibling so drawer height:0 / overflow:hidden never clips the button.
            if (drawer.contains(trigger) && drawer.parentNode) {
                drawer.parentNode.insertBefore(trigger, drawer.nextSibling);
            }

            if (icon) {
                gsap.set(icon, {
                    transformOrigin: "50% 50%",
                    display: "inline-flex",
                    justifyContent: "center",
                    alignItems: "center"
                });
            }

            gsap.set(drawer, { height: 0, overflow: "hidden" });
            if (detailsContainer) gsap.set(detailsContainer, { autoAlpha: 0 });
            if (thumbSlides.length) gsap.set(thumbSlides, { autoAlpha: 1 });

            const mm = gsap.matchMedia();
            drawerMatchMedia = mm;

            mm.add({
                isDesktop: "(min-width: 1025px)",
                isTabletOrMobile: "(max-width: 1024px)"
            }, (context) => {
                const { isDesktop } = context.conditions;
                const targetHeight = window.innerWidth >= 768 ? 200 : 180;

                let isOpen = false;
                let activeCloseTween = null;

                const getNonFillMediaElements = () => {
                    const root = mainEl || scope.querySelector(".main-stage") || scope;
                    return root.querySelectorAll(".swiper-slide:not(.is-fill-slide) .image-wrapper, .swiper-slide:not(.is-fill-slide) .video-parallax-container");
                };

                const getAllMediaWrappers = () => {
                    const root = mainEl || scope.querySelector(".main-stage") || scope;
                    return root.querySelectorAll(".image-wrapper, .video-parallax-container");
                };

                const openDrawer = () => {
                    if (activeCloseTween) {
                        activeCloseTween.kill();
                        activeCloseTween = null;
                    }
                    isOpen = true;
                    trigger.setAttribute("aria-expanded", "true");

                    const allMediaWrappers = getAllMediaWrappers();

                    // Kill any active tweens on drawer and its children for rock-solid stability
                    gsap.killTweensOf([drawer, icon, detailsContainer, thumbSlides]);
                    if (allMediaWrappers.length) {
                        gsap.killTweensOf(allMediaWrappers);
                    }

                    // Position thumbnail strip BEFORE starting drawer expansion so active thumb is already centered
                    if (thumbSlides.length) {
                        scrollThumbToActive(mainSwiperInstance ? mainSwiperInstance.realIndex : 0, 0);
                    }

                    // 1. Drawer height expansion (power2.inOut, 0.85s)
                    gsap.to(drawer, {
                        height: targetHeight,
                        duration: 0.85,
                        ease: "power2.inOut",
                        overwrite: "auto",
                        onComplete: () => {
                            if (thumbSwiperInstance && !thumbSwiperInstance.destroyed) {
                                thumbSwiperInstance.update();
                            }
                        }
                    });

                    // 2. Plus icon rotation to 'x'
                    if (icon) {
                        gsap.to(icon, {
                            rotation: 45,
                            duration: 0.45,
                            ease: "power2.out",
                            overwrite: "auto"
                        });
                    }

                    // 3. Project details container (credits text) fades in
                    if (detailsContainer) {
                        gsap.fromTo(detailsContainer,
                            { autoAlpha: 0 },
                            {
                                autoAlpha: 1,
                                duration: 0.35,
                                delay: 0.25,
                                ease: "power1.inOut",
                                overwrite: "auto"
                            }
                        );
                    }

                    // 4. Thumbnail strip slides: keep visible without jarring fade/wobble
                    if (thumbSlides.length) {
                        if (isDesktop) {
                            gsap.fromTo(thumbSlides,
                                { autoAlpha: 0 },
                                {
                                    autoAlpha: 1,
                                    duration: 0.5,
                                    stagger: 0.08,
                                    delay: 0.2,
                                    ease: typeof CustomEase !== "undefined"
                                        ? CustomEase.create("thumbCurve", "M0,0 C0.532,0 0.818,1 1,1 ")
                                        : "power2.out",
                                    overwrite: "auto"
                                }
                            );
                        } else {
                            gsap.set(thumbSlides, { autoAlpha: 1 });
                        }
                    }

                    // 5. Subtle ping-pong marquee for overflowing details text
                    setupDetailsMarquee();
                    if (detailsMarqueeTimeline) {
                        detailsMarqueeTimeline.restart();
                    }

                    // 6. On mobile, add padding-top: 40px to non-fill .image-wrapper and .video-parallax-container, and reduce max-height to 58dvh
                    if (!isDesktop) {
                        document.body.classList.add("is-details-open");
                        const gallerySection = scope.querySelector(".gallery-section") || (scope.classList ? scope : null);
                        if (gallerySection && gallerySection.classList) {
                            gallerySection.classList.add("is-details-open");
                        }

                        const nonFillMedia = getNonFillMediaElements();
                        if (nonFillMedia.length) {
                            gsap.to(nonFillMedia, {
                                paddingTop: 40,
                                duration: 0.85,
                                ease: "power2.inOut",
                                overwrite: "auto"
                            });
                        }
                    }
                };

                const closeDrawer = () => {
                    isOpen = false;
                    trigger.setAttribute("aria-expanded", "false");
                    document.body.classList.remove("is-details-open");
                    const gallerySection = scope.querySelector(".gallery-section") || (scope.classList ? scope : null);
                    if (gallerySection && gallerySection.classList) {
                        gallerySection.classList.remove("is-details-open");
                    }

                    // Pause marquee in place while drawer is closing (do NOT snap to x:0 on screen)
                    if (detailsMarqueeTimeline) {
                        detailsMarqueeTimeline.pause();
                    }

                    const allMediaWrappers = getAllMediaWrappers();

                    // Kill any active opening tweens
                    gsap.killTweensOf([drawer, icon, detailsContainer, thumbSlides]);
                    if (allMediaWrappers.length) {
                        gsap.killTweensOf(allMediaWrappers);
                    }

                    // 1. Plus icon rotates back quickly
                    if (icon) {
                        gsap.to(icon, {
                            rotation: 0,
                            duration: 0.45,
                            ease: "power2.out",
                            overwrite: "auto"
                        });
                    }

                    // 2. Drawer smoothly collapses down with power2.inOut (NO FADE on thumbnails or credits!)
                    activeCloseTween = gsap.to(drawer, {
                        height: 0,
                        duration: 0.65,
                        ease: "power2.inOut",
                        overwrite: "auto",
                        onComplete: () => {
                            gsap.set(drawer, { height: 0, overflow: "hidden" });
                            if (detailsContainer) gsap.set(detailsContainer, { autoAlpha: 0 });
                            // Silently reset marquee to original position now that bottom stage is closed and hidden
                            if (detailsMarqueeTimeline) {
                                detailsMarqueeTimeline.pause(0);
                            }
                            if (detailsText) {
                                gsap.set(detailsText, { x: 0 });
                            }
                            if (allMediaWrappers.length) {
                                gsap.set(allMediaWrappers, { paddingTop: 0 });
                            }
                            activeCloseTween = null;
                        }
                    });

                    // 3. Reset media wrappers padding-top back to zero as bottom stage collapses
                    if (allMediaWrappers.length) {
                        gsap.to(allMediaWrappers, {
                            paddingTop: 0,
                            duration: 0.65,
                            ease: "power2.inOut",
                            overwrite: "auto"
                        });
                    }
                };

                drawerTimeline = {
                    isOpen: () => isOpen,
                    close: closeDrawer,
                    open: openDrawer
                };

                const handleToggle = (e) => {
                    if (e) {
                        e.preventDefault();
                        e.stopPropagation();
                    }
                    if (isOpen) {
                        closeDrawer();
                    } else {
                        openDrawer();
                    }
                };

                trigger.addEventListener("click", handleToggle, { signal });
                trigger.setAttribute("role", "button");
                trigger.setAttribute("tabindex", "0");
                trigger.setAttribute("aria-expanded", "false");
                trigger.setAttribute("aria-controls", "bottom-stage");

                trigger.addEventListener("keydown", (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleToggle(e);
                    }
                }, { signal });

                return () => {
                    trigger.removeEventListener("click", handleToggle);
                    document.body.classList.remove("is-details-open");
                    const gallerySection = scope.querySelector(".gallery-section") || (scope.classList ? scope : null);
                    if (gallerySection && gallerySection.classList) {
                        gallerySection.classList.remove("is-details-open");
                    }
                    if (activeCloseTween) activeCloseTween.kill();
                    if (detailsMarqueeTimeline) {
                        detailsMarqueeTimeline.kill();
                        detailsMarqueeTimeline = null;
                    }
                    const allMediaWrappers = getAllMediaWrappers();
                    gsap.killTweensOf([drawer, icon, detailsContainer, thumbSlides, detailsText]);
                    if (allMediaWrappers.length) {
                        gsap.killTweensOf(allMediaWrappers);
                        gsap.set(allMediaWrappers, { clearProps: "paddingTop" });
                    }
                    const residualImageContainers = (mainEl || scope).querySelectorAll(".image-container");
                    if (residualImageContainers.length) {
                        gsap.killTweensOf(residualImageContainers);
                        gsap.set(residualImageContainers, { clearProps: "paddingTop" });
                    }
                    gsap.set(drawer, { height: 0 });
                    if (icon) gsap.set(icon, { rotation: 0 });
                    if (detailsContainer) gsap.set(detailsContainer, { autoAlpha: 1 });
                    if (thumbSlides.length) gsap.set(thumbSlides, { autoAlpha: 1 });
                    if (detailsText) gsap.set(detailsText, { clearProps: "transform,x" });
                };
            });
        }


        let resizeTimer = null;
        let lastIsMobile = window.innerWidth <= 1024;
        window.addEventListener("resize", () => {
            const currentIsMobile = window.innerWidth <= 1024;
            if (currentIsMobile !== lastIsMobile) {
                lastIsMobile = currentIsMobile;
                applySlideFills();
                if (mainSwiperInstance && !mainSwiperInstance.destroyed) {
                    mainSwiperInstance.update();
                }
            }
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                setupDetailsMarquee();
                applySlideFills();
                if (mainSwiperInstance && !mainSwiperInstance.destroyed) {
                    mainSwiperInstance.update();
                }
                if (thumbSwiperInstance && !thumbSwiperInstance.destroyed) {
                    thumbSwiperInstance.update();
                    scrollThumbToActive(mainSwiperInstance ? mainSwiperInstance.realIndex : 0, 0);
                }
            }, 150);
        }, { signal });

        window.addEventListener("orientationchange", () => {
            setTimeout(() => {
                applySlideFills();
                if (mainSwiperInstance && !mainSwiperInstance.destroyed) {
                    mainSwiperInstance.update();
                }
                if (thumbSwiperInstance && !thumbSwiperInstance.destroyed) {
                    thumbSwiperInstance.update();
                    scrollThumbToActive(mainSwiperInstance ? mainSwiperInstance.realIndex : 0, 0);
                }
            }, 100);
        }, { signal });

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                setupDetailsMarquee();
            }).catch(() => { });
        }

        setupDetailsMarquee();

        window.addEventListener("keydown", (e) => {
            const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
            if (activeTag === "input" || activeTag === "textarea") return;

            if (e.code === "Space" && !document.activeElement?.getAttribute("role")) {
                const activeSlide = mainSwiperInstance?.slides[mainSwiperInstance.activeIndex];
                const activeVideo = activeSlide ? activeSlide.querySelector(".slide-video") : null;
                if (activeVideo) {
                    e.preventDefault();
                    if (activeVideo.paused) activeVideo.play().catch(() => { });
                    else activeVideo.pause();
                }
            } else if (e.key === "Escape" && !document.fullscreenElement && !document.webkitFullscreenElement) {
                if (drawerTimeline && drawerTimeline.isOpen()) {
                    drawerTimeline.close();
                } else {
                    goBack();
                }
            }
        }, { signal });
    }

    function destroyProjectDetails() {
        if (detailsMarqueeTimeline) {
            detailsMarqueeTimeline.kill();
            detailsMarqueeTimeline = null;
        }
        if (drawerMatchMedia) {
            try { drawerMatchMedia.revert(); } catch (e) { }
            drawerMatchMedia = null;
        }
        drawerTimeline = null;
        if (detailScope) {
            detailScope._isDetailsMounted = false;
            detailScope = null;
        }
        if (detailAbortController) {
            detailAbortController.abort();
            detailAbortController = null;
        }
        if (mainSwiperInstance) {
            try { mainSwiperInstance.destroy(true, false); } catch (e) { }
            mainSwiperInstance = null;
        }
        if (thumbSwiperInstance) {
            try { thumbSwiperInstance.destroy(true, false); } catch (e) { }
            thumbSwiperInstance = null;
        }
    }

    window.initProjectDetails = initProjectDetails;
    window.destroyProjectDetails = destroyProjectDetails;

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => {
            if (document.querySelector(".gallery-section")) initProjectDetails();
        });
    } else {
        if (document.querySelector(".gallery-section")) initProjectDetails();
    }
})();