/**
 * TripPlanner 2.0 - Global Interactive Leaflet Map & Discovery Controller
 * Path: js/map.js
 */

let LEAFLET_MAP_INSTANCE = null;
let ACTIVE_MAP_MARKERS_ARRAY = [];
let ACTIVE_ROUTE_LINE = null;
let CURRENT_ACTIVE_FILTER_KEY = 'all';
let CURRENT_MAP_CENTER = { latitude: 35.6762, longitude: 139.6503, placeName: 'Tokyo', country: 'Japan' };

document.addEventListener('DOMContentLoaded', async () => {
    if (window.TripUI) {
        await window.TripUI.syncNavbarSession();
    }

    initMapAutocomplete();
    initializeLeafletMapEngine();

    const params = new URLSearchParams(window.location.search);
    const tripIdParam = params.get('tripId');
    const modeParam = params.get('mode');
    const latParam = params.get('lat');
    const lngParam = params.get('lng');
    const cityParam = params.get('city') || params.get('q');

    if (tripIdParam) {
        await loadSavedTripOnMap(tripIdParam);
    } else if (modeParam === 'basket') {
        loadTripBasketRoute();
    } else if (latParam && lngParam && Number.isFinite(Number(latParam)) && Number.isFinite(Number(lngParam))) {
        CURRENT_MAP_CENTER = {
            latitude: Number(latParam),
            longitude: Number(lngParam),
            placeName: cityParam || 'Selected Place',
            country: ''
        };
        if (cityParam) {
            const inputEl = document.getElementById('map-search-query');
            if (inputEl) inputEl.value = cityParam;
        }
        LEAFLET_MAP_INSTANCE?.setView([CURRENT_MAP_CENTER.latitude, CURRENT_MAP_CENTER.longitude], 13);
        await discoverAtCenter(CURRENT_MAP_CENTER);
    } else if (cityParam) {
        const inputEl = document.getElementById('map-search-query');
        if (inputEl) inputEl.value = cityParam;
        await jumpToCity(cityParam);
    } else {
        const basket = window.TripUI ? window.TripUI.getTripBasket() : [];
        if (basket.length > 0) {
            loadTripBasketRoute();
        } else {
            await discoverAtCenter(CURRENT_MAP_CENTER);
        }
    }
});

function initializeLeafletMapEngine() {
    const canvasElement = document.getElementById('map-rendering-canvas');
    if (!canvasElement || typeof L === 'undefined') return;

    LEAFLET_MAP_INSTANCE = L.map('map-rendering-canvas').setView(
        [CURRENT_MAP_CENTER.latitude, CURRENT_MAP_CENTER.longitude],
        12
    );

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(LEAFLET_MAP_INSTANCE);
}

function updateActiveCityBadge(label) {
    const badge = document.getElementById('map-active-city-badge');
    if (badge) badge.textContent = label;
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

function initMapAutocomplete() {
    const input = document.getElementById('map-search-query');
    const dropdown = document.getElementById('map-search-suggestions');
    if (!input || !dropdown || !window.TripUI) return;

    const runTypeahead = window.TripUI.debounce(async (query) => {
        if (query.length < 2) {
            dropdown.style.display = 'none';
            return;
        }
        try {
            const res = await window.TripUI.apiFetch(`/api/geo/search?q=${encodeURIComponent(query)}&limit=7`);
            const places = res.data?.places || [];
            dropdown.innerHTML = '';

            places.forEach((place) => {
                const row = document.createElement('div');
                row.className = 'map-suggest-row';

                const strong = document.createElement('strong');
                strong.style.display = 'block';
                strong.textContent = place.name;

                const sub = document.createElement('span');
                sub.style.cssText = 'font-size:0.76rem; color:var(--text-light);';
                sub.textContent = place.formattedAddress;

                row.appendChild(strong);
                row.appendChild(sub);
                row.addEventListener('click', () => {
                    input.value = place.formattedAddress || place.name;
                    dropdown.style.display = 'none';
                    focusPlaceOnMap(place);
                });
                dropdown.appendChild(row);
            });

            dropdown.style.display = places.length ? 'block' : 'none';
        } catch (err) {
            console.warn('Map autocomplete failed:', err);
        }
    }, 280);

    input.addEventListener('input', (e) => runTypeahead(e.target.value.trim()));
    document.addEventListener('click', (e) => {
        if (e.target !== input && !dropdown.contains(e.target)) {
            dropdown.style.display = 'none';
        }
    });
}

async function handleMapSearchFocus(event) {
    event.preventDefault();
    const dropdown = document.getElementById('map-search-suggestions');
    if (dropdown) dropdown.style.display = 'none';
    const queryStr = document.getElementById('map-search-query')?.value.trim() || '';
    if (queryStr.length < 2) return;
    await jumpToCity(queryStr);
}

async function jumpToCity(queryStr) {
    try {
        updateActiveCityBadge('Searching...');
        const res = await window.TripUI.apiFetch(`/api/geo/search?q=${encodeURIComponent(queryStr)}&limit=5`);
        const places = res.data?.places || [];
        if (places.length === 0) {
            window.TripUI?.showToast(`No geographic coordinates found for "${queryStr}".`, 'error');
            updateActiveCityBadge('Not Found');
            return;
        }
        await focusPlaceOnMap(places[0]);
    } catch (err) {
        window.TripUI?.showToast(err.message || 'Geographic search failed.', 'error');
    }
}

async function focusPlaceOnMap(place) {
    CURRENT_MAP_CENTER = {
        latitude: place.latitude,
        longitude: place.longitude,
        placeName: place.city || place.name,
        country: place.country || '',
        countryCode: place.countryCode || ''
    };
    if (LEAFLET_MAP_INSTANCE) {
        LEAFLET_MAP_INSTANCE.setView([place.latitude, place.longitude], 13);
    }
    await discoverAtCenter(CURRENT_MAP_CENTER, place);
}

function mapLayerToDiscoverCategory(layerKey) {
    if (layerKey === 'tourism') return 'attraction';
    if (layerKey === 'lodging') return 'lodging';
    if (layerKey === 'dining') return 'food';
    if (layerKey === 'nature') return 'nature';
    return 'all';
}

async function discoverCurrentMapViewport() {
    if (!LEAFLET_MAP_INSTANCE) return;
    const center = LEAFLET_MAP_INSTANCE.getCenter();
    CURRENT_MAP_CENTER = {
        latitude: center.lat,
        longitude: center.lng,
        placeName: `${center.lat.toFixed(2)}, ${center.lng.toFixed(2)}`,
        country: ''
    };
    await discoverAtCenter(CURRENT_MAP_CENTER);
}

async function discoverAtCenter(center, anchorPlace = null) {
    const feed = document.getElementById('discovered-places-feed');
    if (feed) feed.innerHTML = '<div class="tp-empty-state">Discovering nearby attractions &amp; places...</div>';
    updateActiveCityBadge(center.placeName || 'Area Focus');

    try {
        const params = new URLSearchParams({
            lat: String(center.latitude),
            lng: String(center.longitude),
            category: mapLayerToDiscoverCategory(CURRENT_ACTIVE_FILTER_KEY),
            limit: '18',
        });
        if (center.placeName) params.set('placeName', center.placeName);
        if (center.countryCode) params.set('countryCode', center.countryCode);

        const res = await window.TripUI.apiFetch(`/api/geo/discover?${params.toString()}`);
        const places = res.data?.places || [];
        const combined = anchorPlace
            ? [anchorPlace, ...places.filter((p) => p.placeId !== anchorPlace.placeId)]
            : places;

        renderMapMarkersAndFeed(combined, false);
    } catch (err) {
        if (feed) feed.innerHTML = '<div class="tp-empty-state">Unable to discover places in this viewport.</div>';
        window.TripUI?.showToast(err.message || 'Discovery request failed.', 'error');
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
        saved: 'layer-saved',
    };
    const activeBtn = document.getElementById(mapIds[chosenTypeKey]);
    if (activeBtn) activeBtn.classList.add('active');
    await discoverAtCenter(CURRENT_MAP_CENTER);
}

async function loadSavedPlacesOnMap() {
    document.querySelectorAll('.filter-grid .filter-btn').forEach((btn) => btn.classList.remove('active'));
    document.getElementById('layer-saved')?.classList.add('active');

    try {
        const saved = await window.TripUI.fetchSavedPlaces();
        if (!saved || saved.length === 0) {
            window.TripUI.showToast('You have no saved places yet. Save destinations in Explorer!', 'info');
            return;
        }
        const normalized = saved.map((s) => ({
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
        renderMapMarkersAndFeed(normalized, false);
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
    if (stops.length === 0) {
        window.TripUI?.showToast('No multi-destination stops staged yet. Add stops in Destinations or AI Planner!', 'info');
        return;
    }
    updateActiveCityBadge(`Trip Route (${stops.length})`);
    renderMapMarkersAndFeed(stops, true);
}

async function loadSavedTripOnMap(tripId) {
    try {
        const res = await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(tripId)}`);
        const trip = res.data?.trip;
        if (!trip) return;

        const routePoints = [];
        for (const day of trip.tripDays || []) {
            const dGeo = window.TripUI.parseGeoNotes(day.description);
            if (dGeo.latitude !== null && dGeo.longitude !== null) {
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
                if (aGeo.latitude !== null && aGeo.longitude !== null) {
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
            renderMapMarkersAndFeed(routePoints, true);
        } else {
            // Fall back to live geocoding the trip destination
            await jumpToCity(`${trip.destination}, ${trip.country}`);
        }
    } catch (err) {
        window.TripUI?.showToast(err.message || 'Unable to load trip map coordinates.', 'error');
    }
}

function renderMapMarkersAndFeed(places, connectAsRoute = false) {
    clearMapLayers();
    const feed = document.getElementById('discovered-places-feed');
    if (feed) feed.innerHTML = '';

    if (!places || places.length === 0) {
        if (feed) feed.innerHTML = '<div class="tp-empty-state">No places matched this filter.</div>';
        return;
    }

    const esc = window.TripUI ? window.TripUI.escapeHtml : (s) => String(s);
    const coordsList = [];

    places.forEach((place, idx) => {
        if (!Number.isFinite(Number(place.latitude)) || !Number.isFinite(Number(place.longitude))) return;
        const lat = Number(place.latitude);
        const lng = Number(place.longitude);
        coordsList.push([lat, lng]);

        let markerPinInstance;
        if (connectAsRoute) {
            const numberedIcon = L.divIcon({
                className: 'custom-route-marker',
                html: `<div class="tp-route-pin">${idx + 1}</div>`,
                iconSize: [28, 28],
                iconAnchor: [14, 14],
            });
            markerPinInstance = L.marker([lat, lng], { icon: numberedIcon }).addTo(LEAFLET_MAP_INSTANCE);
        } else {
            markerPinInstance = L.marker([lat, lng]).addTo(LEAFLET_MAP_INSTANCE);
        }

        const popupThumb = place.imageUrl
            ? `<img src="${esc(place.imageUrl)}" alt="${esc(place.name)}" style="width:100%; height:110px; object-fit:cover; border-radius:8px; margin-bottom:0.45rem;">`
            : '';

        const popupContainer = document.createElement('div');
        popupContainer.style.cssText = 'font-family:inherit; min-width:210px; max-width:250px;';
        popupContainer.innerHTML = `
            ${popupThumb}
            <h4 style="margin:0 0 0.25rem 0; color:#0b2545; font-size:0.95rem;">${esc(place.name)}</h4>
            <p style="margin:0 0 0.35rem 0; font-size:0.78rem; color:#475569; line-height:1.35;">${esc(place.description || place.formattedAddress || '')}</p>
            <div style="font-size:0.72rem; color:#64748b; margin-bottom:0.5rem;">${lat.toFixed(4)}, ${lng.toFixed(4)} · <strong>${esc(place.category || 'place')}</strong></div>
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
            tag.textContent = place.category || 'place';

            top.appendChild(h3);
            top.appendChild(tag);

            const p = document.createElement('p');
            p.style.cssText = 'font-size:0.78rem; color:var(--text-light); line-height:1.35;';
            p.textContent = place.formattedAddress || place.description || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;

            card.appendChild(top);
            card.appendChild(p);
            card.addEventListener('click', () => {
                LEAFLET_MAP_INSTANCE.setView([lat, lng], 15);
                markerPinInstance.openPopup();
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

    fitMapToAllMarkers();
}

function fitMapToAllMarkers() {
    if (!LEAFLET_MAP_INSTANCE || ACTIVE_MAP_MARKERS_ARRAY.length === 0) return;
    if (ACTIVE_MAP_MARKERS_ARRAY.length === 1) {
        const ll = ACTIVE_MAP_MARKERS_ARRAY[0].getLatLng();
        LEAFLET_MAP_INSTANCE.setView([ll.lat, ll.lng], 14);
        return;
    }
    const group = L.featureGroup(ACTIVE_MAP_MARKERS_ARRAY);
    LEAFLET_MAP_INSTANCE.fitBounds(group.getBounds(), { padding: [45, 45], maxZoom: 14 });
}

function geolocateClientDevice() {
    if (!navigator.geolocation) {
        if (window.TripUI) window.TripUI.showToast('Geolocation is not supported in this browser.', 'error');
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;
            CURRENT_MAP_CENTER = {
                latitude: userLat,
                longitude: userLng,
                placeName: 'Your Location',
                country: ''
            };
            LEAFLET_MAP_INSTANCE.setView([userLat, userLng], 14);
            await discoverAtCenter(CURRENT_MAP_CENTER);
            if (window.TripUI) window.TripUI.showToast('Map centered on your device location.', 'success');
        },
        () => {
            if (window.TripUI) window.TripUI.showToast('Unable to access device location permission.', 'error');
        }
    );
}
