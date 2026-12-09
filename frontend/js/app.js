/**
 * TripPlanner 2.0 - Core Application Controller
 * Path: js/app.js
 */

document.addEventListener('DOMContentLoaded', () => {
    if (window.TripUI && typeof window.TripUI.syncNavbarSession === 'function') {
        window.TripUI.syncNavbarSession();
    } else {
        syncNavbarAuthState();
    }
    initTransparentNavbarControls();
    initHeroDestinationAutocomplete();
    initHeroBackgroundSlideshow();
});

function initTransparentNavbarControls() {
    const navbar = document.querySelector('.navbar.navbar-transparent');
    const navLinks = navbar ? navbar.querySelector('.nav-links') : null;
    const toggleBtn = document.getElementById('nav-mobile-toggle');
    const mobileSearchBtn = document.getElementById('nav-mobile-search-btn');
    const searchInput = document.getElementById('destination-search');
    if (!navbar || !navLinks) return;

    const iconMenu = toggleBtn ? toggleBtn.querySelector('.icon-menu') : null;
    const iconClose = toggleBtn ? toggleBtn.querySelector('.icon-close') : null;

    function setNavOpen(open) {
        navLinks.classList.toggle('mobile-open', open);
        navbar.classList.toggle('mobile-nav-open', open);
        if (open) {
            navbar.classList.remove('mobile-search-open');
            if (mobileSearchBtn) mobileSearchBtn.setAttribute('aria-expanded', 'false');
        }
        if (toggleBtn) {
            toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        }
        if (iconMenu) iconMenu.style.display = open ? 'none' : 'block';
        if (iconClose) iconClose.style.display = open ? 'block' : 'none';
    }

    function setMobileSearchOpen(open) {
        navbar.classList.toggle('mobile-search-open', open);
        if (open) {
            setNavOpen(false);
            if (searchInput) {
                setTimeout(() => searchInput.focus(), 60);
            }
        }
        if (mobileSearchBtn) {
            mobileSearchBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        }
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = !navLinks.classList.contains('mobile-open');
            setNavOpen(willOpen);
        });
    }

    if (mobileSearchBtn) {
        mobileSearchBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = !navbar.classList.contains('mobile-search-open');
            setMobileSearchOpen(willOpen);
        });
    }

    navLinks.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
            setNavOpen(false);
        });
    });

    document.addEventListener('click', (e) => {
        if (!navbar.contains(e.target)) {
            if (navLinks.classList.contains('mobile-open')) {
                setNavOpen(false);
            }
            if (navbar.classList.contains('mobile-search-open')) {
                setMobileSearchOpen(false);
            }
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (navLinks.classList.contains('mobile-open')) {
                setNavOpen(false);
            }
            if (navbar.classList.contains('mobile-search-open')) {
                setMobileSearchOpen(false);
            }
        }
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth > 1120) {
            setNavOpen(false);
            setMobileSearchOpen(false);
        }
    }, { passive: true });
}

async function syncNavbarAuthState() {
    const navbar = document.querySelector('.navbar');
    const navLinks = document.querySelector('.nav-links');
    if (navbar && navLinks && !navbar.querySelector('.nav-mobile-toggle')) {
        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'nav-mobile-toggle';
        toggleBtn.setAttribute('aria-label', 'Toggle navigation menu');
        toggleBtn.textContent = '☰';
        toggleBtn.addEventListener('click', () => {
            const isOpen = navLinks.classList.toggle('mobile-open');
            toggleBtn.textContent = isOpen ? '✕' : '☰';
        });
        const navAuth = navbar.querySelector('.nav-auth');
        if (navAuth) navbar.insertBefore(toggleBtn, navAuth);
        else navbar.appendChild(toggleBtn);
    }

    try {
        const response = await fetch('/api/auth/me', {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include'
        });
        if (!response.ok) return;
        const result = await response.json();
        const user = result.data?.user;
        if (user) {
            const navAuthContainers = document.querySelectorAll('.nav-auth');
            const firstName = (user.fullName || user.username || 'Explorer').split(' ')[0];
            navAuthContainers.forEach((container) => {
                container.innerHTML = '';
                const profileLink = document.createElement('a');
                profileLink.href = 'profile.html';
                profileLink.className = 'nav-user-pill';
                const avatarSpan = document.createElement('span');
                avatarSpan.textContent = user.profile?.profileImage || '✈️';
                profileLink.appendChild(avatarSpan);
                profileLink.appendChild(document.createTextNode(` ${firstName}`));

                const logoutBtn = document.createElement('button');
                logoutBtn.type = 'button';
                logoutBtn.className = 'btn-logout-nav';
                logoutBtn.textContent = 'Logout';
                logoutBtn.addEventListener('click', executeGlobalLogout);

                container.appendChild(profileLink);
                container.appendChild(logoutBtn);
            });
        }
    } catch {
        // Ignore offline checks
    }
}

async function executeGlobalLogout(event) {
    if (event) event.preventDefault();
    try {
        await fetch('/api/auth/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include'
        });
    } catch (err) {
        console.warn('Logout request failed:', err);
    } finally {
        window.location.href = 'index.html';
    }
}

let heroAutocompleteController = null;

function handleSearch() {
    const inputElement = document.getElementById('destination-search');
    if (!inputElement) return;

    const locationQuery = inputElement.value.trim();
    if (!locationQuery) {
        inputElement.focus();
        if (window.TripUI) {
            window.TripUI.showToast('Enter a destination city, state, or country to search.', 'info');
        }
        return;
    }

    if (heroAutocompleteController && typeof heroAutocompleteController.handleExplicitSubmit === 'function') {
        heroAutocompleteController.handleExplicitSubmit();
        return;
    }

    const params = new URLSearchParams({ query: locationQuery });
    window.location.href = `search.html?${params.toString()}`;
}

function initHeroDestinationAutocomplete() {
    const input = document.getElementById('destination-search');
    const dropdown = document.getElementById('hero-search-suggestions');
    if (!input || !dropdown) return;

    let debounceTimer = null;
    let currentSearchSeq = 0;
    let currentSuggestions = [];
    let currentQueryText = '';
    let currentScope = 'default_in';
    let isWorldwideMode = false;
    let activeIndex = -1;
    let activeAbortController = null;
    let selectedPlace = null;
    let selectedPlaceLabel = '';
    const clientQueryCache = new Map();

    function formatPlaceSubtitle(place) {
        const parts = [];
        const nameLower = (place.name || '').trim().toLowerCase();
        const typeLower = String(place.placeType || place.category || '').toLowerCase();

        // For states like Goa, India -> show "Goa, India" clearly
        if (typeLower === 'state') {
            const stateName = place.state || place.region || place.name;
            if (stateName) parts.push(stateName);
            if (place.country && place.country.toLowerCase() !== stateName.toLowerCase()) {
                parts.push(place.country);
            }
            return parts.join(', ') || place.formattedAddress || '';
        }

        if (place.city && place.city.toLowerCase() !== nameLower && !parts.some((p) => p.toLowerCase() === place.city.toLowerCase())) {
            parts.push(place.city);
        }
        const regionVal = place.state || place.region;
        if (regionVal && regionVal.toLowerCase() !== nameLower && !parts.some((p) => p.toLowerCase() === regionVal.toLowerCase())) {
            parts.push(regionVal);
        }
        if (place.country && place.country.toLowerCase() !== nameLower && !parts.some((p) => p.toLowerCase() === place.country.toLowerCase())) {
            parts.push(place.country);
        }

        if (parts.length > 0) {
            return parts.join(', ');
        }
        return place.formattedAddress || place.country || '';
    }

    function formatSelectedInputLabel(place) {
        const sub = formatPlaceSubtitle(place);
        if (!sub) return place.name || '';
        if (sub.toLowerCase().startsWith((place.name || '').toLowerCase())) {
            return sub;
        }
        return `${place.name}, ${sub}`;
    }

    function formatPlaceTypeBadge(place) {
        const raw = String(place.placeType || place.category || 'place').toLowerCase();
        if (raw === 'country') return 'COUNTRY';
        if (raw === 'state') return 'STATE';
        if (raw === 'region') return 'REGION';
        if (raw === 'city') return 'CITY';
        if (raw === 'locality') return 'LOCALITY';
        return raw.replace(/_/g, ' ').toUpperCase();
    }

    function buildHighlightedTitleFragment(text, query) {
        const frag = document.createDocumentFragment();
        const safeText = String(text || '');
        const primaryToken = String(query || '').split(',')[0].trim();
        if (!primaryToken || primaryToken.length < 2) {
            frag.appendChild(document.createTextNode(safeText));
            return frag;
        }
        const idx = safeText.toLowerCase().indexOf(primaryToken.toLowerCase());
        if (idx === -1) {
            frag.appendChild(document.createTextNode(safeText));
            return frag;
        }
        if (idx > 0) {
            frag.appendChild(document.createTextNode(safeText.slice(0, idx)));
        }
        const mark = document.createElement('mark');
        mark.className = 'tp-suggest-match';
        mark.textContent = safeText.slice(idx, idx + primaryToken.length);
        frag.appendChild(mark);
        if (idx + primaryToken.length < safeText.length) {
            frag.appendChild(document.createTextNode(safeText.slice(idx + primaryToken.length)));
        }
        return frag;
    }

    function getCategoryIconSvg(place) {
        const cat = String(place.placeType || place.category || '').toLowerCase();
        if (cat === 'country') {
            return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
        }
        if (cat === 'state' || cat === 'region') {
            return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" x2="9" y1="3" y2="18"/><line x1="15" x2="15" y1="6" y2="21"/></svg>';
        }
        if (cat === 'beach') {
            return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M12 2v10"/><path d="M17 12a5 5 0 0 0-10 0"/></svg>';
        }
        if (cat === 'nature' || cat === 'mountain' || cat === 'waterfall') {
            return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>';
        }
        return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
    }

    function closeDropdown() {
        dropdown.style.display = 'none';
        dropdown.innerHTML = '';
        currentSuggestions = [];
        activeIndex = -1;
    }

    function navigateWithSelectedPlace(place) {
        if (!place) return;
        const lat = Number(place.latitude);
        const lng = Number(place.longitude);
        const coordsOk = window.TripUI
            ? window.TripUI.isValidCoordinate(lat, lng) && !(lat === 0 && lng === 0)
            : Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);

        if (!coordsOk) {
            window.TripUI?.showToast('Selected location is missing valid coordinates. Please choose another result.', 'error');
            return;
        }

        selectedPlace = place;
        selectedPlaceLabel = formatSelectedInputLabel(place);
        input.value = selectedPlaceLabel;
        closeDropdown();

        if (window.TripUI && typeof window.TripUI.buildSelectedDestinationUrl === 'function') {
            window.location.href = window.TripUI.buildSelectedDestinationUrl('search.html', place);
            return;
        }

        const params = new URLSearchParams({
            query: selectedPlaceLabel,
            placeId: place.placeId || '',
            lat: lat.toFixed(6),
            lng: lng.toFixed(6),
            country: place.country || '',
            countryCode: place.countryCode || '',
        });
        window.location.href = `search.html?${params.toString()}`;
    }

    function setHighlight(newIndex, scroll = true) {
        const rows = dropdown.querySelectorAll('.tp-suggest-row');
        rows.forEach((r, idx) => {
            if (idx === newIndex) {
                r.classList.add('is-highlighted');
                r.setAttribute('aria-selected', 'true');
                if (scroll) {
                    r.scrollIntoView({ block: 'nearest' });
                }
            } else {
                r.classList.remove('is-highlighted');
                r.removeAttribute('aria-selected');
            }
        });
        activeIndex = newIndex;
    }

    function buildScopeFooter(scope, query) {
        const footer = document.createElement('div');
        footer.className = 'tp-suggest-footer';

        const status = document.createElement('span');
        if (scope === 'country') {
            status.textContent = 'Filtered to requested country';
            footer.appendChild(status);
            return footer;
        }

        if (scope === 'worldwide' || isWorldwideMode) {
            status.textContent = 'Searching worldwide';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tp-suggest-scope-btn';
            btn.textContent = 'Prefer India';
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                isWorldwideMode = false;
                fetchSuggestions(query, { worldwide: false, bypassDebounce: true });
            });
            footer.appendChild(status);
            footer.appendChild(btn);
            return footer;
        }

        status.textContent = 'Default preference: India';
        const worldBtn = document.createElement('button');
        worldBtn.type = 'button';
        worldBtn.className = 'tp-suggest-scope-btn';
        worldBtn.setAttribute('data-action', 'search-worldwide');
        worldBtn.textContent = 'Search worldwide →';
        worldBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            isWorldwideMode = true;
            fetchSuggestions(query, { worldwide: true, bypassDebounce: true });
        });
        footer.appendChild(status);
        footer.appendChild(worldBtn);
        return footer;
    }

    function renderLoading() {
        activeIndex = -1;
        currentSuggestions = [];
        dropdown.innerHTML = `
            <div class="tp-suggest-status tp-suggest-loading">
                <svg class="tp-suggest-spinner" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                <span>Searching destinations...</span>
            </div>
        `;
        dropdown.style.display = 'block';
    }

    function renderEmpty(query, scope = 'default_in') {
        activeIndex = -1;
        currentSuggestions = [];
        dropdown.innerHTML = '';

        const box = document.createElement('div');
        box.className = 'tp-suggest-status tp-suggest-empty';
        box.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
        const msg = document.createElement('span');
        msg.textContent = `No destinations found for "${query}". Try adding a country name or searching worldwide.`;
        box.appendChild(msg);
        dropdown.appendChild(box);
        dropdown.appendChild(buildScopeFooter(scope, query));
        dropdown.style.display = 'block';
    }

    function renderError(query) {
        activeIndex = -1;
        currentSuggestions = [];
        dropdown.innerHTML = '';

        const box = document.createElement('div');
        box.className = 'tp-suggest-status tp-suggest-error';
        box.style.justifyContent = 'space-between';

        const leftWrap = document.createElement('div');
        leftWrap.style.cssText = 'display:flex; align-items:center; gap:0.55rem;';
        leftWrap.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
        const txt = document.createElement('span');
        txt.textContent = 'Unable to search destinations right now.';
        leftWrap.appendChild(txt);

        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'tp-suggest-retry-btn';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            fetchSuggestions(query, { worldwide: isWorldwideMode, bypassDebounce: true, bypassCache: true });
        });

        box.appendChild(leftWrap);
        box.appendChild(retryBtn);
        dropdown.appendChild(box);
        dropdown.style.display = 'block';
    }

    function renderPlaces(places, query, scope = 'default_in', ambiguityPrompt = false) {
        activeIndex = -1;
        currentSuggestions = places;
        currentScope = scope;
        dropdown.innerHTML = '';

        if (ambiguityPrompt && places.length > 1) {
            const hint = document.createElement('div');
            hint.className = 'tp-suggest-ambiguity-hint';
            hint.textContent = 'Multiple matching locations found — select a specific destination below:';
            dropdown.appendChild(hint);
        }

        places.forEach((place, index) => {
            const row = document.createElement('div');
            row.className = 'tp-suggest-row';
            row.setAttribute('role', 'option');
            row.setAttribute('id', `tp-suggest-opt-${index}`);
            row.setAttribute('data-index', String(index));

            const left = document.createElement('div');
            left.className = 'tp-suggest-left';

            const iconWrap = document.createElement('span');
            iconWrap.className = 'tp-suggest-icon';
            iconWrap.innerHTML = getCategoryIconSvg(place);

            const info = document.createElement('div');
            info.className = 'tp-suggest-info';

            const title = document.createElement('div');
            title.className = 'tp-suggest-title';
            title.appendChild(buildHighlightedTitleFragment(place.name, query));

            const sub = document.createElement('div');
            sub.className = 'tp-suggest-sub';
            sub.textContent = formatPlaceSubtitle(place);

            info.appendChild(title);
            info.appendChild(sub);

            left.appendChild(iconWrap);
            left.appendChild(info);
            row.appendChild(left);

            const tag = document.createElement('span');
            tag.className = 'tp-suggest-tag';
            tag.textContent = formatPlaceTypeBadge(place);
            row.appendChild(tag);

            row.addEventListener('click', () => {
                navigateWithSelectedPlace(place);
            });

            row.addEventListener('mouseenter', () => {
                setHighlight(index, false);
            });

            dropdown.appendChild(row);
        });

        dropdown.appendChild(buildScopeFooter(scope, query));
        dropdown.style.display = 'block';
    }

    async function fetchSuggestions(query, opts = {}) {
        const cleanQ = String(query || '').trim();
        const useWorldwide = Boolean(opts.worldwide);
        currentQueryText = cleanQ;

        clearTimeout(debounceTimer);
        if (activeAbortController) {
            activeAbortController.abort();
            activeAbortController = null;
        }

        if (cleanQ.length < 2) {
            closeDropdown();
            return [];
        }

        const cacheKey = `${cleanQ.toLowerCase()}|${useWorldwide ? 'world' : 'pref'}`;
        if (!opts.bypassCache && clientQueryCache.has(cacheKey)) {
            const cached = clientQueryCache.get(cacheKey);
            if (cached.places.length === 0) {
                renderEmpty(cleanQ, cached.scope);
            } else {
                renderPlaces(cached.places, cleanQ, cached.scope, Boolean(opts.ambiguityPrompt));
            }
            return cached.places;
        }

        const executeFetch = async () => {
            renderLoading();
            const seq = ++currentSearchSeq;
            activeAbortController = new AbortController();

            try {
                const apiParams = new URLSearchParams({
                    q: cleanQ,
                    autocomplete: 'true',
                    limit: '8',
                });
                if (useWorldwide) {
                    apiParams.set('worldwide', 'true');
                }

                const response = await fetch(`/api/geo/search?${apiParams.toString()}`, {
                    headers: { Accept: 'application/json' },
                    signal: activeAbortController.signal,
                });

                // Strictly ignore stale responses
                if (seq !== currentSearchSeq) return [];

                if (!response.ok) {
                    renderError(cleanQ);
                    return [];
                }

                const result = await response.json();
                if (seq !== currentSearchSeq) return [];

                const rawPlaces = result.data?.places || [];
                const validPlaces = rawPlaces.filter((p) => {
                    const lat = Number(p.latitude);
                    const lng = Number(p.longitude);
                    return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !(lat === 0 && lng === 0);
                });
                const scope = result.data?.scope || (useWorldwide ? 'worldwide' : 'default_in');

                clientQueryCache.set(cacheKey, { places: validPlaces, scope });

                if (validPlaces.length === 0) {
                    renderEmpty(cleanQ, scope);
                } else {
                    renderPlaces(validPlaces, cleanQ, scope, Boolean(opts.ambiguityPrompt));
                }
                return validPlaces;
            } catch (err) {
                if (err.name === 'AbortError' || seq !== currentSearchSeq) return [];
                console.warn('Hero autocomplete failed:', err);
                renderError(cleanQ);
                return [];
            } finally {
                if (seq === currentSearchSeq) {
                    activeAbortController = null;
                }
            }
        };

        if (opts.bypassDebounce) {
            return await executeFetch();
        }

        debounceTimer = setTimeout(() => {
            executeFetch();
        }, 180);
        return [];
    }

    input.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        // Reset explicit selection whenever user edits text
        if (selectedPlace && query !== selectedPlaceLabel) {
            selectedPlace = null;
            selectedPlaceLabel = '';
        }
        // Reset temporary worldwide toggle when user clears input
        if (query.length < 2) {
            isWorldwideMode = false;
        }
        fetchSuggestions(query, { worldwide: isWorldwideMode });
    });

    input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
            if (dropdown.style.display !== 'none' && currentSuggestions.length > 0) {
                e.preventDefault();
                const nextIndex = activeIndex < currentSuggestions.length - 1 ? activeIndex + 1 : 0;
                setHighlight(nextIndex, true);
            }
        } else if (e.key === 'ArrowUp') {
            if (dropdown.style.display !== 'none' && currentSuggestions.length > 0) {
                e.preventDefault();
                const prevIndex = activeIndex > 0 ? activeIndex - 1 : currentSuggestions.length - 1;
                setHighlight(prevIndex, true);
            }
        } else if (e.key === 'Enter') {
            if (dropdown.style.display !== 'none' && activeIndex >= 0 && currentSuggestions[activeIndex]) {
                e.preventDefault();
                navigateWithSelectedPlace(currentSuggestions[activeIndex]);
            }
        } else if (e.key === 'Escape') {
            closeDropdown();
        }
    });

    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !dropdown.contains(e.target)) {
            closeDropdown();
        }
    });

    heroAutocompleteController = {
        async handleExplicitSubmit() {
            const query = input.value.trim();
            if (!query) return;

            // 1. If user explicitly selected a place and hasn't edited the input, use it directly
            if (selectedPlace && query === selectedPlaceLabel) {
                navigateWithSelectedPlace(selectedPlace);
                return;
            }

            // 2. If user highlighted an option via keyboard, select it
            if (dropdown.style.display !== 'none' && activeIndex >= 0 && currentSuggestions[activeIndex]) {
                navigateWithSelectedPlace(currentSuggestions[activeIndex]);
                return;
            }

            // 3. Ensure we have fresh suggestions for the current input
            let suggestions = currentSuggestions;
            if (query.toLowerCase() !== currentQueryText.toLowerCase() || suggestions.length === 0) {
                suggestions = await fetchSuggestions(query, {
                    worldwide: isWorldwideMode,
                    bypassDebounce: true,
                    ambiguityPrompt: true,
                });
            }

            // 4. If exactly 1 unambiguous match exists, navigate with its exact coordinates
            if (suggestions.length === 1) {
                navigateWithSelectedPlace(suggestions[0]);
                return;
            }

            // 5. Multiple suggestions -> require explicit user selection instead of silently picking result #0
            if (suggestions.length > 1) {
                renderPlaces(suggestions, query, currentScope, true);
                setHighlight(0, false);
                input.focus();
            }
        },
    };
}

/**
 * TripPlanner Hero Background Slideshow Controller
 * Delivers seamless horizontal sliding transitions, Ken Burns zoom/pan,
 * continuous 5.5s autoplay, preloading, and error fallback resilience.
 */
function initHeroBackgroundSlideshow() {
    const slideshow = document.getElementById('hero-slideshow');
    const indicatorContainer = document.getElementById('hero-slide-indicators');
    if (!slideshow) return;

    const slides = Array.from(slideshow.querySelectorAll('.tp-hero-slide'));
    const dots = indicatorContainer ? Array.from(indicatorContainer.querySelectorAll('.tp-hero-dot')) : [];
    if (slides.length <= 1) return;

    let currentIndex = 0;
    let timerId = null;
    let isTransitioning = false;
    const SLIDE_DURATION = 5500; // 5.5 seconds

    // Preload all slide images to prevent network flash, with graceful fallback
    slides.forEach((slide) => {
        const bgDiv = slide.querySelector('.tp-hero-slide-bg');
        if (!bgDiv) return;
        const match = bgDiv.style.backgroundImage.match(/url\(['"]?(.*?)['"]?\)/);
        if (match && match[1]) {
            const img = new Image();
            img.src = match[1];
            img.onerror = () => {
                bgDiv.style.backgroundImage = "url('images/hero-slides/fallback.jpg')";
            };
        }
    });

    function showSlide(nextIndex, direction = 'forward') {
        if (isTransitioning || nextIndex === currentIndex) return;
        isTransitioning = true;

        const currentSlide = slides[currentIndex];
        const nextSlide = slides[nextIndex];

        // Prepare next slide position before triggering css transition
        nextSlide.classList.remove('is-active', 'is-leaving-left', 'is-leaving-right');
        nextSlide.style.transition = 'none';
        nextSlide.style.transform = direction === 'forward' ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)';
        nextSlide.style.opacity = '0';
        nextSlide.style.visibility = 'visible';

        // Force browser layout reflow so the transition starts from the prepared offset
        void nextSlide.offsetWidth;

        // Restore transitions
        nextSlide.style.transition = '';
        currentSlide.style.transition = '';

        // Animate outgoing slide
        currentSlide.classList.remove('is-active');
        if (direction === 'forward') {
            currentSlide.classList.add('is-leaving-left');
        } else {
            currentSlide.classList.add('is-leaving-right');
        }

        // Animate incoming slide
        nextSlide.classList.add('is-active');
        nextSlide.style.transform = '';
        nextSlide.style.opacity = '';

        // Update dot indicators
        if (dots.length > 0) {
            dots.forEach((dot, idx) => {
                if (idx === nextIndex) {
                    dot.classList.add('is-active');
                    dot.setAttribute('aria-current', 'true');
                } else {
                    dot.classList.remove('is-active');
                    dot.removeAttribute('aria-current');
                }
            });
        }

        // Preload upcoming slide
        const upcomingIndex = (nextIndex + 1) % slides.length;
        const upcomingBg = slides[upcomingIndex]?.querySelector('.tp-hero-slide-bg');
        if (upcomingBg) {
            const match = upcomingBg.style.backgroundImage.match(/url\(['"]?(.*?)['"]?\)/);
            if (match && match[1]) {
                const preloader = new Image();
                preloader.src = match[1];
            }
        }

        // Reset outgoing slide once animation finishes (1250ms transition)
        setTimeout(() => {
            currentSlide.classList.remove('is-leaving-left', 'is-leaving-right');
            currentSlide.style.visibility = 'hidden';
            currentIndex = nextIndex;
            isTransitioning = false;
        }, 1300);
    }

    function nextSlide() {
        const nextIdx = (currentIndex + 1) % slides.length;
        showSlide(nextIdx, 'forward');
    }

    function startTimer() {
        stopTimer();
        timerId = setInterval(nextSlide, SLIDE_DURATION);
    }

    function stopTimer() {
        if (timerId) {
            clearInterval(timerId);
            timerId = null;
        }
    }

    // Interactive dot indicators
    dots.forEach((dot, idx) => {
        dot.addEventListener('click', () => {
            if (idx === currentIndex) return;
            const dir = idx > currentIndex ? 'forward' : 'backward';
            showSlide(idx, dir);
            startTimer();
        });
    });

    // Pause autoplay when user focuses search bar to avoid distraction
    const searchInput = document.getElementById('destination-search');
    if (searchInput) {
        searchInput.addEventListener('focus', stopTimer);
        searchInput.addEventListener('blur', startTimer);
    }

    // Pause when tab is inactive, resume when tab is visible
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            stopTimer();
        } else {
            startTimer();
        }
    });

    // Initialize autoplay
    startTimer();
}
