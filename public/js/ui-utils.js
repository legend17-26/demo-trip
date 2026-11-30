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

    function getSafeRedirect(rawRedirect, fallback = "profile.html") {
        if (!rawRedirect || typeof rawRedirect !== "string") return fallback;
        const trimmed = rawRedirect.trim();
        if (
            trimmed.startsWith("http://") ||
            trimmed.startsWith("https://") ||
            trimmed.startsWith("//") ||
            trimmed.toLowerCase().startsWith("javascript:") ||
            trimmed.toLowerCase().startsWith("data:")
        ) {
            return fallback;
        }
        const cleaned = trimmed.replace(/^\/+/, "");
        if (!/^[a-zA-Z0-9_./?=&-]+$/.test(cleaned)) {
            return fallback;
        }
        return cleaned || fallback;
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

        if (!navbar.dataset.scrollBound) {
            navbar.dataset.scrollBound = "true";
            global.addEventListener("scroll", () => {
                if (global.scrollY > 12) {
                    navbar.classList.add("navbar-scrolled");
                } else {
                    navbar.classList.remove("navbar-scrolled");
                }
            }, { passive: true });
        }

        if (navbar.querySelector(".nav-mobile-toggle")) return;

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "nav-mobile-toggle";
        toggleBtn.setAttribute("aria-label", "Toggle navigation menu");
        toggleBtn.setAttribute("aria-expanded", "false");
        toggleBtn.textContent = "☰";

        toggleBtn.addEventListener("click", () => {
            const isOpen = navLinks.classList.toggle("mobile-open");
            toggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
            toggleBtn.textContent = isOpen ? "✕" : "☰";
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
            { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
        );

        items.forEach((el) => observer.observe(el));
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
                profileLink.style.cssText =
                    "font-weight: 600; font-size: 0.88rem; color: var(--primary); display: inline-flex; align-items: center; gap: 6px; padding: 0.35rem 0.7rem; background: var(--primary-tint); border-radius: 999px;";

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
        fetchSavedPlaces,
        savePlaceToServer,
        deleteSavedPlace,
    };

    if (typeof document !== "undefined") {
        document.addEventListener("DOMContentLoaded", () => {
            initMobileNavbar();
            initScrollReveal();
        });
    }
})(window);
