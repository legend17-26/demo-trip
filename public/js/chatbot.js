/**
 * TripPlanner 2.0 - Travel Assistant Page Controller
 * Path: js/chatbot.js
 *
 * Reuses the shared TripUI.resolveTravelAssistantReply (server-side Gemini /api/chat)
 * engine so the dedicated chatbot.html page and the floating bottom-right Travel Assistant
 * widget maintain identical multi-turn context, loading states, error handling, and retry.
 */

let isChatRequestPending = false;
const MAX_CHAT_HISTORY_ENTRIES = 10;
const MAX_CHAT_INPUT_CHARS = 1000;
const chatConversationHistory = [];

function showChatInputHint(message) {
    const hint = document.getElementById('chat-input-feedback');
    if (!hint) return;
    hint.textContent = message;
    hint.classList.add('is-visible');
}

function clearChatInputHint() {
    const hint = document.getElementById('chat-input-feedback');
    if (!hint) return;
    hint.textContent = '';
    hint.classList.remove('is-visible');
}

function autoResizeChatField(field) {
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${Math.min(140, Math.max(48, field.scrollHeight))}px`;
}

document.addEventListener('DOMContentLoaded', async () => {
    if (window.TripUI) {
        window.TripUI.syncNavbarSession();
    }
    const inputField = document.getElementById('chat-message-field');
    const chatForm = document.getElementById('chat-input-form');
    if (inputField) {
        inputField.addEventListener('input', () => {
            clearChatInputHint();
            autoResizeChatField(inputField);
        });
        inputField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                e.preventDefault();
                if (chatForm && typeof chatForm.requestSubmit === 'function') {
                    chatForm.requestSubmit();
                } else {
                    handleUserMessageSubmit({ preventDefault() {} });
                }
            }
        });
    }

    if (window.TripUI && typeof window.TripUI.loadTravelAssistantHistory === 'function') {
        const loaded = await window.TripUI.loadTravelAssistantHistory();
        if (Array.isArray(loaded.messages) && loaded.messages.length > 0 && chatConversationHistory.length === 0) {
            loaded.messages.forEach((m) => {
                chatConversationHistory.push({ role: m.role, content: m.content });
                appendMessageBubble(m.content, m.role === 'user' ? 'user-mode' : 'assistant-mode');
            });
        }
        if (loaded.sessionExpired) {
            showChatInputHint('Your sign-in session expired. You can keep chatting, or sign in again to save history.');
        }
    }
});

async function handleUserMessageSubmit(event) {
    event.preventDefault();
    if (isChatRequestPending) return;

    const inputField = document.getElementById('chat-message-field');
    if (!inputField) return;

    const userRawText = inputField.value.trim();
    if (!userRawText) {
        showChatInputHint('Please enter a travel question before sending.');
        inputField.focus();
        return;
    }

    if (userRawText.length > MAX_CHAT_INPUT_CHARS) {
        showChatInputHint(`Please keep your message under ${MAX_CHAT_INPUT_CHARS} characters.`);
        inputField.focus();
        return;
    }

    clearChatInputHint();
    inputField.value = '';
    autoResizeChatField(inputField);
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
    bubble.textContent = 'Thinking...';

    rowWrapper.appendChild(bubble);
    streamContainer.appendChild(rowWrapper);
    streamContainer.scrollTop = streamContainer.scrollHeight;
    return rowWrapper;
}

function appendMessageBubble(textContent, messageModeClass, links = [], isError = false, retryPrompt = null) {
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

    if (isError && retryPrompt) {
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'tp-assistant-retry-btn';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', () => {
            if (isChatRequestPending) return;
            rowWrapper.remove();
            sendAssistantQuery(retryPrompt, { isRetry: true });
        });
        bubble.appendChild(retryBtn);
    }

    rowWrapper.appendChild(bubble);
    streamContainer.appendChild(rowWrapper);
    streamContainer.scrollTop = streamContainer.scrollHeight;
}

async function sendAssistantQuery(rawUserString, options = {}) {
    const cleanPrompt = String(rawUserString || '').trim();
    if (!cleanPrompt || isChatRequestPending) return;

    const sendBtn = document.querySelector('#chat-input-form .btn-send-msg');
    const inputField = document.getElementById('chat-message-field');
    clearChatInputHint();
    isChatRequestPending = true;
    if (sendBtn) sendBtn.disabled = true;
    if (inputField) inputField.disabled = true;

    if (!options.isRetry) {
        appendMessageBubble(cleanPrompt, 'user-mode');
    }
    const typingRow = appendTypingIndicator();

    try {
        if (window.TripUI && typeof window.TripUI.resolveTravelAssistantReply === 'function') {
            const result = await window.TripUI.resolveTravelAssistantReply(cleanPrompt, chatConversationHistory);
            if (typingRow) typingRow.remove();
            if (result.ok) {
                chatConversationHistory.push({ role: 'user', content: cleanPrompt });
                chatConversationHistory.push({ role: 'assistant', content: result.text });
                if (chatConversationHistory.length > MAX_CHAT_HISTORY_ENTRIES) {
                    chatConversationHistory.splice(0, chatConversationHistory.length - MAX_CHAT_HISTORY_ENTRIES);
                }
                window.TripUI?.writeSessionChatHistory?.(chatConversationHistory);
                appendMessageBubble(result.text, 'assistant-mode', result.links || [], false);
                if (result.sessionExpired) {
                    showChatInputHint('Your sign-in session expired. Sign in again to save chat history to your account.');
                }
            } else {
                appendMessageBubble(
                    result.text,
                    'assistant-mode',
                    result.links || [],
                    true,
                    result.retryable !== false ? cleanPrompt : null
                );
            }
        } else {
            if (typingRow) typingRow.remove();
            appendMessageBubble(
                'Travel Assistant service is unavailable. Please reload the page and try again.',
                'assistant-mode',
                [],
                true,
                cleanPrompt
            );
        }
    } catch {
        if (typingRow) typingRow.remove();
        appendMessageBubble(
            'Unable to process your travel request right now. Please try again.',
            'assistant-mode',
            [],
            true,
            cleanPrompt
        );
    } finally {
        isChatRequestPending = false;
        if (sendBtn) sendBtn.disabled = false;
        if (inputField) {
            inputField.disabled = false;
            inputField.focus();
        }
    }
}

async function triggerSuggestedChat(titleLabel, absolutePromptQuery) {
    if (isChatRequestPending) return;
    const textToShow = absolutePromptQuery || titleLabel;
    await sendAssistantQuery(textToShow);
}
