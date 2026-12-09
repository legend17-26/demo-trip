/**
 * TripPlanner 2.0 - Shared Frontend UI, Formatting, SVG Icons & API Utilities
 * Path: js/ui-utils.js
 */

(function (global) {
    const ZERO_DECIMAL_CURRENCIES = new Set([
        "BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW",
        "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"
    ]);
    const THREE_DECIMAL_CURRENCIES = new Set([
        "BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"
    ]);

    const DESTINATION_PHOTOS = {
        agra: "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80",
        dubai: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=80",
        paris: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=900&q=80",
        tokyo: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=900&q=80",
        kyoto: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=80",
        bali: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=900&q=80",
        goa: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=80",
        london: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=900&q=80",
        rome: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=900&q=80",
        barcelona: "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=900&q=80",
        amsterdam: "https://images.unsplash.com/photo-1534351590666-13e3e96b5017?auto=format&fit=crop&w=900&q=80",
        berlin: "https://images.unsplash.com/photo-1560969184-10fe8719e047?auto=format&fit=crop&w=900&q=80",
        reykjavik: "https://images.unsplash.com/photo-1504893524553-b855bce32c67?auto=format&fit=crop&w=900&q=80",
        athens: "https://images.unsplash.com/photo-1555993539-1732b0258235?auto=format&fit=crop&w=900&q=80",
        singapore: "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=900&q=80",
        bangkok: "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=900&q=80",
        sydney: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=900&q=80",
        mumbai: "https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?auto=format&fit=crop&w=900&q=80",
        seoul: "https://images.unsplash.com/photo-1517154421773-0529f29ea451?auto=format&fit=crop&w=900&q=80",
        auckland: "https://images.unsplash.com/photo-1507699622108-4be3abd695ad?auto=format&fit=crop&w=900&q=80",
        "new york": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=900&q=80",
        "los angeles": "https://images.unsplash.com/photo-1534190760961-74e8c1c5c3da?auto=format&fit=crop&w=900&q=80",
        toronto: "https://images.unsplash.com/photo-1517935706615-2717063c2225?auto=format&fit=crop&w=900&q=80",
        "mexico city": "https://images.unsplash.com/photo-1518659526054-190340b32735?auto=format&fit=crop&w=900&q=80",
        rio: "https://images.unsplash.com/photo-1483729558449-99ef09a8c325?auto=format&fit=crop&w=900&q=80",
        "buenos aires": "https://images.unsplash.com/photo-1589909202802-8f4aadce1849?auto=format&fit=crop&w=900&q=80",
        lima: "https://images.unsplash.com/photo-1531968455001-5c5272a41129?auto=format&fit=crop&w=900&q=80",
        vancouver: "https://images.unsplash.com/photo-1559511260-66a654ae982a?auto=format&fit=crop&w=900&q=80",
        cairo: "https://images.unsplash.com/photo-1539768942893-daf53e448371?auto=format&fit=crop&w=900&q=80",
        "cape town": "https://images.unsplash.com/photo-1580060839134-75a5edca2e99?auto=format&fit=crop&w=900&q=80",
        marrakech: "https://images.unsplash.com/photo-1597212618440-806262de4f6b?auto=format&fit=crop&w=900&q=80",
        nairobi: "https://images.unsplash.com/photo-1611348524140-53c9a25263d6?auto=format&fit=crop&w=900&q=80",
        johannesburg: "https://images.unsplash.com/photo-1577948000111-9c970dfe3743?auto=format&fit=crop&w=900&q=80",
        zanzibar: "https://images.unsplash.com/photo-1586861635167-e5223aadc9fe?auto=format&fit=crop&w=900&q=80",
        istanbul: "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=900&q=80",
        doha: "https://images.unsplash.com/photo-1559564484-e48b3e040ff4?auto=format&fit=crop&w=900&q=80",
        riyadh: "https://images.unsplash.com/photo-1586724237569-f3d0c1dee8c6?auto=format&fit=crop&w=900&q=80",
        muscat: "https://images.unsplash.com/photo-1580674684081-7617fbf3d745?auto=format&fit=crop&w=900&q=80",
        switzerland: "https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=900&q=80",
        default: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80"
    };

    const SVG_ICONS = {
        plane: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>`,
        pin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
        calendar: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`,
        users: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
        wallet: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>`,
        sight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2 2 7h20z"/></svg>`,
        tourism: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
        dining: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
        lodging: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>`,
        transit: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><path d="M8 15h.01"/><path d="M16 15h.01"/></svg>`,
        compass: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`
    };

    function getDestinationPhoto(placeName) {
        const lower = String(placeName || "").toLowerCase();
        for (const key of Object.keys(DESTINATION_PHOTOS)) {
            if (key !== "default" && lower.includes(key)) {
                return DESTINATION_PHOTOS[key];
            }
        }
        return DESTINATION_PHOTOS.default;
    }

    function escapeHtml(value) {
        if (value === null || value === undefined) return "";
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function getCurrencyDecimals(currency) {
        const code = String(currency || "USD").toUpperCase();
        if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
        if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
        return 2;
    }

    function formatMoney(amount, currency = "USD") {
        const code = String(currency || "USD").toUpperCase();
        const num = Number(amount || 0);
        const decimals = getCurrencyDecimals(code);
        try {
            return new Intl.NumberFormat(undefined, {
                style: "currency",
                currency: code,
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
            }).format(num);
        } catch {
            return `${code} ${num.toFixed(decimals)}`;
        }
    }

    function formatDate(isoString) {
        if (!isoString) return "";
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return "";
        return d.toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
            timeZone: "UTC",
        });
    }

    function toDateInputValue(isoString) {
        if (!isoString) return "";
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return "";
        return d.toISOString().slice(0, 10);
    }

    const SAFE_INTERNAL_REDIRECT_PAGES = new Set([
        "/",
        "/index.html",
        "/planner.html",
        "/profile.html",
        "/budget.html",
        "/search.html",
        "/map.html",
        "/recommendations.html",
        "/chatbot.html"
    ]);

    function getSafeRedirect(rawRedirect, fallback = "profile.html") {
        if (!rawRedirect || typeof rawRedirect !== "string") return fallback;
        const trimmed = rawRedirect.trim();
        if (!trimmed) return fallback;

        // Reject control characters, backslashes, protocol-relative URLs, or any URI scheme
        if (
            /[\u0000-\u001F\u007F\\]/.test(trimmed) ||
            trimmed.startsWith("//") ||
            /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
        ) {
            return fallback;
        }

        // Reject path traversal attempts before URL normalization
        const pathBeforeQuery = trimmed.split(/[?#]/)[0];
        if (/(^|\/)\.\.(\/|$)/.test(pathBeforeQuery)) {
            return fallback;
        }

        try {
            const baseOrigin = "https://tripplanner.local";
            const candidate = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
            const parsed = new URL(candidate, baseOrigin);

            if (parsed.origin !== baseOrigin) {
                return fallback;
            }

            const normalizedPath = parsed.pathname;
            if (!SAFE_INTERNAL_REDIRECT_PAGES.has(normalizedPath)) {
                return fallback;
            }

            const relativePath = normalizedPath === "/" ? "index.html" : normalizedPath.replace(/^\/+/, "");
            return `${relativePath}${parsed.search}${parsed.hash}` || fallback;
        } catch {
            return fallback;
        }
    }

    function extractApiError(result, fallbackMessage) {
        if (!result || !result.error) return fallbackMessage;
        const baseMsg = result.error.message || fallbackMessage;
        if (Array.isArray(result.error.details) && result.error.details.length > 0) {
            const firstDetail = result.error.details[0];
            if (firstDetail && firstDetail.message) {
                return `${baseMsg}: ${firstDetail.message}`;
            }
        }
        return baseMsg;
    }

    async function apiFetch(url, options = {}) {
        const fetchOptions = {
            credentials: "include",
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {}),
            },
        };

        const response = await fetch(url, fetchOptions);
        let payload = null;
        try {
            payload = await response.json();
        } catch {
            payload = null;
        }

        if (!response.ok) {
            const message = extractApiError(
                payload,
                `Request failed with status ${response.status}`
            );
            const error = new Error(message);
            error.status = response.status;
            error.code = payload?.error?.code || "API_ERROR";
            error.details = payload?.error?.details || null;
            throw error;
        }

        return payload;
    }

    function showBanner(elementId, message, type = "info") {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.textContent = message;
        el.className = `tp-banner tp-banner-${type}`;
        el.style.display = "block";
    }

    function clearBanner(elementId) {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.textContent = "";
        el.style.display = "none";
        el.className = "tp-banner";
    }

    function showToast(message, type = "info", durationMs = 3800) {
        let container = document.getElementById("tp-toast-container");
        if (!container) {
            container = document.createElement("div");
            container.id = "tp-toast-container";
            container.className = "tp-toast-container";
            document.body.appendChild(container);
        }

        const toast = document.createElement("div");
        toast.className = `tp-toast tp-toast-${type}`;
        toast.setAttribute("role", "status");
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(8px)";
            setTimeout(() => toast.remove(), 220);
        }, durationMs);
    }

    function closeModal() {
        const existing = document.getElementById("tp-active-modal");
        if (existing) existing.remove();
    }

    function openModal({ title, bodyText, bodyLines = [], primaryText = "Continue", onPrimary = null, cancelText = "Close" }) {
        closeModal();
        const backdrop = document.createElement("div");
        backdrop.id = "tp-active-modal";
        backdrop.className = "tp-modal-backdrop";
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");

        const modal = document.createElement("div");
        modal.className = "tp-modal";

        const header = document.createElement("div");
        header.className = "tp-modal-header";
        const heading = document.createElement("h3");
        heading.style.cssText = "font-size:1.15rem; color:var(--tp-navy); margin:0;";
        heading.textContent = title || "TripPlanner Notice";
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "tp-modal-close";
        closeBtn.setAttribute("aria-label", "Close dialog");
        closeBtn.textContent = "✕";
        closeBtn.addEventListener("click", closeModal);
        header.appendChild(heading);
        header.appendChild(closeBtn);

        const body = document.createElement("div");
        body.style.cssText = "color:var(--text-body); font-size:0.94rem; line-height:1.55;";
        if (bodyText) {
            const p = document.createElement("p");
            p.textContent = bodyText;
            body.appendChild(p);
        }
        if (Array.isArray(bodyLines) && bodyLines.length > 0) {
            const list = document.createElement("ul");
            list.style.cssText = "margin-top:0.75rem; padding-left:1.15rem; display:flex; flex-direction:column; gap:0.35rem;";
            bodyLines.forEach((line) => {
                const li = document.createElement("li");
                li.textContent = line;
                list.appendChild(li);
            });
            body.appendChild(list);
        }

        const actions = document.createElement("div");
        actions.className = "tp-modal-actions";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "tp-btn-sm";
        cancelBtn.textContent = cancelText;
        cancelBtn.addEventListener("click", closeModal);
        actions.appendChild(cancelBtn);

        if (typeof onPrimary === "function") {
            const okBtn = document.createElement("button");
            okBtn.type = "button";
            okBtn.className = "tp-btn-sm tp-btn-primary";
            okBtn.textContent = primaryText;
            okBtn.addEventListener("click", () => {
                closeModal();
                onPrimary();
            });
            actions.appendChild(okBtn);
        }

        modal.appendChild(header);
        modal.appendChild(body);
        modal.appendChild(actions);
        backdrop.appendChild(modal);

        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) closeModal();
        });

        document.body.appendChild(backdrop);
    }

    function initMobileNavbar() {
        const navbar = document.querySelector(".navbar");
        const navLinks = document.querySelector(".nav-links");
        if (!navbar || !navLinks) return;

        // Skip if page already embeds its own custom mobile toggle (e.g. homepage)
        if (navbar.querySelector(".nav-mobile-toggle")) return;

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "nav-mobile-toggle";
        toggleBtn.setAttribute("aria-label", "Toggle navigation menu");
        toggleBtn.setAttribute("aria-expanded", "false");
        toggleBtn.textContent = "☰";

        const closeMenu = () => {
            navLinks.classList.remove("mobile-open");
            toggleBtn.setAttribute("aria-expanded", "false");
            toggleBtn.textContent = "☰";
        };

        toggleBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = navLinks.classList.toggle("mobile-open");
            toggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
            toggleBtn.textContent = isOpen ? "✕" : "☰";
        });

        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", closeMenu);
        });

        document.addEventListener("click", (e) => {
            if (!navbar.contains(e.target) && navLinks.classList.contains("mobile-open")) {
                closeMenu();
            }
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && navLinks.classList.contains("mobile-open")) {
                closeMenu();
                toggleBtn.focus();
            }
        });

        const navAuth = navbar.querySelector(".nav-auth");
        if (navAuth) {
            navbar.insertBefore(toggleBtn, navAuth);
        } else {
            navbar.appendChild(toggleBtn);
        }
    }

    function initScrollReveal() {
        const items = document.querySelectorAll(".tp-reveal");
        if (!items.length) return;

        if (
            typeof IntersectionObserver === "undefined" ||
            global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
        ) {
            items.forEach((el) => el.classList.add("is-visible"));
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
        );

        items.forEach((el) => observer.observe(el));
    }

    // -------------------------------------------------------------------------
    // Subtle Alternating Card Entrance Animations (Single IntersectionObserver)
    // -------------------------------------------------------------------------
    const ANIMATED_CARD_SELECTOR = [
        ".tp-dest-photo-card",
        ".card",
        ".tp-package-card",
        ".tp-showcase-card",
        ".tp-testimonial-card",
        ".destination-card",
        ".deal-card",
        ".day-card",
        ".input-card",
        ".visualization-card",
        ".expenses-card",
        ".metric-box",
        ".trip-summary-card",
        ".stat-box",
        ".placeholder-step-card",
        ".auth-benefit-item"
    ].join(", ");

    let cardIntersectionObserver = null;
    let cardMutationObserver = null;

    function getCardObserver() {
        if (cardIntersectionObserver) return cardIntersectionObserver;
        if (typeof IntersectionObserver === "undefined") return null;

        cardIntersectionObserver = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-inview");
                        obs.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
        );
        return cardIntersectionObserver;
    }

    function observeAnimatedCards(root = document) {
        if (!root || typeof root.querySelectorAll !== "function") return;
        const reducedMotion = Boolean(global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
        const obs = reducedMotion ? null : getCardObserver();

        const candidates = Array.from(root.querySelectorAll(ANIMATED_CARD_SELECTOR)).filter(
            (el) => !el.dataset.tpCardAnimInit && !el.classList.contains("tp-skeleton-card")
        );
        if (!candidates.length) return;

        // Group by parent container so alternating left/right + stagger resets cleanly per section/grid
        const byParent = new Map();
        candidates.forEach((card) => {
            const parent = card.parentElement || document.body;
            if (!byParent.has(parent)) byParent.set(parent, []);
            byParent.get(parent).push(card);
        });

        byParent.forEach((cards) => {
            cards.forEach((card, idx) => {
                card.dataset.tpCardAnimInit = "true";
                if (reducedMotion || !obs) {
                    card.classList.add("tp-card-anim", "is-inview");
                    return;
                }
                const dirClass = idx % 2 === 0 ? "tp-anim-left" : "tp-anim-right";
                const staggerMs = Math.min(idx % 6, 5) * 65;
                card.style.setProperty("--tp-anim-delay", `${staggerMs}ms`);
                card.classList.add("tp-card-anim", dirClass);
                obs.observe(card);
            });
        });
    }

    function initCardAnimations() {
        observeAnimatedCards(document);

        if (typeof MutationObserver === "undefined" || cardMutationObserver || !document.body) return;
        const debouncedObserve = debounce(() => observeAnimatedCards(document), 80);
        cardMutationObserver = new MutationObserver((mutations) => {
            for (const m of mutations) {
                if (m.addedNodes && m.addedNodes.length > 0) {
                    debouncedObserve();
                    break;
                }
            }
        });
        cardMutationObserver.observe(document.body, { childList: true, subtree: true });
    }

    // -------------------------------------------------------------------------
    // Reliable Image Fallback Guard (Zero Broken Icons, Preserves Attribution)
    // -------------------------------------------------------------------------
    function createSafeImageFallbackNode(labelText = "Image unavailable") {
        const box = document.createElement("div");
        box.className = "tp-img-fallback-box";
        box.setAttribute("role", "img");
        box.setAttribute("aria-label", labelText);
        box.innerHTML =
            '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
        const caption = document.createElement("span");
        caption.textContent = labelText;
        box.appendChild(caption);
        return box;
    }

    function attachImageFallbacks(root = document) {
        if (!root || typeof root.querySelectorAll !== "function") return;
        const imgs = root.querySelectorAll("img");
        imgs.forEach((img) => {
            if (img.dataset.tpFallbackBound === "true") return;
            if (img.closest(".leaflet-container")) return; // Never touch Leaflet map tiles
            img.dataset.tpFallbackBound = "true";

            if (!img.getAttribute("referrerpolicy")) {
                img.referrerPolicy = "no-referrer";
            }
            if (!img.getAttribute("decoding")) {
                img.decoding = "async";
            }

            // Skip custom-handled card images that already define their own rich onerror handler
            if (typeof img.onerror === "function") return;

            const swapToPlaceholder = () => {
                if (img.dataset.tpFallbackApplied === "true") return;
                img.dataset.tpFallbackApplied = "true";
                const parent = img.parentElement;
                const label = img.alt ? `${img.alt} — photo unavailable` : "Travel photo unavailable";
                if (parent && parent.classList.contains("tp-dest-photo-card")) {
                    img.style.display = "none";
                    parent.style.background = "linear-gradient(135deg, #102A43 0%, #183B56 100%)";
                } else if (parent) {
                    const fallback = createSafeImageFallbackNode(label);
                    img.replaceWith(fallback);
                }
            };

            img.addEventListener("error", swapToPlaceholder);
            if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) {
                swapToPlaceholder();
            }
        });
    }

    // -------------------------------------------------------------------------
    // Shared Travel Assistant Logic & Floating Bottom-Right Widget
    // -------------------------------------------------------------------------
    const TRAVEL_ASSISTANT_KNOWLEDGE_BASE = {
        goa: {
            reply: "Goa Itinerary Guide: Split your stay between North Goa (Anjuna, Vagator sunset cafés & beaches) for Days 1–2 and Fontainhas Latin Quarter + Agonda coastal serenity in South Goa for Days 3–4. Explore verified stays in Hotels & Flights or map beaches on the Map.",
            links: [
                { label: "Plan Goa Trip", href: "planner.html?dest=Goa%2C%20India" },
                { label: "Find Goa Hotels", href: "recommendations.html?dest=Goa%2C%20India" }
            ]
        },
        dubai: {
            reply: "Dubai Stays & Experiences: Stay near Downtown Dubai for walkable Burj Khalifa & Fountain views, or Dubai Marina for waterfront walks. Pair desert safaris in late afternoon with your day-by-day schedule in the Trip Planner.",
            links: [
                { label: "Plan Dubai Trip", href: "planner.html?dest=Dubai%2C%20UAE" },
                { label: "Find Dubai Hotels", href: "recommendations.html?dest=Dubai%2C%20UAE" }
            ]
        },
        paris: {
            reply: "Paris Daily Cost Breakdown: Expect around $115–$145/day for boutique budget stays + Navigo metro transit + café dining, or $260+/day for central arrondissements and museum passes. Add the Eiffel Tower and Louvre to Day 1 in the Planner.",
            links: [
                { label: "Plan Paris Trip", href: "planner.html?dest=Paris%2C%20France" },
                { label: "Paris Hotels", href: "recommendations.html?dest=Paris%2C%20France" }
            ]
        },
        japan: {
            reply: "Japan Culinary & Heritage Trail: Start mornings at Tokyo Tsukiji Outer Market, catch the Shinkansen to Kyoto for Fushimi Inari at sunrise and Nishiki Market at noon, then unwind around Gion. TripPlanner supports zero-decimal JPY budgeting cleanly.",
            links: [
                { label: "Plan Japan Trip", href: "planner.html?dest=Kyoto%2C%20Japan" },
                { label: "Open Budget Ledger", href: "budget.html" }
            ]
        },
        kyoto: {
            reply: "Kyoto Highlight Blueprint: Pair Fushimi Inari (07:30) with Arashiyama bamboo paths and Gion evening strolls. Keep dining around $35–$60/day for ramen alleys and kaiseki tasters.",
            links: [
                { label: "Plan Kyoto Trip", href: "planner.html?dest=Kyoto%2C%20Japan" },
                { label: "Kyoto Hotels", href: "recommendations.html?dest=Kyoto%2C%20Japan" }
            ]
        },
        tokyo: {
            reply: "Tokyo Transit & Food Tips: Stay near Shinjuku or Tokyo Station for direct airport express connections, and reserve an evening for Shibuya Sky + Omoide Yokocho.",
            links: [
                { label: "Plan Tokyo Trip", href: "planner.html?dest=Tokyo%2C%20Japan" },
                { label: "Tokyo Hotels", href: "recommendations.html?dest=Tokyo%2C%20Japan" }
            ]
        },
        bali: {
            reply: "Bali 5-Day Balance: Spend Days 1–2 in Ubud rice terraces and waterfalls (~$70/day comfort), then Days 3–5 in Seminyak or Uluwatu clifftop beaches.",
            links: [
                { label: "Plan Bali Trip", href: "planner.html?dest=Bali%2C%20Indonesia" },
                { label: "Bali Hotels", href: "recommendations.html?dest=Bali%2C%20Indonesia" }
            ]
        },
        agra: {
            reply: "Agra Heritage Tip: Visit the Taj Mahal at sunrise gate opening before midday crowds, then explore Agra Fort and Mehtab Bagh sunset views across the Yamuna River.",
            links: [
                { label: "Plan Agra Trip", href: "planner.html?dest=Agra%2C%20India" },
                { label: "Explore Destinations", href: "search.html?query=Agra" }
            ]
        },
        budget: {
            reply: "Smart Budget Tip: Open the Budget Ledger, select your trip currency, set category caps for Hotels, Flights, Food, Transport, and Activities, and log real expenses for live remaining-balance tracking.",
            links: [
                { label: "Open Budget Ledger", href: "budget.html" },
                { label: "Open Trip Planner", href: "planner.html" }
            ]
        },
        hotel: {
            reply: "You can discover real OpenStreetMap hotels with official websites, distance calculations, and street-level map pins on the Hotels & Flights page — then send any hotel directly to your Trip Planner.",
            links: [
                { label: "Discover Hotels", href: "recommendations.html" },
                { label: "Open Map", href: "map.html" }
            ]
        },
        hello: {
            reply: "Hello! Tell me which city or region you are planning next (e.g., Goa, Dubai, Paris, Japan, Bali, Agra, or any city worldwide) or ask for a daily budget breakdown.",
            links: [
                { label: "Browse Destinations", href: "search.html" },
                { label: "Create Itinerary", href: "planner.html" }
            ]
        }
    };

    async function resolveTravelAssistantReply(rawUserString) {
        const clean = String(rawUserString || "").trim();
        const lower = clean.toLowerCase();

        for (const keyword of Object.keys(TRAVEL_ASSISTANT_KNOWLEDGE_BASE)) {
            if (lower.includes(keyword)) {
                const hit = TRAVEL_ASSISTANT_KNOWLEDGE_BASE[keyword];
                return { ok: true, text: hit.reply, links: hit.links || [] };
            }
        }

        // For any other destination query, query the existing live /api/geo/search endpoint
        const extractedPlace = clean
            .replace(/^(tell me about|plan a trip to|plan trip to|trip to|visit|hotels in|places in|guide for|guide to|what to do in|search)\s+/i, "")
            .replace(/[?!.]+$/g, "")
            .trim();

        if (extractedPlace.length >= 2) {
            try {
                const res = await fetch(`/api/geo/search?q=${encodeURIComponent(extractedPlace)}&limit=3`, {
                    credentials: "include",
                });
                if (!res.ok) {
                    return {
                        ok: false,
                        text: `Travel search service is currently unavailable (HTTP ${res.status}). Please try again shortly or browse Destinations directly.`,
                        links: [{ label: "Browse Destinations", href: "search.html" }]
                    };
                }
                const payload = await res.json();
                const places = payload?.data?.places || [];
                if (places.length > 0) {
                    const top = places[0];
                    const label = [top.name, top.country].filter(Boolean).join(", ");
                    return {
                        ok: true,
                        text: `I found ${label}${top.formattedAddress ? ` (${top.formattedAddress})` : ""}. You can explore verified attractions, discover OpenStreetMap hotels nearby, or start building a day-by-day itinerary right away.`,
                        links: [
                            { label: `Explore ${top.name}`, href: `search.html?query=${encodeURIComponent(label)}` },
                            { label: "Find Hotels", href: `recommendations.html?dest=${encodeURIComponent(label)}` },
                            { label: "Start Itinerary", href: `planner.html?dest=${encodeURIComponent(label)}` }
                        ]
                    };
                }
            } catch {
                return {
                    ok: false,
                    text: "Unable to reach the TripPlanner destination service right now. Check your connection and try again.",
                    links: []
                };
            }
        }

        return {
            ok: true,
            text: "I can help with curated city guides (Goa, Dubai, Paris, Kyoto, Tokyo, Bali, Agra), live worldwide destination lookups, hotel discovery, and trip budgeting. Try typing any city name or asking about budget planning.",
            links: [
                { label: "Destinations", href: "search.html" },
                { label: "Hotels & Flights", href: "recommendations.html" },
                { label: "Budget", href: "budget.html" }
            ]
        };
    }

    // Custom minimal TripPlanner Travel Assistant icon (location pin + compass needle + speech tail)
    const TRAVEL_ASSISTANT_SVG = `
        <svg width="26" height="26" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M14 3.2C8.9 3.2 4.8 7.2 4.8 12.1C4.8 16.4 8.2 20.4 13.1 24.3C13.6 24.7 14.4 24.7 14.9 24.3C17.2 22.4 19.3 20.5 20.8 18.4L23.5 19.1L22.4 15.8C22.9 14.6 23.2 13.4 23.2 12.1C23.2 7.2 19.1 3.2 14 3.2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <polygon points="16.9,9.1 15.1,13.6 11.1,15.1 12.9,10.6" fill="#FF7A1A"/>
            <circle cx="14" cy="12.1" r="1.1" fill="#FFFFFF"/>
        </svg>
    `;

    function initFloatingTravelAssistant() {
        if (typeof document === "undefined" || !document.body) return;
        const pathName = (global.location?.pathname || "").toLowerCase();
        // Do not show floating duplicate widget on the dedicated full-screen chatbot.html page
        if (pathName.endsWith("/chatbot.html") || pathName.endsWith("chatbot.html")) return;
        if (document.getElementById("tp-floating-assistant")) return;

        const root = document.createElement("aside");
        root.id = "tp-floating-assistant";
        root.className = "tp-assistant-root";
        root.setAttribute("aria-label", "Travel Assistant");

        // Panel
        const panel = document.createElement("section");
        panel.id = "tp-assistant-panel";
        panel.className = "tp-assistant-panel";
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "TripPlanner Travel Assistant");
        panel.setAttribute("aria-hidden", "true");

        const header = document.createElement("div");
        header.className = "tp-assistant-header";

        const headerId = document.createElement("div");
        headerId.className = "tp-assistant-header-id";
        const badge = document.createElement("div");
        badge.className = "tp-assistant-header-badge";
        badge.innerHTML = TRAVEL_ASSISTANT_SVG;

        const titleWrap = document.createElement("div");
        const titleEl = document.createElement("div");
        titleEl.className = "tp-assistant-title";
        titleEl.textContent = "Travel Assistant";
        const subEl = document.createElement("div");
        subEl.className = "tp-assistant-sub";
        subEl.textContent = "Destinations, hotels & budget help";
        titleWrap.appendChild(titleEl);
        titleWrap.appendChild(subEl);

        headerId.appendChild(badge);
        headerId.appendChild(titleWrap);

        const headerActions = document.createElement("div");
        headerActions.className = "tp-assistant-header-actions";

        const expandLink = document.createElement("a");
        expandLink.href = "chatbot.html";
        expandLink.className = "tp-assistant-icon-btn";
        expandLink.title = "Open full Travel Assistant";
        expandLink.setAttribute("aria-label", "Open full Travel Assistant page");
        expandLink.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';

        const minBtn = document.createElement("button");
        minBtn.type = "button";
        minBtn.className = "tp-assistant-icon-btn";
        minBtn.title = "Minimize";
        minBtn.setAttribute("aria-label", "Minimize Travel Assistant");
        minBtn.textContent = "—";

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "tp-assistant-icon-btn";
        closeBtn.title = "Close";
        closeBtn.setAttribute("aria-label", "Close Travel Assistant");
        closeBtn.textContent = "✕";

        headerActions.appendChild(expandLink);
        headerActions.appendChild(minBtn);
        headerActions.appendChild(closeBtn);
        header.appendChild(headerId);
        header.appendChild(headerActions);

        // Quick suggestions bar
        const chipsBar = document.createElement("div");
        chipsBar.className = "tp-assistant-quick-chips";
        const quickPrompts = [
            { label: "Paris Budget", query: "Paris daily cost breakdown" },
            { label: "Goa Guide", query: "Goa 4-day itinerary" },
            { label: "Find Hotels", query: "How to discover hotels" },
            { label: "Japan Trail", query: "Japan Kyoto Tokyo itinerary" }
        ];

        // Messages viewport
        const stream = document.createElement("div");
        stream.className = "tp-assistant-stream";
        stream.setAttribute("aria-live", "polite");

        const appendWidgetMsg = (text, variant = "is-bot", links = []) => {
            const msg = document.createElement("div");
            msg.className = `tp-assistant-msg ${variant}`;
            const p = document.createElement("div");
            p.textContent = text;
            msg.appendChild(p);

            if (Array.isArray(links) && links.length > 0) {
                const linksRow = document.createElement("div");
                linksRow.className = "tp-assistant-msg-links";
                links.forEach((item) => {
                    const a = document.createElement("a");
                    a.href = item.href;
                    a.className = "tp-assistant-msg-link";
                    a.textContent = item.label;
                    linksRow.appendChild(a);
                });
                msg.appendChild(linksRow);
            }

            stream.appendChild(msg);
            stream.scrollTop = stream.scrollHeight;
            return msg;
        };

        appendWidgetMsg(
            "Welcome to TripPlanner. Ask about any city worldwide, daily trip budgets, or verified hotel discovery.",
            "is-bot",
            [
                { label: "Browse Destinations", href: "search.html" },
                { label: "Open Planner", href: "planner.html" }
            ]
        );

        // Input form
        const form = document.createElement("form");
        form.className = "tp-assistant-form";
        const input = document.createElement("input");
        input.type = "text";
        input.className = "tp-assistant-input";
        input.placeholder = "Ask about a city, budget, or hotels...";
        input.setAttribute("aria-label", "Message Travel Assistant");
        input.autocomplete = "off";

        const sendBtn = document.createElement("button");
        sendBtn.type = "submit";
        sendBtn.className = "tp-assistant-send";
        sendBtn.textContent = "Send";

        form.appendChild(input);
        form.appendChild(sendBtn);

        let isResponding = false;
        const submitPrompt = async (promptText) => {
            const trimmed = String(promptText || "").trim();
            if (!trimmed || isResponding) return;

            isResponding = true;
            sendBtn.disabled = true;
            appendWidgetMsg(trimmed, "is-user");
            const typingEl = appendWidgetMsg("Checking travel guidance...", "is-typing");

            try {
                const result = await resolveTravelAssistantReply(trimmed);
                typingEl.remove();
                appendWidgetMsg(result.text, result.ok ? "is-bot" : "is-error", result.links || []);
            } catch {
                typingEl.remove();
                appendWidgetMsg("The travel assistant could not complete that request. Please try again.", "is-error");
            } finally {
                isResponding = false;
                sendBtn.disabled = false;
            }
        };

        quickPrompts.forEach((qp) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "tp-assistant-chip";
            btn.textContent = qp.label;
            btn.addEventListener("click", () => submitPrompt(qp.query));
            chipsBar.appendChild(btn);
        });

        form.addEventListener("submit", (e) => {
            e.preventDefault();
            const val = input.value.trim();
            if (!val) return;
            input.value = "";
            submitPrompt(val);
        });

        panel.appendChild(header);
        panel.appendChild(chipsBar);
        panel.appendChild(stream);
        panel.appendChild(form);

        // Launcher button + tooltip
        const launcherWrap = document.createElement("div");
        launcherWrap.className = "tp-assistant-launcher-wrap";

        const launcher = document.createElement("button");
        launcher.type = "button";
        launcher.id = "tp-assistant-launcher";
        launcher.className = "tp-assistant-launcher";
        launcher.setAttribute("aria-label", "Open Travel Assistant");
        launcher.setAttribute("aria-expanded", "false");
        launcher.setAttribute("aria-controls", "tp-assistant-panel");
        launcher.innerHTML = TRAVEL_ASSISTANT_SVG;

        const tooltip = document.createElement("span");
        tooltip.className = "tp-assistant-tooltip";
        tooltip.setAttribute("role", "tooltip");
        tooltip.textContent = "Travel Assistant";

        launcherWrap.appendChild(launcher);
        launcherWrap.appendChild(tooltip);

        const setOpen = (open) => {
            root.classList.toggle("is-open", open);
            launcher.setAttribute("aria-expanded", open ? "true" : "false");
            launcher.setAttribute("aria-label", open ? "Close Travel Assistant" : "Open Travel Assistant");
            panel.setAttribute("aria-hidden", open ? "false" : "true");
            if (open) {
                setTimeout(() => input.focus(), 40);
            }
        };

        launcher.addEventListener("click", () => {
            setOpen(!root.classList.contains("is-open"));
        });
        minBtn.addEventListener("click", () => setOpen(false));
        closeBtn.addEventListener("click", () => {
            setOpen(false);
            launcher.focus();
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && root.classList.contains("is-open")) {
                setOpen(false);
                launcher.focus();
            }
        });

        root.appendChild(panel);
        root.appendChild(launcherWrap);
        document.body.appendChild(root);
    }

    let cachedAuthPromise = null;
    function clearAuthCache() {
        cachedAuthPromise = null;
    }

    async function logoutUser() {
        try {
            clearAuthCache();
            await fetch("/api/auth/logout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
            });
        } catch (err) {
            console.warn("Logout request error:", err);
        } finally {
            clearAuthCache();
            window.location.href = "index.html";
        }
    }

    async function syncNavbarSession(forceRefresh = false) {
        initMobileNavbar();
        try {
            if (forceRefresh) {
                cachedAuthPromise = null;
            }
            if (!cachedAuthPromise) {
                cachedAuthPromise = fetch("/api/auth/me", {
                    method: "GET",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                }).then(async (res) => {
                    if (res.ok) {
                        return await res.json();
                    }
                    cachedAuthPromise = null;
                    return null;
                }).catch(() => {
                    cachedAuthPromise = null;
                    return null;
                });
            }

            const result = await cachedAuthPromise;
            const user = result?.data?.user || null;
            if (!user) return null;

            const firstName = (user.fullName || user.username || "Explorer").split(" ")[0];
            const navAuthContainers = document.querySelectorAll(".nav-auth");

            navAuthContainers.forEach((container) => {
                if (container.dataset.skipGlobalSync === "true") return;
                container.innerHTML = "";

                const profileLink = document.createElement("a");
                profileLink.href = "profile.html";
                profileLink.className = "nav-user-pill";

                const avatarSpan = document.createElement("span");
                avatarSpan.textContent = user.profile?.profileImage || "✈️";
                const greetingText = document.createTextNode(` ${firstName}`);
                profileLink.appendChild(avatarSpan);
                profileLink.appendChild(greetingText);

                const logoutBtn = document.createElement("button");
                logoutBtn.type = "button";
                logoutBtn.className = "btn-logout-nav";
                logoutBtn.textContent = "Logout";
                logoutBtn.addEventListener("click", (e) => {
                    e.preventDefault();
                    logoutUser();
                });

                container.appendChild(profileLink);
                container.appendChild(logoutBtn);
            });

            return user;
        } catch {
            return null;
        }
    }

    const TRIP_BASKET_KEY = "tp_multi_dest_basket_v1";
    const SELECTED_DEST_KEY = "tp_selected_destination_v1";

    function setSelectedDestination(place) {
        if (!place || !place.name) return null;
        const lat = Number(place.latitude);
        const lng = Number(place.longitude);
        const hasValidCoords = isValidCoordinate(lat, lng) && !(lat === 0 && lng === 0);
        if (!hasValidCoords) return null;

        const clean = {
            placeId: String(place.placeId || `place:${lat.toFixed(5)}_${lng.toFixed(5)}`),
            name: String(place.name).trim(),
            displayName: String(place.displayName || place.formattedAddress || place.name).trim(),
            city: place.city ? String(place.city).trim() : null,
            region: place.region || place.state ? String(place.region || place.state).trim() : null,
            state: place.state || place.region ? String(place.state || place.region).trim() : null,
            country: String(place.country || "").trim(),
            countryCode: String(place.countryCode || "").trim().toUpperCase(),
            formattedAddress: String(place.formattedAddress || place.displayName || place.name).trim(),
            category: String(place.category || "place").trim(),
            placeType: String(place.placeType || place.category || "place").trim().toLowerCase(),
            latitude: lat,
            longitude: lng,
            selectedAt: Date.now(),
        };

        try {
            if (typeof sessionStorage !== "undefined") {
                sessionStorage.setItem(SELECTED_DEST_KEY, JSON.stringify(clean));
            }
        } catch {
            // Ignore quota/privacy errors
        }
        return clean;
    }

    function getSelectedDestination() {
        try {
            if (typeof sessionStorage === "undefined") return null;
            const raw = sessionStorage.getItem(SELECTED_DEST_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.name) return null;
            if (!isValidCoordinate(parsed.latitude, parsed.longitude) || (parsed.latitude === 0 && parsed.longitude === 0)) {
                return null;
            }
            return parsed;
        } catch {
            return null;
        }
    }

    function buildSelectedDestinationUrl(targetPage, place) {
        const clean = setSelectedDestination(place);
        if (!clean) {
            return targetPage;
        }
        const label = [clean.name, clean.region && clean.region.toLowerCase() !== clean.name.toLowerCase() ? clean.region : null, clean.country]
            .filter(Boolean)
            .join(", ");
        const params = new URLSearchParams();
        if (targetPage === "search.html") {
            params.set("query", label || clean.name);
        } else if (targetPage === "recommendations.html" || targetPage === "planner.html") {
            params.set("dest", label || clean.name);
        } else if (targetPage === "map.html") {
            params.set("city", label || clean.name);
        } else {
            params.set("query", label || clean.name);
        }
        params.set("placeId", clean.placeId);
        params.set("lat", clean.latitude.toFixed(6));
        params.set("lng", clean.longitude.toFixed(6));
        if (clean.country) params.set("country", clean.country);
        if (clean.countryCode) params.set("countryCode", clean.countryCode);
        if (clean.region) params.set("region", clean.region);
        if (clean.placeType) params.set("placeType", clean.placeType);
        return `${targetPage}?${params.toString()}`;
    }

    function debounce(fn, delayMs = 280) {
        let timerId = null;
        return function (...args) {
            if (timerId) clearTimeout(timerId);
            timerId = setTimeout(() => fn.apply(this, args), delayMs);
        };
    }

    function parseGeoNotes(raw) {
        const text = typeof raw === "string" ? raw : "";
        const match = text.match(/\[geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\]/);
        if (!match) {
            return { cleanText: text.trim(), latitude: null, longitude: null };
        }
        const lat = Number(match[1]);
        const lng = Number(match[2]);
        const cleanText = text.replace(match[0], "").trim();
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return { cleanText, latitude: null, longitude: null };
        }
        return { cleanText, latitude: lat, longitude: lng };
    }

    function encodeGeoNotes(text, lat, lng) {
        const cleaned = parseGeoNotes(text).cleanText;
        const latNum = Number(lat);
        const lngNum = Number(lng);
        if (!Number.isFinite(latNum) || !Number.isFinite(lngNum) || lat === null || lng === null || lat === "" || lng === "") {
            return cleaned || null;
        }
        const tag = `[geo:${latNum.toFixed(5)},${lngNum.toFixed(5)}]`;
        const combined = cleaned ? `${cleaned} ${tag}` : tag;
        return combined.slice(0, 1990);
    }

    function getTripBasket() {
        try {
            if (typeof sessionStorage === "undefined") return [];
            const raw = sessionStorage.getItem(TRIP_BASKET_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveTripBasket(items) {
        try {
            if (typeof sessionStorage === "undefined") return;
            sessionStorage.setItem(TRIP_BASKET_KEY, JSON.stringify(Array.isArray(items) ? items : []));
        } catch {
            // Ignore quota errors
        }
    }

    function addToTripBasket(place) {
        if (!place || !place.name) return getTripBasket();
        const items = getTripBasket();
        const exists = items.some(
            (item) =>
                (item.placeId && place.placeId && item.placeId === place.placeId) ||
                (item.name.toLowerCase() === place.name.toLowerCase() &&
                    Math.abs(Number(item.latitude || 0) - Number(place.latitude || 0)) < 0.01)
        );
        if (!exists) {
            items.push({
                placeId: place.placeId || `custom:${Date.now()}`,
                name: place.name,
                country: place.country || "",
                countryCode: place.countryCode || "",
                region: place.region || null,
                city: place.city || place.name,
                formattedAddress: place.formattedAddress || place.name,
                latitude: Number(place.latitude),
                longitude: Number(place.longitude),
                category: place.category || "city",
                imageUrl: place.imageUrl || null,
            });
            saveTripBasket(items);
        }
        return items;
    }

    function removeFromTripBasket(index) {
        const items = getTripBasket();
        if (index >= 0 && index < items.length) {
            items.splice(index, 1);
            saveTripBasket(items);
        }
        return items;
    }

    function moveTripBasketItem(index, delta) {
        const items = getTripBasket();
        const target = index + delta;
        if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
            return items;
        }
        const [moved] = items.splice(index, 1);
        items.splice(target, 0, moved);
        saveTripBasket(items);
        return items;
    }

    function clearTripBasket() {
        saveTripBasket([]);
    }

    async function fetchSavedPlaces() {
        const res = await apiFetch("/api/saved-places");
        return res.data?.savedPlaces || [];
    }

    async function savePlaceToServer(place) {
        const allowedCats = new Set(["sight", "tourism", "lodging", "dining", "transit"]);
        const rawCat = String(place.category || "tourism").toLowerCase();
        const mappedCat =
            rawCat === "food" ? "dining" :
            rawCat === "historical" ? "sight" :
            allowedCats.has(rawCat) ? rawCat : "tourism";

        const res = await apiFetch("/api/saved-places", {
            method: "POST",
            body: JSON.stringify({
                placeName: String(place.name || "Place").slice(0, 180),
                location: String(place.formattedAddress || place.city || place.name || "Global").slice(0, 255),
                country: String(place.country || place.countryCode || "World").slice(0, 100),
                latitude: Number(place.latitude),
                longitude: Number(place.longitude),
                category: mappedCat,
            }),
        });
        return res.data?.savedPlace;
    }

    async function deleteSavedPlace(placeId) {
        return await apiFetch(`/api/saved-places/${encodeURIComponent(placeId)}`, {
            method: "DELETE",
        });
    }

    // -------------------------------------------------------------------------
    // Accurate Coordinate Validation, Browser Geolocation & Reverse Geocoding
    // -------------------------------------------------------------------------

    function isValidCoordinate(lat, lng) {
        if (lat === null || lat === undefined || lng === null || lng === undefined || lat === "" || lng === "") {
            return false;
        }
        const latNum = typeof lat === "number" ? lat : Number(lat);
        const lngNum = typeof lng === "number" ? lng : Number(lng);
        if (
            !Number.isFinite(latNum) ||
            !Number.isFinite(lngNum) ||
            latNum < -90 ||
            latNum > 90 ||
            lngNum < -180 ||
            lngNum > 180
        ) {
            return false;
        }
        // Reject Null Island (0, 0) placeholder coordinates returned by broken records
        if (latNum === 0 && lngNum === 0) {
            return false;
        }
        return true;
    }

    /**
     * Converts validated latitude & longitude into Leaflet [lat, lng] order.
     * Returns null when coordinates are invalid or out of range.
     */
    function toLeafletLatLng(lat, lng) {
        const latNum = Number(lat);
        const lngNum = Number(lng);
        if (!isValidCoordinate(latNum, lngNum)) return null;
        return [latNum, lngNum];
    }

    /**
     * Converts GeoJSON [longitude, latitude] into Leaflet [latitude, longitude].
     */
    function geoJsonToLeafletLatLng(coords) {
        if (!Array.isArray(coords) || coords.length < 2) return null;
        const lngNum = Number(coords[0]);
        const latNum = Number(coords[1]);
        if (!isValidCoordinate(latNum, lngNum)) return null;
        return [latNum, lngNum];
    }

    function calculateDistanceKm(lat1, lng1, lat2, lng2) {
        if (!isValidCoordinate(lat1, lng1) || !isValidCoordinate(lat2, lng2)) return null;
        const toRad = (deg) => (deg * Math.PI) / 180;
        const R = 6371;
        const dLat = toRad(Number(lat2) - Number(lat1));
        const dLng = toRad(Number(lng2) - Number(lng1));
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(Number(lat1))) *
                Math.cos(toRad(Number(lat2))) *
                Math.sin(dLng / 2) *
                Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c * 10) / 10;
    }

    function classifyLocationAccuracy(accuracyMeters) {
        const acc = Number(accuracyMeters);
        if (!Number.isFinite(acc) || acc < 0) {
            return {
                tier: "unknown",
                meters: null,
                label: "Accuracy not reported",
                isPoor: true,
                warning: "Your browser did not report an accuracy estimate for this reading.",
            };
        }
        if (acc <= 50) {
            return {
                tier: "high",
                meters: Math.round(acc),
                label: `±${Math.round(acc)} m`,
                isPoor: false,
                warning: null,
            };
        }
        if (acc <= 150) {
            return {
                tier: "moderate",
                meters: Math.round(acc),
                label: `±${Math.round(acc)} m`,
                isPoor: false,
                warning: null,
            };
        }
        if (acc <= 1000) {
            return {
                tier: "low",
                meters: Math.round(acc),
                label: `±${Math.round(acc)} m (approximate)`,
                isPoor: true,
                warning: `Browser reported approximate accuracy (±${Math.round(acc)} m). Positioning may rely on Wi-Fi or network signals rather than GPS.`,
            };
        }
        const km = (acc / 1000).toFixed(1);
        return {
            tier: "poor",
            meters: Math.round(acc),
            label: `±${km} km (coarse)`,
            isPoor: true,
            warning: `Browser reported coarse accuracy (±${km} km). Use manual destination search for a more exact location.`,
        };
    }

    let geolocationInFlightPromise = null;

    /**
     * Explicit user-initiated browser geolocation request.
     * Never silently substitutes IP geolocation; captures lat, lng, accuracy (m), and timestamp.
     */
    function requestBrowserLocation(customOptions = {}) {
        if (geolocationInFlightPromise) {
            return geolocationInFlightPromise;
        }

        const nav = typeof navigator !== "undefined" ? navigator : null;
        if (!nav || !nav.geolocation || typeof nav.geolocation.getCurrentPosition !== "function") {
            const unsupportedErr = new Error(
                "Browser geolocation is not supported on this device. Please enable location services or search manually."
            );
            unsupportedErr.geoCode = "UNSUPPORTED";
            return Promise.reject(unsupportedErr);
        }

        const geoOptions = {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
            ...customOptions,
        };

        geolocationInFlightPromise = new Promise((resolve, reject) => {
            nav.geolocation.getCurrentPosition(
                (position) => {
                    const lat = Number(position?.coords?.latitude);
                    const lng = Number(position?.coords?.longitude);
                    if (!isValidCoordinate(lat, lng)) {
                        const invalidErr = new Error(
                            "Unable to determine your location. Received invalid coordinates from device."
                        );
                        invalidErr.geoCode = "INVALID_COORDINATES";
                        reject(invalidErr);
                        return;
                    }

                    const rawAccuracy = Number(position?.coords?.accuracy);
                    const accuracyMeters =
                        Number.isFinite(rawAccuracy) && rawAccuracy >= 0 ? rawAccuracy : null;
                    const timestampMs =
                        typeof position?.timestamp === "number" && Number.isFinite(position.timestamp)
                            ? position.timestamp
                            : Date.now();

                    resolve({
                        latitude: lat,
                        longitude: lng,
                        accuracy: accuracyMeters,
                        accuracyInfo: classifyLocationAccuracy(accuracyMeters),
                        timestamp: timestampMs,
                        timestampIso: new Date(timestampMs).toISOString(),
                    });
                },
                (geoErr) => {
                    const codeNum = geoErr && typeof geoErr.code === "number" ? geoErr.code : 0;
                    let geoCode = "POSITION_UNAVAILABLE";
                    let message =
                        "Unable to determine your location. Please enable location services or search manually.";

                    if (codeNum === 1) {
                        geoCode = "PERMISSION_DENIED";
                        message =
                            "Location permission denied. Please enable location services or search manually.";
                    } else if (codeNum === 3) {
                        geoCode = "TIMEOUT";
                        message =
                            "Location request timed out. Please enable location services or search manually.";
                    }

                    const wrapped = new Error(message);
                    wrapped.geoCode = geoCode;
                    wrapped.originalCode = codeNum;
                    reject(wrapped);
                },
                geoOptions
            );
        }).finally(() => {
            geolocationInFlightPromise = null;
        });

        return geolocationInFlightPromise;
    }

    async function reverseGeocodeCoordinates(lat, lng) {
        if (!isValidCoordinate(lat, lng)) {
            throw new Error("Invalid coordinates supplied for address lookup.");
        }
        const params = new URLSearchParams({
            lat: String(Number(lat)),
            lng: String(Number(lng)),
        });
        const res = await apiFetch(`/api/geo/reverse?${params.toString()}`);
        return res.data;
    }

    global.TripUI = {
        escapeHtml,
        getCurrencyDecimals,
        formatMoney,
        formatDate,
        toDateInputValue,
        getSafeRedirect,
        extractApiError,
        apiFetch,
        showBanner,
        clearBanner,
        showToast,
        openModal,
        closeModal,
        initMobileNavbar,
        initScrollReveal,
        initCardAnimations,
        observeAnimatedCards,
        attachImageFallbacks,
        createSafeImageFallbackNode,
        resolveTravelAssistantReply,
        initFloatingTravelAssistant,
        syncNavbarSession,
        clearAuthCache,
        logoutUser,
        getDestinationPhoto,
        icons: SVG_ICONS,
        debounce,
        parseGeoNotes,
        encodeGeoNotes,
        getTripBasket,
        saveTripBasket,
        addToTripBasket,
        removeFromTripBasket,
        moveTripBasketItem,
        clearTripBasket,
        setSelectedDestination,
        getSelectedDestination,
        buildSelectedDestinationUrl,
        fetchSavedPlaces,
        savePlaceToServer,
        deleteSavedPlace,
        isValidCoordinate,
        toLeafletLatLng,
        geoJsonToLeafletLatLng,
        calculateDistanceKm,
        classifyLocationAccuracy,
        requestBrowserLocation,
        reverseGeocodeCoordinates,
    };

    if (typeof document !== "undefined") {
        document.addEventListener("DOMContentLoaded", () => {
            initMobileNavbar();
            initScrollReveal();
            initCardAnimations();
            attachImageFallbacks(document);
            initFloatingTravelAssistant();
        });
    }
})(window);
