/**
 * TripPlanner 2.0 - Budget & Expense Management Controller
 * Path: js/budget.js
 */

const colorPalette = {
    hotel: '#1d4ed8',
    flight: '#0d9488',
    food: '#f97316',
    transport: '#7c3aed',
    activities: '#16a34a',
    shopping: '#ec4899',
    extra: '#64748b'
};

let budgetUser = null;
let activeBudgetTripId = null;
let activeBudgetCurrency = 'USD';
let serverTripCurrency = 'USD';
let activeBudgetPayload = null;
let activeTripExpenses = [];
let isSavingBudget = false;
let isSavingExpense = false;

document.addEventListener('DOMContentLoaded', async () => {
    // Render estimator currency & chart immediately while session verification runs in parallel
    const params = new URLSearchParams(window.location.search);
    const storedDest = window.TripUI?.getSelectedDestination?.();
    const detected = window.TripUI?.resolveCurrencyForCountry?.({
        countryCode: params.get('countryCode') || storedDest?.countryCode || '',
        countryName: params.get('country') || params.get('dest') || storedDest?.country || '',
    });
    if (detected?.code) {
        activeBudgetCurrency = detected.code;
        const currSelect = document.getElementById('budget-currency-select');
        if (currSelect) {
            window.TripUI.ensureCurrencyOption(currSelect, detected.code);
            currSelect.value = detected.code;
        }
    }
    syncCurrencyLabels(activeBudgetCurrency, false);
    calculateFinancials();

    if (window.TripUI) {
        budgetUser = await window.TripUI.syncNavbarSession();
    }

    if (!budgetUser) {
        const authBanner = document.getElementById('budget-auth-banner');
        if (authBanner) authBanner.style.display = 'block';
        return;
    }

    await initializeAuthenticatedBudgetWorkspace();
});

async function initializeAuthenticatedBudgetWorkspace() {
    const tripBar = document.getElementById('budget-trip-bar');
    const saveBudgetBtn = document.getElementById('btn-save-budget');
    const modePill = document.getElementById('budget-mode-pill');
    const ledgerSection = document.getElementById('expenses-ledger-section');
    const breakdownWrap = document.getElementById('category-breakdown-wrapper');

    if (tripBar) tripBar.style.display = 'flex';
    if (saveBudgetBtn) {
        saveBudgetBtn.style.display = 'inline-flex';
        saveBudgetBtn.disabled = false;
    }
    if (modePill) {
        modePill.textContent = 'Trip Synced';
        modePill.className = 'tp-badge tp-badge-active';
    }
    if (ledgerSection) ledgerSection.style.display = 'block';
    if (breakdownWrap) breakdownWrap.style.display = 'block';

    try {
        const res = await window.TripUI.apiFetch('/api/trips?sortBy=createdAt&order=desc');
        const trips = res.data?.trips || [];
        const selectEl = document.getElementById('budget-trip-select');

        if (!selectEl) return;
        selectEl.innerHTML = '';

        if (trips.length === 0) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = 'No trips found — Create one in Planner';
            selectEl.appendChild(opt);
            window.TripUI.showBanner(
                'budget-feedback-banner',
                'Create a trip in the Trip Planner first to save trip budgets and track real expenses.',
                'info'
            );
            if (saveBudgetBtn) saveBudgetBtn.disabled = true;
            if (ledgerSection) ledgerSection.style.display = 'none';
            if (breakdownWrap) breakdownWrap.style.display = 'none';
            calculateFinancials();
            return;
        }

        trips.forEach((t) => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.textContent = `${t.tripName} (${t.destination}, ${t.currency})`;
            selectEl.appendChild(opt);
        });

        const urlTripId = new URLSearchParams(window.location.search).get('tripId');
        const targetId =
            urlTripId && trips.some((t) => t.id === urlTripId) ? urlTripId : trips[0].id;

        selectEl.value = targetId;
        await loadTripBudgetAndExpenses(targetId);
    } catch (err) {
        if (err.status === 401) {
            window.location.href = 'login.html?redirect=budget.html';
            return;
        }
        window.TripUI.showBanner('budget-feedback-banner', err.message || 'Failed to load trips.', 'error');
    }
}

async function handleBudgetTripChange(tripId) {
    window.TripUI.clearBanner('budget-feedback-banner');
    resetExpenseForm();
    if (!tripId) return;
    try {
        const url = new URL(window.location.href);
        url.searchParams.set('tripId', tripId);
        window.history.replaceState({}, '', url.toString());
    } catch {
        // Ignore history restrictions
    }
    await loadTripBudgetAndExpenses(tripId);
}

function handleBudgetCurrencyChange(newCurrency) {
    const nextCode = (newCurrency || 'USD').toUpperCase();

    if (budgetUser && activeBudgetTripId) {
        const hasRecordedExpenses =
            activeTripExpenses.length > 0 ||
            (activeBudgetPayload?.actualSpending?.expenseCount || 0) > 0;

        if (hasRecordedExpenses && nextCode !== serverTripCurrency) {
            const currSelect = document.getElementById('budget-currency-select');
            if (currSelect) currSelect.value = serverTripCurrency;
            window.TripUI?.showBanner(
                'budget-feedback-banner',
                `This trip already has expenses recorded in ${serverTripCurrency}. Delete or keep expenses in ${serverTripCurrency} to maintain accurate totals.`,
                'warning'
            );
            return;
        }

        activeBudgetCurrency = nextCode;
        syncCurrencyLabels(activeBudgetCurrency);
        renderExpensesList(activeTripExpenses);
        if (activeBudgetPayload) {
            renderBackendBudgetMetrics({
                ...activeBudgetPayload,
                currency: activeBudgetCurrency,
            });
        }
        if (nextCode !== serverTripCurrency) {
            window.TripUI?.showBanner(
                'budget-feedback-banner',
                `Currency changed to ${activeBudgetCurrency}. Click "Save Budget Allocations" to apply it to this trip.`,
                'info'
            );
        }
        return;
    }

    activeBudgetCurrency = nextCode;
    syncCurrencyLabels(activeBudgetCurrency);
    calculateFinancials();
}

function syncCurrencyLabels(currency, animate = true) {
    const code = (currency || 'USD').toUpperCase();
    const meta = window.TripUI?.getCurrencyMeta
        ? window.TripUI.getCurrencyMeta(code)
        : { code, symbol: code, shortLabel: code };
    const displayLabel = meta.shortLabel || code;

    document.querySelectorAll('[data-curr-label]').forEach((el) => {
        const changed = el.textContent !== displayLabel;
        el.textContent = displayLabel;
        if (animate && changed) {
            el.classList.remove('is-updated');
            void el.offsetWidth;
            el.classList.add('is-updated');
            setTimeout(() => el.classList.remove('is-updated'), 650);
        }
    });

    const expCode = budgetUser && activeBudgetTripId ? serverTripCurrency : code;
    const expMeta = window.TripUI?.getCurrencyMeta
        ? window.TripUI.getCurrencyMeta(expCode)
        : { code: expCode, shortLabel: expCode };
    const expBadge = document.getElementById('expense-currency-badge');
    if (expBadge) expBadge.textContent = expMeta.shortLabel || expCode;

    const decimals = window.TripUI ? window.TripUI.getCurrencyDecimals(code) : 2;
    const stepVal = decimals === 0 ? '1' : decimals === 3 ? '0.001' : '0.01';
    const expAmtInput = document.getElementById('expense-amount');
    if (expAmtInput) expAmtInput.step = stepVal;
}

async function loadTripBudgetAndExpenses(tripId) {
    activeBudgetTripId = tripId;

    const saveBudgetBtn = document.getElementById('btn-save-budget');
    const ledgerSection = document.getElementById('expenses-ledger-section');
    const breakdownWrap = document.getElementById('category-breakdown-wrapper');
    if (saveBudgetBtn) saveBudgetBtn.disabled = false;
    if (ledgerSection) ledgerSection.style.display = 'block';
    if (breakdownWrap) breakdownWrap.style.display = 'block';

    const plannerLink = document.getElementById('budget-open-planner-link');
    if (plannerLink) {
        plannerLink.href = `planner.html?tripId=${encodeURIComponent(tripId)}`;
    }

    try {
        const [budgetRes] = await Promise.all([
            window.TripUI.apiFetch(`/api/trips/${encodeURIComponent(tripId)}/budget`),
            loadTripExpenses(tripId),
        ]);

        const data = budgetRes.data;
        activeBudgetPayload = data;
        activeBudgetCurrency = (data.currency || 'USD').toUpperCase();
        serverTripCurrency = activeBudgetCurrency;

        const currSelect = document.getElementById('budget-currency-select');
        if (currSelect) {
            window.TripUI?.ensureCurrencyOption?.(currSelect, activeBudgetCurrency);
            currSelect.value = activeBudgetCurrency;
        }
        syncCurrencyLabels(activeBudgetCurrency, true);

        const alloc = data.allocatedBudget;
        document.getElementById('input-limit').value = String(alloc.totalEstimatedCost ?? 0);
        document.getElementById('exp-hotel').value = String(alloc.accommodationCost ?? 0);
        document.getElementById('exp-flight').value = String(alloc.flightCost ?? 0);
        document.getElementById('exp-food').value = String(alloc.foodCost ?? 0);
        document.getElementById('exp-transport').value = String(alloc.transportCost ?? 0);
        document.getElementById('exp-activities').value = String(alloc.activitiesCost ?? 0);
        document.getElementById('exp-shopping').value = String(alloc.shoppingCost ?? 0);
        document.getElementById('exp-extra').value = String(alloc.miscellaneousCost ?? 0);

        renderBackendBudgetMetrics(data);
    } catch (err) {
        if (err.status === 401) {
            window.location.href = `login.html?redirect=${encodeURIComponent('budget.html?tripId=' + tripId)}`;
            return;
        }
        window.TripUI.showBanner('budget-feedback-banner', err.message || 'Failed to load budget data.', 'error');
    }
}

function renderBackendBudgetMetrics(data) {
    const currency = data.currency || activeBudgetCurrency || 'USD';
    const summary = data.summary;
    const actualByCategory = data.actualSpending?.byCategory || {};
    const alloc = data.allocatedBudget || {};

    document.getElementById('val-total').innerText = window.TripUI.formatMoney(summary.totalAllocatedBudget, currency);
    document.getElementById('val-spent').innerText = window.TripUI.formatMoney(summary.totalActualExpenses, currency);

    const remainingValEl = document.getElementById('val-remaining');
    const remainingContainer = document.getElementById('remaining-container');
    remainingValEl.innerText = window.TripUI.formatMoney(summary.remainingBudget, currency);

    if (summary.isOverBudget || summary.remainingBudget < 0) {
        remainingContainer.style.backgroundColor = '#fef2f2';
        remainingContainer.style.borderColor = '#fca5a5';
        remainingValEl.style.color = '#dc2626';
    } else {
        remainingContainer.style.backgroundColor = '#f0fdf4';
        remainingContainer.style.borderColor = '#bbf7d0';
        remainingValEl.style.color = '#16a34a';
    }

    const utilEl = document.getElementById('val-utilization');
    const utilBar = document.getElementById('budget-utilization-bar');
    const pct = Number(summary.utilizationPercentage ?? 0);
    if (utilEl) utilEl.innerText = `${pct}%`;
    if (utilBar) {
        utilBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
        utilBar.style.background = summary.isOverBudget
            ? '#dc2626'
            : pct >= 85
                ? '#f97316'
                : 'linear-gradient(90deg, #1d4ed8 0%, #0d9488 100%)';
    }

    const overWarning = document.getElementById('over-budget-warning');
    if (overWarning) {
        overWarning.style.display = summary.isOverBudget ? 'block' : 'none';
    }

    const actNote = document.getElementById('planned-activities-note');
    if (actNote) {
        actNote.style.display = 'block';
        actNote.textContent = `Estimated cost of scheduled itinerary activities: ${window.TripUI.formatMoney(
            summary.plannedActivitiesCost ?? 0,
            currency
        )} (vs. ${window.TripUI.formatMoney(alloc.activitiesCost ?? 0, currency)} allocated to Activities).`;
    }

    const chartValues = {
        hotel: actualByCategory.hotel?.actual || 0,
        flight: actualByCategory.flight?.actual || 0,
        food: actualByCategory.food?.actual || 0,
        transport: actualByCategory.transport?.actual || 0,
        activities: actualByCategory.activities?.actual || 0,
        shopping: actualByCategory.shopping?.actual || 0,
        extra: actualByCategory.extra?.actual || 0,
    };
    const chartTotal = summary.totalActualExpenses || 0;

    if (chartTotal > 0) {
        renderPieChart(chartValues, chartTotal, currency);
    } else {
        const allocValues = {
            hotel: alloc.accommodationCost || 0,
            flight: alloc.flightCost || 0,
            food: alloc.foodCost || 0,
            transport: alloc.transportCost || 0,
            activities: alloc.activitiesCost || 0,
            shopping: alloc.shoppingCost || 0,
            extra: alloc.miscellaneousCost || 0,
        };
        const allocSum = Object.values(allocValues).reduce((a, b) => a + b, 0);
        renderPieChart(allocValues, allocSum, currency);
    }

    renderCategoryBreakdownTable(actualByCategory, currency);
}

function renderCategoryBreakdownTable(byCategory, currency) {
    const tbody = document.getElementById('category-breakdown-body');
    if (!tbody) return;

    tbody.innerHTML = '';
    const labels = {
        hotel: 'Hotel & Lodging',
        flight: 'Flights & Airfare',
        food: 'Food & Dining',
        transport: 'Local Transport',
        activities: 'Activities & Tours',
        shopping: 'Shopping & Retail',
        extra: 'Miscellaneous',
    };

    Object.entries(labels).forEach(([key, label]) => {
        const item = byCategory[key] || { allocated: 0, actual: 0, remaining: 0, utilizationPercentage: 0 };
        const tr = document.createElement('tr');

        const tdCat = document.createElement('td');
        tdCat.style.fontWeight = '600';
        tdCat.textContent = label;

        const tdAlloc = document.createElement('td');
        tdAlloc.textContent = window.TripUI.formatMoney(item.allocated, currency);

        const tdActual = document.createElement('td');
        tdActual.textContent = window.TripUI.formatMoney(item.actual, currency);

        const tdRem = document.createElement('td');
        tdRem.textContent = window.TripUI.formatMoney(item.remaining, currency);
        tdRem.style.fontWeight = '600';
        if (item.remaining < 0) tdRem.style.color = '#dc2626';

        const tdPct = document.createElement('td');
        const pctVal = Number(item.utilizationPercentage || 0);
        tdPct.textContent = `${pctVal}%`;

        tr.appendChild(tdCat);
        tr.appendChild(tdAlloc);
        tr.appendChild(tdActual);
        tr.appendChild(tdRem);
        tr.appendChild(tdPct);
        tbody.appendChild(tr);
    });
}

function getAllocationInputsSum() {
    const ids = ['exp-hotel', 'exp-flight', 'exp-food', 'exp-transport', 'exp-activities', 'exp-shopping', 'exp-extra'];
    return ids.reduce((acc, id) => {
        const v = parseFloat(document.getElementById(id)?.value);
        return acc + (Number.isFinite(v) && v > 0 ? v : 0);
    }, 0);
}

function updateAuthenticatedAllocationPreview(previewTotalCap) {
    if (!activeBudgetPayload) return;
    const actualSpent = Number(activeBudgetPayload.summary?.totalActualExpenses ?? 0);
    const remaining = previewTotalCap - actualSpent;
    const pct = previewTotalCap > 0 ? Math.round((actualSpent / previewTotalCap) * 1000) / 10 : (actualSpent > 0 ? 100 : 0);
    const isOver = actualSpent > previewTotalCap;

    renderBackendBudgetMetrics({
        ...activeBudgetPayload,
        currency: activeBudgetCurrency,
        summary: {
            ...activeBudgetPayload.summary,
            totalAllocatedBudget: previewTotalCap,
            remainingBudget: remaining,
            utilizationPercentage: pct,
            isOverBudget: isOver,
        },
    });
}

function onTotalLimitInput() {
    if (!budgetUser || !activeBudgetTripId) {
        calculateFinancials();
        return;
    }

    const enteredTotal = Math.max(0, parseFloat(document.getElementById('input-limit')?.value) || 0);
    updateAuthenticatedAllocationPreview(enteredTotal);
}

function onAllocationInput() {
    if (!budgetUser || !activeBudgetTripId) {
        calculateFinancials();
        return;
    }

    const sum = getAllocationInputsSum();
    const decimals = window.TripUI ? window.TripUI.getCurrencyDecimals(activeBudgetCurrency) : 2;
    const limitInput = document.getElementById('input-limit');
    if (limitInput) limitInput.value = sum.toFixed(decimals);
    updateAuthenticatedAllocationPreview(sum);
}

function roundToCurrencyDecimals(value, currency) {
    const decimals = window.TripUI ? window.TripUI.getCurrencyDecimals(currency) : 2;
    const factor = Math.pow(10, decimals);
    return Math.round(Math.max(0, value) * factor) / factor;
}

async function saveTripBudget() {
    if (!activeBudgetTripId || isSavingBudget) return;

    window.TripUI.clearBanner('budget-feedback-banner');

    const targetCurrency = (document.getElementById('budget-currency-select')?.value || activeBudgetCurrency || 'USD').toUpperCase();

    const accommodationCost = roundToCurrencyDecimals(parseFloat(document.getElementById('exp-hotel')?.value) || 0, targetCurrency);
    const flightCost = roundToCurrencyDecimals(parseFloat(document.getElementById('exp-flight')?.value) || 0, targetCurrency);
    const foodCost = roundToCurrencyDecimals(parseFloat(document.getElementById('exp-food')?.value) || 0, targetCurrency);
    const transportCost = roundToCurrencyDecimals(parseFloat(document.getElementById('exp-transport')?.value) || 0, targetCurrency);
    const activitiesCost = roundToCurrencyDecimals(parseFloat(document.getElementById('exp-activities')?.value) || 0, targetCurrency);
    const shoppingCost = roundToCurrencyDecimals(parseFloat(document.getElementById('exp-shopping')?.value) || 0, targetCurrency);
    let miscellaneousCost = roundToCurrencyDecimals(parseFloat(document.getElementById('exp-extra')?.value) || 0, targetCurrency);

    const enteredTotalCap = roundToCurrencyDecimals(parseFloat(document.getElementById('input-limit')?.value) || 0, targetCurrency);
    const categorySum = roundToCurrencyDecimals(
        accommodationCost + flightCost + foodCost + transportCost + activitiesCost + shoppingCost + miscellaneousCost,
        targetCurrency
    );

    // If user directly raised Total Cap Allocation above category sum, place unallocated buffer in Miscellaneous
    if (enteredTotalCap > categorySum) {
        miscellaneousCost = roundToCurrencyDecimals(miscellaneousCost + (enteredTotalCap - categorySum), targetCurrency);
        const extraEl = document.getElementById('exp-extra');
        if (extraEl) extraEl.value = String(miscellaneousCost);
    }

    const payload = {
        accommodationCost,
        flightCost,
        foodCost,
        transportCost,
        activitiesCost,
        shoppingCost,
        miscellaneousCost,
        currency: targetCurrency,
    };

    const btn = document.getElementById('btn-save-budget');
    const origText = btn ? btn.textContent : 'Save Budget Allocations';

    try {
        isSavingBudget = true;
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Saving Allocations...';
        }

        const res = await window.TripUI.apiFetch(
            `/api/trips/${encodeURIComponent(activeBudgetTripId)}/budget`,
            {
                method: 'PUT',
                body: JSON.stringify(payload),
            }
        );

        activeBudgetPayload = res.data;
        activeBudgetCurrency = (res.data.currency || targetCurrency).toUpperCase();
        serverTripCurrency = activeBudgetCurrency;
        syncCurrencyLabels(activeBudgetCurrency);
        document.getElementById('input-limit').value = String(res.data.summary.totalAllocatedBudget);

        renderBackendBudgetMetrics(res.data);
        window.TripUI.showBanner('budget-feedback-banner', 'Budget allocations saved successfully.', 'success');
    } catch (err) {
        if (err.status === 401) {
            window.location.href = `login.html?redirect=${encodeURIComponent('budget.html?tripId=' + activeBudgetTripId)}`;
            return;
        }
        window.TripUI.showBanner('budget-feedback-banner', err.message || 'Failed to save budget allocations.', 'error');
    } finally {
        isSavingBudget = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = origText;
        }
    }
}

// -----------------------------------------------------------------------------
// Expense Ledger CRUD
// -----------------------------------------------------------------------------

async function loadTripExpenses(tripIdOverride = null) {
    const tripId = tripIdOverride || activeBudgetTripId;
    if (!tripId) return;

    const filterCat = document.getElementById('expense-filter-category')?.value || '';
    const sortBy = document.getElementById('expense-sort-by')?.value || 'expenseDate';

    const params = new URLSearchParams({ sortBy, order: 'desc' });
    if (filterCat) params.set('category', filterCat);

    const listContainer = document.getElementById('expenses-ledger-list');
    if (listContainer) {
        listContainer.innerHTML = '<div class="tp-empty-state">Loading expenses...</div>';
    }

    try {
        const res = await window.TripUI.apiFetch(
            `/api/trips/${encodeURIComponent(tripId)}/expenses?${params.toString()}`
        );
        const expenses = res.data?.expenses || [];
        activeTripExpenses = expenses;
        renderExpensesList(expenses);
    } catch (err) {
        if (err.status === 401) {
            window.location.href = `login.html?redirect=${encodeURIComponent('budget.html?tripId=' + tripId)}`;
            return;
        }
        window.TripUI.showBanner('budget-feedback-banner', err.message || 'Failed to load expenses.', 'error');
        if (listContainer) listContainer.innerHTML = '';
    }
}

function renderExpensesList(expenses) {
    const container = document.getElementById('expenses-ledger-list');
    if (!container) return;

    const list = Array.isArray(expenses) ? expenses : activeTripExpenses;
    container.innerHTML = '';

    if (!list || list.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'tp-empty-state';
        empty.textContent = 'No expenses recorded for this selection yet. Use the form above to add an expense.';
        container.appendChild(empty);
        return;
    }

    list.forEach((exp) => {
        const row = document.createElement('div');
        row.className = 'expense-item-row';

        const left = document.createElement('div');
        const topLine = document.createElement('div');
        topLine.style.cssText = 'display:flex; align-items:center; gap:0.55rem; flex-wrap:wrap;';

        const catBadge = document.createElement('span');
        catBadge.className = 'tp-badge tp-badge-active';
        catBadge.textContent = exp.category;

        const descStrong = document.createElement('strong');
        descStrong.style.color = 'var(--tp-navy)';
        descStrong.textContent = exp.description;

        topLine.appendChild(catBadge);
        topLine.appendChild(descStrong);

        const dateDiv = document.createElement('div');
        dateDiv.style.cssText = 'font-size:0.8rem; color:var(--text-light); margin-top:0.25rem;';
        dateDiv.textContent = `Logged ${window.TripUI.formatDate(exp.expenseDate)}`;

        left.appendChild(topLine);
        left.appendChild(dateDiv);

        const right = document.createElement('div');
        right.style.cssText = 'display:flex; align-items:center; gap:0.65rem; flex-wrap:wrap;';

        const amountSpan = document.createElement('strong');
        amountSpan.style.cssText = 'font-size:1.05rem; color:var(--accent-hover);';
        amountSpan.textContent = window.TripUI.formatMoney(exp.amount, exp.currency);

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'tp-btn-sm';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => startEditExpense(exp.id));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'tp-btn-sm tp-btn-danger';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', () => handleDeleteExpense(exp, delBtn));

        right.appendChild(amountSpan);
        right.appendChild(editBtn);
        right.appendChild(delBtn);

        row.appendChild(left);
        row.appendChild(right);
        container.appendChild(row);
    });
}

async function startEditExpense(expenseId) {
    try {
        const res = await window.TripUI.apiFetch(`/api/expenses/${encodeURIComponent(expenseId)}`);
        const exp = res.data?.expense;
        if (!exp) return;

        document.getElementById('edit-expense-id').value = exp.id;
        document.getElementById('expense-category').value = exp.category;
        document.getElementById('expense-description').value = exp.description;
        document.getElementById('expense-amount').value = String(exp.amount);
        document.getElementById('expense-date').value = window.TripUI.toDateInputValue(exp.expenseDate);

        document.getElementById('btn-save-expense').textContent = 'Update Expense';
        document.getElementById('btn-cancel-expense-edit').style.display = 'inline-flex';
        document.getElementById('expense-form').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
        window.TripUI.showBanner('budget-feedback-banner', err.message || 'Failed to load expense.', 'error');
    }
}

function resetExpenseForm() {
    const editIdEl = document.getElementById('edit-expense-id');
    const catEl = document.getElementById('expense-category');
    const descEl = document.getElementById('expense-description');
    const amtEl = document.getElementById('expense-amount');
    const dateEl = document.getElementById('expense-date');
    const btnEl = document.getElementById('btn-save-expense');
    const cancelBtn = document.getElementById('btn-cancel-expense-edit');

    if (editIdEl) editIdEl.value = '';
    if (catEl) catEl.value = 'hotel';
    if (descEl) descEl.value = '';
    if (amtEl) amtEl.value = '';
    if (dateEl) dateEl.value = '';
    if (btnEl) btnEl.textContent = '+ Add Expense';
    if (cancelBtn) cancelBtn.style.display = 'none';
}

async function handleSaveExpense(event) {
    event.preventDefault();
    if (!activeBudgetTripId || isSavingExpense) return;

    window.TripUI.clearBanner('budget-feedback-banner');

    const editId = document.getElementById('edit-expense-id').value;
    const category = document.getElementById('expense-category').value;
    const description = document.getElementById('expense-description').value.trim();
    const rawAmount = parseFloat(document.getElementById('expense-amount').value);
    const dateRaw = document.getElementById('expense-date').value;

    if (!description) {
        window.TripUI.showBanner('budget-feedback-banner', 'Expense description is required.', 'error');
        return;
    }

    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
        window.TripUI.showBanner('budget-feedback-banner', 'Expense amount must be greater than zero.', 'error');
        return;
    }

    const expenseCurrency = serverTripCurrency || activeBudgetCurrency || 'USD';
    const roundedAmount = roundToCurrencyDecimals(rawAmount, expenseCurrency);
    if (roundedAmount <= 0) {
        window.TripUI.showBanner('budget-feedback-banner', 'Expense amount must be greater than zero.', 'error');
        return;
    }

    const payload = {
        category,
        description,
        amount: roundedAmount,
        currency: expenseCurrency,
    };
    if (dateRaw) {
        payload.expenseDate = new Date(`${dateRaw}T00:00:00.000Z`).toISOString();
    }

    const btn = document.getElementById('btn-save-expense');
    let didSucceed = false;

    try {
        isSavingExpense = true;
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Saving...';
        }

        if (editId) {
            await window.TripUI.apiFetch(`/api/expenses/${encodeURIComponent(editId)}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
            });
            window.TripUI.showBanner('budget-feedback-banner', 'Expense updated.', 'success');
        } else {
            await window.TripUI.apiFetch(
                `/api/trips/${encodeURIComponent(activeBudgetTripId)}/expenses`,
                {
                    method: 'POST',
                    body: JSON.stringify(payload),
                }
            );
            window.TripUI.showBanner('budget-feedback-banner', 'Expense added.', 'success');
        }

        didSucceed = true;
        resetExpenseForm();
        await loadTripBudgetAndExpenses(activeBudgetTripId);
    } catch (err) {
        if (err.status === 401) {
            window.location.href = `login.html?redirect=${encodeURIComponent('budget.html?tripId=' + activeBudgetTripId)}`;
            return;
        }
        window.TripUI.showBanner('budget-feedback-banner', err.message || 'Failed to save expense.', 'error');
    } finally {
        isSavingExpense = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = didSucceed ? '+ Add Expense' : (editId ? 'Update Expense' : '+ Add Expense');
        }
    }
}

async function handleDeleteExpense(exp, btnEl) {
    if (!confirm(`Delete expense "${exp.description}" (${window.TripUI.formatMoney(exp.amount, exp.currency)})?`)) {
        return;
    }

    try {
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Deleting...';
        }
        await window.TripUI.apiFetch(`/api/expenses/${encodeURIComponent(exp.id)}`, {
            method: 'DELETE',
        });
        // If user deleted the expense currently open in edit mode, clear the edit form
        if (document.getElementById('edit-expense-id')?.value === exp.id) {
            resetExpenseForm();
        }
        window.TripUI.showBanner('budget-feedback-banner', 'Expense deleted.', 'success');
        await loadTripBudgetAndExpenses(activeBudgetTripId);
    } catch (err) {
        if (err.status === 401) {
            window.location.href = `login.html?redirect=${encodeURIComponent('budget.html?tripId=' + activeBudgetTripId)}`;
            return;
        }
        window.TripUI.showBanner('budget-feedback-banner', err.message || 'Failed to delete expense.', 'error');
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = 'Delete';
        }
    }
}

// -----------------------------------------------------------------------------
// Standalone Calculator Fallback + Dynamic SVG Pie Chart
// -----------------------------------------------------------------------------

function calculateFinancials() {
    const currency = activeBudgetCurrency || 'USD';
    const totalLimit = Math.max(0, parseFloat(document.getElementById('input-limit')?.value) || 0);

    const expenses = {
        hotel: Math.max(0, parseFloat(document.getElementById('exp-hotel')?.value) || 0),
        flight: Math.max(0, parseFloat(document.getElementById('exp-flight')?.value) || 0),
        food: Math.max(0, parseFloat(document.getElementById('exp-food')?.value) || 0),
        transport: Math.max(0, parseFloat(document.getElementById('exp-transport')?.value) || 0),
        activities: Math.max(0, parseFloat(document.getElementById('exp-activities')?.value) || 0),
        shopping: Math.max(0, parseFloat(document.getElementById('exp-shopping')?.value) || 0),
        extra: Math.max(0, parseFloat(document.getElementById('exp-extra')?.value) || 0)
    };

    const totalSpent = Object.values(expenses).reduce((a, b) => a + b, 0);
    const netRemaining = totalLimit - totalSpent;

    document.getElementById('val-total').innerText = formatCurrency(totalLimit, currency);
    document.getElementById('val-spent').innerText = formatCurrency(totalSpent, currency);

    const remainingValElement = document.getElementById('val-remaining');
    const remainingContainer = document.getElementById('remaining-container');
    remainingValElement.innerText = formatCurrency(netRemaining, currency);

    if (netRemaining < 0) {
        remainingContainer.style.backgroundColor = '#fef2f2';
        remainingContainer.style.borderColor = '#fca5a5';
        remainingValElement.style.color = '#dc2626';
    } else {
        remainingContainer.style.backgroundColor = '#f0fdf4';
        remainingContainer.style.borderColor = '#bbf7d0';
        remainingValElement.style.color = '#16a34a';
    }

    const utilPct = totalLimit > 0 ? ((totalSpent / totalLimit) * 100).toFixed(1) : '0';
    const utilEl = document.getElementById('val-utilization');
    const utilBar = document.getElementById('budget-utilization-bar');
    if (utilEl) utilEl.innerText = `${utilPct}%`;
    if (utilBar) {
        utilBar.style.width = `${Math.min(100, Math.max(0, parseFloat(utilPct)))}%`;
        utilBar.style.background = netRemaining < 0
            ? '#dc2626'
            : 'linear-gradient(90deg, #1d4ed8 0%, #0d9488 100%)';
    }

    renderPieChart(expenses, totalSpent, currency);
}

function formatCurrency(value, currency = 'USD') {
    if (window.TripUI) {
        return window.TripUI.formatMoney(value, currency);
    }
    return (value < 0 ? '-' : '') + '$' + Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function renderPieChart(expenses, totalSpent, currency = 'USD') {
    const svgElement = document.getElementById('pie-svg');
    const legendElement = document.getElementById('chart-legend');
    const centerTotalEl = document.getElementById('chart-center-total');
    if (!svgElement || !legendElement) return;

    svgElement.innerHTML = '';
    legendElement.innerHTML = '';
    if (centerTotalEl) {
        centerTotalEl.textContent = formatCurrency(totalSpent, currency);
    }

    if (totalSpent <= 0) {
        svgElement.innerHTML = `<circle cx="21" cy="21" r="15.915" fill="none" stroke="#e2e8f0" stroke-width="4.2"></circle>`;
        const emptyLegend = document.createElement('div');
        emptyLegend.style.cssText = 'color:#64748b; font-size:0.88rem;';
        emptyLegend.textContent = 'No spending or allocations recorded yet.';
        legendElement.appendChild(emptyLegend);
        return;
    }

    let runningOffset = 0;

    Object.entries(expenses).forEach(([key, val]) => {
        if (val <= 0) return;

        const percentage = (val / totalSpent) * 100;
        const strokeDashArray = `${percentage} ${100 - percentage}`;
        const strokeDashOffset = 100 - runningOffset;

        const circleSegment = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circleSegment.setAttribute('cx', '21');
        circleSegment.setAttribute('cy', '21');
        circleSegment.setAttribute('r', '15.91549430918954');
        circleSegment.setAttribute('fill', 'none');
        circleSegment.setAttribute('stroke', colorPalette[key] || '#64748b');
        circleSegment.setAttribute('stroke-width', '5');
        circleSegment.setAttribute('stroke-dasharray', strokeDashArray);
        circleSegment.setAttribute('stroke-dashoffset', strokeDashOffset.toString());
        svgElement.appendChild(circleSegment);

        const legendItem = document.createElement('div');
        legendItem.className = 'legend-item';

        const leftWrap = document.createElement('div');
        leftWrap.className = 'legend-color-label';

        const swatch = document.createElement('div');
        swatch.className = 'color-swatch';
        swatch.style.backgroundColor = colorPalette[key] || '#64748b';

        const labelSpan = document.createElement('span');
        labelSpan.style.textTransform = 'capitalize';
        labelSpan.textContent = key;

        leftWrap.appendChild(swatch);
        leftWrap.appendChild(labelSpan);

        const rightStrong = document.createElement('strong');
        rightStrong.style.color = 'var(--tp-navy)';
        rightStrong.textContent = `${percentage.toFixed(1)}% `;

        const amountSpan = document.createElement('span');
        amountSpan.style.cssText = 'color: var(--text-light); font-weight:500; font-size:0.8rem;';
        amountSpan.textContent = `(${formatCurrency(val, currency)})`;
        rightStrong.appendChild(amountSpan);

        legendItem.appendChild(leftWrap);
        legendItem.appendChild(rightStrong);
        legendElement.appendChild(legendItem);

        runningOffset += percentage;
    });
}
