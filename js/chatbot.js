/**
 * TripPlanner - AI Concierge Communication Processing Module
 * Path: js/chatbot.js
 */

// Local contextual travel routing dictionary engine handling responsive mock replies
const AI_TRAVEL_KNOWLEDGE_BASE = {
    "goa": "🌴 *Goa Itinerary Guide Active:* For an unforgettable trip, explore north coastal hubs like Anjuna and Vagator for beach events, then escape to South Goa's Agonda for relaxed vibes. Renting a scooter ($5–$8/day) is the most effective local transit strategy!",
    "dubai": "🏨 *Dubai Luxury Lodging Index:* The premium lodging market in Downtown Dubai features spectacular assets. Top recommendations include The Palace Downtown for traditional Arabian luxury or the Armani Hotel located inside the Burj Khalifa itself.",
    "paris": "💵 *Paris Daily Cost Analysis:* A realistic daily microeconomic calculation sits around $110/day for budget exploration, or $260+/day for premium lodging, bistros, and museum priority passes. Pro-tip: Use the Metro system to save significantly!",
    "japan": "🍣 *Japan Culinary Mapping:* Do not leave without experiencing authentic Tokyo Tsukiji street food alleys for fresh sushi, Osaka Dotonbori lanes for savory Takoyaki, and Kyoto traditional houses for matcha tea ceremonies.",
    "hello": "👋 Hello there! I am ready to configure your next journey profile. Specify a destination country or ask for specific budget calculations!",
    "budget": "📈 *Budget Estimator Core:* I can track and evaluate your trip metrics. Let me know your destination city, intended stay duration, and comfort index tier (budget vs. luxury) to build a layout matrix!"
};

/**
 * Intercepts text form submittals printing customized dialogue elements onto view lanes
 */
function handleUserMessageSubmit(event) {
    event.preventDefault();
    
    const inputField = document.getElementById('chat-message-field');
    if (!inputField) return;

    const userRawText = inputField.value.trim();
    if (!userRawText) return;

    // 1. Process client input string printout lines directly
    appendMessageBubble(userRawText, 'user-mode');
    inputField.value = ''; // Clean field space immediately

    // 2. Queue up a slight realistic mechanical delay processing assistant reply
    setTimeout(() => {
        processAiResponseLogic(userRawText);
    }, 450);
}

/**
 * Appends standard text bubble items into the communication dashboard stream canvas
 * @param {String} textContent - Direct messaging text body payload
 * @param {String} messageModeClass - Visual theme modifier layout tag ('user-mode' or 'assistant-mode')
 */
function appendMessageBubble(textContent, messageModeClass) {
    const streamContainer = document.getElementById('chat-stream-viewport');
    if (!streamContainer) return;

    const rowWrapper = document.createElement('div');
    rowWrapper.className = `message-row ${messageModeClass}`;

    rowWrapper.innerHTML = `<div class="msg-bubble">${textContent}</div>`;
    streamContainer.appendChild(rowWrapper);

    // Ensure focus tracking automatically shifts following message cascades down baseline
    streamContainer.scrollTop = streamContainer.scrollHeight;
}

/**
 * Parses user input keywords to generate tailored assistant answers
 */
function processAiResponseLogic(rawUserString) {
    const structuralQueryClean = rawUserString.toLowerCase();
    let computedReplyText = "🤖 I am tracking your query configurations! Let me search our Global Travel database indices to find the exact details. Try asking specifically about 'Goa', 'Dubai', 'Paris', or 'Japan'!";

    // Simple vocabulary scanning loop finding matched records inside knowledge database
    for (const contextKeyword in AI_TRAVEL_KNOWLEDGE_BASE) {
        if (structuralQueryClean.includes(contextKeyword)) {
            computedReplyText = AI_TRAVEL_KNOWLEDGE_BASE[contextKeyword];
            break;
        }
    }

    appendMessageBubble(computedReplyText, 'assistant-mode');
}

/**
 * Callback hook triggered instantly when user clicks any of the sidebar card components
 */
function triggerSuggestedChat(titleLabel, absolutePromptQuery) {
    console.log(`Suggested card triggered query link sequence: [${titleLabel}]`);
    
    // Print the user's card selection as their input bubble lines
    appendMessageBubble(`Prompting: ${titleLabel}`, 'user-mode');
    
    // Fire off corresponding comprehensive detail answers down viewport lanes
    setTimeout(() => {
        processAiResponseLogic(titleLabel);
    }, 400);
}
