/**
 * Milena Gorum - Projects Overview Engine (Complete Studio Logic)
 * Hosted on Cloudflare Pages (projects.js)
 */

(function () {
    let projectsRafId = null;
    let projectsAbortController = null;
    let projectsResizeObserver = null;
    let projectsScope = null;
    let projectsMarqueeDelayTimer = null;
    let projectsDesktopHoverTimer = null;
    let projectsMobileVideoTimer = null;
    let projectsVideoSyncTimer = null;
    let projectsPreloadTimer = null;
    let projectsOverflowTimer = null;
    let projectsWheelIdleTimer = null;
    let projectsThumbAspectTimer = null;
    let projectsRevealSafetyTimer = null;
    let projectsMobileMainSyncTimer = null;
    let aspectPersistTimer = null;
    const projectsPaginationCommitTimers = new Set();
    let mobileMainSwiper = null;
    let activeHeaderMarqueeTimeline = null;
    let activeHeaderMarqueeResetTween = null;
    let activeHeaderMarqueeResetCard = null;
    let activeHeaderMarqueeCard = null;
    let activeDesktopVideoPool = [];
    let activeMobileVideoPool = [];

    function reclaimVideoElement(video, ownerEl) {
        if (ownerEl) {
            ownerEl.classList.remove("is-video-playing");
            ownerEl.classList.remove("is-video-active");
        }
        if (!video) return;
        try {
            if (!video.paused) video.pause();
        } catch (_) { }
        video.removeAttribute("src");
        try {
            video.load();
        } catch (_) { }
    }

    const cachedPaginationState = {
        path: "",
        complete: false,
        cards: []
    };

    const ASPECT_STORAGE_KEY = "mg_project_asset_aspects_v1";
    const MAX_CACHED_ASPECTS = 500;

    // Seeded by unique CDN asset filename so CMS image replacements automatically miss old ratios
    const KNOWN_ASSET_ASPECTS = {
        "6ad1b95cabe1fe0fbd4c5d78_03-Image.webp": "1000 / 1000",
        "6ad1bc656f8b3661453239ed_image-1781562919-1.JPG.webp": "960 / 1280",
        "6ad66020e515171b7379418f_Pasted%202026-10-19%20at%207.15.52%20PM.png": "1920 / 1080",
        "6ad88fbd9911fec39e130998_3.webp": "864 / 1080",
        "6ad88cd4bb58c554acbcf3f0_Aldo.jpg": "1422 / 800",
        "6ad894f68cf081d6a0d071c0_David%2BSpector_Milena%2BGorum_2.png.webp": "750 / 951",
        "6ad661c0c1631dbbc2fc0588_thumb1.webp": "1280 / 720",
        "6af61e94ea6afeea97b1d664_AUTRE_FINAL_03%2Bcopy.jpg": "800 / 1000",
        "6ad61c446d50958b7f09f91b_image-1760916323-1.JPG.webp": "750 / 750",
        "6ad87fe158f73cbbb913a1f4_Pasted%202026-10-21%20at%202.33.26%20PM.png": "1280 / 720",
        "6ad87ef199a036eb47184739_Pasted%202026-10-21%20at%202.29.15%20PM.png": "1276 / 720",
        "6af4f9286b3ef6a1b067b3eb_image-1791152804-1.JPG": "1440 / 1800",
        "6af4c613437cbd6daa4f6b22_optimess26_Triptychs_Ocean.jpg": "2540 / 1200",
        "6af4fd9ff3c372ea0b5b04c8_Gorum_Charli_XCX_x_Converse_Sharna_Osborne_Still-2.jpg": "4096 / 2304",
        "6af4ff45a719043f44487615_DSCF2392_WEB_JesseGouveia2023.jpg": "800 / 1000",
        "6af4f751bb01694af09cabed_Hypemaker_GIORGIOARMANI_ARCHIERENAUX_HERO_001_OOH.jpg.webp": "750 / 1108",
        "6af501e934d4dfd10569836a_DENIM%2BTEARS%2BWIDE%2BSELECTS%2B5.22%2B(156%2Bof%2B225).jpg": "760 / 1000",
        "6af61fd4220e2cd5296c71a5_colleenweb5.JPG.webp": "750 / 858",
        "6af505ebd35211cee1934d73_image-1781565497-1.JPG": "1080 / 1440",
        "6af063b821ded2e6f1cc2f81_LEXAGATES_IAM_ERIKALONG_02.webp": "2560 / 1700",
        "6af507c8a8806f8d35f4b07e_image-1779819078-1.JPG.webp": "1080 / 1350",
        "6af50a284fdcbd4ab21ff9a1_images-1.jpeg": "645 / 475",
        "6af512d8a930b27fcff613a3_image-1791153100-1.JPG": "1080 / 756",
        "6af513637e982d811a450c3d_image-1750945102-1.JPG.webp": "750 / 935",
        "6af51427b0124a9fbfa3ab2d_image-1774535735-3.JPG": "1080 / 1440",
        "6af51532d782b866c1e5b08e_01(190).webp": "1280 / 1600",
        "6af51621bb13b5715dc4dc8e_Screen%2BShot%2B2022-02-06%2Bat%2B7.57.23%2BPM.jpg": "988 / 1200",
        "6af52307dfc23de1ad38aadd_SANDY_LIANG_MULES_5.24%2B(5%2Bof%2B13)_.JPG.webp": "750 / 1015",
        "6af5172ca719043f444d0a68_IMG_2487.JPG.webp": "1500 / 994",
        "6af52461a2e644e45274b819_image-1715171381-2.JPG.webp": "750 / 937",
        "6af52647eeead51daee60aa0_image-1791141633-1.JPG": "1440 / 1769",
        "6af527414e557c65053b1d02_image-1777482483-1.JPG.webp": "1000 / 1250",
        "6af528c6fce2d7446fcebae6_image-1791141247-5.JPG": "1440 / 1920",
        "6af5299bfce2d7446fcedf42_UO%2BDIP%2B3a.jpg": "581 / 800",
        "6af52a4fcaca39f8324f34e3_JLE_240701_A1_TheEnthusiast_Lifestyle-4.JPG": "2048 / 1463",
        "6af52b0ce667d7a0d656801d_VK_VUORIXKG_67105-B1-0003%20copy.jpg": "3000 / 2448",
        "6af7cbf6975e915cdc45f8a3_6af7cbc10c8c00732e7fd557_image-1785759290-1.jpeg": "1080 / 1440",
        "6af7cd3e1e4c55d88eaedea7_6af7ccbe8f711d0fd861e80b_ADDISON_RAE_BY_ERIKA_KAMANO_COVER_1-JPEG.jpeg": "750 / 938",
        "6af7cdd55edbd2a541e157f6_6af7cd9c053db8627fa2783a_JULIA_GARNER_BY_ERIKA_KAMANO_IMAGE_7-jpg.jpeg": "1500 / 1125",
        "6af7ceedd9e623b908a538cf_6af7ceaf0c8c00732e80a216_IMG_2885.jpeg": "1206 / 1587",
        "6af7d03dd9e623b908a5cf20_6af7d03468b3c49af2bb8abd_image-1791140347-1.jpeg": "940 / 940",
        "6af7d26f1c56b210b29ecc59_6af7d2030f49cf6d3a58b735_NicOlandria_Resize_01.jpeg": "960 / 1200",
        "6af7d2ec37d7fb834ff0b937_6af7d2e9e239236740666477_IMG_7922.jpeg": "900 / 1200",
        "6af7d45fec36a7205952f306_6af7d41eec36a7205952e1b3_MASTER_RGB_97971_JCA_HardpackMagazine_022_10_F1.jpeg": "2400 / 1947",
        "6af7d512ff7e398c44d629b4_6af7d50f1c56b210b29f8753_image-1725539663-1-JPG.jpeg": "1080 / 1350",
        "6af7d6388f711d0fd864483b_6af7d5b2ff7e398c44d666cc_HIGHSNOBIETY_PJ_NYC_FINALS_2-25-6-of-28-jpg.jpeg": "750 / 1003",
        "6af7d6d60f49cf6d3a5af08e_6af7d6d40f49cf6d3a5aef42_image-1791152274-2.jpeg": "1440 / 1172",
        "6af7d808996b3e1a8d1d940b_6af7d7cb9ce2fabfd4a0abd4_image-1784735072-1.jpeg": "1080 / 1350",
        "6af8ba76c63c73a31077ce9d_6af8b9659dc3e7b432e82e0c_image-1791138434-5.jpeg": "1440 / 1070",
        "6af8cd89e6993037898940f4_6af8ccd1c63c73a3107bffe5_WONDERLAND-BEST_IN_SHOW-ERIKA_LONG_7.jpeg": "766 / 1000",
        "6af93499666951d37d48f274_6af9342d6b8218e9692e573b_image-1781562480-1.jpeg": "1080 / 720",
        "6af93565eff2d3f1f3ef5c88_6af93527b4fe0aaa37d88e3a_Screen-Shot-2023-03-30-at-1-45-24-PM.jpeg": "925 / 1200",
        "6af935e7d2b4ef2414d72adf_6af935bc999d5bac00c9a002_Screen-Shot-2022-02-05-at-4-43-20-PM.webp": "894 / 1200",
        "6af9369c994d262a7120d593_6af9365ee1cb9d5b56311254_image-1791152607-2-2.jpeg": "1440 / 1722",
        "6af937d3aa174c051302f101_6af93796d2b4ef2414d7bd4f_corey-pdf-4-png.jpeg": "1500 / 1875",
        "6af938877991d4c1992b79a5_6af9384b59e280b7dc6fb7fd_Copy-of-Abe-Lange-SS24_Office-Magazine_LOOK-2_SHOT-3_031-JPG.jpeg": "750 / 937",
        "6af939794df09a2e35df7767_6af9395de1cb9d5b56325003_image-1791140833-2.jpeg": "1440 / 1800",
        "6af93aa71b76a529fd6a085a_6af93a693bbcaa9ebfb4d7e5_IMG_9503-JPG.jpeg": "750 / 938",
        "6af93b5da6b599adb883c3e9_6af93b1f1b76a529fd6a20a5_EDIT-PRESENT-SPACE-232_RGB_Priscillia_Final.jpeg": "1840 / 2400",
        "6af93c629d106ee114ba9b25_6af93c21ec3152e79e41db63_image-1788904941-1.jpeg": "2400 / 1576",
        "6af93d36e6993037899cfabf_6af93cfae6993037899cdff2_2024_023_SHADOWPLAY-09_031.jpeg": "1840 / 2400",
        "6af93dede21a48e2930a3fcf_6af93daca198dafeafc57d11_SNUFF_KW14-JPG.jpeg": "750 / 487",
        "6af93e62d970b44e6b5e0163_6af93e49a198dafeafc5c24a_Screen-Shot-2022-04-14-at-1-10-56-PM.jpeg": "750 / 526",
        "6af93efaec3152e79e4214b8_6af93ef99d0970f5444cb264_IMG_0011.jpeg": "806 / 1000",
        "6af93fa1ef621fed0323e7c9_6af93fa066f69f982770c180_image-1724674984-2-JPG.jpeg": "750 / 469",
        "6af9401d994d262a71224a6b_6af9401c36e10c48bd32762a_image-1759314676-1-JPG.jpeg": "1080 / 1350",
        "6af9414b73d2de804cf058be_6af9410c1b76a529fd6b965c_Vogue-PHilippines-Office43734-copy-jpg.jpeg": "750 / 1000",
        "6af9429feff2d3f1f3f38035_6af9426eb4fe0aaa37d93ddd_AMANDLA-STENBURG-TABLE-SHOT-9-21-1-of-1.jpeg": "912 / 1200",
        "6af9431737b7ad5bc82bdab4_6af942fcfecfca9f55af8088_image-1755716929-1-JPG.jpeg": "750 / 933",
        "6afa7194f7547730c34e0377_6afa71669abf58906c1b3220_003_IMG_6535.jpeg": "750 / 500",
        "6afa77b538fcd20700bc4540_6afa77b3baff020924032c47_BLANK-STREET-PHOENIX-JOHNSON-DIGITAL-12-22-367.jpeg": "750 / 500",
        "6afa794238fcd20700bc8291_6afa790f984c942843f5cd64_JessicaMarx_Summer_ColdBrew_Cortado_202304_4x5.jpeg": "640 / 800",
        "6afa7bfcc31f1940f7c7ce05_6afa7bbfafc6999687b4dff1_FAMILLE_DU_VIN_CREATIVE_0153_V1-jpg.jpeg": "750 / 500",
        "6afa7e52ba102881c6576cd7_6afa7d0e393e703fed34ffc9_91_RULES_GRAILED_CAMPAIGN_Sh_08_010-jpeg.jpeg": "750 / 500",
        "6afa7f65a53c57bb0d474272_6afa7f6432070da9ef1e7c3b_IMG_4328-2.jpeg": "1920 / 2400",
        "6afa815a0f66c54db0319565_6afa8156b48fbc1edb85ddbe_IMG_7038.jpeg": "727 / 800",
        "6afa821149c39fc4943f36ac_6afa81d426da89c066fb9f66_FPO_LMG_AIW_2Q26_Potion_Echantee_04_1202.jpeg": "1920 / 2400",
        "6afa8321b8bbfbdd894d7455_6afa82e1ab97e5b5e8e7deb7_image-1779819078-3-JPG.jpeg": "1080 / 1350",
        "6afa836b13534f84b7dfacd3_6afa8369a53c57bb0d48b0a8_2_DC18-700ml-Neat-1.jpeg": "1200 / 800",
        "6afa83dc81f6ae6317878c68_6afa83da13534f84b7dfbd2a_Screen-Shot-2025-07-02-at-1-19-01-PM-png.jpeg": "750 / 1121",
        "6afa85838c12395f26c201f9_6afa85099abf58906c1e9270_OPEN-SPACES-34-jpg.jpeg": "750 / 938",
        "6afa8606d5bc5c6858cad8a8_6afa86052fd1508f977c50ac_Bottle.jpeg": "1920 / 2400",
        "6afa87215e9062adcdb458e4_6afa871f49c39fc494403f3a_SANDY_LIANG_MULES_5-24-13-of-13-1-JPG.jpeg": "750 / 977",
        "6afa882740e96fa4e45a88f5_6afa8805b8bbfbdd894f5b05_image-1791146100-1.jpeg": "1920 / 2400",
        "6afa92baebe4329ee2b006fe_6afa92b7a81625b44916ebef_image-1786166529-1.jpeg": "1080 / 1080",
        "6afb4dc85efba1da2c174ee7_6afb4dc7fb3c21103d92a400_bunny-6111d22f.jpeg": "720 / 404",
        "6afb4e31b896804cb6faa722_6afb4e31ca4ac633ae63d3bb_bunny-1bf90c80.jpeg": "1572 / 1080",
        "6b08c55d7d8da9525b71b8ff_6b08c55b5d9760c720b25971_Screenshot-2026-11-26-at-6-47-57-PM.jpeg": "1218 / 918",
        "6b08d4d1ca776430ef71dd64_6b08d4d006f406db2d3b8b4d_Screenshot-2026-11-26-at-7-54-31-PM.jpeg": "1246 / 934",
        "6b08dd25f5f312ca4e7db6c1_6b08dd24e6a81bbdc44a2456_Screenshot-2026-11-26-at-8-29-40-PM.jpeg": "1238 / 930",
        "6afb58676bd8ab34174d731c_6afb58667e22c85cea528021_bunny-f1b17160.jpeg": "1920 / 1080",
        "6afb5925c3818fe73ae14353_6afb592550c9334413403209_bunny-388f161b.jpeg": "1080 / 1920",
        "6afb7706ce105a0823ea31ea_6afb7705e6d85d952d7b89f3_bunny-20a8fef5.jpeg": "1918 / 1080",
        "6afb81bdd1d91d42a75d5ea6_6afb81bcb804b50df96f29df_bunny-859553c8.jpeg": "1040 / 720",
        "6b08dc89f5f312ca4e7d7975_6b08dc88a3cd4aa5bd264877_S326_Personalization_PreGoingOut_Studio_FullFigure_212143-6UR_211702-2Q9_2617-jpg.jpeg": "1500 / 843",
        "6afb7bdfad208d7688100fa2_6afb7bdf8378b1b0b32346d0_bunny-3fe95573.jpeg": "1280 / 720",
        "6afb7c50bc4823ba89b7cd7b_6afb7c4ebb7ca52fb54ee6b2_bunny-3ac0ff07.jpeg": "1920 / 1080",
        "6afb7e9cd24ff16e06ca7cf2_6afb7e991416a91b29e33dce_bunny-765382b8.jpeg": "1920 / 1080",
        "6b08d0f06dfaaf736dccc8da_6b08d0ef3b21fe0f1abb254d_Screenshot-2026-11-26-at-7-36-31-PM.jpeg": "1220 / 920",
        "6afb7cc8de73620514133805_6afb7cc7905d0b01ff9dfee5_bunny-e8fc4733.jpeg": "1920 / 1080",
        "6afb7d1f2b8e977399f02134_6afb7d1e26cd2a26d0a7b84b_bunny-04db5b43.jpeg": "1920 / 1080",
        "6b08c471680eefb6eaaa8918_6b08c470877f67240d3aebab_images-1.jpeg": "545 / 366",
        "6afb7e6a1c1678714a82c2cf_6afb7e6adc6861236a507dd1_bunny-c737bbc1.jpeg": "1920 / 1080",
        "6afb7f4add52b30be236b744_6afb7f49950a2d0f56102e2e_bunny-b7045296.jpeg": "1280 / 720",
        "6afb7f6fc668815a7a03705c_6afb7f6edd52b30be236c2cb_bunny-0ecfbe41.jpeg": "1916 / 1080",
        "6b08c78501e02c7d757dfccb_6b08c78406b8e94dd7160eef_Screenshot-2026-11-26-at-6-57-14-PM.jpeg": "1216 / 916",
        "6afb804b3f84a28de33d300e_6afb7f96f3de6abfdda6973d_bunny-412db05f.jpeg": "1920 / 1080",
        "6afb80bb95584fa264732f62_6afb80b981ac083717e693cc_bunny-a3d36a96.jpeg": "1920 / 1080",
        "6afb8153c668815a7a042718_6afb815383c5b5005a5d464b_bunny-2705d9f0.jpeg": "1920 / 1080",
        "6afb830306260b2ca1657940_6afb83022cb3563e498f6df7_bunny-ff74804f.jpeg": "4096 / 3072",
        "6afb9e06ca2626c3dc7242ed_6afb9d0872d071936571a167_CONSTANTINE-LONG-ISLAND-10-21-28-of-141.jpeg": "796 / 1200",
        "6afb9f80ed5805a9c105c350_6afb9f40c7e12e589aae8c3d_image-1763673552-3.jpeg": "1080 / 1350",
        "6afba07478db6d7965fad651_6afba03372d07193657259b8_1-del_water_gap_final_selects_3-21_1_of_53.jpeg": "960 / 1200",
        "6afba1160297774b77125874_6afba0ce53cc8401a23c9042_260419158390080004.jpeg": "2400 / 1796",
        "6afba7cba06eb65787cc8a1a_6afba74a13f7b90c27cbe134_63348-D1-51-012A-013-JPEG.jpeg": "1500 / 995",
        "6afbacf4638fd27082b4be06_6afbacf37bfbc355857a14ba_bunny-e5685968.jpeg": "1276 / 718",
        "6afbad5e8a5dd4588cf83ede_6afbad5db6fe9eaa842c589f_bunny-78c99f82.jpeg": "720 / 878",
        "6afbadcf6f94d7a902518784_6afbadcf638fd27082b4de88_bunny-18387976.jpeg": "960 / 720",
        "6b08d3f3113d87102444e13e_6b08d3f2a9449d93861cfddc_Screenshot-2026-11-26-at-7-50-41-PM.jpeg": "1822 / 1008",
        "6b08d23fe6a81bbdc449736f_6b08d23eb580b712572edd66_Screenshot-2026-11-26-at-7-42-30-PM.jpeg": "1224 / 910",
        "6afbaef8f23b974089472082_6afbaef7638fd27082b54b7c_bunny-cf81ae3a.jpeg": "1280 / 720",
        "6b08df10a7af5f0e8fd1f71b_6b08dedfbd6fc488fa616c8f_image-1795743308-1.jpeg": "1080 / 786",
        "6b08e134a7af5f0e8fd20bcb_6b08e0b89a7c646175da4732_MetroPost_01_31_08_14.jpeg": "2400 / 1599",
        "6b09ae216491c819edc4b8a5_6b09ae20f5661195f5c29a4e_bunny-a84a9ccc.jpeg": "3840 / 2160",
        "6b09c396a7091b126d822c1a_6b09c272194c52acdace8311_0bellan_0bellan-R3-E046_v4.jpeg": "2400 / 1809",
        "6afa76bf984c942843f4c683_6afa72e275aadfa8891df3c8_1284-Davidor-LArc-de-Davidor-ceramic-and-diamond-bangle-JPG.jpeg": "1284 / 1600",
        "6b0ee09f8e5ef66ae1bd5201_6b0ee09df0eb520b1560623f_vanityfair_olivia-munn-beyond-the-scenes.jpeg": "1920 / 1080",
        "6b0e169028fe60470f1998ed_6b0e161356485690c4870e97_63348_BCE_008_05-copy.jpeg": "2048 / 1358",
        "6afba07478db6d7965fad65d_6afba034724edb4e71f689b4_Screen-Shot-2022-02-07-at-2-45-52-PM.jpeg": "997 / 1000",
        "6afb9f80ed5805a9c105c33c_6afb9f428269bb9096160ee9_image-1767372351-4.jpeg": "1080 / 1440",
        "6b0f0946d3a81cf7df01276f_6b0f094691933d640bfe849c_bunny-8e0fb6b3.jpeg": "1920 / 1080",
        "6b0f11eb22d98bc1a26342ec_6b0f11e844df8c1d11dc2b63_bunny-d0241189.jpeg": "1920 / 1080",
        "6b0e904743262f33fd1c2202_6b0e8fccb07aab7250ff46fe_1.webp": "1500 / 2210",
        "6b0e11ad996ee38b0d17a135_6b0e1132b001740f546b2782_image-1741215483-1-jpg.jpeg": "1079 / 1350"
    };

    const assetAspectCache = new Map(Object.entries(KNOWN_ASSET_ASPECTS));
    try {
        const storedAspects = JSON.parse(sessionStorage.getItem(ASPECT_STORAGE_KEY) || "null");
        if (storedAspects && typeof storedAspects === "object") {
            for (const [k, v] of Object.entries(storedAspects)) {
                if (typeof v === "string" && /^\d+\s*\/\s*\d+$/.test(v)) {
                    assetAspectCache.set(k, v);
                }
            }
        }
    } catch (_) { }

    const getImageAssetKey = (img) => {
        if (!img) return "";
        let rawUrl = img.getAttribute("src") || img.currentSrc || "";
        if (!rawUrl) {
            const srcset = img.getAttribute("srcset") || "";
            rawUrl = srcset.split(",")[0]?.trim().split(/\s+/)[0] || "";
        }
        if (!rawUrl) return "";
        try {
            const parsed = new URL(rawUrl, window.location.origin);
            const seg = parsed.pathname.split("/").filter(Boolean).pop() || "";
            return seg || parsed.pathname;
        } catch (_) {
            return rawUrl.split("?")[0].split("#")[0].split("/").filter(Boolean).pop() || rawUrl;
        }
    };

    const getKnownAssetAspect = (img) => {
        const key = getImageAssetKey(img);
        return key ? (assetAspectCache.get(key) || "") : "";
    };

    const persistAssetAspectsSoon = () => {
        if (aspectPersistTimer) return;
        aspectPersistTimer = setTimeout(() => {
            aspectPersistTimer = null;
            try {
                const entries = Array.from(assetAspectCache.entries());
                const trimmed = entries.length > MAX_CACHED_ASPECTS ? entries.slice(-MAX_CACHED_ASPECTS) : entries;
                sessionStorage.setItem(ASPECT_STORAGE_KEY, JSON.stringify(Object.fromEntries(trimmed)));
            } catch (_) { }
        }, 250);
    };

    const recordAssetAspect = (img, aspect) => {
        const key = getImageAssetKey(img);
        if (!key || !aspect) return "";
        if (assetAspectCache.get(key) !== aspect) {
            assetAspectCache.set(key, aspect);
            persistAssetAspectsSoon();
        }
        return key;
    };

    function initProjects(container) {
        const scope = container || document.querySelector(".projects-section") || document;
        const section = scope.classList?.contains("projects-section") ? scope : scope.querySelector(".projects-section");
        const trackWrapper = scope.querySelector(".projects-track-wrapper");
        const track = scope.querySelector(".projects-track");
        const btnPlus = scope.querySelector(".btn-zoom-in") || document.querySelector(".btn-zoom-in");
        const btnMinus = scope.querySelector(".btn-zoom-out") || document.querySelector(".btn-zoom-out");
        const resetLinks = scope.querySelectorAll(".nav-reset-scale");
        const subFilterList = scope.querySelector(".sub-filter-list") || document.querySelector(".sub-filter-list");

        if (!section || !track || !trackWrapper) return;
        if (scope && scope._isProjectsMounted) return;
        if (section && section._isProjectsMounted) return;

        destroyProjects();

        if (scope) {
            scope._isProjectsMounted = true;
            scope._isMounted = true;
        }
        if (section) {
            section._isProjectsMounted = true;
            section._isMounted = true;
        }
        projectsScope = section || scope;

        projectsAbortController = new AbortController();
        const { signal } = projectsAbortController;

        const BUNNY_STREAM_BASE = "https://vz-ada4eb16-135.b-cdn.net";
        const PREVIEW_FILENAME = "preview_hq.mp4";
        const FALLBACK_PREVIEW_FILES = [PREVIEW_FILENAME, "play_480p.mp4", "play_360p.mp4"];
        const MAX_ACTIVE_DECODERS = 3;
        const MAX_MOBILE_WARM_VIDEOS = 3;
        const prefersReducedMotion = Boolean(
            window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
        );
        const saveDataEnabled = Boolean(navigator.connection && navigator.connection.saveData);
        const shouldAutoplayGalleryVideos = !prefersReducedMotion && !saveDataEnabled;
        const desktopVideoPool = activeDesktopVideoPool;
        const mobileWarmVideoPool = activeMobileVideoPool;

        const getBunnyPreviewUrl = (input) => {
            if (!input) return "";
            const trimmed = input.trim();
            const idMatch = trimmed.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
            const videoId = idMatch ? idMatch[0] : trimmed;
            if (trimmed.startsWith("http") && !idMatch) {
                return trimmed.replace(/play_\d+p\.mp4/i, PREVIEW_FILENAME);
            }
            return `${BUNNY_STREAM_BASE}/${videoId}/${PREVIEW_FILENAME}`;
        };

        const configurePreviewVideo = (video) => {
            if (!video) return;
            video.playsInline = true;
            video.setAttribute("playsinline", "");
            video.setAttribute("webkit-playsinline", "true");
            video.muted = true;
            video.defaultMuted = true;
            video.setAttribute("muted", "");
            video.loop = true;
            video.setAttribute("loop", "");
            video.setAttribute("preload", "none");
            video.setAttribute("controlsList", "nodownload");
            video.setAttribute("disablePictureInPicture", "true");
            video.setAttribute("oncontextmenu", "return false;");
            video.setAttribute("draggable", "false");

            if (!video._hasPreviewErrorHandler) {
                video._hasPreviewErrorHandler = true;
                video.addEventListener("error", () => {
                    if (signal.aborted) return;
                    const currentSrc = video.getAttribute("src") || "";
                    if (!currentSrc) return;
                    const curIdx = FALLBACK_PREVIEW_FILES.findIndex((file) => currentSrc.includes(file));
                    if (curIdx === -1 || curIdx >= FALLBACK_PREVIEW_FILES.length - 1) return;
                    const nextUrl = currentSrc.replace(
                        FALLBACK_PREVIEW_FILES[curIdx],
                        FALLBACK_PREVIEW_FILES[curIdx + 1]
                    );
                    if (video.dataset) video.dataset.resolvedPreviewSrc = nextUrl;
                    const card = video.closest(".project-card");
                    if (card) card._previewSrc = nextUrl;
                    if (video.getAttribute("data-preview-src")) {
                        video.setAttribute("data-preview-src", nextUrl);
                    }
                    const shouldResumeNow = video.classList.contains("mobile-main-video")
                        ? Boolean(
                            mobileMainSwiper &&
                            mobileMainSwiper.slides &&
                            mobileMainSwiper.slides[mobileMainSwiper.activeIndex] === video.closest(".swiper-slide") &&
                            !isThumbTouching &&
                            !isThumbCoasting &&
                            !window.__mgIsTransitioning &&
                            !window.__mgEnteringFromHome
                        )
                        : Boolean(
                            desktopVideoPool.some((p) => p && p.video === video) &&
                            !window.__mgIsTransitioning &&
                            !window.__mgEnteringFromHome &&
                            (shouldAutoplayGalleryVideos ? !isDesktopVideoSyncBlocked() : Boolean(card && card.classList.contains("is-hovered")))
                        );
                    if (!shouldResumeNow) {
                        const dIdx = desktopVideoPool.findIndex((p) => p && p.video === video);
                        if (dIdx !== -1) desktopVideoPool.splice(dIdx, 1);
                        const mIdx = mobileWarmVideoPool.findIndex((p) => p && p.video === video);
                        if (mIdx !== -1) mobileWarmVideoPool.splice(mIdx, 1);
                        reclaimVideoElement(video, card || video.closest(".swiper-slide"));
                        return;
                    }
                    video.setAttribute("src", nextUrl);
                    video.load();
                    const p = video.play();
                    if (p !== undefined) p.catch(() => { });
                }, { signal });
            }
        };

        const reclaimDesktopVideos = () => {
            if (projectsVideoSyncTimer) {
                clearTimeout(projectsVideoSyncTimer);
                projectsVideoSyncTimer = null;
            }
            for (let i = 0; i < desktopVideoPool.length; i++) {
                const entry = desktopVideoPool[i];
                if (entry) reclaimVideoElement(entry.video, entry.card);
            }
            desktopVideoPool.length = 0;
        };

        const reclaimMobileVideos = () => {
            if (projectsMobileVideoTimer) {
                clearTimeout(projectsMobileVideoTimer);
                projectsMobileVideoTimer = null;
            }
            for (let i = 0; i < mobileWarmVideoPool.length; i++) {
                const entry = mobileWarmVideoPool[i];
                if (entry) reclaimVideoElement(entry.video, entry.slide);
            }
            mobileWarmVideoPool.length = 0;
        };

        const registerMobileWarmVideo = (videoEl, slideEl) => {
            const existingIdx = mobileWarmVideoPool.findIndex((item) => item && item.video === videoEl);
            if (existingIdx !== -1) mobileWarmVideoPool.splice(existingIdx, 1);
            mobileWarmVideoPool.push({ video: videoEl, slide: slideEl || videoEl.closest(".swiper-slide") });

            while (mobileWarmVideoPool.length > MAX_MOBILE_WARM_VIDEOS) {
                const oldest = mobileWarmVideoPool.shift();
                if (oldest && oldest.video && oldest.video !== videoEl) {
                    reclaimVideoElement(oldest.video, oldest.slide);
                }
            }
        };

        const TABLET_PORTRAIT_BREAKPOINT = 1024;
        const isMobileLayout = () => window.innerWidth <= TABLET_PORTRAIT_BREAKPOINT;

        const STORAGE_KEY = "mg_projects_card_vh";
        const DEFAULT_VH = 50;
        const MAX_VH = 75;
        const MIN_VH = 15;
        const MIN_DETAIL_THRESHOLD = 18;
        const BASE_MARQUEE_SPEED = 0.55;
        const MARQUEE_DECEL_RATE = 0.16;
        const MARQUEE_ACCEL_RATE = 0.16;
        const MARQUEE_START_DELAY = 1500;
        let isMarqueeDelayed = true;

        const startMarqueeDelay = () => {
            if (projectsMarqueeDelayTimer) clearTimeout(projectsMarqueeDelayTimer);
            isMarqueeDelayed = true;
            projectsMarqueeDelayTimer = setTimeout(() => {
                isMarqueeDelayed = false;
                projectsMarqueeDelayTimer = null;
            }, MARQUEE_START_DELAY);
        };
        const DRAG_LERP_FACTOR = 0.11;
        const WHEEL_SMOOTH_STAGE1 = 0.16;
        const WHEEL_SMOOTH_STAGE2 = 0.09;
        const MIN_LOOP_THRESHOLD = 3;

        const ZOOM_DURATION = 650;
        const HOLD_SPEED_RATE = 0.009;
        const ZOOM_EASING = (t) => 1 - (1 - t) * (1 - t);

        const INITIAL_LEFT_OFFSET_VW = 0;
        const getInitialStartOffset = () => Math.round(window.innerWidth * INITIAL_LEFT_OFFSET_VW);

        const ZOOM_LEVELS = [15, 26.67, 38.33, 50, 62.5, 75];

        const savedVh = parseFloat(sessionStorage.getItem(STORAGE_KEY));
        let currentVh = !isNaN(savedVh) ? Math.max(MIN_VH, Math.min(MAX_VH, savedVh)) : DEFAULT_VH;
        let targetVh = currentVh;
        let zoomStartVh = currentVh;
        let zoomStartTime = 0;
        let isZoomAnimating = false;

        const getDesktopImgSizes = () => {
            const maxCardW = Math.max(420, Math.round(window.innerHeight * (MAX_VH / 100) * 1.45));
            return `(max-width: 1024px) 100vw, ${maxCardW}px`;
        };

        let isRestoreFromDetail = false;
        let restoreSlug = "";
        let restoreUrl = "";
        let restoreNum = "";
        let savedScroll = null;
        let restoreAnchorScreenX = null;
        let restoredFilterParent = "";
        let restoredFilterSub = "";
        try {
            isRestoreFromDetail = sessionStorage.getItem("mg_restore_from_detail") === "true";
            if (!isRestoreFromDetail && (scope?._isFromProjectDetail || window.__mgEnteringFromDetail)) {
                isRestoreFromDetail = true;
            }
            if (isRestoreFromDetail) {
                restoreSlug = (sessionStorage.getItem("mg_restore_project_slug") || "").trim().toLowerCase();
                restoreUrl = (sessionStorage.getItem("mg_restore_project_url") || "").trim().toLowerCase();
                restoreNum = (sessionStorage.getItem("mg_restore_project_num") || "").trim();
                savedScroll = sessionStorage.getItem("mg_projects_saved_scroll");
                const rawScreenX = sessionStorage.getItem("mg_restore_anchor_screen_x");
                if (rawScreenX !== null && rawScreenX !== "" && !isNaN(parseFloat(rawScreenX))) {
                    restoreAnchorScreenX = parseFloat(rawScreenX);
                }
                restoredFilterParent = sessionStorage.getItem("mg_restore_filter_parent") || "";
                restoredFilterSub = sessionStorage.getItem("mg_restore_filter_sub") || "";
            }
        } catch (_) { }

        const clearRestorationState = () => {
            isRestoreFromDetail = false;
            restoreSlug = "";
            restoreUrl = "";
            restoreNum = "";
            savedScroll = null;
            restoreAnchorScreenX = null;
            restoredFilterParent = "";
            restoredFilterSub = "";
            try {
                sessionStorage.removeItem("mg_restore_from_detail");
                sessionStorage.removeItem("mg_projects_saved_scroll");
                sessionStorage.removeItem("mg_restore_anchor_screen_x");
                sessionStorage.removeItem("mg_restore_project_slug");
                sessionStorage.removeItem("mg_restore_project_url");
                sessionStorage.removeItem("mg_restore_project_num");
                sessionStorage.removeItem("mg_restore_filter_parent");
                sessionStorage.removeItem("mg_restore_filter_sub");
            } catch (_) { }
        };

        const formatNum = (str) => {
            const clean = (str || "").trim();
            if (!clean) return "";
            const num = parseInt(clean, 10);
            return !isNaN(num) ? String(num).padStart(2, "0") : clean;
        };

        const normalize = (str) => (str || "").toLowerCase().replace(/[^a-z0-9]/g, "");

        const TYPE_ALIASES = {
            image: "still",
            images: "still",
            still: "still",
            stills: "still",
            motion: "motion",
            all: "all"
        };

        const canonicalizeType = (token) => {
            const norm = normalize(token);
            return TYPE_ALIASES[norm] || norm;
        };

        const parseCardTypes = (rawType) => {
            const normFull = normalize(rawType);
            if (!normFull) return [];
            if (normFull === "both" || normFull === "all") {
                return ["motion", "still"];
            }

            const types = new Set();
            String(rawType || "")
                .split(/[,&+/|]+|\band\b/i)
                .map(canonicalizeType)
                .filter(Boolean)
                .forEach((t) => types.add(t));

            if (normFull.includes("motion")) types.add("motion");
            if (normFull.includes("still") || normFull.includes("image")) types.add("still");

            return Array.from(types);
        };

        const getValidVideo = (card) => {
            const embed = card.querySelector(".project-video-embed");
            if (!embed || embed.classList.contains("w-condition-invisible")) return null;
            const video = embed.querySelector(".project-preview-video");
            const rawVal = video?.getAttribute("data-video-id")?.trim() || "";
            return rawVal ? video : null;
        };

        const cardsByUniqueKey = new Map();
        const masterCardByUniqueKey = new Map();

        const lockNaturalAspect = (img, wrap, callback) => {
            if (!img || !wrap) return;
            const apply = () => {
                if (img.naturalWidth && img.naturalHeight) {
                    const aspect = `${img.naturalWidth} / ${img.naturalHeight}`;
                    const changed = wrap.style.aspectRatio !== aspect;
                    if (changed) {
                        wrap.style.aspectRatio = aspect;
                    }
                    recordAssetAspect(img, aspect);
                    if (callback) callback(aspect, changed);
                }
            };
            if (img.complete && img.naturalWidth) {
                apply();
            } else {
                img.addEventListener("load", apply, { once: true, signal });
            }
        };

        const prepareCard = (card) => {
            card.classList.add("project-card");
            card.setAttribute("draggable", "false");
            const initialLink = card.querySelector(".project-link");
            if (initialLink) initialLink.setAttribute("draggable", "false");
            const numEl = card.querySelector(".project-number-text, .project-num, .project-number");
            if (numEl) numEl.textContent = formatNum(numEl.textContent);

            // Ensure project-texts-wrap & project-texts-inner exist for marquee
            let textsWrap = card.querySelector(".project-texts-wrap");
            if (!textsWrap) {
                const clientEl = card.querySelector(".project-client");
                const subtitleEl = card.querySelector(".project-subtitle");
                if (clientEl) {
                    textsWrap = document.createElement("div");
                    textsWrap.className = "project-texts-wrap";
                    clientEl.parentNode.insertBefore(textsWrap, clientEl);
                    textsWrap.appendChild(clientEl);
                    if (subtitleEl) textsWrap.appendChild(subtitleEl);
                }
            }
            if (textsWrap && !textsWrap.querySelector(".project-texts-inner")) {
                const inner = document.createElement("span");
                inner.className = "project-texts-inner";
                while (textsWrap.firstChild) {
                    inner.appendChild(textsWrap.firstChild);
                }
                textsWrap.appendChild(inner);
            }

            const nestedTags = Array.from(card.querySelectorAll(".card-sub-tag")).map((el) => el.textContent);
            const attrTags = (card.getAttribute("data-subcategories") || "").split(",");
            const combinedTags = [...nestedTags, ...attrTags];

            card.dataset.normalizedSubs = combinedTags
                .map(normalize)
                .filter(Boolean)
                .join("|");

            card.dataset.normalizedTypes = parseCardTypes(card.getAttribute("data-type")).join("|");

            // Strip nested raw CMS subcategory list so it never renders or leaks into layout
            card.querySelectorAll(".card-sub-list, .card-sub-tag").forEach((el) => el.remove());

            const img = card.querySelector(".project-img") || card.querySelector("img");
            const mediaWrap = card.querySelector(".project-media-wrap");
            if (img) {
                img.classList.add("project-img");
                img.setAttribute("draggable", "false");
                img.setAttribute("decoding", "async");
                if (img.hasAttribute("srcset")) {
                    img.setAttribute("sizes", getDesktopImgSizes());
                }
            }
            if (mediaWrap && img) {
                if (img.complete && img.naturalWidth && img.naturalHeight) {
                    const aspect = `${img.naturalWidth} / ${img.naturalHeight}`;
                    mediaWrap.style.aspectRatio = aspect;
                    recordAssetAspect(img, aspect);
                } else {
                    const knownAspect = getKnownAssetAspect(img);
                    if (knownAspect) {
                        mediaWrap.style.aspectRatio = knownAspect;
                    }
                }
            }

            const video = card.querySelector(".project-preview-video") || card.querySelector("video");
            if (video) {
                video.classList.add("project-preview-video");
                const rawVal = video.getAttribute("data-video-id") || video.getAttribute("data-video-src") || video.getAttribute("src") || "";
                if (rawVal.trim()) {
                    video.setAttribute("data-video-id", rawVal.trim());
                }
                video.removeAttribute("src");
                const sourceEl = video.querySelector("source");
                if (sourceEl) sourceEl.remove();
                configurePreviewVideo(video);
            }
        };

        const getCardKey = (el) => {
            const linkHref = (el.querySelector(".project-link")?.getAttribute("href") || "").toLowerCase().trim();
            const slug = linkHref.split("/").filter(Boolean).pop() || "";
            if (slug) return slug;
            const clientText = (el.querySelector(".project-client")?.textContent || "").toLowerCase().trim();
            const numText = el.querySelector(".project-number-text, .project-num, .project-number")?.textContent?.trim() || "";
            const parsed = parseInt(numText, 10);
            const numKey = !isNaN(parsed) ? String(parsed) : numText;
            return `${linkHref}|${numKey}|${clientText}`;
        };

        const getCardSequence = (el) => {
            const numText = el.querySelector(".project-number-text, .project-num, .project-number")?.textContent?.trim() || "";
            const parsed = parseInt(numText, 10);
            return !isNaN(parsed) && parsed > 0 ? parsed : 999999;
        };

        const seenProjectKeys = new Set();

        // Multi-Collection-List support: check if designer added multiple .projects-track-wrapper elements
        const allTrackWrappers = Array.from(scope.querySelectorAll(".projects-track-wrapper"));
        if (allTrackWrappers.length > 1) {
            allTrackWrappers.slice(1).forEach((w) => {
                w.style.display = "none";
            });
        }

        const candidateCards = allTrackWrappers.length > 0
            ? allTrackWrappers.flatMap((w) => {
                const subTrack = w.querySelector(".projects-track, .w-dyn-items") || w;
                return Array.from(subTrack.children);
            })
            : Array.from(track.children);

        const rawCards = candidateCards.filter((el) => {
            if (!el.classList.contains("project-card") && !el.classList.contains("w-dyn-item")) return false;
            if (el.getAttribute("aria-hidden") === "true") return false;
            if (!el.querySelector(".project-link") && !el.querySelector(".project-media-wrap") && !el.querySelector("img")) return false;

            const key = getCardKey(el);
            if (!key || key === "||") return false;
            if (seenProjectKeys.has(key)) return false;
            seenProjectKeys.add(key);
            el.dataset.uniqueKey = key;
            return true;
        });

        rawCards.forEach(prepareCard);

        rawCards.sort((a, b) => getCardSequence(a) - getCardSequence(b));

        const masterCards = rawCards.map((card) => card.cloneNode(true));
        const currentPagePath = window.location.pathname;
        if (cachedPaginationState.path === currentPagePath && cachedPaginationState.cards.length > 0) {
            cachedPaginationState.cards.forEach((card) => {
                prepareCard(card);
                const key = getCardKey(card);
                if (key && !seenProjectKeys.has(key)) {
                    seenProjectKeys.add(key);
                    card.dataset.uniqueKey = key;
                    masterCards.push(card.cloneNode(true));
                }
            });
            masterCards.sort((a, b) => getCardSequence(a) - getCardSequence(b));
        } else if (cachedPaginationState.path !== currentPagePath) {
            cachedPaginationState.path = currentPagePath;
            cachedPaginationState.complete = false;
            cachedPaginationState.cards = [];
        }
        masterCards.forEach((card) => {
            if (card.dataset.uniqueKey) {
                masterCardByUniqueKey.set(card.dataset.uniqueKey, card);
            }
        });
        let activeFilteredCount = masterCards.length;
        let isDesktopInfinite = activeFilteredCount > MIN_LOOP_THRESHOLD;
        let isGalleryRevealed = false;
        let userHasInteractedDesktop = false;
        let hasMarqueeMoved = false;

        const updateZoomUI = (vh) => {
            (track || section).style.setProperty("--card-height", `${vh.toFixed(2)}vh`);
            section.classList.toggle("is-min-size", vh <= MIN_DETAIL_THRESHOLD);
            if (btnPlus) btnPlus.classList.toggle("is-disabled", vh >= MAX_VH - 0.2);
            if (btnMinus) btnMinus.classList.toggle("is-disabled", vh <= MIN_VH + 0.2);
        };

        updateZoomUI(currentVh);

        resetLinks.forEach((link) => {
            link.addEventListener("click", () => {
                sessionStorage.removeItem(STORAGE_KEY);
                zoomStartVh = currentVh;
                targetVh = DEFAULT_VH;
                zoomStartTime = performance.now();
                isZoomAnimating = true;
            }, { signal });
        });

        let holdDirection = 0;
        let holdStartTime = 0;
        let holdInitialVh = currentVh;
        let isHolding = false;

        const triggerSteppedZoom = (dir) => {
            if (isMobileLayout()) return;
            if (dir > 0) {
                const next = ZOOM_LEVELS.find((lvl) => lvl > targetVh + 0.3);
                targetVh = next !== undefined ? next : MAX_VH;
            } else {
                const prev = [...ZOOM_LEVELS].reverse().find((lvl) => lvl < targetVh - 0.3);
                targetVh = prev !== undefined ? prev : MIN_VH;
            }

            zoomStartVh = currentVh;
            zoomStartTime = performance.now();
            isZoomAnimating = true;
            sessionStorage.setItem(STORAGE_KEY, targetVh.toFixed(2));
        };

        const bindZoomButton = (btn, dir) => {
            if (!btn) return;
            const startHold = (e) => {
                if (isMobileLayout()) return;
                e.preventDefault();
                try { btn.setPointerCapture?.(e.pointerId); } catch (_) { }
                holdDirection = dir;
                holdStartTime = performance.now();
                holdInitialVh = targetVh;
                isHolding = false;
            };

            const endHold = (e) => {
                if (holdDirection !== dir) return;
                try {
                    if (e && e.pointerId !== undefined && btn.hasPointerCapture?.(e.pointerId)) {
                        btn.releasePointerCapture(e.pointerId);
                    }
                } catch (_) { }
                const wasHolding = isHolding;
                holdDirection = 0;
                isHolding = false;

                if (!wasHolding || Math.abs(targetVh - holdInitialVh) < 1.5) {
                    targetVh = holdInitialVh;
                    triggerSteppedZoom(dir);
                } else {
                    try { sessionStorage.setItem(STORAGE_KEY, targetVh.toFixed(2)); } catch (_) { }
                    updateZoomUI(targetVh);
                    measureDesktopMetrics({ preserveAnchor: true });
                    if (hoveredCardIndex !== -1 && trackCards[hoveredCardIndex]) {
                        startHeaderMarquee(trackCards[hoveredCardIndex]);
                    }
                    scheduleDesktopVideoSync(40);
                }
            };

            btn.addEventListener("pointerdown", startHold, { signal });
            btn.addEventListener("pointerup", endHold, { signal });
            window.addEventListener("pointerup", endHold, { signal });
            window.addEventListener("pointercancel", endHold, { signal });
        };

        bindZoomButton(btnPlus, 1);
        bindZoomButton(btnMinus, -1);

        let currentMarqueeSpeed = BASE_MARQUEE_SPEED;
        let isTrackHovered = false;
        let isDragging = false;
        let isWheelActive = false;
        let isWheelCoasting = false;
        let dragMovedDist = 0;
        let startPointerX = 0;
        let lastPointerX = 0;

        let scrollPos = 0;
        let targetPos = 0;
        let rawTargetPos = 0;
        let singleSetWidth = 0;
        let minBoundedScroll = 0;
        let maxBoundedScroll = 0;
        let currentSetCount = 1;
        let trackCards = [];
        let cachedCardMetrics = [];
        let hoveredCardIndex = -1;
        let initialFirstCardIndex = -1;
        let lastFrameTime = performance.now();
        let renderedTrackPos = null;
        let lastPreloadScrollPos = -999999;
        let lastVideoSyncScrollPos = -999999;
        let lastVideoSyncTime = 0;
        let needsPostCoastVideoSync = false;
        let isCoveringRebuildScheduled = false;
        let cachedTrackGap = null;
        let mountedStart = -1;
        let mountedEnd = -1;
        let mountedMinLeft = 0;
        let mountedMaxRight = 0;
        let trackOriginX = 0;
        const mountedCardsSet = new Set();

        const preloadedUniqueKeys = new Set();
        const inFlightPreloadKeys = new Set();

        const parseAspectRatioNum = (aspectStr) => {
            if (!aspectStr) return 16 / 9;
            const parts = String(aspectStr).split("/");
            if (parts.length !== 2) return 16 / 9;
            const w = parseFloat(parts[0]);
            const h = parseFloat(parts[1]);
            return w > 0 && h > 0 ? (w / h) : (16 / 9);
        };

        const getTrackGap = () => {
            if (cachedTrackGap !== null) return cachedTrackGap;
            try {
                const cs = window.getComputedStyle(track);
                const parsed = parseFloat(cs.columnGap || cs.gap);
                cachedTrackGap = Number.isFinite(parsed) && parsed >= 0 ? parsed : 4;
            } catch (_) {
                cachedTrackGap = 4;
            }
            return cachedTrackGap;
        };

        const isInitialScrollLocked = () => {
            return !userHasInteractedDesktop && !hasMarqueeMoved && !isRestoreFromDetail;
        };

        const isTrackCoastingOrMoving = () => {
            return Boolean(
                isWheelActive ||
                isWheelCoasting ||
                isDragging ||
                isZoomAnimating ||
                isHolding
            );
        };

        const findMetricRange = (minX, maxX) => {
            const len = cachedCardMetrics.length;
            if (!len) return [-1, -1];
            let lo = 0;
            let hi = len - 1;
            let startIdx = len - 1;
            while (lo <= hi) {
                const mid = (lo + hi) >> 1;
                const m = cachedCardMetrics[mid];
                if (m.left + m.width >= minX) {
                    startIdx = mid;
                    hi = mid - 1;
                } else {
                    lo = mid + 1;
                }
            }
            lo = startIdx;
            hi = len - 1;
            let endIdx = startIdx;
            while (lo <= hi) {
                const mid = (lo + hi) >> 1;
                const m = cachedCardMetrics[mid];
                if (m.left <= maxX) {
                    endIdx = mid;
                    lo = mid + 1;
                } else {
                    hi = mid - 1;
                }
            }
            return [startIdx, Math.max(startIdx, endIdx)];
        };

        const checkMountedCardOverflow = (cards) => {
            const isMinSize = Boolean(section && section.classList.contains("is-min-size"));
            const checkKey = `${currentVh}_${Math.round(window.innerHeight || 0)}_${isMinSize ? 1 : 0}`;
            const reads = [];
            for (let i = 0; i < cards.length; i++) {
                const card = cards[i];
                if (!card || !card.isConnected || card._overflowCheckedVh === checkKey) continue;
                let refs = card._cachedRefs;
                if (!refs) {
                    const textsWrap = card.querySelector(".project-texts-wrap");
                    refs = {
                        textsWrap,
                        inner: textsWrap ? textsWrap.querySelector(".project-texts-inner") : null,
                        client: textsWrap ? textsWrap.querySelector(".project-client") : null
                    };
                    card._cachedRefs = refs;
                }
                const targetEl = isMinSize ? refs.client : (refs.inner || refs.client);
                if (!refs.textsWrap || !targetEl) continue;
                reads.push({ card, textsWrap: refs.textsWrap, targetEl });
            }
            if (!reads.length) return;
            const updates = [];
            for (let i = 0; i < reads.length; i++) {
                const r = reads[i];
                const containerWidth = r.textsWrap.clientWidth;
                if (containerWidth <= 0) continue;
                const textWidth = Math.ceil(r.targetEl.scrollWidth || r.targetEl.getBoundingClientRect().width);
                const shouldOverflow = textWidth > containerWidth + 1 || textWidth >= containerWidth - 6;
                r.card._overflowCheckedVh = checkKey;
                if (r.card._isOverflowing !== shouldOverflow) {
                    r.card._isOverflowing = shouldOverflow;
                    updates.push({ textsWrap: r.textsWrap, shouldOverflow });
                }
            }
            for (let i = 0; i < updates.length; i++) {
                const u = updates[i];
                u.textsWrap.classList.toggle("is-overflowing", u.shouldOverflow);
            }
        };

        const scheduleOverflowCheck = () => {
            if (projectsOverflowTimer) return;
            projectsOverflowTimer = setTimeout(() => {
                projectsOverflowTimer = null;
                if (!projectsScope || isMobileLayout()) return;
                if (isTrackCoastingOrMoving()) {
                    scheduleOverflowCheck();
                    return;
                }
                checkMountedCardOverflow(Array.from(mountedCardsSet));
            }, 80);
        };

        const syncMountedWindow = (force = false, skipOverflowCheck = false) => {
            if (isMobileLayout() || !trackCards.length || cachedCardMetrics.length !== trackCards.length) return;
            const viewportW = window.innerWidth || document.documentElement.clientWidth || 1440;
            const hyst = Math.max(500, viewportW * 0.65);

            if (
                !force &&
                mountedStart !== -1 &&
                (mountedStart === 0 || scrollPos - mountedMinLeft >= hyst) &&
                (mountedEnd === trackCards.length - 1 || mountedMaxRight - (scrollPos + viewportW) >= hyst)
            ) {
                return;
            }

            // Avoid mutating DOM during the final deceleration tail when viewport already has generous coverage
            if (
                !force &&
                isWheelCoasting &&
                mountedStart !== -1 &&
                Math.abs(targetPos - scrollPos) < 260 &&
                (mountedStart === 0 || scrollPos - mountedMinLeft >= 320) &&
                (mountedEnd === trackCards.length - 1 || mountedMaxRight - (scrollPos + viewportW) >= 320)
            ) {
                return;
            }

            const buffer = Math.max(1400, viewportW * 2.0);
            const [winStart, winEnd] = findMetricRange(scrollPos - buffer, scrollPos + viewportW + buffer);
            if (winStart === -1) return;

            const desiredOrigin = Math.floor(cachedCardMetrics[winStart].left / 16384) * 16384;
            const originChanged = desiredOrigin !== trackOriginX;
            trackOriginX = desiredOrigin;

            const canStepIncrementally =
                !force &&
                !originChanged &&
                mountedStart !== -1 &&
                winStart <= mountedEnd &&
                winEnd >= mountedStart;

            if (canStepIncrementally) {
                for (let i = mountedStart; i < winStart; i++) {
                    const card = trackCards[i];
                    if (card && mountedCardsSet.has(card)) {
                        mountedCardsSet.delete(card);
                        if (card._previewVideo) {
                            const poolIdx = desktopVideoPool.findIndex((p) => p && p.video === card._previewVideo);
                            if (poolIdx !== -1) desktopVideoPool.splice(poolIdx, 1);
                            reclaimVideoElement(card._previewVideo, card);
                        }
                        if (card.classList.contains("is-hovered") || hoveredCardIndex === i) {
                            card.classList.remove("is-hovered");
                            stopHeaderMarquee(card);
                            if (hoveredCardIndex === i) {
                                hoveredCardIndex = -1;
                                track.classList.remove("is-hovering-card");
                            }
                        }
                        if (card.parentNode === track) card.remove();
                    }
                }
                for (let i = mountedEnd; i > winEnd; i--) {
                    const card = trackCards[i];
                    if (card && mountedCardsSet.has(card)) {
                        mountedCardsSet.delete(card);
                        if (card._previewVideo) {
                            const poolIdx = desktopVideoPool.findIndex((p) => p && p.video === card._previewVideo);
                            if (poolIdx !== -1) desktopVideoPool.splice(poolIdx, 1);
                            reclaimVideoElement(card._previewVideo, card);
                        }
                        if (card.classList.contains("is-hovered") || hoveredCardIndex === i) {
                            card.classList.remove("is-hovered");
                            stopHeaderMarquee(card);
                            if (hoveredCardIndex === i) {
                                hoveredCardIndex = -1;
                                track.classList.remove("is-hovering-card");
                            }
                        }
                        if (card.parentNode === track) card.remove();
                    }
                }

                const frag = document.createDocumentFragment();
                let hasNewNodes = false;
                const mountIdx = (i) => {
                    const card = trackCards[i];
                    const m = cachedCardMetrics[i];
                    if (!card || !m) return;
                    const transformStr = `translate3d(${(m.left - trackOriginX).toFixed(2)}px, 0, 0)`;
                    const widthStr = `${m.width.toFixed(2)}px`;
                    if (card._appliedLeft !== transformStr) {
                        card._appliedLeft = transformStr;
                        card.style.transform = transformStr;
                    }
                    if (card._appliedWidth !== widthStr) {
                        card._appliedWidth = widthStr;
                        card.style.width = widthStr;
                    }
                    if (!mountedCardsSet.has(card)) {
                        mountedCardsSet.add(card);
                        const img = card._cachedImg || card.querySelector(".project-img") || card.querySelector("img");
                        if (img) {
                            card._cachedImg = img;
                            if (img.getAttribute("loading") !== "eager") {
                                img.setAttribute("loading", "eager");
                            }
                        }
                        frag.appendChild(card);
                        hasNewNodes = true;
                    }
                };
                for (let i = winStart; i < mountedStart; i++) mountIdx(i);
                for (let i = mountedEnd + 1; i <= winEnd; i++) mountIdx(i);
                if (hasNewNodes) {
                    track.appendChild(frag);
                    if (!skipOverflowCheck) scheduleOverflowCheck();
                }

                mountedStart = winStart;
                mountedEnd = winEnd;
                mountedMinLeft = cachedCardMetrics[winStart].left;
                mountedMaxRight = cachedCardMetrics[winEnd].left + cachedCardMetrics[winEnd].width;
                return;
            }

            const desired = new Set();
            for (let i = winStart; i <= winEnd; i++) {
                desired.add(trackCards[i]);
            }

            // 1. Detach cards outside window
            mountedCardsSet.forEach((card) => {
                if (!desired.has(card)) {
                    mountedCardsSet.delete(card);
                    if (card._previewVideo) {
                        const poolIdx = desktopVideoPool.findIndex((p) => p && p.video === card._previewVideo);
                        if (poolIdx !== -1) desktopVideoPool.splice(poolIdx, 1);
                        reclaimVideoElement(card._previewVideo, card);
                    }
                    if (card.classList.contains("is-hovered") || (hoveredCardIndex !== -1 && trackCards[hoveredCardIndex] === card)) {
                        card.classList.remove("is-hovered");
                        stopHeaderMarquee(card);
                        if (hoveredCardIndex !== -1 && trackCards[hoveredCardIndex] === card) {
                            hoveredCardIndex = -1;
                            track.classList.remove("is-hovering-card");
                        }
                    }
                    if (card.parentNode === track) {
                        card.remove();
                    }
                }
            });

            // 2. Mount / update positions for cards inside window
            const frag = document.createDocumentFragment();
            let hasNewNodes = false;
            for (let i = winStart; i <= winEnd; i++) {
                const card = trackCards[i];
                const m = cachedCardMetrics[i];
                if (!card || !m) continue;
                const relLeft = m.left - trackOriginX;
                const transformStr = `translate3d(${relLeft.toFixed(2)}px, 0, 0)`;
                const widthStr = `${m.width.toFixed(2)}px`;
                if (card._appliedLeft !== transformStr) {
                    card._appliedLeft = transformStr;
                    card.style.transform = transformStr;
                }
                if (card._appliedWidth !== widthStr) {
                    card._appliedWidth = widthStr;
                    card.style.width = widthStr;
                }
                if (!mountedCardsSet.has(card)) {
                    mountedCardsSet.add(card);
                    const img = card._cachedImg || card.querySelector(".project-img") || card.querySelector("img");
                    if (img) {
                        card._cachedImg = img;
                        if (img.getAttribute("loading") !== "eager") {
                            img.setAttribute("loading", "eager");
                        }
                    }
                    frag.appendChild(card);
                    hasNewNodes = true;
                }
            }
            if (hasNewNodes) {
                track.appendChild(frag);
            }

            mountedStart = winStart;
            mountedEnd = winEnd;
            mountedMinLeft = cachedCardMetrics[winStart].left;
            mountedMaxRight = cachedCardMetrics[winEnd].left + cachedCardMetrics[winEnd].width;

            if (!skipOverflowCheck) {
                if (force && !isTrackCoastingOrMoving()) {
                    checkMountedCardOverflow(Array.from(mountedCardsSet));
                } else if (hasNewNodes) {
                    scheduleOverflowCheck();
                }
            }
        };

        const syncTrackTransform = () => {
            syncMountedWindow(false, false);
            track._currentScrollPos = scrollPos;
            track.style.transform = `translate3d(${(trackOriginX - scrollPos).toFixed(2)}px, 0, 0)`;
            renderedTrackPos = scrollPos;
        };

        const getInitialScrollPos = () => {
            if (isDesktopInfinite) {
                const firstIdx = initialFirstCardIndex >= 0 && initialFirstCardIndex < cachedCardMetrics.length
                    ? initialFirstCardIndex
                    : activeFilteredCount;
                const firstLeft = cachedCardMetrics[firstIdx]?.left;
                const targetLeft = typeof firstLeft === "number" ? firstLeft : singleSetWidth;
                return Math.max(0, targetLeft - getInitialStartOffset());
            }
            return 0;
        };

        const normalizeScrollIntoLoop = (pos) => {
            if (!isDesktopInfinite || singleSetWidth <= 0) {
                return Math.max(minBoundedScroll, Math.min(maxBoundedScroll, pos));
            }
            const loopStart = cachedCardMetrics[0]?.left || 0;
            const maxLoop = loopStart + singleSetWidth * 2;
            let p = pos;
            while (p >= maxLoop) p -= singleSetWidth;
            while (p < loopStart) p += singleSetWidth;
            return p;
        };

        const getRestoredScrollPos = () => {
            if (!isRestoreFromDetail) return null;

            if (restoreSlug || restoreUrl || restoreNum) {
                const matchIdx = trackCards.findIndex((card) => {
                    const link = (card.querySelector(".project-link")?.getAttribute("href") || "").toLowerCase();
                    const cardSlug = link.split("/").filter(Boolean).pop() || "";
                    const numText = card.querySelector(".project-number-text, .project-num, .project-number")?.textContent?.trim() || "";
                    return (
                        (restoreSlug && (cardSlug === restoreSlug || link.includes(restoreSlug))) ||
                        (restoreUrl && (link.includes(restoreUrl) || restoreUrl.includes(link))) ||
                        (restoreNum && parseInt(numText, 10) === parseInt(restoreNum, 10))
                    );
                });
                if (matchIdx !== -1) {
                    const targetIdx = isDesktopInfinite && activeFilteredCount > 0
                        ? activeFilteredCount + (matchIdx % activeFilteredCount)
                        : matchIdx;
                    const m = cachedCardMetrics[targetIdx];
                    if (m) {
                        if (restoreAnchorScreenX !== null) {
                            return normalizeScrollIntoLoop(m.left - restoreAnchorScreenX);
                        }
                        return normalizeScrollIntoLoop(m.left + m.width / 2 - window.innerWidth / 2);
                    }
                } else {
                    return null;
                }
            }

            if (savedScroll !== null && !isNaN(parseFloat(savedScroll))) {
                return normalizeScrollIntoLoop(parseFloat(savedScroll));
            }

            return null;
        };

        const getFirstVisibleCardAnchor = () => {
            if (cachedCardMetrics.length !== trackCards.length || trackCards.length === 0) return null;
            let anchorIdx = -1;
            for (let i = 0; i < cachedCardMetrics.length; i++) {
                const m = cachedCardMetrics[i];
                if (m && m.left + m.width > scrollPos + 1) {
                    anchorIdx = i;
                    break;
                }
            }
            if (anchorIdx === -1) anchorIdx = cachedCardMetrics.length - 1;
            const m = cachedCardMetrics[anchorIdx];
            const card = trackCards[anchorIdx];
            if (!m || !card) return null;
            const offsetPx = scrollPos - m.left;
            return {
                card,
                uniqueKey: card.dataset.uniqueKey || "",
                setIndex: Number(card.dataset.setIndex ?? -1),
                offsetPx,
                frac: m.width > 0 ? offsetPx / m.width : 0,
                oldWidth: m.width,
                targetDelta: targetPos - scrollPos,
                rawDelta: rawTargetPos - scrollPos
            };
        };

        const resolveAnchorIndex = (anchor) => {
            if (!anchor) return -1;
            if (anchor.card) {
                const trackedIdx = Number(anchor.card.dataset.trackIdx);
                if (!isNaN(trackedIdx) && trackCards[trackedIdx] === anchor.card) {
                    return trackedIdx;
                }
                const directIdx = trackCards.indexOf(anchor.card);
                if (directIdx !== -1) return directIdx;
            }
            if (anchor.uniqueKey) {
                const sameSetIdx = trackCards.findIndex((c) =>
                    c.dataset.uniqueKey === anchor.uniqueKey && Number(c.dataset.setIndex ?? -1) === anchor.setIndex
                );
                if (sameSetIdx !== -1) return sameSetIdx;
                const anyIdx = trackCards.findIndex((c) => c.dataset.uniqueKey === anchor.uniqueKey);
                if (anyIdx !== -1) return anyIdx;
            }
            return -1;
        };

        const measureDesktopMetrics = (options = {}) => {
            if (isMobileLayout()) {
                singleSetWidth = 0;
                cachedCardMetrics = [];
                return;
            }
            const total = trackCards.length;
            if (total === 0 || activeFilteredCount === 0) {
                singleSetWidth = 0;
                minBoundedScroll = 0;
                maxBoundedScroll = 0;
                cachedCardMetrics = [];
                return;
            }

            const {
                preserveAnchor = true,
                forceInitialReset = false,
                customAnchor = null,
                skipOverflowCheck = false
            } = options;

            const shouldCaptureAnchor = !forceInitialReset &&
                preserveAnchor &&
                !isInitialScrollLocked() &&
                (isGalleryRevealed || userHasInteractedDesktop || hasMarqueeMoved);
            const anchor = shouldCaptureAnchor ? (customAnchor || getFirstVisibleCardAnchor()) : null;

            const prevSetWidth = singleSetWidth;
            cachedCardMetrics = new Array(total);
            const cardH = Math.max(40, (window.innerHeight || document.documentElement.clientHeight || 900) * (currentVh / 100));
            const minCardW = cardH * (9 / 16);
            const gap = getTrackGap();
            let runningLeft = 0;

            for (let i = 0; i < total; i++) {
                const card = trackCards[i];
                const ratio = card._aspectRatioNum || (16 / 9);
                const width = Math.max(minCardW, cardH * ratio);
                cachedCardMetrics[i] = {
                    left: runningLeft,
                    width,
                    baseHeaderWidth: width,
                    fullHeaderWidth: width
                };
                runningLeft += width + gap;

                const idxStr = String(i);
                if (card.dataset.trackIdx !== idxStr) {
                    card.dataset.trackIdx = idxStr;
                }
            }

            initialFirstCardIndex = isDesktopInfinite && total > activeFilteredCount ? activeFilteredCount : 0;
            currentSetCount = isDesktopInfinite && activeFilteredCount > 0
                ? Math.floor(total / activeFilteredCount)
                : 1;

            if (isDesktopInfinite && total > activeFilteredCount) {
                singleSetWidth = cachedCardMetrics[activeFilteredCount].left - cachedCardMetrics[0].left;
                minBoundedScroll = 0;
                maxBoundedScroll = 0;

                if (forceInitialReset || !isGalleryRevealed) {
                    const restored = getRestoredScrollPos();
                    const initPos = restored !== null ? restored : getInitialScrollPos();
                    scrollPos = initPos;
                    targetPos = initPos;
                    rawTargetPos = initPos;
                    if (restored !== null) userHasInteractedDesktop = true;
                } else if (isInitialScrollLocked()) {
                    const initPos = getInitialScrollPos();
                    scrollPos = initPos;
                    targetPos = initPos;
                    rawTargetPos = initPos;
                } else if (anchor) {
                    const newAnchorIdx = resolveAnchorIndex(anchor);
                    if (newAnchorIdx !== -1 && cachedCardMetrics[newAnchorIdx]) {
                        const m = cachedCardMetrics[newAnchorIdx];
                        const anchorResized = Math.abs(m.width - anchor.oldWidth) > 0.5;
                        const anchoredPos = anchorResized
                            ? (m.left + anchor.frac * m.width)
                            : (m.left + anchor.offsetPx);
                        let nextScroll = anchoredPos;
                        let nextTarget = anchoredPos + anchor.targetDelta;
                        let nextRaw = anchoredPos + anchor.rawDelta;

                        if (singleSetWidth > 0) {
                            const loopStart = cachedCardMetrics[0]?.left || 0;
                            const maxLoop = loopStart + singleSetWidth * 2;
                            while (nextScroll >= maxLoop) {
                                nextScroll -= singleSetWidth;
                                nextTarget -= singleSetWidth;
                                nextRaw -= singleSetWidth;
                            }
                            while (nextScroll <= loopStart) {
                                nextScroll += singleSetWidth;
                                nextTarget += singleSetWidth;
                                nextRaw += singleSetWidth;
                            }
                        }
                        scrollPos = nextScroll;
                        targetPos = nextTarget;
                        rawTargetPos = nextRaw;
                    }
                } else if (prevSetWidth === 0 && singleSetWidth > 0) {
                    const restored = getRestoredScrollPos();
                    const initPos = restored !== null ? restored : getInitialScrollPos();
                    scrollPos = initPos;
                    targetPos = initPos;
                    rawTargetPos = initPos;
                    if (restored !== null) userHasInteractedDesktop = true;
                }

                if (
                    !isZoomAnimating &&
                    holdDirection === 0 &&
                    isGalleryRevealed &&
                    singleSetWidth > 0 &&
                    currentSetCount < 16 &&
                    (currentSetCount - 2) * singleSetWidth < window.innerWidth + 120 &&
                    !isCoveringRebuildScheduled
                ) {
                    isCoveringRebuildScheduled = true;
                    requestAnimationFrame(() => {
                        isCoveringRebuildScheduled = false;
                        if (!isMobileLayout() && currentFiltered.length > MIN_LOOP_THRESHOLD) {
                            buildDesktopLoop(currentFiltered, { preserveAnchor: true });
                        }
                    });
                }
            } else {
                singleSetWidth = 0;
                const firstLeft = cachedCardMetrics[0]?.left || 0;
                const lastMetric = cachedCardMetrics[total - 1];
                const totalWidth = lastMetric ? (lastMetric.left + lastMetric.width - firstLeft) : 0;
                minBoundedScroll = firstLeft;
                maxBoundedScroll = totalWidth > window.innerWidth
                    ? Math.max(minBoundedScroll, firstLeft + totalWidth - window.innerWidth + 24)
                    : minBoundedScroll;

                if (forceInitialReset || !isGalleryRevealed) {
                    const restored = getRestoredScrollPos();
                    const initPos = restored !== null ? restored : minBoundedScroll;
                    scrollPos = initPos;
                    targetPos = initPos;
                    rawTargetPos = initPos;
                    if (restored !== null) userHasInteractedDesktop = true;
                } else if (anchor) {
                    const newAnchorIdx = resolveAnchorIndex(anchor);
                    if (newAnchorIdx !== -1 && cachedCardMetrics[newAnchorIdx]) {
                        const m = cachedCardMetrics[newAnchorIdx];
                        const anchorResized = Math.abs(m.width - anchor.oldWidth) > 0.5;
                        const anchoredPos = anchorResized
                            ? (m.left + anchor.frac * m.width)
                            : (m.left + anchor.offsetPx);
                        scrollPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, anchoredPos));
                        targetPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, scrollPos + anchor.targetDelta));
                        rawTargetPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, scrollPos + anchor.rawDelta));
                    }
                } else {
                    scrollPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, scrollPos));
                    targetPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, targetPos));
                    rawTargetPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, rawTargetPos));
                }
            }

            if (isInitialScrollLocked() && isDesktopInfinite) {
                track.classList.add("is-at-start");
            }
            syncMountedWindow(true, skipOverflowCheck);
            syncTrackTransform();
        };

        // Collision occlusion is deprecated since headers now ping-pong marquee within card width
        const checkHeaderCollisions = () => { };

        const VIDEO_AUTOPLAY_DELAY_MS = 750;
        const MOBILE_VIDEO_DELAY_MS = 160;
        const DESKTOP_VIDEO_BUFFER_PX = 150;
        const DESKTOP_SCROLL_SYNC_INTERVAL_MS = 120;

        const scheduleDesktopVideoSync = (delayMs = 80) => {
            if (!shouldAutoplayGalleryVideos || signal.aborted) return;
            if (projectsVideoSyncTimer) {
                clearTimeout(projectsVideoSyncTimer);
                projectsVideoSyncTimer = null;
            }
            if (delayMs <= 0) {
                manageDesktopVideos();
                return;
            }
            projectsVideoSyncTimer = setTimeout(() => {
                projectsVideoSyncTimer = null;
                if (signal.aborted) return;
                manageDesktopVideos();
            }, delayMs);
        };

        const isDesktopVideoSyncBlocked = () => {
            return Boolean(
                isMobileLayout() ||
                !isGalleryRevealed ||
                window.__mgIsTransitioning ||
                window.__mgEnteringFromHome ||
                (section && section.classList.contains("is-marquee-paused")) ||
                isZoomAnimating ||
                isHolding
            );
        };

        const registerDesktopHoverVideo = (card, video) => {
            const existingIdx = desktopVideoPool.findIndex((item) => item && item.video === video);
            if (existingIdx !== -1) desktopVideoPool.splice(existingIdx, 1);
            desktopVideoPool.push({ card, video, videoSrc: card._previewSrc || "" });

            while (desktopVideoPool.length > MAX_ACTIVE_DECODERS) {
                const oldest = desktopVideoPool.shift();
                if (oldest && oldest.video && oldest.video !== video) {
                    reclaimVideoElement(oldest.video, oldest.card);
                }
            }
        };

        const manageDesktopVideos = () => {
            if (!shouldAutoplayGalleryVideos) return;
            if (isDesktopVideoSyncBlocked()) return;
            if (!trackCards.length || !cachedCardMetrics.length) return;
            lastVideoSyncTime = performance.now();

            const viewportW = window.innerWidth || document.documentElement.clientWidth || 1440;
            const viewportCenter = viewportW * 0.5;
            const screenLeftBound = -DESKTOP_VIDEO_BUFFER_PX;
            const screenRightBound = viewportW + DESKTOP_VIDEO_BUFFER_PX;

            const candidates = [];
            mountedCardsSet.forEach((card) => {
                if (!card || !card._previewVideo || !card._previewSrc) return;
                const i = Number(card.dataset.trackIdx);
                const m = !isNaN(i) ? cachedCardMetrics[i] : null;
                if (!m) return;

                const screenLeft = m.left - scrollPos;
                const screenRight = screenLeft + m.width;
                if (screenRight > screenLeftBound && screenLeft < screenRightBound) {
                    const cardCenter = screenLeft + m.width * 0.5;
                    const distFromCenter = (i === hoveredCardIndex)
                        ? -1
                        : Math.abs(cardCenter - viewportCenter);
                    candidates.push({
                        idx: i,
                        card,
                        video: card._previewVideo,
                        videoSrc: card._previewSrc,
                        distFromCenter
                    });
                }
            });

            if (candidates.length > 1) {
                candidates.sort((a, b) => a.distFromCenter - b.distFromCenter);
            }
            const selected = candidates.slice(0, MAX_ACTIVE_DECODERS);
            const desiredVideos = new Set(selected.map((c) => c.video));

            // 1. Pause videos that scrolled out of view or outside top-4 without stripping src (retains currentTime)
            for (let i = 0; i < desktopVideoPool.length; i++) {
                const entry = desktopVideoPool[i];
                if (!entry || !entry.video) continue;
                if (!desiredVideos.has(entry.video)) {
                    if (!entry.video.paused) {
                        try { entry.video.pause(); } catch (_) { }
                    }
                    if (entry.card) {
                        entry.card.classList.remove("is-video-playing");
                    }
                }
            }

            // 2. Stagger mounting: mount at most 1 new unmounted video per tick so Safari never chokes on 4 simultaneous video.load() calls
            let unmountedToMount = null;
            let remainingUnmounted = 0;
            for (let i = 0; i < selected.length; i++) {
                const item = selected[i];
                const isMounted = desktopVideoPool.some((p) => p && p.video === item.video);
                const needsLoad = !isMounted || item.video.getAttribute("src") !== item.videoSrc;
                if (needsLoad) {
                    if (!unmountedToMount) {
                        unmountedToMount = item;
                    } else {
                        remainingUnmounted += 1;
                    }
                }
            }

            // Evict at most what is needed for the 1 newly mounted video
            if (unmountedToMount && !desktopVideoPool.some((p) => p && p.video === unmountedToMount.video)) {
                while (desktopVideoPool.length >= MAX_ACTIVE_DECODERS) {
                    let evictIdx = -1;
                    let maxDist = -1;
                    for (let i = 0; i < desktopVideoPool.length; i++) {
                        const entry = desktopVideoPool[i];
                        if (!entry || desiredVideos.has(entry.video)) continue;
                        const liveIdx = Number(entry.card?.dataset?.trackIdx);
                        const m = !isNaN(liveIdx) ? cachedCardMetrics[liveIdx] : null;
                        const dist = m
                            ? Math.abs((m.left - scrollPos + m.width * 0.5) - viewportCenter)
                            : Infinity;
                        if (dist >= maxDist) {
                            maxDist = dist;
                            evictIdx = i;
                        }
                    }
                    if (evictIdx === -1) break;
                    const evicted = desktopVideoPool.splice(evictIdx, 1)[0];
                    if (evicted) {
                        reclaimVideoElement(evicted.video, evicted.card);
                    }
                }
            }

            // 3. Resume already-mounted desired videos, and mount at most 1 new video this tick
            for (let i = 0; i < selected.length; i++) {
                const item = selected[i];
                const { card, video, videoSrc } = item;
                const isMounted = desktopVideoPool.some((p) => p && p.video === video);
                const needsLoad = !isMounted || video.getAttribute("src") !== videoSrc;
                if (needsLoad && item !== unmountedToMount) continue;

                configurePreviewVideo(video);
                if (!isMounted) {
                    desktopVideoPool.push({ card, video, videoSrc });
                }
                card.classList.add("is-video-active");

                if (video.getAttribute("src") !== videoSrc) {
                    video.setAttribute("src", videoSrc);
                    video.load();
                }

                if (video.readyState >= 2) {
                    card.classList.add("is-video-playing");
                }

                if (video.paused) {
                    video.muted = true;
                    video.defaultMuted = true;
                    video.loop = true;
                    const playPromise = video.play();
                    if (playPromise !== undefined) playPromise.catch(() => { });
                }
            }

            if (remainingUnmounted > 0) {
                scheduleDesktopVideoSync(110);
            }
        };

        const startHoverVideo = (card) => {
            if (projectsDesktopHoverTimer) {
                clearTimeout(projectsDesktopHoverTimer);
                projectsDesktopHoverTimer = null;
            }

            if (isWheelActive || isDragging || window.__mgIsTransitioning) return;

            if (shouldAutoplayGalleryVideos) {
                // Promote hovered card into top-4 priority immediately when zoomed out / filtered to Motion
                manageDesktopVideos();
                return;
            }

            const video = card?._previewVideo || getValidVideo(card);
            if (!video) return;

            const previewSrc = card?._previewSrc || getBunnyPreviewUrl(video.getAttribute("data-video-id"));
            if (!previewSrc) return;

            projectsDesktopHoverTimer = setTimeout(() => {
                projectsDesktopHoverTimer = null;
                if (!card || !card.classList.contains("is-hovered")) return;
                if (isWheelActive || isDragging || window.__mgIsTransitioning) return;

                configurePreviewVideo(video);
                registerDesktopHoverVideo(card, video);
                card.classList.add("is-video-active");

                if (video.getAttribute("src") !== previewSrc) {
                    video.setAttribute("src", previewSrc);
                    video.load();
                }

                if (video.readyState >= 2) {
                    card.classList.add("is-video-playing");
                }

                video.muted = true;
                video.loop = true;
                const playPromise = video.play();
                if (playPromise !== undefined) playPromise.catch(() => { });
            }, VIDEO_AUTOPLAY_DELAY_MS);
        };

        const stopHoverVideo = (card) => {
            if (projectsDesktopHoverTimer) {
                clearTimeout(projectsDesktopHoverTimer);
                projectsDesktopHoverTimer = null;
            }
            if (shouldAutoplayGalleryVideos) {
                scheduleDesktopVideoSync(40);
                return;
            }
            if (!card) return;
            card.classList.remove("is-video-playing");
            card.classList.remove("is-video-active");
            const video = card._previewVideo || getValidVideo(card);
            if (!video) return;
            if (!video.paused) video.pause();
            try { video.currentTime = 0; } catch (_) { }
        };

        const HEADER_MARQUEE_EDGE_OVERSCROLL = 6;

        const updateHeaderStopFade = (textsWrap, x) => {
            if (!textsWrap) return;
            if (Math.abs(x) <= 2) {
                textsWrap.classList.remove("is-marquee-fading-left");
            }
        };

        const stopHeaderMarquee = (card) => {
            if (activeHeaderMarqueeTimeline) {
                try { activeHeaderMarqueeTimeline.kill(); } catch (_) { }
                activeHeaderMarqueeTimeline = null;
            }
            const targetCard = card || activeHeaderMarqueeCard;
            if (activeHeaderMarqueeResetTween && targetCard && activeHeaderMarqueeResetCard === targetCard) {
                try { activeHeaderMarqueeResetTween.kill(); } catch (_) { }
                activeHeaderMarqueeResetTween = null;
                activeHeaderMarqueeResetCard = null;
            }
            if (targetCard) {
                const textsWrap = targetCard.querySelector(".project-texts-wrap");
                const inner = textsWrap ? textsWrap.querySelector(".project-texts-inner") : null;
                if (inner) {
                    gsap.killTweensOf(inner);
                    const currentX = gsap.getProperty(inner, "x") || 0;
                    if (Math.abs(currentX) > 0.5) {
                        const tween = gsap.to(inner, {
                            x: 0,
                            duration: 0.35,
                            ease: "power2.out",
                            force3D: true,
                            overwrite: "auto",
                            onUpdate: () => {
                                updateHeaderStopFade(textsWrap, gsap.getProperty(inner, "x") || 0);
                            },
                            onComplete: () => {
                                if (activeHeaderMarqueeResetTween === tween) {
                                    activeHeaderMarqueeResetTween = null;
                                    activeHeaderMarqueeResetCard = null;
                                }
                                gsap.set(inner, { clearProps: "transform,x" });
                                textsWrap.classList.remove("is-marquee-fading-left");
                            }
                        });
                        activeHeaderMarqueeResetTween = tween;
                        activeHeaderMarqueeResetCard = targetCard;
                    } else {
                        gsap.set(inner, { clearProps: "transform,x" });
                        if (textsWrap) {
                            textsWrap.classList.remove("is-marquee-fading-left");
                        }
                    }
                }
            }
            activeHeaderMarqueeCard = null;
        };

        const startHeaderMarquee = (card, forceRecalc = false) => {
            if (!card) return;
            const textsWrap = card.querySelector(".project-texts-wrap");
            const inner = textsWrap ? textsWrap.querySelector(".project-texts-inner") : null;
            if (!textsWrap || !inner) return;

            if (!forceRecalc && activeHeaderMarqueeCard === card && activeHeaderMarqueeTimeline) {
                return;
            }

            if (forceRecalc && activeHeaderMarqueeCard === card && activeHeaderMarqueeTimeline) {
                const containerW = textsWrap.clientWidth;
                const isMin = Boolean(section && section.classList.contains("is-min-size"));
                const clientEl = inner.querySelector(".project-client");
                const txtW = isMin && clientEl
                    ? Math.ceil(clientEl.scrollWidth || clientEl.getBoundingClientRect().width)
                    : Math.ceil(inner.scrollWidth || inner.getBoundingClientRect().width);
                const nextOverflow = txtW - containerW;
                if (Math.abs(nextOverflow - (card._lastMarqueeOverflow ?? -9999)) <= 2) {
                    return;
                }
            }

            stopHeaderMarquee();

            gsap.killTweensOf(inner);
            gsap.set(inner, { x: 0 });

            const containerWidth = textsWrap.clientWidth;
            const isMinSize = Boolean(section && section.classList.contains("is-min-size"));
            const client = inner.querySelector(".project-client");
            let textWidth;

            if (isMinSize && client) {
                textWidth = Math.ceil(client.scrollWidth || client.getBoundingClientRect().width);
            } else {
                textWidth = Math.ceil(inner.scrollWidth || inner.getBoundingClientRect().width);
            }

            const overflowDistance = textWidth - containerWidth;
            card._lastMarqueeOverflow = overflowDistance;

            if (overflowDistance > 1) {
                activeHeaderMarqueeCard = card;
                textsWrap.classList.add("is-overflowing");
                textsWrap.classList.remove("is-marquee-fading-left");

                const targetX = -(overflowDistance + HEADER_MARQUEE_EDGE_OVERSCROLL);
                const startX = HEADER_MARQUEE_EDGE_OVERSCROLL;
                // Subtle reading speed ~26px/sec, minimum 3.0s duration (matching Index page)
                const introDuration = Math.max(3.0, Math.abs(targetX) / 26);
                const loopDuration = Math.max(3.0, (startX - targetX) / 26);
                let hasEnteredLeftFade = false;

                const loopTl = gsap.timeline({ repeat: -1 });
                loopTl
                    .to(inner, {
                        x: startX,
                        duration: loopDuration,
                        ease: "sine.inOut",
                        force3D: true
                    }, "+=1.2")
                    .to(inner, {
                        x: targetX,
                        duration: loopDuration,
                        ease: "sine.inOut",
                        force3D: true
                    }, "+=1.2");

                activeHeaderMarqueeTimeline = gsap.timeline({
                    onUpdate: () => {
                        if (hasEnteredLeftFade) return;
                        const x = gsap.getProperty(inner, "x") || 0;
                        if (x <= -2) {
                            hasEnteredLeftFade = true;
                            textsWrap.classList.add("is-marquee-fading-left");
                        }
                    }
                });

                // 0.6s initial pause at 0, roll past right end, then ping-pong between +24 and -(overflow+24)
                activeHeaderMarqueeTimeline
                    .to(inner, {
                        x: targetX,
                        duration: introDuration,
                        ease: "sine.inOut",
                        force3D: true
                    }, "+=0.6")
                    .add(loopTl);
            } else {
                gsap.set(inner, { x: 0 });
                textsWrap.classList.remove("is-marquee-fading-left");
            }
        };

        let metricRecalcScheduled = false;
        const pendingAspectUpdates = new Map();
        const scheduleMetricsRecalc = () => {
            if (metricRecalcScheduled) return;
            metricRecalcScheduled = true;
            requestAnimationFrame(() => {
                metricRecalcScheduled = false;
                if (pendingAspectUpdates.size > 0) {
                    pendingAspectUpdates.forEach((aspect, wrap) => {
                        if (wrap && wrap.style.aspectRatio !== aspect) {
                            wrap.style.aspectRatio = aspect;
                        }
                    });
                    pendingAspectUpdates.clear();
                }
                measureDesktopMetrics({ preserveAnchor: true });
                checkHeaderCollisions();
                if (hoveredCardIndex !== -1 && trackCards[hoveredCardIndex]) {
                    startHeaderMarquee(trackCards[hoveredCardIndex], true);
                }
            });
        };

        const syncAspectAcrossSets = (uniqueKey, aspect, shouldScheduleRecalc = true) => {
            if (!uniqueKey || !aspect) return false;
            const masterTpl = masterCardByUniqueKey.get(uniqueKey);
            if (masterTpl) {
                const masterWrap = masterTpl.querySelector(".project-media-wrap");
                if (masterWrap && masterWrap.style.aspectRatio !== aspect) {
                    masterWrap.style.aspectRatio = aspect;
                }
            }
            const clones = cardsByUniqueKey.get(uniqueKey);
            let didChangeDesktop = false;
            const parsedRatio = parseAspectRatioNum(aspect);
            if (clones && clones.length) {
                clones.forEach((clone) => {
                    clone._aspectRatioNum = parsedRatio;
                    const wrap = clone.querySelector(".project-media-wrap");
                    if (wrap && wrap.style.aspectRatio !== aspect && pendingAspectUpdates.get(wrap) !== aspect) {
                        if (shouldScheduleRecalc) {
                            pendingAspectUpdates.set(wrap, aspect);
                        } else {
                            wrap.style.aspectRatio = aspect;
                        }
                        didChangeDesktop = true;
                    }
                });
            }
            if (didChangeDesktop && shouldScheduleRecalc) {
                scheduleMetricsRecalc();
            }
            return didChangeDesktop;
        };

        const MAX_CONCURRENT_PRELOADS = 2;
        const scheduleLookaheadPreload = (delayMs = 60) => {
            if (projectsPreloadTimer) return;
            projectsPreloadTimer = setTimeout(() => {
                projectsPreloadTimer = null;
                pumpLookaheadPreload();
            }, delayMs);
        };

        const pumpLookaheadPreload = () => {
            if (isMobileLayout() || !isGalleryRevealed) return;
            if (window.__mgIsTransitioning || window.__mgEnteringFromHome) return;
            if (isWheelActive || isWheelCoasting || isDragging) {
                scheduleLookaheadPreload(160);
                return;
            }
            if (!trackCards.length || activeFilteredCount === 0) return;

            const activeSetOffset = isDesktopInfinite && trackCards.length > activeFilteredCount ? activeFilteredCount : 0;
            const setCards = trackCards.slice(activeSetOffset, activeSetOffset + activeFilteredCount);
            if (!setCards.length) return;

            const setStartLeft = cachedCardMetrics[activeSetOffset]?.left ?? 0;
            const vpOffsetInSet = singleSetWidth > 0
                ? (((scrollPos - setStartLeft) % singleSetWidth) + singleSetWidth) % singleSetWidth
                : Math.max(0, scrollPos - setStartLeft);

            const candidates = [];
            for (let i = 0; i < setCards.length; i++) {
                const card = setCards[i];
                const key = card.dataset.uniqueKey || "";
                if (!key || preloadedUniqueKeys.has(key) || inFlightPreloadKeys.has(key)) continue;

                const img = card.querySelector(".project-img") || card.querySelector("img");
                if (!img) {
                    preloadedUniqueKeys.add(key);
                    continue;
                }
                if (img.complete && img.naturalWidth > 0) {
                    preloadedUniqueKeys.add(key);
                    const aspect = `${img.naturalWidth} / ${img.naturalHeight}`;
                    recordAssetAspect(img, aspect);
                    syncAspectAcrossSets(key, aspect, true);
                    continue;
                }

                const m = cachedCardMetrics[activeSetOffset + i];
                const cardLeftInSet = m ? (m.left - setStartLeft) : 0;
                let dist = cardLeftInSet - vpOffsetInSet;
                if (singleSetWidth > 0) {
                    if (dist < -singleSetWidth * 0.25) dist += singleSetWidth;
                    if (dist > singleSetWidth * 0.75) dist -= singleSetWidth;
                }
                // Slightly favor cards ahead of viewport while keeping wrap neighbors close behind high priority
                const priorityDist = dist >= -200 ? Math.max(0, dist) : Math.abs(dist) * 1.25;
                if (priorityDist <= (window.innerWidth || 1440) * 3.5) {
                    candidates.push({ card, img, key, priorityDist });
                }
            }

            if (!candidates.length || inFlightPreloadKeys.size >= MAX_CONCURRENT_PRELOADS) return;
            candidates.sort((a, b) => a.priorityDist - b.priorityDist);

            const slots = MAX_CONCURRENT_PRELOADS - inFlightPreloadKeys.size;
            for (let i = 0; i < Math.min(slots, candidates.length); i++) {
                const { img, key } = candidates[i];
                inFlightPreloadKeys.add(key);
                img.setAttribute("loading", "eager");

                const finish = (loadedImg) => {
                    const srcImg = loadedImg || img;
                    inFlightPreloadKeys.delete(key);
                    preloadedUniqueKeys.add(key);
                    if (srcImg.naturalWidth && srcImg.naturalHeight) {
                        const aspect = `${srcImg.naturalWidth} / ${srcImg.naturalHeight}`;
                        recordAssetAspect(img, aspect);
                        syncAspectAcrossSets(key, aspect, true);
                    }
                    scheduleLookaheadPreload(30);
                };

                if (img.complete && img.naturalWidth > 0) {
                    finish(img);
                } else if (img.isConnected) {
                    img.addEventListener("load", () => finish(img), { once: true, signal });
                    img.addEventListener("error", () => finish(img), { once: true, signal });
                } else {
                    const pre = new Image();
                    pre.decoding = "async";
                    const sizesAttr = img.getAttribute("sizes");
                    const srcsetAttr = img.getAttribute("srcset");
                    const srcAttr = img.getAttribute("src");
                    if (sizesAttr) pre.sizes = sizesAttr;
                    if (srcsetAttr) pre.srcset = srcsetAttr;
                    if (srcAttr) pre.src = srcAttr;
                    if (pre.complete && pre.naturalWidth > 0) {
                        finish(pre);
                    } else {
                        pre.addEventListener("load", () => finish(pre), { once: true, signal });
                        pre.addEventListener("error", () => finish(pre), { once: true, signal });
                    }
                }
            }
        };

        const bindDesktopCard = (card) => {
            card.setAttribute("draggable", "false");
            const uniqueKey = card.dataset.uniqueKey || getCardKey(card);
            if (uniqueKey) {
                card.dataset.uniqueKey = uniqueKey;
                let list = cardsByUniqueKey.get(uniqueKey);
                if (!list) {
                    list = [];
                    cardsByUniqueKey.set(uniqueKey, list);
                }
                list.push(card);
            }

            const img = card.querySelector(".project-img") || card.querySelector("img");
            const mediaWrap = card.querySelector(".project-media-wrap");
            const cardLink = card.querySelector(".project-link");
            if (cardLink) cardLink.setAttribute("draggable", "false");

            const previewVideo = getValidVideo(card);
            const previewSrc = previewVideo
                ? getBunnyPreviewUrl(previewVideo.getAttribute("data-video-id"))
                : "";
            card._previewVideo = previewVideo && previewSrc ? previewVideo : null;
            card._previewSrc = previewSrc || "";
            if (card._previewVideo) {
                configurePreviewVideo(card._previewVideo);
                if (!card._previewVideo._hasPlayingListener) {
                    card._previewVideo._hasPlayingListener = true;
                    card._previewVideo.addEventListener("playing", () => {
                        if (shouldAutoplayGalleryVideos) {
                            if (desktopVideoPool.some((p) => p && p.video === card._previewVideo) && !card._previewVideo.paused) {
                                card.classList.add("is-video-playing");
                            }
                        } else if (card.classList.contains("is-hovered")) {
                            card.classList.add("is-video-playing");
                        }
                    }, { signal });
                }
            }

            if (img) {
                img.classList.add("project-img");
                if (img.hasAttribute("srcset")) {
                    img.setAttribute("sizes", getDesktopImgSizes());
                }
            }

            if (mediaWrap && img) {
                const knownAspect = getKnownAssetAspect(img);
                if (knownAspect) {
                    mediaWrap.style.aspectRatio = knownAspect;
                } else if (img.complete && img.naturalWidth && img.naturalHeight) {
                    const aspect = `${img.naturalWidth} / ${img.naturalHeight}`;
                    mediaWrap.style.aspectRatio = aspect;
                    recordAssetAspect(img, aspect);
                }
                card._aspectRatioNum = parseAspectRatioNum(mediaWrap.style.aspectRatio || knownAspect);

                lockNaturalAspect(img, mediaWrap, (aspect) => {
                    card._aspectRatioNum = parseAspectRatioNum(aspect);
                    if (uniqueKey) {
                        preloadedUniqueKeys.add(uniqueKey);
                        syncAspectAcrossSets(uniqueKey, aspect, true);
                    } else {
                        scheduleMetricsRecalc();
                    }
                });
            } else {
                card._aspectRatioNum = 16 / 9;
            }

            // Ensure project-texts-wrap and project-texts-inner exist defensively
            let textsWrap = card.querySelector(".project-texts-wrap");
            if (!textsWrap) {
                const clientEl = card.querySelector(".project-client");
                const subtitleEl = card.querySelector(".project-subtitle");
                if (clientEl) {
                    textsWrap = document.createElement("div");
                    textsWrap.className = "project-texts-wrap";
                    clientEl.parentNode.insertBefore(textsWrap, clientEl);
                    textsWrap.appendChild(clientEl);
                    if (subtitleEl) textsWrap.appendChild(subtitleEl);
                }
            }
            if (textsWrap && !textsWrap.querySelector(".project-texts-inner")) {
                const inner = document.createElement("span");
                inner.className = "project-texts-inner";
                while (textsWrap.firstChild) {
                    inner.appendChild(textsWrap.firstChild);
                }
                textsWrap.appendChild(inner);
            }

            const getLiveCardIdx = () => {
                const rawIdx = Number(card.dataset.trackIdx);
                if (!isNaN(rawIdx) && trackCards[rawIdx] === card) return rawIdx;
                return trackCards.indexOf(card);
            };

            const canHover = () => {
                if (lastPointerType === "touch") return false;
                if (window.matchMedia && !window.matchMedia("(hover: hover)").matches) return false;
                return true;
            };

            card.addEventListener("mouseenter", () => {
                if (!canHover() || isTrackCoastingOrMoving()) return;
                hoveredCardIndex = getLiveCardIdx();
                track.classList.add("is-hovering-card");
                card.classList.add("is-hovered");
                checkHeaderCollisions();
                startHoverVideo(card);
                startHeaderMarquee(card);
            }, { signal });

            card.addEventListener("mouseleave", () => {
                if (hoveredCardIndex === getLiveCardIdx()) hoveredCardIndex = -1;
                card.classList.remove("is-hovered");
                stopHoverVideo(card);
                stopHeaderMarquee(card);
                if (hoveredCardIndex === -1) {
                    track.classList.remove("is-hovering-card");
                }
                checkHeaderCollisions();
            }, { signal });

            const link = card.querySelector(".project-link");
            if (link) {
                link.addEventListener("focus", () => {
                    if (isTrackCoastingOrMoving()) return;
                    hoveredCardIndex = getLiveCardIdx();
                    track.classList.add("is-hovering-card");
                    card.classList.add("is-hovered");
                    checkHeaderCollisions();
                    startHoverVideo(card);
                    startHeaderMarquee(card);
                }, { signal });

                link.addEventListener("blur", () => {
                    if (hoveredCardIndex === getLiveCardIdx()) hoveredCardIndex = -1;
                    card.classList.remove("is-hovered");
                    stopHoverVideo(card);
                    stopHeaderMarquee(card);
                    if (hoveredCardIndex === -1) {
                        track.classList.remove("is-hovering-card");
                    }
                    checkHeaderCollisions();
                }, { signal });

                link.addEventListener("click", (e) => {
                    if (dragMovedDist > 6) {
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }
                    const href = link.getAttribute("href") || "";
                    const slug = href.split("/").filter(Boolean).pop() || "";
                    const num = card.querySelector(".project-number-text, .project-num, .project-number")?.textContent?.trim() || "";
                    const liveIdx = getLiveCardIdx();
                    const metric = liveIdx !== -1 ? cachedCardMetrics[liveIdx] : null;
                    const screenX = metric ? (metric.left - scrollPos) : card.getBoundingClientRect().left;
                    try {
                        sessionStorage.setItem("mg_restore_project_url", href);
                        if (slug) sessionStorage.setItem("mg_restore_project_slug", slug);
                        if (num) sessionStorage.setItem("mg_restore_project_num", num);
                        sessionStorage.setItem("mg_projects_saved_scroll", String(scrollPos));
                        if (Number.isFinite(screenX)) {
                            sessionStorage.setItem("mg_restore_anchor_screen_x", String(Math.round(screenX)));
                        }
                        sessionStorage.setItem("mg_restore_from_detail", "true");
                        sessionStorage.setItem("mg_restore_filter_parent", activeParent);
                        sessionStorage.setItem("mg_restore_filter_sub", activeSub);
                    } catch (_) { }
                }, { signal });
            }
        };

        const computeDesktopSetsNeeded = (count) => {
            if (count <= MIN_LOOP_THRESHOLD) return 1;
            const estMinCardW = Math.max(80, window.innerHeight * (currentVh / 100) * 0.5625);
            const estMinSetW = Math.max(1, count * estMinCardW);
            const minSetsForViewport = Math.ceil(window.innerWidth / estMinSetW) + 2;
            return Math.max(3, Math.min(16, Math.max(Math.ceil(30 / count) + 2, minSetsForViewport)));
        };

        const buildDesktopLoop = (filteredTemplates, options = {}) => {
            const { preserveAnchor = false } = options;
            const savedAnchor = preserveAnchor ? getFirstVisibleCardAnchor() : null;

            stopHeaderMarquee();
            reclaimDesktopVideos();
            track.innerHTML = "";
            trackCards = [];
            cardsByUniqueKey.clear();
            cachedCardMetrics = [];
            mountedCardsSet.clear();
            mountedStart = -1;
            mountedEnd = -1;
            mountedMinLeft = 0;
            mountedMaxRight = 0;
            trackOriginX = 0;
            hoveredCardIndex = -1;
            track.classList.remove("is-hovering-card");
            isWheelCoasting = false;
            track.classList.remove("is-wheel-scrolling");
            lastVideoSyncScrollPos = -999999;
            inFlightPreloadKeys.clear();
            singleSetWidth = 0;
            const wasInteracted = userHasInteractedDesktop;
            if (!preserveAnchor) {
                userHasInteractedDesktop = false;
                hasMarqueeMoved = false;
            }

            const count = filteredTemplates.length;
            if (count === 0) {
                isDesktopInfinite = false;
                currentSetCount = 0;
                track.classList.remove("is-no-loop");
                minBoundedScroll = 0;
                maxBoundedScroll = 0;
                scrollPos = 0;
                targetPos = 0;
                rawTargetPos = 0;
                currentMarqueeSpeed = 0;
                syncTrackTransform();
                return;
            }

            isDesktopInfinite = count > MIN_LOOP_THRESHOLD;
            track.classList.toggle("is-no-loop", !isDesktopInfinite);

            const setsNeeded = computeDesktopSetsNeeded(count);
            currentSetCount = setsNeeded;
            let globalIdx = 0;

            for (let s = 0; s < setsNeeded; s++) {
                filteredTemplates.forEach((tpl, tplIdx) => {
                    const clone = tpl.cloneNode(true);
                    clone.dataset.setIndex = String(s);
                    clone.dataset.trackIdx = String(globalIdx);
                    if (s > 0) clone.setAttribute("aria-hidden", "true");

                    const isInitialActiveSet = isDesktopInfinite ? s === 1 : s === 0;
                    if (isInitialActiveSet && tplIdx === 0) {
                        clone.classList.add("is-initial-first");
                    }
                    if (isInitialActiveSet) {
                        clone.setAttribute("data-initial-visible", "true");
                    }

                    const isEagerInitial =
                        (isInitialActiveSet && tplIdx < 10) ||
                        (isDesktopInfinite && s === 0 && (tplIdx >= count - 4 || tplIdx < 4)) ||
                        (isDesktopInfinite && s === 2 && tplIdx < 6);
                    const isHighPriority = isInitialActiveSet && tplIdx < 6;

                    const img = clone.querySelector(".project-img") || clone.querySelector("img");
                    if (img) {
                        img.setAttribute("loading", isEagerInitial ? "eager" : "lazy");
                        img.setAttribute("decoding", "async");
                        if (isHighPriority) {
                            img.setAttribute("fetchpriority", "high");
                        }
                    }
                    bindDesktopCard(clone);
                    trackCards.push(clone);
                    globalIdx += 1;
                });
            }

            initialFirstCardIndex = isDesktopInfinite ? activeFilteredCount : 0;

            measureDesktopMetrics({
                preserveAnchor: Boolean(preserveAnchor && savedAnchor),
                customAnchor: savedAnchor,
                forceInitialReset: !preserveAnchor
            });

            if (preserveAnchor && wasInteracted) {
                userHasInteractedDesktop = true;
                track.classList.remove("is-at-start");
            } else if (!preserveAnchor) {
                const restored = getRestoredScrollPos();
                if (restored !== null) {
                    userHasInteractedDesktop = true;
                    track.classList.remove("is-at-start");
                } else {
                    track.classList.add("is-at-start");
                }
            }

            if (!isDesktopInfinite) {
                currentMarqueeSpeed = 0;
            }
            syncTrackTransform();

            requestAnimationFrame(() => {
                measureDesktopMetrics({ preserveAnchor: true });
                checkHeaderCollisions();
                scheduleDesktopVideoSync(80);
            });
        };

        let lastPointerType = "mouse";
        let isTouchDrag = false;
        let dragVelocity = 0;
        let lastDragTime = 0;
        const TOUCH_DRAG_LERP = 0.35;
        const TOUCH_MOMENTUM_MS = 280;
        const MAX_TOUCH_MOMENTUM = 1400;

        window.addEventListener("pointerdown", (e) => {
            if (e && e.pointerType) lastPointerType = e.pointerType;
        }, { passive: true, capture: true, signal });

        window.addEventListener("pointermove", (e) => {
            if (e && e.pointerType === "mouse") lastPointerType = "mouse";
        }, { passive: true, capture: true, signal });

        trackWrapper.addEventListener("mouseenter", () => {
            if (lastPointerType === "touch") return;
            if (window.matchMedia && !window.matchMedia("(hover: hover)").matches) return;
            isTrackHovered = true;
        }, { signal });

        trackWrapper.addEventListener("mouseleave", () => {
            isTrackHovered = false;
            hoveredCardIndex = -1;
            track.classList.remove("is-hovering-card");
            trackCards.forEach((c) => {
                if (c.classList.contains("is-hovered")) {
                    c.classList.remove("is-hovered");
                    stopHoverVideo(c);
                    stopHeaderMarquee(c);
                }
            });
            checkHeaderCollisions();
        }, { signal });

        window.addEventListener(
            "wheel",
            (e) => {
                if (isMobileLayout()) return;
                if (e.ctrlKey || e.metaKey) return;

                const isTransitionActive = Boolean(
                    window.__mgIsTransitioning ||
                    window.__mgEnteringFromHome ||
                    (section && section.classList.contains("is-marquee-paused"))
                );
                if (isTransitionActive) return;

                e.preventDefault();
                userHasInteractedDesktop = true;
                if (isMarqueeDelayed) {
                    isMarqueeDelayed = false;
                    if (projectsMarqueeDelayTimer) {
                        clearTimeout(projectsMarqueeDelayTimer);
                        projectsMarqueeDelayTimer = null;
                    }
                }

                if (!isDesktopInfinite && maxBoundedScroll <= minBoundedScroll) return;

                let delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                if (e.deltaMode === 1) delta *= 32;
                else if (e.deltaMode === 2) delta *= window.innerHeight;
                if (Math.abs(delta) < 0.2) return;

                const clampedDelta = Math.sign(delta) * Math.min(Math.abs(delta), 240);

                // Pull queued target back slightly on crisp direction reversal so track responds immediately
                const queued = rawTargetPos - targetPos;
                if (Math.abs(queued) > 10 && Math.sign(clampedDelta) !== Math.sign(queued)) {
                    rawTargetPos = targetPos + queued * 0.25;
                }

                if (!isWheelActive) {
                    isWheelActive = true;
                    track.classList.add("is-wheel-scrolling");
                    if (hoveredCardIndex !== -1) {
                        const prevCard = trackCards[hoveredCardIndex];
                        if (prevCard) {
                            prevCard.classList.remove("is-hovered");
                            stopHoverVideo(prevCard);
                            stopHeaderMarquee(prevCard);
                        }
                        hoveredCardIndex = -1;
                        track.classList.remove("is-hovering-card");
                        checkHeaderCollisions();
                    }
                }
                isWheelCoasting = true;

                if (projectsWheelIdleTimer) clearTimeout(projectsWheelIdleTimer);
                projectsWheelIdleTimer = setTimeout(() => {
                    projectsWheelIdleTimer = null;
                    if (signal.aborted) return;
                    isWheelActive = false;
                }, 140);

                rawTargetPos += clampedDelta * 0.95;

                if (!isDesktopInfinite) {
                    rawTargetPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, rawTargetPos));
                }
            },
            { passive: false, signal }
        );

        trackWrapper.addEventListener("dragstart", (e) => e.preventDefault(), { signal });
        window.addEventListener("dragstart", (e) => {
            if (e.target && e.target.closest && e.target.closest(".projects-section, .projects-track-wrapper, .project-card, .project-link, .desktop-gallery-stage")) {
                e.preventDefault();
            }
        }, { signal });

        trackWrapper.addEventListener("pointerdown", (e) => {
            if (isMobileLayout() || e.button !== 0) return;

            const isTransitionActive = Boolean(
                window.__mgIsTransitioning ||
                window.__mgEnteringFromHome ||
                (section && section.classList.contains("is-marquee-paused"))
            );
            if (isTransitionActive) return;

            userHasInteractedDesktop = true;
            if (isMarqueeDelayed) {
                isMarqueeDelayed = false;
                if (projectsMarqueeDelayTimer) {
                    clearTimeout(projectsMarqueeDelayTimer);
                    projectsMarqueeDelayTimer = null;
                }
            }
            isDragging = true;
            isTouchDrag = e.pointerType === "touch" || e.pointerType === "pen";
            dragVelocity = 0;
            lastDragTime = performance.now();
            isWheelActive = false;
            isWheelCoasting = false;
            track.classList.remove("is-wheel-scrolling");
            if (projectsDesktopHoverTimer) {
                clearTimeout(projectsDesktopHoverTimer);
                projectsDesktopHoverTimer = null;
            }
            if (hoveredCardIndex !== -1) {
                const prevCard = trackCards[hoveredCardIndex];
                if (prevCard) {
                    prevCard.classList.remove("is-hovered");
                    stopHoverVideo(prevCard);
                    stopHeaderMarquee(prevCard);
                }
                hoveredCardIndex = -1;
                track.classList.remove("is-hovering-card");
                checkHeaderCollisions();
            }
            dragMovedDist = 0;
            startPointerX = e.clientX;
            lastPointerX = e.clientX;
            rawTargetPos = targetPos;
            trackWrapper.classList.add("is-dragging");
        }, { signal });

        window.addEventListener("pointermove", (e) => {
            if (!isDragging) return;
            const now = performance.now();
            const dt = Math.max(4, now - lastDragTime);
            const dx = e.clientX - lastPointerX;
            lastPointerX = e.clientX;
            lastDragTime = now;
            dragMovedDist = Math.abs(e.clientX - startPointerX);

            if (dragMovedDist > 6 && !track.classList.contains("is-wheel-scrolling")) {
                track.classList.add("is-wheel-scrolling");
            }

            if (!isDesktopInfinite && maxBoundedScroll <= minBoundedScroll) return;

            const deltaX = -dx * (isTouchDrag ? 1.0 : 1.35);
            const instantVel = deltaX / dt;
            dragVelocity = dragVelocity * 0.4 + instantVel * 0.6;

            rawTargetPos += deltaX;
            targetPos = rawTargetPos;

            if (!isDesktopInfinite) {
                rawTargetPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, rawTargetPos));
                targetPos = rawTargetPos;
            }
        }, { signal });

        const stopDragging = () => {
            if (!isDragging) return;
            const wasTouch = isTouchDrag;
            const timeSinceMove = performance.now() - lastDragTime;
            const releaseVel = timeSinceMove > 80 ? 0 : dragVelocity;
            isDragging = false;
            isTouchDrag = false;
            dragVelocity = 0;
            trackWrapper.classList.remove("is-dragging");

            if (wasTouch && Math.abs(releaseVel) > 0.08) {
                const projection = Math.max(
                    -MAX_TOUCH_MOMENTUM,
                    Math.min(MAX_TOUCH_MOMENTUM, releaseVel * TOUCH_MOMENTUM_MS)
                );
                rawTargetPos += projection;
                if (!isDesktopInfinite) {
                    rawTargetPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, rawTargetPos));
                }
                isWheelCoasting = true;
                track.classList.add("is-wheel-scrolling");
            } else if (Math.abs(targetPos - scrollPos) > 1) {
                isWheelCoasting = true;
                track.classList.add("is-wheel-scrolling");
            } else {
                track.classList.remove("is-wheel-scrolling");
                scheduleDesktopVideoSync(40);
            }
        };

        window.addEventListener("pointerup", stopDragging, { signal });
        window.addEventListener("pointercancel", stopDragging, { signal });

        const animateDesktop = (now) => {
            const dt = Math.min(34, Math.max(4, now - lastFrameTime));
            lastFrameTime = now;
            const dtScale = dt / 16.667;

            if (!isMobileLayout()) {
                if (
                    track.classList.contains("is-at-start") &&
                    (userHasInteractedDesktop || hasMarqueeMoved) &&
                    initialFirstCardIndex >= 0 &&
                    cachedCardMetrics[initialFirstCardIndex]
                ) {
                    const metric = cachedCardMetrics[initialFirstCardIndex];
                    const cardLeft = metric.left - scrollPos;
                    const cardRight = cardLeft + metric.width;
                    if (metric.width > 0 && (cardRight <= 0 || cardLeft >= window.innerWidth)) {
                        track.classList.remove("is-at-start");
                    }
                }

                if (holdDirection !== 0 && now - holdStartTime >= 300) {
                    isHolding = true;
                    isZoomAnimating = false;
                    track.classList.add("is-zooming");
                    targetVh = Math.max(
                        MIN_VH,
                        Math.min(MAX_VH, targetVh * (1 + holdDirection * HOLD_SPEED_RATE * dtScale))
                    );
                    currentVh = targetVh;
                    updateZoomUI(currentVh);
                    measureDesktopMetrics({ preserveAnchor: true, skipOverflowCheck: true });
                    checkHeaderCollisions();
                }
                else if (isZoomAnimating) {
                    track.classList.add("is-zooming");
                    const elapsed = now - zoomStartTime;
                    const progress = Math.min(1, elapsed / ZOOM_DURATION);
                    const eased = ZOOM_EASING(progress);

                    currentVh = zoomStartVh + (targetVh - zoomStartVh) * eased;
                    updateZoomUI(currentVh);
                    measureDesktopMetrics({ preserveAnchor: true, skipOverflowCheck: progress < 1 });
                    checkHeaderCollisions();

                    if (progress >= 1) {
                        isZoomAnimating = false;
                        track.classList.remove("is-zooming");
                        currentVh = targetVh;
                        updateZoomUI(currentVh);
                        measureDesktopMetrics({ preserveAnchor: true });
                        checkHeaderCollisions();
                        if (hoveredCardIndex !== -1 && trackCards[hoveredCardIndex]) {
                            startHeaderMarquee(trackCards[hoveredCardIndex], true);
                        }
                        scheduleDesktopVideoSync(40);
                    }
                } else if (track.classList.contains("is-zooming")) {
                    track.classList.remove("is-zooming");
                }

                if (isDesktopInfinite) {
                    const isPaused = !isGalleryRevealed || isMarqueeDelayed || isTrackHovered || isDragging || isWheelActive || isWheelCoasting || section.classList.contains("is-marquee-paused");
                    if (section.classList.contains("is-marquee-paused")) {
                        currentMarqueeSpeed = 0;
                        isWheelCoasting = false;
                        rawTargetPos = scrollPos;
                        targetPos = scrollPos;
                    } else if (isMarqueeDelayed) {
                        currentMarqueeSpeed = 0;
                        if (!isDragging && !isWheelActive) {
                            rawTargetPos = scrollPos;
                            targetPos = scrollPos;
                        }
                    }
                    const desiredMarqueeSpeed = isPaused ? 0 : BASE_MARQUEE_SPEED;

                    const rate = isPaused ? MARQUEE_DECEL_RATE : MARQUEE_ACCEL_RATE;
                    const speedAlpha = 1 - Math.pow(1 - rate, dtScale);
                    currentMarqueeSpeed += (desiredMarqueeSpeed - currentMarqueeSpeed) * speedAlpha;

                    if (!isPaused && !isMarqueeDelayed && currentMarqueeSpeed > 0.05) {
                        hasMarqueeMoved = true;
                    }

                    rawTargetPos += currentMarqueeSpeed * dtScale;

                    if (isDragging) {
                        targetPos = rawTargetPos;
                        const activeDragLerp = isTouchDrag ? TOUCH_DRAG_LERP : DRAG_LERP_FACTOR;
                        const dragAlpha = 1 - Math.pow(1 - activeDragLerp, dtScale);
                        scrollPos += (targetPos - scrollPos) * dragAlpha;
                    } else if (isWheelActive) {
                        const stage1Alpha = 1 - Math.pow(1 - WHEEL_SMOOTH_STAGE1, dtScale);
                        const stage2Alpha = 1 - Math.pow(1 - WHEEL_SMOOTH_STAGE2, dtScale);
                        targetPos += (rawTargetPos - targetPos) * stage1Alpha;
                        scrollPos += (targetPos - scrollPos) * stage2Alpha;
                    } else {
                        const distToTarget = Math.abs(rawTargetPos - targetPos);
                        const distToScroll = Math.abs(targetPos - scrollPos);
                        if (distToTarget > 0.05 || distToScroll > 0.05) {
                            const stage1Alpha = 1 - Math.pow(1 - WHEEL_SMOOTH_STAGE1, dtScale);
                            const stage2Alpha = 1 - Math.pow(1 - WHEEL_SMOOTH_STAGE2, dtScale);
                            targetPos += (rawTargetPos - targetPos) * stage1Alpha;
                            scrollPos += (targetPos - scrollPos) * stage2Alpha;
                        } else {
                            targetPos = rawTargetPos;
                            scrollPos = rawTargetPos;
                        }
                    }

                    if (singleSetWidth > 0) {
                        const loopStart = cachedCardMetrics[0]?.left || 0;
                        const maxLoop = loopStart + singleSetWidth * 2;
                        let didWrap = false;
                        while (scrollPos >= maxLoop) {
                            scrollPos -= singleSetWidth;
                            targetPos -= singleSetWidth;
                            rawTargetPos -= singleSetWidth;
                            didWrap = true;
                        }
                        while (scrollPos <= loopStart) {
                            scrollPos += singleSetWidth;
                            targetPos += singleSetWidth;
                            rawTargetPos += singleSetWidth;
                            didWrap = true;
                        }
                        if (didWrap && isGalleryRevealed) {
                            syncMountedWindow(true, true);
                            scheduleOverflowCheck();
                            lastVideoSyncScrollPos = scrollPos;
                            scheduleDesktopVideoSync(60);
                        }
                    }
                } else {
                    currentMarqueeSpeed = 0;
                    rawTargetPos = Math.max(minBoundedScroll, Math.min(maxBoundedScroll, rawTargetPos));
                    const stage1Alpha = 1 - Math.pow(1 - WHEEL_SMOOTH_STAGE1, dtScale);
                    const stage2Alpha = 1 - Math.pow(1 - 0.12, dtScale);
                    targetPos += (rawTargetPos - targetPos) * stage1Alpha;
                    scrollPos += (targetPos - scrollPos) * stage2Alpha;
                }

                if (
                    isWheelCoasting &&
                    !isWheelActive &&
                    Math.abs(targetPos - scrollPos) <= 0.6 &&
                    Math.abs(rawTargetPos - targetPos) <= 0.6
                ) {
                    isWheelCoasting = false;
                    if (track.classList.contains("is-wheel-scrolling") && !isTrackCoastingOrMoving()) {
                        track.classList.remove("is-wheel-scrolling");
                    }
                    syncMountedWindow(false, false);
                    scheduleOverflowCheck();
                    if (shouldAutoplayGalleryVideos && isGalleryRevealed) {
                        lastVideoSyncScrollPos = scrollPos;
                        scheduleDesktopVideoSync(60);
                    }
                } else if (track.classList.contains("is-wheel-scrolling") && !isTrackCoastingOrMoving()) {
                    track.classList.remove("is-wheel-scrolling");
                }

                if (renderedTrackPos === null || Math.abs(renderedTrackPos - scrollPos) > 0.02) {
                    syncTrackTransform();
                }

                if (isGalleryRevealed && Math.abs(scrollPos - lastPreloadScrollPos) > 180) {
                    lastPreloadScrollPos = scrollPos;
                    scheduleLookaheadPreload(40);
                }

                if (
                    shouldAutoplayGalleryVideos &&
                    isGalleryRevealed
                ) {
                    const scrolledEnough = Math.abs(scrollPos - lastVideoSyncScrollPos) > 48;
                    if (isDesktopVideoSyncBlocked()) {
                        if (scrolledEnough) {
                            needsPostCoastVideoSync = true;
                        }
                    } else if (needsPostCoastVideoSync || scrolledEnough) {
                        const isActivelyScrolling = isWheelActive || isWheelCoasting || isDragging;
                        if (isActivelyScrolling) {
                            // Throttle (not debounce) during continuous scrolling so videos start live
                            if (now - lastVideoSyncTime >= DESKTOP_SCROLL_SYNC_INTERVAL_MS) {
                                needsPostCoastVideoSync = false;
                                lastVideoSyncScrollPos = scrollPos;
                                manageDesktopVideos();
                            } else if (!projectsVideoSyncTimer) {
                                const waitMs = Math.max(16, DESKTOP_SCROLL_SYNC_INTERVAL_MS - (now - lastVideoSyncTime));
                                scheduleDesktopVideoSync(waitMs);
                            }
                        } else {
                            needsPostCoastVideoSync = false;
                            lastVideoSyncScrollPos = scrollPos;
                            scheduleDesktopVideoSync(80);
                        }
                    }
                }
            }
        };

        // Mobile Gallery Logic
        const mobileMainEl = scope.querySelector(".mobile-main-swiper");
        const mobileThumbEl = scope.querySelector(".mobile-thumb-swiper");
        const mobileThumbTrack = mobileThumbEl?.querySelector(".swiper-wrapper");
        const mobileClientEl = scope.querySelector(".mobile-client-title");
        const mobileTitleEl = scope.querySelector(".mobile-project-title");
        const mobileMetaBar = scope.querySelector(".mobile-meta-bar");

        mobileMainSwiper = null;
        let isNavigatingToDetail = false;
        let mobileFilteredTemplates = [];
        let mobileThumbItems = [];
        let cachedThumbCenters = [];
        let thumbSingleSetWidth = 0;
        let thumbScrollPos = 0;
        let thumbTargetPos = 0;
        let thumbVelocity = 0;
        let renderedThumbPos = null;
        let mobileLastFrameTime = performance.now();

        let isMobileInfinite = true;
        let isThumbTouching = false;
        let isThumbCoasting = false;
        let thumbTouchStartX = 0;
        let thumbLastTouchX = 0;
        let thumbLastTouchTime = 0;
        let thumbDragTotalDist = 0;
        let activeMobileProjectIdx = 0;
        let activeThumbCloneIdx = -1;

        const updateMobileMeta = (projectIdx) => {
            const tpl = mobileFilteredTemplates[projectIdx];
            if (!tpl) return;
            const clientText = tpl.getAttribute("data-client") || tpl.querySelector(".project-client")?.textContent || "";
            const titleText = tpl.getAttribute("data-title") || tpl.querySelector(".project-subtitle")?.textContent || "";
            if (mobileClientEl) mobileClientEl.textContent = clientText;
            if (mobileTitleEl) mobileTitleEl.textContent = titleText;
        };

        const navigateToProject = (projectIdx) => {
            if (isNavigatingToDetail) return;
            const tpl = mobileFilteredTemplates[projectIdx];
            if (!tpl) return;
            const linkHref = tpl.querySelector(".project-link")?.getAttribute("href") || "";
            if (!linkHref || linkHref === "#") return;

            isNavigatingToDetail = true;
            const slug = linkHref.split("/").filter(Boolean).pop() || "";
            const num = tpl.querySelector(".project-number-text, .project-num, .project-number")?.textContent?.trim() || "";
            try {
                sessionStorage.setItem("mg_restore_project_url", linkHref);
                if (slug) sessionStorage.setItem("mg_restore_project_slug", slug);
                if (num) sessionStorage.setItem("mg_restore_project_num", num);
                sessionStorage.setItem("mg_restore_from_detail", "true");
                sessionStorage.setItem("mg_restore_filter_parent", activeParent);
                sessionStorage.setItem("mg_restore_filter_sub", activeSub);
            } catch (_) { }

            if (typeof barba !== "undefined" && typeof barba.go === "function") {
                barba.go(linkHref);
            } else {
                window.location.href = linkHref;
            }
        };

        if (mobileMetaBar) {
            mobileMetaBar.addEventListener("click", () => {
                if (!isMobileLayout()) return;
                navigateToProject(activeMobileProjectIdx);
            }, { signal });
        }

        const syncMobileVideos = (immediate = false) => {
            if (!mobileMainSwiper || !mobileMainSwiper.slides) return;
            if (window.__mgIsTransitioning || window.__mgEnteringFromHome) return;

            if (projectsMobileVideoTimer) {
                clearTimeout(projectsMobileVideoTimer);
                projectsMobileVideoTimer = null;
            }

            const activeSlideEl = mobileMainSwiper.slides[mobileMainSwiper.activeIndex];

            for (let i = 0; i < mobileMainSwiper.slides.length; i++) {
                const slide = mobileMainSwiper.slides[i];
                const video = slide.querySelector(".mobile-main-video");
                if (!video) continue;

                if (slide !== activeSlideEl) {
                    slide.classList.remove("is-video-playing");
                    if (!video.paused) {
                        try { video.pause(); } catch (_) { }
                    }
                }
            }

            if (isThumbTouching || isThumbCoasting) return;
            if (!activeSlideEl) return;

            const video = activeSlideEl.querySelector(".mobile-main-video");
            if (!video) return;

            const previewSrc = video.getAttribute("data-preview-src");
            if (!previewSrc) return;

            if (activeSlideEl.classList.contains("is-video-playing") && !video.paused) {
                return;
            }

            const startMobileVideo = () => {
                projectsMobileVideoTimer = null;
                if (!mobileMainSwiper || !mobileMainSwiper.slides) return;
                if (window.__mgIsTransitioning || window.__mgEnteringFromHome || isThumbTouching || isThumbCoasting) return;

                const currentActive = mobileMainSwiper.slides[mobileMainSwiper.activeIndex];
                if (currentActive !== activeSlideEl) return;

                configurePreviewVideo(video);
                registerMobileWarmVideo(video, activeSlideEl);
                if (video.getAttribute("src") !== previewSrc) {
                    video.setAttribute("src", previewSrc);
                    video.load();
                }

                if (video.readyState >= 2) {
                    activeSlideEl.classList.add("is-video-playing");
                } else if (!video._hasMobilePlayingListener) {
                    video._hasMobilePlayingListener = true;
                    video.addEventListener("playing", () => {
                        if (signal.aborted) return;
                        const ownerSlide = video.closest(".swiper-slide");
                        if (ownerSlide && mobileMainSwiper && mobileMainSwiper.slides && mobileMainSwiper.slides[mobileMainSwiper.activeIndex] === ownerSlide) {
                            ownerSlide.classList.add("is-video-playing");
                        }
                    }, { signal });
                }

                video.muted = true;
                video.defaultMuted = true;
                video.loop = true;
                video.playsInline = true;
                const p = video.play();
                if (p !== undefined) p.catch(() => { });
            };

            if (immediate) {
                startMobileVideo();
            } else {
                projectsMobileVideoTimer = setTimeout(startMobileVideo, MOBILE_VIDEO_DELAY_MS);
            }
        };

        const measureMobileThumbMetrics = () => {
            if (!isMobileLayout()) {
                thumbSingleSetWidth = 0;
                cachedThumbCenters = [];
                return;
            }
            const count = mobileFilteredTemplates.length;
            const total = mobileThumbItems.length;
            if (!mobileThumbTrack || total === 0 || count === 0) {
                thumbSingleSetWidth = 0;
                cachedThumbCenters = [];
                return;
            }

            if (mobileThumbItems[0].offsetWidth === 0) {
                cachedThumbCenters = [];
                thumbSingleSetWidth = 0;
                return;
            }

            cachedThumbCenters = new Array(total);
            for (let i = 0; i < total; i++) {
                const item = mobileThumbItems[i];
                cachedThumbCenters[i] = item.offsetLeft + item.offsetWidth / 2;
            }

            if (isMobileInfinite && total > count) {
                const numSets = Math.floor(total / count);
                const centerSet = Math.floor(numSets / 2);
                if (centerSet + 1 < numSets && mobileThumbItems[(centerSet + 1) * count] && mobileThumbItems[centerSet * count]) {
                    thumbSingleSetWidth = mobileThumbItems[(centerSet + 1) * count].offsetLeft - mobileThumbItems[centerSet * count].offsetLeft;
                } else {
                    thumbSingleSetWidth = mobileThumbItems[count].offsetLeft - mobileThumbItems[0].offsetLeft;
                }
            } else {
                thumbSingleSetWidth = 0;
            }
        };

        const getScrollPosForThumbIdx = (idx) => {
            if (cachedThumbCenters.length === 0) measureMobileThumbMetrics();
            const containerW = mobileThumbEl?.clientWidth || window.innerWidth;
            if (idx >= 0 && idx < cachedThumbCenters.length && cachedThumbCenters[idx] !== undefined) {
                return cachedThumbCenters[idx] - containerW / 2;
            }
            const item = mobileThumbItems[idx];
            if (item) {
                const center = item.offsetLeft + item.offsetWidth / 2;
                return center - containerW / 2;
            }
            return 0;
        };

        const clampBoundedMobileThumbPos = (pos) => {
            if (isMobileInfinite || cachedThumbCenters.length === 0) return pos;
            const minPos = getScrollPosForThumbIdx(0);
            const maxPos = getScrollPosForThumbIdx(cachedThumbCenters.length - 1);
            return Math.max(minPos, Math.min(maxPos, pos));
        };

        const syncMobileMainToProject = (projIdx) => {
            if (!mobileMainSwiper || mobileMainSwiper.destroyed) return;
            if (isMobileInfinite) {
                let targetReal = projIdx;
                for (let i = 0; i < mobileMainSwiper.slides.length; i++) {
                    const s = mobileMainSwiper.slides[i];
                    if (parseInt(s.getAttribute("data-project-idx") || "-1", 10) === projIdx) {
                        targetReal = parseInt(s.getAttribute("data-swiper-slide-index") ?? i, 10);
                        break;
                    }
                }
                mobileMainSwiper.slideToLoop(targetReal, 0, false);
            } else {
                mobileMainSwiper.slideTo(projIdx, 0, false);
            }
        };

        const setActiveThumbByIdx = (cloneIdx, switchMainInstantly) => {
            if (cloneIdx < 0 || cloneIdx >= mobileThumbItems.length) return;
            const thumbEl = mobileThumbItems[cloneIdx];

            if (activeThumbCloneIdx !== cloneIdx) {
                if (activeThumbCloneIdx >= 0 && mobileThumbItems[activeThumbCloneIdx]) {
                    mobileThumbItems[activeThumbCloneIdx].classList.remove("is-active");
                }
                activeThumbCloneIdx = cloneIdx;
                thumbEl.classList.add("is-active");
            }

            const projIdx = parseInt(thumbEl.dataset.projectIdx || "0", 10);
            if (projIdx !== activeMobileProjectIdx) {
                activeMobileProjectIdx = projIdx;
                updateMobileMeta(projIdx);

                if (switchMainInstantly && mobileMainSwiper) {
                    const isFastScrub = (isThumbTouching || isThumbCoasting) && Math.abs(thumbVelocity) > 10;
                    if (isFastScrub) {
                        if (!projectsMobileMainSyncTimer) {
                            projectsMobileMainSyncTimer = setTimeout(() => {
                                projectsMobileMainSyncTimer = null;
                                if (signal.aborted) return;
                                syncMobileMainToProject(activeMobileProjectIdx);
                                if (!isThumbTouching && !isThumbCoasting) {
                                    syncMobileVideos();
                                }
                            }, 45);
                        }
                    } else {
                        if (projectsMobileMainSyncTimer) {
                            clearTimeout(projectsMobileMainSyncTimer);
                            projectsMobileMainSyncTimer = null;
                        }
                        syncMobileMainToProject(projIdx);
                        if (!isThumbTouching && !isThumbCoasting) {
                            syncMobileVideos();
                        }
                    }
                }
            }
        };

        const findCenterThumbIdx = () => {
            if (cachedThumbCenters.length === 0) measureMobileThumbMetrics();
            const total = cachedThumbCenters.length;
            if (total === 0) return -1;
            const containerW = mobileThumbEl?.clientWidth || window.innerWidth;
            const currentCenterInTrack = thumbScrollPos + containerW / 2;
            let closestIdx = 0;
            let minDiff = Infinity;

            for (let i = 0; i < total; i++) {
                const diff = Math.abs(cachedThumbCenters[i] - currentCenterInTrack);
                if (diff < minDiff) {
                    minDiff = diff;
                    closestIdx = i;
                }
            }
            return closestIdx;
        };

        const snapThumbStripToProjectIdx = (targetProjIdx, immediate = false) => {
            const total = mobileThumbItems.length;
            if (total === 0) return;
            if (cachedThumbCenters.length === 0) measureMobileThumbMetrics();

            const containerW = mobileThumbEl?.clientWidth || window.innerWidth;
            if (!isMobileInfinite) {
                setActiveThumbByIdx(targetProjIdx, false);
                thumbTargetPos = getScrollPosForThumbIdx(targetProjIdx);
                if (immediate) thumbScrollPos = thumbTargetPos;
                return;
            }

            const currentCenterInTrack = thumbScrollPos + containerW / 2;
            let bestCloneIdx = -1;
            let minDiff = Infinity;

            for (let i = 0; i < total; i++) {
                const item = mobileThumbItems[i];
                if (parseInt(item.dataset.projectIdx || "-1", 10) === targetProjIdx) {
                    const centerVal = (cachedThumbCenters && cachedThumbCenters[i] !== undefined)
                        ? cachedThumbCenters[i]
                        : (item.offsetLeft + item.offsetWidth / 2);
                    const diff = Math.abs(centerVal - currentCenterInTrack);
                    if (diff < minDiff) {
                        minDiff = diff;
                        bestCloneIdx = i;
                    }
                }
            }

            if (bestCloneIdx !== -1) {
                setActiveThumbByIdx(bestCloneIdx, false);
                thumbTargetPos = getScrollPosForThumbIdx(bestCloneIdx);
                if (immediate) {
                    thumbScrollPos = thumbTargetPos;
                    if (mobileThumbTrack) {
                        renderedThumbPos = thumbScrollPos;
                        mobileThumbTrack.style.transform = `translate3d(${(-thumbScrollPos).toFixed(2)}px, 0, 0)`;
                    }
                }
            }
        };

        const buildMobileGallery = (filteredTemplates) => {
            if (!mobileMainEl || !mobileThumbEl || !mobileThumbTrack) return;

            if (projectsThumbAspectTimer) {
                clearTimeout(projectsThumbAspectTimer);
                projectsThumbAspectTimer = null;
            }
            if (projectsMobileMainSyncTimer) {
                clearTimeout(projectsMobileMainSyncTimer);
                projectsMobileMainSyncTimer = null;
            }
            reclaimMobileVideos();
            isThumbTouching = false;
            isThumbCoasting = false;
            thumbVelocity = 0;
            renderedThumbPos = null;
            mobileThumbEl.classList.remove("is-scrubbing");

            mobileFilteredTemplates = filteredTemplates;
            mobileThumbItems = [];
            cachedThumbCenters = [];

            if (mobileMainSwiper) {
                try {
                    mobileMainSwiper.destroy(true, false);
                } catch (_) { }
                mobileMainSwiper = null;
            }
            if (mobileMainEl.swiper) {
                try {
                    mobileMainEl.swiper.destroy(true, false);
                } catch (_) { }
            }

            const mainWrapper = mobileMainEl.querySelector(".swiper-wrapper");
            if (!mainWrapper) return;

            mainWrapper.innerHTML = "";
            mobileThumbTrack.innerHTML = "";

            const count = filteredTemplates.length;
            if (count === 0) return;

            // 1. Determine targetProjIdx BEFORE building slides & Swiper so it starts immediately on the target project!
            let targetProjIdx = 0;
            let didFindRestored = false;
            if (activeMobileProjectIdx > 0 && activeMobileProjectIdx < count) {
                targetProjIdx = activeMobileProjectIdx;
            } else if (isRestoreFromDetail && (restoreSlug || restoreUrl || restoreNum)) {
                const foundIdx = filteredTemplates.findIndex((tpl) => {
                    const link = (tpl.querySelector(".project-link")?.getAttribute("href") || "").toLowerCase();
                    const tplSlug = link.split("/").filter(Boolean).pop() || "";
                    const numText = tpl.querySelector(".project-number-text, .project-num, .project-number")?.textContent?.trim() || "";
                    return (
                        (restoreSlug && (tplSlug === restoreSlug || link.includes(restoreSlug))) ||
                        (restoreUrl && (link.includes(restoreUrl) || restoreUrl.includes(link))) ||
                        (restoreNum && parseInt(numText, 10) === parseInt(restoreNum, 10))
                    );
                });
                if (foundIdx !== -1) {
                    targetProjIdx = foundIdx;
                    didFindRestored = true;
                }
            }

            activeMobileProjectIdx = targetProjIdx;
            updateMobileMeta(targetProjIdx);

            isMobileInfinite = count > MIN_LOOP_THRESHOLD;
            const mainRepeats = isMobileInfinite && count < 6 ? Math.ceil(6 / count) : 1;

            const mainFragment = document.createDocumentFragment();
            for (let r = 0; r < mainRepeats; r++) {
                filteredTemplates.forEach((tpl, idx) => {
                    const linkHref = tpl.querySelector(".project-link")?.getAttribute("href") || "#";
                    const imgEl = tpl.querySelector(".project-img") || tpl.querySelector("img");
                    const imgSrc = imgEl?.getAttribute("src") || "";
                    const imgSrcset = imgEl?.getAttribute("srcset") || "";

                    const validVid = getValidVideo(tpl);
                    const rawVidId = validVid?.getAttribute("data-video-id") || "";
                    const previewSrc = rawVidId ? getBunnyPreviewUrl(rawVidId) : "";

                    const isTargetSlide = idx === targetProjIdx ||
                        idx === (targetProjIdx + 1) % count ||
                        idx === (targetProjIdx - 1 + count) % count;
                    const mainSlide = document.createElement("div");
                    mainSlide.className = "swiper-slide";
                    mainSlide.setAttribute("data-project-idx", String(idx));
                    mainSlide.innerHTML = `
            <a href="${linkHref}" class="mobile-main-link">
              <div class="mobile-media-box">
                <img src="${imgSrc}" ${imgSrcset ? `srcset="${imgSrcset}"` : ""} loading="${isTargetSlide ? "eager" : "lazy"}" decoding="async" alt="" draggable="false" />
                ${previewSrc
                            ? `<video class="mobile-main-video" playsinline webkit-playsinline="true" muted loop preload="none" controlslist="nodownload" disablepictureinpicture oncontextmenu="return false;" draggable="false" data-preview-src="${previewSrc}"></video>`
                            : ""
                        }
              </div>
            </a>
          `;

                    // Bind click on mobile main link to preserve restoration data
                    const mainLink = mainSlide.querySelector(".mobile-main-link");
                    if (mainLink) {
                        mainLink.addEventListener("click", () => {
                            const href = mainLink.getAttribute("href") || "";
                            const slug = href.split("/").filter(Boolean).pop() || "";
                            const num = tpl.querySelector(".project-number-text, .project-num, .project-number")?.textContent?.trim() || "";
                            try {
                                sessionStorage.setItem("mg_restore_project_url", href);
                                if (slug) sessionStorage.setItem("mg_restore_project_slug", slug);
                                if (num) sessionStorage.setItem("mg_restore_project_num", num);
                                sessionStorage.setItem("mg_restore_from_detail", "true");
                                sessionStorage.setItem("mg_restore_filter_parent", activeParent);
                                sessionStorage.setItem("mg_restore_filter_sub", activeSub);
                            } catch (_) { }
                        }, { signal });
                    }

                    const slideImg = mainSlide.querySelector("img");
                    const mediaBox = mainSlide.querySelector(".mobile-media-box");
                    lockNaturalAspect(slideImg, mediaBox);
                    mainFragment.appendChild(mainSlide);
                });
            }
            mainWrapper.appendChild(mainFragment);

            // 2. Initialize Swiper directly with targetProjIdx
            if (typeof Swiper !== "undefined") {
                mobileMainSwiper = new Swiper(mobileMainEl, {
                    initialSlide: targetProjIdx,
                    loop: isMobileInfinite,
                    slidesPerView: 1,
                    spaceBetween: 0,
                    speed: 350,
                    grabCursor: true,
                    roundLengths: true,
                    observer: false,
                    observeParents: false
                });

                if (targetProjIdx > 0 && isMobileInfinite) {
                    try {
                        mobileMainSwiper.slideToLoop(targetProjIdx, 0, false);
                    } catch (_) { }
                }

                const handleMainSwipeChange = () => {
                    if (!section.classList.contains("is-marquee-paused")) {
                        syncMobileVideos();
                    }
                    if (isThumbTouching || isThumbCoasting) return;

                    let newProjIdx = typeof mobileMainSwiper.realIndex === "number" ? (mobileMainSwiper.realIndex % count) : -1;
                    if (newProjIdx < 0 || isNaN(newProjIdx)) {
                        const activeSlide = mobileMainSwiper.slides[mobileMainSwiper.activeIndex];
                        newProjIdx = activeSlide ? parseInt(activeSlide.getAttribute("data-project-idx") || "-1", 10) : -1;
                    }
                    if (newProjIdx < 0 || isNaN(newProjIdx)) newProjIdx = 0;

                    activeMobileProjectIdx = newProjIdx;
                    updateMobileMeta(newProjIdx);
                    snapThumbStripToProjectIdx(newProjIdx, false);
                };

                mobileMainSwiper.on("slideChange", handleMainSwipeChange);
                mobileMainSwiper.on("transitionStart", handleMainSwipeChange);
                mobileMainSwiper.on("transitionEnd", handleMainSwipeChange);
                mobileMainSwiper.on("slideChangeTransitionEnd", handleMainSwipeChange);
                mobileMainSwiper.on("touchStart", () => {
                    isThumbTouching = false;
                    isThumbCoasting = false;
                    thumbVelocity = 0;
                    if (isMarqueeDelayed) {
                        isMarqueeDelayed = false;
                        if (projectsMarqueeDelayTimer) {
                            clearTimeout(projectsMarqueeDelayTimer);
                            projectsMarqueeDelayTimer = null;
                        }
                    }
                    if (projectsMobileVideoTimer) {
                        clearTimeout(projectsMobileVideoTimer);
                        projectsMobileVideoTimer = null;
                    }
                });
            }

            // 3. Build scrubber strip thumbnails
            let thumbSetsNeeded = isMobileInfinite ? (count >= 25 ? 3 : Math.max(5, Math.ceil(36 / count) + 2)) : 1;
            if (isMobileInfinite && thumbSetsNeeded % 2 === 0) thumbSetsNeeded += 1;
            const thumbFragment = document.createDocumentFragment();
            let cloneIdxCounter = 0;
            const targetSet = Math.floor(thumbSetsNeeded / 2);

            const onThumbAspectReady = () => {
                if (projectsThumbAspectTimer) return;
                projectsThumbAspectTimer = setTimeout(() => {
                    projectsThumbAspectTimer = null;
                    if (signal.aborted) return;
                    measureMobileThumbMetrics();
                    if (!isThumbTouching && !isThumbCoasting && activeThumbCloneIdx >= 0) {
                        thumbTargetPos = getScrollPosForThumbIdx(activeThumbCloneIdx);
                    }
                }, 100);
            };

            const syncProjectAspectRatio = (projIdx, slug, img) => {
                if (!img || !img.naturalWidth || !img.naturalHeight) return;
                const aspect = `${img.naturalWidth} / ${img.naturalHeight}`;
                recordAssetAspect(img, aspect);
                let changed = false;
                for (let c = 0; c < thumbSetsNeeded; c++) {
                    const cloneItem = mobileThumbItems[c * count + projIdx];
                    if (cloneItem) {
                        const wrap = cloneItem.querySelector(".mobile-thumb-img-wrap");
                        if (wrap && wrap.style.aspectRatio !== aspect) {
                            wrap.style.aspectRatio = aspect;
                            changed = true;
                        }
                    }
                }
                if (changed) {
                    onThumbAspectReady();
                }
            };

            for (let s = 0; s < thumbSetsNeeded; s++) {
                filteredTemplates.forEach((tpl, idx) => {
                    const link = (tpl.querySelector(".project-link")?.getAttribute("href") || "").toLowerCase();
                    const tplSlug = link.split("/").filter(Boolean).pop() || "";
                    const imgEl = tpl.querySelector(".project-img") || tpl.querySelector("img");
                    const imgSrc = imgEl?.getAttribute("src") || "";
                    const imgSrcset = imgEl?.getAttribute("srcset") || "";
                    const numText = formatNum(tpl.querySelector(".project-number-text, .project-num, .project-number")?.textContent || "");

                    const knownAspect = getKnownAssetAspect(imgEl) ||
                        (imgEl && imgEl.naturalWidth && imgEl.naturalHeight ? `${imgEl.naturalWidth} / ${imgEl.naturalHeight}` : null);

                    const isNearTarget = (s === targetSet && Math.abs(idx - targetProjIdx) <= 10) ||
                        (targetProjIdx <= 6 && s === targetSet - 1 && idx >= count - 10) ||
                        (targetProjIdx >= count - 7 && s === targetSet + 1 && idx <= 9);
                    const item = document.createElement("div");
                    item.className = "mobile-thumb-item";
                    item.dataset.projectIdx = String(idx);
                    item.dataset.cloneIdx = String(cloneIdxCounter);
                    item.innerHTML = `
            <div class="mobile-thumb-num">${numText}</div>
            <div class="mobile-thumb-img-wrap"${knownAspect ? ` style="aspect-ratio: ${knownAspect};"` : ""}>
              <img src="${imgSrc}" ${imgSrcset ? `srcset="${imgSrcset}" sizes="160px"` : ""} loading="${isNearTarget ? "eager" : "lazy"}" decoding="async" alt="" draggable="false" />
            </div>
          `;

                    const thumbImg = item.querySelector("img");
                    const thumbWrap = item.querySelector(".mobile-thumb-img-wrap");
                    if (knownAspect) {
                        thumbWrap.style.aspectRatio = knownAspect;
                    } else if (imgEl && imgEl.naturalWidth && imgEl.naturalHeight) {
                        thumbWrap.style.aspectRatio = `${imgEl.naturalWidth} / ${imgEl.naturalHeight}`;
                    } else {
                        lockNaturalAspect(thumbImg, thumbWrap, () => syncProjectAspectRatio(idx, tplSlug, thumbImg));
                    }

                    thumbFragment.appendChild(item);
                    mobileThumbItems.push(item);
                    cloneIdxCounter += 1;
                });
            }

            mobileThumbTrack.appendChild(thumbFragment);

            // 4. Synchronously position the active thumbnail
            const initialCloneIdx = isMobileInfinite
                ? Math.floor(thumbSetsNeeded / 2) * count + targetProjIdx
                : targetProjIdx;

            activeThumbCloneIdx = initialCloneIdx;
            if (mobileThumbItems[initialCloneIdx]) {
                mobileThumbItems[initialCloneIdx].classList.add("is-active");
            }

            measureMobileThumbMetrics();
            if (cachedThumbCenters.length > 0) {
                thumbTargetPos = getScrollPosForThumbIdx(initialCloneIdx);
                thumbScrollPos = thumbTargetPos;
                renderedThumbPos = thumbScrollPos;
                mobileThumbTrack.style.transform = `translate3d(${(-thumbScrollPos).toFixed(2)}px, 0, 0)`;
            }

            // 5. Post-layout sync verification
            requestAnimationFrame(() => {
                measureMobileThumbMetrics();
                if (mobileThumbItems[initialCloneIdx]) {
                    setActiveThumbByIdx(initialCloneIdx, false);
                    if (cachedThumbCenters.length > 0) {
                        thumbTargetPos = getScrollPosForThumbIdx(initialCloneIdx);
                        thumbScrollPos = thumbTargetPos;
                        renderedThumbPos = thumbScrollPos;
                        mobileThumbTrack.style.transform = `translate3d(${(-thumbScrollPos).toFixed(2)}px, 0, 0)`;
                    }
                }
                if (mobileMainSwiper && !mobileMainSwiper.destroyed) {
                    if (targetProjIdx > 0 && isMobileInfinite && mobileMainSwiper.realIndex !== targetProjIdx) {
                        try {
                            mobileMainSwiper.slideToLoop(targetProjIdx, 0, false);
                        } catch (_) { }
                    }
                    mobileMainSwiper.update();
                }
                if (isRestoreFromDetail && (didFindRestored || !scope.querySelector(".w-pagination-next[href]"))) {
                    clearRestorationState();
                }
                if (isMobileLayout() && !section.classList.contains("is-marquee-paused")) {
                    syncMobileVideos(true);
                }
            });
        };

        if (mobileThumbEl) {
            let touchedThumbItem = null;
            let touchedThumbWasActive = false;

            mobileThumbEl.addEventListener("pointerdown", (e) => {
                if (!isMobileLayout()) return;
                if (isMarqueeDelayed) {
                    isMarqueeDelayed = false;
                    if (projectsMarqueeDelayTimer) {
                        clearTimeout(projectsMarqueeDelayTimer);
                        projectsMarqueeDelayTimer = null;
                    }
                }
                if (projectsMobileVideoTimer) {
                    clearTimeout(projectsMobileVideoTimer);
                    projectsMobileVideoTimer = null;
                }
                if (cachedThumbCenters.length === 0) measureMobileThumbMetrics();
                isThumbTouching = true;
                isThumbCoasting = false;
                thumbVelocity = 0;
                mobileThumbEl.classList.add("is-scrubbing");
                thumbTouchStartX = e.clientX;
                thumbLastTouchX = e.clientX;
                thumbLastTouchTime = performance.now();
                thumbDragTotalDist = 0;
                thumbTargetPos = thumbScrollPos;

                touchedThumbItem = e.target.closest(".mobile-thumb-item") || document.elementFromPoint(e.clientX, e.clientY)?.closest(".mobile-thumb-item");
                touchedThumbWasActive = Boolean(
                    touchedThumbItem && touchedThumbItem.classList.contains("is-active")
                );

                mobileThumbEl.setPointerCapture?.(e.pointerId);
            }, { signal });

            mobileThumbEl.addEventListener("pointermove", (e) => {
                if (!isThumbTouching) return;
                const now = performance.now();
                const dt = Math.max(4, now - thumbLastTouchTime);
                const dx = e.clientX - thumbLastTouchX;

                thumbLastTouchX = e.clientX;
                thumbLastTouchTime = now;
                thumbDragTotalDist += Math.abs(dx);

                thumbScrollPos = clampBoundedMobileThumbPos(thumbScrollPos - dx);
                thumbTargetPos = thumbScrollPos;
                const instantVel = (-dx / dt) * 15;
                thumbVelocity = Math.max(-42, Math.min(42, thumbVelocity * 0.4 + instantVel * 0.6));
            }, { signal });

            const endThumbTouch = (e) => {
                if (!isThumbTouching) return;
                isThumbTouching = false;
                if (performance.now() - thumbLastTouchTime > 80) {
                    thumbVelocity = 0;
                }
                try {
                    if (mobileThumbEl.hasPointerCapture?.(e.pointerId)) {
                        mobileThumbEl.releasePointerCapture(e.pointerId);
                    }
                } catch (_) { }

                const wasActive = touchedThumbWasActive;
                const touchedItem = touchedThumbItem;
                touchedThumbWasActive = false;
                touchedThumbItem = null;

                if (e.type !== "pointercancel" && thumbDragTotalDist < 6) {
                    const tappedItem = document.elementFromPoint(e.clientX, e.clientY)?.closest(".mobile-thumb-item") || touchedItem;
                    if (tappedItem && tappedItem.dataset.cloneIdx !== undefined) {
                        const tappedIdx = parseInt(tappedItem.dataset.cloneIdx, 10);

                        // ONLY navigate if this thumbnail was ALREADY active when the tap started
                        if (wasActive && (tappedItem === touchedItem || tappedItem.classList.contains("is-active"))) {
                            mobileThumbEl.classList.remove("is-scrubbing");
                            navigateToProject(activeMobileProjectIdx);
                            return;
                        }

                        // Inactive item tapped: activate and center it. NEVER navigate to project page!
                        isThumbCoasting = false;
                        thumbVelocity = 0;
                        mobileThumbEl.classList.remove("is-scrubbing");
                        setActiveThumbByIdx(tappedIdx, true);
                        thumbTargetPos = getScrollPosForThumbIdx(tappedIdx);
                        syncMobileVideos();
                        return;
                    }
                }

                if (Math.abs(thumbVelocity) > 1.2) {
                    isThumbCoasting = true;
                } else {
                    isThumbCoasting = false;
                    mobileThumbEl.classList.remove("is-scrubbing");
                    if (projectsMobileMainSyncTimer) {
                        clearTimeout(projectsMobileMainSyncTimer);
                        projectsMobileMainSyncTimer = null;
                    }
                    const centerIdx = findCenterThumbIdx();
                    if (centerIdx !== -1) {
                        setActiveThumbByIdx(centerIdx, true);
                        syncMobileMainToProject(activeMobileProjectIdx);
                        thumbTargetPos = getScrollPosForThumbIdx(centerIdx);
                    }
                    syncMobileVideos();
                }
            };

            mobileThumbEl.addEventListener("pointerup", endThumbTouch, { signal });
            mobileThumbEl.addEventListener("pointercancel", endThumbTouch, { signal });

            mobileThumbEl.addEventListener("click", (e) => {
                e.preventDefault();
            }, { signal });
        }

        let wasTransitioning = false;
        let wasMarqueePaused = false;

        const animateGallery = (now) => {
            if (window.__mgIsTransitioning) {
                wasTransitioning = true;
                lastFrameTime = now;
                mobileLastFrameTime = now;
                projectsRafId = requestAnimationFrame(animateGallery);
                return;
            }

            if (wasTransitioning) {
                wasTransitioning = false;
                startMarqueeDelay();
            }

            const isMarqueePausedClass = section.classList.contains("is-marquee-paused");
            if (isMarqueePausedClass) {
                wasMarqueePaused = true;
            } else if (wasMarqueePaused) {
                wasMarqueePaused = false;
                startMarqueeDelay();
            }

            const mobileDt = Math.min(34, Math.max(4, now - mobileLastFrameTime));
            mobileLastFrameTime = now;
            const mobileDtScale = mobileDt / 16.667;

            animateDesktop(now);

            if (isMobileLayout() && mobileThumbTrack && mobileThumbItems.length > 0) {
                // When section is paused during page transition, freeze thumb strip to eliminate stutter & frame drops
                if (section.classList.contains("is-marquee-paused")) {
                    if (renderedThumbPos === null || Math.abs(renderedThumbPos - thumbScrollPos) > 0.05) {
                        renderedThumbPos = thumbScrollPos;
                        mobileThumbTrack.style.transform = `translate3d(${(-thumbScrollPos).toFixed(2)}px, 0, 0)`;
                    }
                    projectsRafId = requestAnimationFrame(animateGallery);
                    return;
                }

                if (cachedThumbCenters.length === 0) {
                    measureMobileThumbMetrics();
                    if (cachedThumbCenters.length > 0 && activeThumbCloneIdx >= 0) {
                        thumbTargetPos = getScrollPosForThumbIdx(activeThumbCloneIdx);
                        thumbScrollPos = thumbTargetPos;
                        renderedThumbPos = thumbScrollPos;
                        mobileThumbTrack.style.transform = `translate3d(${(-thumbScrollPos).toFixed(2)}px, 0, 0)`;
                        syncMobileVideos();
                    }
                }

                if (isThumbTouching) {
                    const centerIdx = findCenterThumbIdx();
                    if (centerIdx !== -1) setActiveThumbByIdx(centerIdx, true);
                } else if (isThumbCoasting) {
                    thumbScrollPos = clampBoundedMobileThumbPos(thumbScrollPos + thumbVelocity * mobileDtScale);
                    thumbTargetPos = thumbScrollPos;
                    thumbVelocity *= Math.pow(0.90, mobileDtScale);

                    const centerIdx = findCenterThumbIdx();
                    if (centerIdx !== -1) setActiveThumbByIdx(centerIdx, true);

                    if (Math.abs(thumbVelocity) < 0.8 || !isMobileInfinite) {
                        isThumbCoasting = false;
                        thumbVelocity = 0;
                        mobileThumbEl?.classList.remove("is-scrubbing");
                        if (projectsMobileMainSyncTimer) {
                            clearTimeout(projectsMobileMainSyncTimer);
                            projectsMobileMainSyncTimer = null;
                        }
                        if (centerIdx !== -1) {
                            setActiveThumbByIdx(centerIdx, true);
                            syncMobileMainToProject(activeMobileProjectIdx);
                            thumbTargetPos = getScrollPosForThumbIdx(centerIdx);
                        }
                        syncMobileVideos();
                    }
                } else {
                    const dist = thumbTargetPos - thumbScrollPos;
                    if (Math.abs(dist) > 0.15) {
                        const snapAlpha = 1 - Math.pow(1 - 0.18, mobileDtScale);
                        thumbScrollPos += dist * snapAlpha;
                    } else {
                        thumbScrollPos = thumbTargetPos;
                    }
                }

                if (isMobileInfinite && thumbSingleSetWidth > 0) {
                    const count = mobileFilteredTemplates.length;
                    const numSets = count > 0 ? Math.floor(mobileThumbItems.length / count) : 0;
                    if (numSets >= 3) {
                        const centerSet = Math.floor(numSets / 2);
                        const containerW = mobileThumbEl?.clientWidth || window.innerWidth;
                        const setCenterStart = mobileThumbItems[centerSet * count]?.offsetLeft || (centerSet * thumbSingleSetWidth);
                        const minBound = setCenterStart - thumbSingleSetWidth * 0.5 - containerW / 2;
                        const maxBound = setCenterStart + thumbSingleSetWidth * 1.5 - containerW / 2;
                        let wrapped = false;
                        if (thumbScrollPos > maxBound) {
                            const setsToShift = Math.ceil((thumbScrollPos - maxBound) / thumbSingleSetWidth);
                            thumbScrollPos -= setsToShift * thumbSingleSetWidth;
                            thumbTargetPos -= setsToShift * thumbSingleSetWidth;
                            wrapped = true;
                        } else if (thumbScrollPos < minBound) {
                            const setsToShift = Math.ceil((minBound - thumbScrollPos) / thumbSingleSetWidth);
                            thumbScrollPos += setsToShift * thumbSingleSetWidth;
                            thumbTargetPos += setsToShift * thumbSingleSetWidth;
                            wrapped = true;
                        }
                        if (wrapped) {
                            const centerIdx = findCenterThumbIdx();
                            if (centerIdx !== -1) setActiveThumbByIdx(centerIdx, false);
                        }
                    }
                }

                if (renderedThumbPos === null || Math.abs(renderedThumbPos - thumbScrollPos) > 0.05) {
                    renderedThumbPos = thumbScrollPos;
                    mobileThumbTrack.style.transform = `translate3d(${(-thumbScrollPos).toFixed(2)}px, 0, 0)`;
                }
            }

            projectsRafId = requestAnimationFrame(animateGallery);
        };

        // Filter Logic
        const parentFilterBtns = scope.querySelectorAll(".filter-btn");
        const subFilterBtns = scope.querySelectorAll(".sub-btn");
        let activeParent = restoredFilterParent ? canonicalizeType(restoredFilterParent) : "all";
        let activeSub = restoredFilterSub ? normalize(restoredFilterSub) : "all";

        const syncSubFilterVisibility = () => {
            if (!subFilterList) return;
            const isParentAll = activeParent === "all";
            subFilterList.classList.toggle("is-visible", !isParentAll);
        };

        const cardMatchesParent = (card, parentType) => {
            if (parentType === "all") return true;
            const types = (card.dataset.normalizedTypes || "").split("|").filter(Boolean);
            return types.includes(parentType);
        };

        const updateAvailableSubFilterButtons = () => {
            if (activeParent === "all") return;
            const availableTags = new Set();
            masterCards.forEach((card) => {
                if (cardMatchesParent(card, activeParent)) {
                    const subs = (card.dataset.normalizedSubs || "").split("|").filter(Boolean);
                    subs.forEach((s) => availableTags.add(s));
                }
            });

            subFilterBtns.forEach((btn) => {
                const rawSub = btn.getAttribute("data-sub") || btn.textContent;
                const normSub = normalize(rawSub);
                if (normSub === "all") {
                    btn.style.display = "";
                    return;
                }
                const itemWrap = btn.closest(".w-dyn-item") || btn;
                const isAvailable = availableTags.has(normSub);
                itemWrap.style.display = isAvailable ? "" : "none";
            });
        };

        const resetSubFilterToAll = () => {
            activeSub = "all";
            subFilterBtns.forEach((b) => {
                const rawSub = b.getAttribute("data-sub") || b.textContent;
                const isAll = normalize(rawSub) === "all";
                b.classList.toggle("is-active", isAll);
            });
        };

        let currentFiltered = [];
        let isDesktopBuilt = false;
        let isMobileBuilt = false;

        const buildActiveLayout = (filtered, options = {}) => {
            if (isMobileLayout()) {
                reclaimDesktopVideos();
                buildMobileGallery(filtered);
                isMobileBuilt = true;
                isDesktopBuilt = false;
            } else {
                reclaimMobileVideos();
                buildDesktopLoop(filtered, options);
                isDesktopBuilt = true;
                isMobileBuilt = false;
            }
        };

        const applyFilters = (options = {}) => {
            const filteredSeen = new Set();
            const filtered = masterCards.filter((card) => {
                const key = card.dataset.uniqueKey || "";
                if (key && filteredSeen.has(key)) return false;

                const subs = (card.dataset.normalizedSubs || "").split("|").filter(Boolean);

                const matchParent = cardMatchesParent(card, activeParent);
                const matchSub = activeSub === "all" || subs.includes(activeSub);

                if (matchParent && matchSub) {
                    if (key) filteredSeen.add(key);
                    return true;
                }
                return false;
            });

            currentFiltered = filtered;
            activeFilteredCount = filtered.length;
            buildActiveLayout(filtered, options);
            if (!options.preserveAnchor) {
                startMarqueeDelay();
            }
        };

        parentFilterBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                clearRestorationState();
                userHasInteractedDesktop = false;
                hasMarqueeMoved = false;
                activeMobileProjectIdx = 0;
                parentFilterBtns.forEach((b) => b.classList.remove("is-active"));
                btn.classList.add("is-active");

                const rawFilter = btn.getAttribute("data-filter") || btn.textContent;
                activeParent = canonicalizeType(rawFilter);

                resetSubFilterToAll();
                syncSubFilterVisibility();
                updateAvailableSubFilterButtons();
                applyFilters({ preserveAnchor: false });
            }, { signal });
        });

        subFilterBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                clearRestorationState();
                userHasInteractedDesktop = false;
                hasMarqueeMoved = false;
                activeMobileProjectIdx = 0;
                subFilterBtns.forEach((b) => b.classList.remove("is-active"));
                btn.classList.add("is-active");

                const rawSub = btn.getAttribute("data-sub") || btn.textContent;
                activeSub = normalize(rawSub);
                applyFilters({ preserveAnchor: false });
            }, { signal });
        });

        if (activeParent !== "all" || activeSub !== "all") {
            parentFilterBtns.forEach((b) => {
                const rawFilter = b.getAttribute("data-filter") || b.textContent;
                b.classList.toggle("is-active", canonicalizeType(rawFilter) === activeParent);
            });
            subFilterBtns.forEach((b) => {
                const rawSub = b.getAttribute("data-sub") || b.textContent;
                b.classList.toggle("is-active", normalize(rawSub) === activeSub);
            });
        }

        syncSubFilterVisibility();
        updateAvailableSubFilterButtons();
        applyFilters({ preserveAnchor: false });
        projectsRafId = requestAnimationFrame(animateGallery);

        const fetchRemainingPages = async () => {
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

            const nextLink = scope.querySelector(".w-pagination-next[href], a.w-pagination-next[href]");
            if (!nextLink || (cachedPaginationState.complete && cachedPaginationState.path === currentPagePath)) {
                return;
            }

            let nextPageUrl = resolveUrl(nextLink.getAttribute("href") || "");
            const visitedUrls = new Set([window.location.href, window.location.origin + window.location.pathname]);
            let completedCleanly = true;

            const rebuildCardsByKeyMap = () => {
                cardsByUniqueKey.clear();
                trackCards.forEach((card, idx) => {
                    card.dataset.trackIdx = String(idx);
                    const key = card.dataset.uniqueKey || getCardKey(card);
                    if (key) {
                        card.dataset.uniqueKey = key;
                        let list = cardsByUniqueKey.get(key);
                        if (!list) {
                            list = [];
                            cardsByUniqueKey.set(key, list);
                        }
                        list.push(card);
                    }
                });
            };

            while (nextPageUrl && !visitedUrls.has(nextPageUrl)) {
                visitedUrls.add(nextPageUrl);
                try {
                    const resp = await fetch(nextPageUrl, { signal });
                    if (!resp.ok) {
                        completedCleanly = false;
                        break;
                    }
                    const html = await resp.text();
                    const doc = new DOMParser().parseFromString(html, "text/html");
                    const newCandidateCards = Array.from(
                        doc.querySelectorAll(".projects-track > .project-card, .projects-track > .w-dyn-item, .projects-track-wrapper .projects-track > div, .project-card")
                    );
                    const newAddedClones = [];

                    newCandidateCards.forEach((card) => {
                        if (!card.classList.contains("project-card") && !card.classList.contains("w-dyn-item")) return;
                        if (card.getAttribute("aria-hidden") === "true") return;
                        if (!card.querySelector(".project-link") && !card.querySelector(".project-media-wrap") && !card.querySelector("img")) return;

                        const key = getCardKey(card);
                        if (!key || key === "||") return;
                        if (seenProjectKeys.has(key)) return;
                        seenProjectKeys.add(key);
                        card.dataset.uniqueKey = key;

                        if (typeof window.__mgNormalizeTypography === "function") {
                            window.__mgNormalizeTypography(card);
                        }
                        prepareCard(card);
                        const clone = card.cloneNode(true);
                        newAddedClones.push(clone);
                    });

                    if (newAddedClones.length > 0) {
                        const addedCount = newAddedClones.length;

                        const commitPagination = () => {
                            const maxPrevSeq = masterCards.reduce((mx, c) => {
                                const seq = getCardSequence(c);
                                return seq < 999999 ? Math.max(mx, seq) : mx;
                            }, 0);
                            const minNewSeq = newAddedClones.reduce((mn, c) => Math.min(mn, getCardSequence(c)), Infinity);
                            const allNewStrictlyAfter = minNewSeq >= maxPrevSeq;

                            newAddedClones.forEach((clone) => {
                                masterCards.push(clone);
                                const key = clone.dataset.uniqueKey || "";
                                if (key) masterCardByUniqueKey.set(key, clone);
                                if (!cachedPaginationState.cards.some((c) => c.dataset.uniqueKey === key)) {
                                    cachedPaginationState.cards.push(clone.cloneNode(true));
                                }
                            });
                            masterCards.sort((a, b) => getCardSequence(a) - getCardSequence(b));
                            activeFilteredCount = masterCards.length;
                            isDesktopInfinite = activeFilteredCount > MIN_LOOP_THRESHOLD;
                            updateAvailableSubFilterButtons();

                            if (!isMobileLayout()) {
                                const wasLockedAtStart = isInitialScrollLocked();
                                const prevCount = masterCards.length - addedCount;
                                const neededSets = computeDesktopSetsNeeded(activeFilteredCount);
                                const canInsertInPlace =
                                    activeParent === "all" &&
                                    activeSub === "all" &&
                                    isDesktopInfinite &&
                                    allNewStrictlyAfter &&
                                    neededSets === currentSetCount &&
                                    trackCards.length === prevCount * currentSetCount &&
                                    addedCount > 0;

                                if (canInsertInPlace) {
                                    newAddedClones.sort((a, b) => getCardSequence(a) - getCardSequence(b));
                                    const prevHoveredCard = hoveredCardIndex >= 0 ? trackCards[hoveredCardIndex] : null;
                                    const savedAnchor = !wasLockedAtStart ? getFirstVisibleCardAnchor() : null;
                                    currentFiltered = masterCards.slice();

                                    for (let s = currentSetCount - 1; s >= 0; s--) {
                                        const insertIdx = (s + 1) * prevCount;
                                        const newClonesForSet = [];
                                        newAddedClones.forEach((tpl) => {
                                            const clone = tpl.cloneNode(true);
                                            clone.dataset.setIndex = String(s);
                                            if (s > 0) clone.setAttribute("aria-hidden", "true");
                                            if (s === 1) clone.setAttribute("data-initial-visible", "true");
                                            bindDesktopCard(clone);
                                            newClonesForSet.push(clone);
                                        });
                                        trackCards.splice(insertIdx, 0, ...newClonesForSet);
                                    }

                                    rebuildCardsByKeyMap();
                                    if (prevHoveredCard) {
                                        const nextHoveredIdx = Number(prevHoveredCard.dataset.trackIdx);
                                        hoveredCardIndex = !isNaN(nextHoveredIdx) && trackCards[nextHoveredIdx] === prevHoveredCard
                                            ? nextHoveredIdx
                                            : trackCards.indexOf(prevHoveredCard);
                                        if (hoveredCardIndex === -1) {
                                            track.classList.remove("is-hovering-card");
                                        }
                                    }
                                    initialFirstCardIndex = isDesktopInfinite ? activeFilteredCount : 0;

                                    // Keep the Set 0 tail immediately left of 01 eager so wrap boundary stays ready
                                    for (let k = Math.max(0, activeFilteredCount - 4); k < activeFilteredCount; k++) {
                                        const tailImg = trackCards[k]?.querySelector(".project-img, img");
                                        if (tailImg) tailImg.setAttribute("loading", "eager");
                                    }

                                    measureDesktopMetrics({
                                        preserveAnchor: Boolean(savedAnchor),
                                        customAnchor: savedAnchor,
                                        forceInitialReset: wasLockedAtStart
                                    });

                                    if (isRestoreFromDetail) {
                                        const restored = getRestoredScrollPos();
                                        if (restored !== null) {
                                            scrollPos = restored;
                                            targetPos = restored;
                                            rawTargetPos = restored;
                                            userHasInteractedDesktop = true;
                                            track.classList.remove("is-at-start");
                                            syncTrackTransform();
                                            clearRestorationState();
                                        }
                                    } else if (wasLockedAtStart) {
                                        track.classList.add("is-at-start");
                                    }
                                    checkHeaderCollisions();
                                    scheduleLookaheadPreload(60);
                                    scheduleDesktopVideoSync(60);
                                    return;
                                }

                                applyFilters({ preserveAnchor: !wasLockedAtStart });
                                if (isRestoreFromDetail) {
                                    const restored = getRestoredScrollPos();
                                    if (restored !== null) {
                                        scrollPos = restored;
                                        targetPos = restored;
                                        rawTargetPos = restored;
                                        userHasInteractedDesktop = true;
                                        track.classList.remove("is-at-start");
                                        syncTrackTransform();
                                        clearRestorationState();
                                    }
                                }
                                checkHeaderCollisions();
                                scheduleLookaheadPreload(60);
                            } else {
                                applyFilters({ preserveAnchor: false });
                            }
                        };

                        const isTransitioning = Boolean(
                            window.__mgIsTransitioning ||
                            window.__mgEnteringFromHome ||
                            (section && section.classList.contains("is-marquee-paused"))
                        );

                        if (isTransitioning) {
                            let committed = false;
                            let commitTimer = null;
                            const doCommit = () => {
                                if (commitTimer) {
                                    clearTimeout(commitTimer);
                                    projectsPaginationCommitTimers.delete(commitTimer);
                                    commitTimer = null;
                                }
                                if (committed || signal.aborted) return;
                                committed = true;
                                commitPagination();
                            };
                            window.addEventListener("mg-transition-complete", doCommit, { once: true, signal });
                            commitTimer = setTimeout(() => {
                                projectsPaginationCommitTimers.delete(commitTimer);
                                commitTimer = null;
                                if (!committed && !signal.aborted && !window.__mgIsTransitioning) {
                                    doCommit();
                                }
                            }, 3200);
                            projectsPaginationCommitTimers.add(commitTimer);
                        } else {
                            commitPagination();
                        }
                    }

                    const nextInDoc = doc.querySelector(".w-pagination-next[href], a.w-pagination-next[href]");
                    nextPageUrl = nextInDoc ? resolveUrl(nextInDoc.getAttribute("href") || "") : null;
                } catch (err) {
                    completedCleanly = false;
                    if (err?.name === "AbortError") break;
                    console.warn("[Projects] Pagination fetch error:", err);
                    break;
                }
            }

            if (completedCleanly) {
                cachedPaginationState.complete = true;
                if (isRestoreFromDetail && !window.__mgIsTransitioning) {
                    clearRestorationState();
                }
            }
        };

        fetchRemainingPages();

        const revealGalleryWhenReady = () => {
            const hasPendingPagination = !cachedPaginationState.complete && Boolean(scope.querySelector(".w-pagination-next[href]"));

            const reveal = () => {
                if (signal.aborted || isGalleryRevealed) return;
                if (projectsRevealSafetyTimer) {
                    clearTimeout(projectsRevealSafetyTimer);
                    projectsRevealSafetyTimer = null;
                }
                if (!isMobileLayout()) {
                    measureDesktopMetrics({ preserveAnchor: false, forceInitialReset: true });
                    const restored = getRestoredScrollPos();
                    if (restored !== null) {
                        scrollPos = restored;
                        targetPos = restored;
                        rawTargetPos = restored;
                        userHasInteractedDesktop = true;
                        track.classList.remove("is-at-start");
                        syncTrackTransform();
                        clearRestorationState();
                    } else {
                        if (!isRestoreFromDetail || !hasPendingPagination) {
                            clearRestorationState();
                        }
                        if (!userHasInteractedDesktop) {
                            const initPos = getInitialScrollPos();
                            scrollPos = initPos;
                            targetPos = initPos;
                            rawTargetPos = initPos;
                            syncTrackTransform();
                        }
                    }
                    checkHeaderCollisions();
                } else {
                    measureMobileThumbMetrics();
                    if (mobileMainSwiper && !mobileMainSwiper.destroyed) {
                        mobileMainSwiper.update();
                    }
                }

                isGalleryRevealed = true;
                section.classList.add("is-ready");
                section.classList.add("is-marquee-active");
                startMarqueeDelay();
                scheduleLookaheadPreload(120);
                if (isMobileLayout()) {
                    syncMobileVideos(true);
                } else {
                    scheduleDesktopVideoSync(60);
                }
            };

            const getInitialDecodeTasks = () => {
                if (isMobileLayout()) return [];
                const activeStart = isDesktopInfinite ? activeFilteredCount : 0;
                const headCards = trackCards.slice(activeStart, activeStart + 6);
                const tailCards = isDesktopInfinite && activeFilteredCount > 2
                    ? trackCards.slice(Math.max(0, activeFilteredCount - 2), activeFilteredCount)
                    : [];
                const targets = [...headCards, ...tailCards];
                return targets.map((card) => {
                    const img = card.querySelector(".project-img") || card.querySelector("img");
                    if (!img) return Promise.resolve();
                    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
                    if (typeof img.decode === "function") {
                        const timeoutCap = new Promise((res) => setTimeout(res, 600));
                        return Promise.race([img.decode(), timeoutCap]).catch(() => { });
                    }
                    return new Promise((res) => {
                        const done = () => res();
                        img.addEventListener("load", done, { once: true, signal });
                        img.addEventListener("error", done, { once: true, signal });
                        setTimeout(done, 600);
                    });
                });
            };

            // If section was already prepared by page transition or returning from project detail, keep stage visible immediately
            // while still locking initial card metrics as visible images finish decoding.
            if (isRestoreFromDetail || section.classList.contains("is-ready")) {
                reveal();
                const decodeTasks = getInitialDecodeTasks();
                if (decodeTasks.length) {
                    Promise.allSettled(decodeTasks).then(() => {
                        if (!signal.aborted && !isMobileLayout() && projectsScope) {
                            measureDesktopMetrics({ preserveAnchor: true });
                            checkHeaderCollisions();
                        }
                    });
                }
                return;
            }

            if (!isMobileLayout()) {
                const decodeTasks = getInitialDecodeTasks();
                if (projectsRevealSafetyTimer) clearTimeout(projectsRevealSafetyTimer);
                projectsRevealSafetyTimer = setTimeout(() => {
                    projectsRevealSafetyTimer = null;
                    reveal();
                }, 420);
                Promise.allSettled(decodeTasks).then(() => {
                    if (projectsRevealSafetyTimer) {
                        clearTimeout(projectsRevealSafetyTimer);
                        projectsRevealSafetyTimer = null;
                    }
                    reveal();
                });
            } else {
                reveal();
            }
        };

        revealGalleryWhenReady();

        let lastLayoutIsMobile = isMobileLayout();
        window.addEventListener("resize", () => {
            const currentIsMobile = isMobileLayout();

            if (currentIsMobile !== lastLayoutIsMobile) {
                lastLayoutIsMobile = currentIsMobile;
                const filteredToUse = currentFiltered.length ? currentFiltered : masterCards;
                if (currentIsMobile) {
                    reclaimDesktopVideos();
                    if (!isMobileBuilt) {
                        buildMobileGallery(filteredToUse);
                        isMobileBuilt = true;
                    }
                } else {
                    reclaimMobileVideos();
                    if (!isDesktopBuilt) {
                        buildDesktopLoop(filteredToUse, { preserveAnchor: false });
                        isDesktopBuilt = true;
                    }
                }
            }

            if (!currentIsMobile) {
                cachedTrackGap = null;
                measureDesktopMetrics({ preserveAnchor: true });
                checkHeaderCollisions();
                if (hoveredCardIndex !== -1 && trackCards[hoveredCardIndex]) {
                    startHeaderMarquee(trackCards[hoveredCardIndex], true);
                }
                scheduleDesktopVideoSync(60);
            } else {
                measureMobileThumbMetrics();
                if (mobileMainSwiper && !mobileMainSwiper.destroyed) {
                    mobileMainSwiper.update();
                }
                if (activeThumbCloneIdx >= 0 && cachedThumbCenters.length > 0) {
                    thumbTargetPos = getScrollPosForThumbIdx(activeThumbCloneIdx);
                    thumbScrollPos = thumbTargetPos;
                    if (mobileThumbTrack) {
                        renderedThumbPos = thumbScrollPos;
                        mobileThumbTrack.style.transform = `translate3d(${(-thumbScrollPos).toFixed(2)}px, 0, 0)`;
                    }
                }
                if (!section.classList.contains("is-marquee-paused")) {
                    syncMobileVideos(true);
                }
            }
        }, { signal });

        if ("ResizeObserver" in window) {
            const stageEl = scope.querySelector(".desktop-gallery-stage") || trackWrapper;
            if (stageEl) {
                projectsResizeObserver = new ResizeObserver(() => {
                    if (!isMobileLayout()) {
                        scheduleMetricsRecalc();
                    }
                });
                projectsResizeObserver.observe(stageEl);
            }
        }

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                if (!signal.aborted && !isMobileLayout() && projectsScope) {
                    measureDesktopMetrics({ preserveAnchor: true });
                }
            }).catch(() => { });
        }

        window.addEventListener("mg-transition-complete", () => {
            if (isMobileLayout()) {
                syncMobileVideos(true);
            } else {
                measureDesktopMetrics({ preserveAnchor: true });
                checkHeaderCollisions();
                scheduleLookaheadPreload(60);
                scheduleDesktopVideoSync(0);
            }
        }, { signal });
    }

    function destroyProjects() {
        for (let i = 0; i < activeDesktopVideoPool.length; i++) {
            const entry = activeDesktopVideoPool[i];
            if (entry) reclaimVideoElement(entry.video, entry.card);
        }
        activeDesktopVideoPool.length = 0;

        for (let i = 0; i < activeMobileVideoPool.length; i++) {
            const entry = activeMobileVideoPool[i];
            if (entry) reclaimVideoElement(entry.video, entry.slide);
        }
        activeMobileVideoPool.length = 0;

        if (activeHeaderMarqueeTimeline) {
            try { activeHeaderMarqueeTimeline.kill(); } catch (_) { }
            activeHeaderMarqueeTimeline = null;
        }
        if (activeHeaderMarqueeResetTween) {
            try { activeHeaderMarqueeResetTween.kill(); } catch (_) { }
            activeHeaderMarqueeResetTween = null;
            activeHeaderMarqueeResetCard = null;
        }
        activeHeaderMarqueeCard = null;
        if (mobileMainSwiper) {
            try {
                mobileMainSwiper.destroy(true, false);
            } catch (_) { }
            mobileMainSwiper = null;
        }
        const oldMainEl = projectsScope?.querySelector(".mobile-main-swiper") || document.querySelector(".mobile-main-swiper");
        if (oldMainEl && oldMainEl.swiper) {
            try {
                oldMainEl.swiper.destroy(true, false);
            } catch (_) { }
        }
        if (projectsScope) {
            projectsScope._isProjectsMounted = false;
            projectsScope = null;
        }
        if (projectsRafId) {
            cancelAnimationFrame(projectsRafId);
            projectsRafId = null;
        }
        if (projectsAbortController) {
            projectsAbortController.abort();
            projectsAbortController = null;
        }
        if (projectsResizeObserver) {
            projectsResizeObserver.disconnect();
            projectsResizeObserver = null;
        }
        if (projectsMarqueeDelayTimer) {
            clearTimeout(projectsMarqueeDelayTimer);
            projectsMarqueeDelayTimer = null;
        }
        if (projectsDesktopHoverTimer) {
            clearTimeout(projectsDesktopHoverTimer);
            projectsDesktopHoverTimer = null;
        }
        if (projectsMobileVideoTimer) {
            clearTimeout(projectsMobileVideoTimer);
            projectsMobileVideoTimer = null;
        }
        if (projectsVideoSyncTimer) {
            clearTimeout(projectsVideoSyncTimer);
            projectsVideoSyncTimer = null;
        }
        if (projectsPreloadTimer) {
            clearTimeout(projectsPreloadTimer);
            projectsPreloadTimer = null;
        }
        if (projectsOverflowTimer) {
            clearTimeout(projectsOverflowTimer);
            projectsOverflowTimer = null;
        }
        if (projectsWheelIdleTimer) {
            clearTimeout(projectsWheelIdleTimer);
            projectsWheelIdleTimer = null;
        }
        if (projectsThumbAspectTimer) {
            clearTimeout(projectsThumbAspectTimer);
            projectsThumbAspectTimer = null;
        }
        if (projectsRevealSafetyTimer) {
            clearTimeout(projectsRevealSafetyTimer);
            projectsRevealSafetyTimer = null;
        }
        if (projectsMobileMainSyncTimer) {
            clearTimeout(projectsMobileMainSyncTimer);
            projectsMobileMainSyncTimer = null;
        }
        if (aspectPersistTimer) {
            clearTimeout(aspectPersistTimer);
            aspectPersistTimer = null;
        }
        projectsPaginationCommitTimers.forEach((timerId) => clearTimeout(timerId));
        projectsPaginationCommitTimers.clear();
    }

    window.initProjects = initProjects;
    window.destroyProjects = destroyProjects;

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => {
            if (document.querySelector(".projects-section")) initProjects();
        });
    } else {
        if (document.querySelector(".projects-section")) initProjects();
    }
})();