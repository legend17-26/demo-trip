/**
 * TripPlanner 2.0 - Client Authentication & Security Controller
 * Path: js/auth.js
 *
 * All session tokens and credentials are encrypted and stored in HttpOnly cookies.
 * Passwords are NEVER written to localStorage.
 */

let isAuthSubmitting = false;

function getSafeAuthRedirect() {
    const urlParams = new URLSearchParams(window.location.search);
    const raw = urlParams.get('redirect');
    if (!raw || typeof raw !== 'string') return 'profile.html';
    const trimmed = raw.trim();
    if (
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('//') ||
        trimmed.toLowerCase().startsWith('javascript:') ||
        trimmed.toLowerCase().startsWith('data:')
    ) {
        return 'profile.html';
    }
    const cleaned = trimmed.replace(/^\/+/, '');
    if (!/^[a-zA-Z0-9_./?=&-]+$/.test(cleaned)) {
        return 'profile.html';
    }
    return cleaned || 'profile.html';
}

function togglePasswordVisibility(inputId, btnEl) {
    const input = document.getElementById(inputId);
    if (!input || !btnEl) return;
    if (input.type === 'password') {
        input.type = 'text';
        btnEl.textContent = 'Hide';
        btnEl.setAttribute('aria-label', 'Hide password');
    } else {
        input.type = 'password';
        btnEl.textContent = 'Show';
        btnEl.setAttribute('aria-label', 'Show password');
    }
}

function resetPasswordToggle(inputId, btnId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    if (input) {
        input.type = 'password';
        input.value = '';
    }
    if (btn) {
        btn.textContent = 'Show';
        btn.setAttribute('aria-label', 'Show password');
    }
}

function setFieldError(fieldId, message) {
    const errorEl = document.getElementById(`${fieldId}-error`);
    const shellEl = document.getElementById(`${fieldId}-shell`);
    if (errorEl) {
        errorEl.textContent = message;
        errorEl.style.display = 'block';
    }
    if (shellEl) {
        shellEl.classList.add('has-error');
    }
}

function clearFieldError(fieldId) {
    const errorEl = document.getElementById(`${fieldId}-error`);
    const shellEl = document.getElementById(`${fieldId}-shell`);
    if (errorEl) {
        errorEl.textContent = '';
        errorEl.style.display = 'none';
    }
    if (shellEl) {
        shellEl.classList.remove('has-error');
    }
}

function clearInlineErrors() {
    document.querySelectorAll('.field-error-msg').forEach((el) => {
        el.textContent = '';
        el.style.display = 'none';
    });
    document.querySelectorAll('.auth-input-shell.has-error').forEach((el) => {
        el.classList.remove('has-error');
    });
}

function showAuthFeedback(message, type = 'error') {
    const banner = document.getElementById('auth-feedback-banner');
    if (!banner) return;
    banner.className = `feedback-banner ${type}`;
    banner.textContent = message;
    banner.style.display = 'block';
}

function clearAuthFeedback() {
    const banner = document.getElementById('auth-feedback-banner');
    if (banner) {
        banner.style.display = 'none';
        banner.textContent = '';
        banner.className = 'feedback-banner';
    }
}

function setAuthViewMode(activeTargetMode) {
    const loginTabTrigger = document.getElementById('trigger-login');
    const signupTabTrigger = document.getElementById('trigger-signup');
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const formTitle = document.getElementById('auth-form-title');
    const formSubtitle = document.getElementById('auth-form-subtitle');

    clearAuthFeedback();
    clearInlineErrors();

    // Wipe password fields and reset password visibility toggles on switch
    resetPasswordToggle('login-password', 'toggle-login-password');
    resetPasswordToggle('signup-password', 'toggle-signup-password');
    resetPasswordToggle('signup-confirm-password', 'toggle-signup-confirm-password');

    const url = new URL(window.location.href);

    if (activeTargetMode === 'signup') {
        if (loginTabTrigger) {
            loginTabTrigger.classList.remove('is-active', 'active');
            loginTabTrigger.setAttribute('aria-selected', 'false');
        }
        if (signupTabTrigger) {
            signupTabTrigger.classList.add('is-active', 'active');
            signupTabTrigger.setAttribute('aria-selected', 'true');
        }
        if (loginForm) loginForm.style.display = 'none';
        if (signupForm) signupForm.style.display = 'flex';

        if (formTitle) formTitle.textContent = 'Create Your Account';
        if (formSubtitle) formSubtitle.textContent = 'Get started with your free personalized travel planning workspace.';

        url.searchParams.set('signup', 'true');
        window.history.replaceState({}, '', url.toString());

        const nameInput = document.getElementById('signup-name');
        if (nameInput) nameInput.focus();
    } else {
        if (loginTabTrigger) {
            loginTabTrigger.classList.add('is-active', 'active');
            loginTabTrigger.setAttribute('aria-selected', 'true');
        }
        if (signupTabTrigger) {
            signupTabTrigger.classList.remove('is-active', 'active');
            signupTabTrigger.setAttribute('aria-selected', 'false');
        }
        if (loginForm) loginForm.style.display = 'flex';
        if (signupForm) signupForm.style.display = 'none';

        if (formTitle) formTitle.textContent = 'Welcome Back!';
        if (formSubtitle) formSubtitle.textContent = 'Sign in to continue planning your journeys.';

        url.searchParams.delete('signup');
        window.history.replaceState({}, '', url.toString());

        const emailInput = document.getElementById('login-email');
        if (emailInput) emailInput.focus();
    }
}

async function executeUserLogin(event) {
    if (event) event.preventDefault();
    if (isAuthSubmitting) return;

    clearAuthFeedback();
    clearInlineErrors();

    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const submitBtn = document.getElementById('btn-login-submit');
    const submitText = document.getElementById('btn-login-text');

    const emailOrUsername = emailInput?.value.trim() || '';
    const password = passwordInput?.value || '';

    let hasValidationError = false;
    let firstInvalidInput = null;

    if (!emailOrUsername) {
        setFieldError('login-email', 'Please enter your username or email address.');
        hasValidationError = true;
        firstInvalidInput = emailInput;
    }

    if (!password) {
        setFieldError('login-password', 'Please enter your password.');
        hasValidationError = true;
        if (!firstInvalidInput) firstInvalidInput = passwordInput;
    }

    if (hasValidationError) {
        if (firstInvalidInput) firstInvalidInput.focus();
        return;
    }

    const originalBtnText = submitText ? submitText.textContent : (submitBtn ? submitBtn.textContent : 'Sign In');

    try {
        isAuthSubmitting = true;
        if (submitBtn) submitBtn.disabled = true;
        if (submitText) submitText.textContent = 'Verifying...';

        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ emailOrUsername, password })
        });

        const result = await response.json();

        if (!response.ok) {
            const errorMessage = result.error?.message || 'Incorrect username/email or password. Please try again.';
            showAuthFeedback(errorMessage, 'error');
            if (response.status === 401) {
                setFieldError('login-password', 'Incorrect credentials.');
            }
            return;
        }

        showAuthFeedback('Access granted! Redirecting to your travel workspace...', 'success');

        if (window.TripUI && typeof window.TripUI.clearAuthCache === 'function') {
            window.TripUI.clearAuthCache();
        }

        const redirectTarget = getSafeAuthRedirect();
        setTimeout(() => {
            window.location.href = redirectTarget;
        }, 400);
    } catch (err) {
        console.error('Login request error:', err);
        showAuthFeedback('Unable to connect to the authentication server. Please try again.', 'error');
    } finally {
        isAuthSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
        if (submitText) submitText.textContent = originalBtnText;
    }
}

async function executeUserRegistration(event) {
    if (event) event.preventDefault();
    if (isAuthSubmitting) return;

    clearAuthFeedback();
    clearInlineErrors();

    const nameInput = document.getElementById('signup-name');
    const usernameInput = document.getElementById('signup-username');
    const emailInput = document.getElementById('signup-email');
    const passwordInput = document.getElementById('signup-password');
    const confirmPasswordInput = document.getElementById('signup-confirm-password');
    const submitBtn = document.getElementById('btn-signup-submit');
    const submitText = document.getElementById('btn-signup-text');

    const name = nameInput?.value.trim() || '';
    const username = usernameInput?.value.trim() || '';
    const email = emailInput?.value.trim().toLowerCase() || '';
    const password = passwordInput?.value || '';
    const confirmPassword = confirmPasswordInput?.value || '';

    let hasValidationError = false;
    let firstInvalidInput = null;

    if (name.length < 2) {
        setFieldError('signup-name', 'Full name must be at least 2 characters.');
        hasValidationError = true;
        firstInvalidInput = nameInput;
    }

    if (username.length < 3 || !/^[a-zA-Z0-9_]+$/.test(username)) {
        setFieldError('signup-username', 'Username must be at least 3 alphanumeric characters (letters, numbers, underscores).');
        hasValidationError = true;
        if (!firstInvalidInput) firstInvalidInput = usernameInput;
    }

    if (!email || !email.includes('@') || !email.includes('.')) {
        setFieldError('signup-email', 'Please provide a valid email address.');
        hasValidationError = true;
        if (!firstInvalidInput) firstInvalidInput = emailInput;
    }

    if (password.length < 8) {
        setFieldError('signup-password', 'Password must be at least 8 characters long.');
        hasValidationError = true;
        if (!firstInvalidInput) firstInvalidInput = passwordInput;
    } else if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        setFieldError('signup-password', 'Password must contain uppercase, lowercase, and at least one numeric digit.');
        hasValidationError = true;
        if (!firstInvalidInput) firstInvalidInput = passwordInput;
    }

    if (confirmPassword !== password) {
        setFieldError('signup-confirm-password', 'Passwords do not match.');
        hasValidationError = true;
        if (!firstInvalidInput) firstInvalidInput = confirmPasswordInput;
    }

    if (hasValidationError) {
        if (firstInvalidInput) firstInvalidInput.focus();
        return;
    }

    const originalBtnText = submitText ? submitText.textContent : (submitBtn ? submitBtn.textContent : 'Create Account');

    try {
        isAuthSubmitting = true;
        if (submitBtn) submitBtn.disabled = true;
        if (submitText) submitText.textContent = 'Creating Account...';

        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ name, username, email, password, confirmPassword })
        });

        const result = await response.json();

        if (!response.ok) {
            const errorMessage = result.error?.message || 'Registration failed. Please check your information.';
            showAuthFeedback(errorMessage, 'error');

            if (result.error?.details && Array.isArray(result.error.details)) {
                result.error.details.forEach((item) => {
                    const fieldName = item.path?.[0] || item.path;
                    if (fieldName === 'name') setFieldError('signup-name', item.message);
                    if (fieldName === 'username') setFieldError('signup-username', item.message);
                    if (fieldName === 'email') setFieldError('signup-email', item.message);
                    if (fieldName === 'password') setFieldError('signup-password', item.message);
                    if (fieldName === 'confirmPassword') setFieldError('signup-confirm-password', item.message);
                });
            } else if (errorMessage.toLowerCase().includes('username')) {
                setFieldError('signup-username', errorMessage);
            } else if (errorMessage.toLowerCase().includes('email')) {
                setFieldError('signup-email', errorMessage);
            }
            return;
        }

        showAuthFeedback('Registration successful! Setting up your workspace...', 'success');

        if (window.TripUI && typeof window.TripUI.clearAuthCache === 'function') {
            window.TripUI.clearAuthCache();
        }

        const redirectTarget = getSafeAuthRedirect();
        setTimeout(() => {
            window.location.href = redirectTarget;
        }, 500);
    } catch (err) {
        console.error('Registration request error:', err);
        showAuthFeedback('Unable to connect to the authentication server. Please verify connectivity.', 'error');
    } finally {
        isAuthSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
        if (submitText) submitText.textContent = originalBtnText;
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    if (window.TripUI && typeof window.TripUI.initMobileNavbar === 'function') {
        window.TripUI.initMobileNavbar();
    }

    // Attach real-time input error-clearing listeners
    const inputIds = [
        'login-email',
        'login-password',
        'signup-name',
        'signup-username',
        'signup-email',
        'signup-password',
        'signup-confirm-password'
    ];

    inputIds.forEach((id) => {
        const inputEl = document.getElementById(id);
        if (inputEl) {
            inputEl.addEventListener('input', () => {
                clearFieldError(id);
                clearAuthFeedback();
            });
        }
    });

    try {
        const checkAuth = await fetch('/api/auth/me', {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include'
        });

        if (checkAuth.ok) {
            window.location.href = getSafeAuthRedirect();
            return;
        }
    } catch {
        // Offline or not logged in yet
    }

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('signup') === 'true') {
        setAuthViewMode('signup');
    } else {
        setAuthViewMode('login');
    }
});
