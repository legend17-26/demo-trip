/**
 * TripPlanner - Geographic Interactive Map Rendering Controller
 * Path: js/map.js
 */

let LEAFLET_MAP_INSTANCE = null;
let ACTIVE_MAP_MARKERS_ARRAY = [];
let CURRENT_ACTIVE_FILTER_KEY = 'all';

// Mock database map vector positions layer array dataset tracking location markers
const LOCATION_POINTS_DATABASE = [
    { name: "Grand Central Plaza Lodge", type: "lodging", lat: 12.9716, lng: 77.5946, desc: "Premium Suites located perfectly near inner transit frames." },
    { name: "Skyline Overlook Park", type: "tourism", lat: 12.9800, lng: 77.6010, desc: "Excellent historic panoramic vistas and architectural heritage tours." },
    { name: "The Royal Dining Pavilion", type: "dining", lat: 12.9650, lng: 77.5890, desc: "Gourmet culinary options with traditional family recipes." },
    { name: "Heritage Museum Square", type: "tourism", lat: 12.9755, lng: 77.5900, desc: "Curated national galleries mapping out ancient art crafts." },
    { name: "Backpackers Central Hostel", type: "lodging", lat: 12.9610, lng: 77.6050, desc: "Affordable shared budget stay rooms for traveling engineers." }
];

document.addEventListener('DOMContentLoaded', () => {
    initializeLeafletMapEngine();
});

/**
 * Initializes the vector map canvas on the page layout mounting point container
 */
function initializeLeafletMapEngine() {
    const canvasElement = document.getElementById('map-rendering-canvas');
    if (!canvasElement) return;

    // Set initial map position centered by default (e.g., Bengaluru coordinates)
    LEAFLET_MAP_INSTANCE = L.map('map-rendering-canvas').setView([12.9716, 77.5946], 13);

    // Load OpenStreetMap vector data image tile files seamlessly
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(LEAFLET_MAP_INSTANCE);

    // Initial render call compiling markers out onto map space
    plotLayerMarkersToViewport();
}

/**
 * Iterates across points data drawing corresponding marker flags to map view
 */
function plotLayerMarkersToViewport() {
    // 1. Clear any active marker models previously drawn
    ACTIVE_MAP_MARKERS_ARRAY.forEach(marker => LEAFLET_MAP_INSTANCE.removeLayer(marker));
    ACTIVE_MAP_MARKERS_ARRAY = [];

    const feedListContainer = document.getElementById('discovered-places-feed');
    if (feedListContainer) feedListContainer.innerHTML = '';

    // 2. Loop and map individual elements matching active type filter configurations
    LOCATION_POINTS_DATABASE.forEach(point => {
        if (CURRENT_ACTIVE_FILTER_KEY !== 'all' && point.type !== CURRENT_ACTIVE_FILTER_KEY) return;

        // Draw structural vector marker node pin out onto coordinates tracking link
        const markerPinInstance = L.marker([point.lat, point.lng]).addTo(LEAFLET_MAP_INSTANCE);
        
        // Bind an interactive click popover detail tooltip box structure
        markerPinInstance.bindPopup(`
            <div style="font-family: inherit; padding: 0.2rem;">
                <h4 style="margin:0 0 0.25rem 0; color:var(--primary); font-size:0.95rem;">${point.name}</h4>
                <p style="margin:0; font-size:0.8rem; color:#64748b; line-height:1.3;">${point.desc}</p>
                <span style="display:inline-block; margin-top:0.4rem; font-size:0.7rem; font-weight:700; text-transform:uppercase; color: #f97316;">📍 ${point.type}</span>
            </div>
        `);

        ACTIVE_MAP_MARKERS_ARRAY.push(markerPinInstance);

        // Append a matching quick-click tracking block inside the sidebar feed list container
        if (feedListContainer) {
            const card = document.createElement('div');
            card.className = 'place-item-card';
            card.innerHTML = `
                <h4 style="font-size:0.85rem; color:#1e293b; font-weight:600; margin-bottom:0.15rem;">${point.name}</h4>
                <p style="font-size:0.75rem; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${point.desc}</p>
            `;
            card.onclick = () => {
                LEAFLET_MAP_INSTANCE.setView([point.lat, point.lng], 15);
                markerPinInstance.openPopup();
            };
            feedListContainer.appendChild(card);
        }
    });
}

/**
 * Handles target location button switches filtering types inside the sidebar panel link
 */
function toggleMapLayerFilter(chosenTypeKey) {
    CURRENT_ACTIVE_FILTER_KEY = chosenTypeKey;
    
    document.querySelectorAll('.filter-grid .filter-btn').forEach(btn => btn.classList.remove('active'));
    
    const targetButtonIdMap = { 'all': 'layer-all', 'tourism': 'layer-tourism', 'lodging': 'layer-lodging', 'dining': 'layer-dining' };
    const activeBtn = document.getElementById(targetButtonIdMap[chosenTypeKey]);
    if (activeBtn) activeBtn.classList.add('active');

    plotLayerMarkersToViewport();
}

/**
 * Intercepts custom city string queries centering coordinates smoothly over targeted spaces
 */
function handleMapSearchFocus(event) {
    event.preventDefault();
    const queryStr = document.getElementById('map-search-query').value.trim();
    if (!queryStr) return;

    // Simulate geocoding lookups shifting window focus safely over coordinate ranges
    console.log(`Executing geographic map projection matrix tracking: ${queryStr}`);
    alert(`🔍 Map focus shifted tracking center boundaries: "${queryStr}"`);
    
    // Smooth panoramic shift back over focal point center marks
    LEAFLET_MAP_INSTANCE.panTo([12.9716, 77.5946]);
}

/**
 * Grabs the exact hardware location markers coordinates from device client registers
 */
function geolocateClientDevice() {
    if (!navigator.geolocation) {
        alert("Geolocation capabilities are not supported inside this client web container profile.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;

            LEAFLET_MAP_INSTANCE.setView([userLat, userLng], 14);

            const locationMarker = L.marker([userLat, userLng]).addTo(LEAFLET_MAP_INSTANCE)
                .bindPopup('<b style="color:var(--primary);">🎯 You are here</b><br>Device precision coordinates locked.')
                .openPopup();
                
            ACTIVE_MAP_MARKERS_ARRAY.push(locationMarker);
        },
        () => {
            alert("Unable to acquire hardware position. Ensure position telemetry permissions are authorized.");
        }
    );
}
