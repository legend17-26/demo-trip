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
    initHeroDestinationAutocomplete();
    initHeroBackgroundSlideshow();
});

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
                profileLink.style.cssText = 'font-weight: 600; color: var(--primary); display: inline-flex; align-items: center; gap: 6px;';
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

function handleSearch() {
    const inputElement = document.getElementById('destination-search');
    if (!inputElement) return;

    const locationQuery = inputElement.value.trim();

    if (locationQuery) {
        const dropdown = document.getElementById('hero-search-suggestions');
        if (dropdown) dropdown.style.display = 'none';

        const params = new URLSearchParams({ query: locationQuery });
        window.location.href = `search.html?${params.toString()}`;
    } else {
        inputElement.focus();
        if (window.TripUI) {
            window.TripUI.showToast('Enter a destination city or hub to search.', 'info');
        }
    }
}

function initHeroDestinationAutocomplete() {
    const input = document.getElementById('destination-search');
    const dropdown = document.getElementById('hero-search-suggestions');
    if (!input || !dropdown) return;

    let debounceTimer = null;
    let currentSearchSeq = 0;
    let currentSuggestions = [];
    let activeIndex = -1;
    let activeAbortController = null;
    const clientQueryCache = new Map();

    function escapeHtml(text) {
        return String(text || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatPlaceSubtitle(place) {
        const parts = [];
        const nameLower = (place.name || '').toLowerCase();

        if (place.city && place.city.toLowerCase() !== nameLower && !parts.some(p => p.toLowerCase() === place.city.toLowerCase())) {
            parts.push(place.city);
        }
        if (place.region && place.region.toLowerCase() !== nameLower && !parts.some(p => p.toLowerCase() === place.region.toLowerCase())) {
            parts.push(place.region);
        }
        if (place.country && place.country.toLowerCase() !== nameLower && !parts.some(p => p.toLowerCase() === place.country.toLowerCase())) {
            parts.push(place.country);
        }

        if (parts.length > 0) {
            return parts.join(', ');
        }
        return place.formattedAddress || place.country || '';
    }

    function getCategoryIconSvg(category) {
        const cat = String(category || '').toLowerCase();
        if (cat === 'beach') {
            return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M12 2v10"/><path d="M17 12a5 5 0 0 0-10 0"/></svg>';
        }
        if (cat === 'religious') {
            return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M7 7h10M6 14h12"/></svg>';
        }
        if (cat === 'nature' || cat === 'mountain' || cat === 'waterfall') {
            return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>';
        }
        if (cat === 'museum' || cat === 'historical') {
            return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10h20L12 3 2 10z"/></svg>';
        }
        return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
    }

    function closeDropdown() {
        dropdown.style.display = 'none';
        dropdown.innerHTML = '';
        currentSuggestions = [];
        activeIndex = -1;
    }

    function selectSuggestion(place) {
        if (!place) return;
        const targetQuery = place.name || place.formattedAddress || '';
        input.value = targetQuery;
        closeDropdown();
        if (targetQuery) {
            const params = new URLSearchParams({ query: targetQuery });
            window.location.href = `search.html?${params.toString()}`;
        }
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

    function renderEmpty(query) {
        activeIndex = -1;
        currentSuggestions = [];
        dropdown.innerHTML = `
            <div class="tp-suggest-status tp-suggest-empty">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <span>No destinations found for "<strong>${escapeHtml(query)}</strong>". Try another city or spelling.</span>
            </div>
        `;
        dropdown.style.display = 'block';
    }

    function renderError() {
        activeIndex = -1;
        currentSuggestions = [];
        dropdown.innerHTML = `
            <div class="tp-suggest-status tp-suggest-error">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                <span>Unable to search destinations. Please check your connection and try again.</span>
            </div>
        `;
        dropdown.style.display = 'block';
    }

    function renderPlaces(places) {
        activeIndex = -1;
        currentSuggestions = places;
        dropdown.innerHTML = '';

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
            iconWrap.innerHTML = getCategoryIconSvg(place.category);

            const info = document.createElement('div');
            info.className = 'tp-suggest-info';

            const title = document.createElement('div');
            title.className = 'tp-suggest-title';
            title.textContent = place.name;

            const sub = document.createElement('div');
            sub.className = 'tp-suggest-sub';
            sub.textContent = formatPlaceSubtitle(place);

            info.appendChild(title);
            info.appendChild(sub);

            left.appendChild(iconWrap);
            left.appendChild(info);
            row.appendChild(left);

            if (place.category) {
                const tag = document.createElement('span');
                tag.className = 'tp-suggest-tag';
                tag.textContent = place.category.replace(/_/g, ' ');
                row.appendChild(tag);
            }

            row.addEventListener('click', () => {
                selectSuggestion(place);
            });

            row.addEventListener('mouseenter', () => {
                setHighlight(index, false);
            });

            dropdown.appendChild(row);
        });

        dropdown.style.display = 'block';
    }

    input.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearTimeout(debounceTimer);

        if (activeAbortController) {
            activeAbortController.abort();
            activeAbortController = null;
        }

        if (query.length < 2) {
            closeDropdown();
            return;
        }

        const normalizedQ = query.toLowerCase();
        if (clientQueryCache.has(normalizedQ)) {
            const cachedPlaces = clientQueryCache.get(normalizedQ);
            if (cachedPlaces.length === 0) {
                renderEmpty(query);
            } else {
                renderPlaces(cachedPlaces);
            }
            return;
        }

        debounceTimer = setTimeout(async () => {
            renderLoading();
            const seq = ++currentSearchSeq;
            activeAbortController = new AbortController();

            try {
                const response = await fetch(`/api/geo/search?q=${encodeURIComponent(query)}&autocomplete=true&limit=8`, {
                    headers: { 'Accept': 'application/json' },
                    signal: activeAbortController.signal
                });

                if (seq !== currentSearchSeq) return;

                if (!response.ok) {
                    renderError();
                    return;
                }

                const result = await response.json();
                if (seq !== currentSearchSeq) return;

                const places = result.data?.places || [];
                clientQueryCache.set(normalizedQ, places);

                if (places.length === 0) {
                    renderEmpty(query);
                } else {
                    renderPlaces(places);
                }
            } catch (err) {
                if (err.name === 'AbortError' || seq !== currentSearchSeq) return;
                console.warn('Hero autocomplete failed:', err);
                renderError();
            } finally {
                if (seq === currentSearchSeq) {
                    activeAbortController = null;
                }
            }
        }, 180);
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
                selectSuggestion(currentSuggestions[activeIndex]);
            } else {
                closeDropdown();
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
