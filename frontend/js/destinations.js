/**
 * TripPlanner 2.0 - Worldwide Country, Hierarchy, Geocoding & Discovery Controller
 * Path: js/destinations.js
 */

const DISCOVERY_CATEGORIES = [
    { key: 'all', label: 'All Categories' },
    { key: 'popular', label: 'Top Highlights' },
    { key: 'historical', label: 'Historic Sites' },
    { key: 'beach', label: 'Beaches & Coast' },
    { key: 'nature', label: 'Nature & Parks' },
    { key: 'mountain', label: 'Mountains' },
    { key: 'waterfall', label: 'Waterfalls' },
    { key: 'religious', label: 'Temples & Sacred' },
    { key: 'museum', label: 'Museums & Arts' },
    { key: 'adventure', label: 'Adventure & Sports' },
    { key: 'wildlife', label: 'Wildlife & Safari' },
    { key: 'family', label: 'Family Fun' },
    { key: 'shopping', label: 'Shopping Areas' },
    { key: 'entertainment', label: 'Entertainment' },
    { key: 'hidden_gem', label: 'Hidden Gems' }
];

const FEATURED_WORLD_HUBS = [
    { placeId: 'hub:JP:Tokyo', provider: 'atlas', name: 'Tokyo', displayName: 'Tokyo, Japan', country: 'Japan', countryCode: 'JP', region: 'Tokyo', city: 'Tokyo', formattedAddress: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503, category: 'city', description: 'Neon districts, ancient temples, and acclaimed ramen & sushi neighborhoods.', imageUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=800&q=80' },
    { placeId: 'hub:JP:Kyoto', provider: 'atlas', name: 'Kyoto', displayName: 'Kyoto, Japan', country: 'Japan', countryCode: 'JP', region: 'Kyoto Prefecture', city: 'Kyoto', formattedAddress: 'Kyoto, Japan', latitude: 35.0116, longitude: 135.7681, category: 'city', description: 'Vermilion shrine gates, Arashiyama bamboo groves, and wooden tea houses.', imageUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80' },
    { placeId: 'hub:FR:Paris', provider: 'atlas', name: 'Paris', displayName: 'Paris, France', country: 'France', countryCode: 'FR', region: 'Île-de-France', city: 'Paris', formattedAddress: 'Paris, France', latitude: 48.8566, longitude: 2.3522, category: 'city', description: 'Eiffel Tower riverfronts, world art museums, and lively boulevard cafés.', imageUrl: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80' },
    { placeId: 'hub:US:SanFrancisco', provider: 'atlas', name: 'San Francisco', displayName: 'San Francisco, USA', country: 'United States', countryCode: 'US', region: 'California', city: 'San Francisco', formattedAddress: 'San Francisco, California, United States', latitude: 37.7749, longitude: -122.4194, category: 'city', description: 'Golden Gate overlooks, cable car hills, and coastal bay trails.', imageUrl: 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?auto=format&fit=crop&w=800&q=80' },
    { placeId: 'hub:IN:Bengaluru', provider: 'atlas', name: 'Bengaluru', displayName: 'Bengaluru, India', country: 'India', countryCode: 'IN', region: 'Karnataka', city: 'Bengaluru', formattedAddress: 'Bengaluru, Karnataka, India', latitude: 12.9716, longitude: 77.5946, category: 'city', description: 'Botanical gardens, heritage palaces, craft coffee, and South Indian cuisine.', imageUrl: 'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=800&q=80' },
    { placeId: 'hub:AE:Dubai', provider: 'atlas', name: 'Dubai', displayName: 'Dubai, UAE', country: 'United Arab Emirates', countryCode: 'AE', region: 'Dubai', city: 'Dubai', formattedAddress: 'Dubai, United Arab Emirates', latitude: 25.2048, longitude: 55.2708, category: 'city', description: 'Downtown skyline landmarks, marina cruises, and desert adventures.', imageUrl: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=800&q=80' },
    { placeId: 'hub:ID:Bali', provider: 'atlas', name: 'Ubud', displayName: 'Ubud, Bali, Indonesia', country: 'Indonesia', countryCode: 'ID', region: 'Bali', city: 'Ubud', formattedAddress: 'Ubud, Bali, Indonesia', latitude: -8.5069, longitude: 115.2625, category: 'nature', description: 'Terraced jungle ridges, cliffside temples, and serene coastline.', imageUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80' },
    { placeId: 'hub:ZA:CapeTown', provider: 'atlas', name: 'Cape Town', displayName: 'Cape Town, South Africa', country: 'South Africa', countryCode: 'ZA', region: 'Western Cape', city: 'Cape Town', formattedAddress: 'Cape Town, South Africa', latitude: -33.9249, longitude: 18.4241, category: 'beach', description: 'Table Mountain cableways, coastal penguin coves, and Atlantic viewpoints.', imageUrl: 'https://images.unsplash.com/photo-1580060839134-75a5edca2e99?auto=format&fit=crop&w=800&q=80' }
];

let allCountriesCache = [];
let selectedCountry = null;
let selectedRegion = null;
let selectedCity = null;
let currentRegionsCache = [];
let currentCitiesCache = [];
let activeCategory = 'all';
let selectedCategories = new Set(['all']);
let activeSort = 'popularity';
let activeRadiusKm = 10;
let activeWithinFilter = '';
let currentCenter = null; // { latitude, longitude, placeName, country, countryCode }
let currentPlaces = [];
let currentOffset = 0;
const DISCOVER_LIMIT = 12;
let discoveryHasMore = false;
let currentViewMode = 'grid';
let discoveryMap = null;
let discoveryMarkers = [];
let detailMiniMap = null;
let isExplorerUserSignedIn = false;
let activeGlobalSearchAbort = null;
let activeGlobalSearchSeq = 0;
let activeDiscoverAbort = null;
let activeDiscoverSeq = 0;

// -----------------------------------------------------------------------------
// Destinations Hero Background Slideshow Controller
// -----------------------------------------------------------------------------

function initDestHeroBackgroundSlideshow() {
    const slideshowTrack = document.getElementById('dest-hero-slideshow');
    if (!slideshowTrack) return;

    const slides = Array.from(slideshowTrack.querySelectorAll('.dest-hero-slide'));
    if (slides.length <= 1) return;

    const indicatorContainer = document.getElementById('dest-slide-indicators');
    const dots = indicatorContainer ? Array.from(indicatorContainer.querySelectorAll('.dest-hero-dot')) : [];

    let currentIndex = 0;
    let isTransitioning = false;
    let timerId = null;
    const SLIDE_DURATION = 5000; // 5 seconds per requirement

    function ensureDestSlideLoaded(slideEl) {
        const bgDiv = slideEl?.querySelector('.dest-hero-slide-bg');
        if (!bgDiv || bgDiv.dataset.bgLoaded === 'true') return;
        const rawSrc =
            bgDiv.dataset.bg ||
            (bgDiv.style.backgroundImage.match(/url\(['"]?(.*?)['"]?\)/)?.[1] || '');
        if (!rawSrc) return;
        bgDiv.dataset.bgLoaded = 'true';
        if (!bgDiv.style.backgroundImage) {
            bgDiv.style.backgroundImage = `url('${rawSrc}')`;
        }
        const img = new Image();
        img.decoding = 'async';
        img.onerror = () => {
            bgDiv.style.backgroundImage = "url('images/hero-slides/fallback.jpg')";
        };
        img.src = rawSrc;
    }

    // Load active slide 0 immediately; defer slide 1 until after initial render
    ensureDestSlideLoaded(slides[0]);
    setTimeout(() => ensureDestSlideLoaded(slides[1]), 1800);

    function showSlide(nextIndex, direction = 'forward') {
        if (isTransitioning || nextIndex === currentIndex) return;
        isTransitioning = true;

        const currentSlide = slides[currentIndex];
        const nextSlide = slides[nextIndex];
        ensureDestSlideLoaded(nextSlide);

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

        // Lazily load only the upcoming slide
        const upcomingIndex = (nextIndex + 1) % slides.length;
        ensureDestSlideLoaded(slides[upcomingIndex]);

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
    const searchInput = document.getElementById('destination-search-bar');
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

document.addEventListener('DOMContentLoaded', async () => {
    // Non-blocking navbar session sync so hero, search, and destination layout render immediately
    if (window.TripUI) {
        window.TripUI.syncNavbarSession()
            .then((user) => {
                isExplorerUserSignedIn = Boolean(user);
            })
            .catch(() => {
                isExplorerUserSignedIn = false;
            });
    }

    initDestHeroBackgroundSlideshow();
    initCategoryMultiSelect();
    renderDiscoveryCategoryTabs();
    renderTripBasketDock();
    initializeSearchAutocomplete();
    initializeWithinAreaFilter();
    initHierarchySearchableAutocomplete();
    updateMoreFiltersBadge();

    // Load 250-country directory in parallel so initial URL searches execute immediately
    const countriesReadyPromise = loadAllCountriesDirectory().catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get('query') || params.get('dest') || params.get('q') || '';
    const worldwideParam = params.get('worldwide') === 'true';
    const countryParam = params.get('country') || '';
    const countryCodeParam = (params.get('countryCode') || '').trim().toUpperCase();
    const regionParam = params.get('region') || '';
    const placeIdParam = params.get('placeId') || '';
    const latParam = params.get('lat');
    const lngParam = params.get('lng');
    const parsedLat = latParam !== null && latParam !== '' ? Number(latParam) : NaN;
    const parsedLng = lngParam !== null && lngParam !== '' ? Number(lngParam) : NaN;
    const hasExactCoords =
        window.TripUI &&
        window.TripUI.isValidCoordinate(parsedLat, parsedLng) &&
        !(parsedLat === 0 && parsedLng === 0);

    if (hasExactCoords) {
        // Use the explicitly selected coordinates directly WITHOUT re-geocoding ambiguous text
        const storedPlace = window.TripUI.getSelectedDestination?.();
        const matchingStored =
            storedPlace && (!placeIdParam || storedPlace.placeId === placeIdParam) ? storedPlace : null;

        const displayLabel =
            initialQuery ||
            matchingStored?.displayName ||
            [matchingStored?.name, matchingStored?.country].filter(Boolean).join(', ') ||
            'Selected Destination';

        const searchBar = document.getElementById('destination-search-bar');
        if (searchBar) searchBar.value = displayLabel;

        currentCenter = {
            placeId: placeIdParam || matchingStored?.placeId || null,
            latitude: parsedLat,
            longitude: parsedLng,
            placeName: matchingStored?.name || initialQuery.split(',')[0].trim() || displayLabel,
            regionName: regionParam || matchingStored?.region || '',
            country: countryParam || matchingStored?.country || '',
            countryCode: countryCodeParam || matchingStored?.countryCode || '',
        };

        window.TripUI.setSelectedDestination?.({
            placeId: currentCenter.placeId || `selected:${parsedLat.toFixed(5)}_${parsedLng.toFixed(5)}`,
            name: currentCenter.placeName,
            region: currentCenter.regionName || null,
            country: currentCenter.country,
            countryCode: currentCenter.countryCode,
            formattedAddress: displayLabel,
            latitude: parsedLat,
            longitude: parsedLng,
            placeType: params.get('placeType') || matchingStored?.placeType || 'place',
            category: matchingStored?.category || 'place',
        });

        await runDiscoveryForLocation(currentCenter, true);
    } else if (initialQuery) {
        const searchBar = document.getElementById('destination-search-bar');
        if (searchBar) searchBar.value = initialQuery;
        await executeDirectGlobalSearch(initialQuery, { worldwide: worldwideParam, skipUrlUpdate: true });
    } else if (countryParam) {
        await countriesReadyPromise;
        await selectCountryByCode(countryParam);
    } else {
        renderWorldOverviewCards();
    }
});

// -----------------------------------------------------------------------------
// 1. Global Country Explorer (250 ISO 3166 Countries)
// -----------------------------------------------------------------------------

async function loadAllCountriesDirectory() {
    const COUNTRIES_CACHE_KEY = 'tp_geo_countries_v1';
    const COUNTRIES_TTL_MS = 10 * 60 * 1000;
    try {
        let cachedCountries = null;
        try {
            const raw = sessionStorage.getItem(COUNTRIES_CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.countries) && Date.now() - parsed.ts < COUNTRIES_TTL_MS) {
                    cachedCountries = parsed.countries;
                }
            }
        } catch {
            // Ignore storage restrictions
        }

        if (cachedCountries && cachedCountries.length > 0) {
            allCountriesCache = cachedCountries;
        } else {
            const res = await window.TripUI.apiFetch('/api/geo/countries');
            allCountriesCache = res.data?.countries || [];
            try {
                if (allCountriesCache.length > 0) {
                    sessionStorage.setItem(
                        COUNTRIES_CACHE_KEY,
                        JSON.stringify({ ts: Date.now(), countries: allCountriesCache })
                    );
                }
            } catch {
                // Ignore storage quota errors
            }
        }

        const note = document.getElementById('country-coverage-note');
        if (note) {
            note.textContent = `${allCountriesCache.length} ISO 3166 countries & territories loaded · Select any country or search globally`;
        }

        const select = document.getElementById('country-explorer-select');
        if (select) {
            select.innerHTML = '<option value="">-- Select Any Country (250 Worldwide) --</option>';
            allCountriesCache.forEach((c) => {
                const opt = document.createElement('option');
                opt.value = c.isoCode;
                opt.textContent = `${c.name} (${c.isoCode})`;
                select.appendChild(opt);
            });
        }

        renderCountryDrawerGrid(allCountriesCache);

        const filterInput = document.getElementById('country-filter-input');
        if (filterInput) {
            filterInput.addEventListener(
                'input',
                window.TripUI.debounce((e) => {
                    const q = e.target.value.trim().toLowerCase();
                    const filtered = !q
                        ? allCountriesCache
                        : allCountriesCache.filter(
                              (c) =>
                                  c.name.toLowerCase().includes(q) ||
                                  c.isoCode.toLowerCase() === q ||
                                  (c.alpha3 && c.alpha3.toLowerCase().includes(q)) ||
                                  (c.aliases || []).some((a) => a.toLowerCase().includes(q))
                          );
                    renderCountryDrawerGrid(filtered);
                }, 150)
            );
        }
    } catch (err) {
        console.error('Failed to load country directory:', err);
    }
}

function toggleAllCountriesDrawer() {
    const drawer = document.getElementById('country-directory-drawer');
    const btn = document.getElementById('btn-toggle-country-drawer');
    if (!drawer) return;
    const isOpen = drawer.style.display === 'block';
    drawer.style.display = isOpen ? 'none' : 'block';
    if (btn) {
        const textSpan = btn.querySelector('span');
        if (textSpan) {
            textSpan.textContent = isOpen ? 'Browse All 250 Countries' : 'Hide Country Directory';
        } else {
            btn.textContent = isOpen ? 'Browse All 250 Countries' : 'Hide Country Directory';
        }
    }
}

function renderCountryDrawerGrid(countries) {
    const grid = document.getElementById('country-directory-grid');
    const countEl = document.getElementById('country-drawer-count');
    if (!grid) return;

    grid.innerHTML = '';
    if (countEl) countEl.textContent = `${countries.length} countries shown`;

    countries.forEach((c) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `country-tile-btn${selectedCountry?.isoCode === c.isoCode ? ' active' : ''}`;

        const left = document.createElement('span');
        left.textContent = `${c.flag ? c.flag + ' ' : ''}${c.name}`;
        left.style.overflow = 'hidden';
        left.style.textOverflow = 'ellipsis';
        left.style.whiteSpace = 'nowrap';

        const code = document.createElement('span');
        code.style.cssText = 'font-size:0.74rem; opacity:0.75; flex-shrink:0;';
        code.textContent = c.isoCode;

        btn.appendChild(left);
        btn.appendChild(code);
        btn.addEventListener('click', () => {
            selectCountryByCode(c.isoCode);
            const drawer = document.getElementById('country-directory-drawer');
            if (drawer) drawer.style.display = 'none';
            const toggleBtn = document.getElementById('btn-toggle-country-drawer');
            if (toggleBtn) {
                const labelSpan = toggleBtn.querySelector('span');
                if (labelSpan) labelSpan.textContent = 'Browse All 250 Countries';
                else toggleBtn.textContent = 'Browse All 250 Countries';
            }
        });
        grid.appendChild(btn);
    });
}

// -----------------------------------------------------------------------------
// Searchable Hierarchy Dropdowns Controller (Country, State, City)
// -----------------------------------------------------------------------------

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function highlightMatch(text, query) {
    if (!text) return '';
    const safeText = String(text);
    if (!query || !query.trim()) return escapeHtml(safeText);
    const qLower = query.trim().toLowerCase();
    const idx = safeText.toLowerCase().indexOf(qLower);
    if (idx === -1) return escapeHtml(safeText);
    const before = safeText.slice(0, idx);
    const match = safeText.slice(idx, idx + query.trim().length);
    const after = safeText.slice(idx + query.trim().length);
    return `${escapeHtml(before)}<span class="geo-opt-match">${escapeHtml(match)}</span>${escapeHtml(after)}`;
}

function closeAllHierarchyDropdowns() {
    ['country', 'state', 'city'].forEach((type) => {
        const dropdown = document.getElementById(`${type}-autocomplete-dropdown`);
        const group = document.getElementById(`${type}-field-group`);
        const input = document.getElementById(`${type}-search-input`);
        const box = document.getElementById(`${type}-autocomplete-box`);
        if (dropdown) dropdown.style.display = 'none';
        if (group) group.classList.remove('is-open');
        if (box) box.classList.remove('is-active');
        if (input) input.setAttribute('aria-expanded', 'false');
    });
    if (typeof closeCategoryMultiSelectDropdown === 'function') {
        closeCategoryMultiSelectDropdown();
    }
}

function openHierarchyDropdown(type) {
    closeAllHierarchyDropdowns();
    if (typeof closeCategoryMultiSelectDropdown === 'function') {
        closeCategoryMultiSelectDropdown();
    }
    const dropdown = document.getElementById(`${type}-autocomplete-dropdown`);
    const group = document.getElementById(`${type}-field-group`);
    const input = document.getElementById(`${type}-search-input`);
    const box = document.getElementById(`${type}-autocomplete-box`);
    if (dropdown) dropdown.style.display = 'block';
    if (group) group.classList.add('is-open');
    if (box) box.classList.add('is-active');
    if (input) input.setAttribute('aria-expanded', 'true');
}

function isHierarchyDropdownOpen(type) {
    const dropdown = document.getElementById(`${type}-autocomplete-dropdown`);
    return dropdown && dropdown.style.display === 'block';
}

function attachDropdownKeyboardNav(input, dropdown) {
    let focusedIndex = -1;

    const getOptions = () => Array.from(dropdown.querySelectorAll('.geo-option-row'));

    const updateFocusedOption = (options) => {
        options.forEach((opt, idx) => {
            if (idx === focusedIndex) {
                opt.classList.add('is-focused');
                opt.scrollIntoView({ block: 'nearest' });
            } else {
                opt.classList.remove('is-focused');
            }
        });
    };

    input.addEventListener('keydown', (e) => {
        if (dropdown.style.display !== 'block') {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                input.dispatchEvent(new Event('focus'));
            }
            return;
        }

        const options = getOptions();
        if (options.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            focusedIndex = (focusedIndex + 1) % options.length;
            updateFocusedOption(options);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            focusedIndex = (focusedIndex - 1 + options.length) % options.length;
            updateFocusedOption(options);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (focusedIndex >= 0 && focusedIndex < options.length) {
                options[focusedIndex].click();
            } else if (options.length > 0) {
                options[0].click();
            }
            focusedIndex = -1;
        } else if (e.key === 'Escape') {
            e.preventDefault();
            closeAllHierarchyDropdowns();
            focusedIndex = -1;
        }
    });
}

function renderCountryDropdownOptions(query = '') {
    const dropdown = document.getElementById('country-autocomplete-dropdown');
    if (!dropdown) return;

    const q = query.trim().toLowerCase();
    let matches = [];

    if (!q) {
        matches = allCountriesCache.slice();
    } else {
        const exact = [];
        const prefix = [];
        const aliasPrefix = [];
        const substring = [];

        allCountriesCache.forEach((c) => {
            const nameLower = c.name.toLowerCase();
            const codeLower = c.isoCode.toLowerCase();
            const alpha3Lower = (c.alpha3 || '').toLowerCase();
            const aliases = (c.aliases || []).map((a) => a.toLowerCase());

            if (nameLower === q || codeLower === q || alpha3Lower === q) {
                exact.push(c);
            } else if (nameLower.startsWith(q) || codeLower.startsWith(q) || alpha3Lower.startsWith(q)) {
                prefix.push(c);
            } else if (aliases.some((a) => a.startsWith(q))) {
                aliasPrefix.push(c);
            } else if (nameLower.includes(q) || aliases.some((a) => a.includes(q))) {
                substring.push(c);
            }
        });

        matches = [...exact, ...prefix, ...aliasPrefix, ...substring];
    }

    if (matches.length === 0) {
        dropdown.innerHTML = '<div class="geo-option-empty">No matching countries found</div>';
        return;
    }

    dropdown.innerHTML = '';
    matches.forEach((c) => {
        const row = document.createElement('div');
        row.className = `geo-option-row${selectedCountry?.isoCode === c.isoCode ? ' is-selected' : ''}`;
        row.setAttribute('role', 'option');
        row.dataset.iso = c.isoCode;

        row.innerHTML = `
            <div class="geo-option-main">
                <span class="geo-option-name">${highlightMatch(c.name, query)}</span>
            </div>
            <span class="geo-option-badge">${escapeHtml(c.isoCode)}</span>
        `;

        row.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllHierarchyDropdowns();
            selectCountryByCode(c.isoCode);
        });

        dropdown.appendChild(row);
    });
}

function renderStateDropdownOptions(query = '') {
    const dropdown = document.getElementById('state-autocomplete-dropdown');
    if (!dropdown) return;

    if (!selectedCountry) {
        dropdown.innerHTML = '<div class="geo-option-empty">Select a country first</div>';
        return;
    }

    if (!currentRegionsCache || currentRegionsCache.length === 0) {
        dropdown.innerHTML = '<div class="geo-option-empty">No subdivisions for this country (direct cities loaded)</div>';
        return;
    }

    const q = query.trim().toLowerCase();
    let matches = [];

    if (!q) {
        matches = currentRegionsCache.slice();
    } else {
        const prefix = [];
        const substring = [];

        currentRegionsCache.forEach((r) => {
            const nameLower = r.name.toLowerCase();
            const codeLower = (r.isoCode || '').toLowerCase();
            if (nameLower.startsWith(q) || codeLower.startsWith(q)) {
                prefix.push(r);
            } else if (nameLower.includes(q)) {
                substring.push(r);
            }
        });
        matches = [...prefix, ...substring];
    }

    dropdown.innerHTML = '';

    // Always provide "All States / Provinces" at top
    const allRow = document.createElement('div');
    allRow.className = `geo-option-row geo-option-special${!selectedRegion ? ' is-selected' : ''}`;
    allRow.setAttribute('role', 'option');
    allRow.innerHTML = `
        <div class="geo-option-main">
            <span class="geo-option-name">-- All ${currentRegionsCache.length} States / Provinces --</span>
        </div>
    `;
    allRow.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAllHierarchyDropdowns();
        handleStateDropdownChange('');
    });
    dropdown.appendChild(allRow);

    if (matches.length === 0) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'geo-option-empty';
        emptyDiv.textContent = 'No matching states or provinces found';
        dropdown.appendChild(emptyDiv);
        return;
    }

    matches.forEach((r) => {
        const row = document.createElement('div');
        row.className = `geo-option-row${selectedRegion?.isoCode === r.isoCode ? ' is-selected' : ''}`;
        row.setAttribute('role', 'option');
        row.dataset.code = r.isoCode;

        row.innerHTML = `
            <div class="geo-option-main">
                <span class="geo-option-name">${highlightMatch(r.name, query)}</span>
            </div>
            ${r.isoCode ? `<span class="geo-option-badge">${escapeHtml(r.isoCode)}</span>` : ''}
        `;

        row.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllHierarchyDropdowns();
            handleStateDropdownChange(r.isoCode);
        });

        dropdown.appendChild(row);
    });
}

let remoteCitySearchDebounceTimer = null;

function renderCityDropdownOptions(query = '', additionalCities = []) {
    const dropdown = document.getElementById('city-autocomplete-dropdown');
    if (!dropdown) return;

    if (!selectedCountry) {
        dropdown.innerHTML = '<div class="geo-option-empty">Select a country first</div>';
        return;
    }

    const q = query.trim().toLowerCase();
    const combined = [...(currentCitiesCache || [])];

    // Merge additionalCities if not already present
    additionalCities.forEach((ac) => {
        if (!combined.some((c) => c.name.toLowerCase() === ac.name.toLowerCase())) {
            combined.push(ac);
        }
    });

    let matches = [];
    if (!q) {
        matches = combined.slice(0, 80);
    } else {
        const prefix = [];
        const substring = [];

        combined.forEach((c) => {
            const nameLower = c.name.toLowerCase();
            const stateLower = (c.stateName || '').toLowerCase();
            if (nameLower.startsWith(q)) {
                prefix.push(c);
            } else if (nameLower.includes(q) || stateLower.includes(q)) {
                substring.push(c);
            }
        });
        matches = [...prefix, ...substring].slice(0, 80);
    }

    if (matches.length === 0) {
        dropdown.innerHTML = '<div class="geo-option-empty">No matching cities or towns found</div>';
        return;
    }

    dropdown.innerHTML = '';
    matches.forEach((c) => {
        const encodedVal = `${c.name}|${c.latitude}|${c.longitude}`;
        const isSelected = selectedCity && selectedCity.name.toLowerCase() === c.name.toLowerCase();
        const row = document.createElement('div');
        row.className = `geo-option-row${isSelected ? ' is-selected' : ''}`;
        row.setAttribute('role', 'option');

        row.innerHTML = `
            <div class="geo-option-main">
                <span class="geo-option-name">${highlightMatch(c.name, query)}</span>
            </div>
            ${c.stateName ? `<span class="geo-option-badge">${highlightMatch(c.stateName, query)}</span>` : ''}
        `;

        row.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllHierarchyDropdowns();
            handleCityDropdownChange(encodedVal);
        });

        dropdown.appendChild(row);
    });
}

function triggerRemoteCitySearch(query) {
    if (!selectedCountry || !query || query.trim().length < 2) return;
    clearTimeout(remoteCitySearchDebounceTimer);

    remoteCitySearchDebounceTimer = setTimeout(async () => {
        try {
            const params = new URLSearchParams({
                countryCode: selectedCountry.isoCode,
                search: query.trim(),
                limit: '40',
                page: '1',
            });
            if (selectedRegion?.isoCode) {
                params.set('stateCode', selectedRegion.isoCode);
            }
            const res = await window.TripUI.apiFetch(`/api/geo/cities?${params.toString()}`);
            const remoteCities = res.data?.items || [];
            if (isHierarchyDropdownOpen('city')) {
                renderCityDropdownOptions(query, remoteCities);
            }
        } catch (err) {
            console.warn('Remote city autocomplete search failed:', err);
        }
    }, 250);
}

function initHierarchySearchableAutocomplete() {
    const countryBox = document.getElementById('country-autocomplete-box');
    const countryInput = document.getElementById('country-search-input');
    const countryDropdown = document.getElementById('country-autocomplete-dropdown');
    const countryClear = document.getElementById('country-clear-btn');

    const stateBox = document.getElementById('state-autocomplete-box');
    const stateInput = document.getElementById('state-search-input');
    const stateDropdown = document.getElementById('state-autocomplete-dropdown');
    const stateClear = document.getElementById('state-clear-btn');

    const cityBox = document.getElementById('city-autocomplete-box');
    const cityInput = document.getElementById('city-search-input');
    const cityDropdown = document.getElementById('city-autocomplete-dropdown');
    const cityClear = document.getElementById('city-clear-btn');

    // 1. COUNTRY AUTOCOMPLETE
    if (countryInput && countryDropdown) {
        countryBox?.addEventListener('click', (e) => {
            if (e.target.closest('#country-clear-btn')) return;
            countryInput.focus();
            renderCountryDropdownOptions(countryInput.value);
            openHierarchyDropdown('country');
        });

        countryInput.addEventListener('focus', () => {
            renderCountryDropdownOptions(countryInput.value);
            openHierarchyDropdown('country');
        });

        countryInput.addEventListener('input', () => {
            renderCountryDropdownOptions(countryInput.value);
            openHierarchyDropdown('country');
            if (countryClear) {
                countryClear.style.display = countryInput.value.trim() ? 'flex' : 'none';
            }
        });

        countryClear?.addEventListener('click', (e) => {
            e.stopPropagation();
            resetToWorldOverview();
        });

        attachDropdownKeyboardNav(countryInput, countryDropdown);
    }

    // 2. STATE AUTOCOMPLETE
    if (stateInput && stateDropdown) {
        stateBox?.addEventListener('click', (e) => {
            if (stateInput.disabled || e.target.closest('#state-clear-btn')) return;
            stateInput.focus();
            renderStateDropdownOptions(stateInput.value);
            openHierarchyDropdown('state');
        });

        stateInput.addEventListener('focus', () => {
            if (stateInput.disabled) return;
            renderStateDropdownOptions(stateInput.value);
            openHierarchyDropdown('state');
        });

        stateInput.addEventListener('input', () => {
            if (stateInput.disabled) return;
            renderStateDropdownOptions(stateInput.value);
            openHierarchyDropdown('state');
            if (stateClear) {
                stateClear.style.display = stateInput.value.trim() ? 'flex' : 'none';
            }
        });

        stateClear?.addEventListener('click', (e) => {
            e.stopPropagation();
            handleStateDropdownChange('');
        });

        attachDropdownKeyboardNav(stateInput, stateDropdown);
    }

    // 3. CITY AUTOCOMPLETE
    if (cityInput && cityDropdown) {
        cityBox?.addEventListener('click', (e) => {
            if (cityInput.disabled || e.target.closest('#city-clear-btn')) return;
            cityInput.focus();
            renderCityDropdownOptions(cityInput.value);
            openHierarchyDropdown('city');
        });

        cityInput.addEventListener('focus', () => {
            if (cityInput.disabled) return;
            renderCityDropdownOptions(cityInput.value);
            openHierarchyDropdown('city');
        });

        cityInput.addEventListener('input', () => {
            if (cityInput.disabled) return;
            const q = cityInput.value;
            renderCityDropdownOptions(q);
            openHierarchyDropdown('city');
            if (cityClear) {
                cityClear.style.display = q.trim() ? 'flex' : 'none';
            }
            if (q.trim().length >= 2) {
                triggerRemoteCitySearch(q);
            }
        });

        cityClear?.addEventListener('click', (e) => {
            e.stopPropagation();
            handleCityDropdownChange('');
        });

        attachDropdownKeyboardNav(cityInput, cityDropdown);
    }

    // 4. GLOBAL DISMISS LISTENERS
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.geo-autocomplete-box')) {
            closeAllHierarchyDropdowns();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeAllHierarchyDropdowns();
        }
    });
}

async function handleCountryDropdownChange(isoCode) {
    if (!isoCode) {
        resetToWorldOverview();
        return;
    }
    await selectCountryByCode(isoCode);
}

async function selectCountryByCode(isoCode) {
    selectedRegion = null;
    selectedCity = null;

    // Immediately reflect selected country in input if cached
    const foundCountry = allCountriesCache.find((c) => c.isoCode.toUpperCase() === isoCode.toUpperCase());
    const countryInput = document.getElementById('country-search-input');
    const countryClear = document.getElementById('country-clear-btn');
    const countrySelect = document.getElementById('country-explorer-select');

    if (foundCountry) {
        selectedCountry = foundCountry;
        if (countryInput) countryInput.value = foundCountry.name;
        if (countryClear) countryClear.style.display = 'flex';
        if (countrySelect) countrySelect.value = foundCountry.isoCode;
    }

    const stateSelect = document.getElementById('state-explorer-select');
    const stateInput = document.getElementById('state-search-input');
    const stateBox = document.getElementById('state-autocomplete-box');
    const stateClear = document.getElementById('state-clear-btn');

    const citySelect = document.getElementById('city-explorer-select');
    const cityInput = document.getElementById('city-search-input');
    const cityBox = document.getElementById('city-autocomplete-box');
    const cityClear = document.getElementById('city-clear-btn');

    if (stateSelect) {
        stateSelect.disabled = true;
        stateSelect.innerHTML = '<option value="">Loading regions...</option>';
    }
    if (stateInput) {
        stateInput.disabled = true;
        stateInput.value = '';
        stateInput.placeholder = 'Loading regions...';
    }
    if (stateBox) stateBox.classList.add('is-disabled');
    if (stateClear) stateClear.style.display = 'none';

    if (citySelect) {
        citySelect.disabled = true;
        citySelect.innerHTML = '<option value="">-- Select a region first --</option>';
    }
    if (cityInput) {
        cityInput.disabled = true;
        cityInput.value = '';
        cityInput.placeholder = '-- Select a region or search --';
    }
    if (cityBox) cityBox.classList.add('is-disabled');
    if (cityClear) cityClear.style.display = 'none';

    try {
        const res = await window.TripUI.apiFetch(`/api/geo/countries/${encodeURIComponent(isoCode)}/regions`);
        const data = res.data;
        selectedCountry = data.country;

        if (selectedCountry) {
            if (countryInput) countryInput.value = selectedCountry.name;
            if (countryClear) countryClear.style.display = 'flex';
            if (countrySelect) countrySelect.value = selectedCountry.isoCode;
        }

        const regions = data.regions || [];
        const directCities = data.directCities || [];
        currentRegionsCache = regions;

        if (stateSelect) {
            stateSelect.innerHTML = '';
            if (regions.length > 0) {
                const defaultOpt = document.createElement('option');
                defaultOpt.value = '';
                defaultOpt.textContent = `-- All ${regions.length} States / Provinces --`;
                stateSelect.appendChild(defaultOpt);
                regions.forEach((r) => {
                    const opt = document.createElement('option');
                    opt.value = r.isoCode;
                    opt.textContent = r.name;
                    opt.dataset.lat = r.latitude ?? '';
                    opt.dataset.lng = r.longitude ?? '';
                    opt.dataset.name = r.name;
                    stateSelect.appendChild(opt);
                });
                stateSelect.disabled = false;
            } else {
                const opt = document.createElement('option');
                opt.value = '';
                opt.textContent = 'No subdivisions (Direct cities loaded)';
                stateSelect.appendChild(opt);
                stateSelect.disabled = true;
            }
        }

        if (regions.length > 0) {
            if (stateInput) {
                stateInput.disabled = false;
                stateInput.value = '';
                stateInput.placeholder = `Search state or province (${regions.length} available)...`;
            }
            if (stateBox) stateBox.classList.remove('is-disabled');
        } else {
            if (stateInput) {
                stateInput.disabled = true;
                stateInput.value = '';
                stateInput.placeholder = 'No subdivisions (Direct cities loaded)';
            }
            if (stateBox) stateBox.classList.add('is-disabled');
        }

        if (regions.length === 0 && directCities.length > 0 && citySelect) {
            populateCityDropdown(directCities);
        } else if (selectedCountry) {
            await loadCitiesForHierarchy(selectedCountry.isoCode, null);
        }

        updateBreadcrumb();

        if (selectedCountry?.latitude !== null && selectedCountry?.longitude !== null) {
            await runDiscoveryForLocation(
                {
                    latitude: selectedCountry.latitude,
                    longitude: selectedCountry.longitude,
                    placeName: selectedCountry.name,
                    country: selectedCountry.name,
                    countryCode: selectedCountry.isoCode,
                },
                true
            );
        }
    } catch (err) {
        window.TripUI?.showToast(err.message || 'Unable to load country regions.', 'error');
    }
}

async function handleStateDropdownChange(stateCode) {
    selectedCity = null;
    if (!selectedCountry) return;

    const stateSelect = document.getElementById('state-explorer-select');
    const stateInput = document.getElementById('state-search-input');
    const stateClear = document.getElementById('state-clear-btn');
    const cityInput = document.getElementById('city-search-input');
    const cityClear = document.getElementById('city-clear-btn');

    if (cityInput) cityInput.value = '';
    if (cityClear) cityClear.style.display = 'none';

    if (!stateCode) {
        selectedRegion = null;
        if (stateInput) {
            stateInput.value = '';
            stateInput.placeholder = currentRegionsCache.length
                ? `-- All ${currentRegionsCache.length} States / Provinces --`
                : 'Search state or province...';
        }
        if (stateClear) stateClear.style.display = 'none';
        if (stateSelect) stateSelect.value = '';

        updateBreadcrumb();
        await loadCitiesForHierarchy(selectedCountry.isoCode, null);
        if (selectedCountry.latitude !== null && selectedCountry.longitude !== null) {
            await runDiscoveryForLocation(
                {
                    latitude: selectedCountry.latitude,
                    longitude: selectedCountry.longitude,
                    placeName: selectedCountry.name,
                    country: selectedCountry.name,
                    countryCode: selectedCountry.isoCode,
                },
                true
            );
        }
        return;
    }

    const reg = currentRegionsCache.find((r) => r.isoCode === stateCode);
    selectedRegion = {
        isoCode: stateCode,
        name: reg?.name || stateCode,
        latitude: reg?.latitude !== null && reg?.latitude !== undefined ? Number(reg.latitude) : null,
        longitude: reg?.longitude !== null && reg?.longitude !== undefined ? Number(reg.longitude) : null,
    };

    if (stateInput) stateInput.value = selectedRegion.name;
    if (stateClear) stateClear.style.display = 'flex';
    if (stateSelect) stateSelect.value = stateCode;

    updateBreadcrumb();
    await loadCitiesForHierarchy(selectedCountry.isoCode, stateCode);

    if (selectedRegion.latitude !== null && selectedRegion.longitude !== null) {
        await runDiscoveryForLocation(
            {
                latitude: selectedRegion.latitude,
                longitude: selectedRegion.longitude,
                placeName: selectedRegion.name,
                country: selectedCountry.name,
                countryCode: selectedCountry.isoCode,
            },
            true
        );
    }
}

async function loadCitiesForHierarchy(countryCode, stateCode) {
    const citySelect = document.getElementById('city-explorer-select');
    const cityInput = document.getElementById('city-search-input');
    const cityBox = document.getElementById('city-autocomplete-box');

    if (citySelect) {
        citySelect.disabled = true;
        citySelect.innerHTML = '<option value="">Loading cities...</option>';
    }
    if (cityInput) {
        cityInput.disabled = true;
        cityInput.placeholder = 'Loading cities...';
    }
    if (cityBox) cityBox.classList.add('is-disabled');

    try {
        const params = new URLSearchParams({ countryCode, limit: '100', page: '1' });
        if (stateCode) params.set('stateCode', stateCode);
        const res = await window.TripUI.apiFetch(`/api/geo/cities?${params.toString()}`);
        const cities = res.data?.items || [];
        populateCityDropdown(cities);
    } catch (err) {
        if (citySelect) citySelect.innerHTML = '<option value="">Failed to load cities</option>';
        if (cityInput) cityInput.placeholder = 'Failed to load cities';
    }
}

function populateCityDropdown(cities) {
    currentCitiesCache = cities || [];

    const citySelect = document.getElementById('city-explorer-select');
    const cityInput = document.getElementById('city-search-input');
    const cityBox = document.getElementById('city-autocomplete-box');
    const cityClear = document.getElementById('city-clear-btn');

    if (citySelect) {
        citySelect.innerHTML = '';
    }

    if (!cities || cities.length === 0) {
        if (citySelect) {
            citySelect.innerHTML = '<option value="">Use search bar for towns/villages</option>';
            citySelect.disabled = true;
        }
        if (cityInput) {
            cityInput.disabled = true;
            cityInput.value = '';
            cityInput.placeholder = 'Use search bar for towns/villages';
        }
        if (cityBox) cityBox.classList.add('is-disabled');
        if (cityClear) cityClear.style.display = 'none';
        return;
    }

    if (citySelect) {
        const first = document.createElement('option');
        first.value = '';
        first.textContent = `-- Choose from ${cities.length} Cities / Towns --`;
        citySelect.appendChild(first);

        cities.forEach((city) => {
            const opt = document.createElement('option');
            opt.value = `${city.name}|${city.latitude}|${city.longitude}`;
            opt.textContent = city.stateName && !selectedRegion ? `${city.name} (${city.stateName})` : city.name;
            citySelect.appendChild(opt);
        });
        citySelect.disabled = false;
    }

    if (cityInput) {
        cityInput.disabled = false;
        cityInput.placeholder = `Search from ${cities.length} cities or towns...`;
        if (!selectedCity) {
            cityInput.value = '';
            if (cityClear) cityClear.style.display = 'none';
        }
    }
    if (cityBox) cityBox.classList.remove('is-disabled');
}

async function handleCityDropdownChange(encodedValue) {
    const cityInput = document.getElementById('city-search-input');
    const cityClear = document.getElementById('city-clear-btn');
    const citySelect = document.getElementById('city-explorer-select');

    if (!encodedValue) {
        selectedCity = null;
        if (cityInput) cityInput.value = '';
        if (cityClear) cityClear.style.display = 'none';
        if (citySelect) citySelect.value = '';
        updateBreadcrumb();
        return;
    }

    const [cityName, latStr, lngStr] = encodedValue.split('|');
    selectedCity = {
        name: cityName,
        latitude: Number(latStr),
        longitude: Number(lngStr),
    };

    if (cityInput) cityInput.value = cityName;
    if (cityClear) cityClear.style.display = 'flex';
    if (citySelect) citySelect.value = encodedValue;

    updateBreadcrumb();

    await runDiscoveryForLocation(
        {
            latitude: selectedCity.latitude,
            longitude: selectedCity.longitude,
            placeName: selectedCity.name,
            country: selectedCountry?.name || '',
            countryCode: selectedCountry?.isoCode || '',
        },
        true
    );
}

function updateBreadcrumb() {
    const bar = document.getElementById('geo-breadcrumb-bar');
    if (!bar) return;
    bar.innerHTML = '';

    const addCrumb = (label, isActive, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `crumb-btn${isActive ? ' active' : ''}`;
        btn.textContent = label;
        btn.addEventListener('click', onClick);
        bar.appendChild(btn);
    };

    const addSep = () => {
        const s = document.createElement('span');
        s.textContent = '→';
        s.style.opacity = '0.5';
        bar.appendChild(s);
    };

    addCrumb('World', !selectedCountry && !currentCenter, resetToWorldOverview);

    if (selectedCountry) {
        addSep();
        addCrumb(
            `${selectedCountry.flag ? selectedCountry.flag + ' ' : ''}${selectedCountry.name}`,
            Boolean(selectedCountry && !selectedRegion && !selectedCity),
            () => selectCountryByCode(selectedCountry.isoCode)
        );
    }
    if (selectedRegion) {
        addSep();
        addCrumb(
            selectedRegion.name,
            Boolean(selectedRegion && !selectedCity),
            () => {
                selectedCity = null;
                updateBreadcrumb();
                if (selectedRegion.latitude && selectedRegion.longitude) {
                    runDiscoveryForLocation(
                        {
                            latitude: selectedRegion.latitude,
                            longitude: selectedRegion.longitude,
                            placeName: selectedRegion.name,
                            country: selectedCountry?.name || '',
                            countryCode: selectedCountry?.isoCode || '',
                        },
                        true
                    );
                }
            }
        );
    }
    if (selectedCity) {
        addSep();
        addCrumb(selectedCity.name, true, () => {
            runDiscoveryForLocation(
                {
                    latitude: selectedCity.latitude,
                    longitude: selectedCity.longitude,
                    placeName: selectedCity.name,
                    country: selectedCountry?.name || '',
                    countryCode: selectedCountry?.isoCode || '',
                },
                true
            );
        });
    } else if (currentCenter && !selectedCountry) {
        addSep();
        addCrumb(currentCenter.placeName || 'Search Focus', true, () => {});
    }
}

function resetToWorldOverview() {
    selectedCountry = null;
    selectedRegion = null;
    selectedCity = null;
    currentCenter = null;
    currentRegionsCache = [];
    currentCitiesCache = [];

    const cSel = document.getElementById('country-explorer-select');
    const sSel = document.getElementById('state-explorer-select');
    const ciSel = document.getElementById('city-explorer-select');
    if (cSel) cSel.value = '';
    if (sSel) {
        sSel.innerHTML = '<option value="">-- Select a country first --</option>';
        sSel.disabled = true;
    }
    if (ciSel) {
        ciSel.innerHTML = '<option value="">-- Select a region or search --</option>';
        ciSel.disabled = true;
    }

    const cInput = document.getElementById('country-search-input');
    const cClear = document.getElementById('country-clear-btn');
    if (cInput) cInput.value = '';
    if (cClear) cClear.style.display = 'none';

    const sInput = document.getElementById('state-search-input');
    const sBox = document.getElementById('state-autocomplete-box');
    const sClear = document.getElementById('state-clear-btn');
    if (sInput) {
        sInput.value = '';
        sInput.disabled = true;
        sInput.placeholder = 'State / Province...';
    }
    if (sBox) sBox.classList.add('is-disabled');
    if (sClear) sClear.style.display = 'none';

    const ciInput = document.getElementById('city-search-input');
    const ciBox = document.getElementById('city-autocomplete-box');
    const ciClear = document.getElementById('city-clear-btn');
    if (ciInput) {
        ciInput.value = '';
        ciInput.disabled = true;
        ciInput.placeholder = 'City / Town...';
    }
    if (ciBox) ciBox.classList.add('is-disabled');
    if (ciClear) ciClear.style.display = 'none';

    closeAllHierarchyDropdowns();
    updateBreadcrumb();
    renderWorldOverviewCards();
}

// -----------------------------------------------------------------------------
// 2. Global Real-Time Autocomplete & Direct Place Search
// -----------------------------------------------------------------------------

function initializeSearchAutocomplete() {
    const searchInput = document.getElementById('destination-search-bar');
    const suggestionBox = document.getElementById('search-autocomplete-box');
    if (!searchInput || !suggestionBox) return;

    let debounceTimer = null;
    let searchSeq = 0;
    let activeAbort = null;
    let suggestions = [];
    let highlightedIdx = -1;
    const queryCache = new Map();

    function closeSuggestions() {
        suggestionBox.style.display = 'none';
        suggestionBox.innerHTML = '';
        suggestions = [];
        highlightedIdx = -1;
    }

    function setHighlight(idx) {
        const rows = suggestionBox.querySelectorAll('.autocomplete-row');
        rows.forEach((row, i) => {
            const active = i === idx;
            row.style.backgroundColor = active ? '#eff6ff' : '';
            row.setAttribute('aria-selected', active ? 'true' : 'false');
            if (active) row.scrollIntoView({ block: 'nearest' });
        });
        highlightedIdx = idx;
    }

    function renderStatusRow(message, isError = false) {
        suggestions = [];
        highlightedIdx = -1;
        suggestionBox.innerHTML = '';
        const statusRow = document.createElement('div');
        statusRow.style.cssText = `padding:0.9rem 1.15rem; font-size:0.88rem; color:${isError ? '#dc2626' : '#64748b'};`;
        statusRow.textContent = message;
        suggestionBox.appendChild(statusRow);
        suggestionBox.style.display = 'block';
    }

    function renderSuggestionList(places, query) {
        suggestionBox.innerHTML = '';
        suggestions = places;
        highlightedIdx = -1;

        if (places.length === 0) {
            renderStatusRow(`No places found for "${query}". Try removing the country filter or checking spelling.`);
            return;
        }

        places.forEach((place, idx) => {
            const row = document.createElement('div');
            row.className = 'autocomplete-row';
            row.setAttribute('role', 'option');

            const left = document.createElement('div');
            left.style.minWidth = '0';

            const title = document.createElement('strong');
            title.style.cssText = 'display:block; color:var(--tp-navy); font-size:0.92rem;';
            title.textContent = place.name;

            const subParts = [place.city, place.region, place.country].filter(
                (v, i, arr) => v && v.toLowerCase() !== (place.name || '').toLowerCase() && arr.indexOf(v) === i
            );
            const sub = document.createElement('span');
            sub.style.cssText = 'font-size:0.78rem; color:var(--text-light);';
            sub.textContent = subParts.length ? subParts.join(', ') : (place.formattedAddress || '');

            left.appendChild(title);
            left.appendChild(sub);

            const rightBadge = document.createElement('span');
            rightBadge.className = 'tp-badge tp-badge-active';
            rightBadge.style.flexShrink = '0';
            rightBadge.textContent = (place.category || 'place').replace(/_/g, ' ');

            row.appendChild(left);
            row.appendChild(rightBadge);
            row.addEventListener('mouseenter', () => setHighlight(idx));
            row.addEventListener('click', () => {
                searchInput.value = place.formattedAddress || place.name;
                closeSuggestions();
                focusDiscoveredPlace(place);
            });
            suggestionBox.appendChild(row);
        });

        suggestionBox.style.display = 'block';
    }

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearTimeout(debounceTimer);
        if (activeAbort) {
            activeAbort.abort();
            activeAbort = null;
        }

        if (query.length < 2) {
            closeSuggestions();
            return;
        }

        const cacheKey = `${selectedCountry?.isoCode || ''}:${query.toLowerCase()}`;
        if (queryCache.has(cacheKey)) {
            renderSuggestionList(queryCache.get(cacheKey), query);
            return;
        }

        debounceTimer = setTimeout(async () => {
            const seq = ++searchSeq;
            activeAbort = new AbortController();
            renderStatusRow('Searching destinations...');

            try {
                const params = new URLSearchParams({ q: query, autocomplete: 'true', limit: '8' });
                if (selectedCountry?.isoCode) {
                    params.set('countryCode', selectedCountry.isoCode);
                }
                const res = await fetch(`/api/geo/search?${params.toString()}`, {
                    headers: { Accept: 'application/json' },
                    signal: activeAbort.signal,
                });
                if (seq !== searchSeq) return;
                if (!res.ok) {
                    renderStatusRow('Unable to search destinations right now. Please try again.', true);
                    return;
                }
                const payload = await res.json();
                if (seq !== searchSeq) return;

                const places = (payload.data?.places || []).filter((p) =>
                    window.TripUI.isValidCoordinate(p.latitude, p.longitude)
                );

                const badge = document.getElementById('geo-provider-badge');
                if (badge && payload.data?.provider) {
                    badge.textContent = `Provider: ${payload.data.provider}`;
                }

                queryCache.set(cacheKey, places);
                renderSuggestionList(places, query);
            } catch (err) {
                if (err.name === 'AbortError' || seq !== searchSeq) return;
                console.warn('Autocomplete failed:', err);
                renderStatusRow('Network error while searching destinations.', true);
            } finally {
                if (seq === searchSeq) activeAbort = null;
            }
        }, 180);
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' && suggestions.length > 0 && suggestionBox.style.display !== 'none') {
            e.preventDefault();
            setHighlight(highlightedIdx < suggestions.length - 1 ? highlightedIdx + 1 : 0);
        } else if (e.key === 'ArrowUp' && suggestions.length > 0 && suggestionBox.style.display !== 'none') {
            e.preventDefault();
            setHighlight(highlightedIdx > 0 ? highlightedIdx - 1 : suggestions.length - 1);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (suggestionBox.style.display !== 'none' && highlightedIdx >= 0 && suggestions[highlightedIdx]) {
                const chosen = suggestions[highlightedIdx];
                searchInput.value = chosen.formattedAddress || chosen.name;
                closeSuggestions();
                focusDiscoveredPlace(chosen);
            } else {
                closeSuggestions();
                executeDirectGlobalSearch();
            }
        } else if (e.key === 'Escape') {
            closeSuggestions();
        }
    });

    document.addEventListener('click', (e) => {
        if (e.target !== searchInput && !suggestionBox.contains(e.target)) {
            closeSuggestions();
        }
    });
}

let destGeolocationPending = false;

async function useCurrentLocationInExplorer() {
    if (destGeolocationPending) return;
    if (!window.TripUI || typeof window.TripUI.requestBrowserLocation !== 'function') {
        window.TripUI?.showToast('Location services are unavailable in this browser.', 'error');
        return;
    }

    const btn = document.getElementById('btn-dest-use-location');
    const btnLabel = document.getElementById('btn-dest-use-location-label');
    destGeolocationPending = true;
    if (btn) btn.disabled = true;
    if (btnLabel) btnLabel.textContent = 'Detecting...';
    window.TripUI.showBanner('dest-location-status', 'Detecting your location...', 'info');

    try {
        const reading = await window.TripUI.requestBrowserLocation({
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
        });

        let resolvedAddress = null;
        let reverseFailed = false;
        try {
            const revRes = await window.TripUI.reverseGeocodeCoordinates(reading.latitude, reading.longitude);
            resolvedAddress = revRes?.address || null;
        } catch {
            reverseFailed = true;
        }

        const placeLabel =
            resolvedAddress?.city ||
            resolvedAddress?.suburb ||
            resolvedAddress?.state ||
            'Current Location';

        const addressDisplay = resolvedAddress?.formattedAddress
            ? resolvedAddress.formattedAddress
            : `${reading.latitude.toFixed(5)}, ${reading.longitude.toFixed(5)}`;

        const bannerType = reading.accuracyInfo.isPoor ? 'warning' : 'success';
        const warningSuffix = reading.accuracyInfo.warning ? ` ${reading.accuracyInfo.warning}` : '';
        const reverseSuffix = reverseFailed ? ' (Address lookup unavailable; using coordinates.)' : '';

        window.TripUI.showBanner(
            'dest-location-status',
            `Location found: ${addressDisplay} · Reported accuracy: ${reading.accuracyInfo.label}.${warningSuffix}${reverseSuffix}`,
            bannerType
        );

        currentCenter = {
            latitude: reading.latitude,
            longitude: reading.longitude,
            placeName: placeLabel,
            country: resolvedAddress?.country || '',
            countryCode: resolvedAddress?.countryCode || '',
        };

        const searchInput = document.getElementById('destination-search-bar');
        if (searchInput && resolvedAddress?.formattedAddress) {
            searchInput.value = resolvedAddress.formattedAddress;
        }

        await runDiscoveryForLocation(currentCenter, true);
    } catch (err) {
        const msg =
            err?.message ||
            'Unable to determine your location. Please enable location services or search manually.';
        window.TripUI.showBanner('dest-location-status', msg, 'error');
        window.TripUI.showToast(msg, 'error');
        document.getElementById('destination-search-bar')?.focus();
    } finally {
        destGeolocationPending = false;
        if (btn) btn.disabled = false;
        if (btnLabel) btnLabel.textContent = 'Use My Location';
    }
}

function syncDestinationSearchUrl(query, extra = {}) {
    try {
        const url = new URL(window.location.href);
        url.search = '';
        if (query) url.searchParams.set('query', query);
        Object.entries(extra || {}).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') {
                url.searchParams.set(k, String(v));
            }
        });
        window.history.replaceState({}, '', url.toString());
    } catch {
        // Ignore history API issues in restricted environments
    }
}

async function executeDirectGlobalSearch(overrideQuery, options = {}) {
    const query = (overrideQuery ?? document.getElementById('destination-search-bar')?.value ?? '').trim();
    if (query.length < 2) {
        window.TripUI?.showToast('Enter at least 2 characters to search worldwide.', 'info');
        return;
    }

    const dropdown = document.getElementById('search-autocomplete-box');
    if (dropdown) dropdown.style.display = 'none';

    if (!options.skipUrlUpdate) {
        syncDestinationSearchUrl(query, {
            worldwide: options.worldwide ? 'true' : undefined,
        });
    }

    if (activeGlobalSearchAbort) {
        activeGlobalSearchAbort.abort();
        activeGlobalSearchAbort = null;
    }
    const mySearchSeq = ++activeGlobalSearchSeq;
    const searchAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    activeGlobalSearchAbort = searchAbort;

    setCardsLoadingState(`Searching destinations for "${query}"...`);
    try {
        const params = new URLSearchParams({ q: query, autocomplete: 'true', limit: '12' });
        if (selectedCountry?.isoCode) {
            params.set('countryCode', selectedCountry.isoCode);
        }
        if (options.worldwide) {
            params.set('worldwide', 'true');
        }
        const res = await window.TripUI.apiFetch(`/api/geo/search?${params.toString()}`, {
            signal: searchAbort ? searchAbort.signal : undefined,
        });
        if (mySearchSeq !== activeGlobalSearchSeq) return;
        const places = (res.data?.places || []).filter(
            (p) =>
                window.TripUI?.isValidCoordinate(p.latitude, p.longitude) &&
                !(Number(p.latitude) === 0 && Number(p.longitude) === 0)
        );

        const badge = document.getElementById('geo-provider-badge');
        if (badge && res.data?.provider) badge.textContent = `Provider: ${res.data.provider}`;

        if (places.length === 0) {
            currentPlaces = [];
            renderPlacesCards([], `No matching destinations found for "${query}". Try a city, region, or country name.`);
            return;
        }

        const primary = places[0];
        currentCenter = {
            placeId: primary.placeId || null,
            latitude: primary.latitude,
            longitude: primary.longitude,
            placeName: primary.city || primary.name,
            regionName: primary.region || primary.state || '',
            country: primary.country || '',
            countryCode: primary.countryCode || '',
        };

        window.TripUI.setSelectedDestination?.(primary);

        selectedCountry = primary.countryCode
            ? allCountriesCache.find((c) => c.isoCode === primary.countryCode) || null
            : null;
        selectedRegion = null;
        selectedCity = primary.city
            ? { name: primary.city, latitude: primary.latitude, longitude: primary.longitude }
            : null;
        updateBreadcrumb();

        // Automatically run live attraction discovery for the resolved destination so results appear in one action
        await runDiscoveryForLocation(currentCenter, true, primary, places);
    } catch (err) {
        if (err?.name === 'AbortError' || mySearchSeq !== activeGlobalSearchSeq) return;
        currentPlaces = [];
        renderPlacesErrorState(
            err.message || 'Unable to fetch destination results right now. Please try again.',
            () => executeDirectGlobalSearch(query, options)
        );
    } finally {
        if (activeGlobalSearchAbort === searchAbort) {
            activeGlobalSearchAbort = null;
        }
    }
}

async function focusDiscoveredPlace(place) {
    currentCenter = {
        latitude: place.latitude,
        longitude: place.longitude,
        placeName: place.city || place.name,
        country: place.country,
        countryCode: place.countryCode,
    };
    selectedCountry = place.countryCode
        ? allCountriesCache.find((c) => c.isoCode === place.countryCode) || null
        : null;
    selectedRegion = null;
    selectedCity = place.city ? { name: place.city, latitude: place.latitude, longitude: place.longitude } : null;
    updateBreadcrumb();

    await runDiscoveryForLocation(currentCenter, true, place);
}

// -----------------------------------------------------------------------------
// 3. Compact Category Multi-Select, More Filters, and Discovery Engine
// -----------------------------------------------------------------------------

function initCategoryMultiSelect() {
    const triggerBox = document.getElementById('cat-multiselect-box');
    const dropdown = document.getElementById('cat-multiselect-dropdown');
    const searchInput = document.getElementById('cat-search-input');

    if (!triggerBox || !dropdown) return;

    // Toggle dropdown on trigger click
    triggerBox.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = dropdown.style.display === 'flex';
        if (isOpen) {
            closeCategoryMultiSelectDropdown();
        } else {
            openCategoryMultiSelectDropdown();
        }
    });

    // Prevent clicks inside dropdown from bubbling and closing it
    dropdown.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    // Mini search in dropdown
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            renderCategoryOptionsList(searchInput.value);
        });
    }

    // Dismiss on click outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('#category-dropdown-group')) {
            closeCategoryMultiSelectDropdown();
        }
    });

    // Dismiss on Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeCategoryMultiSelectDropdown();
        }
    });

    renderCategoryOptionsList('');
    updateCategoryMultiSelectUI();
}

function openCategoryMultiSelectDropdown() {
    closeAllHierarchyDropdowns();
    const dropdown = document.getElementById('cat-multiselect-dropdown');
    const triggerBox = document.getElementById('cat-multiselect-box');
    const group = document.getElementById('category-dropdown-group');
    const searchInput = document.getElementById('cat-search-input');
    if (dropdown) dropdown.style.display = 'flex';
    if (triggerBox) {
        triggerBox.classList.add('is-active');
        triggerBox.setAttribute('aria-expanded', 'true');
    }
    if (group) group.classList.add('is-open');
    if (searchInput) {
        searchInput.value = '';
        renderCategoryOptionsList('');
        setTimeout(() => searchInput.focus(), 50);
    }
}

function closeCategoryMultiSelectDropdown() {
    const dropdown = document.getElementById('cat-multiselect-dropdown');
    const triggerBox = document.getElementById('cat-multiselect-box');
    const group = document.getElementById('category-dropdown-group');
    if (dropdown) dropdown.style.display = 'none';
    if (triggerBox) {
        triggerBox.classList.remove('is-active');
        triggerBox.setAttribute('aria-expanded', 'false');
    }
    if (group) group.classList.remove('is-open');
}

function renderCategoryOptionsList(filterQuery = '') {
    const list = document.getElementById('cat-options-list');
    if (!list) return;
    const q = (filterQuery || '').trim().toLowerCase();
    list.innerHTML = '';

    const matchingCategories = DISCOVERY_CATEGORIES.filter((cat) => {
        if (!q) return true;
        return cat.label.toLowerCase().includes(q) || cat.key.toLowerCase().includes(q);
    });

    if (matchingCategories.length === 0) {
        list.innerHTML = '<div class="geo-option-empty">No matching categories</div>';
        return;
    }

    matchingCategories.forEach((cat) => {
        const isChecked = selectedCategories.has(cat.key);
        const row = document.createElement('div');
        row.className = `cat-option-row${isChecked ? ' is-checked' : ''}`;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', isChecked ? 'true' : 'false');

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'cat-option-checkbox';
        checkbox.checked = isChecked;
        checkbox.id = `cat-chk-${cat.key}`;

        const label = document.createElement('label');
        label.className = 'cat-option-label';
        label.htmlFor = `cat-chk-${cat.key}`;
        label.textContent = cat.label;

        row.appendChild(checkbox);
        row.appendChild(label);

        row.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleCategoryOption(cat.key);
        });

        list.appendChild(row);
    });
}

function toggleCategoryOption(key) {
    if (key === 'all') {
        selectedCategories = new Set(['all']);
    } else {
        if (selectedCategories.has('all')) {
            selectedCategories.delete('all');
        }
        if (selectedCategories.has(key)) {
            selectedCategories.delete(key);
        } else {
            selectedCategories.add(key);
        }
        if (selectedCategories.size === 0) {
            selectedCategories.add('all');
        }
    }
    applyCategorySelection();
}

function selectAllCategories() {
    selectedCategories = new Set(DISCOVERY_CATEGORIES.filter((c) => c.key !== 'all').map((c) => c.key));
    applyCategorySelection();
}

function clearAllCategories() {
    selectedCategories = new Set(['all']);
    applyCategorySelection();
}

function removeCategoryChip(key) {
    if (selectedCategories.has(key)) {
        selectedCategories.delete(key);
        if (selectedCategories.size === 0) {
            selectedCategories.add('all');
        }
        applyCategorySelection();
    }
}

function updateCategoryMultiSelectUI() {
    const textEl = document.getElementById('cat-multiselect-text');
    const badgeEl = document.getElementById('cat-count-badge');
    const chipsRow = document.getElementById('selected-category-chips-row');
    const chipsContainer = document.getElementById('cat-chips-container');

    const searchInput = document.getElementById('cat-search-input');
    renderCategoryOptionsList(searchInput ? searchInput.value : '');

    const isAll = selectedCategories.has('all') || selectedCategories.size === 0;

    if (isAll) {
        if (textEl) textEl.textContent = 'All Categories';
        if (badgeEl) {
            badgeEl.textContent = '0';
            badgeEl.style.display = 'none';
        }
        if (chipsRow) chipsRow.style.display = 'none';
        if (chipsContainer) chipsContainer.innerHTML = '';
    } else if (selectedCategories.size === 1) {
        const catKey = Array.from(selectedCategories)[0];
        const catMeta = DISCOVERY_CATEGORIES.find((c) => c.key === catKey);
        const name = catMeta ? catMeta.label : catKey;
        if (textEl) textEl.textContent = name;
        if (badgeEl) {
            badgeEl.textContent = '1';
            badgeEl.style.display = 'none';
        }
        if (chipsRow) chipsRow.style.display = 'flex';
        renderCategoryChips(chipsContainer);
    } else {
        const count = selectedCategories.size;
        if (textEl) textEl.textContent = `Categories (${count})`;
        if (badgeEl) {
            badgeEl.textContent = String(count);
            badgeEl.style.display = 'inline-block';
        }
        if (chipsRow) chipsRow.style.display = 'flex';
        renderCategoryChips(chipsContainer);
    }
}

function renderCategoryChips(container) {
    if (!container) return;
    container.innerHTML = '';
    selectedCategories.forEach((key) => {
        if (key === 'all') return;
        const catMeta = DISCOVERY_CATEGORIES.find((c) => c.key === key);
        const labelText = catMeta ? catMeta.label : key;

        const chip = document.createElement('div');
        chip.className = 'cat-chip';
        chip.setAttribute('data-category', key);

        const span = document.createElement('span');
        span.textContent = labelText;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'cat-chip-remove';
        removeBtn.innerHTML = '&times;';
        removeBtn.setAttribute('aria-label', `Remove ${labelText}`);
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            removeCategoryChip(key);
        });

        chip.appendChild(span);
        chip.appendChild(removeBtn);
        container.appendChild(chip);
    });
}

async function applyCategorySelection() {
    updateCategoryMultiSelectUI();

    // Reset optional services if any were active
    document.querySelectorAll('.optional-service-btn').forEach((b) => b.classList.remove('active'));
    updateMoreFiltersBadge();

    // Sync activeCategory
    if (selectedCategories.has('all') || selectedCategories.size === 0) {
        activeCategory = 'all';
    } else if (selectedCategories.size === 1) {
        activeCategory = Array.from(selectedCategories)[0];
    } else {
        activeCategory = 'all';
    }

    if (currentCenter) {
        await runDiscoveryForLocation(currentCenter, true);
    } else {
        renderWorldOverviewCards();
    }
}

function matchesSelectedCategories(place) {
    if (!place) return false;
    if (selectedCategories.has('all') || selectedCategories.size === 0) return true;
    const cat = (place.category || '').toLowerCase();
    if (selectedCategories.has(cat)) return true;
    if (selectedCategories.has('popular') && (place.isPopular || (place.rating && place.rating >= 4.5) || cat === 'popular')) return true;

    const desc = `${place.name || ''} ${place.description || ''} ${place.category || ''} ${place.formattedAddress || ''}`.toLowerCase();
    for (const key of selectedCategories) {
        if (key === 'beach' && (desc.includes('beach') || desc.includes('coast') || desc.includes('island') || desc.includes('cove') || desc.includes('sea'))) return true;
        if (key === 'historical' && (desc.includes('historic') || desc.includes('heritage') || desc.includes('monument') || desc.includes('palace') || desc.includes('fort') || desc.includes('ancient') || desc.includes('castle'))) return true;
        if (key === 'nature' && (desc.includes('park') || desc.includes('garden') || desc.includes('nature') || desc.includes('reserve') || desc.includes('forest') || desc.includes('lake') || desc.includes('canyon'))) return true;
        if (key === 'mountain' && (desc.includes('mountain') || desc.includes('peak') || desc.includes('hill') || desc.includes('alps') || desc.includes('ridge') || desc.includes('volcano'))) return true;
        if (key === 'waterfall' && (desc.includes('waterfall') || desc.includes('falls') || desc.includes('cascade'))) return true;
        if (key === 'religious' && (desc.includes('temple') || desc.includes('church') || desc.includes('shrine') || desc.includes('cathedral') || desc.includes('mosque') || desc.includes('sacred') || desc.includes('pagoda'))) return true;
        if (key === 'museum' && (desc.includes('museum') || desc.includes('gallery') || desc.includes('exhibition') || desc.includes('art'))) return true;
        if (key === 'wildlife' && (desc.includes('zoo') || desc.includes('wildlife') || desc.includes('safari') || desc.includes('sanctuary') || desc.includes('aquarium') || desc.includes('penguin'))) return true;
        if (key === 'adventure' && (desc.includes('trail') || desc.includes('hike') || desc.includes('adventure') || desc.includes('rafting') || desc.includes('climbing') || desc.includes('cable car') || desc.includes('cruise'))) return true;
        if (key === 'family' && (desc.includes('park') || desc.includes('amusement') || desc.includes('family') || desc.includes('aquarium') || desc.includes('zoo') || desc.includes('resort'))) return true;
        if (key === 'hidden_gem' && (desc.includes('hidden') || desc.includes('gem') || desc.includes('quaint') || desc.includes('secret') || desc.includes('serene'))) return true;
    }
    return false;
}

// More Filters Expandable Panel Handlers
function toggleMoreFiltersPanel() {
    const panel = document.getElementById('more-filters-panel');
    const btn = document.getElementById('btn-toggle-more-filters');
    if (!panel || !btn) return;
    const isOpen = panel.style.display === 'block';
    if (isOpen) {
        panel.style.display = 'none';
        btn.classList.remove('is-active');
        btn.setAttribute('aria-expanded', 'false');
    } else {
        panel.style.display = 'block';
        btn.classList.add('is-active');
        btn.setAttribute('aria-expanded', 'true');
    }
}

function getActiveMoreFiltersCount() {
    let count = 0;
    const withinInput = document.getElementById('discover-within-input');
    if (withinInput && withinInput.value.trim().length > 0) count++;
    if (activeSort !== 'popularity') count++;
    if (activeRadiusKm !== 10) count++;
    const foodBtn = document.getElementById('btn-cat-food');
    if (foodBtn && foodBtn.classList.contains('active')) count++;
    const lodgingBtn = document.getElementById('btn-cat-lodging');
    if (lodgingBtn && lodgingBtn.classList.contains('active')) count++;
    return count;
}

function updateMoreFiltersBadge() {
    const badge = document.getElementById('more-filters-badge');
    const count = getActiveMoreFiltersCount();
    if (!badge) return;
    if (count > 0) {
        badge.textContent = String(count);
        badge.style.display = 'inline-block';
    } else {
        badge.textContent = '0';
        badge.style.display = 'none';
    }
}

function resetAllDestFilters() {
    // 1. Reset categories
    selectedCategories = new Set(['all']);
    activeCategory = 'all';
    updateCategoryMultiSelectUI();

    // 2. Reset Within Area Keyword Filter
    const withinInput = document.getElementById('discover-within-input');
    if (withinInput) withinInput.value = '';
    activeWithinFilter = '';

    // 3. Reset Sort to Popularity
    const sortSelect = document.getElementById('discover-sort-select');
    if (sortSelect) sortSelect.value = 'popularity';
    activeSort = 'popularity';

    // 4. Reset Radius to 10 km (Default)
    const radiusSelect = document.getElementById('discover-radius-select');
    if (radiusSelect) radiusSelect.value = '10';
    activeRadiusKm = 10;

    // 5. Clear Optional Service Pills (Food / Lodging)
    document.querySelectorAll('.optional-service-btn').forEach((b) => b.classList.remove('active'));

    // 6. Close More Filters panel if open and update badge
    const morePanel = document.getElementById('more-filters-panel');
    const moreBtn = document.getElementById('btn-toggle-more-filters');
    if (morePanel) morePanel.style.display = 'none';
    if (moreBtn) {
        moreBtn.classList.remove('is-active');
        moreBtn.setAttribute('aria-expanded', 'false');
    }
    updateMoreFiltersBadge();

    // 7. Close Category dropdown if open
    closeCategoryMultiSelectDropdown();

    // 8. Reset Location Hierarchy & Return to World Overview
    resetToWorldOverview();
}

function renderDiscoveryCategoryTabs() {
    const tabContainer = document.getElementById('region-tabs-row');
    if (!tabContainer) return;

    tabContainer.innerHTML = '';
    DISCOVERY_CATEGORIES.forEach((cat) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tab-btn${selectedCategories.has(cat.key) ? ' active' : ''}`;
        btn.textContent = cat.label;
        btn.addEventListener('click', () => switchFilterTab(btn, cat.key));
        tabContainer.appendChild(btn);
    });
}

function initializeWithinAreaFilter() {
    const withinInput = document.getElementById('discover-within-input');
    if (!withinInput) return;
    let timer = null;
    withinInput.addEventListener('input', () => {
        activeWithinFilter = withinInput.value.trim();
        updateMoreFiltersBadge();
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
            if (currentCenter) {
                runDiscoveryForLocation(currentCenter, true);
            } else {
                renderWorldOverviewCards();
            }
        }, 320);
    });
}

function handleDiscoverySortChange(sortVal) {
    activeSort = sortVal === 'distance' ? 'distance' : 'popularity';
    updateMoreFiltersBadge();
    if (currentCenter) {
        runDiscoveryForLocation(currentCenter, true);
    }
}

function handleDiscoveryRadiusChange(radVal) {
    const parsed = Number(radVal);
    activeRadiusKm = Number.isFinite(parsed) && parsed >= 1 && parsed <= 60 ? parsed : 10;
    updateMoreFiltersBadge();
    if (currentCenter) {
        runDiscoveryForLocation(currentCenter, true);
    } else {
        renderWorldOverviewCards();
    }
}

async function filterByCategory(scope, element) {
    if (scope === 'food' || scope === 'lodging') {
        const btn = element || document.getElementById(`btn-cat-${scope}`);
        const wasActive = btn ? btn.classList.contains('active') : false;

        document.querySelectorAll('.optional-service-btn').forEach((b) => b.classList.remove('active'));

        if (wasActive) {
            // Toggled OFF: restore selected categories
            activeCategory = selectedCategories.has('all') || selectedCategories.size === 0
                ? 'all'
                : (selectedCategories.size === 1 ? Array.from(selectedCategories)[0] : 'all');
        } else {
            // Toggled ON
            if (btn) btn.classList.add('active');
            activeCategory = scope;
        }
        updateMoreFiltersBadge();

        if (currentCenter) {
            await runDiscoveryForLocation(currentCenter, true);
        } else {
            renderWorldOverviewCards();
        }
        return;
    }
    return switchFilterTab(element, scope);
}

async function switchFilterTab(element, scope) {
    activeCategory = scope || 'all';
    if (activeCategory === 'all') {
        selectedCategories = new Set(['all']);
    } else {
        selectedCategories = new Set([activeCategory]);
    }
    updateCategoryMultiSelectUI();

    document.querySelectorAll('#region-tabs-row .tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.optional-service-btn').forEach((b) => b.classList.remove('active'));
    if (element) element.classList.add('active');
    updateMoreFiltersBadge();

    if (currentCenter) {
        await runDiscoveryForLocation(currentCenter, true);
    } else {
        renderWorldOverviewCards();
    }
}

function renderFilteredDestinations(scope) {
    activeCategory = scope || 'all';
    if (activeCategory === 'all') {
        selectedCategories = new Set(['all']);
    } else {
        selectedCategories = new Set([activeCategory]);
    }
    updateCategoryMultiSelectUI();
    renderWorldOverviewCards();
}

function renderWorldOverviewCards() {
    const kw = (activeWithinFilter || '').toLowerCase();
    const filtered = FEATURED_WORLD_HUBS.filter((h) => {
        let catOk = false;
        if (activeCategory === 'food' || activeCategory === 'lodging') {
            catOk = h.category === activeCategory;
        } else {
            catOk = matchesSelectedCategories(h);
        }
        const textOk = !kw || `${h.name} ${h.country} ${h.description}`.toLowerCase().includes(kw);
        return catOk && textOk;
    });
    currentPlaces = filtered;
    discoveryHasMore = false;
    renderPlacesCards(
        filtered,
        'Featured global hubs · Select any of the 250 countries above or search worldwide for live tourist attractions.'
    );
}

async function runDiscoveryForLocation(center, resetOffset = true, leadPlace = null, fallbackSearchPlaces = null) {
    currentCenter = center;
    if (resetOffset) {
        currentOffset = 0;
        let discoveringLabel = 'tourist attractions';
        if (activeCategory === 'food') discoveringLabel = 'dining & restaurants';
        else if (activeCategory === 'lodging') discoveringLabel = 'hotels & accommodations';
        else if (selectedCategories.size === 1 && !selectedCategories.has('all')) {
            const singleKey = Array.from(selectedCategories)[0];
            const meta = DISCOVERY_CATEGORIES.find((c) => c.key === singleKey);
            discoveringLabel = meta ? meta.label.toLowerCase() : singleKey;
        } else if (selectedCategories.size > 1) {
            discoveringLabel = `${selectedCategories.size} selected attraction categories`;
        }
        setCardsLoadingState(`Discovering ${discoveringLabel} near ${center.placeName || 'selected coordinates'}...`);
    }

    if (resetOffset && activeDiscoverAbort) {
        activeDiscoverAbort.abort();
        activeDiscoverAbort = null;
    }
    const myDiscoverSeq = ++activeDiscoverSeq;
    const discoverAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    activeDiscoverAbort = discoverAbort;

    try {
        let queryCategory = 'all';
        if (activeCategory === 'food' || activeCategory === 'lodging') {
            queryCategory = activeCategory;
        } else if (selectedCategories.size === 1 && !selectedCategories.has('all')) {
            queryCategory = Array.from(selectedCategories)[0];
        }

        const params = new URLSearchParams({
            lat: String(center.latitude),
            lng: String(center.longitude),
            category: queryCategory,
            sort: activeSort,
            radiusKm: String(activeRadiusKm),
            offset: String(currentOffset),
            limit: String(DISCOVER_LIMIT),
        });
        if (center.placeName) params.set('placeName', center.placeName);
        if (center.countryCode || center.country) params.set('countryCode', center.countryCode || '');
        if (activeWithinFilter) params.set('q', activeWithinFilter);

        const res = await window.TripUI.apiFetch(`/api/geo/discover?${params.toString()}`, {
            signal: discoverAbort ? discoverAbort.signal : undefined,
        });
        if (myDiscoverSeq !== activeDiscoverSeq) return;
        const data = res.data;
        const incoming = data?.places || [];

        const badge = document.getElementById('geo-provider-badge');
        if (badge && data?.provider) badge.textContent = `Provider: ${data.provider}`;

        const filteredIncoming = (activeCategory === 'food' || activeCategory === 'lodging' || selectedCategories.has('all'))
            ? incoming
            : incoming.filter((place) => matchesSelectedCategories(place));

        if (resetOffset) {
            const shouldPrependLead =
                leadPlace &&
                leadPlace.category !== 'city' &&
                leadPlace.category !== 'region' &&
                leadPlace.category !== 'country' &&
                matchesSelectedCategories(leadPlace);
            currentPlaces = shouldPrependLead
                ? [leadPlace, ...filteredIncoming.filter((x) => x.placeId !== leadPlace.placeId)]
                : filteredIncoming;
        } else {
            const existingIds = new Set(currentPlaces.map((p) => p.placeId));
            filteredIncoming.forEach((p) => {
                if (!existingIds.has(p.placeId)) currentPlaces.push(p);
            });
        }

        discoveryHasMore = Boolean(data?.hasMore);
        const label = center.placeName || `${center.latitude.toFixed(2)}, ${center.longitude.toFixed(2)}`;

        let catTitle = 'attractions';
        if (activeCategory === 'food') {
            catTitle = 'food & dining spots';
        } else if (activeCategory === 'lodging') {
            catTitle = 'hotels & stays';
        } else if (selectedCategories.has('all')) {
            catTitle = 'attractions';
        } else if (selectedCategories.size === 1) {
            const catMeta = DISCOVERY_CATEGORIES.find((c) => c.key === Array.from(selectedCategories)[0]);
            catTitle = catMeta ? catMeta.label.toLowerCase() : 'attractions';
        } else {
            catTitle = `places across ${selectedCategories.size} categories`;
        }

        if (resetOffset && currentPlaces.length === 0 && Array.isArray(fallbackSearchPlaces) && fallbackSearchPlaces.length > 0) {
            currentPlaces = fallbackSearchPlaces;
            discoveryHasMore = false;
            renderPlacesCards(
                currentPlaces,
                `Showing ${currentPlaces.length} matching destination${currentPlaces.length === 1 ? '' : 's'} for ${label}.`
            );
            return;
        }

        renderPlacesCards(
            currentPlaces,
            `Showing ${currentPlaces.length} ${catTitle} within ${activeRadiusKm} km of ${label} (sorted by ${activeSort}).`
        );
    } catch (err) {
        if (err?.name === 'AbortError' || myDiscoverSeq !== activeDiscoverSeq) return;
        if (resetOffset && Array.isArray(fallbackSearchPlaces) && fallbackSearchPlaces.length > 0) {
            currentPlaces = fallbackSearchPlaces;
            discoveryHasMore = false;
            renderPlacesCards(
                currentPlaces,
                `Showing ${currentPlaces.length} matching destination${currentPlaces.length === 1 ? '' : 's'} for ${center.placeName || 'your search'}.`
            );
            return;
        }
        renderPlacesErrorState(
            err.message || 'Unable to load discovery places right now.',
            () => runDiscoveryForLocation(center, resetOffset, leadPlace, fallbackSearchPlaces)
        );
    } finally {
        if (activeDiscoverAbort === discoverAbort) {
            activeDiscoverAbort = null;
        }
    }
}

function renderPlacesErrorState(message, onRetry) {
    const grid = document.getElementById('destinations-cards-grid');
    const summaryEl = document.getElementById('explorer-result-summary');
    const loadMoreWrap = document.getElementById('load-more-container');
    if (loadMoreWrap) loadMoreWrap.style.display = 'none';
    if (summaryEl) summaryEl.textContent = 'Search request failed.';
    if (!grid) return;

    grid.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'tp-empty-state';
    box.style.gridColumn = '1 / -1';

    const p = document.createElement('p');
    p.style.cssText = 'margin:0 0 0.85rem; color:var(--danger); font-weight:600;';
    p.textContent = message;
    box.appendChild(p);

    if (typeof onRetry === 'function') {
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'tp-btn-sm tp-btn-primary';
        retryBtn.textContent = 'Retry Search';
        retryBtn.addEventListener('click', onRetry);
        box.appendChild(retryBtn);
    }

    grid.appendChild(box);
    syncDiscoveryMapMarkers([]);
}

async function loadMoreDiscoveredPlaces() {
    if (!currentCenter || !discoveryHasMore) return;
    currentOffset += DISCOVER_LIMIT;
    const btn = document.getElementById('btn-load-more-places');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Loading more...';
    }
    try {
        await runDiscoveryForLocation(currentCenter, false);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Load More Places';
        }
    }
}

function setCardsLoadingState(message) {
    const grid = document.getElementById('destinations-cards-grid');
    const summaryEl = document.getElementById('explorer-result-summary');
    const loadMoreWrap = document.getElementById('load-more-container');
    if (loadMoreWrap) loadMoreWrap.style.display = 'none';
    if (summaryEl) summaryEl.textContent = message;
    if (!grid) return;

    grid.innerHTML = '';
    for (let i = 0; i < 6; i++) {
        const skel = document.createElement('div');
        skel.className = 'tp-skeleton';
        skel.style.height = '320px';
        grid.appendChild(skel);
    }
}

function formatDiscoveryCategoryLabel(catKey) {
    const matched = DISCOVERY_CATEGORIES.find((c) => c.key === catKey);
    if (matched) return matched.label;
    if (catKey === 'food') return 'Food & Dining';
    if (catKey === 'lodging') return 'Hotels & Stays';
    return String(catKey || 'Attraction')
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (m) => m.toUpperCase());
}

function buildMapLinkForPlace(place) {
    const q = new URLSearchParams({
        lat: String(Number(place.latitude).toFixed(5)),
        lng: String(Number(place.longitude).toFixed(5)),
        city: place.name || place.city || '',
    });
    if (place.country) q.set('country', place.country);
    if (place.countryCode) q.set('countryCode', place.countryCode);
    if (place.formattedAddress) q.set('address', place.formattedAddress);
    return `map.html?${q.toString()}`;
}

function renderPlacesCards(places, summaryText) {
    const grid = document.getElementById('destinations-cards-grid');
    const summaryEl = document.getElementById('explorer-result-summary');
    const loadMoreWrap = document.getElementById('load-more-container');

    if (summaryEl) summaryEl.textContent = summaryText || '';
    if (loadMoreWrap) loadMoreWrap.style.display = discoveryHasMore ? 'block' : 'none';
    if (!grid) return;

    grid.innerHTML = '';

    if (!places || places.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'tp-empty-state';
        empty.style.gridColumn = '1 / -1';
        empty.textContent = summaryText || 'No matching places found in this view. Try another category, larger radius, or search globally above.';
        grid.appendChild(empty);
        syncDiscoveryMapMarkers([]);
        return;
    }

    places.forEach((place) => {
        const card = document.createElement('article');
        card.className = 'destination-card';

        const media = document.createElement('div');
        media.className = 'dest-card-media';
        media.title = `Open full details and gallery for ${place.name}`;
        media.addEventListener('click', () => openAttractionDetailModal(place));

        if (place.imageUrl && /^https:\/\//i.test(String(place.imageUrl).trim())) {
            media.classList.add('is-loading');
            const img = document.createElement('img');
            img.alt = `${place.name}${place.country ? ', ' + place.country : ''}`;
            img.width = 800;
            img.height = 533;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.referrerPolicy = 'no-referrer';
            img.style.opacity = '0';

            const markLoaded = () => {
                media.classList.remove('is-loading');
                img.style.opacity = '1';
            };
            img.onload = markLoaded;
            img.onerror = () => {
                media.classList.remove('is-loading');
                img.remove();
                const overlay = media.querySelector('.dest-card-overlay');
                if (overlay) overlay.remove();
                const vBadge = media.querySelector('.dest-card-verified-badge');
                if (vBadge) vBadge.remove();
                media.appendChild(buildMediaFallbackNode(place));
            };
            img.src = place.imageUrl;
            media.appendChild(img);
            if (img.complete && img.naturalWidth > 0) {
                markLoaded();
            }

            const overlay = document.createElement('div');
            overlay.className = 'dest-card-overlay';
            const ovTitle = document.createElement('div');
            ovTitle.className = 'dest-card-overlay-title';
            ovTitle.textContent = place.name;
            overlay.appendChild(ovTitle);
            if (place.country) {
                const ovCountry = document.createElement('div');
                ovCountry.className = 'dest-card-overlay-country';
                ovCountry.textContent = [place.city !== place.name ? place.city : null, place.region, place.country].filter(Boolean).join(', ');
                overlay.appendChild(ovCountry);
            }
            media.appendChild(overlay);

            const verifiedBadge = document.createElement('span');
            verifiedBadge.className = 'dest-card-verified-badge';
            verifiedBadge.title = place.imageAttribution ? `Verified photo: ${place.imageAttribution}` : 'Verified destination photo';
            verifiedBadge.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg> Verified Photo';
            media.appendChild(verifiedBadge);
        } else {
            media.appendChild(buildMediaFallbackNode(place));
        }

        const codeBadge = document.createElement('span');
        codeBadge.className = 'dest-card-code';
        codeBadge.textContent = place.countryCode
            ? `${place.countryCode} · ${formatDiscoveryCategoryLabel(place.category)}`
            : formatDiscoveryCategoryLabel(place.category);
        media.appendChild(codeBadge);

        if (typeof place.distanceKm === 'number' && Number.isFinite(place.distanceKm)) {
            const distBadge = document.createElement('span');
            distBadge.className = 'dest-distance-badge';
            distBadge.textContent =
                place.distanceKm < 1
                    ? `${Math.max(50, Math.round(place.distanceKm * 1000))} m`
                    : `${place.distanceKm.toFixed(1)} km`;
            media.appendChild(distBadge);
        }

        const galleryBtn = document.createElement('button');
        galleryBtn.type = 'button';
        galleryBtn.className = 'dest-card-gallery-pill';
        galleryBtn.textContent = place.imageUrl ? 'View Photos' : 'Check Photos';
        galleryBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openDestinationGallery(place);
        });
        media.appendChild(galleryBtn);

        const body = document.createElement('div');
        body.className = 'dest-card-body';

        const titleRow = document.createElement('div');
        titleRow.style.cssText = 'display:flex; justify-content:space-between; align-items:flex-start; gap:0.45rem; margin-bottom:0.2rem;';

        const title = document.createElement('h3');
        title.className = 'card-title';
        title.style.cssText = 'font-size:1.06rem; margin:0; cursor:pointer;';
        title.textContent = place.name;
        title.addEventListener('click', () => openAttractionDetailModal(place));
        titleRow.appendChild(title);

        if (typeof place.popularityScore === 'number' && place.popularityScore >= 3) {
            const popPill = document.createElement('span');
            popPill.className = 'dest-popularity-pill';
            popPill.title = `Featured across ${place.popularityScore} Wikipedia editions`;
            popPill.textContent = `Iconic · ${place.popularityScore}w`;
            titleRow.appendChild(popPill);
        }

        const addr = document.createElement('div');
        addr.style.cssText = 'font-size:0.8rem; color:var(--primary); font-weight:600; margin-bottom:0.4rem;';
        addr.textContent = place.formattedAddress || [place.city, place.region, place.country].filter(Boolean).join(', ');

        const desc = document.createElement('p');
        desc.style.cssText = 'font-size:0.85rem; color:var(--text-light); margin-bottom:0.55rem;';
        desc.textContent = place.description || place.formattedAddress || 'Verified tourist destination';

        const metaCoords = document.createElement('div');
        metaCoords.style.cssText = 'font-size:0.74rem; color:#64748b; margin-bottom:0.8rem; display:flex; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;';
        const coordText = document.createElement('span');
        coordText.textContent = `${Number(place.latitude).toFixed(4)}, ${Number(place.longitude).toFixed(4)}`;
        metaCoords.appendChild(coordText);
        if (place.imageAttribution && place.imageUrl) {
            const attrSpan = document.createElement('span');
            attrSpan.textContent = `Photo: ${String(place.imageAttribution).slice(0, 26)}`;
            metaCoords.appendChild(attrSpan);
        } else if (place.subcategory) {
            const subSpan = document.createElement('span');
            subSpan.textContent = String(place.subcategory).replace(/_/g, ' ');
            metaCoords.appendChild(subSpan);
        }

        const actions = document.createElement('div');
        actions.className = 'dest-card-actions';

        const addTripBtn = document.createElement('button');
        addTripBtn.type = 'button';
        addTripBtn.className = 'tp-btn-sm tp-btn-primary';
        addTripBtn.textContent = '+ Add to Trip';
        addTripBtn.addEventListener('click', () => {
            window.TripUI.addToTripBasket(place);
            renderTripBasketDock();
            window.TripUI.showToast(`Added "${place.name}" to your trip stops.`, 'success');
        });

        const rightBtns = document.createElement('div');
        rightBtns.style.cssText = 'display:flex; gap:0.35rem; flex-wrap:wrap; align-items:center;';

        const detailsBtn = document.createElement('button');
        detailsBtn.type = 'button';
        detailsBtn.className = 'tp-btn-sm';
        detailsBtn.textContent = 'Details';
        detailsBtn.addEventListener('click', () => openAttractionDetailModal(place));

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'tp-btn-sm';
        saveBtn.textContent = 'Save';
        saveBtn.addEventListener('click', () => handleBookmarkPlace(place, saveBtn));

        const mapAnchor = document.createElement('a');
        mapAnchor.className = 'tp-btn-sm';
        mapAnchor.href = buildMapLinkForPlace(place);
        mapAnchor.textContent = 'Map';

        rightBtns.appendChild(detailsBtn);
        rightBtns.appendChild(saveBtn);
        rightBtns.appendChild(mapAnchor);

        if (place.category === 'city' || place.category === 'region' || place.category === 'country') {
            const exploreBtn = document.createElement('button');
            exploreBtn.type = 'button';
            exploreBtn.className = 'tp-btn-sm';
            exploreBtn.textContent = 'Explore Area';
            exploreBtn.addEventListener('click', () => focusDiscoveredPlace(place));
            rightBtns.appendChild(exploreBtn);
        }

        actions.appendChild(addTripBtn);
        actions.appendChild(rightBtns);

        body.appendChild(titleRow);
        body.appendChild(addr);
        body.appendChild(desc);
        body.appendChild(metaCoords);
        body.appendChild(actions);

        card.appendChild(media);
        card.appendChild(body);
        grid.appendChild(card);
    });

    syncDiscoveryMapMarkers(places);
}

function getCategoryFallbackConfig(cat) {
    const c = String(cat || '').toLowerCase();
    if (['nature', 'park', 'wildlife', 'garden'].includes(c)) {
        return {
            cls: 'fallback-nature',
            label: 'Scenic Park',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L4 14h5v7h6v-7h5z"/></svg>'
        };
    }
    if (['beach', 'island', 'coast'].includes(c)) {
        return {
            cls: 'fallback-beach',
            label: 'Coastal Destination',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 17c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/></svg>'
        };
    }
    if (['waterfall'].includes(c)) {
        return {
            cls: 'fallback-waterfall',
            label: 'Natural Cascade',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 3v18M12 3v18M18 3v18M3 8h18M3 16h18"/></svg>'
        };
    }
    if (['historical', 'monument', 'fort', 'palace'].includes(c)) {
        return {
            cls: 'fallback-historical',
            label: 'Heritage Monument',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 21V9l8-6 8 6v12M9 21v-6h6v6"/></svg>'
        };
    }
    if (['religious', 'temple', 'shrine', 'church', 'mosque'].includes(c)) {
        return {
            cls: 'fallback-religious',
            label: 'Sacred Landmark',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v20M17 5H7M15 9H9"/></svg>'
        };
    }
    if (['museum', 'art'].includes(c)) {
        return {
            cls: 'fallback-museum',
            label: 'Cultural Museum',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 21h18M5 21V10l7-5 7 5v11M9 10v7M15 10v7"/></svg>'
        };
    }
    if (['food', 'dining', 'restaurant'].includes(c)) {
        return {
            cls: 'fallback-food',
            label: 'Local Dining',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 8h1a4 4 0 0 1 0 8h-1M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8zM6 1v3M10 1v3M14 1v3"/></svg>'
        };
    }
    if (['lodging', 'hotel', 'resort'].includes(c)) {
        return {
            cls: 'fallback-lodging',
            label: 'Travel Stay',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/></svg>'
        };
    }
    if (['mountain', 'adventure', 'hills', 'hiking'].includes(c)) {
        return {
            cls: 'fallback-mountain',
            label: 'Mountain Trail',
            svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>'
        };
    }
    return {
        cls: 'fallback-attraction',
        label: 'Destination Landmark',
        svg: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>'
    };
}

function buildMediaFallbackNode(place) {
    const config = getCategoryFallbackConfig(place.category);
    const wrap = document.createElement('div');
    wrap.className = `dest-card-placeholder-visual ${config.cls}`;

    const iconWatermark = document.createElement('div');
    iconWatermark.className = 'dest-fallback-icon-watermark';
    iconWatermark.innerHTML = config.svg;
    wrap.appendChild(iconWatermark);

    const badge = document.createElement('div');
    badge.className = 'dest-fallback-badge';
    badge.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="9"/></svg> ${config.label}`;
    wrap.appendChild(badge);

    const title = document.createElement('div');
    title.className = 'dest-fallback-title';
    title.textContent = place.name;
    wrap.appendChild(title);

    const locText = [place.city !== place.name ? place.city : null, place.region, place.country].filter(Boolean).join(', ');
    if (locText) {
        const loc = document.createElement('div');
        loc.className = 'dest-fallback-location';
        loc.textContent = locText;
        wrap.appendChild(loc);
    }

    return wrap;
}

function mapPlaceCategoryToActivityCategory(placeCat) {
    const c = String(placeCat || '').toLowerCase();
    if (c === 'food') return 'dining';
    if (c === 'lodging') return 'lodging';
    if (['beach', 'nature', 'mountain', 'waterfall', 'wildlife', 'adventure', 'family'].includes(c)) {
        return 'tourism';
    }
    return 'sight';
}

async function openAttractionDetailModal(place) {
    const existing = document.getElementById('tp-attraction-detail-modal');
    if (existing) existing.remove();
    if (detailMiniMap) {
        try {
            detailMiniMap.remove();
        } catch {
            // ignore cleanup errors
        }
        detailMiniMap = null;
    }

    const backdrop = document.createElement('div');
    backdrop.id = 'tp-attraction-detail-modal';
    backdrop.className = 'tp-gallery-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    const modal = document.createElement('div');
    modal.className = 'tp-gallery-modal tp-detail-modal';

    const header = document.createElement('div');
    header.className = 'tp-gallery-header';

    const headerLeft = document.createElement('div');
    const titleEl = document.createElement('h3');
    titleEl.style.cssText = 'font-size:1.2rem; color:var(--tp-navy); margin:0;';
    titleEl.textContent = place.name;

    const subEl = document.createElement('div');
    subEl.style.cssText = 'font-size:0.84rem; color:var(--text-light); margin-top:0.15rem;';
    subEl.textContent = place.formattedAddress || [place.city, place.region, place.country].filter(Boolean).join(', ');
    headerLeft.appendChild(titleEl);
    headerLeft.appendChild(subEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'tp-modal-close';
    closeBtn.setAttribute('aria-label', 'Close attraction details');
    closeBtn.textContent = '✕';

    const closeModal = () => {
        document.removeEventListener('keydown', onDetailKeyDown);
        if (detailMiniMap) {
            try {
                detailMiniMap.remove();
            } catch {
                // ignore cleanup error
            }
            detailMiniMap = null;
        }
        backdrop.remove();
    };
    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal();
    });
    function onDetailKeyDown(e) {
        if (e.key === 'Escape') closeModal();
    }
    document.addEventListener('keydown', onDetailKeyDown);

    header.appendChild(headerLeft);
    header.appendChild(closeBtn);
    modal.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'tp-detail-grid';

    // Left column: Photo gallery + overview + nearby attractions
    const leftCol = document.createElement('div');
    const stage = document.createElement('div');
    stage.className = 'tp-gallery-stage';
    stage.style.minHeight = '280px';
    stage.style.borderRadius = '12px';
    stage.innerHTML = '<div style="color:#e2e8f0; font-size:0.9rem;">Loading verified attraction photos...</div>';

    const thumbStrip = document.createElement('div');
    thumbStrip.className = 'tp-gallery-thumbs';
    thumbStrip.style.marginTop = '0.6rem';

    const photoMeta = document.createElement('div');
    photoMeta.style.cssText = 'font-size:0.78rem; color:var(--text-light); margin-top:0.35rem;';

    const infoBlock = document.createElement('div');
    infoBlock.style.cssText = 'margin-top:0.95rem;';

    const pillsRow = document.createElement('div');
    pillsRow.style.cssText = 'display:flex; flex-wrap:wrap; gap:0.45rem; margin-bottom:0.65rem;';
    const catPill = document.createElement('span');
    catPill.className = 'tp-badge tp-badge-draft';
    catPill.textContent = formatDiscoveryCategoryLabel(place.category);
    pillsRow.appendChild(catPill);

    if (typeof place.distanceKm === 'number' && Number.isFinite(place.distanceKm)) {
        const distPill = document.createElement('span');
        distPill.className = 'tp-badge tp-badge-draft';
        distPill.textContent = `${place.distanceKm < 1 ? Math.round(place.distanceKm * 1000) + ' m' : place.distanceKm.toFixed(1) + ' km'} from center`;
        pillsRow.appendChild(distPill);
    }
    if (typeof place.popularityScore === 'number' && place.popularityScore > 0) {
        const popPill = document.createElement('span');
        popPill.className = 'dest-popularity-pill';
        popPill.textContent = `Notability: ${place.popularityScore} encyclopedias`;
        pillsRow.appendChild(popPill);
    }

    const descP = document.createElement('p');
    descP.style.cssText = 'font-size:0.92rem; line-height:1.55; color:var(--tp-navy); margin:0 0 0.65rem;';
    descP.textContent = place.description || place.formattedAddress || `${place.name} in ${place.country || 'worldwide atlas'}`;

    const coordLine = document.createElement('div');
    coordLine.style.cssText = 'font-size:0.8rem; color:var(--text-light);';
    coordLine.textContent = `Exact Coordinates: ${Number(place.latitude).toFixed(5)}, ${Number(place.longitude).toFixed(5)}`;

    const nearbyBox = document.createElement('div');
    nearbyBox.style.cssText = 'margin-top:1rem; padding-top:0.85rem; border-top:1px solid var(--border);';
    const nearbyTitle = document.createElement('strong');
    nearbyTitle.style.cssText = 'display:block; font-size:0.86rem; color:var(--tp-navy);';
    nearbyTitle.textContent = 'Nearby Tourist Attractions';
    const nearbyStrip = document.createElement('div');
    nearbyStrip.className = 'nearby-attractions-strip';
    nearbyStrip.innerHTML = '<span style="font-size:0.8rem; color:var(--text-light);">Loading nearby sights...</span>';
    nearbyBox.appendChild(nearbyTitle);
    nearbyBox.appendChild(nearbyStrip);

    infoBlock.appendChild(pillsRow);
    infoBlock.appendChild(descP);
    infoBlock.appendChild(coordLine);

    leftCol.appendChild(stage);
    leftCol.appendChild(thumbStrip);
    leftCol.appendChild(photoMeta);
    leftCol.appendChild(infoBlock);
    leftCol.appendChild(nearbyBox);

    // Right column: Actions + Mini Map + Add to Specific Itinerary Day
    const rightCol = document.createElement('div');

    const ctaGroup = document.createElement('div');
    ctaGroup.style.cssText = 'display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;';

    const basketBtn = document.createElement('button');
    basketBtn.type = 'button';
    basketBtn.className = 'tp-btn-sm tp-btn-primary';
    basketBtn.textContent = '+ Add to Trip Basket';
    basketBtn.addEventListener('click', () => {
        window.TripUI.addToTripBasket(place);
        renderTripBasketDock();
        window.TripUI.showToast(`Added "${place.name}" to your trip stops.`, 'success');
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'tp-btn-sm';
    saveBtn.textContent = 'Save Place';
    saveBtn.addEventListener('click', () => handleBookmarkPlace(place, saveBtn));

    const mapLink = document.createElement('a');
    mapLink.className = 'tp-btn-sm';
    mapLink.style.textAlign = 'center';
    mapLink.href = buildMapLinkForPlace(place);
    mapLink.textContent = 'Open Full Map';

    const exploreNearbyBtn = document.createElement('button');
    exploreNearbyBtn.type = 'button';
    exploreNearbyBtn.className = 'tp-btn-sm';
    exploreNearbyBtn.textContent = 'Explore Surroundings';
    exploreNearbyBtn.addEventListener('click', () => {
        closeModal();
        focusDiscoveredPlace({
            ...place,
            city: place.city || place.name,
        });
    });

    ctaGroup.appendChild(basketBtn);
    ctaGroup.appendChild(saveBtn);
    ctaGroup.appendChild(mapLink);
    ctaGroup.appendChild(exploreNearbyBtn);

    const miniMapBox = document.createElement('div');
    miniMapBox.id = 'detail-mini-map';
    miniMapBox.className = 'tp-detail-mini-map';

    const assignPanel = document.createElement('div');
    assignPanel.className = 'itinerary-assign-panel';
    const assignHeading = document.createElement('strong');
    assignHeading.style.cssText = 'display:block; font-size:0.88rem; color:var(--tp-navy); margin-bottom:0.45rem;';
    assignHeading.textContent = 'Add Directly to Trip Itinerary';
    assignPanel.appendChild(assignHeading);

    const assignBody = document.createElement('div');
    assignBody.style.cssText = 'display:flex; flex-direction:column; gap:0.5rem;';
    assignPanel.appendChild(assignBody);

    if (!isExplorerUserSignedIn) {
        const loginNote = document.createElement('div');
        loginNote.style.cssText = 'font-size:0.8rem; color:var(--text-light);';
        loginNote.innerHTML = 'Sign in to attach this attraction directly to an existing trip day, or use <strong>+ Add to Trip Basket</strong> above before opening the Planner. <a href="login.html" style="color:var(--primary); font-weight:700;">Sign In →</a>';
        assignBody.appendChild(loginNote);
    } else {
        assignBody.innerHTML = '<span style="font-size:0.8rem; color:var(--text-light);">Loading your trips...</span>';
    }

    rightCol.appendChild(ctaGroup);
    rightCol.appendChild(miniMapBox);
    rightCol.appendChild(assignPanel);

    grid.appendChild(leftCol);
    grid.appendChild(rightCol);
    modal.appendChild(grid);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    // Initialize Leaflet pin mini-map
    const detailLatLng = window.TripUI?.toLeafletLatLng(place.latitude, place.longitude);
    if (typeof L !== 'undefined' && detailLatLng) {
        try {
            detailMiniMap = L.map(miniMapBox, { zoomControl: true }).setView(detailLatLng, 13);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
                maxZoom: 19,
            }).addTo(detailMiniMap);
            L.marker(detailLatLng).addTo(detailMiniMap).bindPopup(window.TripUI.escapeHtml(place.name)).openPopup();
            setTimeout(() => detailMiniMap?.invalidateSize(), 120);
        } catch {
            // fallback gracefully if tile initialization unavailable in headless test
        }
    }

    // Load authenticated Trips & Days for instant Itinerary Assignment
    if (isExplorerUserSignedIn) {
        (async () => {
            try {
                const tripRes = await window.TripUI.apiFetch('/api/trips');
                const trips = tripRes.data?.trips || tripRes.data || [];
                assignBody.innerHTML = '';

                if (!Array.isArray(trips) || trips.length === 0) {
                    const noTrip = document.createElement('div');
                    noTrip.style.cssText = 'font-size:0.8rem; color:var(--text-light);';
                    noTrip.innerHTML = 'No saved trips yet. Add to Trip Basket above and click <strong>Build Multi-Stop Itinerary</strong> or open <a href="planner.html" style="color:var(--primary); font-weight:700;">AI Planner</a>.';
                    assignBody.appendChild(noTrip);
                    return;
                }

                const tripSel = document.createElement('select');
                tripSel.className = 'geo-select';
                tripSel.style.fontSize = '0.84rem';
                trips.forEach((tr) => {
                    const opt = document.createElement('option');
                    opt.value = tr.id;
                    opt.textContent = `${tr.title || tr.destination || 'Trip'}${tr.destination ? ' · ' + tr.destination : ''}`;
                    tripSel.appendChild(opt);
                });

                const daySel = document.createElement('select');
                daySel.className = 'geo-select';
                daySel.style.fontSize = '0.84rem';

                const loadDaysForTrip = async (tripId) => {
                    daySel.innerHTML = '<option value="">Loading days...</option>';
                    daySel.disabled = true;
                    try {
                        const dayRes = await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(tripId)}/days`);
                        const days = dayRes.data?.days || dayRes.data || [];
                        daySel.innerHTML = '';
                        if (!Array.isArray(days) || days.length === 0) {
                            const opt = document.createElement('option');
                            opt.value = '';
                            opt.textContent = '-- Click "Create Day 1 & Add" below --';
                            daySel.appendChild(opt);
                        } else {
                            days.forEach((d) => {
                                const opt = document.createElement('option');
                                opt.value = d.id;
                                opt.textContent = `Day ${d.dayNumber}${d.title ? ': ' + d.title : ''}`;
                                daySel.appendChild(opt);
                            });
                        }
                    } catch {
                        daySel.innerHTML = '<option value="">Unable to load trip days</option>';
                    } finally {
                        daySel.disabled = false;
                    }
                };

                tripSel.addEventListener('change', () => loadDaysForTrip(tripSel.value));
                await loadDaysForTrip(tripSel.value);

                const addDayBtn = document.createElement('button');
                addDayBtn.type = 'button';
                addDayBtn.className = 'tp-btn-sm tp-btn-primary';
                addDayBtn.textContent = 'Assign Attraction to Selected Day';
                addDayBtn.addEventListener('click', async () => {
                    const chosenTripId = tripSel.value;
                    let chosenDayId = daySel.value;
                    if (!chosenTripId) return;

                    addDayBtn.disabled = true;
                    addDayBtn.textContent = 'Saving to itinerary...';
                    try {
                        if (!chosenDayId) {
                            const createdDayRes = await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(chosenTripId)}/days`, {
                                method: 'POST',
                                body: JSON.stringify({
                                    title: place.city || place.name,
                                    description: window.TripUI.encodeGeoNotes(`Visit ${place.name}`, place.latitude, place.longitude),
                                }),
                            });
                            chosenDayId = createdDayRes.data?.day?.id || createdDayRes.data?.id || '';
                            if (chosenDayId) await loadDaysForTrip(chosenTripId);
                        }

                        if (!chosenDayId) throw new Error('Could not resolve target itinerary day.');

                        const cleanLocation = place.formattedAddress || [place.city, place.country].filter(Boolean).join(', ') || place.name;
                        const encodedNotes = window.TripUI.encodeGeoNotes(
                            place.description || `${formatDiscoveryCategoryLabel(place.category)} attraction`,
                            place.latitude,
                            place.longitude
                        );

                        await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(chosenDayId)}/activities`, {
                            method: 'POST',
                            body: JSON.stringify({
                                activityName: String(place.name).slice(0, 145),
                                category: mapPlaceCategoryToActivityCategory(place.category),
                                location: String(cleanLocation).slice(0, 250),
                                estimatedCost: 0,
                                description: encodedNotes,
                            }),
                        });

                        window.TripUI.showToast(`Added "${place.name}" to your itinerary!`, 'success');
                        addDayBtn.textContent = 'Added to Itinerary ✓';
                    } catch (err) {
                        window.TripUI.showToast(err.message || 'Unable to assign attraction to trip day.', 'error');
                        addDayBtn.textContent = 'Assign Attraction to Selected Day';
                    } finally {
                        addDayBtn.disabled = false;
                    }
                });

                assignBody.appendChild(tripSel);
                assignBody.appendChild(daySel);
                assignBody.appendChild(addDayBtn);
            } catch {
                assignBody.innerHTML = '<span style="font-size:0.8rem; color:var(--text-light);">Unable to load trips right now.</span>';
            }
        })();
    }

    // Load gallery images for the attraction
    let galleryPhotos = [];
    let activeIdx = 0;

    const renderDetailGallery = () => {
        stage.innerHTML = '';
        thumbStrip.innerHTML = '';
        photoMeta.textContent = '';

        if (!galleryPhotos || galleryPhotos.length === 0) {
            const noImg = document.createElement('div');
            noImg.style.cssText = 'color:#cbd5e1; text-align:center; padding:1.8rem 1.2rem; display:flex; flex-direction:column; align-items:center; gap:0.4rem;';
            noImg.innerHTML = `<span style="font-size:0.72rem; text-transform:uppercase; letter-spacing:0.06em; background:rgba(255,255,255,0.14); padding:0.2rem 0.65rem; border-radius:999px; font-weight:700; color:#e2e8f0;">Community Photos Pending</span><strong style="display:block; color:#fff; font-size:1.1rem; margin-top:0.2rem;">${window.TripUI.escapeHtml(place.name)}</strong><span style="font-size:0.82rem; color:#94a3b8; max-width:320px;">No open-license community photograph has been indexed for this location yet.</span>`;
            stage.appendChild(noImg);
            return;
        }

        const photo = galleryPhotos[activeIdx];
        const img = document.createElement('img');
        img.alt = photo.caption || `${place.name} photo ${activeIdx + 1}`;
        img.referrerPolicy = 'no-referrer';
        img.decoding = 'async';
        const primarySrc = photo.thumbnailUrl || photo.url;
        const fallbackSrc = photo.url && photo.url !== primarySrc ? photo.url : null;
        img.onerror = () => {
            if (fallbackSrc && img.src !== fallbackSrc) {
                img.src = fallbackSrc;
                return;
            }
            img.replaceWith(window.TripUI.createSafeImageFallbackNode(`${place.name} — photo unavailable`));
        };
        img.src = primarySrc;
        stage.appendChild(img);

        if (galleryPhotos.length > 1) {
            const prev = document.createElement('button');
            prev.type = 'button';
            prev.className = 'tp-gallery-nav-btn prev';
            prev.textContent = '‹';
            prev.addEventListener('click', () => {
                activeIdx = (activeIdx - 1 + galleryPhotos.length) % galleryPhotos.length;
                renderDetailGallery();
            });
            const next = document.createElement('button');
            next.type = 'button';
            next.className = 'tp-gallery-nav-btn next';
            next.textContent = '›';
            next.addEventListener('click', () => {
                activeIdx = (activeIdx + 1) % galleryPhotos.length;
                renderDetailGallery();
            });
            stage.appendChild(prev);
            stage.appendChild(next);

            galleryPhotos.forEach((p, idx) => {
                const tb = document.createElement('button');
                tb.type = 'button';
                tb.className = `tp-gallery-thumb-btn${idx === activeIdx ? ' active' : ''}`;
                const tImg = document.createElement('img');
                tImg.alt = `${place.name} thumbnail ${idx + 1}`;
                tImg.loading = 'lazy';
                tImg.decoding = 'async';
                tImg.referrerPolicy = 'no-referrer';
                tImg.onerror = () => {
                    tb.style.display = 'none';
                };
                tImg.src = p.thumbnailUrl || p.url;
                tb.appendChild(tImg);
                tb.addEventListener('click', () => {
                    activeIdx = idx;
                    renderDetailGallery();
                });
                thumbStrip.appendChild(tb);
            });
        }

        photoMeta.textContent = `Photo ${activeIdx + 1} of ${galleryPhotos.length} · ${photo.attribution || 'Verified source'} (${photo.license || 'Open License'})`;
    };

    if (place.imageUrl) {
        galleryPhotos = [{
            url: place.imageUrl,
            thumbnailUrl: place.imageUrl,
            title: place.name,
            caption: place.description || place.name,
            attribution: place.imageAttribution || 'Wikimedia Commons / Wikipedia',
            license: 'Open License',
        }];
        renderDetailGallery();
    }

    // Fetch multi-image gallery + nearby attractions asynchronously
    (async () => {
        try {
            const imgParams = new URLSearchParams({ placeName: place.name, limit: '8' });
            if (place.city) imgParams.set('city', place.city);
            if (place.region) imgParams.set('region', place.region);
            if (place.country) imgParams.set('country', place.country);
            if (place.countryCode) imgParams.set('countryCode', place.countryCode);
            if (Number.isFinite(Number(place.latitude))) imgParams.set('lat', String(place.latitude));
            if (Number.isFinite(Number(place.longitude))) imgParams.set('lng', String(place.longitude));

            const imgRes = await window.TripUI.apiFetch(`/api/geo/images?${imgParams.toString()}`);
            const fetched = imgRes.data?.gallery || [];
            if (fetched.length > 0) {
                galleryPhotos = fetched;
                activeIdx = 0;
            } else if (!place.imageUrl) {
                galleryPhotos = [];
            }
            renderDetailGallery();
        } catch {
            if (!place.imageUrl) {
                galleryPhotos = [];
                renderDetailGallery();
            }
        }
    })();

    (async () => {
        try {
            const nearParams = new URLSearchParams({
                lat: String(place.latitude),
                lng: String(place.longitude),
                category: 'all',
                sort: 'distance',
                radiusKm: '15',
                limit: '7',
            });
            if (place.city) nearParams.set('placeName', place.city);
            if (place.countryCode) nearParams.set('countryCode', place.countryCode);

            const nearRes = await window.TripUI.apiFetch(`/api/geo/discover?${nearParams.toString()}`);
            const nearbyItems = (nearRes.data?.places || []).filter(
                (n) => n.placeId !== place.placeId && n.name.toLowerCase() !== place.name.toLowerCase()
            ).slice(0, 6);

            nearbyStrip.innerHTML = '';
            if (nearbyItems.length === 0) {
                nearbyStrip.innerHTML = '<span style="font-size:0.78rem; color:var(--text-light);">No additional nearby attractions indexed in this immediate radius.</span>';
                return;
            }
            nearbyItems.forEach((n) => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'nearby-attraction-chip';
                const distLabel = typeof n.distanceKm === 'number' ? ` · ${n.distanceKm.toFixed(1)} km` : '';
                chip.textContent = `${n.name}${distLabel}`;
                chip.addEventListener('click', () => openAttractionDetailModal(n));
                nearbyStrip.appendChild(chip);
            });
        } catch {
            nearbyStrip.innerHTML = '<span style="font-size:0.78rem; color:var(--text-light);">Nearby attractions unavailable right now.</span>';
        }
    })();
}

async function openDestinationGallery(place) {
    const existing = document.getElementById('tp-photo-gallery-modal');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'tp-photo-gallery-modal';
    backdrop.className = 'tp-gallery-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    const modal = document.createElement('div');
    modal.className = 'tp-gallery-modal';

    const header = document.createElement('div');
    header.className = 'tp-gallery-header';

    const headerLeft = document.createElement('div');
    const titleEl = document.createElement('h3');
    titleEl.style.cssText = 'font-size:1.15rem; color:var(--tp-navy); margin:0;';
    titleEl.textContent = `${place.name} — Photo Gallery`;
    const subEl = document.createElement('div');
    subEl.style.cssText = 'font-size:0.82rem; color:var(--text-light);';
    subEl.textContent = place.formattedAddress || [place.city, place.region, place.country].filter(Boolean).join(', ');
    headerLeft.appendChild(titleEl);
    headerLeft.appendChild(subEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'tp-modal-close';
    closeBtn.setAttribute('aria-label', 'Close photo gallery');
    closeBtn.textContent = '✕';

    const closeGallery = () => {
        document.removeEventListener('keydown', onKeyDown);
        backdrop.remove();
    };
    closeBtn.addEventListener('click', closeGallery);
    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeGallery();
    });

    header.appendChild(headerLeft);
    header.appendChild(closeBtn);

    const stage = document.createElement('div');
    stage.className = 'tp-gallery-stage';
    stage.innerHTML = '<div style="color:#e2e8f0; font-size:0.95rem;">Loading verified photographs...</div>';

    const footer = document.createElement('div');
    footer.className = 'tp-gallery-footer';

    modal.appendChild(header);
    modal.appendChild(stage);
    modal.appendChild(footer);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    let photos = [];
    let currentIndex = 0;

    function renderActivePhoto() {
        stage.innerHTML = '';
        footer.innerHTML = '';

        if (!photos || photos.length === 0) {
            const noImg = document.createElement('div');
            noImg.style.cssText = 'color:#cbd5e1; text-align:center; padding:2rem;';
            const t = document.createElement('strong');
            t.style.cssText = 'display:block; font-size:1.05rem; margin-bottom:0.35rem; color:#ffffff;';
            t.textContent = 'Community Photos Pending';
            const d = document.createElement('span');
            d.style.fontSize = '0.88rem';
            d.textContent = `No verified open-licensed photographs have been indexed for "${place.name}" yet.`;
            noImg.appendChild(t);
            noImg.appendChild(d);
            stage.appendChild(noImg);
            return;
        }

        const photo = photos[currentIndex];
        const mainImg = document.createElement('img');
        mainImg.alt = photo.caption || `${place.name} photo ${currentIndex + 1}`;
        mainImg.referrerPolicy = 'no-referrer';
        mainImg.decoding = 'async';
        const primaryGallerySrc = photo.thumbnailUrl || photo.url;
        const fallbackGallerySrc = photo.url && photo.url !== primaryGallerySrc ? photo.url : null;
        mainImg.onerror = () => {
            if (fallbackGallerySrc && mainImg.src !== fallbackGallerySrc) {
                mainImg.src = fallbackGallerySrc;
                return;
            }
            mainImg.replaceWith(window.TripUI.createSafeImageFallbackNode(`${place.name} — photo unavailable`));
        };
        mainImg.src = primaryGallerySrc;
        stage.appendChild(mainImg);

        if (photos.length > 1) {
            const prevBtn = document.createElement('button');
            prevBtn.type = 'button';
            prevBtn.className = 'tp-gallery-nav-btn prev';
            prevBtn.setAttribute('aria-label', 'Previous photograph');
            prevBtn.textContent = '‹';
            prevBtn.addEventListener('click', () => {
                currentIndex = (currentIndex - 1 + photos.length) % photos.length;
                renderActivePhoto();
            });

            const nextBtn = document.createElement('button');
            nextBtn.type = 'button';
            nextBtn.className = 'tp-gallery-nav-btn next';
            nextBtn.setAttribute('aria-label', 'Next photograph');
            nextBtn.textContent = '›';
            nextBtn.addEventListener('click', () => {
                currentIndex = (currentIndex + 1) % photos.length;
                renderActivePhoto();
            });

            stage.appendChild(prevBtn);
            stage.appendChild(nextBtn);
        }

        const metaRow = document.createElement('div');
        metaRow.style.cssText = 'display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:0.75rem;';

        const capDiv = document.createElement('div');
        capDiv.style.flex = '1';
        const capStrong = document.createElement('strong');
        capStrong.style.cssText = 'display:block; font-size:0.9rem; color:var(--tp-navy);';
        capStrong.textContent = `${currentIndex + 1} of ${photos.length} · ${photo.caption || photo.title}`;
        const attrDiv = document.createElement('div');
        attrDiv.style.cssText = 'font-size:0.78rem; color:var(--text-light); margin-top:0.2rem;';
        attrDiv.textContent = `Attribution: ${photo.attribution} · License: ${photo.license} · Source: ${photo.source}`;
        if (photo.sourceUrl) {
            const srcLink = document.createElement('a');
            srcLink.href = photo.sourceUrl;
            srcLink.target = '_blank';
            srcLink.rel = 'noopener noreferrer';
            srcLink.style.cssText = 'margin-left:0.5rem; color:var(--primary); font-weight:600; text-decoration:underline;';
            srcLink.textContent = 'View Source ↗';
            attrDiv.appendChild(srcLink);
        }
        capDiv.appendChild(capStrong);
        capDiv.appendChild(attrDiv);

        const matchPill = document.createElement('span');
        matchPill.className = 'tp-badge tp-badge-completed';
        matchPill.textContent = `Match: ${photo.matchQuality}`;

        metaRow.appendChild(capDiv);
        metaRow.appendChild(matchPill);
        footer.appendChild(metaRow);

        if (photos.length > 1) {
            const strip = document.createElement('div');
            strip.className = 'tp-gallery-thumbs';
            photos.forEach((p, idx) => {
                const tb = document.createElement('button');
                tb.type = 'button';
                tb.className = `tp-gallery-thumb-btn${idx === currentIndex ? ' active' : ''}`;
                const tImg = document.createElement('img');
                tImg.alt = `${place.name} thumbnail ${idx + 1}`;
                tImg.loading = 'lazy';
                tImg.decoding = 'async';
                tImg.referrerPolicy = 'no-referrer';
                tImg.onerror = () => {
                    tb.style.display = 'none';
                };
                tImg.src = p.thumbnailUrl || p.url;
                tb.appendChild(tImg);
                tb.addEventListener('click', () => {
                    currentIndex = idx;
                    renderActivePhoto();
                });
                strip.appendChild(tb);
            });
            footer.appendChild(strip);
        }
    }

    function onKeyDown(e) {
        if (e.key === 'Escape') closeGallery();
        if (photos.length > 1 && e.key === 'ArrowRight') {
            currentIndex = (currentIndex + 1) % photos.length;
            renderActivePhoto();
        }
        if (photos.length > 1 && e.key === 'ArrowLeft') {
            currentIndex = (currentIndex - 1 + photos.length) % photos.length;
            renderActivePhoto();
        }
    }
    document.addEventListener('keydown', onKeyDown);

    try {
        const params = new URLSearchParams({ placeName: place.name, limit: '8' });
        if (place.city) params.set('city', place.city);
        if (place.region) params.set('region', place.region);
        if (place.country) params.set('country', place.country);
        if (place.countryCode) params.set('countryCode', place.countryCode);
        if (Number.isFinite(Number(place.latitude))) params.set('lat', String(place.latitude));
        if (Number.isFinite(Number(place.longitude))) params.set('lng', String(place.longitude));

        const res = await window.TripUI.apiFetch(`/api/geo/images?${params.toString()}`);
        photos = res.data?.gallery || [];
        renderActivePhoto();
    } catch (err) {
        photos = [];
        renderActivePhoto();
    }
}

async function handleBookmarkPlace(place, btnEl) {
    if (!isExplorerUserSignedIn) {
        window.TripUI?.showToast('Sign in to bookmark places to your cloud Saved Places list.', 'info');
        return;
    }
    try {
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Saving...';
        }
        await window.TripUI.savePlaceToServer(place);
        if (btnEl) btnEl.textContent = 'Saved ✓';
        window.TripUI.showToast(`Saved "${place.name}" to your PostgreSQL bookmarks.`, 'success');
    } catch (err) {
        window.TripUI.showToast(err.message || 'Unable to save place.', 'error');
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = 'Save';
        }
    }
}

// -----------------------------------------------------------------------------
// 4. Split Map Integration & Bounds Fitting
// -----------------------------------------------------------------------------

function setDiscoveryViewMode(mode) {
    currentViewMode = mode === 'split' ? 'split' : 'grid';
    const layout = document.getElementById('discovery-layout-wrapper');
    const listBtn = document.getElementById('btn-view-list');
    const splitBtn = document.getElementById('btn-view-split');

    if (layout) layout.classList.toggle('split-map-mode', currentViewMode === 'split');
    if (listBtn) listBtn.classList.toggle('active', currentViewMode === 'grid');
    if (splitBtn) splitBtn.classList.toggle('active', currentViewMode === 'split');

    if (currentViewMode === 'split') {
        initDiscoveryMapIfNeeded();
        setTimeout(() => {
            discoveryMap?.invalidateSize();
            syncDiscoveryMapMarkers(currentPlaces);
        }, 120);
    }
}

function initDiscoveryMapIfNeeded() {
    if (discoveryMap || typeof L === 'undefined') return;
    const el = document.getElementById('discovery-leaflet-map');
    if (!el) return;

    discoveryMap = L.map('discovery-leaflet-map').setView([20, 10], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
    }).addTo(discoveryMap);

    const handleResize = window.TripUI
        ? window.TripUI.debounce(() => discoveryMap?.invalidateSize(), 150)
        : () => discoveryMap?.invalidateSize();
    window.addEventListener('resize', handleResize, { passive: true });
}

function syncDiscoveryMapMarkers(places) {
    if (!discoveryMap || typeof L === 'undefined') return;

    discoveryMarkers.forEach((m) => discoveryMap.removeLayer(m));
    discoveryMarkers = [];

    const bounds = [];
    const esc = window.TripUI.escapeHtml;

    if (currentCenter && window.TripUI?.toLeafletLatLng(currentCenter.latitude, currentCenter.longitude)) {
        const centerLL = window.TripUI.toLeafletLatLng(currentCenter.latitude, currentCenter.longitude);
        const centerMarker = L.circleMarker(centerLL, {
            radius: 8,
            color: '#FFFFFF',
            weight: 2.5,
            fillColor: '#FF7A1A',
            fillOpacity: 1,
        }).addTo(discoveryMap);
        centerMarker.bindPopup(`
            <div style="font-family:inherit; min-width:170px;">
                <strong style="color:#102A43; font-size:0.9rem;">${esc(currentCenter.placeName || 'Selected Destination')}</strong>
                <div style="font-size:0.75rem; color:#62748A; margin-top:0.15rem;">${esc([currentCenter.regionName, currentCenter.country].filter(Boolean).join(', ') || 'Search center')}</div>
            </div>
        `);
        discoveryMarkers.push(centerMarker);
        bounds.push(centerLL);
    }

    if (!places || places.length === 0) {
        if (bounds.length > 0) fitDiscoveryMapBounds(bounds);
        return;
    }

    places.forEach((place) => {
        const latLng = window.TripUI.toLeafletLatLng(place.latitude, place.longitude);
        if (!latLng) return;
        const distBadge =
            typeof place.distanceKm === 'number' && Number.isFinite(place.distanceKm)
                ? ` · ${place.distanceKm.toFixed(1)} km`
                : '';
        const marker = L.marker(latLng).addTo(discoveryMap);
        marker.bindPopup(`
            <div style="font-family:inherit; min-width:185px;">
                <strong style="color:#102A43; font-size:0.92rem;">${esc(place.name)}</strong>
                <div style="font-size:0.78rem; color:#475569; margin:0.2rem 0 0.45rem;">${esc(place.formattedAddress || '')}</div>
                <span style="font-size:0.72rem; font-weight:700; text-transform:uppercase; color:#183B56;">${esc(place.category)}${esc(distBadge)}</span>
            </div>
        `);
        discoveryMarkers.push(marker);
        bounds.push(latLng);
    });

    fitDiscoveryMapBounds(bounds);
}

function fitDiscoveryMapBounds(explicitBounds) {
    if (!discoveryMap) return;
    const pts =
        explicitBounds ||
        discoveryMarkers.map((m) => {
            const ll = m.getLatLng();
            return [ll.lat, ll.lng];
        });
    if (pts.length === 1) {
        discoveryMap.setView(pts[0], 13);
    } else if (pts.length > 1) {
        discoveryMap.fitBounds(pts, { padding: [36, 36], maxZoom: 14 });
    }
}

// -----------------------------------------------------------------------------
// 5. Multi-Destination Trip Basket Controls
// -----------------------------------------------------------------------------

function renderTripBasketDock() {
    const dock = document.getElementById('trip-basket-dock');
    const chips = document.getElementById('trip-basket-chips');
    const countEl = document.getElementById('basket-count');
    if (!dock || !chips || !countEl || !window.TripUI) return;

    const items = window.TripUI.getTripBasket();
    countEl.textContent = String(items.length);

    if (items.length === 0) {
        dock.style.display = 'none';
        chips.innerHTML = '';
        return;
    }

    dock.style.display = 'block';
    chips.innerHTML = '';

    items.forEach((item, idx) => {
        const chip = document.createElement('div');
        chip.className = 'basket-stop-chip';

        const label = document.createElement('span');
        label.textContent = `${idx + 1}. ${item.name}${item.country ? ` (${item.countryCode || item.country})` : ''}`;

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'basket-stop-btn';
        upBtn.title = 'Move earlier';
        upBtn.textContent = '↑';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', () => {
            window.TripUI.moveTripBasketItem(idx, -1);
            renderTripBasketDock();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'basket-stop-btn';
        delBtn.title = 'Remove destination';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', () => {
            window.TripUI.removeFromTripBasket(idx);
            renderTripBasketDock();
        });

        chip.appendChild(label);
        chip.appendChild(upBtn);
        chip.appendChild(delBtn);
        chips.appendChild(chip);
    });
}

function clearTripBasketAndRefresh() {
    window.TripUI?.clearTripBasket();
    renderTripBasketDock();
}
