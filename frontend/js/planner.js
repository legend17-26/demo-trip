/**
 * TripPlanner 2.0 - Full-Stack Trip, Day & Activity Planner Controller
 * Path: js/planner.js
 */

const SELECTED_INTERESTS_SET = new Set();

let plannerUser = null;
let userTripsCache = [];
let activeTrip = null;
let activeDays = [];
let pendingSelectedHotel = null;
let calculatedDurationDays = null;
let selectedDestinationCountryCode = '';
let userOverrodeCurrency = false;
let isTripSubmitting = false;
let isDaySubmitting = false;
let isActivitySubmitting = false;
let isReorderingDays = false;
let isAddingSelectedHotel = false;

function formatYmdFromUtcDate(dateObj) {
    const y = dateObj.getUTCFullYear();
    const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function showTripDatesInlineError(message) {
    const el = document.getElementById('trip-dates-error');
    if (!el) return;
    if (message) {
        el.textContent = message;
        el.classList.add('is-visible');
    } else {
        el.textContent = '';
        el.classList.remove('is-visible');
    }
}

function pulseElementHighlight(el, className = 'is-updated') {
    if (!el) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
    setTimeout(() => el.classList.remove(className), 650);
}

/**
 * Phase 1: Automatically calculates inclusive trip duration whenever Start Date or End Date changes.
 * Uses the same UTC inclusive day count as backend tripService.ts (end - start + 1).
 */
function updateCalculatedDuration(options = {}) {
    const { showRequiredError = false, animate = true, fallbackExistingDays = null } = options;
    const startInput = document.getElementById('start-date-input');
    const endInput = document.getElementById('end-date-input');
    const displayBox = document.getElementById('trip-duration-display');
    const valEl = document.getElementById('trip-duration-value');
    const hintEl = document.getElementById('trip-duration-hint');

    const startRaw = startInput?.value?.trim() || '';
    const endRaw = endInput?.value?.trim() || '';

    if (endInput) {
        if (startRaw) {
            endInput.min = startRaw;
        } else if (typeof endInput.removeAttribute === 'function') {
            endInput.removeAttribute('min');
        } else {
            endInput.min = '';
        }
    }

    const result = window.TripUI?.calculateInclusiveTripDays
        ? window.TripUI.calculateInclusiveTripDays(startRaw, endRaw)
        : { valid: false, days: null, errorCode: 'MISSING_DATES', error: 'Please select start and end dates.' };

    const previousDays = calculatedDurationDays;

    if (result.valid) {
        calculatedDurationDays = result.days;
        showTripDatesInlineError('');
        if (valEl) valEl.textContent = `${result.days} ${result.days === 1 ? 'day' : 'days'}`;
        if (hintEl) hintEl.textContent = 'Auto';
        if (displayBox) {
            displayBox.classList.remove('has-error');
            displayBox.classList.add('has-value');
            if (animate && previousDays !== result.days) {
                pulseElementHighlight(displayBox, 'is-updated');
            }
        }
        return result;
    }

    // Handle invalid date range or >30 days immediately on change
    if (result.errorCode === 'END_BEFORE_START' || result.errorCode === 'EXCEEDS_MAX_DAYS' || result.errorCode === 'INVALID_DATE') {
        calculatedDurationDays = null;
        showTripDatesInlineError(result.error);
        if (valEl) valEl.textContent = 'Invalid dates';
        if (hintEl) hintEl.textContent = 'Check range';
        if (displayBox) {
            displayBox.classList.remove('has-value');
            displayBox.classList.add('has-error');
        }
        return result;
    }

    // One or both dates are not yet selected
    if (fallbackExistingDays && !startRaw && !endRaw) {
        calculatedDurationDays = fallbackExistingDays;
        showTripDatesInlineError('');
        if (valEl) valEl.textContent = `${fallbackExistingDays} ${fallbackExistingDays === 1 ? 'day' : 'days'}`;
        if (hintEl) hintEl.textContent = 'Select dates';
        if (displayBox) {
            displayBox.classList.remove('has-error');
            displayBox.classList.add('has-value');
        }
        return { valid: false, days: fallbackExistingDays, errorCode: result.errorCode, error: result.error };
    }

    calculatedDurationDays = null;
    if (showRequiredError) {
        showTripDatesInlineError(result.error);
        if (displayBox) {
            displayBox.classList.remove('has-value');
            displayBox.classList.add('has-error');
        }
    } else {
        showTripDatesInlineError('');
        if (displayBox) {
            displayBox.classList.remove('has-value', 'has-error');
        }
    }
    if (valEl) valEl.textContent = startRaw && !endRaw ? 'Pick end date' : !startRaw && endRaw ? 'Pick start date' : 'Select dates';
    if (hintEl) hintEl.textContent = 'Auto';
    return result;
}

/**
 * Phase 2: Automatically selects ISO 4217 currency from selected destination country
 * (preferring ISO 3166-1 countryCode over country name) unless the user explicitly overrode currency.
 */
function applyAutomaticCountryCurrency(opts = {}) {
    const { countryCode = '', countryName = '', force = false, animate = true } = opts;
    if (userOverrodeCurrency && !force) return null;

    const currencyEl = document.getElementById('currency-input');
    const hintEl = document.getElementById('planner-currency-hint');
    if (!currencyEl || !window.TripUI?.resolveCurrencyForCountry) return null;

    const effectiveCode = (countryCode || selectedDestinationCountryCode || '').trim();
    const effectiveName = (countryName || document.getElementById('country-input')?.value || '').trim();
    const resolved = window.TripUI.resolveCurrencyForCountry({
        countryCode: effectiveCode,
        countryName: effectiveName,
    });

    if (!resolved) {
        if (hintEl && !userOverrodeCurrency) {
            hintEl.textContent = '';
            hintEl.classList.remove('is-auto');
        }
        return null;
    }

    if (resolved.countryCode) {
        selectedDestinationCountryCode = resolved.countryCode;
    }

    const previousCurrency = currencyEl.value;
    window.TripUI.ensureCurrencyOption(currencyEl, resolved.code);
    currencyEl.value = resolved.code;

    const actCurrLabel = document.getElementById('act-currency-label');
    if (actCurrLabel) actCurrLabel.textContent = resolved.shortLabel || resolved.code;

    if (hintEl) {
        hintEl.textContent = `Auto-selected: ${resolved.symbol} ${resolved.name} (${resolved.code})`;
        hintEl.classList.add('is-auto');
    }

    if (animate && previousCurrency !== resolved.code) {
        pulseElementHighlight(currencyEl, 'currency-auto-updated');
    }

    return resolved;
}

function initPlannerDateAndCurrencyListeners() {
    const startInput = document.getElementById('start-date-input');
    const endInput = document.getElementById('end-date-input');
    const countryInput = document.getElementById('country-input');
    const currencyInput = document.getElementById('currency-input');

    const onDateChange = () => updateCalculatedDuration({ showRequiredError: false, animate: true });
    if (startInput) {
        startInput.addEventListener('change', onDateChange);
        startInput.addEventListener('input', onDateChange);
    }
    if (endInput) {
        endInput.addEventListener('change', onDateChange);
        endInput.addEventListener('input', onDateChange);
    }

    if (countryInput) {
        const debouncedCountryCurrency =
            typeof window.TripUI?.debounce === 'function'
                ? window.TripUI.debounce(() => {
                      selectedDestinationCountryCode = '';
                      applyAutomaticCountryCurrency({ countryName: countryInput.value, animate: true });
                  }, 220)
                : () => {
                      selectedDestinationCountryCode = '';
                      applyAutomaticCountryCurrency({ countryName: countryInput.value, animate: true });
                  };

        countryInput.addEventListener('input', debouncedCountryCurrency);
        countryInput.addEventListener('change', () => {
            selectedDestinationCountryCode = '';
            applyAutomaticCountryCurrency({ countryName: countryInput.value, animate: true });
        });
    }

    if (currencyInput) {
        currencyInput.addEventListener('change', () => {
            userOverrodeCurrency = true;
            const meta = window.TripUI?.getCurrencyMeta?.(currencyInput.value);
            const hintEl = document.getElementById('planner-currency-hint');
            if (hintEl && meta) {
                hintEl.textContent = `Manual selection: ${meta.symbol} ${meta.name} (${meta.code})`;
                hintEl.classList.remove('is-auto');
            }
            const actCurrLabel = document.getElementById('act-currency-label');
            if (actCurrLabel) actCurrLabel.textContent = meta?.shortLabel || currencyInput.value;
        });
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    await initializePlannerWorkspace();
});

async function initializePlannerWorkspace() {
    // Start session check in parallel while immediately initializing form, URL prefill, duration, and currency
    const authPromise = window.TripUI
        ? window.TripUI.syncNavbarSession().catch(() => null)
        : Promise.resolve(null);

    initPlannerGlobalSearch();
    initActivityGeoLookup();
    initPlannerDateAndCurrencyListeners();

    const urlParams = new URLSearchParams(window.location.search);
    const destQuery = urlParams.get('dest') || urlParams.get('query');
    const urlCountry = urlParams.get('country') || '';
    const urlCountryCode = urlParams.get('countryCode') || '';
    const tripIdQuery = urlParams.get('tripId');
    const modeQuery = urlParams.get('mode');
    const daysQuery = parseInt(urlParams.get('days') || '', 10);
    const travellersQuery = parseInt(urlParams.get('travellers') || '', 10);

    pendingSelectedHotel = parseSelectedHotelFromUrl(urlParams);

    const storedSelected = window.TripUI?.getSelectedDestination?.();
    if (urlCountryCode) {
        selectedDestinationCountryCode = urlCountryCode.toUpperCase();
    } else if (storedSelected?.countryCode && destQuery && storedSelected.name && destQuery.toLowerCase().includes(storedSelected.name.toLowerCase())) {
        selectedDestinationCountryCode = storedSelected.countryCode.toUpperCase();
    }

    const basketStops = window.TripUI ? window.TripUI.getTripBasket() : [];
    if (modeQuery === 'basket' && basketStops.length > 0) {
        applyStopsToTripForm(basketStops);
    } else if (destQuery) {
        prefillDestinationFields(destQuery, urlCountry, selectedDestinationCountryCode);
    } else if (pendingSelectedHotel?.address) {
        prefillDestinationFields(pendingSelectedHotel.address, urlCountry, selectedDestinationCountryCode);
    }

    // If a days query was passed, pre-populate a concrete Start/End date range so duration calculates automatically
    if (Number.isFinite(daysQuery) && daysQuery >= 1 && daysQuery <= 30) {
        const startEl = document.getElementById('start-date-input');
        const endEl = document.getElementById('end-date-input');
        if (startEl && endEl && !startEl.value && !endEl.value) {
            const now = new Date();
            const startUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
            const endUtc = new Date(startUtc.getTime() + (daysQuery - 1) * 24 * 60 * 60 * 1000);
            startEl.value = formatYmdFromUtcDate(startUtc);
            endEl.value = formatYmdFromUtcDate(endUtc);
        }
    }
    updateCalculatedDuration({ showRequiredError: false, animate: false });

    if (Number.isFinite(travellersQuery) && travellersQuery >= 1 && travellersQuery <= 50) {
        const travEl = document.getElementById('travellers-input');
        if (travEl) travEl.value = String(travellersQuery);
    }

    renderPlannerMultiStops();

    const authBanner = document.getElementById('planner-auth-banner');
    const authLoginLink = document.getElementById('planner-auth-login-link');
    if (authLoginLink && window.location.search) {
        authLoginLink.href = `login.html?redirect=${encodeURIComponent(`planner.html${window.location.search}`)}`;
    }

    plannerUser = await authPromise;

    if (!plannerUser) {
        if (authBanner) authBanner.style.display = 'block';
        renderSelectedHotelPanel();
        return;
    }

    if (authBanner) authBanner.style.display = 'none';

    // Apply user's preferred currency only if destination country did not already auto-detect a currency
    const currencyEl = document.getElementById('currency-input');
    const autoDetectedOnLoad = applyAutomaticCountryCurrency({
        countryCode: selectedDestinationCountryCode,
        countryName: document.getElementById('country-input')?.value || urlCountry,
        animate: false,
    });
    if (!autoDetectedOnLoad && currencyEl && plannerUser.profile?.preferredCurrency) {
        window.TripUI?.ensureCurrencyOption?.(currencyEl, plannerUser.profile.preferredCurrency);
        currencyEl.value = plannerUser.profile.preferredCurrency;
    }

    const preferNewTrip = modeQuery === 'basket' && basketStops.length > 0;
    await refreshTripsList(tripIdQuery || null, preferNewTrip);
    renderSelectedHotelPanel();
}

function prefillDestinationFields(rawDest, explicitCountry = '', explicitCountryCode = '') {
    const destInput = document.getElementById('dest-input');
    const countryInput = document.getElementById('country-input');
    const nameInput = document.getElementById('trip-name-input');
    if (!destInput) return;

    const parts = rawDest.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
        destInput.value = parts[0];
        if (countryInput && !countryInput.value) {
            countryInput.value = explicitCountry || parts[parts.length - 1];
        }
    } else {
        destInput.value = rawDest.trim();
        if (countryInput && !countryInput.value && explicitCountry) {
            countryInput.value = explicitCountry;
        }
    }

    if (nameInput && !nameInput.value) {
        nameInput.value = `Trip to ${destInput.value}`;
    }

    applyAutomaticCountryCurrency({
        countryCode: explicitCountryCode,
        countryName: countryInput?.value || explicitCountry || rawDest,
        animate: false,
    });
}

function getInterestStorageKey(tripId) {
    return `tp_trip_interests_v1_${tripId || 'draft'}`;
}

function saveInterestsForTrip(tripId) {
    try {
        localStorage.setItem(getInterestStorageKey(tripId), JSON.stringify(Array.from(SELECTED_INTERESTS_SET)));
    } catch {
        // Ignore storage errors
    }
}

function restoreInterestsForTrip(tripId) {
    SELECTED_INTERESTS_SET.clear();
    let stored = [];
    try {
        const raw = localStorage.getItem(getInterestStorageKey(tripId));
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) stored = parsed;
    } catch {
        stored = [];
    }
    stored.forEach((item) => SELECTED_INTERESTS_SET.add(String(item)));
    document.querySelectorAll('.interest-chip').forEach((chip) => {
        const label = chip.textContent.trim();
        chip.classList.toggle('selected', SELECTED_INTERESTS_SET.has(label));
    });
}

function toggleInterest(element) {
    if (!element) return;
    const interestText = element.textContent.trim();
    if (element.classList.contains('selected')) {
        element.classList.remove('selected');
        SELECTED_INTERESTS_SET.delete(interestText);
    } else {
        element.classList.add('selected');
        SELECTED_INTERESTS_SET.add(interestText);
    }
    saveInterestsForTrip(activeTrip?.id || 'draft');
    if (activeTrip) {
        renderActiveTripHeader(activeTrip);
    }
}

async function refreshTripsList(preferredTripId = null, preferNewTrip = false) {
    const selectEl = document.getElementById('saved-trips-select');
    if (!selectEl) return;

    try {
        const res = await window.TripUI.apiFetch('/api/trips?sortBy=createdAt&order=desc');
        userTripsCache = res.data?.trips || [];

        selectEl.innerHTML = '';
        const newOpt = document.createElement('option');
        newOpt.value = '';
        newOpt.textContent = '-- Create New Trip --';
        selectEl.appendChild(newOpt);

        userTripsCache.forEach((trip) => {
            const opt = document.createElement('option');
            opt.value = trip.id;
            opt.textContent = `${trip.tripName} (${trip.destination}, ${trip.country})`;
            selectEl.appendChild(opt);
        });

        const hasDestParam = Boolean(new URLSearchParams(window.location.search).get('dest'));
        const forceNewFromDest = hasDestParam && !pendingSelectedHotel;
        const targetId =
            preferredTripId && userTripsCache.some((t) => t.id === preferredTripId)
                ? preferredTripId
                : preferNewTrip || forceNewFromDest
                    ? ''
                    : activeTrip && userTripsCache.some((t) => t.id === activeTrip.id)
                        ? activeTrip.id
                        : userTripsCache.length > 0
                            ? userTripsCache[0].id
                            : '';

        selectEl.value = targetId;

        if (targetId) {
            await loadTripDetails(targetId);
        } else {
            startNewTripMode(true);
        }
    } catch (err) {
        if (err.status === 401) {
            const authBanner = document.getElementById('planner-auth-banner');
            if (authBanner) authBanner.style.display = 'block';
            return;
        }
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to load trips.', 'error');
    }
}

async function handleTripSelectionChange(tripId) {
    window.TripUI.clearBanner('planner-feedback-banner');
    closeDayEditor();
    closeActivityEditor();

    if (!tripId) {
        startNewTripMode();
        return;
    }
    await loadTripDetails(tripId);
}

function startNewTripMode(preservePrefill = false) {
    activeTrip = null;
    activeDays = [];

    const selectEl = document.getElementById('saved-trips-select');
    if (selectEl) selectEl.value = '';

    const heading = document.getElementById('trip-form-heading');
    const submitBtn = document.getElementById('btn-save-trip');
    const deleteBtn = document.getElementById('btn-delete-trip');
    if (heading) heading.textContent = 'Create New Trip';
    if (submitBtn) submitBtn.textContent = 'Create Trip & Itinerary';
    if (deleteBtn) deleteBtn.style.display = 'none';

    if (!preservePrefill) {
        document.getElementById('trip-name-input').value = '';
        document.getElementById('dest-input').value = '';
        document.getElementById('country-input').value = '';
        document.getElementById('travellers-input').value = '1';
        selectedDestinationCountryCode = '';
    }
    userOverrodeCurrency = false;
    document.getElementById('start-date-input').value = '';
    document.getElementById('end-date-input').value = '';
    document.getElementById('budget-input').value = 'moderate';
    document.getElementById('type-input').value = 'Solo';
    document.getElementById('estimated-budget-input').value = '1500';
    document.getElementById('status-input').value = 'ACTIVE';

    const currencyEl = document.getElementById('currency-input');
    const autoCurr = applyAutomaticCountryCurrency({
        countryCode: selectedDestinationCountryCode,
        countryName: document.getElementById('country-input')?.value || '',
        force: true,
        animate: false,
    });
    if (!autoCurr && currencyEl) {
        const fallbackCurr = plannerUser?.profile?.preferredCurrency || 'USD';
        window.TripUI?.ensureCurrencyOption?.(currencyEl, fallbackCurr);
        currencyEl.value = fallbackCurr;
        const hintEl = document.getElementById('planner-currency-hint');
        if (hintEl) {
            hintEl.textContent = '';
            hintEl.classList.remove('is-auto');
        }
    }

    updateCalculatedDuration({ showRequiredError: false, animate: false });

    document.getElementById('active-trip-workspace').style.display = 'none';
    document.getElementById('canvas-placeholder').style.display = 'block';
    renderSelectedHotelPanel();
}

async function loadTripDetails(tripId) {
    const workspace = document.getElementById('active-trip-workspace');
    const placeholder = document.getElementById('canvas-placeholder');
    const daysContainer = document.getElementById('itinerary-days-container');

    if (placeholder) placeholder.style.display = 'none';
    if (workspace) workspace.style.display = 'block';
    if (daysContainer) {
        daysContainer.innerHTML = '<div class="tp-empty-state">Loading itinerary days and activities...</div>';
    }

    try {
        const [tripRes, daysRes] = await Promise.all([
            window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(tripId)}`),
            window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(tripId)}/days`),
        ]);

        activeTrip = tripRes.data?.trip;
        activeDays = daysRes.data?.days || activeTrip?.tripDays || [];

        if (!activeTrip) {
            throw new Error('Trip not found.');
        }

        populateTripForm(activeTrip);
        renderActiveTripHeader(activeTrip);
        renderTripRouteCard();
        renderDaysList(activeDays);
        renderSelectedHotelPanel();
    } catch (err) {
        if (err.status === 401) {
            window.location.href = `login.html?redirect=${encodeURIComponent('planner.html?tripId=' + tripId)}`;
            return;
        }
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Unable to load trip details.', 'error');
        if (daysContainer) daysContainer.innerHTML = '';
    }
}

function populateTripForm(trip) {
    const heading = document.getElementById('trip-form-heading');
    const submitBtn = document.getElementById('btn-save-trip');
    const deleteBtn = document.getElementById('btn-delete-trip');

    if (heading) heading.textContent = 'Edit Trip Details';
    if (submitBtn) submitBtn.textContent = 'Save Trip Changes';
    if (deleteBtn) deleteBtn.style.display = 'inline-flex';

    document.getElementById('trip-name-input').value = trip.tripName || '';
    document.getElementById('dest-input').value = trip.destination || '';
    document.getElementById('country-input').value = trip.country || '';
    document.getElementById('start-date-input').value = window.TripUI.toDateInputValue(trip.startDate);
    document.getElementById('end-date-input').value = window.TripUI.toDateInputValue(trip.endDate);
    document.getElementById('travellers-input').value = String(trip.numberOfTravellers || 1);
    document.getElementById('budget-input').value = trip.budgetTier || 'moderate';
    document.getElementById('type-input').value = trip.travelType || 'Solo';
    document.getElementById('estimated-budget-input').value = String(trip.estimatedBudget ?? 0);

    // Preserve saved trip currency verbatim when reopening/editing an existing trip
    const savedCurrency = (trip.currency || 'USD').toUpperCase();
    const currencyEl = document.getElementById('currency-input');
    if (currencyEl) {
        window.TripUI?.ensureCurrencyOption?.(currencyEl, savedCurrency);
        currencyEl.value = savedCurrency;
    }
    userOverrodeCurrency = true;
    const savedCurrMeta = window.TripUI?.getCurrencyMeta?.(savedCurrency);
    const hintEl = document.getElementById('planner-currency-hint');
    if (hintEl && savedCurrMeta) {
        hintEl.textContent = `Saved trip currency: ${savedCurrMeta.symbol} ${savedCurrMeta.name} (${savedCurrMeta.code})`;
        hintEl.classList.remove('is-auto');
    }

    document.getElementById('status-input').value = trip.status || 'ACTIVE';

    updateCalculatedDuration({
        showRequiredError: false,
        animate: false,
        fallbackExistingDays: trip.numberOfDays || 3,
    });

    const actCurrLabel = document.getElementById('act-currency-label');
    if (actCurrLabel) actCurrLabel.textContent = savedCurrMeta?.shortLabel || savedCurrency;
    restoreInterestsForTrip(trip.id);
}

async function generateItinerary(event) {
    event.preventDefault();
    if (isTripSubmitting) return;

    if (!plannerUser) {
        window.location.href = `login.html?redirect=${encodeURIComponent('planner.html')}`;
        return;
    }

    window.TripUI.clearBanner('planner-feedback-banner');

    const tripName = document.getElementById('trip-name-input').value.trim();
    const destination = document.getElementById('dest-input').value.trim();
    const country = document.getElementById('country-input').value.trim();
    const startDateRaw = document.getElementById('start-date-input').value.trim();
    const endDateRaw = document.getElementById('end-date-input').value.trim();
    const numberOfTravellers = parseInt(document.getElementById('travellers-input').value, 10);
    const budgetTier = document.getElementById('budget-input').value;
    const travelType = document.getElementById('type-input').value;
    const estimatedBudget = parseFloat(document.getElementById('estimated-budget-input').value || '0');
    const currency = document.getElementById('currency-input').value;
    const status = document.getElementById('status-input').value;

    if (!tripName || !destination || !country) {
        window.TripUI.showBanner('planner-feedback-banner', 'Trip name, destination, and country are required.', 'error');
        return;
    }

    const durationCheck = updateCalculatedDuration({ showRequiredError: true, animate: false });
    if (!durationCheck.valid) {
        window.TripUI.showBanner('planner-feedback-banner', durationCheck.error || 'Please select valid start and end dates.', 'error');
        if (durationCheck.errorCode === 'MISSING_START_DATE' || durationCheck.errorCode === 'MISSING_DATES') {
            document.getElementById('start-date-input')?.focus();
        } else {
            document.getElementById('end-date-input')?.focus();
        }
        return;
    }

    const payload = {
        tripName,
        destination,
        country,
        startDate: new Date(`${startDateRaw}T00:00:00.000Z`).toISOString(),
        endDate: new Date(`${endDateRaw}T00:00:00.000Z`).toISOString(),
        numberOfDays: durationCheck.days,
        numberOfTravellers: Number.isFinite(numberOfTravellers) ? numberOfTravellers : 1,
        travelType,
        budgetTier,
        estimatedBudget: Number.isFinite(estimatedBudget) && estimatedBudget >= 0 ? estimatedBudget : 0,
        currency,
        status,
    };

    const submitBtn = document.getElementById('btn-save-trip');
    const originalText = submitBtn ? submitBtn.textContent : 'Save';

    try {
        isTripSubmitting = true;
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = activeTrip ? 'Saving Changes...' : 'Creating Trip...';
        }

        if (activeTrip) {
            const res = await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(activeTrip.id)}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
            });
            activeTrip = res.data?.trip;
            window.TripUI.showBanner('planner-feedback-banner', 'Trip details updated successfully.', 'success');
            await refreshTripsList(activeTrip.id);
        } else {
            const basketStops = window.TripUI ? window.TripUI.getTripBasket() : [];
            const res = await window.TripUI.apiFetch('/api/trips', {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            const created = res.data?.trip;

            // Assign multi-destination stop themes and coordinates cleanly across initialized TripDays
            if (created && basketStops.length > 0 && Array.isArray(created.tripDays)) {
                for (let i = 0; i < Math.min(basketStops.length, created.tripDays.length); i++) {
                    const stop = basketStops[i];
                    const dayObj = created.tripDays[i];
                    try {
                        await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(dayObj.id)}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                                title: `${stop.name}${stop.country ? ` (${stop.country})` : ''}`.slice(0, 150),
                                description: window.TripUI.encodeGeoNotes(
                                    stop.formattedAddress || `Exploring ${stop.name}`,
                                    stop.latitude,
                                    stop.longitude
                                ),
                            }),
                        });
                    } catch {
                        // Best-effort enrichment
                    }
                }
                // Bookmark stops to PostgreSQL SavedPlaces for coordinate persistence
                await Promise.allSettled(basketStops.map((s) => window.TripUI.savePlaceToServer(s)));
                window.TripUI.clearTripBasket();
                renderPlannerMultiStops();
            }

            window.TripUI.showBanner(
                'planner-feedback-banner',
                `Trip "${created.tripName}" created with ${created.numberOfDays} itinerary day(s).`,
                'success'
            );
            await refreshTripsList(created.id);
        }
    } catch (err) {
        if (err.status === 401) {
            window.location.href = 'login.html?redirect=planner.html';
            return;
        }
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to save trip.', 'error');
    } finally {
        isTripSubmitting = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    }
}

async function handleDeleteActiveTrip() {
    if (!activeTrip) return;
    if (!confirm(`Delete trip "${activeTrip.tripName}"? This permanently deletes all days, activities, budgets, and expenses.`)) {
        return;
    }

    const deleteBtn = document.getElementById('btn-delete-trip');
    try {
        if (deleteBtn) {
            deleteBtn.disabled = true;
            deleteBtn.textContent = 'Deleting...';
        }
        const deletedName = activeTrip.tripName;
        await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(activeTrip.id)}`, {
            method: 'DELETE',
        });
        activeTrip = null;
        window.TripUI.showBanner('planner-feedback-banner', `Trip "${deletedName}" deleted.`, 'success');
        await refreshTripsList(null);
    } catch (err) {
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to delete trip.', 'error');
    } finally {
        if (deleteBtn) {
            deleteBtn.disabled = false;
            deleteBtn.textContent = 'Delete Selected Trip';
        }
    }
}

function renderActiveTripHeader(trip) {
    const header = document.getElementById('active-trip-header');
    if (!header) return;

    header.innerHTML = '';

    const hero = document.createElement('div');
    hero.className = 'trip-hero-banner';
    const photoUrl = window.TripUI ? window.TripUI.getDestinationPhoto(trip.destination) : '';
    hero.style.backgroundImage = photoUrl
        ? `url('${photoUrl}'), linear-gradient(135deg, #102A43 0%, #183B56 100%)`
        : 'linear-gradient(135deg, #102A43 0%, #183B56 100%)';

    const scrim = document.createElement('div');
    scrim.className = 'trip-hero-scrim';
    hero.appendChild(scrim);

    const content = document.createElement('div');
    content.className = 'trip-hero-content';

    const left = document.createElement('div');
    const titleRow = document.createElement('div');
    titleRow.style.cssText = 'display:flex; align-items:center; gap:0.65rem; flex-wrap:wrap; margin-bottom:0.35rem;';

    const h2 = document.createElement('h2');
    h2.style.cssText = 'font-size:1.55rem; color:#ffffff; margin:0;';
    h2.textContent = trip.tripName;

    const badge = document.createElement('span');
    badge.className = `tp-badge tp-badge-${(trip.status || 'ACTIVE').toLowerCase()}`;
    badge.textContent = trip.status || 'ACTIVE';

    titleRow.appendChild(h2);
    titleRow.appendChild(badge);
    left.appendChild(titleRow);

    const locLine = document.createElement('div');
    locLine.style.cssText = 'font-size:0.92rem; color:#e2e8f0; display:flex; align-items:center; gap:0.4rem; flex-wrap:wrap;';
    locLine.textContent = `${trip.destination}, ${trip.country} · ${trip.travelType} · ${trip.budgetTier} tier`;
    left.appendChild(locLine);

    if (SELECTED_INTERESTS_SET.size > 0) {
        const pillsWrap = document.createElement('div');
        pillsWrap.style.cssText = 'display:flex; flex-wrap:wrap; gap:0.35rem; margin-top:0.55rem;';
        SELECTED_INTERESTS_SET.forEach((interest) => {
            const chip = document.createElement('span');
            chip.style.cssText = 'font-size:0.75rem; font-weight:600; background:rgba(255,255,255,0.16); border:1px solid rgba(255,255,255,0.24); color:#ffffff; padding:0.18rem 0.55rem; border-radius:999px;';
            chip.textContent = interest;
            pillsWrap.appendChild(chip);
        });
        left.appendChild(pillsWrap);
    }

    const right = document.createElement('div');
    right.style.cssText = 'display:flex; gap:0.55rem; flex-wrap:wrap;';

    const addDayBtn = document.createElement('button');
    addDayBtn.type = 'button';
    addDayBtn.className = 'tp-btn-sm tp-btn-primary';
    addDayBtn.textContent = '+ Add Day';
    addDayBtn.addEventListener('click', () => openDayEditor(null));

    const budgetLink = document.createElement('a');
    budgetLink.href = `budget.html?tripId=${encodeURIComponent(trip.id)}`;
    budgetLink.className = 'tp-btn-sm';
    budgetLink.textContent = 'Manage Budget';

    const mapLink = document.createElement('a');
    mapLink.href = `map.html?tripId=${encodeURIComponent(trip.id)}`;
    mapLink.className = 'tp-btn-sm';
    mapLink.textContent = 'View Route on Map';

    right.appendChild(addDayBtn);
    right.appendChild(budgetLink);
    right.appendChild(mapLink);

    content.appendChild(left);
    content.appendChild(right);
    hero.appendChild(content);
    header.appendChild(hero);

    // KPI Summary Strip
    const strip = document.createElement('div');
    strip.className = 'trip-kpi-strip';

    const startText = trip.startDate ? window.TripUI.formatDate(trip.startDate) : 'Flexible Dates';
    const endText = trip.endDate ? ` – ${window.TripUI.formatDate(trip.endDate)}` : '';

    const kpis = [
        { label: 'Duration', val: `${trip.numberOfDays} ${trip.numberOfDays === 1 ? 'Day' : 'Days'}` },
        { label: 'Schedule Dates', val: `${startText}${endText}` },
        { label: 'Party Size', val: `${trip.numberOfTravellers} (${trip.travelType})` },
        { label: 'Est. Budget', val: window.TripUI.formatMoney(trip.estimatedBudget, trip.currency) },
    ];

    kpis.forEach((k) => {
        const cell = document.createElement('div');
        cell.className = 'trip-kpi-cell';

        const lbl = document.createElement('div');
        lbl.className = 'trip-kpi-label';
        lbl.textContent = k.label;

        const val = document.createElement('div');
        val.className = 'trip-kpi-val';
        val.textContent = k.val;

        cell.appendChild(lbl);
        cell.appendChild(val);
        strip.appendChild(cell);
    });

    header.appendChild(strip);
}

function renderDaysList(days) {
    const container = document.getElementById('itinerary-days-container');
    if (!container) return;

    container.innerHTML = '';

    if (!days || days.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'tp-empty-state';

        const titleP = document.createElement('p');
        titleP.style.cssText = 'font-weight:700; color:var(--tp-navy); margin-bottom:0.4rem;';
        titleP.textContent = 'No itinerary days scheduled yet';

        const descP = document.createElement('p');
        descP.style.cssText = 'font-size:0.86rem; margin-bottom:1rem;';
        descP.textContent = 'Add Day 1 to start scheduling sights, dining, transit, and activities.';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tp-btn-sm tp-btn-primary';
        btn.textContent = '+ Add Day 1';
        btn.addEventListener('click', () => openDayEditor(null));

        empty.appendChild(titleP);
        empty.appendChild(descP);
        empty.appendChild(btn);
        container.appendChild(empty);
        return;
    }

    days.forEach((day, idx) => {
        const card = document.createElement('article');
        card.className = 'day-card';
        card.dataset.dayId = day.id;

        const headerRow = document.createElement('div');
        headerRow.className = 'day-header-row';

        const headingWrap = document.createElement('div');
        headingWrap.className = 'day-heading-wrap';

        const dayNumBadge = document.createElement('div');
        dayNumBadge.className = 'day-number-badge';
        dayNumBadge.textContent = String(day.dayNumber).padStart(2, '0');

        const titleWrap = document.createElement('div');
        const titleEl = document.createElement('h3');
        titleEl.className = 'day-title';
        titleEl.textContent = `Day ${day.dayNumber}: ${day.title}`;
        titleWrap.appendChild(titleEl);

        const dayMeta = window.TripUI ? window.TripUI.parseGeoNotes(day.description) : { cleanText: day.description || '', latitude: null, longitude: null };
        if (day.date || dayMeta.cleanText) {
            const sub = document.createElement('p');
            sub.style.cssText = 'font-size:0.84rem; color:var(--text-light); margin-top:0.2rem;';
            const parts = [];
            if (day.date) parts.push(window.TripUI.formatDate(day.date));
            if (dayMeta.cleanText) parts.push(dayMeta.cleanText);
            if (dayMeta.latitude !== null && dayMeta.longitude !== null) {
                parts.push(`GPS: ${dayMeta.latitude.toFixed(3)}, ${dayMeta.longitude.toFixed(3)}`);
            }
            sub.textContent = parts.join(' • ');
            titleWrap.appendChild(sub);
        }

        headingWrap.appendChild(dayNumBadge);
        headingWrap.appendChild(titleWrap);

        const actions = document.createElement('div');
        actions.className = 'day-actions-group';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'tp-btn-sm';
        upBtn.textContent = '↑';
        upBtn.title = 'Move day up';
        upBtn.disabled = idx === 0 || isReorderingDays;
        upBtn.addEventListener('click', () => handleMoveDay(idx, -1));

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'tp-btn-sm';
        downBtn.textContent = '↓';
        downBtn.title = 'Move day down';
        downBtn.disabled = idx === days.length - 1 || isReorderingDays;
        downBtn.addEventListener('click', () => handleMoveDay(idx, 1));

        const addActBtn = document.createElement('button');
        addActBtn.type = 'button';
        addActBtn.className = 'tp-btn-sm tp-btn-primary';
        addActBtn.textContent = '+ Activity';
        addActBtn.addEventListener('click', () => openActivityEditor(day.id, null));

        const editDayBtn = document.createElement('button');
        editDayBtn.type = 'button';
        editDayBtn.className = 'tp-btn-sm';
        editDayBtn.textContent = 'Edit Day';
        editDayBtn.addEventListener('click', () => openDayEditor(day));

        const delDayBtn = document.createElement('button');
        delDayBtn.type = 'button';
        delDayBtn.className = 'tp-btn-sm tp-btn-danger';
        delDayBtn.textContent = 'Delete';
        delDayBtn.addEventListener('click', () => handleDeleteDay(day, delDayBtn));

        actions.appendChild(upBtn);
        actions.appendChild(downBtn);
        actions.appendChild(addActBtn);
        actions.appendChild(editDayBtn);
        actions.appendChild(delDayBtn);

        headerRow.appendChild(headingWrap);
        headerRow.appendChild(actions);
        card.appendChild(headerRow);

        const activitiesList = document.createElement('div');
        activitiesList.className = 'timeline-list';
        activitiesList.id = `day-activities-${day.id}`;
        renderDayActivitiesNodes(activitiesList, day.activities || [], day.id);
        card.appendChild(activitiesList);

        container.appendChild(card);
    });
}

function renderDayActivitiesNodes(container, activities, dayId) {
    container.innerHTML = '';

    if (!activities || activities.length === 0) {
        const empty = document.createElement('p');
        empty.style.cssText = 'font-size:0.86rem; color:var(--text-light); font-style:italic; margin:0.25rem 0;';
        empty.textContent = 'No activities scheduled for this day yet. Click "+ Activity" to add one.';
        container.appendChild(empty);
        return;
    }

    const tripCurrency = activeTrip?.currency || 'USD';

    activities.forEach((act) => {
        const row = document.createElement('div');
        row.className = 'timeline-item';

        const timeCol = document.createElement('div');
        timeCol.className = 'timeline-time';
        if (act.startTime && act.endTime) {
            timeCol.textContent = `${act.startTime} – ${act.endTime}`;
        } else if (act.startTime) {
            timeCol.textContent = act.startTime;
        } else {
            timeCol.textContent = 'Flexible';
        }

        const bodyCol = document.createElement('div');
        const titleLine = document.createElement('div');
        titleLine.style.cssText = 'display:flex; align-items:center; gap:0.55rem; flex-wrap:wrap;';

        const nameStrong = document.createElement('strong');
        nameStrong.style.color = 'var(--tp-navy)';
        nameStrong.textContent = act.activityName;

        const catKey = (act.category || 'sight').toLowerCase();
        const catBadge = document.createElement('span');
        catBadge.className = 'activity-cat-pill';
        const iconSvg = window.TripUI?.icons?.[catKey] || '';
        if (iconSvg) {
            catBadge.innerHTML = `${iconSvg}<span>${window.TripUI.escapeHtml(catKey)}</span>`;
        } else {
            catBadge.textContent = catKey;
        }

        titleLine.appendChild(nameStrong);
        titleLine.appendChild(catBadge);
        bodyCol.appendChild(titleLine);

        const actMeta = window.TripUI ? window.TripUI.parseGeoNotes(act.description) : { cleanText: act.description || '', latitude: null, longitude: null };
        if (actMeta.cleanText) {
            const descP = document.createElement('p');
            descP.style.cssText = 'font-size:0.86rem; color:var(--text-body); margin-top:0.3rem;';
            descP.textContent = actMeta.cleanText;
            bodyCol.appendChild(descP);
        }

        const metaLine = document.createElement('div');
        metaLine.className = 'activity-meta-line';

        if (act.location) {
            const locSpan = document.createElement('span');
            locSpan.textContent = `Location: ${act.location}`;
            metaLine.appendChild(locSpan);
        }

        if (actMeta.latitude !== null && actMeta.longitude !== null) {
            const coordLink = document.createElement('a');
            coordLink.href = `map.html?lat=${encodeURIComponent(actMeta.latitude)}&lng=${encodeURIComponent(actMeta.longitude)}&city=${encodeURIComponent(act.activityName)}`;
            coordLink.style.cssText = 'color:var(--primary); font-weight:600;';
            coordLink.textContent = `Map Pin (${actMeta.latitude.toFixed(3)}, ${actMeta.longitude.toFixed(3)})`;
            metaLine.appendChild(coordLink);
        }

        const costSpan = document.createElement('span');
        costSpan.textContent = `Est. Cost: ${window.TripUI.formatMoney(act.estimatedCost ?? 0, act.currency || tripCurrency)}`;
        metaLine.appendChild(costSpan);

        bodyCol.appendChild(metaLine);

        const btnCol = document.createElement('div');
        btnCol.style.cssText = 'display:flex; gap:0.35rem; flex-wrap:wrap;';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'tp-btn-sm';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => openActivityEditor(dayId, act.id));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'tp-btn-sm tp-btn-danger';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', () => handleDeleteActivity(act, dayId, delBtn));

        btnCol.appendChild(editBtn);
        btnCol.appendChild(delBtn);

        row.appendChild(timeCol);
        row.appendChild(bodyCol);
        row.appendChild(btnCol);
        container.appendChild(row);
    });
}

// -----------------------------------------------------------------------------
// Day Editor & Reorder Actions
// -----------------------------------------------------------------------------

function openDayEditor(day) {
    closeActivityEditor();
    const panel = document.getElementById('day-editor-panel');
    const heading = document.getElementById('day-editor-heading');
    const idInput = document.getElementById('edit-day-id');
    const titleInput = document.getElementById('day-title-input');
    const dateInput = document.getElementById('day-date-input');
    const descInput = document.getElementById('day-desc-input');

    const latInput = document.getElementById('day-lat-input');
    const lngInput = document.getElementById('day-lng-input');

    if (day) {
        const parsed = window.TripUI.parseGeoNotes(day.description);
        heading.textContent = `Edit Day ${day.dayNumber}`;
        idInput.value = day.id;
        titleInput.value = day.title || '';
        dateInput.value = window.TripUI.toDateInputValue(day.date);
        descInput.value = parsed.cleanText || '';
        if (latInput) latInput.value = parsed.latitude !== null ? String(parsed.latitude) : '';
        if (lngInput) lngInput.value = parsed.longitude !== null ? String(parsed.longitude) : '';
    } else {
        heading.textContent = `Add Day ${activeDays.length + 1}`;
        idInput.value = '';
        titleInput.value = '';
        dateInput.value = '';
        descInput.value = '';
        if (latInput) latInput.value = '';
        if (lngInput) lngInput.value = '';
    }

    panel.style.display = 'block';
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeDayEditor() {
    const panel = document.getElementById('day-editor-panel');
    if (panel) panel.style.display = 'none';
}

async function handleSaveDay(event) {
    event.preventDefault();
    if (isDaySubmitting || !activeTrip) return;

    window.TripUI.clearBanner('planner-feedback-banner');

    const dayId = document.getElementById('edit-day-id').value;
    const title = document.getElementById('day-title-input').value.trim();
    const dateRaw = document.getElementById('day-date-input').value;
    const rawDesc = document.getElementById('day-desc-input').value.trim();
    const dayLat = document.getElementById('day-lat-input')?.value;
    const dayLng = document.getElementById('day-lng-input')?.value;
    const encodedDesc = window.TripUI.encodeGeoNotes(rawDesc, dayLat, dayLng);

    if (!title) {
        window.TripUI.showBanner('planner-feedback-banner', 'Day title is required.', 'error');
        return;
    }

    const payload = {
        title,
        date: dateRaw ? new Date(`${dateRaw}T00:00:00.000Z`).toISOString() : null,
        description: encodedDesc,
    };

    const submitBtn = document.getElementById('btn-submit-day');
    const origText = submitBtn ? submitBtn.textContent : 'Save Day';

    try {
        isDaySubmitting = true;
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Saving...';
        }

        if (dayId) {
            await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(dayId)}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
            });
            window.TripUI.showBanner('planner-feedback-banner', 'Day updated successfully.', 'success');
        } else {
            await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(activeTrip.id)}/days`, {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            window.TripUI.showBanner('planner-feedback-banner', 'New itinerary day added.', 'success');
        }

        closeDayEditor();
        await loadTripDetails(activeTrip.id);
    } catch (err) {
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to save day.', 'error');
    } finally {
        isDaySubmitting = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = origText;
        }
    }
}

async function handleDeleteDay(day, btnEl) {
    if (!activeTrip) return;
    if (!confirm(`Delete "Day ${day.dayNumber}: ${day.title}"? Any activities on this day will also be removed.`)) {
        return;
    }

    try {
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Deleting...';
        }
        await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(day.id)}`, {
            method: 'DELETE',
        });
        window.TripUI.showBanner('planner-feedback-banner', `Day ${day.dayNumber} deleted and remaining days re-sequenced.`, 'success');
        await loadTripDetails(activeTrip.id);
    } catch (err) {
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to delete day.', 'error');
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = 'Delete';
        }
    }
}

async function handleMoveDay(index, delta) {
    if (!activeTrip || isReorderingDays) return;
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= activeDays.length) return;

    const orderedIds = activeDays.map((d) => d.id);
    const [moved] = orderedIds.splice(index, 1);
    orderedIds.splice(targetIndex, 0, moved);

    try {
        isReorderingDays = true;
        const res = await window.TripUI.apiFetch(
            `/api/trips/${encodeURIComponent(activeTrip.id)}/days/reorder`,
            {
                method: 'PUT',
                body: JSON.stringify({ orderedDayIds: orderedIds }),
            }
        );
        activeDays = res.data?.days || activeDays;
        renderDaysList(activeDays);
        renderSelectedHotelPanel();
        window.TripUI.showBanner('planner-feedback-banner', 'Days reordered successfully.', 'success');
    } catch (err) {
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to reorder days.', 'error');
    } finally {
        isReorderingDays = false;
        renderDaysList(activeDays);
    }
}

// -----------------------------------------------------------------------------
// Activity Editor Actions
// -----------------------------------------------------------------------------

async function openActivityEditor(dayId, activityId) {
    closeDayEditor();
    const panel = document.getElementById('activity-editor-panel');
    const heading = document.getElementById('activity-editor-heading');
    const parentDayInput = document.getElementById('act-parent-day-id');
    const editIdInput = document.getElementById('edit-activity-id');
    const nameInput = document.getElementById('act-name-input');
    const catInput = document.getElementById('act-category-input');
    const startInput = document.getElementById('act-start-input');
    const endInput = document.getElementById('act-end-input');
    const locInput = document.getElementById('act-location-input');
    const costInput = document.getElementById('act-cost-input');
    const descInput = document.getElementById('act-desc-input');
    const latInput = document.getElementById('act-lat-input');
    const lngInput = document.getElementById('act-lng-input');
    const lookupInput = document.getElementById('act-geo-lookup');

    parentDayInput.value = dayId;
    if (lookupInput) lookupInput.value = '';

    if (activityId) {
        try {
            const res = await window.TripUI.apiFetch(`/api/activities/${encodeURIComponent(activityId)}`);
            const act = res.data?.activity;
            const parsed = window.TripUI.parseGeoNotes(act.description);
            heading.textContent = 'Edit Activity';
            editIdInput.value = act.id;
            nameInput.value = act.activityName || '';
            catInput.value = act.category || 'sight';
            startInput.value = act.startTime || '';
            endInput.value = act.endTime || '';
            locInput.value = act.location || '';
            costInput.value = String(act.estimatedCost ?? 0);
            descInput.value = parsed.cleanText || '';
            if (latInput) latInput.value = parsed.latitude !== null ? String(parsed.latitude) : '';
            if (lngInput) lngInput.value = parsed.longitude !== null ? String(parsed.longitude) : '';
        } catch (err) {
            window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to load activity.', 'error');
            return;
        }
    } else {
        heading.textContent = 'Add New Activity';
        editIdInput.value = '';
        nameInput.value = '';
        catInput.value = 'sight';
        startInput.value = '';
        endInput.value = '';
        locInput.value = '';
        costInput.value = '0';
        descInput.value = '';
        if (latInput) latInput.value = '';
        if (lngInput) lngInput.value = '';
    }

    panel.style.display = 'block';
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeActivityEditor() {
    const panel = document.getElementById('activity-editor-panel');
    if (panel) panel.style.display = 'none';
}

async function handleSaveActivity(event) {
    event.preventDefault();
    if (isActivitySubmitting || !activeTrip) return;

    window.TripUI.clearBanner('planner-feedback-banner');

    const dayId = document.getElementById('act-parent-day-id').value;
    const activityId = document.getElementById('edit-activity-id').value;
    const activityName = document.getElementById('act-name-input').value.trim();
    const category = document.getElementById('act-category-input').value;
    const startTime = document.getElementById('act-start-input').value.trim();
    const endTime = document.getElementById('act-end-input').value.trim();
    const location = document.getElementById('act-location-input').value.trim();
    const estimatedCost = parseFloat(document.getElementById('act-cost-input').value || '0');
    const rawDesc = document.getElementById('act-desc-input').value.trim();
    const actLat = document.getElementById('act-lat-input')?.value;
    const actLng = document.getElementById('act-lng-input')?.value;
    const description = window.TripUI.encodeGeoNotes(rawDesc, actLat, actLng);

    if (!activityName) {
        window.TripUI.showBanner('planner-feedback-banner', 'Activity name is required.', 'error');
        return;
    }

    if (startTime && endTime && endTime < startTime) {
        window.TripUI.showBanner('planner-feedback-banner', 'Activity end time cannot be earlier than start time.', 'error');
        return;
    }

    if (!Number.isFinite(estimatedCost) || estimatedCost < 0) {
        window.TripUI.showBanner('planner-feedback-banner', 'Estimated cost cannot be negative.', 'error');
        return;
    }

    const payload = {
        activityName,
        category,
        startTime: startTime || null,
        endTime: endTime || null,
        location: location || null,
        estimatedCost,
        description,
    };

    const submitBtn = document.getElementById('btn-submit-activity');
    const origText = submitBtn ? submitBtn.textContent : 'Save Activity';

    try {
        isActivitySubmitting = true;
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Saving...';
        }

        if (activityId) {
            await window.TripUI.apiFetch(`/api/activities/${encodeURIComponent(activityId)}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
            });
            window.TripUI.showBanner('planner-feedback-banner', 'Activity updated successfully.', 'success');
        } else {
            await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(dayId)}/activities`, {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            window.TripUI.showBanner('planner-feedback-banner', 'Activity added to itinerary.', 'success');
        }

        closeActivityEditor();

        const actRes = await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(dayId)}/activities`);
        const updatedActivities = actRes.data?.activities || [];
        const dayIndex = activeDays.findIndex((d) => d.id === dayId);
        if (dayIndex !== -1) {
            activeDays[dayIndex].activities = updatedActivities;
            renderDaysList(activeDays);
        } else {
            await loadTripDetails(activeTrip.id);
        }
    } catch (err) {
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to save activity.', 'error');
    } finally {
        isActivitySubmitting = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = origText;
        }
    }
}

async function handleDeleteActivity(act, dayId, btnEl) {
    if (!confirm(`Delete activity "${act.activityName}"?`)) {
        return;
    }

    try {
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Deleting...';
        }

        await window.TripUI.apiFetch(`/api/activities/${encodeURIComponent(act.id)}`, {
            method: 'DELETE',
        });

        window.TripUI.showBanner('planner-feedback-banner', `Activity "${act.activityName}" removed.`, 'success');

        const actRes = await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(dayId)}/activities`);
        const dayIndex = activeDays.findIndex((d) => d.id === dayId);
        if (dayIndex !== -1) {
            activeDays[dayIndex].activities = actRes.data?.activities || [];
            renderDaysList(activeDays);
        }
    } catch (err) {
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to delete activity.', 'error');
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = 'Delete';
        }
    }
}


// -----------------------------------------------------------------------------
// Worldwide Multi-Destination Stops & Global Place Autocomplete
// -----------------------------------------------------------------------------

function initPlannerGlobalSearch() {
    const input = document.getElementById('planner-global-place-search');
    const dropdown = document.getElementById('planner-place-suggestions');
    if (!input || !dropdown || !window.TripUI) return;

    const runSearch = window.TripUI.debounce(async (query) => {
        if (query.length < 2) {
            dropdown.style.display = 'none';
            return;
        }
        try {
            const res = await window.TripUI.apiFetch(`/api/geo/search?q=${encodeURIComponent(query)}&limit=7`);
            const places = res.data?.places || [];
            dropdown.innerHTML = '';

            if (places.length === 0) {
                const row = document.createElement('div');
                row.className = 'planner-suggest-row';
                row.style.color = 'var(--text-light)';
                row.textContent = 'No worldwide matches found.';
                dropdown.appendChild(row);
                dropdown.style.display = 'block';
                return;
            }

            places.forEach((place) => {
                const row = document.createElement('div');
                row.className = 'planner-suggest-row';

                const strong = document.createElement('strong');
                strong.style.display = 'block';
                strong.textContent = place.name;

                const sub = document.createElement('span');
                sub.style.cssText = 'font-size:0.76rem; color:var(--text-light);';
                sub.textContent = place.formattedAddress;

                row.appendChild(strong);
                row.appendChild(sub);
                row.addEventListener('click', () => {
                    input.value = '';
                    dropdown.style.display = 'none';
                    const stops = window.TripUI.addToTripBasket(place);
                    applyStopsToTripForm(stops);
                    renderPlannerMultiStops();
                    renderTripRouteCard();
                    window.TripUI.showToast(`Added "${place.name}" to trip stops.`, 'success');
                });
                dropdown.appendChild(row);
            });
            dropdown.style.display = 'block';
        } catch (err) {
            console.warn('Planner global search error:', err);
        }
    }, 280);

    input.addEventListener('input', (e) => runSearch(e.target.value.trim()));
    document.addEventListener('click', (e) => {
        if (e.target !== input && !dropdown.contains(e.target)) {
            dropdown.style.display = 'none';
        }
    });
}

function initActivityGeoLookup() {
    const input = document.getElementById('act-geo-lookup');
    const dropdown = document.getElementById('act-geo-suggestions');
    if (!input || !dropdown || !window.TripUI) return;

    const runSearch = window.TripUI.debounce(async (query) => {
        if (query.length < 2) {
            dropdown.style.display = 'none';
            return;
        }
        try {
            const res = await window.TripUI.apiFetch(`/api/geo/search?q=${encodeURIComponent(query)}&limit=6`);
            const places = res.data?.places || [];
            dropdown.innerHTML = '';

            places.forEach((place) => {
                const row = document.createElement('div');
                row.className = 'planner-suggest-row';

                const strong = document.createElement('strong');
                strong.style.display = 'block';
                strong.textContent = place.name;

                const sub = document.createElement('span');
                sub.style.cssText = 'font-size:0.76rem; color:var(--text-light);';
                sub.textContent = `${place.formattedAddress} (${place.latitude.toFixed(3)}, ${place.longitude.toFixed(3)})`;

                row.appendChild(strong);
                row.appendChild(sub);
                row.addEventListener('click', () => {
                    document.getElementById('act-name-input').value = place.name.slice(0, 150);
                    document.getElementById('act-location-input').value = (place.formattedAddress || place.city || place.name).slice(0, 255);
                    document.getElementById('act-lat-input').value = String(place.latitude);
                    document.getElementById('act-lng-input').value = String(place.longitude);

                    const catSelect = document.getElementById('act-category-input');
                    if (catSelect) {
                        if (place.category === 'food') catSelect.value = 'dining';
                        else if (place.category === 'lodging') catSelect.value = 'lodging';
                        else if (place.category === 'historical') catSelect.value = 'sight';
                        else catSelect.value = 'tourism';
                    }

                    input.value = place.name;
                    dropdown.style.display = 'none';
                });
                dropdown.appendChild(row);
            });

            dropdown.style.display = places.length ? 'block' : 'none';
        } catch (err) {
            console.warn('Activity lookup error:', err);
        }
    }, 280);

    input.addEventListener('input', (e) => runSearch(e.target.value.trim()));
    document.addEventListener('click', (e) => {
        if (e.target !== input && !dropdown.contains(e.target)) {
            dropdown.style.display = 'none';
        }
    });
}

function applyStopsToTripForm(stops) {
    if (!stops || stops.length === 0) return;
    const destInput = document.getElementById('dest-input');
    const countryInput = document.getElementById('country-input');
    const nameInput = document.getElementById('trip-name-input');

    const destRoute = stops.map((s) => s.city || s.name).filter(Boolean);
    const uniqueCountries = Array.from(new Set(stops.map((s) => s.country).filter(Boolean)));
    const firstCountryCode = stops.find((s) => s.countryCode)?.countryCode || '';

    if (!activeTrip && destInput) {
        destInput.value = destRoute.join(' → ').slice(0, 150);
    }
    if (!activeTrip && countryInput && uniqueCountries.length > 0) {
        countryInput.value = (uniqueCountries.length === 1 ? uniqueCountries[0] : uniqueCountries.join(', ')).slice(0, 100);
    }
    if (!activeTrip && nameInput && !nameInput.value) {
        nameInput.value = `${destRoute.slice(0, 3).join(' & ')} Journey`.slice(0, 150);
    }
    if (!activeTrip) {
        if (firstCountryCode) selectedDestinationCountryCode = firstCountryCode.toUpperCase();
        applyAutomaticCountryCurrency({
            countryCode: firstCountryCode,
            countryName: uniqueCountries[0] || '',
            animate: true,
        });
    }
}

function renderPlannerMultiStops() {
    const container = document.getElementById('multi-dest-stops-list');
    if (!container || !window.TripUI) return;

    const stops = window.TripUI.getTripBasket();
    container.innerHTML = '';
    if (stops.length === 0) return;

    stops.forEach((stop, idx) => {
        const pill = document.createElement('div');
        pill.className = 'stop-item-pill';

        const left = document.createElement('div');
        left.style.minWidth = '0';
        const title = document.createElement('strong');
        title.style.cssText = 'display:block; color:var(--tp-navy); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';
        title.textContent = `${idx + 1}. ${stop.name}`;
        const coords = document.createElement('span');
        coords.style.cssText = 'font-size:0.72rem; color:var(--text-light);';
        coords.textContent = `${stop.country || 'World'} · ${Number(stop.latitude).toFixed(2)}, ${Number(stop.longitude).toFixed(2)}`;
        left.appendChild(title);
        left.appendChild(coords);

        const right = document.createElement('div');
        right.style.cssText = 'display:flex; gap:0.25rem; flex-shrink:0;';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'tp-btn-sm';
        upBtn.textContent = '↑';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', () => {
            const updated = window.TripUI.moveTripBasketItem(idx, -1);
            applyStopsToTripForm(updated);
            renderPlannerMultiStops();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'tp-btn-sm tp-btn-danger';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', () => {
            const updated = window.TripUI.removeFromTripBasket(idx);
            applyStopsToTripForm(updated);
            renderPlannerMultiStops();
        });

        right.appendChild(upBtn);
        right.appendChild(delBtn);
        pill.appendChild(left);
        pill.appendChild(right);
        container.appendChild(pill);
    });
}

function renderTripRouteCard() {
    const card = document.getElementById('trip-route-stops-card');
    if (!card || !activeTrip || !window.TripUI) return;

    const basketStops = window.TripUI.getTripBasket();
    const mappedDays = activeDays
        .map((d) => ({ day: d, geo: window.TripUI.parseGeoNotes(d.description) }))
        .filter((x) => x.geo.latitude !== null && x.geo.longitude !== null);

    if (basketStops.length === 0 && mappedDays.length === 0) {
        card.style.display = 'none';
        return;
    }

    card.style.display = 'block';
    card.innerHTML = '';

    const top = document.createElement('div');
    top.style.cssText = 'display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;';

    const titleWrap = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.style.cssText = 'font-size:1rem; color:var(--tp-navy); margin:0;';
    h3.textContent = 'Trip Destinations & Map Coordinates';
    const sub = document.createElement('p');
    sub.style.cssText = 'font-size:0.82rem; color:var(--text-light); margin-top:0.15rem;';
    sub.textContent = `${mappedDays.length} geo-tagged day(s) in database${basketStops.length ? ` • ${basketStops.length} staged stop(s) ready to assign` : ''}`;
    titleWrap.appendChild(h3);
    titleWrap.appendChild(sub);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex; gap:0.5rem; flex-wrap:wrap;';

    if (basketStops.length > 0) {
        const assignBtn = document.createElement('button');
        assignBtn.type = 'button';
        assignBtn.className = 'tp-btn-sm tp-btn-primary';
        assignBtn.textContent = `Add ${basketStops.length} Staged Stop(s) as Days`;
        assignBtn.addEventListener('click', () => addStagedStopsAsDays(basketStops));
        actions.appendChild(assignBtn);
    }

    const mapBtn = document.createElement('a');
    mapBtn.href = `map.html?tripId=${encodeURIComponent(activeTrip.id)}`;
    mapBtn.className = 'tp-btn-sm';
    mapBtn.textContent = 'Open Full Trip Map →';
    actions.appendChild(mapBtn);

    top.appendChild(titleWrap);
    top.appendChild(actions);
    card.appendChild(top);
}

async function addStagedStopsAsDays(stops) {
    if (!activeTrip || !stops.length) return;
    try {
        for (const stop of stops) {
            await window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(activeTrip.id)}/days`, {
                method: 'POST',
                body: JSON.stringify({
                    title: `${stop.name}${stop.country ? ` (${stop.country})` : ''}`.slice(0, 150),
                    description: window.TripUI.encodeGeoNotes(
                        stop.formattedAddress || `Exploring ${stop.name}`,
                        stop.latitude,
                        stop.longitude
                    ),
                }),
            });
            await window.TripUI.savePlaceToServer(stop).catch(() => null);
        }
        window.TripUI.clearTripBasket();
        renderPlannerMultiStops();
        window.TripUI.showBanner('planner-feedback-banner', `Added ${stops.length} destination stop(s) with coordinates to your itinerary.`, 'success');
        await loadTripDetails(activeTrip.id);
    } catch (err) {
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to add destination stops.', 'error');
    }
}

// -----------------------------------------------------------------------------
// Selected Accommodation Handoff (from Hotels Discovery -> AI Planner)
// -----------------------------------------------------------------------------

function isSafePlannerExternalUrl(raw) {
    if (!raw || typeof raw !== 'string') return false;
    try {
        const parsed = new URL(raw.trim());
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

function parseSelectedHotelFromUrl(urlParams) {
    if (!urlParams) return null;
    const rawName = (urlParams.get('hotelName') || '').trim();
    if (!rawName) return null;

    const rawLat = urlParams.get('hotelLat');
    const rawLng = urlParams.get('hotelLng');
    const parsedLat = rawLat !== null && rawLat !== '' ? Number(rawLat) : NaN;
    const parsedLng = rawLng !== null && rawLng !== '' ? Number(rawLng) : NaN;
    const coordsValid = window.TripUI?.isValidCoordinate
        ? window.TripUI.isValidCoordinate(parsedLat, parsedLng)
        : Number.isFinite(parsedLat) &&
          Number.isFinite(parsedLng) &&
          parsedLat >= -90 &&
          parsedLat <= 90 &&
          parsedLng >= -180 &&
          parsedLng <= 180 &&
          !(parsedLat === 0 && parsedLng === 0);

    const rawWebsite = (urlParams.get('hotelWebsite') || '').trim();
    const safeWebsite = isSafePlannerExternalUrl(rawWebsite) ? rawWebsite : null;

    return {
        name: rawName.slice(0, 150),
        latitude: coordsValid ? parsedLat : null,
        longitude: coordsValid ? parsedLng : null,
        address: (urlParams.get('hotelAddress') || '').trim().slice(0, 255) || null,
        category: (urlParams.get('hotelCategory') || 'Hotel').trim().slice(0, 60) || 'Hotel',
        website: safeWebsite,
        osmId: (urlParams.get('hotelOsmId') || '').trim().slice(0, 80) || null,
        dest: (urlParams.get('dest') || '').trim().slice(0, 150) || null,
    };
}

function buildSelectedHotelNotes(hotel) {
    const parts = [];
    if (hotel.category) parts.push(`Category: ${hotel.category}`);
    if (hotel.osmId) parts.push(`OSM: ${hotel.osmId}`);
    if (hotel.website) parts.push(`Website: ${hotel.website}`);
    return parts.join(' · ');
}

function clearSelectedHotel() {
    pendingSelectedHotel = null;
    const panel = document.getElementById('selected-hotel-panel');
    if (panel) {
        panel.style.display = 'none';
        panel.innerHTML = '';
    }
}

function renderSelectedHotelPanel() {
    const panel = document.getElementById('selected-hotel-panel');
    if (!panel) return;

    if (!pendingSelectedHotel) {
        panel.style.display = 'none';
        panel.innerHTML = '';
        return;
    }

    const hotel = pendingSelectedHotel;
    panel.style.display = 'block';
    panel.innerHTML = '';

    // Header row
    const header = document.createElement('div');
    header.className = 'selected-hotel-header';

    const titleBlock = document.createElement('div');
    const eyebrow = document.createElement('span');
    eyebrow.className = 'tp-eyebrow tp-eyebrow-blue';
    eyebrow.textContent = 'Selected Accommodation';
    titleBlock.appendChild(eyebrow);

    const titleRow = document.createElement('div');
    titleRow.className = 'selected-hotel-title-row';

    const heading = document.createElement('h2');
    heading.style.cssText = 'font-size:1.2rem; color:var(--tp-navy); margin:0;';
    heading.textContent = hotel.name;
    titleRow.appendChild(heading);

    const catBadge = document.createElement('span');
    catBadge.className = 'tp-badge tp-badge-active';
    catBadge.textContent = hotel.category;
    titleRow.appendChild(catBadge);

    titleBlock.appendChild(titleRow);

    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'tp-btn-sm';
    dismissBtn.textContent = 'Dismiss';
    dismissBtn.addEventListener('click', clearSelectedHotel);

    header.appendChild(titleBlock);
    header.appendChild(dismissBtn);
    panel.appendChild(header);

    // Metadata row
    const meta = document.createElement('div');
    meta.className = 'selected-hotel-meta';

    const locationText = hotel.address || hotel.dest;
    if (locationText) {
        const locSpan = document.createElement('span');
        locSpan.textContent = `Location: ${locationText}`;
        meta.appendChild(locSpan);
    }

    if (hotel.website) {
        const siteLink = document.createElement('a');
        siteLink.href = hotel.website;
        siteLink.target = '_blank';
        siteLink.rel = 'noopener noreferrer';
        siteLink.style.cssText = 'color:var(--primary); font-weight:700; text-decoration:underline;';
        siteLink.textContent = 'Visit Official Website ↗';
        meta.appendChild(siteLink);
    }

    if (hotel.latitude !== null && hotel.longitude !== null) {
        const coordSpan = document.createElement('span');
        coordSpan.className = 'selected-hotel-secondary';
        coordSpan.textContent = `Lat ${hotel.latitude.toFixed(4)}, Lng ${hotel.longitude.toFixed(4)}`;
        meta.appendChild(coordSpan);
    }

    if (hotel.osmId) {
        const osmSpan = document.createElement('span');
        osmSpan.className = 'selected-hotel-secondary';
        osmSpan.textContent = `OpenStreetMap ID: ${hotel.osmId}`;
        meta.appendChild(osmSpan);
    }

    panel.appendChild(meta);

    // Controls / user guidance row (never silently creates a trip or activity)
    const controls = document.createElement('div');
    controls.className = 'selected-hotel-controls';

    if (!plannerUser) {
        const note = document.createElement('p');
        note.className = 'selected-hotel-status-note';
        note.textContent = 'Sign in to add this accommodation to an existing trip or create a new itinerary.';
        controls.appendChild(note);

        const loginBtn = document.createElement('a');
        loginBtn.href = `login.html?redirect=${encodeURIComponent(`planner.html${window.location.search}`)}`;
        loginBtn.className = 'tp-btn-sm tp-btn-primary';
        loginBtn.textContent = 'Sign In to Add Hotel →';
        controls.appendChild(loginBtn);
    } else if (activeTrip && Array.isArray(activeDays) && activeDays.length > 0) {
        const daySelect = document.createElement('select');
        daySelect.id = 'selected-hotel-day-select';
        daySelect.className = 'form-control';
        daySelect.setAttribute('aria-label', 'Choose itinerary day for accommodation');

        activeDays.forEach((d) => {
            const opt = document.createElement('option');
            opt.value = d.id;
            opt.textContent = `Day ${d.dayNumber}: ${d.title}`;
            daySelect.appendChild(opt);
        });
        controls.appendChild(daySelect);

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.id = 'btn-add-selected-hotel';
        addBtn.className = 'tp-btn-sm tp-btn-primary';
        addBtn.textContent = 'Add Hotel to Selected Day';
        addBtn.disabled = isAddingSelectedHotel;
        addBtn.addEventListener('click', () => handleAddSelectedHotelToDay(daySelect.value));
        controls.appendChild(addBtn);

        const customizeBtn = document.createElement('button');
        customizeBtn.type = 'button';
        customizeBtn.className = 'tp-btn-sm';
        customizeBtn.textContent = 'Customize Details';
        customizeBtn.addEventListener('click', () => openActivityEditorForSelectedHotel(daySelect.value));
        controls.appendChild(customizeBtn);
    } else if (activeTrip) {
        const note = document.createElement('p');
        note.className = 'selected-hotel-status-note';
        note.textContent = `Trip "${activeTrip.tripName}" has no itinerary days yet. Add a day first to attach this accommodation.`;
        controls.appendChild(note);

        const addDayBtn = document.createElement('button');
        addDayBtn.type = 'button';
        addDayBtn.className = 'tp-btn-sm tp-btn-primary';
        addDayBtn.textContent = '+ Add Day 1';
        addDayBtn.addEventListener('click', () => openDayEditor(null));
        controls.appendChild(addDayBtn);
    } else {
        const note = document.createElement('p');
        note.className = 'selected-hotel-status-note';
        note.textContent =
            userTripsCache.length > 0
                ? 'Select a saved trip from the selector on the left (or create a new trip) to add this accommodation to an itinerary day.'
                : 'Create your trip using the form on the left first, then add this accommodation to any day of your itinerary.';
        controls.appendChild(note);

        const focusBtn = document.createElement('button');
        focusBtn.type = 'button';
        focusBtn.className = 'tp-btn-sm tp-btn-primary';
        focusBtn.textContent = userTripsCache.length > 0 ? 'Choose / Create Trip' : 'Start Creating Trip';
        focusBtn.addEventListener('click', () => {
            const targetInput =
                userTripsCache.length > 0
                    ? document.getElementById('saved-trips-select')
                    : document.getElementById('trip-name-input');
            if (targetInput) {
                targetInput.focus();
                targetInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
        controls.appendChild(focusBtn);
    }

    panel.appendChild(controls);
}

async function handleAddSelectedHotelToDay(dayId) {
    if (!pendingSelectedHotel || !activeTrip || !dayId || isAddingSelectedHotel) return;

    const hotel = pendingSelectedHotel;
    const btn = document.getElementById('btn-add-selected-hotel');
    const targetDay = activeDays.find((d) => d.id === dayId);
    const notesText = buildSelectedHotelNotes(hotel);
    const encodedDescription = window.TripUI?.encodeGeoNotes
        ? window.TripUI.encodeGeoNotes(notesText, hotel.latitude, hotel.longitude)
        : notesText || null;

    const payload = {
        activityName: hotel.name,
        category: 'lodging',
        startTime: null,
        endTime: null,
        location: hotel.address || hotel.dest || null,
        estimatedCost: 0,
        description: encodedDescription,
    };

    try {
        isAddingSelectedHotel = true;
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Adding...';
        }

        await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(dayId)}/activities`, {
            method: 'POST',
            body: JSON.stringify(payload),
        });

        const actRes = await window.TripUI.apiFetch(`/api/days/${encodeURIComponent(dayId)}/activities`);
        const updatedActivities = actRes.data?.activities || [];
        const dayIndex = activeDays.findIndex((d) => d.id === dayId);
        if (dayIndex !== -1) {
            activeDays[dayIndex].activities = updatedActivities;
            renderDaysList(activeDays);
        }

        const dayLabel = targetDay ? `Day ${targetDay.dayNumber}` : 'selected day';
        window.TripUI.showBanner(
            'planner-feedback-banner',
            `Added "${hotel.name}" as lodging to ${dayLabel} of "${activeTrip.tripName}".`,
            'success'
        );
        window.TripUI.showToast?.(`"${hotel.name}" added to ${dayLabel}.`, 'success');
    } catch (err) {
        window.TripUI.showBanner('planner-feedback-banner', err.message || 'Failed to add hotel to itinerary day.', 'error');
    } finally {
        isAddingSelectedHotel = false;
        renderSelectedHotelPanel();
    }
}

async function openActivityEditorForSelectedHotel(dayId) {
    if (!pendingSelectedHotel || !dayId) return;
    await openActivityEditor(dayId, null);

    const hotel = pendingSelectedHotel;
    const heading = document.getElementById('activity-editor-heading');
    const nameInput = document.getElementById('act-name-input');
    const catInput = document.getElementById('act-category-input');
    const locInput = document.getElementById('act-location-input');
    const descInput = document.getElementById('act-desc-input');
    const latInput = document.getElementById('act-lat-input');
    const lngInput = document.getElementById('act-lng-input');

    if (heading) heading.textContent = `Add Accommodation: ${hotel.name}`;
    if (nameInput) nameInput.value = hotel.name;
    if (catInput) catInput.value = 'lodging';
    if (locInput) locInput.value = hotel.address || hotel.dest || '';
    if (descInput) descInput.value = buildSelectedHotelNotes(hotel);
    if (latInput) latInput.value = hotel.latitude !== null ? String(hotel.latitude) : '';
    if (lngInput) lngInput.value = hotel.longitude !== null ? String(hotel.longitude) : '';
}
