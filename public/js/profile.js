/**
 * TripPlanner 2.0 - User Profile & Trips Dashboard Module
 * Path: js/profile.js
 */

let isSavingProfile = false;
let currentProfileCurrency = 'USD';

document.addEventListener('DOMContentLoaded', () => {
    if (window.TripUI) {
        window.TripUI.initMobileNavbar();
    }
    loadUserProfileData();
});

async function loadUserProfileData() {
    try {
        const authRes = await fetch('/api/auth/me', {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include'
        });

        if (!authRes.ok) {
            window.location.href = 'login.html?redirect=profile.html';
            return;
        }

        const [profilePayload, tripsPayload] = await Promise.all([
            window.TripUI.apiFetch('/api/profile'),
            window.TripUI.apiFetch('/api/trips?sortBy=createdAt&order=desc')
        ]);

        const user = profilePayload.data?.user;
        const profile = profilePayload.data?.profile;
        const stats = profilePayload.data?.stats;
        const trips = tripsPayload.data?.trips || [];

        if (!user) {
            window.location.href = 'login.html?redirect=profile.html';
            return;
        }

        currentProfileCurrency = profile?.preferredCurrency || 'USD';

        const nameInput = document.getElementById('profile-name');
        const usernameInput = document.getElementById('profile-username');
        const emailInput = document.getElementById('profile-email');
        const paceInput = document.getElementById('profile-pace');
        const currencyInput = document.getElementById('profile-currency');
        const styleInput = document.getElementById('profile-style');
        const avatarSelect = document.getElementById('profile-avatar-select');

        if (nameInput) nameInput.value = user.fullName || '';
        if (usernameInput) usernameInput.value = user.username || '';
        if (emailInput) emailInput.value = user.email || '';
        if (paceInput && profile?.travelPreference) paceInput.value = profile.travelPreference;
        if (currencyInput && profile?.preferredCurrency) currencyInput.value = profile.preferredCurrency;
        if (styleInput && profile?.preferredTravelStyle) styleInput.value = profile.preferredTravelStyle;
        if (avatarSelect && profile?.profileImage) avatarSelect.value = profile.profileImage;

        updateVisualProfileElements(user.fullName, user.username, profile?.profileImage);
        updateProfileStats(stats, currentProfileCurrency);
        renderProfileTripsList(trips);
    } catch (err) {
        if (err && err.status === 401) {
            window.location.href = 'login.html?redirect=profile.html';
            return;
        }
        console.error('Failed to load user profile:', err);
        window.TripUI?.showBanner(
            'profile-feedback-banner',
            err.message || 'Unable to load profile data from the server.',
            'error'
        );
    }
}

function updateProfileStats(stats, currency) {
    if (!stats) return;
    const tripsStat = document.getElementById('stat-trips');
    const budgetStat = document.getElementById('stat-budget');
    const countriesStat = document.getElementById('stat-countries');

    if (tripsStat) tripsStat.textContent = String(stats.savedTripsCount ?? 0);
    if (budgetStat) {
        budgetStat.textContent = window.TripUI
            ? window.TripUI.formatMoney(stats.totalBudgetTracked ?? 0, currency)
            : `$${Number(stats.totalBudgetTracked ?? 0).toLocaleString()}`;
    }
    if (countriesStat) countriesStat.textContent = String(stats.countriesVisitedCount ?? 0);
}

async function saveProfileChanges(event) {
    event.preventDefault();
    if (isSavingProfile) return;

    window.TripUI.clearBanner('profile-feedback-banner');

    const fullName = document.getElementById('profile-name')?.value.trim() || '';
    const username = document.getElementById('profile-username')?.value.trim().replace(/^@/, '') || '';
    const travelPreference = document.getElementById('profile-pace')?.value || 'moderate';
    const preferredCurrency = document.getElementById('profile-currency')?.value || 'USD';
    const preferredTravelStyle = document.getElementById('profile-style')?.value || 'balanced';
    const profileImage = document.getElementById('profile-avatar-select')?.value || '✈️';

    if (fullName.length < 2) {
        window.TripUI.showBanner('profile-feedback-banner', 'Full name must be at least 2 characters.', 'error');
        return;
    }

    if (username.length < 3 || !/^[a-zA-Z0-9_]+$/.test(username)) {
        window.TripUI.showBanner(
            'profile-feedback-banner',
            'Username must be 3–30 characters using letters, numbers, and underscores only.',
            'error'
        );
        return;
    }

    const submitBtn = document.getElementById('btn-save-profile');
    const originalBtnText = submitBtn ? submitBtn.textContent : 'Save Preferences';

    try {
        isSavingProfile = true;
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Saving...';
        }

        const result = await window.TripUI.apiFetch('/api/profile', {
            method: 'PUT',
            body: JSON.stringify({
                fullName,
                username,
                travelPreference,
                preferredCurrency,
                preferredTravelStyle,
                profileImage
            })
        });

        const updatedUser = result.data?.user;
        const updatedProfile = result.data?.profile;
        currentProfileCurrency = updatedProfile?.preferredCurrency || preferredCurrency;

        updateVisualProfileElements(
            updatedUser?.fullName || fullName,
            updatedUser?.username || username,
            updatedProfile?.profileImage || profileImage
        );

        window.TripUI.showBanner(
            'profile-feedback-banner',
            'Profile preferences saved successfully.',
            'success'
        );
    } catch (err) {
        if (err && err.status === 401) {
            window.location.href = 'login.html?redirect=profile.html';
            return;
        }
        window.TripUI.showBanner(
            'profile-feedback-banner',
            err.message || 'Failed to update profile preferences.',
            'error'
        );
    } finally {
        isSavingProfile = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalBtnText;
        }
    }
}

function renderProfileTripsList(trips) {
    const container = document.getElementById('profile-trips-list');
    if (!container) return;

    container.innerHTML = '';

    if (!trips || trips.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'tp-empty-state';

        const p1 = document.createElement('p');
        p1.style.cssText = 'font-weight:700; color:var(--tp-navy); margin-bottom:0.35rem;';
        p1.textContent = 'No trips planned yet';

        const p2 = document.createElement('p');
        p2.style.cssText = 'font-size:0.86rem; margin-bottom:1rem;';
        p2.textContent = 'Create your first trip in the Planner to track days, activities, and budgets.';

        const cta = document.createElement('a');
        cta.href = 'planner.html';
        cta.className = 'tp-btn-sm tp-btn-primary';
        cta.textContent = 'Create Your First Trip';

        empty.appendChild(p1);
        empty.appendChild(p2);
        empty.appendChild(cta);
        container.appendChild(empty);
        return;
    }

    trips.forEach((trip) => {
        const card = document.createElement('article');
        card.className = 'trip-summary-card';

        const thumb = document.createElement('img');
        thumb.className = 'trip-summary-thumb';
        thumb.alt = trip.destination;
        thumb.loading = 'lazy';
        thumb.decoding = 'async';
        thumb.referrerPolicy = 'no-referrer';
        thumb.onerror = () => {
            if (window.TripUI?.createSafeImageFallbackNode) {
                const ph = window.TripUI.createSafeImageFallbackNode(trip.destination || 'Trip');
                ph.className = 'trip-summary-thumb tp-img-fallback-box';
                ph.style.minHeight = '0';
                ph.style.padding = '0.35rem';
                ph.style.fontSize = '0.72rem';
                thumb.replaceWith(ph);
            }
        };
        thumb.src = window.TripUI ? window.TripUI.getDestinationPhoto(trip.destination) : '';

        const left = document.createElement('div');

        const titleRow = document.createElement('div');
        titleRow.style.cssText = 'display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;';

        const title = document.createElement('h3');
        title.style.cssText = 'font-size:1.05rem; color:var(--tp-navy); margin:0;';
        title.textContent = trip.tripName;

        const badge = document.createElement('span');
        const statusKey = (trip.status || 'ACTIVE').toLowerCase();
        badge.className = `tp-badge tp-badge-${statusKey}`;
        badge.textContent = trip.status || 'ACTIVE';

        titleRow.appendChild(title);
        titleRow.appendChild(badge);

        const meta = document.createElement('div');
        meta.className = 'trip-summary-meta';

        const destSpan = document.createElement('span');
        destSpan.textContent = `${trip.destination}, ${trip.country}`;
        meta.appendChild(destSpan);

        const daysSpan = document.createElement('span');
        daysSpan.textContent = `• ${trip.numberOfDays} ${trip.numberOfDays === 1 ? 'Day' : 'Days'}`;
        meta.appendChild(daysSpan);

        if (trip.startDate) {
            const dateSpan = document.createElement('span');
            const startLabel = window.TripUI.formatDate(trip.startDate);
            const endLabel = trip.endDate ? ` – ${window.TripUI.formatDate(trip.endDate)}` : '';
            dateSpan.textContent = `• ${startLabel}${endLabel}`;
            meta.appendChild(dateSpan);
        }

        const travellersSpan = document.createElement('span');
        travellersSpan.textContent = `• ${trip.numberOfTravellers} (${trip.travelType})`;
        meta.appendChild(travellersSpan);

        const budgetSpan = document.createElement('span');
        budgetSpan.textContent = `• ${window.TripUI.formatMoney(trip.estimatedBudget, trip.currency)}`;
        meta.appendChild(budgetSpan);

        left.appendChild(titleRow);
        left.appendChild(meta);

        const actions = document.createElement('div');
        actions.className = 'trip-summary-actions';

        const plannerLink = document.createElement('a');
        plannerLink.href = `planner.html?tripId=${encodeURIComponent(trip.id)}`;
        plannerLink.className = 'tp-btn-sm tp-btn-primary';
        plannerLink.textContent = 'Open Planner';

        const budgetLink = document.createElement('a');
        budgetLink.href = `budget.html?tripId=${encodeURIComponent(trip.id)}`;
        budgetLink.className = 'tp-btn-sm';
        budgetLink.textContent = 'Budget & Expenses';

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'tp-btn-sm tp-btn-danger';
        deleteBtn.textContent = 'Delete';
        deleteBtn.addEventListener('click', () => handleProfileDeleteTrip(trip.id, trip.tripName, deleteBtn));

        actions.appendChild(plannerLink);
        actions.appendChild(budgetLink);
        actions.appendChild(deleteBtn);

        card.appendChild(thumb);
        card.appendChild(left);
        card.appendChild(actions);
        container.appendChild(card);
    });
}

async function handleProfileDeleteTrip(tripId, tripName, btnEl) {
    if (!confirm(`Delete "${tripName}"? This will permanently remove all days, activities, budgets, and expenses for this trip.`)) {
        return;
    }

    try {
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Deleting...';
        }
        await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(tripId)}`, {
            method: 'DELETE'
        });
        window.TripUI.showBanner('profile-feedback-banner', `Trip "${tripName}" deleted.`, 'success');
        await loadUserProfileData();
    } catch (err) {
        if (err && err.status === 401) {
            window.location.href = 'login.html?redirect=profile.html';
            return;
        }
        window.TripUI.showBanner('profile-feedback-banner', err.message || 'Failed to delete trip.', 'error');
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = 'Delete';
        }
    }
}

function updateVisualProfileElements(name, username, avatar) {
    const cleanUsername = username ? (username.startsWith('@') ? username : '@' + username) : '@traveler';

    const cardDisplayName = document.getElementById('card-display-name');
    const cardDisplayUsername = document.getElementById('card-display-username');
    const navGreeting = document.getElementById('nav-user-greeting');
    const avatarFrame = document.getElementById('profile-avatar');

    if (cardDisplayName) cardDisplayName.textContent = name || 'Traveler';
    if (cardDisplayUsername) cardDisplayUsername.textContent = cleanUsername;
    if (avatarFrame && avatar) avatarFrame.textContent = avatar;

    if (navGreeting) {
        const firstName = (name || 'Explorer').split(' ')[0];
        navGreeting.innerHTML = '';
        navGreeting.appendChild(document.createTextNode(`${avatar || '✈️'} ${firstName}`));
        const logoutBtn = document.createElement('button');
        logoutBtn.type = 'button';
        logoutBtn.className = 'btn-logout-nav';
        logoutBtn.style.marginLeft = '10px';
        logoutBtn.textContent = 'Logout';
        logoutBtn.addEventListener('click', executeUserLogout);
        navGreeting.parentElement?.appendChild(logoutBtn);

        const parentAuth = navGreeting.parentElement;
        if (parentAuth) {
            const buttons = parentAuth.querySelectorAll('.btn-logout-nav');
            if (buttons.length > 1) {
                for (let i = 1; i < buttons.length; i++) buttons[i].remove();
            }
        }
    }
}

async function executeUserLogout(event) {
    if (event) event.preventDefault();
    if (window.TripUI) {
        await window.TripUI.logoutUser();
    } else {
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
        window.location.href = 'index.html';
    }
}
