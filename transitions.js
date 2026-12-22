// -----------------------------------------
// DEPENDENCY BOOTSTRAPPER (Barba, GSAP, CustomEase)
// -----------------------------------------
(function bootstrapOsmoTransitions() {
    function loadScript(src) {
        return new Promise((resolve, reject) => {
            if (document.querySelector(`script[src="${src}"]`)) return resolve();
            const s = document.createElement("script");
            s.src = src;
            s.async = false;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    async function loadDependencies() {
        if (typeof window.gsap === "undefined") {
            await loadScript("https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js");
        }
        if (typeof window.CustomEase === "undefined") {
            await loadScript("https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/CustomEase.min.js");
        }
        if (typeof window.barba === "undefined") {
            await loadScript("https://unpkg.com/@barba/core@2.10.3/dist/barba.umd.js");
        }
    }

    if (typeof window.gsap !== "undefined" && typeof window.CustomEase !== "undefined" && typeof window.barba !== "undefined") {
        initOsmoBoilerplate();
    } else {
        loadDependencies()
            .then(initOsmoBoilerplate)
            .catch((err) => console.error("❌ [Osmo Transitions] Dependency load error:", err));
    }
})();


function initOsmoBoilerplate() {
    gsap.registerPlugin(CustomEase);
    gsap.ticker.lagSmoothing(false);
    history.scrollRestoration = "manual";

    let lenis = null;
    let nextPage = document;
    let onceFunctionsInitialized = false;

    const hasLenis = typeof window.Lenis !== "undefined";
    const hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";

    const rmMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = rmMQ.matches;
    rmMQ.addEventListener?.("change", (e) => (reducedMotion = e.matches));

    function notifyTransitionComplete(namespace) {
        window.__mgIsTransitioning = false;
        document.body.classList.remove("is-transitioning");
        document.querySelectorAll('[data-barba="container"].is-transitioning').forEach((el) => {
            el.classList.remove("is-transitioning");
        });
        try {
            window.dispatchEvent(new CustomEvent("mg-transition-complete", { detail: { namespace } }));
        } catch (_) { }
    }

    let staggerDefault = 0.12;
    let durationDefault = 0.8;
    let slideDuration = 1.35;

    CustomEase.create("smooth", "M0,0 C0.38,0.005 0.215,1 1,1");
    CustomEase.create("osmo", "0.625, 0.05, 0, 1");
    gsap.defaults({ ease: "power2.out", duration: durationDefault });

    if (!document.body.hasAttribute("data-barba")) {
        document.body.setAttribute("data-barba", "wrapper");
    }

    function isLenisPage(container) {
        const ns = container?.getAttribute("data-barba-namespace") || "";
        return ns === "index" || ns === "information" || ns === "info";
    }

    function ensureNavbarInContainer(container, rawHtml) {
        if (!container) return null;
        let navbar = container.querySelector(".navbar");
        const bodyNav = document.body.querySelector(":scope > .navbar");

        if (!navbar) {
            if (bodyNav) {
                container.prepend(bodyNav);
                navbar = bodyNav;
            } else if (rawHtml) {
                try {
                    const doc = new DOMParser().parseFromString(rawHtml, "text/html");
                    const parsedNav = doc.querySelector(".navbar");
                    if (parsedNav) {
                        navbar = document.importNode(parsedNav, true);
                        container.prepend(navbar);
                    }
                } catch (_) { }
            }
        } else if (bodyNav && bodyNav !== navbar) {
            bodyNav.remove();
        }
        return navbar;
    }

    // -----------------------------------------
    // TYPOGRAPHY NORMALIZATION (x/X -> ×, SMART QUOTES / APOSTROPHES)
    // -----------------------------------------
    const STANDALONE_X_RE = /(\s|^)[xX](?=\s|$)/g;
    const OPEN_DOUBLE_FROM_SINGLE_RE = /(^|[\s(\[{—–\u201C\u2018])''(?=\S)/g;
    const INTRA_WORD_APOSTROPHE_RE = /([A-Za-z0-9\u00C0-\u024F])'([A-Za-z0-9\u00C0-\u024F])/g;
    const PAIRED_SINGLE_QUOTE_RE = /(^|[\s(\[{—–\u201C])'(\S(?:[^'\n]*?\S)?)'(?=$|[\s.,!?:;)\]}—–])/g;
    const TYPOGRAPHY_SKIP_SELECTOR = "script, style, noscript, textarea, input, [contenteditable]";

    function normalizeTypographyText(str) {
        if (!str) return str;
        const hasX = str.indexOf("x") !== -1 || str.indexOf("X") !== -1;
        const hasQuote = str.indexOf("'") !== -1;
        if (!hasX && !hasQuote) return str;

        let out = str;
        if (hasX) {
            out = out.replace(STANDALONE_X_RE, "$1\u00D7");
        }
        if (hasQuote) {
            // 1. ''Title'' -> “Title”
            // 2. Intra-word apostrophes (Victoria's -> Victoria’s)
            // 3. Paired 'Title' -> “Title”
            // 4. Remaining apostrophes (FW '25 -> FW ’25, Clients' -> Clients’)
            out = out
                .replace(OPEN_DOUBLE_FROM_SINGLE_RE, "$1\u201C")
                .replace(/''/g, "\u201D")
                .replace(INTRA_WORD_APOSTROPHE_RE, "$1\u2019$2")
                .replace(PAIRED_SINGLE_QUOTE_RE, "$1\u201C$2\u201D")
                .replace(/'/g, "\u2019");
        }
        return out;
    }

    function normalizeWebsiteTypography(root) {
        if (!root) return;
        const scope = root === document ? document.body : root;
        if (!scope) return;

        // Normalize text-bearing data attributes used by page engines (e.g. home.js, projects.js)
        if (scope.querySelectorAll) {
            scope.querySelectorAll("[data-client], [data-subtitle], [data-title]").forEach((el) => {
                ["data-client", "data-subtitle", "data-title"].forEach((attr) => {
                    const val = el.getAttribute(attr);
                    if (val) {
                        const next = normalizeTypographyText(val);
                        if (next !== val) el.setAttribute(attr, next);
                    }
                });
            });
        }

        // Normalize visible text nodes while skipping form controls and scripts
        if (typeof document.createTreeWalker === "function") {
            const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, null);
            let node;
            while ((node = walker.nextNode())) {
                const parent = node.parentElement;
                if (parent && parent.closest(TYPOGRAPHY_SKIP_SELECTOR)) continue;
                const val = node.nodeValue;
                const next = normalizeTypographyText(val);
                if (next !== val) node.nodeValue = next;
            }
        }
    }

    if (typeof window !== "undefined") {
        window.__mgNormalizeTypography = normalizeWebsiteTypography;
    }

    // -----------------------------------------
    // PAGE INITIALIZATION CONDUCTOR
    // -----------------------------------------
    function mountPage(container) {
        if (!container || container._isMounted) return;
        container._isMounted = true;
        normalizeWebsiteTypography(container);
        const ns = container.getAttribute("data-barba-namespace") || "";

        if (ns === "home") {
            if (typeof window.initHome === "function") window.initHome(container);
        } else if (ns === "projects") {
            if (typeof window.initProjects === "function") window.initProjects(container);
        } else if (ns === "project-detail") {
            if (typeof window.initProjectDetails === "function") window.initProjectDetails(container);
        } else if (ns === "index") {
            if (typeof window.initIndex === "function") window.initIndex(container);
        } else if (ns === "information" || ns === "info") {
            if (typeof window.initInformation === "function") {
                window.initInformation(container);
            } else if (typeof initInformation === "function") {
                initInformation(container);
            }
        }
    }

    function unmountPage(container) {
        if (!container) return;
        container._isMounted = false;
        const ns = container.getAttribute("data-barba-namespace") || "";

        if (ns === "home") {
            if (typeof window.destroyHome === "function") window.destroyHome();
        } else if (ns === "projects") {
            if (typeof window.destroyProjects === "function") window.destroyProjects();
        } else if (ns === "project-detail") {
            if (typeof window.destroyProjectDetails === "function") window.destroyProjectDetails();
        } else if (ns === "index") {
            if (typeof window.destroyIndex === "function") window.destroyIndex();
        } else if (ns === "information" || ns === "info") {
            if (typeof window.destroyInformation === "function") {
                window.destroyInformation();
            } else if (typeof destroyInformation === "function") {
                destroyInformation();
            }
        }
    }

    function initOnceFunctions() {
        if (onceFunctionsInitialized) return;
        onceFunctionsInitialized = true;
        normalizeWebsiteTypography(document.body);
        try {
            if (sessionStorage.getItem("mg_session_history_count") === null) {
                sessionStorage.setItem("mg_session_history_count", "0");
            }
        } catch (_) { }
        const initialContainer = document.querySelector('[data-barba="container"]');
        if (initialContainer) {
            ensureNavbarInContainer(initialContainer);
        }
    }

    function initBeforeEnterFunctions(next) {
        nextPage = next || document;
    }

    function initAfterEnterFunctions(next) {
        nextPage = next || document;
        mountPage(nextPage);

        if (lenis) {
            if (isLenisPage(nextPage)) {
                lenis.resize();
                lenis.start();
            } else {
                lenis.stop();
            }
        }

        if (hasScrollTrigger) {
            ScrollTrigger.refresh();
        }
    }

    // -----------------------------------------
    // INSTANT TRANSITIONS (PROJECT DETAILS)
    // -----------------------------------------
    function runInstantLeave(current, next) {
        return new Promise((resolve) => {
            if (current) {
                unmountPage(current);
                cleanupMediaInContainer(current);

                // Immediately pause active videos on outgoing page
                current.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch (_) { } });

                // Pause marquee if leaving projects overview
                const section = current.classList?.contains("projects-section")
                    ? current
                    : current.querySelector(".projects-section");
                if (section) {
                    section.classList.add("is-marquee-paused");
                }

                // Save accurate un-virtualized scrollPos if available, falling back to transform parse
                try {
                    if (sessionStorage.getItem("mg_projects_saved_scroll") === null) {
                        const prjTrack = current.querySelector(".projects-track");
                        if (prjTrack && Number.isFinite(prjTrack._currentScrollPos)) {
                            sessionStorage.setItem("mg_projects_saved_scroll", String(Math.round(prjTrack._currentScrollPos)));
                        } else if (prjTrack && prjTrack.style.transform) {
                            const match = prjTrack.style.transform.match(/translate3d\((-?[\d.]+)px/);
                            if (match && match[1]) {
                                sessionStorage.setItem("mg_projects_saved_scroll", String(Math.abs(parseFloat(match[1]))));
                            }
                        }
                    }
                } catch (_) { }

                if (current.parentNode) {
                    current.remove();
                }
            }

            resolve();
        });
    }

    function runInstantEnter(next) {
        return new Promise((resolve) => {
            if (next && window.__mgEnteringFromDetail) {
                next._isFromProjectDetail = true;
            }
            mountPage(next);
            resetPage(next);
            notifyTransitionComplete(next?.getAttribute("data-barba-namespace") || "");
            resolve();
        });
    }

    // -----------------------------------------
    // TRANSITIONS
    // -----------------------------------------
    function runPageOnceAnimation(next) {
        return new Promise((resolve) => {
            resetPage(next);

            const ns = next?.getAttribute("data-barba-namespace") || "";
            if (ns !== "home" || reducedMotion) {
                resolve();
                return;
            }

            if (!window.__mgHomeEntranceActive) {
                const homeLogo = next.querySelector(".home-logo");
                const homeNavLinks = next.querySelector(".home-nav-links");
                const projectInfo = next.querySelector(".home-project-info");
                const textEls = [homeLogo, homeNavLinks, projectInfo].filter(Boolean);
                if (!textEls.length) {
                    resolve();
                    return;
                }
                gsap.set(textEls, { opacity: 0 });
                gsap.to(textEls, {
                    opacity: 1,
                    duration: 0.6,
                    ease: "power1.out",
                    onComplete: () => {
                        gsap.set(textEls, { clearProps: "opacity" });
                        resolve();
                    },
                });
                return;
            }

            const section = next.classList?.contains("home-section")
                ? next
                : next.querySelector(".home-section");
            const curtain = next.querySelector(".home-curtain");
            const homeLogo = next.querySelector(".home-logo");
            const homeNavLinks = next.querySelector(".home-nav-links");

            if (!curtain || !homeLogo) {
                window.__mgHomeEntranceActive = false;
                if (curtain) {
                    curtain.classList.add("is-revealed");
                    curtain.style.display = "none";
                }
                window.dispatchEvent(new CustomEvent("mg-home-entrance-revealed"));
                resolve();
                return;
            }

            curtain.style.transition = "none";
            gsap.set([homeLogo, homeNavLinks].filter(Boolean), { opacity: 0 });
            if (section) section.classList.add("home-entrance-active");
            gsap.set(curtain, { opacity: 1, visibility: "visible", display: "block" });

            let completed = false;
            const finishEntrance = () => {
                if (completed) return;
                completed = true;
                curtain.classList.add("is-revealed");
                curtain.style.display = "none";
                curtain.style.removeProperty("transition");
                gsap.set([homeLogo, homeNavLinks, curtain].filter(Boolean), {
                    clearProps: "opacity,visibility",
                });
                if (section) section.classList.remove("home-entrance-active");
                window.__mgHomeEntranceActive = false;
                window.dispatchEvent(new CustomEvent("mg-home-entrance-revealed"));
                resolve();
            };

            const tl = gsap.timeline({ onComplete: finishEntrance });
            // 0.0s -> 0.6s: "Milena Gorum" fades in (0.6s, ease-in)
            tl.to(homeLogo, { opacity: 1, duration: 0.6, ease: "power1.in" }, 0);
            // 0.6s -> 1.4s: hold on black (0.8s)
            // 1.4s -> 3.4s: black curtain fades out (2.0s, ease-out) and nav links fade in
            tl.to(curtain, { opacity: 0, duration: 2.0, ease: "power1.out" }, 1.4);
            if (homeNavLinks) {
                tl.to(homeNavLinks, { opacity: 1, duration: 2.0, ease: "power1.out" }, 1.4);
            }
        });
    }

    function runPageLeaveAnimation(current, next) {
        return new Promise((resolve) => {
            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                unmountPage(current);
                cleanupMediaInContainer(current);
                current.remove();
                resolve();
            };

            if (reducedMotion) {
                gsap.set(current, { autoAlpha: 0 });
                done();
                return;
            }

            // Immediately pause active videos on outgoing page
            current.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch (_) { } });

            // Pause marquee if leaving projects overview
            const section = current.classList?.contains("projects-section")
                ? current
                : current.querySelector(".projects-section");
            if (section) {
                section.classList.add("is-marquee-paused");
            }

            // Save accurate un-virtualized scrollPos if available, falling back to transform parse
            try {
                if (sessionStorage.getItem("mg_projects_saved_scroll") === null) {
                    const prjTrack = current.querySelector(".projects-track");
                    if (prjTrack && Number.isFinite(prjTrack._currentScrollPos)) {
                        sessionStorage.setItem("mg_projects_saved_scroll", String(Math.round(prjTrack._currentScrollPos)));
                    } else if (prjTrack && prjTrack.style.transform) {
                        const match = prjTrack.style.transform.match(/translate3d\((-?[\d.]+)px/);
                        if (match && match[1]) {
                            sessionStorage.setItem("mg_projects_saved_scroll", String(Math.abs(parseFloat(match[1]))));
                        }
                    }
                }
            } catch (_) { }

            const tl = gsap.timeline({ onComplete: done });
            tl.to(current, { autoAlpha: 0, duration: 0.35, ease: "power2.out" });

            setTimeout(done, 600);
        });
    }

    function runPageEnterAnimation(next) {
        return new Promise((resolve) => {
            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                resetPage(next);
                notifyTransitionComplete(next?.getAttribute("data-barba-namespace") || "");
                resolve();
            };

            if (next && window.__mgEnteringFromDetail) {
                next._isFromProjectDetail = true;
            }

            mountPage(next);

            if (reducedMotion) {
                gsap.set(next, { autoAlpha: 1 });
                done();
                return;
            }

            const tl = gsap.timeline({ onComplete: done });
            tl.fromTo(next, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: "power2.out" }, 0.08);

            setTimeout(done, 800);
        });
    }

    // -----------------------------------------
    // PERSISTENT NAV OVERLAY (INNER PAGE SWITCH)
    // -----------------------------------------
    let navOverlayEl = null;

    function createNavOverlay(current, next) {
        if (navOverlayEl) return navOverlayEl;
        const sourceNav = next?.querySelector(".nav-top") || current?.querySelector(".nav-top");
        if (!sourceNav) return null;

        navOverlayEl = document.createElement("nav");
        navOverlayEl.className = "navbar mg-nav-overlay";
        navOverlayEl.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; z-index: 9999; pointer-events: none;";
        navOverlayEl.appendChild(sourceNav.cloneNode(true));
        document.body.appendChild(navOverlayEl);

        const currentNavTop = current?.querySelector(".nav-top");
        const nextNavTop = next?.querySelector(".nav-top");
        if (currentNavTop) currentNavTop.style.opacity = "0";
        if (nextNavTop) nextNavTop.style.opacity = "0";

        return navOverlayEl;
    }

    function removeNavOverlay(next) {
        if (navOverlayEl) {
            navOverlayEl.remove();
            navOverlayEl = null;
        }
        const nextNavTop = next?.querySelector(".nav-top") || document.querySelector('[data-barba="container"] .nav-top');
        if (nextNavTop) nextNavTop.style.opacity = "";
    }

    function runInnerPageLeave(current, next) {
        return new Promise((resolve) => {
            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                unmountPage(current);
                cleanupMediaInContainer(current);
                current.remove();
                resolve();
            };

            if (reducedMotion) {
                gsap.set(current, { autoAlpha: 0 });
                done();
                return;
            }

            createNavOverlay(current, next);

            const tl = gsap.timeline({ onComplete: done });
            tl.to(current, { autoAlpha: 0, duration: 0.35, ease: "power2.out" });

            setTimeout(done, 700);
        });
    }

    function runInnerPageEnter(next, current) {
        return new Promise((resolve) => {
            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                removeNavOverlay(next);
                resetPage(next);
                notifyTransitionComplete(next?.getAttribute("data-barba-namespace") || "");
                resolve();
            };

            createNavOverlay(current, next);
            mountPage(next);

            if (reducedMotion) {
                removeNavOverlay(next);
                gsap.set(next, { autoAlpha: 1 });
                done();
                return;
            }

            const tl = gsap.timeline({ onComplete: done });
            tl.fromTo(next, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: "power2.out" }, 0.08);

            setTimeout(done, 900);
        });
    }

    // -----------------------------------------
    // HOME -> PROJECTS TRANSITION
    // -----------------------------------------
    function runHomeToProjectsLeave(current, next) {
        return new Promise((resolve) => {
            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                unmountPage(current);
                cleanupMediaInContainer(current);
                current.remove();
                resolve();
            };

            if (reducedMotion) {
                gsap.set(current, { autoAlpha: 0 });
                done();
                return;
            }

            // Immediately pause active videos on outgoing page
            current.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch (_) { } });

            const isMobile = window.innerWidth <= 1024;
            const transitionDuration = isMobile ? 1.1 : slideDuration;

            gsap.set(current, {
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: "100%",
                height: "100%",
                zIndex: 1,
                overflow: "hidden",
                force3D: true,
            });

            const navHome = current.querySelector(".navbar-home");
            const projectInfo = current.querySelector(".home-project-info");
            const galleryStage = current.querySelector(".home-gallery-stage");

            const tl = gsap.timeline({ onComplete: done });

            if (navHome) {
                const navRect = navHome.getBoundingClientRect();
                const targetY = 16 - navRect.top;
                tl.to(navHome, { y: targetY, duration: transitionDuration, ease: "power2.inOut", force3D: true }, 0);
            }

            if (projectInfo) {
                const infoRect = projectInfo.getBoundingClientRect();
                const targetY = 16 - infoRect.top;
                tl.to(projectInfo, { y: targetY, duration: transitionDuration, ease: "power2.inOut", force3D: true }, 0);
            }

            if (galleryStage) {
                tl.to(galleryStage, { yPercent: -80, duration: transitionDuration, ease: "power2.inOut", force3D: true }, 0);
            } else {
                tl.to(current, { yPercent: -80, duration: transitionDuration, ease: "power2.inOut", force3D: true }, 0);
            }

            setTimeout(done, (transitionDuration + 0.3) * 1000);
        });
    }

    function runHomeToProjectsEnter(next, data) {
        return new Promise((resolve) => {
            const nextNs = next.getAttribute("data-barba-namespace") || "";
            const isDesktop = window.matchMedia ? window.matchMedia("(min-width: 1025px)").matches : window.innerWidth > 1024;
            const isMobile = !isDesktop;
            const transitionDuration = isMobile ? 1.1 : slideDuration;
            const section = next.classList?.contains("projects-section") ? next : next.querySelector(".projects-section");

            ensureNavbarInContainer(next, data?.next?.html);

            // 1. Immediately position next offscreen so no initial state flashes
            gsap.set(next, {
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: "100%",
                height: "100%",
                backgroundColor: "#ffffff",
                zIndex: 2,
                autoAlpha: 1,
                yPercent: 100,
                overflow: "hidden",
                force3D: true,
            });

            // Signal to child engines to defer their own appear animations to the transition timeline
            next._deferAppear = true;
            window.__mgEnteringFromHome = true;

            // 2. Pause marquee and make stage visible
            if (section) {
                section.classList.add("is-marquee-paused");
                section.classList.add("is-ready");
                if (isDesktop) {
                    const stage = section.querySelector(".desktop-gallery-stage");
                    if (stage) {
                        stage.style.opacity = "1";
                        stage.style.visibility = "visible";
                        stage.style.transition = "none";
                    }
                } else {
                    const mobileStage = section.querySelector(".mobile-gallery-stage");
                    if (mobileStage) {
                        mobileStage.style.opacity = "1";
                        mobileStage.style.visibility = "visible";
                        mobileStage.style.transition = "none";
                    }
                }
            }

            // 3. Mount projects engine so infinite track is built and positioned
            mountPage(next);

            const navbar = next.querySelector(".navbar");
            const navTop = navbar ? navbar.querySelector(".nav-top") : next.querySelector(".nav-top");

            const primaryFilters = Array.from(next.querySelectorAll(".primary-filter-list .filter-btn"));
            const subFilterList = next.querySelector(".sub-filter-list");
            const subFilters =
                subFilterList && subFilterList.classList.contains("is-visible")
                    ? Array.from(subFilterList.querySelectorAll(".sub-btn"))
                    : [];
            const filterItems = [...primaryFilters, ...subFilters];

            const zoomBtns = Array.from(next.querySelectorAll(".zoom-controls .btn-zoom-in, .zoom-controls .btn-zoom-out"));
            const allNavTargets = [navTop, ...filterItems, ...zoomBtns].filter(Boolean);

            // 4. Select the tagged Set 1 visible cards' inner links for staggered floating entrance
            // (Animating .project-link avoids overwriting .project-card's horizontal translate3d position)
            let visibleCards = [];
            if (isDesktop && section) {
                const taggedCards = Array.from(section.querySelectorAll('.desktop-gallery-stage .project-card[data-initial-visible="true"]'));
                let chosenCards = [];
                if (taggedCards.length) {
                    const viewportWidth = window.innerWidth;
                    const firstLeft = taggedCards[0]?.getBoundingClientRect().left ?? 0;
                    const onScreen = taggedCards.filter((card) => {
                        const cardLeft = card.getBoundingClientRect().left - firstLeft;
                        return cardLeft < viewportWidth + 120;
                    });
                    chosenCards = onScreen.length ? onScreen.slice(0, 15) : taggedCards.slice(0, 5);
                } else {
                    const allCards = Array.from(section.querySelectorAll(".desktop-gallery-stage .project-card"));
                    const setSize = Math.floor(allCards.length / 3);
                    chosenCards = setSize >= 1 ? allCards.slice(setSize, setSize + 15) : allCards.slice(0, 5);
                }
                visibleCards = chosenCards.map((card) => card.querySelector(".project-link") || card);
            }

            const mobileStage = !isDesktop && section ? section.querySelector(".mobile-gallery-stage") : null;

            // 5. Select Index page column targets
            const isIndex = nextNs === "index";
            const indexList = isIndex ? next.querySelector(".index-list") : null;
            const colNums = indexList ? Array.from(indexList.querySelectorAll(".index-col-num")) : [];
            const clientWraps = indexList
                ? (indexList.querySelectorAll(".index-client-wrap").length
                    ? Array.from(indexList.querySelectorAll(".index-client-wrap"))
                    : Array.from(indexList.querySelectorAll(".index-col-client")))
                : [];
            const titleWraps = indexList
                ? (indexList.querySelectorAll(".index-title-wrap").length
                    ? Array.from(indexList.querySelectorAll(".index-title-wrap"))
                    : Array.from(indexList.querySelectorAll(".index-col-title")))
                : [];
            const allIndexTargets = [...colNums, ...clientWraps, ...titleWraps];
            if (indexList) {
                indexList.classList.add("is-appearing");
                indexList.style.pointerEvents = "none";
            }

            // 6. Select Information page targets
            const isInfo = nextNs === "information" || nextNs === "info";
            const richText = isInfo ? next.querySelector(".info-rich-text") : null;
            const gridItems = isInfo ? Array.from(next.querySelectorAll(".info-grid-item")) : [];
            const picWrapper = isInfo ? next.querySelector(".mg-pic-wrapper") : null;
            const infoTextTargets = [richText, ...gridItems].filter(Boolean);
            const allInfoTargets = [richText, ...gridItems, picWrapper].filter(Boolean);

            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                window.__mgEnteringFromHome = false;
                next._deferAppear = false;
                if (section) {
                    section.classList.remove("is-marquee-paused");
                    section.classList.add("is-marquee-active");
                }
                if (allNavTargets.length) {
                    gsap.set(allNavTargets, { clearProps: "opacity,transition,transform,y" });
                }
                if (visibleCards.length) {
                    gsap.set(visibleCards, { clearProps: "opacity,transform,y,yPercent" });
                }
                if (isDesktop && section) {
                    const currentLinks = section.querySelectorAll(".desktop-gallery-stage .project-card .project-link");
                    if (currentLinks.length) {
                        gsap.set(currentLinks, { clearProps: "opacity,transform,y,yPercent" });
                    }
                }
                if (mobileStage) {
                    gsap.set(mobileStage, { clearProps: "opacity,transform,y,yPercent" });
                }
                if (allIndexTargets.length) {
                    gsap.set(allIndexTargets, { clearProps: "transform,opacity" });
                }
                if (indexList) {
                    indexList.classList.remove("is-appearing");
                    indexList.style.pointerEvents = "";
                    const hoveredRow = indexList.querySelector(".index-row:hover");
                    if (hoveredRow && isDesktop) {
                        indexList.classList.add("has-hovered-item");
                        hoveredRow.classList.add("is-hovered");
                    }
                }
                if (allInfoTargets.length) {
                    gsap.set(allInfoTargets, { clearProps: "transform,opacity" });
                }
                resetPage(next);
                notifyTransitionComplete(nextNs);
                resolve();
            };

            if (reducedMotion) {
                window.__mgEnteringFromHome = false;
                next._deferAppear = false;
                if (indexList) {
                    indexList.classList.remove("is-appearing");
                    indexList.style.pointerEvents = "";
                }
                if (section) {
                    section.classList.remove("is-marquee-paused");
                    section.classList.add("is-marquee-active");
                }
                gsap.set(next, { autoAlpha: 1, yPercent: 0 });
                done();
                return;
            }

            if (allNavTargets.length) {
                gsap.set(allNavTargets, { opacity: 0, transition: "none" });
            }
            if (filterItems.length) gsap.set(filterItems, { y: 14 });
            if (zoomBtns.length) gsap.set(zoomBtns, { y: 14 });

            if (visibleCards.length) {
                gsap.set(visibleCards, { opacity: 0, yPercent: 60, force3D: true });
            }
            if (mobileStage) {
                gsap.set(mobileStage, { opacity: 0, yPercent: 20, force3D: true });
            }

            if (allIndexTargets.length) {
                gsap.set(allIndexTargets, { opacity: 0, y: 22, force3D: true });
            }

            if (infoTextTargets.length) {
                gsap.set(infoTextTargets, { opacity: 0, y: 22, force3D: true });
            }
            if (picWrapper) {
                gsap.set(picWrapper, { opacity: 0, yPercent: 12, force3D: true });
            }

            const tl = gsap.timeline({ onComplete: done });

            tl.to(next, { yPercent: 0, duration: transitionDuration, ease: "power2.inOut", force3D: true }, 0);

            // Stagger entrance plays as the page rises into the viewport
            const cardsStart = isMobile ? 0.55 : 0.85;
            if (visibleCards.length) {
                const cardStagger = visibleCards.length > 6
                    ? Math.max(0.045, 0.60 / (visibleCards.length - 1))
                    : 0.10;
                tl.to(visibleCards, {
                    opacity: 1,
                    yPercent: 0,
                    duration: 0.85,
                    stagger: cardStagger,
                    ease: "power2.out",
                    force3D: true,
                    onComplete: () => {
                        gsap.set(visibleCards, { clearProps: "opacity,transform,y,yPercent" });
                    },
                }, cardsStart);
            } else if (mobileStage) {
                tl.to(mobileStage, {
                    opacity: 1,
                    yPercent: 0,
                    duration: 0.5,
                    ease: "power2.out",
                    force3D: true,
                    onComplete: () => {
                        gsap.set(mobileStage, { clearProps: "opacity,transform,y,yPercent" });
                    },
                }, cardsStart);
            }

            const hitTopLead = isMobile ? 0.25 : 0.3;
            const hitTopTime = Math.max(0, transitionDuration - hitTopLead);

            if (navTop) {
                tl.to(navTop, { opacity: 1, duration: 0.4, ease: "power2.out" }, hitTopTime);
            }

            if (filterItems.length) {
                tl.to(filterItems, { opacity: 1, y: 0, duration: 0.85, stagger: staggerDefault, ease: "power2.out", force3D: true }, hitTopTime);
            }

            if (zoomBtns.length) {
                const validZoomBtns = zoomBtns.filter((btn) => window.getComputedStyle(btn).display !== "none");
                if (validZoomBtns.length) {
                    tl.to(validZoomBtns, {
                        opacity: (i, el) => (el.classList.contains("is-disabled") ? 0.3 : 1),
                        y: 0,
                        duration: 0.85,
                        stagger: staggerDefault,
                        ease: "power2.out",
                        force3D: true,
                    }, hitTopTime + 0.20);
                }
            }

            // Right after navTop appears: trigger appear animations for Index & Information
            const appearStartTime = hitTopTime - 0.25;
            const indexAppearStart = hitTopTime - 0.25;

            // Index appear animation: numbers -> client wrap -> title wrap
            if (allIndexTargets.length) {
                if (colNums.length) {
                    tl.to(colNums, { opacity: 1, y: 0, duration: 0.85, ease: "power2.out", force3D: true }, indexAppearStart);
                }
                if (clientWraps.length) {
                    tl.to(clientWraps, { opacity: 1, y: 0, duration: 0.85, ease: "power2.out", force3D: true }, indexAppearStart + 0.10);
                }
                if (titleWraps.length) {
                    tl.to(titleWraps, { opacity: 1, y: 0, duration: 0.85, ease: "power2.out", force3D: true }, indexAppearStart + 0.20);
                }
            }

            // Information appear animation: bio text -> grid items -> portrait picture
            if (allInfoTargets.length) {
                if (richText) {
                    tl.to(richText, { opacity: 1, y: 0, duration: 0.85, ease: "power2.out", force3D: true }, appearStartTime);
                }
                if (gridItems.length) {
                    tl.to(gridItems, {
                        opacity: 1,
                        y: 0,
                        duration: 0.75,
                        stagger: 0.08,
                        ease: "power2.out",
                        force3D: true,
                    }, appearStartTime + (richText ? 0.28 : 0));
                }
                if (picWrapper) {
                    const picDelay = gridItems.length
                        ? 0.09 + (gridItems.length * 0.08) - 0.04
                        : (richText ? 0.35 : 0);
                    tl.to(picWrapper, {
                        opacity: 1,
                        yPercent: 0,
                        duration: 0.85,
                        ease: "power2.out",
                        force3D: true,
                    }, appearStartTime + picDelay);
                }
            }

            // Guaranteed resolution fallback for Safari
            setTimeout(done, (appearStartTime + 2.0) * 1000);
        });
    }

    // -----------------------------------------
    // PROJECTS -> HOME TRANSITION (REVERSE)
    // -----------------------------------------
    function runProjectsToHomeLeave(current, next) {
        return new Promise((resolve) => {
            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                unmountPage(current);
                cleanupMediaInContainer(current);
                current.remove();
                resolve();
            };

            if (reducedMotion) {
                gsap.set(current, { autoAlpha: 0 });
                done();
                return;
            }

            // Immediately pause active videos on outgoing page
            current.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch (_) { } });

            ensureNavbarInContainer(current);

            const isMobile = window.innerWidth <= 1024;
            const transitionDuration = isMobile ? 1.1 : slideDuration;

            const scrollY = window.scrollY || window.pageYOffset || 0;
            // Outgoing page stays on top (zIndex: 2) as it slides down out of view
            gsap.set(current, {
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: "100%",
                height: "100%",
                backgroundColor: "#ffffff",
                zIndex: 2,
                overflow: "hidden",
                force3D: true,
            });
            if (scrollY > 0) {
                current.scrollTop = scrollY;
                window.scrollTo(0, 0);
            }

            const section = current.classList?.contains("projects-section") ? current : current.querySelector(".projects-section");
            if (section) {
                section.classList.add("is-marquee-paused");
            }

            const navbar = current.querySelector(".navbar");
            const navTop = navbar ? navbar.querySelector(".nav-top") : current.querySelector(".nav-top");
            const filterList = current.querySelector(".primary-filter-list");
            const subFilterList = current.querySelector(".sub-filter-list");
            const zoomControls = current.querySelector(".zoom-controls");

            const desktopStage = current.querySelector(".desktop-gallery-stage");
            const mobileStage = current.querySelector(".mobile-gallery-stage");
            const galleryStage = desktopStage || mobileStage;

            const tl = gsap.timeline({ onComplete: done });

            // 1. Projects container slides downward off-screen
            tl.to(current, {
                yPercent: 100,
                duration: transitionDuration,
                ease: "power2.inOut",
                force3D: true,
            }, 0);

            // 2. Subtle internal parallax: gallery stage drifts downward slightly for momentum
            if (galleryStage) {
                tl.to(galleryStage, {
                    yPercent: 15,
                    duration: transitionDuration,
                    ease: "power2.inOut",
                    force3D: true,
                }, 0);
            }

            // 3. Gracefully fade out nav, filter controls, and content containers as page descends
            const picContainer = current.querySelector(".pic-container");
            const infoContainer = current.querySelector(".info-container");
            const indexSection = current.querySelector(".index-section");
            const indexWrapper = current.querySelector(".index-wrapper");
            const indexPreview = current.querySelector(".index-preview-stage");

            const fadeElements = [
                navTop,
                filterList,
                subFilterList,
                zoomControls,
                picContainer,
                infoContainer,
                indexSection,
                indexWrapper,
                indexPreview,
            ].filter(Boolean);

            if (fadeElements.length) {
                tl.to(fadeElements, {
                    opacity: 0,
                    y: -9,
                    duration: 0.4,
                    ease: "power2.out",
                }, 0.05);
            }

            // Guaranteed resolution fallback for Safari
            setTimeout(done, (transitionDuration + 0.3) * 1000);
        });
    }

    function runProjectsToHomeEnter(next) {
        return new Promise((resolve) => {
            // Neutralize any editorial curtain overlay on the incoming home page so it appears immediately
            const curtain = next.querySelector(".home-curtain");
            if (curtain) {
                curtain.classList.add("is-revealed");
                curtain.style.display = "none";
            }

            // Position Home underneath (zIndex: 1)
            gsap.set(next, {
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: "100%",
                height: "100%",
                zIndex: 1,
                autoAlpha: 1,
                overflow: "hidden",
                force3D: true,
            });

            // Mount home engine so infinite track is laid out & center slide is calibrated
            mountPage(next);

            const galleryStage = next.querySelector(".home-gallery-stage");
            const navHome = next.querySelector(".navbar-home");
            const projectInfo = next.querySelector(".home-project-info");

            const isMobile = window.innerWidth <= 1024;
            const transitionDuration = isMobile ? 1.1 : slideDuration;

            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                if (galleryStage) {
                    gsap.set(galleryStage, { clearProps: "transform,y,yPercent" });
                }
                if (navHome) {
                    gsap.set(navHome, { clearProps: "transform,y,opacity" });
                }
                if (projectInfo) {
                    gsap.set(projectInfo, { clearProps: "transform,y,opacity" });
                }
                resetPage(next);
                notifyTransitionComplete("home");
                resolve();
            };

            if (reducedMotion) {
                gsap.set(next, { autoAlpha: 1, yPercent: 0 });
                done();
                return;
            }

            // Homepage slides back down into view from above (-40% -> 0%)
            if (galleryStage) {
                gsap.set(galleryStage, { yPercent: -40, force3D: true });
            } else {
                gsap.set(next, { yPercent: -40, force3D: true });
            }

            let navStartY = 0;
            let infoStartY = 0;

            if (navHome) {
                const navRect = navHome.getBoundingClientRect();
                navStartY = 16 - navRect.top;
                gsap.set(navHome, { y: navStartY, opacity: 1, force3D: true });
            }
            if (projectInfo) {
                const infoRect = projectInfo.getBoundingClientRect();
                infoStartY = 16 - infoRect.top;
                gsap.set(projectInfo, { y: infoStartY, opacity: 1, force3D: true });
            }

            const tl = gsap.timeline({ onComplete: done });

            if (galleryStage) {
                tl.to(galleryStage, {
                    yPercent: 0,
                    duration: transitionDuration,
                    ease: "power2.inOut",
                    force3D: true,
                }, 0);
            } else {
                tl.to(next, {
                    yPercent: 0,
                    duration: transitionDuration,
                    ease: "power2.inOut",
                    force3D: true,
                }, 0);
            }

            if (navHome) {
                tl.to(navHome, {
                    y: 0,
                    duration: transitionDuration,
                    ease: "power2.inOut",
                    force3D: true,
                }, 0);
            }

            if (projectInfo) {
                tl.to(projectInfo, {
                    y: 0,
                    duration: transitionDuration,
                    ease: "power2.inOut",
                    force3D: true,
                }, 0);
            }

            // Guaranteed resolution fallback for Safari
            setTimeout(done, (transitionDuration + 0.6) * 1000);
        });
    }



    // -----------------------------------------
    // BARBA HOOKS & INIT
    // -----------------------------------------
    barba.hooks.before((data) => {
        window.__mgIsTransitioning = true;
        document.body.classList.add("is-transitioning");
        if (data.current && data.current.container) {
            data.current.container.classList.add("is-transitioning");
        }
        window.__mgHasInternalHistory = true;
        removeNavOverlay();
        try {
            const currentCount = parseInt(sessionStorage.getItem("mg_session_history_count") || "0", 10);
            sessionStorage.setItem("mg_session_history_count", String(currentCount + 1));

            const currentNs = data.current.container?.getAttribute("data-barba-namespace") || "";
            const currentPath = data.current.url?.path || window.location.pathname || "";
            const nextPath = data.next.url?.path || "";

            const currentSlug = currentPath.split("/").filter(Boolean).pop() || "";
            const nextSlug = nextPath.split("/").filter(Boolean).pop() || "";

            const isComingFromDetail = currentNs === "project-detail" ||
                (currentPath.includes("/projects/") && currentSlug !== "projects") ||
                currentPath.includes("/detail_projects/");

            const isEnteringDetail = (nextPath.includes("/projects/") && nextSlug !== "projects") ||
                nextPath.includes("/detail_projects/");

            const isLeavingIndex = currentNs === "index" || currentPath.includes("index");
            const isEnteringIndex = nextPath.includes("index");

            if (isComingFromDetail) {
                if (isEnteringDetail) {
                    // Navigating detail-to-detail: clear exact saved scroll so returning to projects centers the newly viewed project
                    sessionStorage.removeItem("mg_projects_saved_scroll");
                    sessionStorage.removeItem("mg_restore_anchor_screen_x");
                }
                // Navigating back from project detail
                sessionStorage.setItem("mg_restore_from_detail", "true");
                sessionStorage.setItem("mg_index_restore_from_detail", "true");
                if (currentSlug && currentSlug !== "projects") {
                    sessionStorage.setItem("mg_restore_project_slug", currentSlug);
                    sessionStorage.setItem("mg_restore_project_url", currentPath);
                }
                const prjNum = data.current.container?.getAttribute("data-project-number") || "";
                if (prjNum) {
                    sessionStorage.setItem("mg_restore_project_num", prjNum);
                }
            } else {
                // Navigating from anywhere other than project detail (e.g. from home, projects, info, or nav)
                if (nextPath === "/projects" || nextPath === "/projects/" || currentNs === "home" || nextPath === "/") {
                    sessionStorage.removeItem("mg_restore_from_detail");
                    sessionStorage.removeItem("mg_projects_saved_scroll");
                    sessionStorage.removeItem("mg_restore_anchor_screen_x");
                    sessionStorage.removeItem("mg_restore_project_slug");
                    sessionStorage.removeItem("mg_restore_project_url");
                    sessionStorage.removeItem("mg_restore_project_num");
                    sessionStorage.removeItem("mg_restore_filter_parent");
                    sessionStorage.removeItem("mg_restore_filter_sub");
                }

                // ONLY clear index restoration data if we are NOT navigating from index to project detail!
                const isNavigatingIndexToDetail = isLeavingIndex && isEnteringDetail;
                if (!isNavigatingIndexToDetail) {
                    sessionStorage.removeItem("mg_index_restore_from_detail");
                    sessionStorage.removeItem("mg_index_restore_slug");
                    sessionStorage.removeItem("mg_index_restore_slide");
                    sessionStorage.removeItem("mg_index_restore_scroll");
                }
            }

            if (isEnteringDetail && nextSlug && nextSlug !== "projects") {
                sessionStorage.setItem("mg_restore_project_slug", nextSlug);
                sessionStorage.setItem("mg_restore_project_url", nextPath);
            }
        } catch (_) { }
    });

    barba.hooks.beforeEnter(async (data) => {
        if (data.next && data.next.container) {
            data.next.container.classList.add("is-transitioning");
        }
        const nextNs = data.next.container?.getAttribute("data-barba-namespace") || "";
        const currentNs = data.current.container?.getAttribute("data-barba-namespace") || "";
        const currentPath = data.current.url?.path || window.location.pathname || "";
        const nextPath = data.next.url?.path || "";

        const currentSlug = currentPath.split("/").filter(Boolean).pop() || "";
        const nextSlug = nextPath.split("/").filter(Boolean).pop() || "";

        const isComingFromDetail = currentNs === "project-detail" ||
            (currentPath.includes("/projects/") && currentSlug !== "projects") ||
            currentPath.includes("/detail_projects/");

        const isEnteringDetail = nextNs === "project-detail" ||
            (nextPath.includes("/projects/") && nextSlug !== "projects") ||
            nextPath.includes("/detail_projects/");

        const isEnteringIndex = nextNs === "index" || nextPath.includes("index");
        const isLeavingIndex = currentNs === "index" || currentPath.includes("index");

        // Clear index restoration keys if:
        // 1. Entering index, but NOT coming from project detail (e.g. from home, projects, info)
        // 2. Entering another page that is NOT index and NOT project-detail (e.g. home, projects, info)
        if (isEnteringIndex && !isComingFromDetail) {
            try {
                sessionStorage.removeItem("mg_index_restore_from_detail");
                sessionStorage.removeItem("mg_index_restore_slug");
                sessionStorage.removeItem("mg_index_restore_slide");
                sessionStorage.removeItem("mg_index_restore_scroll");
            } catch (_) { }
        } else if (!isEnteringIndex && !isEnteringDetail) {
            try {
                sessionStorage.removeItem("mg_index_restore_from_detail");
                sessionStorage.removeItem("mg_index_restore_slug");
                sessionStorage.removeItem("mg_index_restore_slide");
                sessionStorage.removeItem("mg_index_restore_scroll");
            } catch (_) { }
        }

        if (nextNs === "project-detail") {
            const nextUrl = data.next.url?.path || window.location.pathname;
            const slug = nextUrl.split("/").filter(Boolean).pop() || "";
            const prjNum = data.next.container?.getAttribute("data-project-number") || "";
            if (slug && slug !== "projects") {
                sessionStorage.setItem("mg_restore_project_slug", slug);
                sessionStorage.setItem("mg_restore_project_url", nextUrl);
            }
            if (prjNum) {
                sessionStorage.setItem("mg_restore_project_num", prjNum);
            }
        }

        ensureNavbarInContainer(data.next.container, data.next.html);

        // Synchronize body classes (e.g. .homepage has black background in Webflow)
        if (nextNs === "home") {
            document.body.classList.add("homepage");
        } else {
            document.body.classList.remove("homepage");
        }

        const initialProps = {
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: "100%",
            height: "100%",
            overflow: "hidden",
            force3D: true,
        };

        if (
            (nextNs === "projects" || nextNs === "index" || nextNs === "information" || nextNs === "info") &&
            currentNs === "home"
        ) {
            initialProps.yPercent = 100;
        }

        gsap.set(data.next.container, initialProps);

        if (lenis && typeof lenis.stop === "function") {
            lenis.stop();
        }

        initBeforeEnterFunctions(data.next.container);
        applyThemeFrom(data.next.container);
    });

    barba.hooks.beforeLeave((data) => {
        unmountPage(data.current.container);
    });

    barba.hooks.afterLeave((data) => {
        if (hasScrollTrigger) {
            ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
        }
    });

    barba.hooks.enter((data) => {
        try {
            if (data.next && data.next.html) {
                const parser = new DOMParser();
                const nextDoc = parser.parseFromString(data.next.html, "text/html");
                
                // Sync document title
                const nextTitle = nextDoc.querySelector("title");
                if (nextTitle && nextTitle.innerText) {
                    document.title = nextTitle.innerText;
                }

                // Sync meta description
                const nextDesc = nextDoc.querySelector('meta[name="description"]');
                const currentDesc = document.querySelector('meta[name="description"]');
                if (nextDesc && currentDesc) {
                    currentDesc.setAttribute("content", nextDesc.getAttribute("content") || "");
                }

                // Sync canonical URL
                const nextCanonical = nextDoc.querySelector('link[rel="canonical"]');
                const currentCanonical = document.querySelector('link[rel="canonical"]');
                if (nextCanonical && currentCanonical) {
                    currentCanonical.setAttribute("href", nextCanonical.getAttribute("href") || "");
                }
            }
        } catch (_) { }
        initBarbaNavUpdate(data);
    });

    barba.hooks.afterEnter((data) => {
        initAfterEnterFunctions(data.next.container);
    });

    barba.hooks.after((data) => {
        const ns = data.next?.container?.getAttribute("data-barba-namespace") || "";
        notifyTransitionComplete(ns);
        if (ns === "index") {
            try {
                sessionStorage.removeItem("mg_index_restore_from_detail");
                sessionStorage.removeItem("mg_index_restore_slug");
                sessionStorage.removeItem("mg_index_restore_slide");
                sessionStorage.removeItem("mg_index_restore_scroll");
            } catch (_) { }
        }
    });

    if (typeof window.barbaPrefetch !== "undefined") {
        try {
            barba.use(window.barbaPrefetch);
        } catch (e) { }
    }

    barba.init({
        debug: false,
        timeout: 7000,
        preventRunning: true,
        transitions: [
            {
                name: "home-to-projects",
                sync: true,
                from: { namespace: ["home"] },
                to: { namespace: ["projects", "index", "information", "info"] },
                async leave(data) {
                    return runHomeToProjectsLeave(data.current.container, data.next.container);
                },
                async enter(data) {
                    return runHomeToProjectsEnter(data.next.container, data);
                },
            },
            {
                name: "projects-to-home",
                sync: true,
                from: { namespace: ["projects", "index", "information", "info"] },
                to: { namespace: ["home"] },
                async leave(data) {
                    return runProjectsToHomeLeave(data.current.container, data.next.container);
                },
                async enter(data) {
                    return runProjectsToHomeEnter(data.next.container);
                },
            },
            {
                name: "inner-pages",
                sync: true,
                from: { namespace: ["projects", "index", "information", "info"] },
                to: { namespace: ["projects", "index", "information", "info"] },
                async leave(data) {
                    return runInnerPageLeave(data.current.container, data.next.container);
                },
                async enter(data) {
                    return runInnerPageEnter(data.next.container, data.current.container);
                },
            },
            {
                name: "to-project-detail",
                sync: true,
                to: { namespace: ["project-detail"] },
                async leave(data) {
                    return runPageLeaveAnimation(data.current.container, data.next.container);
                },
                async enter(data) {
                    return runPageEnterAnimation(data.next.container);
                },
            },
            {
                name: "from-project-detail",
                sync: true,
                from: { namespace: ["project-detail"] },
                async leave(data) {
                    return runPageLeaveAnimation(data.current.container, data.next.container);
                },
                async enter(data) {
                    if (data.next?.container) {
                        data.next.container._isFromProjectDetail = true;
                    }
                    window.__mgEnteringFromDetail = true;
                    try {
                        return await runPageEnterAnimation(data.next.container);
                    } finally {
                        window.__mgEnteringFromDetail = false;
                    }
                },
            },
            {
                name: "default",
                sync: true,
                async once(data) {
                    initOnceFunctions();
                    const ns = data.next?.container?.getAttribute("data-barba-namespace") || "";
                    const isMobile = window.innerWidth <= 1024;
                    if (ns === "home" && !reducedMotion && !isMobile) {
                        window.__mgHomeEntranceActive = true;
                    }
                    mountPage(data.next.container);
                    return runPageOnceAnimation(data.next.container);
                },
                async leave(data) {
                    return runPageLeaveAnimation(data.current.container, data.next.container);
                },
                async enter(data) {
                    return runPageEnterAnimation(data.next.container);
                },
            },
        ],
    });

    // Safari back-forward cache (bfcache) restore handler
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            history.scrollRestoration = "manual";
            const container = document.querySelector('[data-barba="container"]');
            if (container) {
                container._isMounted = false;
                mountPage(container);
            }
        }
    });

    const themeConfig = {
        light: { nav: "dark", transition: "light" },
        dark: { nav: "light", transition: "dark" },
    };

    function applyThemeFrom(container) {
        const pageTheme = container?.dataset?.pageTheme || "light";
        const config = themeConfig[pageTheme] || themeConfig.light;
        document.body.dataset.pageTheme = pageTheme;
    }

    function resetPage(container) {
        const ns = container?.getAttribute("data-barba-namespace") || "";
        let restoredScroll = false;
        let sY = 0;
        if (ns === "index") {
            try {
                const isRestore = sessionStorage.getItem("mg_index_restore_from_detail") === "true";
                if (isRestore) {
                    const savedScroll = sessionStorage.getItem("mg_index_restore_scroll");
                    if (savedScroll !== null) {
                        sY = parseFloat(savedScroll);
                        if (!isNaN(sY) && sY > 0) {
                            restoredScroll = true;
                        }
                    }
                }
            } catch (_) { }
        }

        if (restoredScroll) {
            window.scrollTo(0, sY);
            if (window.lenis && typeof window.lenis.scrollTo === "function") {
                try { window.lenis.scrollTo(sY, { immediate: true }); } catch (_) { }
            }
        } else {
            window.scrollTo(0, 0);
            if (window.lenis && typeof window.lenis.scrollTo === "function") {
                try { window.lenis.scrollTo(0, { immediate: true }); } catch (_) { }
            }
        }

        if (container) container.classList.remove("is-transitioning");
        gsap.set(container, {
            clearProps: "position,top,left,right,bottom,width,height,zIndex,yPercent,xPercent,transform,overflow,backgroundColor,willChange",
        });

        if (restoredScroll) {
            window.scrollTo(0, sY);
            if (window.lenis && typeof window.lenis.scrollTo === "function") {
                try { window.lenis.scrollTo(sY, { immediate: true }); } catch (_) { }
            }
        }

        if (ns === "project-detail") {
            const mainEl = container?.querySelector(".main-swiper");
            if (mainEl && mainEl.swiper) {
                try { mainEl.swiper.update(); } catch (e) { }
            }
            const thumbEl = container?.querySelector(".thumb-swiper");
            if (thumbEl && thumbEl.swiper) {
                try { thumbEl.swiper.update(); } catch (e) { }
            }
            window.dispatchEvent(new Event("resize"));
        } else if (ns === "projects") {
            const projectsSection = container?.classList?.contains("projects-section")
                ? container
                : container?.querySelector(".projects-section");
            if (projectsSection) {
                projectsSection.classList.add("is-ready");
                projectsSection.classList.remove("is-marquee-paused");
                projectsSection.classList.add("is-marquee-active");
                const stage = projectsSection.querySelector(".desktop-gallery-stage");
                if (stage) {
                    stage.style.opacity = "1";
                    stage.style.visibility = "visible";
                    stage.style.transition = "none";
                }
                const mobileStage = projectsSection.querySelector(".mobile-gallery-stage");
                if (mobileStage) {
                    mobileStage.style.opacity = "1";
                    mobileStage.style.visibility = "visible";
                    mobileStage.style.transition = "none";
                }
            }
            if (!container?._isFromProjectDetail && !window.__mgEnteringFromDetail) {
                window.dispatchEvent(new Event("resize"));
            }
        } else if (ns === "home") {
            if (!window.__mgHomeEntranceActive) {
                const curtain = container?.querySelector(".home-curtain");
                if (curtain) {
                    curtain.classList.add("is-revealed");
                    curtain.style.display = "none";
                }
            }
        }
    }

    function cleanupMediaInContainer(container) {
        if (!container) return;
        const videos = container.querySelectorAll("video");
        videos.forEach((v) => {
            try {
                v.pause();
                v.removeAttribute("src");
                v.load();
            } catch (e) { }
        });
    }

    // -----------------------------------------
    // INFORMATION PAGE FLOATING ENTRANCE
    // -----------------------------------------
    let infoTimeline = null;
    let infoScope = null;

    function destroyInformation() {
        if (infoTimeline) {
            infoTimeline.kill();
            infoTimeline = null;
        }
        if (infoScope && typeof gsap !== "undefined") {
            const richText = infoScope.querySelector(".info-rich-text");
            const gridItems = infoScope.querySelectorAll(".info-grid-item");
            const picWrapper = infoScope.querySelector(".mg-pic-wrapper");
            const allTargets = [richText, ...gridItems, picWrapper].filter(Boolean);
            if (allTargets.length) {
                gsap.set(allTargets, { clearProps: "transform,opacity" });
            }
            infoScope._isInfoMounted = false;
            infoScope = null;
        }
    }

    function initInformation(container) {
        const scope = container ||
            document.querySelector('[data-barba="container"][data-barba-namespace="information"]') ||
            document.querySelector('[data-barba="container"][data-barba-namespace="info"]') ||
            document.querySelector(".info-main") ||
            document;

        const main = scope.classList?.contains("info-main") ? scope : scope.querySelector(".info-main");
        if (!main && !scope.querySelector(".info-rich-text")) return;
        if (scope && scope._isInfoMounted) return;
        destroyInformation();

        if (scope) scope._isInfoMounted = true;
        if (container) container._isMounted = true;
        infoScope = scope;

        // Clean invisible Unicode line-separator characters (U+2028 / U+2029)
        // introduced when copying/pasting from Figma/Notes, which cause double gaps on iOS Safari
        const infoLists = scope.querySelectorAll(".info-link-list, .info-grid-item");
        infoLists.forEach((el) => {
            if (/[\u2028\u2029]/.test(el.innerHTML)) {
                el.innerHTML = el.innerHTML.replace(/[\u2028\u2029]/g, "");
            }
        });

        const richText = scope.querySelector(".info-rich-text");
        const gridItems = scope.querySelectorAll(".info-grid-item");
        const picWrapper = scope.querySelector(".mg-pic-wrapper");

        const textTargets = [richText, ...gridItems].filter(Boolean);
        const allTargets = [richText, ...gridItems, picWrapper].filter(Boolean);
        if (!allTargets.length) return;

        if (reducedMotion) {
            gsap.set(allTargets, { opacity: 1, y: 0, yPercent: 0 });
            return;
        }

        if (scope._deferAppear || window.__mgEnteringFromHome) {
            return;
        }

        const executeAnim = () => {
            if (typeof gsap === "undefined") return;

            if (infoTimeline) {
                infoTimeline.kill();
                infoTimeline = null;
            }

            // Text elements float from y: 22px; portrait wrapper floats from y: 30% below
            if (textTargets.length) {
                gsap.set(textTargets, { opacity: 0, y: 22, force3D: true });
            }
            if (picWrapper) {
                gsap.set(picWrapper, { opacity: 0, yPercent: 12, force3D: true });
            }

            infoTimeline = gsap.timeline({
                delay: 0.12,
                onComplete: () => {
                    gsap.set(allTargets, { clearProps: "transform,opacity" });
                    infoTimeline = null;
                }
            });

            // 1. First the info-rich-text floats in
            if (richText) {
                infoTimeline.to(richText, {
                    opacity: 1,
                    y: 0,
                    duration: 0.85,
                    ease: "power1.inOut",
                    force3D: true,
                }, 0);
            }

            // 2. Then each info-grid-item floats in one after other
            if (gridItems.length) {
                infoTimeline.to(gridItems, {
                    opacity: 1,
                    y: 0,
                    duration: 0.75,
                    stagger: 0.08,
                    ease: "power1.inOut",
                    force3D: true,
                }, richText ? 0.28 : 0);
            }

            // 3. Then the mg-pic-wrapper floats in from below (30% -> 0)
            if (picWrapper) {
                const picDelay = gridItems.length
                    ? 0.09 + (gridItems.length * 0.08) - 0.04
                    : (richText ? 0.35 : 0);

                infoTimeline.to(picWrapper, {
                    opacity: 1,
                    yPercent: 0,
                    duration: 0.85,
                    ease: "power1.out",
                    force3D: true,
                }, picDelay);
            }
        };

        if (typeof gsap !== "undefined") {
            executeAnim();
        } else {
            const checkGsap = setInterval(() => {
                if (typeof gsap !== "undefined") {
                    clearInterval(checkGsap);
                    executeAnim();
                }
            }, 20);
            setTimeout(() => clearInterval(checkGsap), 2000);
        }
    }

    window.initInformation = initInformation;
    window.destroyInformation = destroyInformation;

    function initBarbaNavUpdate(data) {
        const tpl = document.createElement("template");
        tpl.innerHTML = data.next.html.trim();
        const nextNodes = tpl.content.querySelectorAll("[data-barba-update]");
        const currentNodes = document.querySelectorAll("nav [data-barba-update]");

        currentNodes.forEach(function (curr, index) {
            const next = nextNodes[index];
            if (!next) return;
            const newStatus = next.getAttribute("aria-current");
            if (newStatus !== null) curr.setAttribute("aria-current", newStatus);
            else curr.removeAttribute("aria-current");
            const newClassList = next.getAttribute("class") || "";
            curr.setAttribute("class", newClassList);
        });
    }
}

// Auto-boot Information page if loaded directly
if (typeof document !== "undefined") {
    const bootInfo = () => {
        const initialContainer = document.querySelector('[data-barba="container"]');
        if (initialContainer) {
            const bodyNav = document.body.querySelector(":scope > .navbar");
            if (bodyNav && !initialContainer.contains(bodyNav)) {
                initialContainer.prepend(bodyNav);
            }
        }

        const container = document.querySelector('[data-barba="container"][data-barba-namespace="information"]') ||
            document.querySelector('[data-barba="container"][data-barba-namespace="info"]') ||
            document.querySelector(".info-main");
        if (container && !container._isInfoMounted && typeof window.initInformation === "function") {
            window.initInformation(container);
        }
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bootInfo);
    } else {
        bootInfo();
    }
}

// -----------------------------------------
// GLOBAL MEDIA PROTECTION (NO DOWNLOAD, NO DRAG, NO CONTEXTMENU)
// -----------------------------------------
(function initMediaProtection() {
    if (typeof document === "undefined") return;

    const mediaSelector = "img, video, picture, canvas, svg image, [data-media], [data-video-id], [class*='media'], [class*='preview'], [class*='thumb'], .swiper-slide";

    const isMediaTarget = (target) => {
        if (!target || !(target instanceof Element)) return false;
        return !!target.closest(mediaSelector);
    };

    // 1. Right-click context menu:
    // If clicking on ANY link (e.g. project card), allow browser to show "Open link in new tab".
    // Otherwise, block context menu on all images, videos, and media wrappers.
    document.addEventListener("contextmenu", (e) => {
        if (e.target.closest("a[href]")) return;

        if (isMediaTarget(e.target)) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }
    }, { capture: true, passive: false });

    // 2. Prevent dragging images, videos, and media cards
    document.addEventListener("dragstart", (e) => {
        if (isMediaTarget(e.target)) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }
    }, { capture: true, passive: false });

    // 3. Prevent selection on images and videos
    document.addEventListener("selectstart", (e) => {
        if (isMediaTarget(e.target)) {
            e.preventDefault();
            return false;
        }
    }, { capture: true, passive: false });

    // 4. Harden all image and video tags against native download buttons, dragging, and PiP
    const hardenMedia = (root = document) => {
        if (!root || !root.querySelectorAll) return;
        root.querySelectorAll("img").forEach((img) => {
            try {
                img.setAttribute("draggable", "false");
                img.setAttribute("oncontextmenu", "return false;");
            } catch (_) { }
        });
        root.querySelectorAll("video").forEach((vid) => {
            try {
                vid.setAttribute("controlsList", "nodownload");
                vid.setAttribute("disablePictureInPicture", "true");
                vid.setAttribute("oncontextmenu", "return false;");
                vid.setAttribute("draggable", "false");
                vid.controlsList = "nodownload";
                vid.disablePictureInPicture = true;
            } catch (_) { }
        });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => hardenMedia(document));
    } else {
        hardenMedia(document);
    }

    if (typeof window !== "undefined") {
        window.addEventListener("mg-transition-complete", () => hardenMedia(document));
    }
})();
