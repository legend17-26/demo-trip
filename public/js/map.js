/**
 * TripPlanner 2.0 - Global Interactive Leaflet Map & Discovery Controller
 * Path: js/map.js
 */

let LEAFLET_MAP_INSTANCE = null;
let ACTIVE_MAP_MARKERS_ARRAY = [];
let ACTIVE_ROUTE_LINE = null;
let GPS_LOCATION_MARKER = null;
let GPS_ACCURACY_CIRCLE = null;
let SELECTED_DESTINATION_MARKER = null;

let CURRENT_ACTIVE_FILTER_KEY = 'all';
let CURRENT_MAP_RADIUS_KM = 10;
let CURRENT_MAP_SORT = 'distance';
let CURRENT_MAP_OFFSET = 0;
let CURRENT_MAP_HAS_MORE = false;
let CURRENT_MAP_PLACES = [];
let CURRENT_SELECTED_ANCHOR = null;
let CURRENT_MAP_CENTER = { latitude: 35.6762, longitude: 139.6503, placeName: 'Tokyo', country: 'Japan', countryCode: 'JP' };
let MAP_GEOLOCATION_PENDING = false;
let MAP_DISCOVER_SEQ = 0;
let MAP_DISCOVER_ABORT = null;

const MAP_PAGE_LIMIT = 18;

function getZoomForPlaceType(place) {
    const t = String(place?.placeType || place?.category || '').toLowerCase();
    if (t === 'country') return 5;
    if (t === 'state' || t === 'region') return 9;
    if (t === 'city') return 12;
    return 14;
}

function syncMapUrlParams(center) {
    if (!center || !window.TripUI?.isValidCoordinate(center.latitude, center.longitude)) return;
    try {
        const url = new URL(window.location.href);
        url.search = '';
        url.searchParams.set('lat', Number(center.latitude).toFixed(5));
        url.searchParams.set('lng', Number(center.longitude).toFixed(5));
        if (center.placeName) url.searchParams.set('city', center.placeName);
        if (center.country) url.searchParams.set('country', center.country);
        if (center.countryCode) url.searchParams.set('countryCode', center.countryCode);
        window.history.replaceState({}, '', url.toString());
    } catch {
        // Ignore history restriction
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    // Non-blocking navbar sync so the Leaflet map canvas initializes immediately
    if (window.TripUI) {
        window.TripUI.syncNavbarSession().catch(() => {});
    }

    initMapAutocomplete();
    initializeLeafletMapEngine();

    const params = new URLSearchParams(window.location.search);
    const tripIdParam = params.get('tripId');
    const modeParam = params.get('mode');
    const latParam = params.get('lat');
    const lngParam = params.get('lng');
    const cityParam = params.get('city') || params.get('q') || params.get('dest');
    const countryParam = params.get('country') || '';
    const countryCodeParam = (params.get('countryCode') || '').trim().toUpperCase();
    const addressParam = params.get('address') || '';

    if (tripIdParam) {
        await loadSavedTripOnMap(tripIdParam);
    } else if (modeParam === 'basket') {
        loadTripBasketRoute();
    } else if (latParam && lngParam && window.TripUI?.isValidCoordinate(Number(latParam), Number(lngParam))) {
        CURRENT_MAP_CENTER = {
            latitude: Number(latParam),
            longitude: Number(lngParam),
            placeName: cityParam || 'Selected Place',
            country: countryParam,
            countryCode: countryCodeParam
        };
        if (cityParam) {
            const inputEl = document.getElementById('map-search-query');
            if (inputEl) inputEl.value = [cityParam, countryParam].filter(Boolean).join(', ');
        }
        const ll = window.TripUI.toLeafletLatLng(CURRENT_MAP_CENTER.latitude, CURRENT_MAP_CENTER.longitude);
        if (ll) LEAFLET_MAP_INSTANCE?.setView(ll, 14);
        placeSelectedDestinationMarker({
            name: CURRENT_MAP_CENTER.placeName,
            latitude: CURRENT_MAP_CENTER.latitude,
            longitude: CURRENT_MAP_CENTER.longitude,
            formattedAddress: addressParam || [cityParam, countryParam].filter(Boolean).join(', '),
            category: 'destination',
        }, true);
        setMapLocationStatus({
            variant: 'success',
            title: CURRENT_MAP_CENTER.placeName,
            detail: addressParam || [cityParam, countryParam].filter(Boolean).join(', ') || `${CURRENT_MAP_CENTER.latitude.toFixed(4)}, ${CURRENT_MAP_CENTER.longitude.toFixed(4)}`,
        });
        await discoverAtCenter(CURRENT_MAP_CENTER, null, false, { preserveCenter: true });
    } else if (cityParam) {
        const inputEl = document.getElementById('map-search-query');
        if (inputEl) inputEl.value = cityParam;
        await jumpToCity(cityParam);
    } else {
        const basket = window.TripUI ? window.TripUI.getTripBasket() : [];
        const storedDest = window.TripUI?.getSelectedDestination?.();
        if (basket.length > 0) {
            loadTripBasketRoute();
        } else if (storedDest && window.TripUI?.isValidCoordinate(storedDest.latitude, storedDest.longitude)) {
            const label = [storedDest.name, storedDest.country].filter(Boolean).join(', ');
            CURRENT_MAP_CENTER = {
                latitude: storedDest.latitude,
                longitude: storedDest.longitude,
                placeName: storedDest.name,
                country: storedDest.country || '',
                countryCode: storedDest.countryCode || '',
            };
            const inputEl = document.getElementById('map-search-query');
            if (inputEl) inputEl.value = label;
            const ll = window.TripUI.toLeafletLatLng(storedDest.latitude, storedDest.longitude);
            if (ll) LEAFLET_MAP_INSTANCE?.setView(ll, getZoomForPlaceType(storedDest));
            placeSelectedDestinationMarker({
                name: label,
                latitude: storedDest.latitude,
                longitude: storedDest.longitude,
                formattedAddress: storedDest.formattedAddress || label,
                category: storedDest.placeType || storedDest.category || 'destination',
            }, false);
            await discoverAtCenter(CURRENT_MAP_CENTER, null, false, { preserveCenter: true });
        } else {
            await discoverAtCenter(CURRENT_MAP_CENTER, null, false, { preserveCenter: true });
        }
    }
});

function initializeLeafletMapEngine() {
    const canvasElement = document.getElementById('map-rendering-canvas');
    if (!canvasElement || typeof L === 'undefined') return;

    const initialLatLng = window.TripUI?.toLeafletLatLng(
        CURRENT_MAP_CENTER.latitude,
        CURRENT_MAP_CENTER.longitude
    ) || [35.6762, 139.6503];

    LEAFLET_MAP_INSTANCE = L.map('map-rendering-canvas').setView(initialLatLng, 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
    }).addTo(LEAFLET_MAP_INSTANCE);

    const handleResize = window.TripUI
        ? window.TripUI.debounce(() => {
            LEAFLET_MAP_INSTANCE?.invalidateSize();
        }, 150)
        : () => LEAFLET_MAP_INSTANCE?.invalidateSize();

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });
}

function updateActiveCityBadge(label) {
    const badge = document.getElementById('map-active-city-badge');
    if (badge) badge.textContent = label;
}

function setMapLocationStatus({ variant, title, detail, accuracyLabel, warning, showManualFallback = false }) {
    const box = document.getElementById('map-location-status');
    if (!box) return;
    if (!variant) {
        box.className = 'map-location-status';
        box.innerHTML = '';
        return;
    }

    const esc = window.TripUI ? window.TripUI.escapeHtml : (s) => String(s || '');
    box.className = `map-location-status is-visible is-${variant}`;

    const parts = [];
    if (title) parts.push(`<strong style="display:block;">${esc(title)}</strong>`);
    if (detail) parts.push(`<div style="margin-top:0.2rem;">${esc(detail)}</div>`);
    if (accuracyLabel) {
        parts.push(`<div class="map-location-meta"><span class="map-accuracy-pill">Reported accuracy: ${esc(accuracyLabel)}</span></div>`);
    }
    if (warning) {
        parts.push(`<div style="margin-top:0.35rem; font-size:0.76rem; opacity:0.95;">${esc(warning)}</div>`);
    }
    if (showManualFallback) {
        parts.push(`<button type="button" class="tp-btn-sm" style="margin-top:0.45rem;" onclick="focusManualMapSearch()">Search Destination Manually</button>`);
    }

    box.innerHTML = parts.join('');
}

function focusManualMapSearch() {
    const input = document.getElementById('map-search-query');
    if (input) {
        input.focus();
        input.select();
    }
}

function clearMapLayers() {
    if (!LEAFLET_MAP_INSTANCE) return;
    ACTIVE_MAP_MARKERS_ARRAY.forEach((m) => LEAFLET_MAP_INSTANCE.removeLayer(m));
    ACTIVE_MAP_MARKERS_ARRAY = [];
    if (ACTIVE_ROUTE_LINE) {
        LEAFLET_MAP_INSTANCE.removeLayer(ACTIVE_ROUTE_LINE);
        ACTIVE_ROUTE_LINE = null;
    }
}

function clearSelectedDestinationMarker() {
    if (SELECTED_DESTINATION_MARKER && LEAFLET_MAP_INSTANCE) {
        LEAFLET_MAP_INSTANCE.removeLayer(SELECTED_DESTINATION_MARKER);
        SELECTED_DESTINATION_MARKER = null;
    }
}

function clearGpsLocationOverlay() {
    if (!LEAFLET_MAP_INSTANCE) return;
    if (GPS_LOCATION_MARKER) {
        LEAFLET_MAP_INSTANCE.removeLayer(GPS_LOCATION_MARKER);
        GPS_LOCATION_MARKER = null;
    }
    if (GPS_ACCURACY_CIRCLE) {
        LEAFLET_MAP_INSTANCE.removeLayer(GPS_ACCURACY_CIRCLE);
        GPS_ACCURACY_CIRCLE = null;
    }
}

function placeSelectedDestinationMarker(place, openPopupImmediately = false) {
    if (!LEAFLET_MAP_INSTANCE || !place) return;
    const latLng = window.TripUI?.toLeafletLatLng(place.latitude, place.longitude);
    if (!latLng) return;

    clearSelectedDestinationMarker();

    const destIcon = L.divIcon({
        className: 'custom-dest-marker',
        html: '<div class="tp-dest-pin" aria-label="Selected destination"></div>',
        iconSize: [26, 26],
        iconAnchor: [13, 26],
        popupAnchor: [0, -24],
    });

    const esc = window.TripUI ? window.TripUI.escapeHtml : (s) => String(s || '');
    SELECTED_DESTINATION_MARKER = L.marker(latLng, { icon: destIcon, zIndexOffset: 500 }).addTo(LEAFLET_MAP_INSTANCE);
    SELECTED_DESTINATION_MARKER.bindPopup(`
        <div style="font-family:inherit; min-width:200px; max-width:250px;">
            <span style="display:inline-block; font-size:0.7rem; font-weight:700; text-transform:uppercase; color:#c2410c; background:#ffedd5; padding:0.15rem 0.45rem; border-radius:999px; margin-bottom:0.35rem;">Selected Destination</span>
            <h4 style="margin:0 0 0.25rem; color:#102A43; font-size:0.95rem;">${esc(place.name)}</h4>
            ${place.formattedAddress ? `<p style="margin:0 0 0.3rem; font-size:0.78rem; color:#475569;">${esc(place.formattedAddress)}</p>` : ''}
            <div style="font-size:0.72rem; color:#64748b;">${latLng[0].toFixed(5)}, ${latLng[1].toFixed(5)}</div>
        </div>
    `);
    if (openPopupImmediately) {
        SELECTED_DESTINATION_MARKER.openPopup();
    }
}

function placeGpsLocationMarker(reading, resolvedAddress) {
    if (!LEAFLET_MAP_INSTANCE || !reading) return;
    const latLng = window.TripUI?.toLeafletLatLng(reading.latitude, reading.longitude);
    if (!latLng) return;

    clearGpsLocationOverlay();

    const gpsIcon = L.divIcon({
        className: 'custom-gps-marker',
        html: '<div class="tp-gps-pin" aria-label="Your current location"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
        popupAnchor: [0, -10],
    });

    if (typeof reading.accuracy === 'number' && Number.isFinite(reading.accuracy) && reading.accuracy > 0) {
        GPS_ACCURACY_CIRCLE = L.circle(latLng, {
            radius: Math.min(reading.accuracy, 25000),
            color: '#2563eb',
            weight: 1.5,
            opacity: 0.55,
            fillColor: '#3b82f6',
            fillOpacity: 0.14,
            interactive: false,
        }).addTo(LEAFLET_MAP_INSTANCE);
    }

    const esc = window.TripUI ? window.TripUI.escapeHtml : (s) => String(s || '');
    const addressLine = resolvedAddress?.formattedAddress
        ? `<p style="margin:0 0 0.3rem; font-size:0.78rem; color:#334155; line-height:1.35;">${esc(resolvedAddress.formattedAddress)}</p>`
        : '';
    const accuracyText = reading.accuracyInfo?.label || 'Accuracy not reported';
    const timeLabel = new Date(reading.timestamp).toLocaleTimeString();

    GPS_LOCATION_MARKER = L.marker(latLng, { icon: gpsIcon, zIndexOffset: 700 }).addTo(LEAFLET_MAP_INSTANCE);
    GPS_LOCATION_MARKER.bindPopup(`
        <div style="font-family:inherit; min-width:210px; max-width:260px;">
            <span style="display:inline-block; font-size:0.7rem; font-weight:700; text-transform:uppercase; color:#1d4ed8; background:#dbeafe; padding:0.15rem 0.45rem; border-radius:999px; margin-bottom:0.35rem;">Current Device Location</span>
            ${addressLine}
            <div style="font-size:0.74rem; color:#475569;"><strong>Coordinates:</strong> ${latLng[0].toFixed(5)}, ${latLng[1].toFixed(5)}</div>
            <div style="font-size:0.74rem; color:#475569;"><strong>Reported accuracy:</strong> ${esc(accuracyText)}</div>
            <div style="font-size:0.72rem; color:#64748b; margin-top:0.2rem;">Updated ${esc(timeLabel)}</div>
        </div>
    `).openPopup();
}

function initMapAutocomplete() {
    const input = document.getElementById('map-search-query');
    const dropdown = document.getElementById('map-search-suggestions');
    if (!input || !dropdown || !window.TripUI) return;

    let debounceTimer = null;
    let searchSeq = 0;
    let activeAbort = null;
    let suggestions = [];
    let highlightedIdx = -1;
    const queryCache = new Map();

    function closeDropdown() {
        dropdown.style.display = 'none';
        dropdown.innerHTML = '';
        suggestions = [];
        highlightedIdx = -1;
    }

    function setHighlight(idx) {
        const rows = dropdown.querySelectorAll('.map-suggest-row');
        rows.forEach((row, i) => {
            const active = i === idx;
            row.classList.toggle('is-highlighted', active);
            if (active) row.scrollIntoView({ block: 'nearest' });
        });
        highlightedIdx = idx;
    }

    function selectPlace(place) {
        if (!place) return;
        input.value = place.formattedAddress || place.name;
        closeDropdown();
        focusPlaceOnMap(place);
    }

    function renderStatus(message, isError = false) {
        suggestions = [];
        highlightedIdx = -1;
        dropdown.innerHTML = '';
        const div = document.createElement('div');
        div.className = `map-suggest-status${isError ? ' is-error' : ''}`;
        div.textContent = message;
        dropdown.appendChild(div);
        dropdown.style.display = 'block';
    }

    function renderSuggestions(places, query) {
        dropdown.innerHTML = '';
        suggestions = places;
        highlightedIdx = -1;

        if (!places.length) {
            renderStatus(`No destinations found for "${query}".`);
            return;
        }

        places.forEach((place, idx) => {
            const row = document.createElement('div');
            row.className = 'map-suggest-row';
            row.setAttribute('role', 'option');

            const left = document.createElement('div');
            left.style.minWidth = '0';

            const strong = document.createElement('strong');
            strong.style.cssText = 'display:block; color:var(--tp-navy); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;';
            strong.textContent = place.name;

            const subParts = [place.city, place.region, place.country].filter(
                (v, i, arr) => v && v.toLowerCase() !== (place.name || '').toLowerCase() && arr.indexOf(v) === i
            );
            const sub = document.createElement('span');
            sub.style.cssText = 'display:block; font-size:0.75rem; color:var(--text-light); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;';
            sub.textContent = subParts.length ? subParts.join(', ') : (place.formattedAddress || '');

            left.appendChild(strong);
            left.appendChild(sub);

            const tag = document.createElement('span');
            tag.className = 'tp-badge tp-badge-draft';
            tag.style.flexShrink = '0';
            tag.textContent = (place.category || 'place').replace(/_/g, ' ');

            row.appendChild(left);
            row.appendChild(tag);

            row.addEventListener('mouseenter', () => setHighlight(idx));
            row.addEventListener('click', () => selectPlace(place));
            dropdown.appendChild(row);
        });

        dropdown.style.display = 'block';
    }

    input.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearTimeout(debounceTimer);
        if (activeAbort) {
            activeAbort.abort();
            activeAbort = null;
        }

        if (query.length < 2) {
            closeDropdown();
            return;
        }

        const key = query.toLowerCase();
        if (queryCache.has(key)) {
            renderSuggestions(queryCache.get(key), query);
            return;
        }

        debounceTimer = setTimeout(async () => {
            const seq = ++searchSeq;
            activeAbort = new AbortController();
            renderStatus('Searching destinations...');

            try {
                const res = await fetch(
                    `/api/geo/search?q=${encodeURIComponent(query)}&autocomplete=true&limit=8`,
                    { headers: { Accept: 'application/json' }, signal: activeAbort.signal }
                );
                if (seq !== searchSeq) return;
                if (!res.ok) {
                    renderStatus('Unable to search destinations right now.', true);
                    return;
                }
                const payload = await res.json();
                if (seq !== searchSeq) return;

                const places = (payload.data?.places || []).filter((p) =>
                    window.TripUI.isValidCoordinate(p.latitude, p.longitude)
                );
                queryCache.set(key, places);
                renderSuggestions(places, query);
            } catch (err) {
                if (err.name === 'AbortError' || seq !== searchSeq) return;
                renderStatus('Network error while searching destinations.', true);
            } finally {
                if (seq === searchSeq) activeAbort = null;
            }
        }, 180);
    });

    input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' && suggestions.length > 0 && dropdown.style.display !== 'none') {
            e.preventDefault();
            setHighlight(highlightedIdx < suggestions.length - 1 ? highlightedIdx + 1 : 0);
        } else if (e.key === 'ArrowUp' && suggestions.length > 0 && dropdown.style.display !== 'none') {
            e.preventDefault();
            setHighlight(highlightedIdx > 0 ? highlightedIdx - 1 : suggestions.length - 1);
        } else if (e.key === 'Enter') {
            if (dropdown.style.display !== 'none' && highlightedIdx >= 0 && suggestions[highlightedIdx]) {
                e.preventDefault();
                selectPlace(suggestions[highlightedIdx]);
            }
        } else if (e.key === 'Escape') {
            closeDropdown();
        }
    });

    document.addEventListener('click', (e) => {
        if (e.target !== input && !dropdown.contains(e.target)) {
            closeDropdown();
        }
    });
}

async function handleMapSearchFocus(event) {
    event.preventDefault();
    const dropdown = document.getElementById('map-search-suggestions');
    if (dropdown) dropdown.style.display = 'none';
    const queryStr = document.getElementById('map-search-query')?.value.trim() || '';
    if (queryStr.length < 2) {
        window.TripUI?.showToast('Enter at least 2 characters to search.', 'info');
        return;
    }
    await jumpToCity(queryStr);
}

async function jumpToCity(queryStr) {
    try {
        updateActiveCityBadge('Searching...');
        const res = await window.TripUI.apiFetch(
            `/api/geo/search?q=${encodeURIComponent(queryStr)}&autocomplete=true&limit=5`
        );
        const places = (res.data?.places || []).filter((p) =>
            window.TripUI.isValidCoordinate(p.latitude, p.longitude)
        );
        if (places.length === 0) {
            window.TripUI?.showToast(`No geographic coordinates found for "${queryStr}".`, 'error');
            updateActiveCityBadge('Not Found');
            setMapLocationStatus({
                variant: 'warning',
                title: 'No destination results',
                detail: `Could not locate "${queryStr}". Try searching with a city and country name.`,
            });
            return;
        }
        await focusPlaceOnMap(places[0]);
    } catch (err) {
        window.TripUI?.showToast(err.message || 'Geographic search failed.', 'error');
        setMapLocationStatus({
            variant: 'error',
            title: 'Destination search failed',
            detail: err.message || 'Please check your connection and try again.',
        });
    }
}

async function focusPlaceOnMap(place) {
    const latLng = window.TripUI?.toLeafletLatLng(place.latitude, place.longitude);
    if (!latLng) {
        window.TripUI?.showToast('Invalid coordinates returned for selected place.', 'error');
        return;
    }

    CURRENT_SELECTED_ANCHOR = place;
    CURRENT_MAP_CENTER = {
        latitude: latLng[0],
        longitude: latLng[1],
        placeName: place.city || place.name,
        country: place.country || '',
        countryCode: place.countryCode || ''
    };

    window.TripUI?.setSelectedDestination?.(place);
    syncMapUrlParams(CURRENT_MAP_CENTER);

    if (LEAFLET_MAP_INSTANCE) {
        LEAFLET_MAP_INSTANCE.setView(latLng, getZoomForPlaceType(place));
    }

    placeSelectedDestinationMarker(place, true);
    setMapLocationStatus({
        variant: 'success',
        title: place.name,
        detail: place.formattedAddress || `${latLng[0].toFixed(4)}, ${latLng[1].toFixed(4)}`,
    });

    await discoverAtCenter(CURRENT_MAP_CENTER, place, false, { preserveCenter: true });
}

function mapLayerToDiscoverCategory(layerKey) {
    if (layerKey === 'tourism') return 'attraction';
    if (layerKey === 'lodging') return 'lodging';
    if (layerKey === 'dining') return 'food';
    if (layerKey === 'nature') return 'nature';
    if (layerKey === 'shopping') return 'shopping';
    if (layerKey === 'entertainment') return 'entertainment';
    return 'all';
}

async function discoverCurrentMapViewport() {
    if (!LEAFLET_MAP_INSTANCE) return;
    const center = LEAFLET_MAP_INSTANCE.getCenter();
    if (!window.TripUI?.isValidCoordinate(center.lat, center.lng)) return;

    CURRENT_SELECTED_ANCHOR = null;
    CURRENT_MAP_CENTER = {
        latitude: center.lat,
        longitude: center.lng,
        placeName: `${center.lat.toFixed(3)}, ${center.lng.toFixed(3)}`,
        country: ''
    };
    await discoverAtCenter(CURRENT_MAP_CENTER, null, false);
}

function handleMapRadiusChange(radiusVal) {
    const parsed = Number(radiusVal);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 60) {
        CURRENT_MAP_RADIUS_KM = parsed;
        discoverAtCenter(CURRENT_MAP_CENTER, CURRENT_SELECTED_ANCHOR, false);
    }
}

function handleMapSortChange(sortVal) {
    CURRENT_MAP_SORT = sortVal === 'popularity' ? 'popularity' : 'distance';
    discoverAtCenter(CURRENT_MAP_CENTER, CURRENT_SELECTED_ANCHOR, false);
}

function updateLoadMoreVisibility() {
    const wrap = document.getElementById('map-load-more-wrap');
    const btn = document.getElementById('map-load-more-btn');
    if (!wrap || !btn) return;
    wrap.style.display = CURRENT_MAP_HAS_MORE ? 'block' : 'none';
    btn.disabled = false;
    btn.textContent = 'Load More Nearby Places';
}

async function loadMoreMapPlaces() {
    if (!CURRENT_MAP_HAS_MORE) return;
    const btn = document.getElementById('map-load-more-btn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Loading more places...';
    }
    await discoverAtCenter(CURRENT_MAP_CENTER, CURRENT_SELECTED_ANCHOR, true);
}

async function discoverAtCenter(center, anchorPlace = null, append = false, opts = {}) {
    const feed = document.getElementById('discovered-places-feed');
    const preserveCenter = Boolean(opts.preserveCenter);
    if (!append) {
        CURRENT_MAP_OFFSET = 0;
        CURRENT_MAP_PLACES = [];
        if (feed) feed.innerHTML = '<div class="tp-empty-state">Discovering nearby attractions &amp; places...</div>';
    }
    updateActiveCityBadge(center.placeName || 'Area Focus');

    if (!window.TripUI?.isValidCoordinate(center.latitude, center.longitude)) {
        if (feed) feed.innerHTML = '<div class="tp-empty-state">Invalid coordinates for area discovery.</div>';
        return;
    }

    if (MAP_DISCOVER_ABORT) {
        MAP_DISCOVER_ABORT.abort();
        MAP_DISCOVER_ABORT = null;
    }
    const seq = ++MAP_DISCOVER_SEQ;
    MAP_DISCOVER_ABORT = new AbortController();

    try {
        const params = new URLSearchParams({
            lat: String(center.latitude),
            lng: String(center.longitude),
            category: mapLayerToDiscoverCategory(CURRENT_ACTIVE_FILTER_KEY),
            radiusKm: String(CURRENT_MAP_RADIUS_KM),
            sort: CURRENT_MAP_SORT,
            offset: String(CURRENT_MAP_OFFSET),
            limit: String(MAP_PAGE_LIMIT),
        });
        if (center.placeName) params.set('placeName', center.placeName);
        if (center.countryCode) params.set('countryCode', center.countryCode);

        const res = await window.TripUI.apiFetch(`/api/geo/discover?${params.toString()}`, {
            signal: MAP_DISCOVER_ABORT.signal,
        });
        if (seq !== MAP_DISCOVER_SEQ) return;

        const maxDistKm = CURRENT_MAP_RADIUS_KM + 0.5;
        const incoming = (res.data?.places || []).filter((p) => {
            if (!window.TripUI.isValidCoordinate(p.latitude, p.longitude)) return false;
            if (
                center.countryCode &&
                p.countryCode &&
                p.countryCode.toUpperCase() !== center.countryCode.toUpperCase()
            ) {
                return false;
            }
            const dist = window.TripUI.calculateDistanceKm(
                center.latitude,
                center.longitude,
                p.latitude,
                p.longitude
            );
            return dist !== null && dist <= maxDistKm;
        });
        CURRENT_MAP_HAS_MORE = Boolean(res.data?.hasMore);
        CURRENT_MAP_OFFSET += incoming.length;

        const existingIds = new Set(CURRENT_MAP_PLACES.map((p) => p.placeId || `${p.name}:${p.latitude}:${p.longitude}`));
        const dedupedIncoming = incoming.filter((p) => {
            if (anchorPlace && p.placeId && p.placeId === anchorPlace.placeId) return false;
            const key = p.placeId || `${p.name}:${p.latitude}:${p.longitude}`;
            if (existingIds.has(key)) return false;
            existingIds.add(key);
            return true;
        });

        // Compute distance from current center accurately
        const normalizedIncoming = dedupedIncoming.map((p) => ({
            ...p,
            distanceKm: window.TripUI.calculateDistanceKm(center.latitude, center.longitude, p.latitude, p.longitude),
        }));

        CURRENT_MAP_PLACES = append
            ? [...CURRENT_MAP_PLACES, ...normalizedIncoming]
            : normalizedIncoming;

        renderMapMarkersAndFeed(CURRENT_MAP_PLACES, false, !append && !preserveCenter);
        updateLoadMoreVisibility();
    } catch (err) {
        if (err?.name === 'AbortError' || seq !== MAP_DISCOVER_SEQ) return;
        CURRENT_MAP_HAS_MORE = false;
        updateLoadMoreVisibility();
        if (!append && feed) {
            feed.innerHTML = '<div class="tp-empty-state">Nearby places are currently unavailable. Please try again or adjust the search radius.</div>';
        }
        window.TripUI?.showToast(err.message || 'Discovery request failed.', 'error');
    } finally {
        if (seq === MAP_DISCOVER_SEQ) {
            MAP_DISCOVER_ABORT = null;
        }
    }
}

async function toggleMapLayerFilter(chosenTypeKey) {
    CURRENT_ACTIVE_FILTER_KEY = chosenTypeKey;
    document.querySelectorAll('.filter-grid .filter-btn').forEach((btn) => btn.classList.remove('active'));
    const mapIds = {
        all: 'layer-all',
        tourism: 'layer-tourism',
        lodging: 'layer-lodging',
        dining: 'layer-dining',
        nature: 'layer-nature',
        shopping: 'layer-shopping',
        entertainment: 'layer-entertainment',
        saved: 'layer-saved',
    };
    const activeBtn = document.getElementById(mapIds[chosenTypeKey]);
    if (activeBtn) activeBtn.classList.add('active');
    await discoverAtCenter(CURRENT_MAP_CENTER, CURRENT_SELECTED_ANCHOR, false);
}

async function loadSavedPlacesOnMap() {
    document.querySelectorAll('.filter-grid .filter-btn').forEach((btn) => btn.classList.remove('active'));
    document.getElementById('layer-saved')?.classList.add('active');
    CURRENT_MAP_HAS_MORE = false;
    updateLoadMoreVisibility();

    try {
        const saved = await window.TripUI.fetchSavedPlaces();
        if (!saved || saved.length === 0) {
            window.TripUI.showToast('You have no saved places yet. Save destinations in Explorer!', 'info');
            return;
        }
        const normalized = saved
            .filter((s) => window.TripUI.isValidCoordinate(s.latitude, s.longitude))
            .map((s) => ({
                placeId: s.id,
                name: s.placeName,
                formattedAddress: s.location,
                country: s.country,
                latitude: s.latitude,
                longitude: s.longitude,
                category: s.category,
                description: `${s.location}, ${s.country}`,
            }));
        updateActiveCityBadge(`Saved (${normalized.length})`);
        renderMapMarkersAndFeed(normalized, false, true);
    } catch (err) {
        if (err.status === 401) {
            window.TripUI.showToast('Sign in to view your saved PostgreSQL bookmarks.', 'info');
        } else {
            window.TripUI.showToast(err.message || 'Failed to load saved places.', 'error');
        }
    }
}

function loadTripBasketRoute() {
    const stops = window.TripUI ? window.TripUI.getTripBasket() : [];
    CURRENT_MAP_HAS_MORE = false;
    updateLoadMoreVisibility();
    if (stops.length === 0) {
        window.TripUI?.showToast('No multi-destination stops staged yet. Add stops in Destinations or AI Planner!', 'info');
        return;
    }
    updateActiveCityBadge(`Trip Route (${stops.length})`);
    renderMapMarkersAndFeed(stops, true, true);
}

async function loadSavedTripOnMap(tripId) {
    try {
        const res = await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(tripId)}`);
        const trip = res.data?.trip;
        if (!trip) return;

        const routePoints = [];
        for (const day of trip.tripDays || []) {
            const dGeo = window.TripUI.parseGeoNotes(day.description);
            if (dGeo.latitude !== null && dGeo.longitude !== null && window.TripUI.isValidCoordinate(dGeo.latitude, dGeo.longitude)) {
                routePoints.push({
                    placeId: day.id,
                    name: `Day ${day.dayNumber}: ${day.title}`,
                    formattedAddress: dGeo.cleanText || trip.destination,
                    country: trip.country,
                    latitude: dGeo.latitude,
                    longitude: dGeo.longitude,
                    category: 'city',
                    description: dGeo.cleanText || `Day ${day.dayNumber} of ${trip.tripName}`,
                });
            }
            for (const act of day.activities || []) {
                const aGeo = window.TripUI.parseGeoNotes(act.description);
                if (aGeo.latitude !== null && aGeo.longitude !== null && window.TripUI.isValidCoordinate(aGeo.latitude, aGeo.longitude)) {
                    routePoints.push({
                        placeId: act.id,
                        name: act.activityName,
                        formattedAddress: act.location || trip.destination,
                        country: trip.country,
                        latitude: aGeo.latitude,
                        longitude: aGeo.longitude,
                        category: act.category || 'attraction',
                        description: `Day ${day.dayNumber} · ${aGeo.cleanText || act.location || ''}`,
                    });
                }
            }
        }

        if (routePoints.length > 0) {
            updateActiveCityBadge(`${trip.tripName} (${routePoints.length})`);
            renderMapMarkersAndFeed(routePoints, true, true);
        } else {
            await jumpToCity(`${trip.destination}, ${trip.country}`);
        }
    } catch (err) {
        window.TripUI?.showToast(err.message || 'Unable to load trip map coordinates.', 'error');
    }
}

function renderMapMarkersAndFeed(places, connectAsRoute = false, shouldFitBounds = true) {
    clearMapLayers();
    const feed = document.getElementById('discovered-places-feed');
    if (feed) feed.innerHTML = '';

    if (!places || places.length === 0) {
        if (feed) feed.innerHTML = '<div class="tp-empty-state">No nearby places matched this filter and radius. Try expanding the search radius.</div>';
        return;
    }

    const esc = window.TripUI ? window.TripUI.escapeHtml : (s) => String(s);
    const coordsList = [];

    places.forEach((place, idx) => {
        const latLng = window.TripUI?.toLeafletLatLng(place.latitude, place.longitude);
        if (!latLng) return;
        const [lat, lng] = latLng;
        coordsList.push(latLng);

        let markerPinInstance;
        if (connectAsRoute) {
            const numberedIcon = L.divIcon({
                className: 'custom-route-marker',
                html: `<div class="tp-route-pin">${idx + 1}</div>`,
                iconSize: [28, 28],
                iconAnchor: [14, 14],
            });
            markerPinInstance = L.marker(latLng, { icon: numberedIcon }).addTo(LEAFLET_MAP_INSTANCE);
        } else {
            markerPinInstance = L.marker(latLng).addTo(LEAFLET_MAP_INSTANCE);
        }

        const popupThumb = place.imageUrl
            ? `<img src="${esc(place.imageUrl)}" alt="${esc(place.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" style="width:100%; height:110px; object-fit:cover; border-radius:8px; margin-bottom:0.45rem;">`
            : '';

        const distanceText =
            typeof place.distanceKm === 'number' && Number.isFinite(place.distanceKm)
                ? ` · ${place.distanceKm.toFixed(1)} km away`
                : '';

        const popupContainer = document.createElement('div');
        popupContainer.style.cssText = 'font-family:inherit; min-width:210px; max-width:260px;';
        popupContainer.innerHTML = `
            ${popupThumb}
            <h4 style="margin:0 0 0.25rem 0; color:#0b2545; font-size:0.95rem;">${esc(place.name)}</h4>
            ${place.formattedAddress || place.description ? `<p style="margin:0 0 0.35rem 0; font-size:0.78rem; color:#475569; line-height:1.35;">${esc(place.formattedAddress || place.description)}</p>` : ''}
            <div style="font-size:0.72rem; color:#64748b; margin-bottom:0.5rem;">
                ${lat.toFixed(4)}, ${lng.toFixed(4)} · <strong>${esc(place.category || 'place')}</strong>${esc(distanceText)}
            </div>
        `;

        const actionBar = document.createElement('div');
        actionBar.style.cssText = 'display:flex; gap:0.4rem; flex-wrap:wrap;';

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'tp-btn-sm tp-btn-primary';
        addBtn.textContent = '+ Add to Trip';
        addBtn.addEventListener('click', () => {
            window.TripUI.addToTripBasket(place);
            window.TripUI.showToast(`Added "${place.name}" to trip stops.`, 'success');
        });

        const planLink = document.createElement('a');
        planLink.href = `planner.html?dest=${encodeURIComponent([place.city || place.name, place.country].filter(Boolean).join(', '))}`;
        planLink.className = 'tp-btn-sm';
        planLink.textContent = 'Plan →';

        actionBar.appendChild(addBtn);
        actionBar.appendChild(planLink);
        popupContainer.appendChild(actionBar);

        markerPinInstance.bindPopup(popupContainer);
        ACTIVE_MAP_MARKERS_ARRAY.push(markerPinInstance);

        if (feed) {
            const card = document.createElement('div');
            card.className = 'place-item-card';

            const top = document.createElement('div');
            top.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:0.4rem; margin-bottom:0.2rem;';

            const h3 = document.createElement('h3');
            h3.style.cssText = 'font-size:0.88rem; color:var(--tp-navy); margin:0;';
            h3.textContent = connectAsRoute ? `${idx + 1}. ${place.name}` : place.name;

            const tag = document.createElement('span');
            tag.className = 'tp-badge tp-badge-draft';
            tag.textContent =
                typeof place.distanceKm === 'number' && Number.isFinite(place.distanceKm)
                    ? `${place.distanceKm.toFixed(1)} km`
                    : (place.category || 'place');

            top.appendChild(h3);
            top.appendChild(tag);

            const p = document.createElement('p');
            p.style.cssText = 'font-size:0.78rem; color:var(--text-light); line-height:1.35;';
            p.textContent = place.formattedAddress || place.description || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

            card.appendChild(top);
            card.appendChild(p);
            card.addEventListener('click', () => {
                feed.querySelectorAll('.place-item-card.is-selected').forEach((c) => c.classList.remove('is-selected'));
                card.classList.add('is-selected');
                LEAFLET_MAP_INSTANCE.setView(latLng, 15);
                markerPinInstance.openPopup();
            });
            markerPinInstance.on('click', () => {
                feed.querySelectorAll('.place-item-card.is-selected').forEach((c) => c.classList.remove('is-selected'));
                card.classList.add('is-selected');
                card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            });
            feed.appendChild(card);
        }
    });

    if (connectAsRoute && coordsList.length > 1) {
        ACTIVE_ROUTE_LINE = L.polyline(coordsList, {
            color: '#1d4ed8',
            weight: 3.5,
            opacity: 0.85,
            dashArray: '8, 6',
        }).addTo(LEAFLET_MAP_INSTANCE);
    }

    if (shouldFitBounds) {
        fitMapToAllMarkers();
    }
}

function fitMapToAllMarkers() {
    if (!LEAFLET_MAP_INSTANCE) return;
    const allMarkers = [
        ...ACTIVE_MAP_MARKERS_ARRAY,
        ...(SELECTED_DESTINATION_MARKER ? [SELECTED_DESTINATION_MARKER] : []),
        ...(GPS_LOCATION_MARKER ? [GPS_LOCATION_MARKER] : []),
    ];
    if (allMarkers.length === 0) return;
    if (allMarkers.length === 1) {
        const ll = allMarkers[0].getLatLng();
        LEAFLET_MAP_INSTANCE.setView([ll.lat, ll.lng], 14);
        return;
    }
    const group = L.featureGroup(allMarkers);
    LEAFLET_MAP_INSTANCE.fitBounds(group.getBounds(), { padding: [45, 45], maxZoom: 14 });
}

/**
 * Explicit user-triggered browser geolocation + server-side reverse geocoding.
 * Never requests permission automatically on page load and never silently substitutes IP location.
 */
async function geolocateClientDevice() {
    if (MAP_GEOLOCATION_PENDING) return;
    if (!window.TripUI || typeof window.TripUI.requestBrowserLocation !== 'function') {
        window.TripUI?.showToast('Location services are unavailable in this browser.', 'error');
        return;
    }

    const btn = document.getElementById('btn-map-geolocate');
    const btnLabel = document.getElementById('btn-map-geolocate-label');
    MAP_GEOLOCATION_PENDING = true;
    if (btn) btn.disabled = true;
    if (btnLabel) btnLabel.textContent = 'Detecting...';

    setMapLocationStatus({
        variant: 'loading',
        title: 'Detecting your location...',
        detail: 'Waiting for browser location permission and device reading.',
    });

    try {
        const reading = await window.TripUI.requestBrowserLocation({
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
        });

        const latLng = window.TripUI.toLeafletLatLng(reading.latitude, reading.longitude);
        if (!latLng) {
            throw new Error('Unable to determine your location. Invalid coordinates received.');
        }

        // Choose zoom appropriate to reported accuracy so we never imply false precision
        const targetZoom =
            reading.accuracy !== null && reading.accuracy <= 150
                ? 15
                : reading.accuracy !== null && reading.accuracy <= 1000
                  ? 13
                  : 11;

        LEAFLET_MAP_INSTANCE?.setView(latLng, targetZoom);

        // Server-side reverse geocoding (keeps provider credentials private)
        let resolvedAddress = null;
        let reverseErrorMsg = null;
        try {
            const reverseData = await window.TripUI.reverseGeocodeCoordinates(
                reading.latitude,
                reading.longitude
            );
            resolvedAddress = reverseData?.address || null;
        } catch (revErr) {
            reverseErrorMsg = revErr.message || 'Reverse geocoding unavailable.';
        }

        placeGpsLocationMarker(reading, resolvedAddress);

        const displayCity =
            resolvedAddress?.city ||
            resolvedAddress?.suburb ||
            resolvedAddress?.state ||
            'Your Location';

        CURRENT_SELECTED_ANCHOR = null;
        CURRENT_MAP_CENTER = {
            latitude: reading.latitude,
            longitude: reading.longitude,
            placeName: displayCity,
            country: resolvedAddress?.country || '',
            countryCode: resolvedAddress?.countryCode || '',
        };

        const addressSummary = resolvedAddress?.formattedAddress
            ? resolvedAddress.formattedAddress
            : `${reading.latitude.toFixed(5)}, ${reading.longitude.toFixed(5)}`;

        const detailText = reverseErrorMsg
            ? `${addressSummary} (Address lookup unavailable: ${reverseErrorMsg})`
            : addressSummary;

        setMapLocationStatus({
            variant: reading.accuracyInfo.isPoor ? 'warning' : 'success',
            title: 'Location found.',
            detail: detailText,
            accuracyLabel: reading.accuracyInfo.label,
            warning: reading.accuracyInfo.warning,
            showManualFallback: reading.accuracyInfo.isPoor,
        });

        window.TripUI.showToast(
            `Location found (${reading.accuracyInfo.label}).`,
            reading.accuracyInfo.isPoor ? 'info' : 'success'
        );

        await discoverAtCenter(CURRENT_MAP_CENTER, null, false);
    } catch (err) {
        const msg =
            err?.message ||
            'Unable to determine your location. Please enable location services or search manually.';

        let heading = 'Unable to determine your location.';
        if (err?.geoCode === 'PERMISSION_DENIED') {
            heading = 'Location permission denied.';
        } else if (err?.geoCode === 'TIMEOUT') {
            heading = 'Location request timed out.';
        } else if (err?.geoCode === 'UNSUPPORTED') {
            heading = 'Browser geolocation unavailable.';
        }

        setMapLocationStatus({
            variant: 'error',
            title: heading,
            detail: 'Please enable location services or search manually.',
            showManualFallback: true,
        });

        window.TripUI.showToast(msg, 'error');
    } finally {
        MAP_GEOLOCATION_PENDING = false;
        if (btn) btn.disabled = false;
        if (btnLabel) btnLabel.textContent = 'My Location';
    }
}
