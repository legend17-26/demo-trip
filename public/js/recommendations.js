/**
 * TripPlanner 2.0 - OpenStreetMap Hotel Discovery & Marketplace Controller
 * Path: js/recommendations.js
 *
 * Hotels tab uses live OpenStreetMap + Overpass API data via GET /api/hotels/discover.
 * Zero hardcoded hotel records, zero fabricated prices or ratings.
 */

const MARKETPLACE_DEALS_DATABASE = {
    flights: [
        {
            id: 201,
            title: "Mumbai → Goa Coastal Corridor",
            origin: "Mumbai (BOM)",
            destination: "Goa (GOI)",
            location: "Mumbai (BOM) → Goa (GOI)",
            cityDest: "Goa, India",
            countryCode: "IN",
            price: "Est. $85",
            metric: "one-way ref",
            rating: "~1h 15m Direct Route",
            badge: "Route Guide",
            img: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=800&q=80",
            perk: "Reference planning guide · Check airlines for live fares"
        },
        {
            id: 202,
            title: "London → Dubai International Corridor",
            origin: "London (LHR)",
            destination: "Dubai (DXB)",
            location: "London (LHR) → Dubai (DXB)",
            cityDest: "Dubai, UAE",
            countryCode: "AE",
            price: "Est. $540",
            metric: "round-trip ref",
            rating: "~6h 45m Direct Route",
            badge: "Route Guide",
            img: "https://images.unsplash.com/photo-1517479149777-5f3b1511d5ad?auto=format&fit=crop&w=800&q=80",
            perk: "Reference planning guide · Check airlines for live fares"
        },
        {
            id: 203,
            title: "New York → Paris Transatlantic Corridor",
            origin: "New York (JFK)",
            destination: "Paris (CDG)",
            location: "New York (JFK) → Paris (CDG)",
            cityDest: "Paris, France",
            countryCode: "FR",
            price: "Est. $680",
            metric: "round-trip ref",
            rating: "~7h 20m Direct Route",
            badge: "Route Guide",
            img: "https://images.unsplash.com/photo-1483450388369-9ed95738483c?auto=format&fit=crop&w=800&q=80",
            perk: "Reference planning guide · Check airlines for live fares"
        }
    ],
    packages: [
        {
            id: 301,
            title: "Golden Triangle Heritage Trail (5N/6D)",
            location: "Delhi · Agra · Jaipur, India",
            cityDest: "Agra, India",
            countryCode: "IN",
            price: "Est. $790",
            metric: "per person ref",
            rating: "Guided Circuit Idea",
            badge: "Sample Itinerary",
            img: "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=800&q=80",
            perk: "Reference planning outline · Customize in Trip Planner"
        },
        {
            id: 302,
            title: "Mediterranean Gaudí & Amalfi Route",
            location: "Barcelona · Rome",
            cityDest: "Barcelona, Spain",
            countryCode: "ES",
            price: "Est. $1,490",
            metric: "per person ref",
            rating: "Multi-City Idea",
            badge: "Sample Itinerary",
            img: "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=800&q=80",
            perk: "Reference planning outline · Customize in Trip Planner"
        },
        {
            id: 303,
            title: "Bali Tropical Villas & Ubud Retreat",
            location: "Ubud · Seminyak, Indonesia",
            cityDest: "Bali, Indonesia",
            countryCode: "ID",
            price: "Est. $920",
            metric: "per person ref",
            rating: "Island Circuit Idea",
            badge: "Sample Itinerary",
            img: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80",
            perk: "Reference planning outline · Customize in Trip Planner"
        }
    ]
};

let activeChannelKey = 'hotels';
let currentHotelViewMode = 'grid';
let currentHotelSearchParams = null;
let currentDiscoveredHotels = [];
let currentSearchCenter = null;
let selectedHotelId = null;
let hotelMapInstance = null;
let hotelMapMarkers = new Map();
let hotelSearchAbort = null;
let hotelGeolocationPending = false;

document.addEventListener('DOMContentLoaded', () => {
    if (window.TripUI) {
        window.TripUI.syncNavbarSession();
    }
    initHotelDestinationAutocomplete();
    switchMarketplaceChannel('hotels');

    const params = new URLSearchParams(window.location.search);
    const destParam = params.get('dest') || params.get('q') || params.get('city');
    const latParam = params.get('lat');
    const lngParam = params.get('lng');
    const radiusParam = params.get('radiusKm');
    const categoryParam = params.get('category');

    const radiusSelect = document.getElementById('hotel-radius-select');
    if (radiusSelect && radiusParam && Array.from(radiusSelect.options || []).some((o) => o.value === radiusParam)) {
        radiusSelect.value = radiusParam;
    }
    const categorySelect = document.getElementById('hotel-category-select');
    if (categorySelect && categoryParam && Array.from(categorySelect.options || []).some((o) => o.value === categoryParam)) {
        categorySelect.value = categoryParam;
    }

    const storedDest = window.TripUI?.getSelectedDestination?.();

    if (latParam && lngParam && window.TripUI?.isValidCoordinate(Number(latParam), Number(lngParam))) {
        const input = document.getElementById('hotel-search-input');
        if (input && destParam) input.value = destParam;
        executeHotelDiscovery({
            lat: Number(latParam),
            lng: Number(lngParam),
            q: destParam || undefined,
        });
    } else if (destParam && destParam.trim().length >= 2) {
        quickSearchHotels(destParam.trim());
    } else if (storedDest && window.TripUI?.isValidCoordinate(storedDest.latitude, storedDest.longitude)) {
        const label = [storedDest.name, storedDest.country].filter(Boolean).join(', ');
        const input = document.getElementById('hotel-search-input');
        if (input) input.value = label;
        executeHotelDiscovery({
            lat: storedDest.latitude,
            lng: storedDest.longitude,
            q: label,
        });
    } else {
        quickSearchHotels('Paris, France');
    }
});

function switchMarketplaceChannel(chosenChannelKey) {
    activeChannelKey = ['hotels', 'flights', 'packages'].includes(chosenChannelKey)
        ? chosenChannelKey
        : 'hotels';

    ['hotels', 'flights', 'packages'].forEach((key) => {
        const btn = document.getElementById(`tab-${key}`);
        if (btn) btn.classList.toggle('active', key === activeChannelKey);
    });

    const hotelSection = document.getElementById('hotel-discovery-section');
    const marketGrid = document.getElementById('marketplace-cards-viewport');
    const filterInput = document.getElementById('marketplace-filter-input');

    const isHotels = activeChannelKey === 'hotels';
    if (hotelSection) hotelSection.style.display = isHotels ? 'block' : 'none';
    if (marketGrid) marketGrid.style.display = isHotels ? 'none' : 'grid';
    if (filterInput) filterInput.style.display = isHotels ? 'none' : 'block';

    if (!isHotels) {
        compileMarketplaceGridDisplay(activeChannelKey);
    } else if (currentHotelViewMode === 'split') {
        setTimeout(() => hotelMapInstance?.invalidateSize(), 100);
    }
}

function filterCurrentChannel() {
    if (activeChannelKey !== 'hotels') {
        compileMarketplaceGridDisplay(activeChannelKey);
    }
}

// -----------------------------------------------------------------------------
// Real OpenStreetMap + Overpass Hotel Discovery
// -----------------------------------------------------------------------------

function initHotelDestinationAutocomplete() {
    const input = document.getElementById('hotel-search-input');
    const dropdown = document.getElementById('hotel-autocomplete-dropdown');
    if (!input || !dropdown || !window.TripUI) return;

    let timer = null;
    let seq = 0;
    let abortCtrl = null;
    let items = [];
    let activeIdx = -1;
    const cache = new Map();

    function closeBox() {
        dropdown.style.display = 'none';
        dropdown.innerHTML = '';
        items = [];
        activeIdx = -1;
    }

    function setHighlight(idx) {
        dropdown.querySelectorAll('.hotel-suggest-row').forEach((row, i) => {
            row.classList.toggle('is-highlighted', i === idx);
        });
        activeIdx = idx;
    }

    function pickPlace(place) {
        if (!place) return;
        input.value = place.formattedAddress || place.name;
        closeBox();
        executeHotelDiscovery({
            q: place.name,
            lat: place.latitude,
            lng: place.longitude,
            countryCode: place.countryCode || undefined,
        });
    }

    input.addEventListener('input', (e) => {
        const q = e.target.value.trim();
        clearTimeout(timer);
        if (abortCtrl) {
            abortCtrl.abort();
            abortCtrl = null;
        }
        if (q.length < 2) {
            closeBox();
            return;
        }

        const key = q.toLowerCase();
        if (cache.has(key)) {
            renderRows(cache.get(key));
            return;
        }

        timer = setTimeout(async () => {
            const mySeq = ++seq;
            abortCtrl = new AbortController();
            try {
                const res = await fetch(`/api/geo/search?q=${encodeURIComponent(q)}&autocomplete=true&limit=6`, {
                    headers: { Accept: 'application/json' },
                    signal: abortCtrl.signal,
                });
                if (mySeq !== seq || !res.ok) return;
                const json = await res.json();
                if (mySeq !== seq) return;
                const places = (json.data?.places || []).filter((p) =>
                    window.TripUI.isValidCoordinate(p.latitude, p.longitude)
                );
                cache.set(key, places);
                renderRows(places);
            } catch (err) {
                if (err.name !== 'AbortError') closeBox();
            } finally {
                if (mySeq === seq) abortCtrl = null;
            }
        }, 180);
    });

    function renderRows(places) {
        dropdown.innerHTML = '';
        items = places;
        activeIdx = -1;
        if (!places.length) {
            closeBox();
            return;
        }
        places.forEach((p, idx) => {
            const row = document.createElement('div');
            row.className = 'hotel-suggest-row';
            row.setAttribute('role', 'option');

            const left = document.createElement('div');
            const nameEl = document.createElement('strong');
            nameEl.style.cssText = 'display:block; color:var(--tp-navy);';
            nameEl.textContent = p.name;
            const subEl = document.createElement('span');
            subEl.style.cssText = 'font-size:0.76rem; color:var(--text-light);';
            subEl.textContent = p.formattedAddress || p.country || '';
            left.appendChild(nameEl);
            left.appendChild(subEl);

            const badge = document.createElement('span');
            badge.className = 'tp-badge tp-badge-draft';
            badge.textContent = p.category || 'place';

            row.appendChild(left);
            row.appendChild(badge);
            row.addEventListener('mouseenter', () => setHighlight(idx));
            row.addEventListener('click', () => pickPlace(p));
            dropdown.appendChild(row);
        });
        dropdown.style.display = 'block';
    }

    input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' && items.length && dropdown.style.display !== 'none') {
            e.preventDefault();
            setHighlight(activeIdx < items.length - 1 ? activeIdx + 1 : 0);
        } else if (e.key === 'ArrowUp' && items.length && dropdown.style.display !== 'none') {
            e.preventDefault();
            setHighlight(activeIdx > 0 ? activeIdx - 1 : items.length - 1);
        } else if (e.key === 'Enter' && dropdown.style.display !== 'none' && activeIdx >= 0 && items[activeIdx]) {
            e.preventDefault();
            pickPlace(items[activeIdx]);
        } else if (e.key === 'Escape') {
            closeBox();
        }
    });

    document.addEventListener('click', (e) => {
        if (e.target !== input && !dropdown.contains(e.target)) closeBox();
    });
}

function handleHotelSearchSubmit(event) {
    event.preventDefault();
    const dropdown = document.getElementById('hotel-autocomplete-dropdown');
    if (dropdown) dropdown.style.display = 'none';
    const q = document.getElementById('hotel-search-input')?.value.trim() || '';
    if (q.length < 2) {
        window.TripUI?.showToast('Enter at least 2 characters to search hotels.', 'info');
        return;
    }
    window.TripUI?.clearBanner('hotel-location-banner');
    executeHotelDiscovery({ q });
}

function quickSearchHotels(queryText) {
    const input = document.getElementById('hotel-search-input');
    if (input) input.value = queryText;
    window.TripUI?.clearBanner('hotel-location-banner');
    executeHotelDiscovery({ q: queryText });
}

function triggerHotelRefetch() {
    if (currentHotelSearchParams) {
        const nextOpts = { ...currentHotelSearchParams };
        // Reuse the resolved destination coordinates so radius/category changes filter strictly from the exact same center
        if (
            (nextOpts.lat === undefined || nextOpts.lng === undefined) &&
            currentSearchCenter &&
            window.TripUI?.isValidCoordinate(currentSearchCenter.latitude, currentSearchCenter.longitude)
        ) {
            nextOpts.lat = currentSearchCenter.latitude;
            nextOpts.lng = currentSearchCenter.longitude;
            if (!nextOpts.countryCode && currentSearchCenter.countryCode) {
                nextOpts.countryCode = currentSearchCenter.countryCode;
            }
        }
        executeHotelDiscovery(nextOpts);
    }
}

function calculateExactHotelDistanceKm(lat1, lng1, lat2, lng2) {
    if (!window.TripUI?.isValidCoordinate(lat1, lng1) || !window.TripUI?.isValidCoordinate(lat2, lng2)) {
        return null;
    }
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
    return R * c;
}

async function useCurrentLocationForHotels() {
    if (hotelGeolocationPending || !window.TripUI?.requestBrowserLocation) return;

    const btn = document.getElementById('btn-hotel-use-location');
    const lbl = document.getElementById('btn-hotel-loc-label');
    hotelGeolocationPending = true;
    if (btn) btn.disabled = true;
    if (lbl) lbl.textContent = 'Detecting...';
    window.TripUI.showBanner('hotel-location-banner', 'Detecting your location...', 'info');

    try {
        const reading = await window.TripUI.requestBrowserLocation({
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
        });

        let resolvedAddress = null;
        try {
            const rev = await window.TripUI.reverseGeocodeCoordinates(reading.latitude, reading.longitude);
            resolvedAddress = rev?.address || null;
        } catch {
            resolvedAddress = null;
        }

        const label =
            resolvedAddress?.city ||
            resolvedAddress?.suburb ||
            resolvedAddress?.formattedAddress ||
            `${reading.latitude.toFixed(4)}, ${reading.longitude.toFixed(4)}`;

        const input = document.getElementById('hotel-search-input');
        if (input) input.value = label;

        const warnText = reading.accuracyInfo.warning ? ` ${reading.accuracyInfo.warning}` : '';
        window.TripUI.showBanner(
            'hotel-location-banner',
            `Location found: ${resolvedAddress?.formattedAddress || label} · Reported accuracy: ${reading.accuracyInfo.label}.${warnText}`,
            reading.accuracyInfo.isPoor ? 'warning' : 'success'
        );

        await executeHotelDiscovery({
            lat: reading.latitude,
            lng: reading.longitude,
            q: label,
            countryCode: resolvedAddress?.countryCode || undefined,
        });
    } catch (err) {
        const msg =
            err?.message ||
            'Unable to determine your location. Please enable location services or search manually.';
        window.TripUI.showBanner('hotel-location-banner', msg, 'error');
        window.TripUI.showToast(msg, 'error');
        document.getElementById('hotel-search-input')?.focus();
    } finally {
        hotelGeolocationPending = false;
        if (btn) btn.disabled = false;
        if (lbl) lbl.textContent = 'Near Me';
    }
}

async function executeHotelDiscovery(searchOpts) {
    const viewport = document.getElementById('hotel-cards-viewport');
    const summaryEl = document.getElementById('hotel-results-summary');
    const searchBtn = document.getElementById('btn-hotel-search');
    if (!viewport) return;

    if (hotelSearchAbort) {
        hotelSearchAbort.abort();
        hotelSearchAbort = null;
    }

    const category = document.getElementById('hotel-category-select')?.value || 'hotel';
    const radiusKm = document.getElementById('hotel-radius-select')?.value || '5';

    currentHotelSearchParams = { ...searchOpts };

    const params = new URLSearchParams({
        category,
        radiusKm,
        limit: '24',
    });

    if (searchOpts.lat !== undefined && searchOpts.lng !== undefined && window.TripUI?.isValidCoordinate(searchOpts.lat, searchOpts.lng)) {
        params.set('lat', String(searchOpts.lat));
        params.set('lng', String(searchOpts.lng));
    }
    if (searchOpts.q && String(searchOpts.q).trim().length >= 2) {
        params.set('q', String(searchOpts.q).trim());
    }
    if (searchOpts.countryCode) {
        params.set('countryCode', searchOpts.countryCode);
    }

    const currentAbort = new AbortController();
    hotelSearchAbort = currentAbort;
    let didTimeout = false;
    const requestTimeoutId = setTimeout(() => {
        didTimeout = true;
        currentAbort.abort();
    }, 28000);

    if (searchBtn) {
        searchBtn.disabled = true;
        searchBtn.textContent = 'Searching...';
    }
    if (summaryEl) {
        summaryEl.textContent = 'Querying OpenStreetMap accommodations via Overpass API...';
    }
    renderHotelLoadingState(viewport);

    try {
        const res = await fetch(`/api/hotels/discover?${params.toString()}`, {
            headers: { Accept: 'application/json' },
            signal: currentAbort.signal,
        });
        const payload = await res.json().catch(() => null);

        if (!res.ok || !payload?.success) {
            const errCode = payload?.error?.code || '';
            const errMsg =
                payload?.error?.message ||
                (res.status === 504
                    ? 'OpenStreetMap Overpass timed out for this area. Try a smaller search radius or retry.'
                    : res.status === 429 || res.status === 503
                      ? 'OpenStreetMap Overpass servers are temporarily busy. Please wait a moment and retry.'
                      : `Hotel discovery failed (HTTP ${res.status}). Overpass servers may be busy.`);
            renderHotelErrorState(viewport, errMsg, { canShrinkRadius: Number(radiusKm) > 2 && (res.status === 504 || errCode === 'OVERPASS_TIMEOUT') });
            if (summaryEl) summaryEl.textContent = 'Hotel discovery request failed.';
            currentDiscoveredHotels = [];
            syncHotelMapMarkers([]);
            return;
        }

        const data = payload.data;
        const rawHotels = Array.isArray(data?.hotels) ? data.hotels : [];
        const selectedRadiusNum = Number(radiusKm);
        const refCenter =
            data?.center && window.TripUI?.isValidCoordinate(data.center.latitude, data.center.longitude)
                ? data.center
                : window.TripUI?.isValidCoordinate(searchOpts.lat, searchOpts.lng)
                  ? { latitude: Number(searchOpts.lat), longitude: Number(searchOpts.lng) }
                  : null;

        const hotels = rawHotels
            .filter((h) => {
                if (!h || typeof h.name !== 'string' || h.name.trim().length === 0) return false;
                if (!window.TripUI?.isValidCoordinate(h.latitude, h.longitude)) return false;
                if (refCenter && Number.isFinite(selectedRadiusNum) && selectedRadiusNum > 0) {
                    const exactDist = calculateExactHotelDistanceKm(
                        refCenter.latitude,
                        refCenter.longitude,
                        h.latitude,
                        h.longitude
                    );
                    if (exactDist === null || exactDist > selectedRadiusNum) return false;
                    h.distanceKm = Math.round(exactDist * 10) / 10;
                }
                return true;
            });
        currentDiscoveredHotels = hotels;
        currentSearchCenter = data?.center || null;
        selectedHotelId = null;

        // Preserve destination query, radius, and category in URL for clean page refresh
        try {
            const url = new URL(window.location.href);
            if (searchOpts.q) url.searchParams.set('dest', String(searchOpts.q).trim());
            if (data?.center && window.TripUI?.isValidCoordinate(data.center.latitude, data.center.longitude)) {
                url.searchParams.set('lat', Number(data.center.latitude).toFixed(5));
                url.searchParams.set('lng', Number(data.center.longitude).toFixed(5));
            }
            url.searchParams.set('radiusKm', String(radiusKm));
            url.searchParams.set('category', String(category));
            window.history.replaceState({}, '', url.toString());
        } catch {
            // Ignore history restrictions
        }

        const centerName = data?.center?.placeName || searchOpts.q || 'Selected area';
        const catText = category === 'hotel' ? 'hotel' : category === 'all' ? 'accommodation' : category.replace('_', ' ');
        if (summaryEl) {
            if (data?.searchMode === 'hotel_name' && data?.searchQuery) {
                if (data.exactNameMatchFound) {
                    summaryEl.textContent = `Matched "${data.searchQuery}" · Showing ${hotels.length} OpenStreetMap ${catText}${hotels.length === 1 ? '' : 's'} within ${data?.radiusKm || radiusKm} km of ${centerName}${data?.cached ? ' (cached)' : ''}`;
                } else {
                    summaryEl.textContent = `"${data.searchQuery}" was not matched as an OSM ${catText} — showing ${hotels.length} nearby ${catText}${hotels.length === 1 ? '' : 's'} within ${data?.radiusKm || radiusKm} km of ${centerName}`;
                }
            } else {
                summaryEl.textContent = `${hotels.length} OpenStreetMap ${catText}${hotels.length === 1 ? '' : 's'} within ${data?.radiusKm || radiusKm} km of ${centerName}${data?.cached ? ' (cached)' : ''}`;
            }
        }

        renderHotelCards(viewport, hotels, centerName, data?.center || null);
        syncHotelMapMarkers(hotels, data?.center || null);
    } catch (err) {
        if (err.name === 'AbortError') {
            if (didTimeout && hotelSearchAbort === currentAbort) {
                renderHotelErrorState(
                    viewport,
                    'Hotel search timed out while waiting for OpenStreetMap Overpass. Try a smaller search radius or retry.',
                    { canShrinkRadius: Number(radiusKm) > 2 }
                );
                if (summaryEl) summaryEl.textContent = 'Hotel discovery timed out.';
            }
            return;
        }
        renderHotelErrorState(
            viewport,
            'Network error while contacting OpenStreetMap Overpass API. Please check your connection and retry.'
        );
        if (summaryEl) summaryEl.textContent = 'Unable to load hotels.';
        currentDiscoveredHotels = [];
        syncHotelMapMarkers([]);
    } finally {
        clearTimeout(requestTimeoutId);
        if (hotelSearchAbort === currentAbort) {
            if (searchBtn) {
                searchBtn.disabled = false;
                searchBtn.textContent = 'Search Hotels';
            }
            hotelSearchAbort = null;
        }
    }
}

function renderHotelLoadingState(viewport) {
    viewport.innerHTML = '';
    for (let i = 0; i < 6; i++) {
        const skel = document.createElement('article');
        skel.className = 'deal-card';
        skel.innerHTML = `
            <div class="tp-skeleton" style="height:195px; border-radius:0;"></div>
            <div style="padding:1.25rem; display:flex; flex-direction:column; gap:0.65rem;">
                <div class="tp-skeleton" style="height:18px; width:72%;"></div>
                <div class="tp-skeleton" style="height:14px; width:90%;"></div>
                <div class="tp-skeleton" style="height:14px; width:55%;"></div>
            </div>
        `;
        viewport.appendChild(skel);
    }
}

function renderHotelErrorState(viewport, message, opts = {}) {
    viewport.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'hotel-state-box';

    const title = document.createElement('h3');
    title.style.cssText = 'color:var(--danger); margin-bottom:0.45rem; font-size:1.08rem;';
    title.textContent = 'Unable to load OpenStreetMap hotels';

    const msg = document.createElement('p');
    msg.style.cssText = 'color:var(--text-light); max-width:520px; margin:0 auto 1.15rem; font-size:0.9rem;';
    msg.textContent = message;

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex; justify-content:center; gap:0.65rem; flex-wrap:wrap;';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'tp-btn tp-btn-primary';
    retryBtn.textContent = 'Retry Search';
    retryBtn.addEventListener('click', () => triggerHotelRefetch());
    btnRow.appendChild(retryBtn);

    if (opts.canShrinkRadius) {
        const shrinkBtn = document.createElement('button');
        shrinkBtn.type = 'button';
        shrinkBtn.className = 'tp-btn';
        shrinkBtn.style.cssText = 'border:1px solid var(--border-strong); background:var(--white); color:var(--tp-navy);';
        shrinkBtn.textContent = 'Try 2 km Radius';
        shrinkBtn.addEventListener('click', () => {
            const radSel = document.getElementById('hotel-radius-select');
            if (radSel) radSel.value = '2';
            triggerHotelRefetch();
        });
        btnRow.appendChild(shrinkBtn);
    }

    box.appendChild(title);
    box.appendChild(msg);
    box.appendChild(btnRow);
    viewport.appendChild(box);
}

function isSafeExternalHttpUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
}

function createHotelPlaceholderNode(categoryLabel) {
    const wrap = document.createElement('div');
    wrap.className = 'hotel-img-placeholder';
    wrap.innerHTML = `
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <path d="M3 21h18"/>
            <path d="M5 21V7l8-4v18"/>
            <path d="M19 21V11l-6-4"/>
            <path d="M9 9v.01"/><path d="M9 12v.01"/><path d="M9 15v.01"/>
        </svg>
    `;
    const caption = document.createElement('span');
    caption.textContent = `No verified ${categoryLabel.toLowerCase()} photo available`;
    wrap.appendChild(caption);
    return wrap;
}

function buildPlannerHotelUrl(hotel, center) {
    const params = new URLSearchParams();
    params.set('hotelName', hotel.name);
    if (window.TripUI?.isValidCoordinate(hotel.latitude, hotel.longitude)) {
        params.set('hotelLat', Number(hotel.latitude).toFixed(6));
        params.set('hotelLng', Number(hotel.longitude).toFixed(6));
    }
    if (hotel.address?.formatted) {
        params.set('hotelAddress', hotel.address.formatted);
    }
    params.set('hotelCategory', hotel.categoryLabel || hotel.category || 'Hotel');
    if (hotel.website && isSafeExternalHttpUrl(hotel.website)) {
        params.set('hotelWebsite', hotel.website);
    }
    if (hotel.id) {
        params.set('hotelOsmId', hotel.id);
    }

    const cityPart = hotel.address?.city || hotel.address?.suburb || center?.placeName || '';
    const countryPart = hotel.address?.country || center?.country || '';
    const destLabel = [cityPart, countryPart].filter(Boolean).join(', ') || hotel.name;
    params.set('dest', destLabel);

    return `planner.html?${params.toString()}`;
}

function renderHotelCards(viewport, hotels, centerName, searchCenter = null) {
    viewport.innerHTML = '';

    if (!hotels || hotels.length === 0) {
        const currentRad = Number(document.getElementById('hotel-radius-select')?.value || 5);
        const box = document.createElement('div');
        box.className = 'hotel-state-box';

        const h3 = document.createElement('h3');
        h3.style.cssText = 'color:var(--tp-navy); margin-bottom:0.45rem; font-size:1.08rem;';
        h3.textContent = `No mapped accommodations found within ${currentRad} km of ${centerName}`;

        const p = document.createElement('p');
        p.style.cssText = 'color:var(--text-light); max-width:520px; margin:0 auto 1rem; font-size:0.9rem;';
        p.textContent = `TripPlanner strictly filters results to within ${currentRad} km. You can manually expand the radius, switch to "All Accommodations", or search another area.`;

        box.appendChild(h3);
        box.appendChild(p);

        const nextRadius = currentRad < 5 ? 5 : currentRad < 10 ? 10 : currentRad < 15 ? 15 : null;
        if (nextRadius) {
            const expandBtn = document.createElement('button');
            expandBtn.type = 'button';
            expandBtn.className = 'tp-btn-sm tp-btn-primary';
            expandBtn.textContent = `Search within ${nextRadius} km`;
            expandBtn.addEventListener('click', () => {
                const radSel = document.getElementById('hotel-radius-select');
                if (radSel) radSel.value = String(nextRadius);
                triggerHotelRefetch();
            });
            box.appendChild(expandBtn);
        }

        viewport.appendChild(box);
        return;
    }

    hotels.forEach((hotel) => {
        const card = document.createElement('article');
        card.className = 'deal-card';
        card.dataset.hotelId = hotel.id;

        // Media wrap
        const media = document.createElement('div');
        media.className = 'deal-media-wrap';

        if (hotel.imageUrl && isSafeExternalHttpUrl(hotel.imageUrl) && /^https:\/\//i.test(hotel.imageUrl)) {
            media.classList.add('is-loading');
            const isRep = Boolean(hotel.imageIsRepresentative);
            const img = document.createElement('img');
            img.alt = isRep
                ? (hotel.imageRepresentativeLabel || `Representative destination view near ${hotel.name}`)
                : hotel.name;
            img.className = 'deal-img-frame';
            img.width = 640;
            img.height = 390;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.referrerPolicy = 'no-referrer';
            img.onload = () => {
                media.classList.remove('is-loading');
            };
            img.onerror = () => {
                if (img.dataset.fallbackStage !== 'local') {
                    img.dataset.fallbackStage = 'local';
                    img.src = 'images/hero-slides/fallback.jpg';
                    return;
                }
                img.onerror = null;
                media.classList.remove('is-loading');
                media.innerHTML = '';
                media.appendChild(createHotelPlaceholderNode(hotel.categoryLabel || 'Accommodation'));
                const catPillFallback = document.createElement('span');
                catPillFallback.className = 'hotel-category-pill';
                catPillFallback.textContent = hotel.categoryLabel || 'Accommodation';
                media.appendChild(catPillFallback);
            };
            img.src = hotel.imageUrl;
            media.appendChild(img);

            if (isRep) {
                const credit = document.createElement('span');
                credit.className = 'hotel-img-credit';
                credit.textContent = hotel.imageRepresentativeLabel
                    ? `${hotel.imageRepresentativeLabel}${hotel.imageAttribution ? ` · ${hotel.imageAttribution}` : ''}`
                    : `Representative destination view${hotel.imageAttribution ? ` · ${hotel.imageAttribution}` : ''}`;
                media.appendChild(credit);
            } else if (hotel.imageAttribution) {
                const credit = document.createElement('span');
                credit.className = 'hotel-img-credit';
                credit.textContent = `Photo: ${hotel.imageAttribution}`;
                media.appendChild(credit);
            }
        } else {
            media.appendChild(createHotelPlaceholderNode(hotel.categoryLabel || 'Accommodation'));
        }

        const catPill = document.createElement('span');
        catPill.className = 'hotel-category-pill';
        catPill.textContent = hotel.categoryLabel || 'Accommodation';
        media.appendChild(catPill);

        // Card body
        const body = document.createElement('div');
        body.className = 'deal-body';

        const metaRow = document.createElement('div');
        metaRow.className = 'deal-meta-row';

        // Human-readable area/location badge — never display raw lat/lng like an IP address
        const areaParts = [
            hotel.address?.suburb,
            hotel.address?.city,
            hotel.address?.state,
        ].filter((v, idx, arr) => v && arr.indexOf(v) === idx);
        const primaryAreaLabel =
            areaParts.slice(0, 2).join(', ') ||
            searchCenter?.placeName ||
            centerName ||
            'Mapped Location';

        const locTag = document.createElement('span');
        locTag.className = 'tp-badge tp-badge-active';
        locTag.textContent = hotel.matchedByName ? `Matched · ${primaryAreaLabel}` : primaryAreaLabel;
        metaRow.appendChild(locTag);

        if (typeof hotel.distanceKm === 'number' && Number.isFinite(hotel.distanceKm)) {
            const distSpan = document.createElement('span');
            distSpan.style.color = 'var(--text-light)';
            distSpan.textContent = `${hotel.distanceKm.toFixed(1)} km from search center`;
            metaRow.appendChild(distSpan);
        }

        const title = document.createElement('h2');
        title.style.cssText = 'font-size:1.12rem; color:var(--tp-navy); margin:0.18rem 0 0; line-height:1.3;';
        title.textContent = hotel.name;

        body.appendChild(metaRow);
        body.appendChild(title);

        if (hotel.address?.formatted) {
            const addr = document.createElement('p');
            addr.style.cssText = 'font-size:0.85rem; color:var(--text-body); line-height:1.45;';
            addr.textContent = hotel.address.formatted;
            body.appendChild(addr);
        }

        // Only display mapped OSM details — never fabricate missing attributes
        const detailsList = [];
        if (hotel.stars) detailsList.push(`${hotel.stars}★ (OSM)`);
        if (typeof hotel.rooms === 'number') detailsList.push(`${hotel.rooms} rooms`);
        if (hotel.brand) detailsList.push(`Brand: ${hotel.brand}`);
        else if (hotel.operator) detailsList.push(`Operator: ${hotel.operator}`);
        if (hotel.phone) detailsList.push(`Tel: ${hotel.phone}`);
        if (hotel.internetAccess) detailsList.push(`Internet: ${hotel.internetAccess}`);
        if (hotel.wheelchair) detailsList.push(`Wheelchair: ${hotel.wheelchair}`);
        if (hotel.checkIn || hotel.checkOut) {
            const timing = [hotel.checkIn ? `In ${hotel.checkIn}` : '', hotel.checkOut ? `Out ${hotel.checkOut}` : '']
                .filter(Boolean)
                .join(' · ');
            if (timing) detailsList.push(timing);
        }

        if (detailsList.length > 0) {
            const tagsWrap = document.createElement('div');
            tagsWrap.className = 'hotel-tags-list';
            detailsList.forEach((txt) => {
                const chip = document.createElement('span');
                chip.className = 'hotel-tag-chip';
                chip.textContent = txt;
                tagsWrap.appendChild(chip);
            });
            body.appendChild(tagsWrap);
        }

        // Actions footer
        const actions = document.createElement('div');
        actions.className = 'hotel-card-actions';

        // Strict requirement: show "Visit Official Website" ONLY when verified safe URL exists
        if (hotel.website && isSafeExternalHttpUrl(hotel.website)) {
            const siteLink = document.createElement('a');
            siteLink.href = hotel.website;
            siteLink.target = '_blank';
            siteLink.rel = 'noopener noreferrer';
            siteLink.className = 'btn-official-site';
            siteLink.textContent = 'Visit Official Website ↗';
            actions.appendChild(siteLink);
        }

        // Distinct direct booking link ONLY when explicitly mapped separately in OSM
        if (hotel.directBookingUrl && isSafeExternalHttpUrl(hotel.directBookingUrl)) {
            const bookLink = document.createElement('a');
            bookLink.href = hotel.directBookingUrl;
            bookLink.target = '_blank';
            bookLink.rel = 'noopener noreferrer';
            bookLink.className = 'btn-direct-booking';
            bookLink.textContent = 'Direct Booking ↗';
            actions.appendChild(bookLink);
        }

        if (window.TripUI?.isValidCoordinate(hotel.latitude, hotel.longitude)) {
            const mapBtn = document.createElement('button');
            mapBtn.type = 'button';
            mapBtn.className = 'tp-btn-sm';
            mapBtn.textContent = 'View on Map';
            mapBtn.addEventListener('click', () => focusHotelOnMap(hotel));
            actions.appendChild(mapBtn);
        }

        const planLink = document.createElement('a');
        planLink.href = buildPlannerHotelUrl(hotel, searchCenter);
        planLink.className = 'tp-btn-sm tp-btn-primary';
        planLink.textContent = 'Plan →';
        actions.appendChild(planLink);

        body.appendChild(actions);

        // Secondary subtle details row (coordinates + honest website status)
        const secondaryRow = document.createElement('div');
        secondaryRow.className = 'hotel-secondary-meta';

        const websiteNote = document.createElement('span');
        websiteNote.textContent = hotel.website
            ? 'Verified OSM website'
            : 'Official website not listed on OpenStreetMap';
        secondaryRow.appendChild(websiteNote);

        if (window.TripUI?.isValidCoordinate(hotel.latitude, hotel.longitude)) {
            const coordMeta = document.createElement('span');
            coordMeta.textContent = `Lat ${Number(hotel.latitude).toFixed(4)}, Lng ${Number(hotel.longitude).toFixed(4)}`;
            secondaryRow.appendChild(coordMeta);
        }

        body.appendChild(secondaryRow);

        card.appendChild(media);
        card.appendChild(body);
        viewport.appendChild(card);
    });
}

// -----------------------------------------------------------------------------
// Leaflet Map Integration (Exact Hotel Coordinates, Street-Level Zoom, Safe Popups)
// -----------------------------------------------------------------------------

function createHotelMarkerIcon(isSelected) {
    return L.divIcon({
        className: isSelected ? 'custom-hotel-marker-selected' : 'custom-hotel-marker',
        html: isSelected
            ? '<div class="tp-hotel-pin-selected" aria-label="Selected hotel"></div>'
            : '<div class="tp-hotel-pin" aria-label="Hotel location"></div>',
        iconSize: isSelected ? [30, 30] : [22, 22],
        iconAnchor: isSelected ? [15, 30] : [11, 22],
        popupAnchor: isSelected ? [0, -28] : [0, -20],
    });
}

function setHotelViewMode(mode, options = {}) {
    const skipFitBounds = Boolean(options.skipFitBounds);
    currentHotelViewMode = mode === 'split' ? 'split' : 'grid';
    const layout = document.getElementById('hotel-discovery-layout');
    const gridBtn = document.getElementById('btn-hotel-view-grid');
    const splitBtn = document.getElementById('btn-hotel-view-split');

    if (layout) layout.classList.toggle('split-map-mode', currentHotelViewMode === 'split');
    if (gridBtn) gridBtn.classList.toggle('active', currentHotelViewMode === 'grid');
    if (splitBtn) splitBtn.classList.toggle('active', currentHotelViewMode === 'split');

    if (currentHotelViewMode === 'split') {
        initHotelMapIfNeeded(currentSearchCenter);
        if (hotelMapInstance) {
            hotelMapInstance.invalidateSize({ animate: false });
            syncHotelMapMarkers(currentDiscoveredHotels, currentSearchCenter, { skipFitBounds });
            requestAnimationFrame(() => {
                hotelMapInstance?.invalidateSize({ animate: false });
            });
        }
    }
}

function initHotelMapIfNeeded(initialCenter = null) {
    if (hotelMapInstance || typeof L === 'undefined') return;
    const mapEl = document.getElementById('hotel-leaflet-map');
    if (!mapEl) return;

    const firstValidHotel = (currentDiscoveredHotels || []).find((h) =>
        window.TripUI?.isValidCoordinate(h.latitude, h.longitude)
    );
    const startCoords =
        (initialCenter && window.TripUI?.toLeafletLatLng(initialCenter.latitude, initialCenter.longitude)) ||
        (firstValidHotel && window.TripUI?.toLeafletLatLng(firstValidHotel.latitude, firstValidHotel.longitude)) ||
        [20, 0];
    const startZoom = startCoords[0] === 20 && startCoords[1] === 0 ? 2 : 13;

    hotelMapInstance = L.map('hotel-leaflet-map').setView(startCoords, startZoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(hotelMapInstance);

    const onResize = window.TripUI
        ? window.TripUI.debounce(() => hotelMapInstance?.invalidateSize(), 150)
        : () => hotelMapInstance?.invalidateSize();
    window.addEventListener('resize', onResize, { passive: true });
}

function buildSafeHotelPopupNode(hotel, latLng) {
    const container = document.createElement('div');
    container.style.cssText = 'font-family:inherit; min-width:205px; max-width:265px;';

    const cat = document.createElement('span');
    cat.style.cssText = 'display:inline-block; font-size:0.68rem; font-weight:700; text-transform:uppercase; color:#1d4ed8; background:#dbeafe; padding:0.15rem 0.45rem; border-radius:999px; margin-bottom:0.35rem;';
    cat.textContent = hotel.categoryLabel || 'Accommodation';
    container.appendChild(cat);

    const heading = document.createElement('h4');
    heading.style.cssText = 'margin:0 0 0.25rem; color:#0b2545; font-size:0.95rem;';
    heading.textContent = hotel.name;
    container.appendChild(heading);

    if (hotel.address?.formatted) {
        const addr = document.createElement('p');
        addr.style.cssText = 'margin:0 0 0.3rem; font-size:0.78rem; color:#475569; line-height:1.35;';
        addr.textContent = hotel.address.formatted;
        container.appendChild(addr);
    }

    if (hotel.phone) {
        const phoneEl = document.createElement('div');
        phoneEl.style.cssText = 'font-size:0.76rem; color:#334155; margin-bottom:0.25rem;';
        phoneEl.textContent = `Phone: ${hotel.phone}`;
        container.appendChild(phoneEl);
    }

    const coordLine = document.createElement('div');
    coordLine.style.cssText = 'font-size:0.72rem; color:#64748b; margin-bottom:0.45rem;';
    const distPart =
        typeof hotel.distanceKm === 'number' && Number.isFinite(hotel.distanceKm)
            ? ` · ${hotel.distanceKm.toFixed(1)} km from search center`
            : '';
    coordLine.textContent = `Lat ${latLng[0].toFixed(4)}, Lng ${latLng[1].toFixed(4)}${distPart}`;
    container.appendChild(coordLine);

    if (hotel.website && isSafeExternalHttpUrl(hotel.website)) {
        const link = document.createElement('a');
        link.href = hotel.website;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'btn-official-site';
        link.style.cssText = 'padding:0.38rem 0.72rem; font-size:0.76rem;';
        link.textContent = 'Visit Official Website ↗';
        container.appendChild(link);
    }

    return container;
}

function syncHotelMapMarkers(hotels, fallbackCenter = null, options = {}) {
    if (!hotelMapInstance || typeof L === 'undefined') return;
    const skipFitBounds = Boolean(options.skipFitBounds);

    hotelMapMarkers.forEach((marker) => hotelMapInstance.removeLayer(marker));
    hotelMapMarkers.clear();

    const validPoints = [];

    (hotels || []).forEach((hotel) => {
        const latLng = window.TripUI?.toLeafletLatLng(hotel.latitude, hotel.longitude);
        if (!latLng) return;

        const isSelected = Boolean(selectedHotelId && hotel.id === selectedHotelId);
        const marker = L.marker(latLng, {
            icon: createHotelMarkerIcon(isSelected),
            zIndexOffset: isSelected ? 1000 : 0,
        }).addTo(hotelMapInstance);

        marker.bindPopup(buildSafeHotelPopupNode(hotel, latLng));
        marker.on('click', () => {
            selectedHotelId = hotel.id;
            highlightFocusedHotelCard(hotel.id);
        });
        hotelMapMarkers.set(hotel.id, marker);
        validPoints.push(latLng);
    });

    if (!skipFitBounds) {
        if (validPoints.length > 0) {
            fitHotelMapBounds(validPoints);
        } else if (fallbackCenter && window.TripUI?.toLeafletLatLng(fallbackCenter.latitude, fallbackCenter.longitude)) {
            const centerLatLng = window.TripUI.toLeafletLatLng(fallbackCenter.latitude, fallbackCenter.longitude);
            hotelMapInstance.setView(centerLatLng, 13);
        }
    }
}

function fitHotelMapBounds(explicitPoints) {
    if (!hotelMapInstance) return;
    const pts =
        explicitPoints ||
        Array.from(hotelMapMarkers.values()).map((m) => {
            const ll = m.getLatLng();
            return [ll.lat, ll.lng];
        });

    if (pts.length === 1) {
        hotelMapInstance.setView(pts[0], 16);
    } else if (pts.length > 1) {
        hotelMapInstance.fitBounds(pts, { padding: [36, 36], maxZoom: 15 });
    }
}

function highlightFocusedHotelCard(hotelId) {
    document.querySelectorAll('#hotel-cards-viewport .deal-card.is-map-focused').forEach((el) => {
        el.classList.remove('is-map-focused');
    });
    if (!hotelId || typeof document.querySelector !== 'function') return;
    const escapedId =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
            ? CSS.escape(hotelId)
            : String(hotelId).replace(/["\\]/g, '\\$&');
    const targetCard = document.querySelector(`#hotel-cards-viewport .deal-card[data-hotel-id="${escapedId}"]`);
    if (targetCard) targetCard.classList.add('is-map-focused');
}

function focusHotelOnMap(hotel) {
    const latLng = window.TripUI?.toLeafletLatLng(hotel.latitude, hotel.longitude);
    if (!latLng) {
        window.TripUI?.showToast('Valid coordinates are not available for this hotel.', 'error');
        return;
    }

    selectedHotelId = hotel.id;
    highlightFocusedHotelCard(hotel.id);

    // Switch into Split Map View synchronously WITHOUT competing fitBounds override
    if (currentHotelViewMode !== 'split') {
        setHotelViewMode('split', { skipFitBounds: true });
    } else {
        initHotelMapIfNeeded(currentSearchCenter);
        syncHotelMapMarkers(currentDiscoveredHotels, currentSearchCenter, { skipFitBounds: true });
    }

    if (!hotelMapInstance) return;

    // Ensure accurate street-level centering at the selected hotel's exact [lat, lng]
    hotelMapInstance.invalidateSize({ animate: false });
    hotelMapInstance.setView(latLng, 17, { animate: false });

    let marker = hotelMapMarkers.get(hotel.id);
    if (!marker) {
        marker = L.marker(latLng, {
            icon: createHotelMarkerIcon(true),
            zIndexOffset: 1000,
        }).addTo(hotelMapInstance);
        marker.bindPopup(buildSafeHotelPopupNode(hotel, latLng));
        hotelMapMarkers.set(hotel.id, marker);
    }

    marker.openPopup();

    // Re-confirm size & center on next frame after CSS grid reflow completes
    requestAnimationFrame(() => {
        if (!hotelMapInstance) return;
        hotelMapInstance.invalidateSize({ animate: false });
        hotelMapInstance.setView(latLng, 17, { animate: false });
        marker.openPopup();
    });

    if (window.innerWidth <= 980) {
        document.getElementById('hotel-leaflet-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

// -----------------------------------------------------------------------------
// Existing Flights & Tour Packages Marketplace Display (Preserved)
// -----------------------------------------------------------------------------

function compileMarketplaceGridDisplay(typeKey) {
    const viewContainer = document.getElementById('marketplace-cards-viewport');
    if (!viewContainer) return;

    const filterText = (document.getElementById('marketplace-filter-input')?.value || '').toLowerCase().trim();
    viewContainer.innerHTML = '';

    const selectedDataset = (MARKETPLACE_DEALS_DATABASE[typeKey] || []).filter((item) => {
        if (!filterText) return true;
        return (
            item.title.toLowerCase().includes(filterText) ||
            item.location.toLowerCase().includes(filterText) ||
            item.perk.toLowerCase().includes(filterText)
        );
    });

    if (selectedDataset.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'tp-empty-state';
        empty.style.gridColumn = '1 / -1';
        empty.textContent = 'No matching deals in this category. Try clearing your filter.';
        viewContainer.appendChild(empty);
        return;
    }

    selectedDataset.forEach((dealItem) => {
        const cardNode = document.createElement('article');
        cardNode.className = 'deal-card';

        const mediaWrap = document.createElement('div');
        mediaWrap.className = 'deal-media-wrap';

        const img = document.createElement('img');
        img.alt = `Representative destination preview for ${dealItem.title}`;
        img.className = 'deal-img-frame';
        img.width = 640;
        img.height = 390;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => {
            if (img.dataset.fallbackTried !== '1') {
                img.dataset.fallbackTried = '1';
                img.src = 'images/hero-slides/fallback.jpg';
                return;
            }
            img.onerror = null;
            if (window.TripUI?.createSafeImageFallbackNode) {
                img.replaceWith(window.TripUI.createSafeImageFallbackNode(`${dealItem.title} — photo unavailable`));
            }
        };
        img.src = dealItem.img;
        mediaWrap.appendChild(img);

        if (dealItem.badge) {
            const badge = document.createElement('span');
            badge.className = 'deal-discount-tag';
            badge.textContent = dealItem.badge;
            mediaWrap.appendChild(badge);
        }

        const body = document.createElement('div');
        body.className = 'deal-body';

        const metaRow = document.createElement('div');
        metaRow.className = 'deal-meta-row';

        const locSpan = document.createElement('span');
        locSpan.className = 'tp-badge tp-badge-active';
        locSpan.textContent = dealItem.location;

        const ratingSpan = document.createElement('span');
        ratingSpan.style.color = 'var(--text-light)';
        ratingSpan.textContent = dealItem.rating;

        metaRow.appendChild(locSpan);
        metaRow.appendChild(ratingSpan);

        const title = document.createElement('h2');
        title.style.cssText = 'font-size: 1.12rem; color: var(--tp-navy); margin: 0.25rem 0 0;';
        title.textContent = dealItem.title;

        const perk = document.createElement('span');
        perk.style.cssText = 'font-size: 0.82rem; color: var(--secondary-hover); font-weight: 600; background: var(--teal-soft); padding: 0.3rem 0.65rem; border-radius: 8px; align-self: flex-start;';
        perk.textContent = dealItem.perk;

        const footer = document.createElement('div');
        footer.style.cssText = 'margin-top:auto; display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border); padding-top:0.85rem;';

        const priceWrap = document.createElement('div');
        const priceSpan = document.createElement('span');
        priceSpan.className = 'deal-price-tag';
        priceSpan.textContent = dealItem.price;
        const metricSpan = document.createElement('span');
        metricSpan.style.cssText = 'font-size:0.8rem; color:var(--text-light);';
        metricSpan.textContent = ` / ${dealItem.metric}`;
        priceWrap.appendChild(priceSpan);
        priceWrap.appendChild(metricSpan);

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'btn-booking-action';
        actionBtn.textContent = 'Plan Trip →';
        actionBtn.addEventListener('click', () => triggerMockBookingFulfillment(dealItem.id, dealItem.title, dealItem));

        footer.appendChild(priceWrap);
        footer.appendChild(actionBtn);

        body.appendChild(metaRow);
        body.appendChild(title);
        body.appendChild(perk);
        body.appendChild(footer);

        cardNode.appendChild(mediaWrap);
        cardNode.appendChild(body);
        viewContainer.appendChild(cardNode);
    });
}

function buildPlannerDealUrl(dealItem) {
    if (!dealItem) return 'planner.html';
    const params = new URLSearchParams();
    if (dealItem.cityDest) params.set('dest', dealItem.cityDest);
    if (dealItem.countryCode) params.set('countryCode', dealItem.countryCode);
    if (dealItem.origin) params.set('origin', dealItem.origin);
    const qs = params.toString();
    return qs ? `planner.html?${qs}` : 'planner.html';
}

function triggerMockBookingFulfillment(assetId, assetName, dealItem = null) {
    if (window.TripUI && typeof window.TripUI.openModal === 'function') {
        const dest = dealItem?.cityDest || '';
        const targetUrl = buildPlannerDealUrl(dealItem);
        window.TripUI.openModal({
            title: 'Plan With Reference Estimate',
            bodyText: `Use "${assetName}" (${dealItem ? `${dealItem.price} / ${dealItem.metric}` : `Ref #${assetId}`}) as an illustrative planning estimate in TripPlanner.`,
            bodyLines: [
                dealItem?.origin && dealItem?.destination
                    ? `Departure: ${dealItem.origin} → Destination: ${dealItem.destination}`
                    : dealItem
                        ? `Location / Route: ${dealItem.location}`
                        : `Reference Code: #${assetId}`,
                'Note: TripPlanner does not process live flight bookings or confirm real-time airline fares.'
            ],
            primaryText: dest ? 'Continue to Planner →' : 'Open Planner →',
            cancelText: 'Keep Browsing',
            onPrimary: () => {
                window.location.href = targetUrl;
            }
        });
    }
}
