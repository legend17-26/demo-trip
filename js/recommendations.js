/**
 * TripPlanner - Booking Recommendations Database Module
 * Path: js/recommendations.js
 */

// Global mock database structures representing verified marketplace assets
const MARKETPLACE_DEALS_DATABASE = {
    hotels: [
        {
            id: 101,
            title: "Grand Resort & Botanical Gardens",
            location: "Goa, India",
            price: "$149",
            metric: "per night",
            rating: "⭐ 4.8 (210 reviews)",
            img: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=500&q=80",
            perk: "Free Infinity Pool Access"
        },
        {
            id: 102,
            title: "The Urban Luxury Heights Lodge",
            location: "Downtown Dubai, UAE",
            price: "$320",
            metric: "per night",
            rating: "⭐ 4.9 (480 reviews)",
            img: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=500&q=80",
            perk: "Burj View Suites Included"
        },
        {
            id: 103,
            title: "Hotel de L'Opéra Classical Suites",
            location: "Paris, France",
            price: "$215",
            metric: "per night",
            rating: "⭐ 4.7 (195 reviews)",
            img: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=500&q=80",
            perk: "Complimentary French Breakfast"
        }
    ],
    flights: [
        {
            id: 201,
            title: "Air India Regional Express (Economy)",
            location: "Mumbai (BOM) ➔ Goa (GOI)",
            price: "$85",
            metric: "one-way",
            rating: "⏱️ 1h 15m Direct Route",
            img: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=500&q=80",
            perk: "25kg Check-In Baggage Included"
        },
        {
            id: 202,
            title: "Emirates Premium Carrier Liner",
            location: "London (LHR) ➔ Dubai (DXB)",
            price: "$540",
            metric: "round-trip",
            rating: "⏱️ 6h 45m Direct Route",
            img: "https://images.unsplash.com/photo-1517479149777-5f3b1511d5ad?auto=format&fit=crop&w=500&q=80",
            perk: "In-Flight Wi-Fi + Gourmet Dining"
        },
        {
            id: 203,
            title: "Air France Transatlantic Airways",
            location: "New York (JFK) ➔ Paris (CDG)",
            price: "$680",
            metric: "round-trip",
            rating: "⏱️ 7h 20m Direct Route",
            img: "https://images.unsplash.com/photo-1483450388369-9ed95738483c?auto=format&fit=crop&w=500&q=80",
            perk: "Free Seat Selection Active"
        }
    ]
};

// Application Boot Lifecycle Initializer Anchor Hook
document.addEventListener('DOMContentLoaded', () => {
    // Initial display generation defaults straight over onto the hotels data deck
    switchMarketplaceChannel('hotels');
});

/**
 * Manages active channel structural toggle operations across the document viewport
 * @param {String} chosenChannelKey - Value must equal either 'hotels' or 'flights'
 */
function switchMarketplaceChannel(chosenChannelKey) {
    const hotelTabBtn = document.getElementById('tab-hotels');
    const flightTabBtn = document.getElementById('tab-flights');
    
    if (!hotelTabBtn || !flightTabBtn) return;

    // 1. Reset dynamic styling configuration classes across control nodes
    if (chosenChannelKey === 'hotels') {
        hotelTabBtn.classList.add('active');
        flightTabBtn.classList.remove('active');
    } else {
        flightTabBtn.classList.add('active');
        hotelTabBtn.classList.remove('active');
    }

    // 2. Clear canvas space and stream targeted content array records inside viewport
    compileMarketplaceGridDisplay(chosenChannelKey);
}

/**
 * Runs structural layout builder processing across targeted active data array records
 */
function compileMarketplaceGridDisplay(typeKey) {
    const viewContainer = document.getElementById('marketplace-cards-viewport');
    if (!viewContainer) return;

    viewContainer.innerHTML = '';
    const selectedDataset = MARKETPLACE_DEALS_DATABASE[typeKey];

    selectedDataset.forEach(dealItem => {
        const cardNode = document.createElement('article');
        cardNode.className = 'deal-card';

        // Direct programmatic building matching structure template strings cleanly
        cardNode.innerHTML = `
            <img src="${dealItem.img}" alt="${dealItem.title}" class="deal-img-frame">
            <div class="deal-body">
                <div class="deal-meta-row">
                    <span style="color: var(--primary); font-weight: 700; font-size: 0.8rem; text-transform: uppercase; background: rgba(37,99,235,0.06); padding: 2px 8px; border-radius: 4px;">📍 ${dealItem.location}</span>
                    <span style="color: #64748b; font-size: 0.8rem;">${dealItem.rating}</span>
                </div>
                
                <h3 style="font-size: 1.1rem; color: var(--text-dark); font-weight: 600; margin-top: 0.25rem;">${dealItem.title}</h3>
                <p style="font-size: 0.85rem; color: #16a34a; font-weight: 500; background: #f0fdf4; padding: 4px 8px; border-radius: 6px; align-self: flex-start;">🎁 ${dealItem.perk}</p>
                
                <div style="flex: 1;"></div> <!-- Spacer pushing price blocks uniformly down to row baseline levels -->
                
                <div style="display: flex; justify-content: space-between; align-items: baseline; margin-top: 1rem; border-top: 1px solid #f1f5f9; padding-top: 0.75rem;">
                    <div>
                        <span class="deal-price-tag">${dealItem.price}</span>
                        <span style="font-size: 0.8rem; color: #64748b;"> / ${dealItem.metric}</span>
                    </div>
                    <button class="btn-booking-action" onclick="triggerMockBookingFulfillment(${dealItem.id}, '${dealItem.title}')">Lock Deal</button>
                </div>
            </div>
        `;

        viewContainer.appendChild(cardNode);
    });
}

/**
 * Standard checkout interaction callback hook tracking deal reservations
 */
function triggerMockBookingFulfillment(assetId, assetName) {
    alert(`🎉 Excellent Selection!\n\nAsset ID Registered: [${assetId}]\nTarget Title: "${assetName}"\n\nYour configuration profile has locked this market discount index safely.`);
}