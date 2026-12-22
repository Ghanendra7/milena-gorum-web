/**
 * Milena Gorum - Index Page Engine
 * Hosted on Cloudflare Pages (index.js)
 */

(function () {
    let indexAbortController = null;
    let indexScope = null;
    let activeMobileRow = null;
    let activeDesktopVideo = null;
    let activeMobileVideo = null;
    let appearTimeline = null;
    let checkGsapInterval = null;
    let checkGsapTimeout = null;
    let resizeMarqueeTimer = null;
    let restoreScrollRaf = null;
    const restoreScrollTimers = [];
    let mobilePreloadTimer = null;
    let mobilePreloadIdleId = null;
    let activeShowDesktopPreview = null;
    const indexMarqueeTimelines = [];
    const decodedImageCache = new Map();
    const inFlightDecodes = new Map();

    const TABLET_PORTRAIT_BREAKPOINT = 1024;
    const isMobileLayout = () => {
        return window.matchMedia ? window.matchMedia("(max-width: 1024px)").matches : window.innerWidth <= TABLET_PORTRAIT_BREAKPOINT;
    };

    // ----------------------------------------------------
    // INDEX PING-PONG MARQUEE & OVERFLOW FADE ENGINE
    // ----------------------------------------------------
    const INDEX_MARQUEE_EDGE_OVERSCROLL = 6;

    const updateIndexStopFade = (wrap, x) => {
        if (!wrap) return;
        if (Math.abs(x) <= 2) {
            wrap.classList.remove("is-marquee-fading-left");
        }
    };

    const killIndexMarquees = () => {
        indexMarqueeTimelines.forEach((tl) => {
            try { tl.kill(); } catch (_) { }
        });
        indexMarqueeTimelines.length = 0;

        if (indexScope) {
            const wraps = indexScope.querySelectorAll(".index-client-wrap, .index-title-wrap");
            wraps.forEach((wrap) => {
                wrap._marqueeTl = null;
                wrap.classList.remove("is-marquee-fading-left");
                const textEl = wrap._textEl || wrap.querySelector(".index-col-client, .index-col-title");
                if (textEl && typeof gsap !== "undefined") {
                    try {
                        gsap.killTweensOf(textEl);
                        gsap.set(textEl, { x: 0 });
                    } catch (_) { }
                }
            });
        }
    };

    const startRowMarquee = (row) => {
        if (!row || typeof gsap === "undefined") return;
        const wraps = row.querySelectorAll(".index-client-wrap.is-overflowing, .index-title-wrap.is-overflowing");
        if (!wraps.length) return;

        wraps.forEach((wrap) => {
            const textEl = wrap._textEl || wrap.querySelector(".index-col-client, .index-col-title");
            const overflowDistance = wrap._overflowDistance;
            if (!textEl || !overflowDistance || overflowDistance <= 1) return;

            if (wrap._marqueeTl) {
                wrap._marqueeTl.kill();
                wrap._marqueeTl = null;
            }
            gsap.killTweensOf(textEl);
            wrap.classList.remove("is-marquee-fading-left");

            const targetX = -(overflowDistance + INDEX_MARQUEE_EDGE_OVERSCROLL);
            const startX = INDEX_MARQUEE_EDGE_OVERSCROLL;
            const introDuration = Math.max(3.0, Math.abs(targetX) / 26);
            const loopDuration = Math.max(3.0, (startX - targetX) / 26);
            let hasEnteredLeftFade = false;

            const loopTl = gsap.timeline({ repeat: -1 });
            loopTl
                .to(textEl, {
                    x: startX,
                    duration: loopDuration,
                    ease: "sine.inOut",
                    force3D: true
                }, "+=1.2")
                .to(textEl, {
                    x: targetX,
                    duration: loopDuration,
                    ease: "sine.inOut",
                    force3D: true
                }, "+=1.2");

            // Ping-pong rolling:
            // 0.6s initial pause at 0, roll past right end, then loop between +24 and -(overflow+24)
            const tl = gsap.timeline({
                onUpdate: () => {
                    if (hasEnteredLeftFade) return;
                    const x = gsap.getProperty(textEl, "x") || 0;
                    if (x <= -2) {
                        hasEnteredLeftFade = true;
                        wrap.classList.add("is-marquee-fading-left");
                    }
                }
            });
            tl.to(textEl, {
                x: targetX,
                duration: introDuration,
                ease: "sine.inOut",
                force3D: true
            }, "+=0.6")
            .add(loopTl);

            wrap._marqueeTl = tl;
            indexMarqueeTimelines.push(tl);
        });
    };

    const stopRowMarquee = (row, immediate = false) => {
        if (!row || typeof gsap === "undefined") return;
        const wraps = row.querySelectorAll(".index-client-wrap, .index-title-wrap");
        wraps.forEach((wrap) => {
            if (wrap._marqueeTl) {
                wrap._marqueeTl.kill();
                wrap._marqueeTl = null;
            }
            const textEl = wrap._textEl || wrap.querySelector(".index-col-client, .index-col-title");
            if (textEl) {
                gsap.killTweensOf(textEl);
                if (immediate) {
                    gsap.set(textEl, { x: 0 });
                    wrap.classList.remove("is-marquee-fading-left");
                } else {
                    const currentX = gsap.getProperty(textEl, "x") || 0;
                    if (Math.abs(currentX) > 0.5) {
                        gsap.to(textEl, {
                            x: 0,
                            duration: 0.35,
                            ease: "power2.out",
                            force3D: true,
                            overwrite: true,
                            onUpdate: () => {
                                updateIndexStopFade(wrap, gsap.getProperty(textEl, "x") || 0);
                            },
                            onComplete: () => {
                                wrap.classList.remove("is-marquee-fading-left");
                            }
                        });
                    } else {
                        gsap.set(textEl, { x: 0 });
                        wrap.classList.remove("is-marquee-fading-left");
                    }
                }
            }
        });
    };

    const measureWrapOverflow = (wrap, textEl) => {
        if (!wrap || !textEl || typeof gsap === "undefined") return;

        // Reset to initial x=0 before measuring
        if (!wrap._marqueeTl) {
            gsap.killTweensOf(textEl);
            gsap.set(textEl, { x: 0 });
        }

        const containerWidth = wrap.clientWidth;
        const textWidth = Math.ceil(textEl.scrollWidth || textEl.getBoundingClientRect().width);
        const overflowDistance = textWidth - containerWidth;

        wrap._textEl = textEl;

        if (overflowDistance >= -6) {
            wrap.classList.add("is-overflowing");
            wrap._overflowDistance = Math.max(0, overflowDistance);
            wrap._duration = Math.max(3.0, wrap._overflowDistance / 26);
        } else {
            wrap.classList.remove("is-overflowing");
            wrap._overflowDistance = 0;
            if (wrap._marqueeTl) {
                wrap._marqueeTl.kill();
                wrap._marqueeTl = null;
            }
            gsap.killTweensOf(textEl);
            gsap.set(textEl, { x: 0 });
        }
    };

    const setupIndexMarquees = (containerList) => {
        const root = containerList || (indexScope ? indexScope.querySelector(".index-list") : null) || document.querySelector(".index-list");
        if (!root || typeof gsap === "undefined") return;

        const rows = root.querySelectorAll(".index-row");
        rows.forEach((row) => {
            // 1. Client text wrap
            let clientWrap = row.querySelector(".index-client-wrap");
            const clientEl = row.querySelector(".index-col-client");
            if (!clientWrap && clientEl) {
                clientWrap = document.createElement("div");
                clientWrap.className = "index-client-wrap";
                clientEl.parentNode.insertBefore(clientWrap, clientEl);
                clientWrap.appendChild(clientEl);
            }
            if (clientWrap && clientEl) {
                measureWrapOverflow(clientWrap, clientEl);
            }

            // 2. Sub-title text wrap
            let titleWrap = row.querySelector(".index-title-wrap");
            const titleEl = row.querySelector(".index-col-title");
            if (!titleWrap && titleEl) {
                titleWrap = document.createElement("div");
                titleWrap.className = "index-title-wrap";
                titleEl.parentNode.insertBefore(titleWrap, titleEl);
                titleWrap.appendChild(titleEl);
            }
            if (titleWrap && titleEl) {
                measureWrapOverflow(titleWrap, titleEl);
            }

            // Only currently active row should animate; all other rows stay at default position (x: 0)
            const isRowActive = (!isMobileLayout() && (row.classList.contains("is-hovered") || row.matches(":hover"))) ||
                                (isMobileLayout() && row.classList.contains("is-expanded"));
            if (isRowActive) {
                startRowMarquee(row);
            } else {
                stopRowMarquee(row, true);
            }
        });
    };

    const BUNNY_STREAM_BASE = "https://vz-ada4eb16-135.b-cdn.net";
    const PREVIEW_FILENAME = "play_480p.mp4";
    const projectMediaCache = new Map();

    const normalizeSrc = (val) => {
        if (!val) return "";
        const trimmed = val.trim();
        return trimmed.startsWith("//") ? "https:" + trimmed : trimmed;
    };

    const normalizeSrcset = (val) => {
        if (!val) return "";
        return val
            .split(",")
            .map((entry) => {
                const parts = entry.trim().split(/\s+/);
                if (!parts[0]) return "";
                parts[0] = normalizeSrc(parts[0]);
                return parts.join(" ");
            })
            .filter(Boolean)
            .join(", ");
    };

    const getDesktopPreviewSizes = () => "460px";
    const getMobilePreviewSizes = () => (window.innerWidth <= 767 ? "154px" : "219px");

    const getMobileMaxImgHeight = () => {
        const w = window.innerWidth;
        if (w <= 767) return 140;
        if (w <= 991) return 200;
        return 300;
    };

    const getMobileRenderedImgHeight = (natW, natH, boxW) => {
        if (!natW || !natH) return 0;
        const w = boxW > 0 ? boxW : (window.innerWidth <= 767 ? 154 : 219);
        const maxH = getMobileMaxImgHeight();
        const scale = Math.min(1, w / natW, maxH / natH);
        return Math.round(natH * scale);
    };

    const buildImageSpec = (media, isMobile) => {
        if (!media) return null;
        const url = normalizeSrc(media.poster || media.imgSrc);
        if (!url) return null;
        const matchesImg = Boolean(media.imgSrc && url === normalizeSrc(media.imgSrc));
        const srcset = matchesImg ? (media.srcset || "") : "";
        const sizes = srcset ? (isMobile ? getMobilePreviewSizes() : getDesktopPreviewSizes()) : "";
        const key = srcset ? `${url}|${srcset}|${sizes}` : url;
        return { url, srcset, sizes, key };
    };

    const applyImgSpec = (imgEl, spec, decodedEntry) => {
        if (!imgEl || !spec) return;
        imgEl.loading = "eager";
        imgEl.decoding = "sync";
        imgEl.setAttribute("loading", "eager");
        imgEl.setAttribute("decoding", "sync");
        if (imgEl.dataset.mgSpecKey === spec.key && imgEl.complete && imgEl.naturalWidth > 0) {
            return;
        }
        // When we already decoded a specific candidate URL, assign it directly so the browser
        // pulls the exact cached bitmap without re-evaluating srcset or decoding twice.
        if (decodedEntry && decodedEntry.currentSrc) {
            imgEl.removeAttribute("srcset");
            imgEl.removeAttribute("sizes");
            imgEl.src = decodedEntry.currentSrc;
        } else {
            if (spec.srcset) {
                if (spec.sizes) imgEl.sizes = spec.sizes;
                imgEl.srcset = spec.srcset;
            } else {
                imgEl.removeAttribute("srcset");
                imgEl.removeAttribute("sizes");
            }
            imgEl.src = spec.url;
        }
        imgEl.dataset.mgSpecKey = spec.key;
    };

    const preloadAndDecodeImage = (spec) => {
        if (!spec || !spec.url) return Promise.resolve(null);
        const cached = decodedImageCache.get(spec.key);
        if (cached) return Promise.resolve(cached);

        const existing = inFlightDecodes.get(spec.key);
        if (existing) return existing;

        const promise = new Promise((resolve) => {
            const img = new Image();
            img.decoding = "async";
            if (spec.sizes) img.sizes = spec.sizes;
            if (spec.srcset) img.srcset = spec.srcset;
            img.src = spec.url;

            let settled = false;
            const finish = (ok) => {
                if (settled) return;
                settled = true;
                inFlightDecodes.delete(spec.key);
                if (ok && img.naturalWidth > 0) {
                    const entry = {
                        ok: true,
                        natW: img.naturalWidth,
                        natH: img.naturalHeight,
                        currentSrc: img.currentSrc || spec.url,
                    };
                    decodedImageCache.set(spec.key, entry);
                    resolve(entry);
                } else {
                    resolve(null);
                }
            };

            if (typeof img.decode === "function") {
                img.decode().then(() => finish(true)).catch(() => {
                    if (img.complete && img.naturalWidth > 0) {
                        finish(true);
                    } else {
                        img.addEventListener("load", () => finish(true), { once: true });
                        img.addEventListener("error", () => finish(false), { once: true });
                    }
                });
            } else if (img.complete && img.naturalWidth > 0) {
                finish(true);
            } else {
                img.addEventListener("load", () => finish(true), { once: true });
                img.addEventListener("error", () => finish(false), { once: true });
            }
        });

        inFlightDecodes.set(spec.key, promise);
        return promise;
    };

    const padTwoDigits = (val) => {
        if (val === undefined || val === null) return "";
        const str = String(val).trim();
        if (!str) return "";
        const num = parseInt(str, 10);
        return !isNaN(num) ? String(num).padStart(2, "0") : str;
    };

    const extractVideoId = (input) => {
        if (!input) return "";
        const trimmed = input.trim();
        const idMatch = trimmed.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
        return idMatch ? idMatch[0] : trimmed;
    };

    const getBunny480pUrl = (videoId) => {
        if (!videoId) return "";
        const cleanId = extractVideoId(videoId);
        return `${BUNNY_STREAM_BASE}/${cleanId}/${PREVIEW_FILENAME}`;
    };

    const getBunnyThumbnailUrl = (videoId) => {
        if (!videoId) return "";
        const cleanId = extractVideoId(videoId);
        return `${BUNNY_STREAM_BASE}/${cleanId}/thumbnail.jpg`;
    };

    const fallbackVideoUrls = (videoId) => {
        const cleanId = extractVideoId(videoId);
        return [
            `${BUNNY_STREAM_BASE}/${cleanId}/play_480p.mp4`,
            `${BUNNY_STREAM_BASE}/${cleanId}/play_720p.mp4`,
            `${BUNNY_STREAM_BASE}/${cleanId}/play_360p.mp4`,
            `${BUNNY_STREAM_BASE}/${cleanId}/play_1080p.mp4`,
        ];
    };

    // Comprehensive video ID finder across any attributes, embeds, or text blocks
    const findVideoIdInItem = (item) => {
        if (!item) return "";

        // 1. Check direct attributes on item
        const attrNames = [
            "data-video-id",
            "data-video",
            "data-bunny-id",
            "data-bunny-video-id",
            "data-src",
        ];
        for (const attr of attrNames) {
            const val = item.getAttribute(attr);
            if (val && extractVideoId(val)) return extractVideoId(val);
        }

        // 2. Check child elements with attributes
        for (const attr of attrNames) {
            const child = item.querySelector(`[${attr}]`);
            if (child) {
                const val = child.getAttribute(attr);
                if (val && extractVideoId(val)) return extractVideoId(val);
            }
        }

        // 3. Check video or source tags
        const vidOrSource = item.querySelector("video, source");
        if (vidOrSource) {
            const src = vidOrSource.getAttribute("src") || vidOrSource.getAttribute("data-src") || "";
            if (src && extractVideoId(src)) return extractVideoId(src);
        }

        // 4. Check classes
        const classTargets = item.querySelectorAll(".media-data, .video-id, .bunny-video-id, .video-embed, .video-data, [data-field='video']");
        for (const el of classTargets) {
            const dataVal = el.getAttribute("data-video-id") || el.getAttribute("data-src");
            if (dataVal && extractVideoId(dataVal)) return extractVideoId(dataVal);
            const txt = el.textContent?.trim() || "";
            if (txt && extractVideoId(txt)) return extractVideoId(txt);
        }

        // 5. Fallback: inspect any text container for UUID
        const textNodes = item.querySelectorAll("div, span, p");
        for (const el of textNodes) {
            if (el.children.length === 0) {
                const txt = el.textContent?.trim() || "";
                const match = txt.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
                if (match) return match[0];
            }
        }

        return "";
    };

    // Derives or retrieves the exact project slug with robust fallbacks
    const getProjectSlug = (row) => {
        if (!row) return "";

        // 1. Direct attribute on row
        let s = row.getAttribute("data-slug") || row.getAttribute("data-project-slug") || "";
        if (s) return s.replace(/^\/projects\//, "").replace(/^\//, "").trim();

        // 2. Attribute on any child element
        const childWithSlug = row.querySelector("[data-slug], [data-project-slug]");
        if (childWithSlug) {
            s = childWithSlug.getAttribute("data-slug") || childWithSlug.getAttribute("data-project-slug") || "";
            if (s) return s.replace(/^\/projects\//, "").replace(/^\//, "").trim();
        }

        // 3. Link block inside row (e.g. <a href="/projects/olivia-rodrigo">)
        const link = row.querySelector("a[href*='/projects/']");
        if (link) {
            const href = link.getAttribute("href") || "";
            const parts = href.split("/projects/");
            if (parts[1]) return parts[1].split("/")[0].split("?")[0].trim();
        }

        // 4. Derive from client name / title via slugification
        const clientEl = row.querySelector(".index-col-client, [data-client]");
        const clientTxt = clientEl?.getAttribute("data-client") || clientEl?.textContent?.trim() || "";
        if (clientTxt) {
            return clientTxt
                .toLowerCase()
                .trim()
                .replace(/\$/g, "-")
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");
        }

        return "";
    };

    // ----------------------------------------------------
    // APPEAR ANIMATION (Subtle Floating Column Stagger)
    // ----------------------------------------------------
    let isAppearAnimating = false;

    const playAppearAnimation = (list) => {
        if (!list) return;

        const colNums = Array.from(list.querySelectorAll(".index-col-num"));
        const clientWraps = Array.from(list.querySelectorAll(".index-client-wrap")).length
            ? Array.from(list.querySelectorAll(".index-client-wrap"))
            : Array.from(list.querySelectorAll(".index-col-client"));
        const titleWraps = Array.from(list.querySelectorAll(".index-title-wrap")).length
            ? Array.from(list.querySelectorAll(".index-title-wrap"))
            : Array.from(list.querySelectorAll(".index-col-title"));

        if (!colNums.length && !clientWraps.length && !titleWraps.length) return;

        const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (prefersReducedMotion) return;

        const executeAnim = () => {
            if (typeof gsap === "undefined") return;

            if (appearTimeline) {
                appearTimeline.kill();
                appearTimeline = null;
            }

            isAppearAnimating = true;
            list.classList.add("is-appearing");
            list.style.pointerEvents = "none";

            const allTargets = [...colNums, ...clientWraps, ...titleWraps];
            gsap.set(allTargets, { opacity: 0, y: 22, force3D: true });

            appearTimeline = gsap.timeline({
                onComplete: () => {
                    gsap.set(allTargets, { clearProps: "transform,opacity" });
                    appearTimeline = null;
                    isAppearAnimating = false;
                    list.classList.remove("is-appearing");
                    list.style.pointerEvents = "";

                    setupIndexMarquees(list);

                    const hoveredRow = list.querySelector(".index-row:hover");
                    if (hoveredRow && !isMobileLayout()) {
                        list.classList.add("has-hovered-item");
                        hoveredRow.classList.add("is-hovered");
                        startRowMarquee(hoveredRow);

                        const slug = getProjectSlug(hoveredRow);
                        const desktopMediaContainer = hoveredRow.querySelector(".index-media-desktop");
                        const currentMedia = hoveredRow._mediaItems || [];
                        if (desktopMediaContainer && currentMedia.length) {
                            const fullHeight = desktopMediaContainer.scrollHeight;
                            if (fullHeight > 19) {
                                desktopMediaContainer.style.setProperty("--media-overflow-height", `${fullHeight}px`);
                            }
                            desktopMediaContainer.querySelectorAll(".index-media-item").forEach((b, idx) => {
                                b.classList.toggle("is-active", idx === 0);
                            });
                            if (typeof activeShowDesktopPreview === "function") {
                                activeShowDesktopPreview(currentMedia[0], slug);
                            }
                        }
                    }
                }
            });

            appearTimeline
                .to(colNums, { opacity: 1, y: 0, duration: 0.85, ease: "power2.inOut", force3D: true }, 0.02)
                .to(clientWraps, { opacity: 1, y: 0, duration: 0.85, ease: "power2.inOut", force3D: true }, 0.12)
                .to(titleWraps, { opacity: 1, y: 0, duration: 0.85, ease: "power2.inOut", force3D: true }, 0.22);
        };

        if (typeof gsap !== "undefined") {
            executeAnim();
        } else {
            if (checkGsapInterval) clearInterval(checkGsapInterval);
            if (checkGsapTimeout) clearTimeout(checkGsapTimeout);
            checkGsapInterval = setInterval(() => {
                if (typeof gsap !== "undefined") {
                    clearInterval(checkGsapInterval);
                    checkGsapInterval = null;
                    if (checkGsapTimeout) {
                        clearTimeout(checkGsapTimeout);
                        checkGsapTimeout = null;
                    }
                    executeAnim();
                }
            }, 20);
            checkGsapTimeout = setTimeout(() => {
                if (checkGsapInterval) {
                    clearInterval(checkGsapInterval);
                    checkGsapInterval = null;
                }
                checkGsapTimeout = null;
            }, 2000);
        }
    };

    // ----------------------------------------------------
    // INITIALIZATION & TEARDOWN
    // ----------------------------------------------------
    function initIndex(container) {
        const scope = container || document.querySelector(".index-section") || document;
        const section = scope.classList?.contains("index-section") ? scope : scope.querySelector(".index-section");
        const list = scope.querySelector(".index-list");

        if (!section || !list) return;
        if (scope && scope._isIndexMounted) return;
        destroyIndex();
        if (scope) scope._isIndexMounted = true;
        indexScope = scope;

        // Check for saved mobile state to restore (ONLY when returning from project-detail)
        let restoreSlug = null;
        let restoreSlide = 0;
        let restoreScroll = null;
        let isRestoreFromDetail = false;

        try {
            isRestoreFromDetail = sessionStorage.getItem("mg_index_restore_from_detail") === "true";
            if (isRestoreFromDetail) {
                restoreSlug = sessionStorage.getItem("mg_index_restore_slug");
                const savedSlide = sessionStorage.getItem("mg_index_restore_slide");
                restoreSlide = savedSlide !== null ? parseInt(savedSlide, 10) : 0;
                const savedScroll = sessionStorage.getItem("mg_index_restore_scroll");
                if (savedScroll !== null) {
                    restoreScroll = parseFloat(savedScroll);
                }
            }
        } catch (_) { }

        const isComingFromDetail = Boolean(
            scope?._isFromProjectDetail ||
            window.__mgEnteringFromDetail ||
            isRestoreFromDetail
        );
        const isRestoring = isComingFromDetail;

        // Subtle GSAP appear animation for columns: numbers -> client name -> subtitle
        // When coming from Project Details, appear instantly without any floating animation
        if (!scope._deferAppear && !window.__mgEnteringFromHome && !isComingFromDetail) {
            setupIndexMarquees(list);
            playAppearAnimation(list);
        } else if (isComingFromDetail) {
            if (appearTimeline) {
                appearTimeline.kill();
                appearTimeline = null;
            }
            isAppearAnimating = false;
            const allTargets = list.querySelectorAll(".index-col-num, .index-client-wrap, .index-title-wrap, .index-col-client, .index-col-title");
            if (typeof gsap !== "undefined" && allTargets.length) {
                gsap.set(allTargets, { opacity: 1, y: 0, clearProps: "transform,opacity" });
            }
            list.classList.remove("is-appearing");
            list.style.pointerEvents = "";
            setupIndexMarquees(list);
        } else {
            setupIndexMarquees(list);
        }

        indexAbortController = new AbortController();
        const { signal } = indexAbortController;

        // Support Multi-Collection-List if additional index-list-wrappers are added in Webflow Designer
        const allIndexWrappers = Array.from(scope.querySelectorAll(".index-list-wrapper"));
        if (allIndexWrappers.length > 1) {
            allIndexWrappers.slice(1).forEach((w) => {
                const extraRows = Array.from(w.querySelectorAll(".index-row"));
                extraRows.forEach((r) => list.appendChild(r));
                w.style.display = "none";
            });
        }

        const rows = Array.from(list.querySelectorAll(".index-row"));
        if (!rows.length) return;

        // Neutralize broken 403 Webflow SVG placeholders & disable lazy/async paint on preview imgs
        const TRANSPARENT_PIXEL = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3C/svg%3E";
        scope.querySelectorAll(".index-mobile-img, .index-preview-img").forEach((img) => {
            img.loading = "eager";
            img.decoding = "sync";
            img.setAttribute("loading", "eager");
            img.setAttribute("decoding", "sync");
            const s = img.getAttribute("src") || "";
            if (s.includes("placeholder")) {
                img.src = TRANSPARENT_PIXEL;
            }
        });

        // Desktop Preview Stage Elements
        const previewStage = scope.querySelector(".index-preview-stage");
        const previewImg = previewStage ? previewStage.querySelector(".index-preview-img") : null;
        const previewVideoEmbed = previewStage ? previewStage.querySelector(".index-preview-video-embed") : null;

        // Ensure video element exists inside previewVideoEmbed
        let previewVideoEl = previewVideoEmbed ? previewVideoEmbed.querySelector("video") : null;
        if (previewVideoEmbed && !previewVideoEl) {
            previewVideoEl = document.createElement("video");
            previewVideoEl.playsInline = true;
            previewVideoEl.setAttribute("playsinline", "");
            previewVideoEl.setAttribute("webkit-playsinline", "true");
            previewVideoEl.muted = true;
            previewVideoEl.defaultMuted = true;
            previewVideoEl.setAttribute("muted", "");
            previewVideoEl.loop = true;
            previewVideoEl.setAttribute("loop", "");
            previewVideoEl.autoplay = true;
            previewVideoEl.setAttribute("autoplay", "");
            previewVideoEl.setAttribute("controlsList", "nodownload");
            previewVideoEl.setAttribute("disablePictureInPicture", "true");
            previewVideoEl.setAttribute("oncontextmenu", "return false;");
            previewVideoEl.setAttribute("draggable", "false");
            previewVideoEmbed.appendChild(previewVideoEl);
        }

        // Preview stage click: links to the project page for the currently previewed media
        if (previewStage) {
            previewStage.addEventListener("click", () => {
                if (isMobileLayout()) return;
                const slug = previewStage.dataset.currentSlug;
                const idx = parseInt(previewStage.dataset.currentIdx || "0", 10);
                if (slug) {
                    navigateToProject(slug, idx);
                }
            }, { signal });

            previewStage.addEventListener("pointerleave", (e) => {
                if (isMobileLayout()) return;
                if (e.relatedTarget && (list.contains(e.relatedTarget) || previewStage.contains(e.relatedTarget))) return;
                list.querySelectorAll(".index-row.is-hovered").forEach((r) => {
                    r.classList.remove("is-hovered");
                    stopRowMarquee(r);
                    const d = r.querySelector(".index-media-desktop");
                    if (d) {
                        d.style.removeProperty("--media-overflow-height");
                        d.querySelectorAll(".index-media-item").forEach((b) => b.classList.remove("is-active"));
                    }
                });
                list.classList.remove("has-hovered-item");
                hideDesktopPreview();
            }, { signal });
        }

        list.addEventListener("pointerleave", (e) => {
            if (isMobileLayout()) return;
            if (e.relatedTarget && (list.contains(e.relatedTarget) || (previewStage && previewStage.contains(e.relatedTarget)))) return;
            list.querySelectorAll(".index-row.is-hovered").forEach((r) => {
                r.classList.remove("is-hovered");
                stopRowMarquee(r);
                const d = r.querySelector(".index-media-desktop");
                if (d) {
                    d.style.removeProperty("--media-overflow-height");
                    d.querySelectorAll(".index-media-item").forEach((b) => b.classList.remove("is-active"));
                }
            });
            list.classList.remove("has-hovered-item");
            hideDesktopPreview();
        }, { signal });

        // ----------------------------------------------------
        // MEDIA DATA EXTRACTION
        // ----------------------------------------------------
        const parseRowMedia = (row, projectNum) => {
            const gallerySource = row.querySelector(".index-gallery-source");
            const mediaItems = [];

            if (gallerySource) {
                const nestedItems = Array.from(gallerySource.querySelectorAll(".index-gallery-item, .w-dyn-item"));
                nestedItems.forEach((item, idx) => {
                    const imgEl = item.querySelector("img");
                    const mediaDataEl = item.querySelector(".media-data, [data-img], [data-video-id]");

                    let imgSrc = mediaDataEl?.getAttribute("data-img") ||
                        imgEl?.getAttribute("src") ||
                        imgEl?.getAttribute("data-src") || "";

                    const rawSrcset = imgEl?.getAttribute("srcset") || "";
                    const srcset = imgSrc && imgEl?.getAttribute("src") ? normalizeSrcset(rawSrcset) : "";

                    if (!imgSrc && rawSrcset) {
                        const candidates = rawSrcset.split(",").map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);
                        imgSrc = candidates[candidates.length - 1] || candidates[0] || "";
                    }

                    imgSrc = normalizeSrc(imgSrc);

                    const natWAttr = parseInt(imgEl?.getAttribute("width") || "0", 10);
                    const natHAttr = parseInt(imgEl?.getAttribute("height") || "0", 10);
                    const natW = natWAttr > 0 ? natWAttr : 0;
                    const natH = natHAttr > 0 ? natHAttr : 0;

                    const videoId = findVideoIdInItem(item);
                    const poster = imgSrc || (videoId ? getBunnyThumbnailUrl(videoId) : "");
                    const label = `${projectNum}-${padTwoDigits(idx + 1)}`;

                    mediaItems.push({
                        label,
                        idx,
                        imgSrc,
                        srcset,
                        natW,
                        natH,
                        videoId,
                        poster,
                    });
                });
            }

            // Fallback: If no nested items found, check for a single cover image
            if (!mediaItems.length) {
                const fallbackImg = row.querySelector("img");
                const imgSrc = normalizeSrc(fallbackImg?.getAttribute("src") || fallbackImg?.currentSrc || "");
                const srcset = normalizeSrcset(fallbackImg?.getAttribute("srcset") || "");
                const natWAttr = parseInt(fallbackImg?.getAttribute("width") || "0", 10);
                const natHAttr = parseInt(fallbackImg?.getAttribute("height") || "0", 10);
                if (imgSrc) {
                    mediaItems.push({
                        label: `${projectNum}-01`,
                        idx: 0,
                        imgSrc,
                        srcset,
                        natW: natWAttr > 0 ? natWAttr : 0,
                        natH: natHAttr > 0 ? natHAttr : 0,
                        videoId: "",
                        poster: imgSrc,
                    });
                }
            }

            return mediaItems;
        };

        // ----------------------------------------------------
        // PROJECT NAVIGATION HANDLER
        // ----------------------------------------------------
        const navigateToProject = (slug, slideIndex = 0) => {
            if (!slug) return;
            const cleanSlug = slug.replace(/^\/projects\//, "").replace(/^\//, "").trim();
            if (!cleanSlug) return;

            const safeSlide = Math.max(0, parseInt(slideIndex || 0, 10));

            // Save mobile accordion & scroll state when navigating to project detail
            try {
                if (isMobileLayout()) {
                    const rowToSave = activeMobileRow || rows.find((r) => getProjectSlug(r) === cleanSlug);
                    const openSlug = rowToSave ? getProjectSlug(rowToSave) : cleanSlug;
                    const activeBtn = rowToSave?.querySelector(".index-media-mobile .index-media-item.is-active");
                    const activeIdx = activeBtn ? parseInt(activeBtn.getAttribute("data-media-idx") || "0", 10) : safeSlide;
                    sessionStorage.setItem("mg_index_restore_slug", openSlug);
                    sessionStorage.setItem("mg_index_restore_slide", String(activeIdx));
                }
                sessionStorage.setItem("mg_index_restore_scroll", String(window.scrollY || window.pageYOffset || 0));
                sessionStorage.setItem("mg_index_restore_from_detail", "true");
            } catch (_) { }

            // Store target slide in sessionStorage (0-based)
            try {
                sessionStorage.setItem("mg_target_slide", String(safeSlide));
            } catch (_) { }

            // Target URL (1-based query parameter for human-readable URLs)
            const targetUrl = safeSlide > 0 ? `/projects/${cleanSlug}?slide=${safeSlide + 1}` : `/projects/${cleanSlug}`;

            if (typeof barba !== "undefined" && barba.go) {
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
                    console.warn("[Index] barba.go failed:", err);
                }
            }
            window.location.href = targetUrl;
        };

        // ----------------------------------------------------
        // DESKTOP PREVIEW CONTROLLER
        // ----------------------------------------------------
        let desktopPreviewReqId = 0;
        const showDesktopPreview = (media, slug) => {
            if (!previewStage || isMobileLayout() || window.__mgIsTransitioning) return;

            const reqId = ++desktopPreviewReqId;
            if (slug) previewStage.dataset.currentSlug = slug;
            if (media && media.idx !== undefined) previewStage.dataset.currentIdx = String(media.idx);

            // 1. Decode-gate the thumbnail/poster image using right-sized srcset
            const spec = buildImageSpec(media, false);
            const cachedEntry = spec ? decodedImageCache.get(spec.key) : null;
            if (previewImg && spec) {
                previewImg.style.display = "block";
                if (cachedEntry) {
                    applyImgSpec(previewImg, spec, cachedEntry);
                    previewImg.style.opacity = "1";
                    if (!media.natW && cachedEntry.natW) media.natW = cachedEntry.natW;
                    if (!media.natH && cachedEntry.natH) media.natH = cachedEntry.natH;
                } else if (previewImg.dataset.mgSpecKey !== spec.key || !previewImg.complete || !previewImg.naturalWidth) {
                    previewImg.style.opacity = "0";
                    preloadAndDecodeImage(spec).then((entry) => {
                        if (signal.aborted || reqId !== desktopPreviewReqId || !previewStage.classList.contains("is-visible")) return;
                        if (entry) {
                            if (!media.natW && entry.natW) media.natW = entry.natW;
                            if (!media.natH && entry.natH) media.natH = entry.natH;
                            applyImgSpec(previewImg, spec, entry);
                            previewImg.style.opacity = "1";
                            if (previewVideoEl && media.videoId && previewVideoEl.dataset.currentId === media.videoId) {
                                previewVideoEl.poster = entry.currentSrc;
                            }
                        } else {
                            applyImgSpec(previewImg, spec, null);
                            previewImg.style.opacity = "1";
                        }
                    });
                }
            }

            // 2. Load and play video if this media is a motion item
            if (media.videoId) {
                const videoSrc = getBunny480pUrl(media.videoId);
                if (previewVideoEl) {
                    if (previewVideoEl.dataset.currentId !== media.videoId) {
                        previewVideoEl.dataset.currentId = media.videoId;
                        if (cachedEntry) {
                            previewVideoEl.poster = cachedEntry.currentSrc;
                        } else {
                            previewVideoEl.removeAttribute("poster");
                        }
                        previewVideoEl.src = videoSrc;

                        // Fallback chain for video variants
                        const fallbacks = fallbackVideoUrls(media.videoId);
                        let attemptIndex = 0;
                        previewVideoEl.onerror = () => {
                            if (signal.aborted || !previewVideoEl.getAttribute("src") || previewVideoEl.dataset.currentId !== media.videoId) return;
                            if (window.__mgIsTransitioning || !previewStage || !previewStage.classList.contains("is-visible")) return;
                            attemptIndex++;
                            if (attemptIndex < fallbacks.length) {
                                previewVideoEl.src = fallbacks[attemptIndex];
                                previewVideoEl.load();
                                previewVideoEl.play().catch(() => { });
                            }
                        };

                        previewVideoEl.load();
                    }

                    if (previewVideoEmbed) {
                        previewVideoEmbed.style.display = "block";
                    }

                    previewVideoEl.play().catch(() => { });
                    activeDesktopVideo = previewVideoEl;
                }
            } else {
                // Pure image item
                if (previewVideoEl) {
                    try {
                        previewVideoEl.pause();
                        previewVideoEl.removeAttribute("src");
                        delete previewVideoEl.dataset.currentId;
                        previewVideoEl.load();
                    } catch (_) { }
                }
                if (previewVideoEmbed) {
                    previewVideoEmbed.style.display = "none";
                }
            }

            previewStage.classList.add("is-visible");
        };

        activeShowDesktopPreview = showDesktopPreview;

        const hideDesktopPreview = () => {
            if (!previewStage) return;
            desktopPreviewReqId++;
            previewStage.classList.remove("is-visible");
            delete previewStage.dataset.currentSlug;
            delete previewStage.dataset.currentIdx;

            if (activeDesktopVideo) {
                try {
                    activeDesktopVideo.pause();
                    activeDesktopVideo.removeAttribute("src");
                    delete activeDesktopVideo.dataset.currentId;
                    activeDesktopVideo.load();
                } catch (_) { }
                activeDesktopVideo = null;
            }

            if (previewVideoEmbed) {
                previewVideoEmbed.style.display = "none";
            }
        };

        // ----------------------------------------------------
        // MOBILE ACCORDION & MEDIA SWITCHER
        // ----------------------------------------------------
        const selectMobileMedia = (row, media, options = {}) => {
            if (!row || !media) return;
            const mobileMediaBox = row.querySelector(".index-mobile-media-box");
            if (!mobileMediaBox) return;

            const { onReady = null } = options;
            const reqId = (row._mobileMediaReqId = (row._mobileMediaReqId || 0) + 1);

            const mobileImg = mobileMediaBox.querySelector(".index-mobile-img");
            const mobileVideoEmbed = mobileMediaBox.querySelector(".index-mobile-video-embed, .index-preview-video-embed, .w-embed");
            let mobileVideoEl = mobileVideoEmbed ? mobileVideoEmbed.querySelector("video") : null;

            if (mobileVideoEmbed && !mobileVideoEl) {
                mobileVideoEl = document.createElement("video");
                mobileVideoEl.playsInline = true;
                mobileVideoEl.setAttribute("playsinline", "");
                mobileVideoEl.setAttribute("webkit-playsinline", "true");
                mobileVideoEl.muted = true;
                mobileVideoEl.defaultMuted = true;
                mobileVideoEl.setAttribute("muted", "");
                mobileVideoEl.loop = true;
                mobileVideoEl.setAttribute("loop", "");
                mobileVideoEl.autoplay = true;
                mobileVideoEl.setAttribute("autoplay", "");
                mobileVideoEl.setAttribute("controlsList", "nodownload");
                mobileVideoEl.setAttribute("disablePictureInPicture", "true");
                mobileVideoEl.setAttribute("oncontextmenu", "return false;");
                mobileVideoEl.setAttribute("draggable", "false");
                mobileVideoEmbed.appendChild(mobileVideoEl);
            }

            // Update active state on mobile buttons immediately for crisp tap feedback
            const mobileBtns = row.querySelectorAll(".index-media-mobile .index-media-item");
            mobileBtns.forEach((btn) => {
                const bIdx = parseInt(btn.getAttribute("data-media-idx") || "-1", 10);
                btn.classList.toggle("is-active", bIdx === media.idx);
            });

            const startMobileVideo = (posterUrl) => {
                if (signal.aborted || reqId !== row._mobileMediaReqId || !row.classList.contains("is-expanded")) return;
                if (media.videoId) {
                    const videoSrc = getBunny480pUrl(media.videoId);
                    if (mobileVideoEl) {
                        if (mobileVideoEl.dataset.currentId !== media.videoId) {
                            mobileVideoEl.dataset.currentId = media.videoId;
                            if (posterUrl) {
                                mobileVideoEl.poster = posterUrl;
                            } else {
                                mobileVideoEl.removeAttribute("poster");
                            }
                            mobileVideoEl.muted = true;
                            mobileVideoEl.defaultMuted = true;
                            mobileVideoEl.setAttribute("muted", "");
                            mobileVideoEl.src = videoSrc;

                            const fallbacks = fallbackVideoUrls(media.videoId);
                            let attemptIndex = 0;
                            mobileVideoEl.onerror = () => {
                                if (signal.aborted || !mobileVideoEl.getAttribute("src") || mobileVideoEl.dataset.currentId !== media.videoId) return;
                                if (window.__mgIsTransitioning || !row.classList.contains("is-expanded")) return;
                                attemptIndex++;
                                if (attemptIndex < fallbacks.length) {
                                    mobileVideoEl.src = fallbacks[attemptIndex];
                                    mobileVideoEl.load();
                                    const p = mobileVideoEl.play();
                                    if (p && typeof p.catch === "function") p.catch(() => { });
                                }
                            };

                            mobileVideoEl.load();
                        }

                        if (mobileVideoEmbed) {
                            mobileVideoEmbed.style.display = "block";
                        }

                        const tryPlay = () => {
                            if (signal.aborted || !row.classList.contains("is-expanded") || mobileVideoEl.dataset.currentId !== media.videoId) return;
                            const playPromise = mobileVideoEl.play();
                            if (playPromise && typeof playPromise.catch === "function") {
                                playPromise.catch(() => {
                                    const onCanPlay = () => {
                                        mobileVideoEl.removeEventListener("canplay", onCanPlay);
                                        mobileVideoEl.removeEventListener("loadeddata", onCanPlay);
                                        if (signal.aborted || !row.classList.contains("is-expanded") || mobileVideoEl.dataset.currentId !== media.videoId) return;
                                        mobileVideoEl.play().catch(() => { });
                                    };
                                    mobileVideoEl.addEventListener("canplay", onCanPlay, { once: true, signal });
                                    mobileVideoEl.addEventListener("loadeddata", onCanPlay, { once: true, signal });
                                });
                            }
                        };

                        if (window.__mgIsTransitioning) {
                            window.addEventListener("mg-transition-complete", tryPlay, { once: true, signal });
                        } else {
                            tryPlay();
                        }

                        activeMobileVideo = mobileVideoEl;
                    }
                } else {
                    if (mobileVideoEl) {
                        try {
                            mobileVideoEl.pause();
                            mobileVideoEl.removeAttribute("src");
                            delete mobileVideoEl.dataset.currentId;
                            mobileVideoEl.removeAttribute("poster");
                            mobileVideoEl.load();
                        } catch (_) { }
                    }
                    if (mobileVideoEmbed) {
                        mobileVideoEmbed.style.display = "none";
                    }
                }
            };

            const spec = buildImageSpec(media, true);
            if (!mobileImg || !spec) {
                startMobileVideo("");
                if (typeof onReady === "function") onReady();
                return;
            }

            const cachedEntry = decodedImageCache.get(spec.key);
            const knownW = (cachedEntry && cachedEntry.natW) || media.natW || 0;
            const knownH = (cachedEntry && cachedEntry.natH) || media.natH || 0;

            // Already displaying the exact same decoded image (e.g. post-hydration re-sync)
            if (mobileImg.dataset.mgSpecKey === spec.key && mobileImg.complete && mobileImg.naturalWidth > 0) {
                mobileImg.style.display = "block";
                mobileImg.style.opacity = "1";
                mobileImg.style.visibility = "visible";
                mobileMediaBox.style.aspectRatio = "";
                mobileMediaBox.style.minHeight = "";
                startMobileVideo(mobileImg.currentSrc || spec.url);
                if (typeof onReady === "function") onReady();
                return;
            }

            // If cached & decoded in memory, swap immediately with zero jump or flash
            if (cachedEntry) {
                if (!media.natW && cachedEntry.natW) media.natW = cachedEntry.natW;
                if (!media.natH && cachedEntry.natH) media.natH = cachedEntry.natH;
                applyImgSpec(mobileImg, spec, cachedEntry);
                mobileImg.style.display = "block";
                mobileImg.style.opacity = "1";
                mobileImg.style.visibility = "visible";
                mobileMediaBox.style.aspectRatio = "";
                mobileMediaBox.style.minHeight = "";
                startMobileVideo(cachedEntry.currentSrc);
                if (typeof onReady === "function") onReady();
                return;
            }

            // Cold image: hold current box height (for 01->02 switches) or exact Webflow-capped height
            const currentBoxH = mobileMediaBox.offsetHeight;
            const cappedH = getMobileRenderedImgHeight(knownW, knownH, mobileMediaBox.offsetWidth);
            mobileMediaBox.style.aspectRatio = "";
            if (cappedH > 0) {
                mobileMediaBox.style.minHeight = `${cappedH}px`;
            } else if (currentBoxH > 0) {
                mobileMediaBox.style.minHeight = `${currentBoxH}px`;
            }

            mobileImg.style.display = "block";
            mobileImg.style.opacity = "0";
            mobileImg.style.visibility = "visible";

            let readyCalled = false;
            let readyTimer = null;
            const callOnReady = () => {
                if (readyCalled || signal.aborted || reqId !== row._mobileMediaReqId || !row.classList.contains("is-expanded")) return;
                readyCalled = true;
                if (readyTimer) {
                    clearTimeout(readyTimer);
                    readyTimer = null;
                }
                if (typeof onReady === "function") onReady();
            };

            // Wait for the cold image to finish decoding before opening the drawer so it never
            // paints top-to-bottom or pushes sibling rows down mid-open (with a safe 2.5s cap).
            if (typeof onReady === "function") {
                readyTimer = setTimeout(callOnReady, 2500);
            }

            preloadAndDecodeImage(spec).then((entry) => {
                if (signal.aborted || reqId !== row._mobileMediaReqId || !row.classList.contains("is-expanded")) {
                    if (readyTimer) clearTimeout(readyTimer);
                    return;
                }
                if (entry) {
                    if (!media.natW && entry.natW) media.natW = entry.natW;
                    if (!media.natH && entry.natH) media.natH = entry.natH;
                }
                applyImgSpec(mobileImg, spec, entry);
                mobileImg.style.opacity = "1";
                mobileMediaBox.style.aspectRatio = "";
                mobileMediaBox.style.minHeight = "";
                startMobileVideo(entry ? entry.currentSrc : spec.url);
                callOnReady();
            });
        };

        const animateDrawerOpen = (row) => {
            const drawer = row.querySelector(".index-row-drawer");
            if (!drawer || !row.classList.contains("is-expanded")) return;
            if (typeof gsap !== "undefined") {
                gsap.killTweensOf(drawer);
                gsap.fromTo(
                    drawer,
                    { height: 0, opacity: 0 },
                    {
                        height: "auto",
                        opacity: 1,
                        duration: 0.35,
                        ease: "power2.out",
                        force3D: true,
                    }
                );
            } else {
                drawer.style.height = "auto";
                drawer.style.opacity = "1";
            }
        };

        const expandRow = (row) => {
            if (activeMobileRow && activeMobileRow !== row) {
                collapseRow(activeMobileRow);
            }

            activeMobileRow = row;
            row.classList.add("is-expanded");
            list.classList.add("has-active-mobile");
            startRowMarquee(row);

            const slug = getProjectSlug(row);
            const colNum = row.querySelector(".index-col-num");
            const projectNum = padTwoDigits(row.getAttribute("data-project-num") || colNum?.textContent?.trim() || "");
            if (slug && !row._isHydrated) {
                enqueueHydration(row, slug, projectNum, true);
            }

            const drawer = row.querySelector(".index-row-drawer");
            if (!drawer) return;

            const mediaItems = row._mediaItems || [];
            if (mediaItems.length) {
                selectMobileMedia(row, mediaItems[0], {
                    onReady: () => animateDrawerOpen(row),
                });
                preloadRowMedia(row);
            } else {
                animateDrawerOpen(row);
            }
        };

        const collapseRow = (row) => {
            if (!row) return;
            row._mobileMediaReqId = (row._mobileMediaReqId || 0) + 1;
            row.classList.remove("is-expanded");
            stopRowMarquee(row);

            const drawer = row.querySelector(".index-row-drawer");
            if (drawer) {
                if (typeof gsap !== "undefined") {
                    gsap.killTweensOf(drawer);
                    gsap.to(drawer, {
                        height: 0,
                        opacity: 0,
                        duration: 0.25,
                        ease: "power2.inOut",
                        force3D: true,
                        onComplete: () => {
                            drawer.style.height = "0";
                        },
                    });
                } else {
                    drawer.style.height = "0";
                    drawer.style.opacity = "0";
                }
            }

            const mobileMediaBox = drawer ? drawer.querySelector(".index-mobile-media-box") : null;
            if (mobileMediaBox) {
                mobileMediaBox.style.aspectRatio = "";
                mobileMediaBox.style.minHeight = "";
            }

            // Clean up any playing video in mobile drawer
            const mobileVideo = drawer ? drawer.querySelector("video") : null;
            if (mobileVideo) {
                try {
                    mobileVideo.pause();
                    mobileVideo.removeAttribute("src");
                    delete mobileVideo.dataset.currentId;
                    mobileVideo.removeAttribute("poster");
                    mobileVideo.load();
                } catch (_) { }
            }
            const mobileEmbed = drawer ? drawer.querySelector(".index-mobile-video-embed, .index-preview-video-embed, .w-embed") : null;
            if (mobileEmbed) {
                mobileEmbed.style.display = "none";
            }

            if (activeMobileRow === row) {
                activeMobileRow = null;
                list.classList.remove("has-active-mobile");
            }
        };

        // ----------------------------------------------------
        // MEDIA BUTTON BUILDER
        // ----------------------------------------------------
        const buildMediaButtons = (row, mediaList, signalToUse) => {
            row._mediaItems = mediaList;
            const slug = getProjectSlug(row);

            // 1. Desktop buttons
            const desktopMediaContainer = row.querySelector(".index-media-desktop");
            if (desktopMediaContainer) {
                const currentActiveIdx = desktopMediaContainer.querySelector(".index-media-item.is-active")?.getAttribute("data-media-idx");
                const activeIdxNum = currentActiveIdx ? parseInt(currentActiveIdx, 10) : (row.classList.contains("is-hovered") ? 0 : -1);

                desktopMediaContainer.innerHTML = "";
                mediaList.forEach((media, mIdx) => {
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.className = `index-media-item${mIdx === activeIdxNum ? " is-active" : ""}`;
                    btn.textContent = media.label;
                    btn.setAttribute("data-media-idx", String(mIdx));
                    btn.setAttribute("aria-label", `Show media ${media.label}`);

                    btn.addEventListener("pointerenter", (e) => {
                        e.stopPropagation();
                        if (isAppearAnimating || row.closest(".index-list")?.classList.contains("is-appearing")) return;
                        desktopMediaContainer.querySelectorAll(".index-media-item").forEach((b) => b.classList.remove("is-active"));
                        btn.classList.add("is-active");
                        showDesktopPreview(media, slug);
                    }, { signal: signalToUse });

                    btn.addEventListener("click", (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (slug) {
                            navigateToProject(slug, mIdx);
                        }
                    }, { signal: signalToUse });

                    desktopMediaContainer.appendChild(btn);
                });

                if (row.classList.contains("is-hovered")) {
                    const fullHeight = desktopMediaContainer.scrollHeight;
                    if (fullHeight > 19) {
                        desktopMediaContainer.style.setProperty("--media-overflow-height", `${fullHeight}px`);
                    }
                }
            }

            // 2. Mobile buttons
            const mobileMediaContainer = row.querySelector(".index-media-mobile");
            if (mobileMediaContainer) {
                const currentActiveIdx = mobileMediaContainer.querySelector(".index-media-item.is-active")?.getAttribute("data-media-idx");
                const activeIdxNum = currentActiveIdx ? parseInt(currentActiveIdx, 10) : 0;

                mobileMediaContainer.innerHTML = "";
                mediaList.forEach((media, mIdx) => {
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.className = `index-media-item is-mobile${mIdx === activeIdxNum ? " is-active" : ""}`;
                    btn.textContent = media.label;
                    btn.setAttribute("data-media-idx", String(mIdx));
                    btn.setAttribute("aria-label", `Select media ${media.label}`);

                    btn.addEventListener("click", (e) => {
                        e.stopPropagation();
                        if (btn.classList.contains("is-active")) {
                            if (slug) {
                                navigateToProject(slug, mIdx);
                            }
                            return;
                        }
                        selectMobileMedia(row, media);
                    }, { signal: signalToUse });

                    mobileMediaContainer.appendChild(btn);
                });
            }
        };

        // ----------------------------------------------------
        // ASYNC HYDRATION (PRIORITY QUEUE FOR PROJECT DETAIL MEDIA)
        // ----------------------------------------------------
        const MAX_HYDRATE_CONCURRENCY = isMobileLayout() ? 2 : 4;
        const hydrateQueue = [];
        let activeHydrations = 0;

        const applyHydratedMedia = (row, fullMedia) => {
            if (!fullMedia || !fullMedia.length) return;
            buildMediaButtons(row, fullMedia, signal);

            // If this row is currently hovered on desktop, refresh overflow height & preload remaining media
            if (row.classList.contains("is-hovered")) {
                const desktopMediaContainer = row.querySelector(".index-media-desktop");
                if (desktopMediaContainer) {
                    const fullHeight = desktopMediaContainer.scrollHeight;
                    if (fullHeight > 19) {
                        desktopMediaContainer.style.setProperty("--media-overflow-height", `${fullHeight}px`);
                    } else {
                        desktopMediaContainer.style.removeProperty("--media-overflow-height");
                    }
                }
                preloadRowMedia(row);
            }

            // If this row is currently the active expanded mobile row, re-sync active preview & preload remaining media
            if (activeMobileRow === row) {
                const activeBtn = row.querySelector(".index-media-mobile .index-media-item.is-active");
                const aIdx = activeBtn ? parseInt(activeBtn.getAttribute("data-media-idx") || "0", 10) : 0;
                selectMobileMedia(row, fullMedia[aIdx] || fullMedia[0]);
                preloadRowMedia(row);
            }
        };

        async function hydrateProjectMedia(row, slug, projectNum) {
            if (row._isHydrated || row._isHydrating) return;
            let fullMedia = projectMediaCache.get(slug);

            if (fullMedia) {
                row._isHydrated = true;
                applyHydratedMedia(row, fullMedia);
                return;
            }

            row._isHydrating = true;
            try {
                const targetUrl = `/projects/${slug}`;
                const res = await fetch(targetUrl, { signal });
                if (!res.ok) return;

                const html = await res.text();
                const parser = new DOMParser();
                const doc = parser.parseFromString(html, "text/html");

                // Target ONLY main swiper slides (never duplicate with thumb-swiper)
                let slides = Array.from(doc.querySelectorAll(".main-swiper .swiper-slide:not(.swiper-slide-duplicate), .main-stage .swiper-slide:not(.swiper-slide-duplicate)"));
                if (!slides.length) {
                    slides = Array.from(doc.querySelectorAll(".thumb-swiper .swiper-slide:not(.swiper-slide-duplicate)"));
                }

                if (slides.length > 0) {
                    fullMedia = slides.map((slide, idx) => {
                        const img = slide.querySelector(".main-media-img, .thumb-img, img");
                        const video = slide.querySelector("video");
                        let imgSrc = img?.getAttribute("src") || img?.getAttribute("data-src") || "";
                        const rawSrcset = img?.getAttribute("srcset") || "";
                        const srcset = imgSrc && img?.getAttribute("src") ? normalizeSrcset(rawSrcset) : "";
                        if (!imgSrc && rawSrcset) {
                            const candidates = rawSrcset.split(",").map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);
                            imgSrc = candidates[candidates.length - 1] || candidates[0] || "";
                        }
                        const posterAttr = normalizeSrc(img?.getAttribute("poster") || video?.getAttribute("poster") || "");
                        imgSrc = normalizeSrc(imgSrc);

                        const natWAttr = parseInt(img?.getAttribute("width") || "0", 10);
                        const natHAttr = parseInt(img?.getAttribute("height") || "0", 10);

                        const videoId = findVideoIdInItem(slide);
                        const poster = imgSrc || posterAttr || (videoId ? getBunnyThumbnailUrl(videoId) : "");

                        return {
                            label: `${projectNum}-${padTwoDigits(idx + 1)}`,
                            idx,
                            imgSrc: imgSrc || posterAttr,
                            srcset,
                            natW: natWAttr > 0 ? natWAttr : 0,
                            natH: natHAttr > 0 ? natHAttr : 0,
                            videoId,
                            poster,
                        };
                    });

                    projectMediaCache.set(slug, fullMedia);
                    row._isHydrated = true;
                    applyHydratedMedia(row, fullMedia);
                }
            } catch (_) {
                return;
            } finally {
                row._isHydrating = false;
            }
        }

        const drainHydrateQueue = () => {
            if (signal.aborted) return;
            while (activeHydrations < MAX_HYDRATE_CONCURRENCY && hydrateQueue.length > 0) {
                const job = hydrateQueue.shift();
                if (!job || job.row._isHydrated || job.row._isHydrating) continue;
                activeHydrations++;
                hydrateProjectMedia(job.row, job.slug, job.projectNum).finally(() => {
                    activeHydrations = Math.max(0, activeHydrations - 1);
                    drainHydrateQueue();
                });
            }
        };

        const enqueueHydration = (row, slug, projectNum, priority = false) => {
            if (!row || !slug || row._isHydrated) return;
            if (projectMediaCache.has(slug)) {
                row._isHydrated = true;
                applyHydratedMedia(row, projectMediaCache.get(slug));
                return;
            }
            if (priority) {
                // Remove from background queue if waiting, and fetch immediately
                const existingIdx = hydrateQueue.findIndex((j) => j.row === row);
                if (existingIdx !== -1) hydrateQueue.splice(existingIdx, 1);
                hydrateProjectMedia(row, slug, projectNum);
                return;
            }
            if (row._isQueued) return;
            row._isQueued = true;
            hydrateQueue.push({ row, slug, projectNum });
            drainHydrateQueue();
        };

        // ----------------------------------------------------
        // BUILD ROW DOM & INTERACTION BINDINGS
        // ----------------------------------------------------
        const bindRow = (row, rowIndex) => {
            // Project Sequence
            const colNum = row.querySelector(".index-col-num");
            const rawNum = row.getAttribute("data-project-num") || (colNum ? colNum.textContent.trim() : "");
            const projectNum = padTwoDigits(rawNum || rowIndex + 1);
            if (colNum) colNum.textContent = projectNum;

            // Extract initial Media Items from nested Webflow source
            const mediaItems = parseRowMedia(row, projectNum);
            buildMediaButtons(row, mediaItems, signal);

            // Desktop Hover Handlers
            const activateRow = (targetMediaIdx = 0) => {
                if (isMobileLayout()) return;
                if (isAppearAnimating || list.classList.contains("is-appearing")) return;

                // Deactivate any currently hovered row that isn't this row
                list.querySelectorAll(".index-row.is-hovered").forEach((r) => {
                    if (r !== row) {
                        r.classList.remove("is-hovered");
                        stopRowMarquee(r);
                        const rDesktopMedia = r.querySelector(".index-media-desktop");
                        if (rDesktopMedia) {
                            rDesktopMedia.style.removeProperty("--media-overflow-height");
                            rDesktopMedia.querySelectorAll(".index-media-item").forEach((b) => b.classList.remove("is-active"));
                        }
                    }
                });

                list.classList.add("has-hovered-item");
                row.classList.add("is-hovered");
                startRowMarquee(row);

                const slug = getProjectSlug(row);
                if (slug && !row._isHydrated) {
                    enqueueHydration(row, slug, projectNum, true);
                }
                const desktopMediaContainer = row.querySelector(".index-media-desktop");
                const currentMedia = row._mediaItems || [];

                if (desktopMediaContainer && currentMedia.length) {
                    const fullHeight = desktopMediaContainer.scrollHeight;
                    if (fullHeight > 19) {
                        desktopMediaContainer.style.setProperty("--media-overflow-height", `${fullHeight}px`);
                    } else {
                        desktopMediaContainer.style.removeProperty("--media-overflow-height");
                    }

                    const safeIdx = (targetMediaIdx >= 0 && targetMediaIdx < currentMedia.length) ? targetMediaIdx : 0;
                    desktopMediaContainer.querySelectorAll(".index-media-item").forEach((b, idx) => {
                        b.classList.toggle("is-active", idx === safeIdx);
                    });

                    showDesktopPreview(currentMedia[safeIdx], slug);
                    preloadRowMedia(row);
                }
            };

            const deactivateRow = () => {
                if (isMobileLayout()) return;
                row.classList.remove("is-hovered");
                stopRowMarquee(row);
                hideDesktopPreview();

                const desktopMediaContainer = row.querySelector(".index-media-desktop");
                if (desktopMediaContainer) {
                    desktopMediaContainer.style.removeProperty("--media-overflow-height");
                    desktopMediaContainer.querySelectorAll(".index-media-item").forEach((b) => b.classList.remove("is-active"));
                }

                if (!list.querySelector(".index-row.is-hovered")) {
                    list.classList.remove("has-hovered-item");
                }
            };

            // Project switching ONLY on hover over the green zone:
            // index numbers (16, 18, etc.), client name, and credit / sub-title
            const greenZoneElements = row.querySelectorAll(
                ".index-col-num, .index-client-wrap, .index-col-client, .index-title-wrap, .index-col-title, .index-details-stack, .num-title-container"
            );
            greenZoneElements.forEach((el) => {
                el.addEventListener("pointerenter", () => {
                    if (!row.classList.contains("is-hovered")) {
                        activateRow(0);
                    } else {
                        // Re-highlight first image when cursor returns to green zone
                        const desktopMediaContainer = row.querySelector(".index-media-desktop");
                        const currentMedia = row._mediaItems || [];
                        const slug = getProjectSlug(row);
                        if (desktopMediaContainer && currentMedia.length) {
                            desktopMediaContainer.querySelectorAll(".index-media-item").forEach((b, idx) => {
                                b.classList.toggle("is-active", idx === 0);
                            });
                            showDesktopPreview(currentMedia[0], slug);
                        }
                    }
                }, { signal });
            });

            // Pointerleave on row: deactivates row when leaving row area
            row.addEventListener("pointerleave", (e) => {
                if (isMobileLayout()) return;
                if (e.relatedTarget && row.contains(e.relatedTarget)) return;
                if (e.relatedTarget && previewStage && previewStage.contains(e.relatedTarget)) return;
                deactivateRow();
            }, { signal });

            // Row Click Handler: Mobile accordion expand/collapse OR Desktop project link (opens image 01)
            const rowHeader = row.querySelector(".index-row-header") || row;
            rowHeader.addEventListener("click", (e) => {
                if (isMobileLayout()) {
                    if (e.target.closest("a")) return;
                    if (e.target.closest(".index-row-drawer")) return;

                    if (row.classList.contains("is-expanded")) {
                        collapseRow(row);
                    } else {
                        expandRow(row);
                    }
                    return;
                }

                // Desktop Click: Only clicking the project info (name, sequence number, credit/title) opens the project
                if (e.target.closest("a")) return;
                if (e.target.closest(".index-media-desktop")) return; // Individual media buttons handle their own click

                const isProjectInfo = e.target.closest(
                    ".index-col-num, .index-client-wrap, .index-col-client, .index-title-wrap, .index-col-title, .index-details-stack, .num-title-container"
                );
                if (!isProjectInfo) return;

                const slug = getProjectSlug(row);
                if (slug) {
                    navigateToProject(slug, 0);
                }
            }, { signal });

            // Mobile Media Box Click: links to project detail opening the active mobile media
            const mobileMediaBox = row.querySelector(".index-mobile-media-box");
            if (mobileMediaBox) {
                mobileMediaBox.addEventListener("click", (e) => {
                    if (!isMobileLayout()) return;
                    e.stopPropagation();
                    const slug = getProjectSlug(row);
                    const activeBtn = row.querySelector(".index-media-mobile .index-media-item.is-active");
                    const activeIdx = activeBtn ? parseInt(activeBtn.getAttribute("data-media-idx") || "0", 10) : 0;
                    if (slug) {
                        navigateToProject(slug, activeIdx);
                    }
                }, { signal });
            }

            // ----------------------------------------------------
            // ASYNC HYDRATION (> 5 ITEMS)
            // Fetch project detail page to bypass Webflow's 5-item nested cap
            // ----------------------------------------------------
            // On desktop hydrate eagerly in background; on mobile let -01 image preloading go first
            // and hydrate full galleries on row expand (or after the initial image batch warms up).
            const projectSlug = getProjectSlug(row);
            if (projectSlug && !isMobileLayout()) {
                enqueueHydration(row, projectSlug, projectNum, false);
            }
        };

        rows.forEach((row, rowIndex) => bindRow(row, rowIndex));

        // ----------------------------------------------------
        // WEBFLOW NATIVE PAGINATION SUPPORT FOR INDEX
        // ----------------------------------------------------
        const fetchRemainingIndexPages = async () => {
            scope.querySelectorAll(".w-pagination-wrapper").forEach((p) => {
                p.style.display = "none";
            });

            const resolveUrl = (urlStr) => {
                try {
                    return new URL(urlStr, window.location.href).href;
                } catch (_) {
                    return urlStr;
                }
            };

            let nextLink = scope.querySelector(".w-pagination-next, a[href*='_page='], a.w-pagination-next");
            if (!nextLink) return;

            let nextPageUrl = resolveUrl(nextLink.getAttribute("href") || "");
            const visitedUrls = new Set([window.location.href, window.location.origin + window.location.pathname]);

            while (nextPageUrl && !visitedUrls.has(nextPageUrl)) {
                visitedUrls.add(nextPageUrl);
                try {
                    const resp = await fetch(nextPageUrl, { signal });
                    if (!resp.ok) break;
                    const html = await resp.text();
                    const doc = new DOMParser().parseFromString(html, "text/html");
                    const newRows = Array.from(doc.querySelectorAll(".index-list-wrapper .index-row, .index-list .index-row, .index-row"));
                    let addedCount = 0;

                    newRows.forEach((row) => {
                        const slug = row.dataset.slug || "";
                        const num = row.dataset.projectNum || "";
                        if (slug && list.querySelector(`.index-row[data-slug="${slug}"]`)) return;
                        if (num && list.querySelector(`.index-row[data-project-num="${num}"]`)) return;

                        if (typeof window.__mgNormalizeTypography === "function") {
                            window.__mgNormalizeTypography(row);
                        }
                        list.appendChild(row);
                        bindRow(row, rows.length);
                        rows.push(row);
                        addedCount++;
                    });

                    if (addedCount > 0) {
                        setupIndexMarquees(list);
                        restoreStateIfAvailable();
                    }

                    const nextInDoc = doc.querySelector(".w-pagination-next, a[href*='_page='], a.w-pagination-next");
                    nextPageUrl = nextInDoc ? resolveUrl(nextInDoc.getAttribute("href") || "") : null;
                } catch (err) {
                    if (err?.name === "AbortError") break;
                    console.warn("[Index] Pagination fetch error:", err);
                    break;
                }
            }
        };

        // ----------------------------------------------------
        // RESTORE SAVED STATE (MOBILE ACCORDION & SCROLL)
        // ----------------------------------------------------
        const restoreStateIfAvailable = () => {
            if (!isRestoring) return;
            if (isMobileLayout() && restoreSlug && !activeMobileRow) {
                const targetRow = rows.find((r) => getProjectSlug(r) === restoreSlug);
                if (targetRow) {
                    activeMobileRow = targetRow;
                    targetRow.classList.add("is-expanded");
                    list.classList.add("has-active-mobile");
                    startRowMarquee(targetRow);

                    const drawer = targetRow.querySelector(".index-row-drawer");
                    if (drawer) {
                        drawer.style.height = "auto";
                        drawer.style.opacity = "1";
                        drawer.style.pointerEvents = "auto";
                    }

                    const cached = projectMediaCache.get(restoreSlug);
                    if (cached && cached.length) {
                        targetRow._mediaItems = cached;
                        buildMediaButtons(targetRow, cached, signal);
                    }

                    const rowMedia = targetRow._mediaItems || [];
                    const safeSlide = (restoreSlide >= 0 && restoreSlide < rowMedia.length) ? restoreSlide : 0;
                    if (rowMedia.length) {
                        selectMobileMedia(targetRow, rowMedia[safeSlide] || rowMedia[0]);
                    }
                }
            }

            if (restoreScroll !== null && !isNaN(restoreScroll) && restoreScroll > 0) {
                if (scope && scope.style.position === "fixed") {
                    scope.scrollTop = restoreScroll;
                }
                window.scrollTo(0, restoreScroll);
                if (window.lenis && typeof window.lenis.scrollTo === "function") {
                    try { window.lenis.scrollTo(restoreScroll, { immediate: true }); } catch (_) { }
                }
                if (restoreScrollRaf !== null) cancelAnimationFrame(restoreScrollRaf);
                restoreScrollRaf = requestAnimationFrame(() => {
                    restoreScrollRaf = null;
                    if (signal.aborted) return;
                    window.scrollTo(0, restoreScroll);
                    if (window.lenis && typeof window.lenis.scrollTo === "function") {
                        try { window.lenis.scrollTo(restoreScroll, { immediate: true }); } catch (_) { }
                    }
                });
                const t1 = setTimeout(() => {
                    if (signal.aborted) return;
                    window.scrollTo(0, restoreScroll);
                    if (window.lenis && typeof window.lenis.scrollTo === "function") {
                        try { window.lenis.scrollTo(restoreScroll, { immediate: true }); } catch (_) { }
                    }
                }, 50);
                const t2 = setTimeout(() => {
                    if (signal.aborted) return;
                    window.scrollTo(0, restoreScroll);
                    if (window.lenis && typeof window.lenis.scrollTo === "function") {
                        try { window.lenis.scrollTo(restoreScroll, { immediate: true }); } catch (_) { }
                    }
                }, 200);
                restoreScrollTimers.push(t1, t2);
            }
        };

        restoreStateIfAvailable();
        fetchRemainingIndexPages();

        // ----------------------------------------------------
        // ROW-SCOPED & IDLE FIRST-IMAGE PRELOADERS
        // - Priority 1: preload -01 image of every row (desktop: 460px, mobile: 154px/219px)
        // - Priority 2: once -01 finishes, preload 02, 03... for the hovered/expanded row
        // ----------------------------------------------------
        let firstImagesPreloadDone = false;
        let pendingRowPreload = null;

        const preloadRowMedia = (row) => {
            if (!row || signal.aborted) return;
            if (navigator.connection && navigator.connection.saveData) return;
            if (!firstImagesPreloadDone) {
                pendingRowPreload = row;
                return;
            }
            const items = row._mediaItems || [];
            if (items.length <= 1) return;

            const isMob = isMobileLayout();
            const queue = items.slice(1).filter(Boolean);
            let active = 0;
            const MAX_ROW_CONCURRENCY = 2;

            const pump = () => {
                if (signal.aborted) return;
                while (active < MAX_ROW_CONCURRENCY && queue.length > 0) {
                    const media = queue.shift();
                    const spec = buildImageSpec(media, isMob);
                    if (!spec || decodedImageCache.has(spec.key) || inFlightDecodes.has(spec.key)) continue;
                    active++;
                    preloadAndDecodeImage(spec)
                        .then((entry) => {
                            if (entry) {
                                if (!media.natW && entry.natW) media.natW = entry.natW;
                                if (!media.natH && entry.natH) media.natH = entry.natH;
                            }
                        })
                        .finally(() => {
                            active = Math.max(0, active - 1);
                            pump();
                        });
                }
            };
            pump();
        };

        const scheduleFirstImagePreload = () => {
            if (signal.aborted) return;
            if (navigator.connection && navigator.connection.saveData) return;
            if (mobilePreloadTimer || mobilePreloadIdleId !== null) return;

            const runPreload = () => {
                mobilePreloadTimer = null;
                mobilePreloadIdleId = null;
                if (signal.aborted || window.__mgIsTransitioning) return;

                const isMob = isMobileLayout();
                const queue = rows
                    .map((r) => (r._mediaItems && r._mediaItems[0]) || null)
                    .filter(Boolean);
                let active = 0;
                let doneCount = 0;
                let startedHydration = !isMob;
                const MAX_CONCURRENCY = 3;
                const HYDRATE_AFTER_FIRST_N = Math.min(15, queue.length);

                const kickOffBackgroundHydration = () => {
                    if (startedHydration || signal.aborted || !isMob) return;
                    startedHydration = true;
                    rows.forEach((r, idx) => {
                        if (r._isHydrated || r._isHydrating) return;
                        const s = getProjectSlug(r);
                        if (!s) return;
                        const cn = r.querySelector(".index-col-num");
                        const pNum = padTwoDigits(r.getAttribute("data-project-num") || cn?.textContent?.trim() || idx + 1);
                        enqueueHydration(r, s, pNum, false);
                    });
                };

                const pump = () => {
                    if (signal.aborted) return;
                    if (!startedHydration && (doneCount >= HYDRATE_AFTER_FIRST_N || (queue.length === 0 && active === 0))) {
                        kickOffBackgroundHydration();
                    }
                    while (active < MAX_CONCURRENCY && queue.length > 0) {
                        const media = queue.shift();
                        const spec = buildImageSpec(media, isMob);
                        if (!spec || decodedImageCache.has(spec.key)) {
                            doneCount++;
                            continue;
                        }
                        active++;
                        preloadAndDecodeImage(spec)
                            .then((entry) => {
                                if (entry) {
                                    if (!media.natW && entry.natW) media.natW = entry.natW;
                                    if (!media.natH && entry.natH) media.natH = entry.natH;
                                }
                            })
                            .finally(() => {
                                doneCount++;
                                active = Math.max(0, active - 1);
                                pump();
                            });
                    }
                    if (!startedHydration && (doneCount >= HYDRATE_AFTER_FIRST_N || (queue.length === 0 && active === 0))) {
                        kickOffBackgroundHydration();
                    }
                    if (!firstImagesPreloadDone && queue.length === 0 && active === 0) {
                        firstImagesPreloadDone = true;
                        if (pendingRowPreload) {
                            const nextRow = pendingRowPreload;
                            pendingRowPreload = null;
                            preloadRowMedia(nextRow);
                        }
                    }
                };
                pump();
            };

            mobilePreloadTimer = setTimeout(() => {
                mobilePreloadTimer = null;
                if (signal.aborted) return;
                if (typeof window.requestIdleCallback === "function") {
                    mobilePreloadIdleId = window.requestIdleCallback(runPreload, { timeout: 1000 });
                } else {
                    runPreload();
                }
            }, 100);
        };

        if (!window.__mgIsTransitioning) {
            scheduleFirstImagePreload();
        }

        // Window resize handler: collapse mobile drawer if transitioning to desktop, or clean desktop hover if transitioning to mobile
        window.addEventListener("resize", () => {
            if (isMobileLayout()) {
                hideDesktopPreview();
                list.classList.remove("has-hovered-item");
                list.querySelectorAll(".index-row.is-hovered").forEach((r) => {
                    r.classList.remove("is-hovered");
                    stopRowMarquee(r, true);
                });
            } else if (activeMobileRow) {
                collapseRow(activeMobileRow);
            }
            clearTimeout(resizeMarqueeTimer);
            resizeMarqueeTimer = setTimeout(() => {
                if (!isAppearAnimating) {
                    setupIndexMarquees(list);
                }
            }, 150);
        }, { signal, passive: true });

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                if (!isAppearAnimating) {
                    setupIndexMarquees(list);
                }
            }).catch(() => { });
        }

        // Transition completion: ensure active mobile media preview or hovered desktop row is fully activated
        window.addEventListener("mg-transition-complete", (e) => {
            if (e.detail?.namespace === "index" || !e.detail?.namespace) {
                scheduleFirstImagePreload();
                if (isMobileLayout()) {
                    if (activeMobileRow) {
                        const currentMedia = activeMobileRow._mediaItems || [];
                        const activeBtn = activeMobileRow.querySelector(".index-media-mobile .index-media-item.is-active");
                        const aIdx = activeBtn ? parseInt(activeBtn.getAttribute("data-media-idx") || "0", 10) : 0;
                        if (currentMedia.length && currentMedia[aIdx]) {
                            selectMobileMedia(activeMobileRow, currentMedia[aIdx]);
                        }
                    }
                } else if (!isMobileLayout() && !isAppearAnimating) {
                    const hoveredRow = list.querySelector(".index-row:hover");
                    if (hoveredRow) {
                        list.classList.add("has-hovered-item");
                        hoveredRow.classList.add("is-hovered");
                        startRowMarquee(hoveredRow);

                        const slug = getProjectSlug(hoveredRow);
                        const colNum = hoveredRow.querySelector(".index-col-num");
                        const projectNum = padTwoDigits(hoveredRow.getAttribute("data-project-num") || colNum?.textContent?.trim() || "");
                        if (slug && !hoveredRow._isHydrated) {
                            enqueueHydration(hoveredRow, slug, projectNum, true);
                        }

                        const desktopMediaContainer = hoveredRow.querySelector(".index-media-desktop");
                        const currentMedia = hoveredRow._mediaItems || [];
                        if (desktopMediaContainer && currentMedia.length) {
                            const fullHeight = desktopMediaContainer.scrollHeight;
                            if (fullHeight > 19) {
                                desktopMediaContainer.style.setProperty("--media-overflow-height", `${fullHeight}px`);
                            } else {
                                desktopMediaContainer.style.removeProperty("--media-overflow-height");
                            }
                            desktopMediaContainer.querySelectorAll(".index-media-item").forEach((b, idx) => {
                                b.classList.toggle("is-active", idx === 0);
                            });
                            showDesktopPreview(currentMedia[0], slug);
                            preloadRowMedia(hoveredRow);
                        }
                    }
                }
            }
        }, { signal });
    }

    // ----------------------------------------------------
    // CLEANUP & TEARDOWN
    // ----------------------------------------------------
    function destroyIndex() {
        killIndexMarquees();
        if (appearTimeline) {
            appearTimeline.kill();
            appearTimeline = null;
        }
        isAppearAnimating = false;

        if (checkGsapInterval) {
            clearInterval(checkGsapInterval);
            checkGsapInterval = null;
        }
        if (checkGsapTimeout) {
            clearTimeout(checkGsapTimeout);
            checkGsapTimeout = null;
        }
        if (resizeMarqueeTimer) {
            clearTimeout(resizeMarqueeTimer);
            resizeMarqueeTimer = null;
        }
        if (restoreScrollRaf !== null) {
            cancelAnimationFrame(restoreScrollRaf);
            restoreScrollRaf = null;
        }
        while (restoreScrollTimers.length) {
            clearTimeout(restoreScrollTimers.pop());
        }
        if (mobilePreloadTimer) {
            clearTimeout(mobilePreloadTimer);
            mobilePreloadTimer = null;
        }
        if (mobilePreloadIdleId !== null) {
            if (typeof window.cancelIdleCallback === "function") {
                try { window.cancelIdleCallback(mobilePreloadIdleId); } catch (_) { }
            }
            mobilePreloadIdleId = null;
        }
        activeShowDesktopPreview = null;

        if (indexAbortController) {
            indexAbortController.abort();
            indexAbortController = null;
        }

        if (activeDesktopVideo) {
            try {
                activeDesktopVideo.pause();
                activeDesktopVideo.removeAttribute("src");
                delete activeDesktopVideo.dataset.currentId;
                activeDesktopVideo.load();
            } catch (_) { }
            activeDesktopVideo = null;
        }

        if (activeMobileVideo) {
            try {
                activeMobileVideo.pause();
                activeMobileVideo.removeAttribute("src");
                delete activeMobileVideo.dataset.currentId;
                activeMobileVideo.load();
            } catch (_) { }
            activeMobileVideo = null;
        }

        if (indexScope) {
            const list = indexScope.querySelector(".index-list");
            if (list && typeof gsap !== "undefined") {
                const allTargets = list.querySelectorAll(".index-col-num, .index-client-wrap, .index-title-wrap, .index-col-client, .index-col-title");
                if (allTargets.length) {
                    gsap.set(allTargets, { clearProps: "transform,opacity" });
                }
            }

            indexScope._isIndexMounted = false;
            if (list) {
                list.classList.remove("has-hovered-item", "has-active-mobile");
            }
            indexScope = null;
        }

        activeMobileRow = null;
    }

    // Expose lifecycle hooks globally
    window.initIndex = initIndex;
    window.destroyIndex = destroyIndex;

    // Auto-boot if page loaded directly
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => {
            const container = document.querySelector('[data-barba="container"][data-barba-namespace="index"]') || document.querySelector(".index-section");
            if (container && !container._isIndexMounted) {
                initIndex(container);
            }
        });
    } else {
        const container = document.querySelector('[data-barba="container"][data-barba-namespace="index"]') || document.querySelector(".index-section");
        if (container && !container._isIndexMounted) {
            initIndex(container);
        }
    }
})();
