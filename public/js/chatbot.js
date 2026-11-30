/**
 * TripPlanner 2.0 - AI Concierge Communication Controller
 * Path: js/chatbot.js
 */

const AI_TRAVEL_KNOWLEDGE_BASE = {
    goa: 'Goa Itinerary Guide: Split your stay between North Goa (Anjuna, Vagator sunset cafés & beaches) for Days 1–2 and Fontainhas Latin Quarter + Agonda coastal serenity in South Goa for Days 3–4. Scooters average $6–$9/day or book private airport transfers via Hotels & Flights.',
    dubai: 'Dubai Stays & Experiences: Stay near Downtown Dubai for walkable Burj Khalifa & Fountain views, or Dubai Marina for yacht cruises. Reserve desert dune safaris in late afternoon and pair your itinerary in the Planner under the Urban Luxury tier.',
    paris: 'Paris Daily Cost Breakdown: Expect around $115–$145/day for boutique budget stays + Navigo metro transit + café dining, or $260+/day for 4★ central arrondissements and museum skip-the-line passes. Add the Eiffel Tower and Louvre to Day 1 in AI Planner.',
    japan: 'Japan Culinary & Heritage Trail: Start mornings at Tokyo Tsukiji Outer Market, catch the Shinkansen to Kyoto for Fushimi Inari at sunrise and Nishiki Food Corridor at noon, then unwind around Gion tea houses. Remember TripPlanner supports zero-decimal JPY budgeting cleanly!',
    kyoto: 'Kyoto Highlight Blueprint: Pair Fushimi Inari (07:30) with Arashiyama bamboo paths and Gion evening strolls. Keep dining at ~$35–$60/day for ramen alleys and kaiseki tasters.',
    tokyo: 'Tokyo Transit & Food Tips: Stay near Shinjuku or Tokyo Station for direct Narita/Haneda Express connections, and reserve one evening for Shibuya Sky + Omoide Yokocho.',
    bali: 'Bali 5-Day Balance: Spend Days 1–2 in Ubud rice terraces and waterfalls (~$70/day comfort), then Days 3–5 in Seminyak or Uluwatu clifftop beaches.',
    agra: 'Agra Heritage Tip: Visit the Taj Mahal at sunrise gate opening before midday crowds, then explore Agra Fort and Mehtab Bagh sunset views across the Yamuna River.',
    budget: 'Smart Budget Tip: Open the Budget Ledger, select your trip currency, set category caps for Hotels, Flights, Food, Transport, and Activities, and log real receipts to trigger live remaining-balance alerts.',
    hello: 'Hello Traveler! Tell me which city or region you are planning next (e.g., Goa, Dubai, Paris, Japan, Bali, Agra) or ask for a daily budget breakdown.'
};

document.addEventListener('DOMContentLoaded', () => {
    if (window.TripUI) {
        window.TripUI.syncNavbarSession();
    }
});

function handleUserMessageSubmit(event) {
    event.preventDefault();

    const inputField = document.getElementById('chat-message-field');
    if (!inputField) return;

    const userRawText = inputField.value.trim();
    if (!userRawText) return;

    appendMessageBubble(userRawText, 'user-mode');
    inputField.value = '';

    const typingRow = appendTypingIndicator();
    setTimeout(() => {
        if (typingRow) typingRow.remove();
        processAiResponseLogic(userRawText);
    }, 380);
}

function appendTypingIndicator() {
    const streamContainer = document.getElementById('chat-stream-viewport');
    if (!streamContainer) return null;

    const rowWrapper = document.createElement('div');
    rowWrapper.className = 'message-row assistant-mode';

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.style.color = 'var(--text-light)';
    bubble.style.fontStyle = 'italic';
    bubble.textContent = 'Concierge is preparing a recommendation...';

    rowWrapper.appendChild(bubble);
    streamContainer.appendChild(rowWrapper);
    streamContainer.scrollTop = streamContainer.scrollHeight;
    return rowWrapper;
}

function appendMessageBubble(textContent, messageModeClass) {
    const streamContainer = document.getElementById('chat-stream-viewport');
    if (!streamContainer) return;

    const rowWrapper = document.createElement('div');
    rowWrapper.className = `message-row ${messageModeClass}`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.textContent = textContent;

    rowWrapper.appendChild(bubble);
    streamContainer.appendChild(rowWrapper);
    streamContainer.scrollTop = streamContainer.scrollHeight;
}

function processAiResponseLogic(rawUserString) {
    const structuralQueryClean = rawUserString.toLowerCase();
    let computedReplyText =
        'I can help plan city itineraries, hotel areas, or daily trip budgets. Try asking specifically about "Goa", "Dubai", "Paris", "Kyoto", "Tokyo", "Bali", "Agra", or "budget", or jump straight into AI Planner to save your trip!';

    for (const contextKeyword in AI_TRAVEL_KNOWLEDGE_BASE) {
        if (structuralQueryClean.includes(contextKeyword)) {
            computedReplyText = AI_TRAVEL_KNOWLEDGE_BASE[contextKeyword];
            break;
        }
    }

    appendMessageBubble(computedReplyText, 'assistant-mode');
}

function triggerSuggestedChat(titleLabel, absolutePromptQuery) {
    const textToShow = absolutePromptQuery || `Prompting: ${titleLabel}`;
    appendMessageBubble(textToShow, 'user-mode');

    const typingRow = appendTypingIndicator();
    setTimeout(() => {
        if (typingRow) typingRow.remove();
        processAiResponseLogic(`${titleLabel} ${absolutePromptQuery || ''}`);
    }, 350);
}
