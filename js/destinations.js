/**
 * Global Destination Directory Module
 * Path: js/destinations.js
 */

// Comprehensive worldwide seed data grouped by macro-region
const WORLD_DESTINATIONS = {
    "Americas": [
        { name: "New York City, USA", code: "NYC", popular: true },
        { name: "Los Angeles, USA", code: "LAX", popular: false },
        { name: "Toronto, Canada", code: "YYZ", popular: true },
        { name: "Mexico City, Mexico", code: "MEX", popular: false },
        { name: "Rio de Janeiro, Brazil", code: "GIG", popular: true },
        { name: "Buenos Aires, Argentina", code: "EZE", popular: false },
        { name: "Lima, Peru", code: "LIM", popular: false },
        { name: "Vancouver, Canada", code: "YVR", popular: false }
    ],
    "Europe": [
        { name: "London, United Kingdom", code: "LON", popular: true },
        { name: "Paris, France", code: "CDG", popular: true },
        { name: "Rome, Italy", code: "FCO", popular: true },
        { name: "Barcelona, Spain", code: "BCN", popular: true },
        { name: "Amsterdam, Netherlands", code: "AMS", popular: true },
        { name: "Berlin, Germany", code: "BER", popular: false },
        { name: "Reykjavik, Iceland", code: "KEF", popular: false },
        { name: "Athens, Greece", code: "ATH", popular: false }
    ],
    "Asia-Pacific": [
        { name: "Tokyo, Japan", code: "HND", popular: true },
        { name: "Singapore, Singapore", code: "SIN", popular: true },
        { name: "Bangkok, Thailand", code: "BKK", popular: true },
        { name: "Sydney, Australia", code: "SYD", popular: true },
        { name: "Mumbai, India", code: "BOM", popular: false },
        { name: "Seoul, South Korea", code: "ICN", popular: false },
        { name: "Bali, Indonesia", code: "DPS", popular: true },
        { name: "Auckland, New Zealand", code: "AKL", popular: false }
    ],
    "Africa": [
        { name: "Cairo, Egypt", code: "CAI", popular: true },
        { name: "Cape Town, South Africa", code: "CPT", popular: true },
        { name: "Marrakech, Morocco", code: "RAK", popular: true },
        { name: "Nairobi, Kenya", code: "NBO", popular: false },
        { name: "Johannesburg, South Africa", code: "JNB", popular: false },
        { name: "Zanzibar, Tanzania", code: "ZNZ", popular: false }
    ],
    "Middle East": [
        { name: "Dubai, United Arab Emirates", code: "DXB", popular: true },
        { name: "Istanbul, Turkey", code: "IST", popular: true },
        { name: "Doha, Qatar", code: "DOH", popular: false },
        { name: "Riyadh, Saudi Arabia", code: "RUH", popular: false },
        { name: "Muscat, Oman", code: "MCT", popular: false }
    ]
};

document.addEventListener('DOMContentLoaded', () => {
    initializeSearchAutocomplete();
    renderRegionalTabs();
    renderFilteredDestinations('all');
});

/**
 * Instantiates the dynamic search input autocomplete logic flow
 */
function initializeSearchAutocomplete() {
    const searchInput = document.getElementById('destination-search-bar');
    const suggestionBox = document.getElementById('search-autocomplete-box');
    
    if (!searchInput || !suggestionBox) return;

    // Flatten dictionary array tree into structural single list search matrix
    const flatDestinations = [];
    Object.keys(WORLD_DESTINATIONS).forEach(region => {
        WORLD_DESTINATIONS[region].forEach(dest => {
            flatDestinations.push({ ...dest, region: region });
        });
    });

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        suggestionBox.innerHTML = '';

        if (!query) {
            suggestionBox.style.display = 'none';
            return;
        }

        // Search match strategy pattern filters
        const matches = flatDestinations.filter(item => 
            item.name.toLowerCase().includes(query) || 
            item.code.toLowerCase().includes(query)
        );

        if (matches.length === 0) {
            suggestionBox.innerHTML = `<div style="padding: 10px; color: #64748b; font-size: 0.9rem;">No global matches found</div>`;
            suggestionBox.style.display = 'block';
            return;
        }

        matches.forEach(match => {
            const rowItem = document.createElement('div');
            rowItem.style.padding = '10px 15px';
            rowItem.style.cursor = 'pointer';
            rowItem.style.fontSize = '0.9rem';
            rowItem.style.borderBottom = '1px solid #f1f5f9';
            rowItem.className = 'autocomplete-row';
            rowItem.innerHTML = `🌟 <b>${match.name}</b> <span style="color:var(--primary); font-size:0.8rem; float:right;">${match.code}</span>`;
            
            rowItem.addEventListener('click', () => {
                searchInput.value = match.name;
                suggestionBox.style.display = 'none';
                handleDestinationSelection(match.name, match.code);
            });
            suggestionBox.appendChild(rowItem);
        });

        suggestionBox.style.display = 'block';
    });

    // Close options panel if user clicks away 
    document.addEventListener('click', (e) => {
        if (e.target !== searchInput && e.target !== suggestionBox) {
            suggestionBox.style.display = 'none';
        }
    });
}

/**
 * Builds the structural regional filter tab line controls 
 */
function renderRegionalTabs() {
    const tabContainer = document.getElementById('region-tabs-row');
    if (!tabContainer) return;

    tabContainer.innerHTML = `<button class="tab-btn active" onclick="switchFilterTab(this, 'all')">🌎 All Regions</button>`;
    
    Object.keys(WORLD_DESTINATIONS).forEach(region => {
        const button = document.createElement('button');
        button.className = 'tab-btn';
        button.textContent = region;
        button.onclick = (e) => switchFilterTab(e.target, region);
        tabContainer.appendChild(button);
    });
}

/**
 * Visual Tab state toggle runner switching active filter scopes
 */
function switchFilterTab(element, scope) {
    document.querySelectorAll('.region-tabs-row .tab-btn').forEach(btn => btn.classList.remove('active'));
    element.classList.add('active');
    renderFilteredDestinations(scope);
}

/**
 * Draws the targeted selection cards inside the visual content layout container
 */
function renderFilteredDestinations(scope) {
    const displayGrid = document.getElementById('destinations-cards-grid');
    if (!displayGrid) return;

    displayGrid.innerHTML = '';

    Object.keys(WORLD_DESTINATIONS).forEach(region => {
        if (scope !== 'all' && scope !== region) return;

        WORLD_DESTINATIONS[region].forEach(dest => {
            const card = document.createElement('div');
            card.className = 'destination-card';
            card.style.cssText = `
                background: white; border: 1px solid #e2e8f0; border-radius: 12px;
                padding: 1.5rem; box-shadow: var(--shadow-sm); cursor: pointer;
                transition: transform 0.2s ease, border-color 0.2s ease; position: relative;
            `;

            if (dest.popular) {
                card.innerHTML += `<span style="position:absolute; top:10px; right:10px; background:#fef3c7; color:#d97706; font-size:0.7rem; font-weight:700; padding:2px 6px; border-radius:4px;">🔥 POPULAR</span>`;
            }

            card.innerHTML += `
                <div style="font-size: 1.5rem; margin-bottom: 0.5rem;">📍</div>
                <h4 style="font-size: 1rem; color: var(--text-dark); margin-bottom: 0.25rem;">${dest.name}</h4>
                <p style="font-size: 0.8rem; color: #64748b;">Airport Hub Code: <b>${dest.code}</b></p>
                <span style="display:inline-block; margin-top: 1rem; font-size:0.8rem; color: var(--primary); font-weight:600;">Select Hub →</span>
            `;

            // Hover animations applied through runtime logic overrides
            card.addEventListener('mouseenter', () => { card.style.transform = 'translateY(-3px)'; card.style.borderColor = 'var(--primary)'; });
            card.addEventListener('mouseleave', () => { card.style.transform = 'none'; card.style.borderColor = '#e2e8f0'; });
            
            card.addEventListener('click', () => handleDestinationSelection(dest.name, dest.code));

            displayGrid.appendChild(card);
        });
    });
}

/**
 * Intercept pipeline method fired when a specific geographic target is confirmed
 */
function handleDestinationSelection(name, code) {
    console.log(`Global selection updated targeting destination: ${name} [${code}]`);
    
    // Auto-populates planner input slots if present on page canvas view assemblies
    const destinationFormInput = document.getElementById('planner-destination');
    if (destinationFormInput) {
        destinationFormInput.value = name;
        destinationFormInput.scrollIntoView({ behavior: 'smooth' });
    } else {
        // Fallback context: route user dynamically over into your structural AI Planner module view 
        window.location.href = `planner.html?dest=${encodeURIComponent(name)}`;
    }
}