/**
 * TripPlanner 2.0 - Booking Recommendations & Deals Controller
 * Path: js/recommendations.js
 */

const MARKETPLACE_DEALS_DATABASE = {
    hotels: [
        {
            id: 101,
            title: "Grand Resort & Botanical Gardens",
            location: "Goa, India",
            cityDest: "Goa, India",
            price: "$149",
            metric: "per night",
            rating: "★ 4.8 (210 reviews)",
            badge: "Save 20%",
            img: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80",
            perk: "Infinity Pool & Breakfast Included"
        },
        {
            id: 102,
            title: "The Urban Luxury Heights Lodge",
            location: "Downtown Dubai, UAE",
            cityDest: "Dubai, UAE",
            price: "$320",
            metric: "per night",
            rating: "★ 4.9 (480 reviews)",
            badge: "VIP Deal",
            img: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80",
            perk: "Skyline View Suites & Lounge"
        },
        {
            id: 103,
            title: "Hotel de L'Opéra Classical Suites",
            location: "Paris, France",
            cityDest: "Paris, France",
            price: "$215",
            metric: "per night",
            rating: "★ 4.7 (195 reviews)",
            badge: "Free Cancel",
            img: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=800&q=80",
            perk: "Complimentary French Breakfast"
        },
        {
            id: 104,
            title: "Kamo Riverside Ryokan Sanctuary",
            location: "Kyoto, Japan",
            cityDest: "Kyoto, Japan",
            price: "$245",
            metric: "per night",
            rating: "★ 4.9 (310 reviews)",
            badge: "Boutique Pick",
            img: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=800&q=80",
            perk: "Private Onsen Bath & Tea Welcome"
        }
    ],
    flights: [
        {
            id: 201,
            title: "IndiGo Coastal Express (Economy)",
            location: "Mumbai (BOM) → Goa (GOI)",
            cityDest: "Goa, India",
            price: "$85",
            metric: "one-way",
            rating: "1h 15m Direct Route",
            badge: "Flash Fare",
            img: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=800&q=80",
            perk: "25kg Check-In Baggage Included"
        },
        {
            id: 202,
            title: "Emirates Boeing 777 Carrier",
            location: "London (LHR) → Dubai (DXB)",
            cityDest: "Dubai, UAE",
            price: "$540",
            metric: "round-trip",
            rating: "6h 45m Direct Route",
            badge: "Member Rate",
            img: "https://images.unsplash.com/photo-1517479149777-5f3b1511d5ad?auto=format&fit=crop&w=800&q=80",
            perk: "In-Flight Wi-Fi & Gourmet Dining"
        },
        {
            id: 203,
            title: "Air France Transatlantic Dreamliner",
            location: "New York (JFK) → Paris (CDG)",
            cityDest: "Paris, France",
            price: "$680",
            metric: "round-trip",
            rating: "7h 20m Direct Route",
            badge: "Flex Seat",
            img: "https://images.unsplash.com/photo-1483450388369-9ed95738483c?auto=format&fit=crop&w=800&q=80",
            perk: "Complimentary Seat Selection"
        }
    ],
    packages: [
        {
            id: 301,
            title: "Golden Triangle Heritage Trail (5N/6D)",
            location: "Delhi · Agra · Jaipur, India",
            cityDest: "Agra, India",
            price: "$790",
            metric: "per person",
            rating: "★ 4.9 Guided Tour",
            badge: "Best Seller",
            img: "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=800&q=80",
            perk: "4★ Stays, Private Chauffeur & Guides"
        },
        {
            id: 302,
            title: "Mediterranean Gaudí & Amalfi Cruise",
            location: "Barcelona · Rome",
            cityDest: "Barcelona, Spain",
            price: "$1,490",
            metric: "per person",
            rating: "★ 4.8 Escorted",
            badge: "Summer Special",
            img: "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=800&q=80",
            perk: "Priority Museum Entry & Rail Pass"
        },
        {
            id: 303,
            title: "Bali Tropical Villas & Ubud Retreat",
            location: "Ubud · Seminyak, Indonesia",
            cityDest: "Bali, Indonesia",
            price: "$920",
            metric: "per person",
            rating: "★ 4.9 Curated",
            badge: "Honeymoon Pick",
            img: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80",
            perk: "Private Pool Villa & Airport Transfers"
        }
    ]
};

let activeChannelKey = 'hotels';

document.addEventListener('DOMContentLoaded', () => {
    if (window.TripUI) {
        window.TripUI.syncNavbarSession();
    }
    switchMarketplaceChannel('hotels');
});

function switchMarketplaceChannel(chosenChannelKey) {
    activeChannelKey = MARKETPLACE_DEALS_DATABASE[chosenChannelKey] ? chosenChannelKey : 'hotels';
    const tabs = ['hotels', 'flights', 'packages'];
    tabs.forEach((key) => {
        const btn = document.getElementById(`tab-${key}`);
        if (btn) btn.classList.toggle('active', key === activeChannelKey);
    });
    compileMarketplaceGridDisplay(activeChannelKey);
}

function filterCurrentChannel() {
    compileMarketplaceGridDisplay(activeChannelKey);
}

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
        img.src = dealItem.img;
        img.alt = dealItem.title;
        img.className = 'deal-img-frame';
        img.loading = 'lazy';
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
        actionBtn.textContent = 'Lock Deal';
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

function triggerMockBookingFulfillment(assetId, assetName, dealItem = null) {
    if (window.TripUI && typeof window.TripUI.openModal === 'function') {
        const dest = dealItem?.cityDest || '';
        window.TripUI.openModal({
            title: 'Deal Reserved in TripPlanner',
            bodyText: `Member rate locked for "${assetName}" (${dealItem ? `${dealItem.price} / ${dealItem.metric}` : `ID #${assetId}`}).`,
            bodyLines: [
                dealItem ? `Location / Route: ${dealItem.location}` : `Reference Code: #${assetId}`,
                dealItem ? `Included Benefit: ${dealItem.perk}` : 'Status: Active rate hold'
            ],
            primaryText: dest ? 'Add to Trip in Planner →' : 'Open Planner →',
            cancelText: 'Keep Browsing',
            onPrimary: () => {
                window.location.href = dest ? `planner.html?dest=${encodeURIComponent(dest)}` : 'planner.html';
            }
        });
        window.TripUI.showToast(`Locked offer: ${assetName}`, 'success');
    }
}
