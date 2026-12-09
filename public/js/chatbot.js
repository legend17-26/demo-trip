/**
 * TripPlanner 2.0 - Travel Assistant Page Controller
 * Path: js/chatbot.js
 *
 * Reuses the shared TripUI.resolveTravelAssistantReply conversation engine
 * so the dedicated chatbot.html page and the floating bottom-right Travel Assistant
 * widget maintain identical behavior, loading states, and error handling.
 */

let isChatRequestPending = false;

document.addEventListener('DOMContentLoaded', () => {
    if (window.TripUI) {
        window.TripUI.syncNavbarSession();
    }
});

async function handleUserMessageSubmit(event) {
    event.preventDefault();
    if (isChatRequestPending) return;

    const inputField = document.getElementById('chat-message-field');
    if (!inputField) return;

    const userRawText = inputField.value.trim();
    if (!userRawText) return;

    inputField.value = '';
    await sendAssistantQuery(userRawText);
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
    bubble.textContent = 'Checking travel guidance...';

    rowWrapper.appendChild(bubble);
    streamContainer.appendChild(rowWrapper);
    streamContainer.scrollTop = streamContainer.scrollHeight;
    return rowWrapper;
}

function appendMessageBubble(textContent, messageModeClass, links = [], isError = false) {
    const streamContainer = document.getElementById('chat-stream-viewport');
    if (!streamContainer) return;

    const rowWrapper = document.createElement('div');
    rowWrapper.className = `message-row ${messageModeClass}`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    if (isError) {
        bubble.style.background = '#FEF2F2';
        bubble.style.color = '#991B1B';
        bubble.style.borderColor = '#FECACA';
    }

    const p = document.createElement('div');
    p.textContent = textContent;
    bubble.appendChild(p);

    if (Array.isArray(links) && links.length > 0) {
        const linksRow = document.createElement('div');
        linksRow.className = 'tp-assistant-msg-links';
        links.forEach((item) => {
            const a = document.createElement('a');
            a.href = item.href;
            a.className = 'tp-assistant-msg-link';
            a.textContent = item.label;
            linksRow.appendChild(a);
        });
        bubble.appendChild(linksRow);
    }

    rowWrapper.appendChild(bubble);
    streamContainer.appendChild(rowWrapper);
    streamContainer.scrollTop = streamContainer.scrollHeight;
}

async function sendAssistantQuery(rawUserString) {
    const sendBtn = document.querySelector('#chat-input-form .btn-send-msg');
    isChatRequestPending = true;
    if (sendBtn) sendBtn.disabled = true;

    appendMessageBubble(rawUserString, 'user-mode');
    const typingRow = appendTypingIndicator();

    try {
        if (window.TripUI && typeof window.TripUI.resolveTravelAssistantReply === 'function') {
            const result = await window.TripUI.resolveTravelAssistantReply(rawUserString);
            if (typingRow) typingRow.remove();
            appendMessageBubble(result.text, 'assistant-mode', result.links || [], !result.ok);
        } else {
            if (typingRow) typingRow.remove();
            appendMessageBubble(
                'Travel Assistant service is unavailable. Please reload the page and try again.',
                'assistant-mode',
                [],
                true
            );
        }
    } catch {
        if (typingRow) typingRow.remove();
        appendMessageBubble(
            'Unable to process your travel request right now. Please try again.',
            'assistant-mode',
            [],
            true
        );
    } finally {
        isChatRequestPending = false;
        if (sendBtn) sendBtn.disabled = false;
    }
}

async function triggerSuggestedChat(titleLabel, absolutePromptQuery) {
    if (isChatRequestPending) return;
    const textToShow = absolutePromptQuery || titleLabel;
    await sendAssistantQuery(textToShow);
}
