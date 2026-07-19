// Application Layer Global State references
let mapInstance = null;
let activeMarkers = [];
let currentFilterType = 'all';

// Mock Spatial Database Structure covering example destinations
const mockPoiDatabase = [
    { id: 1, name: "Eiffel Tower", type: "sight", lat: 48.8584, lng: 2.2945, desc: "Iconic historical wrought-iron tower structure.", city: "paris" },
    { id: 2, name: "Louvre Museum", type: "sight", lat: 48.8606, lng: 2.3376, desc: "World's largest historic art exhibition space.", city: "paris" },
    { id: 3, name: "Hotel Ritz Paris", type: "hotel", lat: 48.8681, lng: 2.3294, desc: "Ultra-luxury five-star suites lodging.", city: "paris" },
    { id: 4, name: "Le Chateaubriand", type: "food", lat: 48.8703, lng: 2.3712, desc: "Highly rated contemporary classic tasting menus.", city: "paris" },
    { id: 5, name: "Baga Beach Boardwalk", type: "sight", lat: 15.5553, lng: 73.7517, desc: "Vibrant coastal shoreline recreation center.", city: "goa" },
    { id: 6, name: "Taj Exotica Resort", type: "hotel", lat: 15.2447, lng: 73.9214, desc: "Premium luxury seaside villas layout.", city: "goa" },
    { id: 7, name: "The Black Sheep Bistro", type: "food", lat: 15.4989, lng: 73.8431, desc: "Fine multi-cuisine global fusion dining.", city: "goa" }
];

document.addEventListener('DOMContentLoaded', () => {
    // Instantiate Leaflet onto the map canvas ID element node
    // Fallback Initial focus targets Paris coordinates [lat, lng], Zoom Factor 12
    mapInstance = L.map('map-canvas').setView([48.8566, 2.3522], 12);

    // Pull Map Tiles cleanly from OpenStreetMap core CDN service channels
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors'
    }).addTo(mapInstance);

    // Populate sidebar registry layout feed lists instantly on startup
    renderMapDataFeed();
});

function renderMapDataFeed() {
    const sidebarContainer = document.getElementById('sidebar-locations-feed');
    sidebarContainer.innerHTML = '';

    // Clear active map tracking marker instances from view
    activeMarkers.forEach(marker => mapInstance.removeLayer(marker));
    activeMarkers = [];

    // Filter points based on category requirements
    const targetDataset = mockPoiDatabase.filter(poi => {
        return currentFilterType === 'all' || poi.type === currentFilterType;
    });

    targetDataset.forEach(poi => {
        // 1. Build and drop the marker pins onto the Leaflet map layer canvas
        const markerInstance = L.marker([poi.lat, poi.lng]).addTo(mapInstance);
        
        // Bind dynamic rich HTML popup bubbles when clicking on the pins
        markerInstance.bindPopup(`
            <div style="font-family:'Poppins',sans-serif; padding:0.25rem;">
                <h4 style="margin:0 0 0.25rem 0; color:var(--primary); font-size:1rem;">${poi.name}</h4>
                <p style="margin:0; font-size:0.8rem; color:#475569;">${poi.desc}</p>
                <span style="display:inline-block; margin-top:0.5rem; font-size:0.7rem; font-weight:600; text-transform:uppercase; color:var(--accent); background:#fff7ed; padding:2px 6px; border-radius:4px;">${poi.type}</span>
            </div>
        `);
        
        activeMarkers.push(markerInstance);

        // 2. Build matching listing item for the sidebar
        const listItem = document.createElement('div');
        listItem.className = 'location-item';
        listItem.innerHTML = `
            <h4>${poi.name}</h4>
            <p>${poi.desc}</p>
            <div style="display:flex; justify-content:space-between; margin-top:0.5rem; font-size:0.75rem;">
                <span style="color:var(--primary); font-weight:500; text-transform:capitalize;">📍 ${poi.type}</span>
                <span style="color:#94a3b8; text-transform:uppercase;">${poi.city}</span>
            </div>
        `;

        // Pan and zoom smooth translation animations when user selects items in sidebar list
        listItem.onclick = () => {
            mapInstance.flyTo([poi.lat, poi.lng], 15, { duration: 1.5 });
            markerInstance.openPopup();
        };

        sidebarContainer.appendChild(listItem);
    });
}

function filterMapLayers(category) {
    currentFilterType = category;

    // Toggle button style configurations class lists
    document.querySelectorAll('.map-control-btn').forEach(btn => btn.classList.remove('active'));
    event.currentTarget.classList.add('active');

    renderMapDataFeed();
}

function triggerMapSearch() {
    const searchString = document.getElementById('map-search').value.toLowerCase().trim();
    if (!searchString) return;

    // Search for a matching city across our dataset
    const matchedRecord = mockPoiDatabase.find(poi => poi.city === searchString || poi.name.toLowerCase().includes(searchString));

    if (matchedRecord) {
        // Reposition view camera to match coordinates of the discovered match location record
        mapInstance.flyTo([matchedRecord.lat, matchedRecord.lng], 13, { duration: 1.8 });
    } else {
        alert("Location data not loaded in mock database index. Try searching 'Paris' or 'Goa'.");
    }
}

function fetchUserGeolocate() {
    // Utilize native W3C Geolocation browser tracking capabilities securely
    if (!navigator.geolocation) {
        alert("Your web browser version profile blocks direct hardware device geolocation capabilities.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;

            mapInstance.flyTo([lat, lng], 14, { duration: 2 });

            // Drop a user position pin marker indicator
            const currentPositionMarker = L.circleMarker([lat, lng], {
                radius: 10,
                fillColor: '#2563EB',
                color: '#ffffff',
                weight: 3,
                opacity: 1,
                fillOpacity: 0.8
            }).addTo(mapInstance).bindPopup("<b>You are here</b><br>Your real-time geolocated coordinate matrix.").openPopup();
        },
        () => {
            alert("Unable to fetch location. Please check your browser's permission settings.");
        }
    );
}