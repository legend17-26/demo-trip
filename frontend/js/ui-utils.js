/**
 * TripPlanner 2.0 - Shared Frontend UI, Formatting, SVG Icons & API Utilities
 * Path: js/ui-utils.js
 */

(function (global) {
    const ZERO_DECIMAL_CURRENCIES = new Set([
        "BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW",
        "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"
    ]);
    const THREE_DECIMAL_CURRENCIES = new Set([
        "BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"
    ]);

    const DESTINATION_PHOTOS = {
        agra: "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=800&q=80",
        dubai: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=800&q=80",
        paris: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80",
        tokyo: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=800&q=80",
        kyoto: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80",
        bali: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80",
        goa: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=800&q=80",
        london: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=80",
        rome: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=80",
        barcelona: "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=800&q=80",
        amsterdam: "https://images.unsplash.com/photo-1534351590666-13e3e96b5017?auto=format&fit=crop&w=800&q=80",
        berlin: "https://images.unsplash.com/photo-1560969184-10fe8719e047?auto=format&fit=crop&w=800&q=80",
        reykjavik: "https://images.unsplash.com/photo-1504893524553-b855bce32c67?auto=format&fit=crop&w=800&q=80",
        athens: "https://images.unsplash.com/photo-1555993539-1732b0258235?auto=format&fit=crop&w=800&q=80",
        singapore: "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=800&q=80",
        bangkok: "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=800&q=80",
        sydney: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=800&q=80",
        mumbai: "https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?auto=format&fit=crop&w=800&q=80",
        seoul: "https://images.unsplash.com/photo-1517154421773-0529f29ea451?auto=format&fit=crop&w=800&q=80",
        auckland: "https://images.unsplash.com/photo-1507699622108-4be3abd695ad?auto=format&fit=crop&w=800&q=80",
        "new york": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=800&q=80",
        "los angeles": "https://images.unsplash.com/photo-1534190760961-74e8c1c5c3da?auto=format&fit=crop&w=800&q=80",
        toronto: "https://images.unsplash.com/photo-1517935706615-2717063c2225?auto=format&fit=crop&w=800&q=80",
        "mexico city": "https://images.unsplash.com/photo-1518659526054-190340b32735?auto=format&fit=crop&w=800&q=80",
        rio: "https://images.unsplash.com/photo-1483729558449-99ef09a8c325?auto=format&fit=crop&w=800&q=80",
        "buenos aires": "https://images.unsplash.com/photo-1589909202802-8f4aadce1849?auto=format&fit=crop&w=800&q=80",
        lima: "https://images.unsplash.com/photo-1531968455001-5c5272a41129?auto=format&fit=crop&w=800&q=80",
        vancouver: "https://images.unsplash.com/photo-1559511260-66a654ae982a?auto=format&fit=crop&w=800&q=80",
        cairo: "https://images.unsplash.com/photo-1539768942893-daf53e448371?auto=format&fit=crop&w=800&q=80",
        "cape town": "https://images.unsplash.com/photo-1580060839134-75a5edca2e99?auto=format&fit=crop&w=800&q=80",
        marrakech: "https://images.unsplash.com/photo-1597212618440-806262de4f6b?auto=format&fit=crop&w=800&q=80",
        nairobi: "https://images.unsplash.com/photo-1611348524140-53c9a25263d6?auto=format&fit=crop&w=800&q=80",
        johannesburg: "https://images.unsplash.com/photo-1577948000111-9c970dfe3743?auto=format&fit=crop&w=800&q=80",
        zanzibar: "https://images.unsplash.com/photo-1586861635167-e5223aadc9fe?auto=format&fit=crop&w=800&q=80",
        istanbul: "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=800&q=80",
        doha: "https://images.unsplash.com/photo-1559564484-e48b3e040ff4?auto=format&fit=crop&w=800&q=80",
        riyadh: "https://images.unsplash.com/photo-1586724237569-f3d0c1dee8c6?auto=format&fit=crop&w=800&q=80",
        muscat: "https://images.unsplash.com/photo-1580674684081-7617fbf3d745?auto=format&fit=crop&w=800&q=80",
        switzerland: "https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=800&q=80",
        default: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80"
    };

    const SVG_ICONS = {
        plane: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>`,
        pin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
        calendar: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`,
        users: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
        wallet: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>`,
        sight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2 2 7h20z"/></svg>`,
        tourism: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
        dining: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
        lodging: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>`,
        transit: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><path d="M8 15h.01"/><path d="M16 15h.01"/></svg>`,
        compass: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`
    };

    function getDestinationPhoto(placeName) {
        const lower = String(placeName || "").toLowerCase();
        for (const key of Object.keys(DESTINATION_PHOTOS)) {
            if (key !== "default" && lower.includes(key)) {
                return DESTINATION_PHOTOS[key];
            }
        }
        return DESTINATION_PHOTOS.default;
    }

    function escapeHtml(value) {
        if (value === null || value === undefined) return "";
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function getCurrencyDecimals(currency) {
        const code = String(currency || "USD").toUpperCase();
        if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
        if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
        return 2;
    }

    function formatMoney(amount, currency = "USD") {
        const code = String(currency || "USD").toUpperCase();
        const num = Number(amount || 0);
        const decimals = getCurrencyDecimals(code);
        try {
            return new Intl.NumberFormat(undefined, {
                style: "currency",
                currency: code,
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
            }).format(num);
        } catch {
            return `${code} ${num.toFixed(decimals)}`;
        }
    }

    // -------------------------------------------------------------------------
    // Phase 1 & 2 Shared Utilities: Inclusive Trip Duration & ISO Country->Currency
    // -------------------------------------------------------------------------
    const MAX_TRIP_DURATION_DAYS = 30;
    const MS_PER_UTC_DAY = 24 * 60 * 60 * 1000;

    function parseYmdUtcMs(dateStr) {
        if (!dateStr || typeof dateStr !== "string") return null;
        const m = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return null;
        const year = Number(m[1]);
        const month = Number(m[2]);
        const day = Number(m[3]);
        const utcMs = Date.UTC(year, month - 1, day);
        const check = new Date(utcMs);
        if (
            check.getUTCFullYear() !== year ||
            check.getUTCMonth() !== month - 1 ||
            check.getUTCDate() !== day
        ) {
            return null;
        }
        return utcMs;
    }

    /**
     * Calculates inclusive trip duration in days matching backend tripService.ts
     * (e.g. Dec 10 -> Dec 10 = 1 day, Dec 10 -> Dec 11 = 2 days, Dec 10 -> Dec 16 = 7 days).
     */
    function calculateInclusiveTripDays(startDateStr, endDateStr) {
        const hasStart = Boolean(startDateStr && String(startDateStr).trim());
        const hasEnd = Boolean(endDateStr && String(endDateStr).trim());

        if (!hasStart && !hasEnd) {
            return { valid: false, days: null, errorCode: "MISSING_DATES", error: "Please select both start and end dates." };
        }
        if (!hasStart) {
            return { valid: false, days: null, errorCode: "MISSING_START_DATE", error: "Please select a start date." };
        }
        if (!hasEnd) {
            return { valid: false, days: null, errorCode: "MISSING_END_DATE", error: "Please select an end date." };
        }

        const startMs = parseYmdUtcMs(startDateStr);
        const endMs = parseYmdUtcMs(endDateStr);
        if (startMs === null || endMs === null) {
            return { valid: false, days: null, errorCode: "INVALID_DATE", error: "Please select valid calendar dates." };
        }
        if (endMs < startMs) {
            return { valid: false, days: null, errorCode: "END_BEFORE_START", error: "End date cannot be earlier than start date." };
        }

        const days = Math.floor((endMs - startMs) / MS_PER_UTC_DAY) + 1;
        if (days > MAX_TRIP_DURATION_DAYS) {
            return {
                valid: false,
                days,
                errorCode: "EXCEEDS_MAX_DAYS",
                error: `Trip duration (${days} days) cannot exceed ${MAX_TRIP_DURATION_DAYS} days.`,
            };
        }

        return { valid: true, days, errorCode: null, error: null };
    }

    // ISO 3166-1 alpha-2 country code -> ISO 4217 currency code
    // Multi-currency territories use their primary legal-tender travel default (documented; manual override allowed).
    const ISO_COUNTRY_TO_CURRENCY = {
        IN: "INR", US: "USD", GB: "GBP", JP: "JPY", AE: "AED", SG: "SGD", CA: "CAD", AU: "AUD",
        DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", NL: "EUR", BE: "EUR", AT: "EUR", PT: "EUR",
        IE: "EUR", GR: "EUR", FI: "EUR", HR: "EUR", SK: "EUR", SI: "EUR", EE: "EUR", LV: "EUR",
        LT: "EUR", LU: "EUR", MT: "EUR", CY: "EUR", MC: "EUR", SM: "EUR", VA: "EUR", AD: "EUR",
        CH: "CHF", LI: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", IS: "ISK", PL: "PLN", CZ: "CZK",
        HU: "HUF", RO: "RON", BG: "BGN", TR: "TRY", RU: "RUB", UA: "UAH", RS: "RSD",
        CN: "CNY", HK: "HKD", TW: "TWD", KR: "KRW", TH: "THB", ID: "IDR", MY: "MYR", PH: "PHP",
        VN: "VND", KH: "KHR", LA: "LAK", MM: "MMK", LK: "LKR", NP: "NPR", MV: "MVR", BD: "BDT",
        PK: "PKR", BT: "BTN", NZ: "NZD", FJ: "FJD",
        SA: "SAR", QA: "QAR", OM: "OMR", KW: "KWD", BH: "BHD", JO: "JOD", IL: "ILS", EG: "EGP",
        MA: "MAD", ZA: "ZAR", KE: "KES", TZ: "TZS", NG: "NGN", GH: "GHS", MU: "MUR", SC: "SCR",
        MX: "MXN", BR: "BRL", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN", UY: "UYU", CR: "CRC",
        EC: "USD", PA: "USD", SV: "USD", PR: "USD", ZW: "USD", CU: "CUP", DO: "DOP", JM: "JMD",
    };

    const COUNTRY_NAME_TO_ISO = {
        india: "IN", bharat: "IN",
        "united states": "US", "united states of america": "US", usa: "US", "u.s.": "US", "u.s.a.": "US", america: "US",
        "united kingdom": "GB", uk: "GB", britain: "GB", "great britain": "GB", england: "GB", scotland: "GB", wales: "GB",
        japan: "JP", nippon: "JP",
        "united arab emirates": "AE", uae: "AE", emirates: "AE", dubai: "AE",
        singapore: "SG",
        canada: "CA",
        australia: "AU",
        germany: "DE", deutschland: "DE",
        france: "FR", italy: "IT", italia: "IT", spain: "ES", espana: "ES",
        netherlands: "NL", holland: "NL", belgium: "BE", austria: "AT", portugal: "PT",
        ireland: "IE", greece: "GR", finland: "FI", croatia: "HR",
        switzerland: "CH", schweiz: "CH", suisse: "CH",
        sweden: "SE", norway: "NO", denmark: "DK", iceland: "IS", poland: "PL", "czech republic": "CZ", czechia: "CZ", hungary: "HU",
        turkey: "TR", turkiye: "TR",
        china: "CN", "hong kong": "HK", taiwan: "TW", "south korea": "KR", korea: "KR",
        thailand: "TH", indonesia: "ID", malaysia: "MY", philippines: "PH", vietnam: "VN", "viet nam": "VN",
        "sri lanka": "LK", nepal: "NP", maldives: "MV", bangladesh: "BD",
        "new zealand": "NZ",
        "saudi arabia": "SA", qatar: "QA", oman: "OM", kuwait: "KW", bahrain: "BH", jordan: "JO", israel: "IL",
        egypt: "EG", morocco: "MA", "south africa": "ZA", kenya: "KE", tanzania: "TZ", mauritius: "MU",
        mexico: "MX", brazil: "BR", brasil: "BR", argentina: "AR", chile: "CL", colombia: "CO", peru: "PE",
        "costa rica": "CR", ecuador: "EC", panama: "PA",
    };

    const CURRENCY_METADATA = {
        INR: { symbol: "₹", name: "Indian Rupee" },
        USD: { symbol: "$", name: "US Dollar" },
        GBP: { symbol: "£", name: "British Pound" },
        EUR: { symbol: "€", name: "Euro" },
        JPY: { symbol: "¥", name: "Japanese Yen" },
        AED: { symbol: "AED", name: "UAE Dirham" },
        SGD: { symbol: "S$", name: "Singapore Dollar" },
        CAD: { symbol: "C$", name: "Canadian Dollar" },
        AUD: { symbol: "A$", name: "Australian Dollar" },
        CHF: { symbol: "CHF", name: "Swiss Franc" },
        THB: { symbol: "฿", name: "Thai Baht" },
        IDR: { symbol: "Rp", name: "Indonesian Rupiah" },
        MYR: { symbol: "RM", name: "Malaysian Ringgit" },
        KRW: { symbol: "₩", name: "South Korean Won" },
        CNY: { symbol: "¥", name: "Chinese Yuan" },
        HKD: { symbol: "HK$", name: "Hong Kong Dollar" },
        NZD: { symbol: "NZ$", name: "New Zealand Dollar" },
        ZAR: { symbol: "R", name: "South African Rand" },
        BRL: { symbol: "R$", name: "Brazilian Real" },
        MXN: { symbol: "MX$", name: "Mexican Peso" },
        TRY: { symbol: "₺", name: "Turkish Lira" },
        SAR: { symbol: "SAR", name: "Saudi Riyal" },
        QAR: { symbol: "QAR", name: "Qatari Riyal" },
        OMR: { symbol: "OMR", name: "Omani Rial" },
        SEK: { symbol: "kr", name: "Swedish Krona" },
        NOK: { symbol: "kr", name: "Norwegian Krone" },
        DKK: { symbol: "kr", name: "Danish Krone" },
        PLN: { symbol: "zł", name: "Polish Zloty" },
        CZK: { symbol: "Kč", name: "Czech Koruna" },
        PHP: { symbol: "₱", name: "Philippine Peso" },
        VND: { symbol: "₫", name: "Vietnamese Dong" },
        LKR: { symbol: "Rs", name: "Sri Lankan Rupee" },
        NPR: { symbol: "Rs", name: "Nepalese Rupee" },
        EGP: { symbol: "E£", name: "Egyptian Pound" },
        MAD: { symbol: "MAD", name: "Moroccan Dirham" },
        KES: { symbol: "KSh", name: "Kenyan Shilling" },
    };

    function getCurrencyMeta(currencyCode) {
        const code = String(currencyCode || "USD").trim().toUpperCase();
        if (CURRENCY_METADATA[code]) {
            const m = CURRENCY_METADATA[code];
            return {
                code,
                symbol: m.symbol,
                name: m.name,
                shortLabel: m.symbol === code ? code : `${m.symbol} ${code}`,
                label: m.symbol === code ? `${code} — ${m.name}` : `${m.symbol} ${code} — ${m.name}`,
            };
        }
        let symbol = code;
        let name = code;
        try {
            const parts = new Intl.NumberFormat("en", {
                style: "currency",
                currency: code,
                currencyDisplay: "narrowSymbol",
            }).formatToParts(0);
            const symPart = parts.find((p) => p.type === "currency");
            if (symPart && symPart.value) symbol = symPart.value;
        } catch {
            // Keep ISO code
        }
        try {
            if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
                const dn = new Intl.DisplayNames(["en"], { type: "currency" });
                name = dn.of(code) || code;
            }
        } catch {
            // Keep ISO code
        }
        return {
            code,
            symbol,
            name,
            shortLabel: symbol === code ? code : `${symbol} ${code}`,
            label: symbol === code ? `${code} — ${name}` : `${symbol} ${code} — ${name}`,
        };
    }

    function lookupCachedCountriesDirectory() {
        try {
            if (typeof sessionStorage === "undefined") return [];
            const raw = sessionStorage.getItem("tp_geo_countries_v1");
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed?.countries) ? parsed.countries : [];
        } catch {
            return [];
        }
    }

    /**
     * Resolves ISO 4217 currency from an ISO 3166-1 country code (preferred) or country name.
     * Uses both built-in ISO tables and cached /api/geo/countries (250 countries) without relying on browser locale.
     */
    function resolveCurrencyForCountry(input) {
        const rawCode = typeof input === "string" ? "" : (input?.countryCode || "");
        const rawName = typeof input === "string" ? input : (input?.countryName || input?.country || "");

        const isoCode = String(rawCode).trim().toUpperCase();
        const cachedCountries = lookupCachedCountriesDirectory();

        if (/^[A-Z]{2}$/.test(isoCode)) {
            if (ISO_COUNTRY_TO_CURRENCY[isoCode]) {
                return {
                    ...getCurrencyMeta(ISO_COUNTRY_TO_CURRENCY[isoCode]),
                    countryCode: isoCode,
                    matchedBy: "countryCode",
                };
            }
            const dirHit = cachedCountries.find((c) => c.isoCode === isoCode && c.currency);
            if (dirHit && /^[A-Z]{3}$/.test(String(dirHit.currency).toUpperCase())) {
                return {
                    ...getCurrencyMeta(dirHit.currency),
                    countryCode: isoCode,
                    matchedBy: "countryDirectory",
                };
            }
        }

        const cleanName = String(rawName)
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toLowerCase();

        if (!cleanName) return null;

        // If a multi-segment string was supplied (e.g. "Karnataka, India"), inspect segments from right to left
        const segments = cleanName.split(",").map((s) => s.trim()).filter(Boolean);
        const candidates = segments.length > 1 ? [...segments].reverse() : [cleanName];

        for (const cand of candidates) {
            // 2-letter code typed directly in country field
            const upperCand = cand.toUpperCase();
            if (/^[A-Z]{2}$/.test(upperCand) && ISO_COUNTRY_TO_CURRENCY[upperCand]) {
                return {
                    ...getCurrencyMeta(ISO_COUNTRY_TO_CURRENCY[upperCand]),
                    countryCode: upperCand,
                    matchedBy: "countryCode",
                };
            }

            if (COUNTRY_NAME_TO_ISO[cand]) {
                const mappedIso = COUNTRY_NAME_TO_ISO[cand];
                return {
                    ...getCurrencyMeta(ISO_COUNTRY_TO_CURRENCY[mappedIso]),
                    countryCode: mappedIso,
                    matchedBy: "countryName",
                };
            }

            const dirMatch = cachedCountries.find(
                (c) =>
                    c.name?.toLowerCase() === cand ||
                    (Array.isArray(c.aliases) && c.aliases.some((a) => String(a).toLowerCase() === cand))
            );
            if (dirMatch && dirMatch.currency && /^[A-Z]{3}$/.test(String(dirMatch.currency).toUpperCase())) {
                return {
                    ...getCurrencyMeta(dirMatch.currency),
                    countryCode: dirMatch.isoCode,
                    matchedBy: "countryDirectory",
                };
            }
        }

        return null;
    }

    function ensureCurrencyOption(selectEl, currencyCode) {
        if (!selectEl || !currencyCode) return;
        const code = String(currencyCode).trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(code)) return;
        const meta = getCurrencyMeta(code);
        const existing = Array.from(selectEl.options || []).find((o) => o.value === code);
        if (!existing) {
            const opt = document.createElement("option");
            opt.value = code;
            opt.textContent = meta.label;
            selectEl.appendChild(opt);
        }
    }

    function formatDate(isoString) {
        if (!isoString) return "";
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return "";
        return d.toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
            timeZone: "UTC",
        });
    }

    function toDateInputValue(isoString) {
        if (!isoString) return "";
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return "";
        return d.toISOString().slice(0, 10);
    }

    const SAFE_INTERNAL_REDIRECT_PAGES = new Set([
        "/",
        "/index.html",
        "/planner.html",
        "/profile.html",
        "/budget.html",
        "/search.html",
        "/map.html",
        "/recommendations.html",
        "/chatbot.html"
    ]);

    function getSafeRedirect(rawRedirect, fallback = "profile.html") {
        if (!rawRedirect || typeof rawRedirect !== "string") return fallback;
        const trimmed = rawRedirect.trim();
        if (!trimmed) return fallback;

        // Reject control characters, backslashes, protocol-relative URLs, or any URI scheme
        if (
            /[\u0000-\u001F\u007F\\]/.test(trimmed) ||
            trimmed.startsWith("//") ||
            /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
        ) {
            return fallback;
        }

        // Reject path traversal attempts before URL normalization
        const pathBeforeQuery = trimmed.split(/[?#]/)[0];
        if (/(^|\/)\.\.(\/|$)/.test(pathBeforeQuery)) {
            return fallback;
        }

        try {
            const baseOrigin = "https://tripplanner.local";
            const candidate = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
            const parsed = new URL(candidate, baseOrigin);

            if (parsed.origin !== baseOrigin) {
                return fallback;
            }

            const normalizedPath = parsed.pathname;
            if (!SAFE_INTERNAL_REDIRECT_PAGES.has(normalizedPath)) {
                return fallback;
            }

            const relativePath = normalizedPath === "/" ? "index.html" : normalizedPath.replace(/^\/+/, "");
            return `${relativePath}${parsed.search}${parsed.hash}` || fallback;
        } catch {
            return fallback;
        }
    }

    function extractApiError(result, fallbackMessage) {
        if (!result || !result.error) return fallbackMessage;
        const baseMsg = result.error.message || fallbackMessage;
        if (Array.isArray(result.error.details) && result.error.details.length > 0) {
            const firstDetail = result.error.details[0];
            if (firstDetail && firstDetail.message) {
                return `${baseMsg}: ${firstDetail.message}`;
            }
        }
        return baseMsg;
    }

    async function apiFetch(url, options = {}) {
        const fetchOptions = {
            credentials: "include",
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {}),
            },
        };

        const response = await fetch(url, fetchOptions);
        let payload = null;
        try {
            payload = await response.json();
        } catch {
            payload = null;
        }

        if (!response.ok) {
            if (response.status === 401) {
                clearAuthCache();
            }
            const message = extractApiError(
                payload,
                `Request failed with status ${response.status}`
            );
            const error = new Error(message);
            error.status = response.status;
            error.code = payload?.error?.code || "API_ERROR";
            error.details = payload?.error?.details || null;
            throw error;
        }

        return payload;
    }

    function showBanner(elementId, message, type = "info") {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.textContent = message;
        el.className = `tp-banner tp-banner-${type}`;
        el.style.display = "block";
    }

    function clearBanner(elementId) {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.textContent = "";
        el.style.display = "none";
        el.className = "tp-banner";
    }

    function showToast(message, type = "info", durationMs = 3800) {
        let container = document.getElementById("tp-toast-container");
        if (!container) {
            container = document.createElement("div");
            container.id = "tp-toast-container";
            container.className = "tp-toast-container";
            document.body.appendChild(container);
        }

        const toast = document.createElement("div");
        toast.className = `tp-toast tp-toast-${type}`;
        toast.setAttribute("role", "status");
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(8px)";
            setTimeout(() => toast.remove(), 220);
        }, durationMs);
    }

    function closeModal() {
        const existing = document.getElementById("tp-active-modal");
        if (existing) existing.remove();
    }

    function openModal({ title, bodyText, bodyLines = [], primaryText = "Continue", onPrimary = null, cancelText = "Close" }) {
        closeModal();
        const backdrop = document.createElement("div");
        backdrop.id = "tp-active-modal";
        backdrop.className = "tp-modal-backdrop";
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");

        const modal = document.createElement("div");
        modal.className = "tp-modal";

        const header = document.createElement("div");
        header.className = "tp-modal-header";
        const heading = document.createElement("h3");
        heading.style.cssText = "font-size:1.15rem; color:var(--tp-navy); margin:0;";
        heading.textContent = title || "TripPlanner Notice";
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "tp-modal-close";
        closeBtn.setAttribute("aria-label", "Close dialog");
        closeBtn.textContent = "✕";
        closeBtn.addEventListener("click", closeModal);
        header.appendChild(heading);
        header.appendChild(closeBtn);

        const body = document.createElement("div");
        body.style.cssText = "color:var(--text-body); font-size:0.94rem; line-height:1.55;";
        if (bodyText) {
            const p = document.createElement("p");
            p.textContent = bodyText;
            body.appendChild(p);
        }
        if (Array.isArray(bodyLines) && bodyLines.length > 0) {
            const list = document.createElement("ul");
            list.style.cssText = "margin-top:0.75rem; padding-left:1.15rem; display:flex; flex-direction:column; gap:0.35rem;";
            bodyLines.forEach((line) => {
                const li = document.createElement("li");
                li.textContent = line;
                list.appendChild(li);
            });
            body.appendChild(list);
        }

        const actions = document.createElement("div");
        actions.className = "tp-modal-actions";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "tp-btn-sm";
        cancelBtn.textContent = cancelText;
        cancelBtn.addEventListener("click", closeModal);
        actions.appendChild(cancelBtn);

        if (typeof onPrimary === "function") {
            const okBtn = document.createElement("button");
            okBtn.type = "button";
            okBtn.className = "tp-btn-sm tp-btn-primary";
            okBtn.textContent = primaryText;
            okBtn.addEventListener("click", () => {
                closeModal();
                onPrimary();
            });
            actions.appendChild(okBtn);
        }

        modal.appendChild(header);
        modal.appendChild(body);
        modal.appendChild(actions);
        backdrop.appendChild(modal);

        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) closeModal();
        });

        document.body.appendChild(backdrop);
    }

    function initMobileNavbar() {
        const navbar = document.querySelector(".navbar");
        const navLinks = document.querySelector(".nav-links");
        if (!navbar || !navLinks) return;

        // Idempotent guard: skip if already initialized or page embeds custom toggle
        if (navbar.dataset.tpMobileNavInit === "true" || navbar.querySelector(".nav-mobile-toggle")) {
            navbar.dataset.tpMobileNavInit = "true";
            return;
        }
        navbar.dataset.tpMobileNavInit = "true";

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "nav-mobile-toggle";
        toggleBtn.setAttribute("aria-label", "Toggle navigation menu");
        toggleBtn.setAttribute("aria-expanded", "false");
        toggleBtn.textContent = "☰";

        const closeMenu = () => {
            navLinks.classList.remove("mobile-open");
            toggleBtn.setAttribute("aria-expanded", "false");
            toggleBtn.textContent = "☰";
        };

        toggleBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = navLinks.classList.toggle("mobile-open");
            toggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
            toggleBtn.textContent = isOpen ? "✕" : "☰";
        });

        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", closeMenu);
        });

        document.addEventListener("click", (e) => {
            if (!navbar.contains(e.target) && navLinks.classList.contains("mobile-open")) {
                closeMenu();
            }
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && navLinks.classList.contains("mobile-open")) {
                closeMenu();
                toggleBtn.focus();
            }
        });

        const navAuth = navbar.querySelector(".nav-auth");
        if (navAuth) {
            navbar.insertBefore(toggleBtn, navAuth);
        } else {
            navbar.appendChild(toggleBtn);
        }
    }

    function initScrollReveal() {
        const items = document.querySelectorAll(".tp-reveal");
        if (!items.length) return;

        if (
            typeof IntersectionObserver === "undefined" ||
            global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
        ) {
            items.forEach((el) => el.classList.add("is-visible"));
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
        );

        items.forEach((el) => observer.observe(el));
    }

    // -------------------------------------------------------------------------
    // Subtle Alternating Card Entrance Animations (Single IntersectionObserver)
    // -------------------------------------------------------------------------
    const ANIMATED_CARD_SELECTOR = [
        ".tp-dest-photo-card",
        ".card",
        ".tp-package-card",
        ".tp-showcase-card",
        ".tp-testimonial-card",
        ".destination-card",
        ".deal-card",
        ".day-card",
        ".input-card",
        ".visualization-card",
        ".expenses-card",
        ".metric-box",
        ".trip-summary-card",
        ".stat-box",
        ".placeholder-step-card",
        ".auth-benefit-item"
    ].join(", ");

    let cardIntersectionObserver = null;
    let cardMutationObserver = null;

    function getCardObserver() {
        if (cardIntersectionObserver) return cardIntersectionObserver;
        if (typeof IntersectionObserver === "undefined") return null;

        cardIntersectionObserver = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-inview");
                        obs.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
        );
        return cardIntersectionObserver;
    }

    function observeAnimatedCards(root = document) {
        if (!root || typeof root.querySelectorAll !== "function") return;
        const reducedMotion = Boolean(global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
        const obs = reducedMotion ? null : getCardObserver();

        const candidates = Array.from(root.querySelectorAll(ANIMATED_CARD_SELECTOR)).filter(
            (el) => !el.dataset.tpCardAnimInit && !el.classList.contains("tp-skeleton-card")
        );
        if (!candidates.length) return;

        // Group by parent container so alternating left/right + stagger resets cleanly per section/grid
        const byParent = new Map();
        candidates.forEach((card) => {
            const parent = card.parentElement || document.body;
            if (!byParent.has(parent)) byParent.set(parent, []);
            byParent.get(parent).push(card);
        });

        byParent.forEach((cards) => {
            cards.forEach((card, idx) => {
                card.dataset.tpCardAnimInit = "true";
                if (reducedMotion || !obs) {
                    card.classList.add("tp-card-anim", "is-inview");
                    return;
                }
                const dirClass = idx % 2 === 0 ? "tp-anim-left" : "tp-anim-right";
                const staggerMs = Math.min(idx % 6, 5) * 65;
                card.style.setProperty("--tp-anim-delay", `${staggerMs}ms`);
                card.classList.add("tp-card-anim", dirClass);
                obs.observe(card);
            });
        });
    }

    function initCardAnimations() {
        observeAnimatedCards(document);

        if (typeof MutationObserver === "undefined" || cardMutationObserver || !document.body) return;
        const debouncedObserve = debounce(() => {
            observeAnimatedCards(document);
            attachImageFallbacks(document);
        }, 80);
        cardMutationObserver = new MutationObserver((mutations) => {
            for (const m of mutations) {
                if (m.addedNodes && m.addedNodes.length > 0) {
                    debouncedObserve();
                    break;
                }
            }
        });
        cardMutationObserver.observe(document.body, { childList: true, subtree: true });
    }

    // -------------------------------------------------------------------------
    // Reliable Image Fallback Guard (Zero Broken Icons, Preserves Attribution)
    // -------------------------------------------------------------------------
    function createSafeImageFallbackNode(labelText = "Image unavailable") {
        const box = document.createElement("div");
        box.className = "tp-img-fallback-box";
        box.setAttribute("role", "img");
        box.setAttribute("aria-label", labelText);
        box.innerHTML =
            '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
        const caption = document.createElement("span");
        caption.textContent = labelText;
        box.appendChild(caption);
        return box;
    }

    function attachImageFallbacks(root = document) {
        if (!root || typeof root.querySelectorAll !== "function") return;
        const imgs = root.querySelectorAll("img");
        imgs.forEach((img) => {
            if (img.dataset.tpFallbackBound === "true") return;
            if (img.closest(".leaflet-container")) return; // Never touch Leaflet map tiles
            img.dataset.tpFallbackBound = "true";

            if (!img.getAttribute("referrerpolicy")) {
                img.referrerPolicy = "no-referrer";
            }
            if (!img.getAttribute("decoding")) {
                img.decoding = "async";
            }

            // Skip custom-handled card images that already define their own rich onerror handler
            if (typeof img.onerror === "function") return;

            const swapToPlaceholder = () => {
                if (img.dataset.tpFallbackApplied === "true") return;
                img.dataset.tpFallbackApplied = "true";
                const parent = img.parentElement;
                const label = img.alt ? `${img.alt} — photo unavailable` : "Travel photo unavailable";
                if (parent && parent.classList.contains("tp-dest-photo-card")) {
                    img.style.display = "none";
                    parent.style.background = "linear-gradient(135deg, #102A43 0%, #183B56 100%)";
                } else if (parent) {
                    const fallback = createSafeImageFallbackNode(label);
                    img.replaceWith(fallback);
                }
            };

            img.addEventListener("error", swapToPlaceholder);
            if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) {
                swapToPlaceholder();
            }
        });
    }

    // -------------------------------------------------------------------------
    // Shared Travel Assistant Logic (Server-Side Google Gemini via /api/chat)
    // & Floating Bottom-Right Widget
    // -------------------------------------------------------------------------
    const MAX_CHAT_CLIENT_HISTORY = 10;
    const MAX_CHAT_CLIENT_INPUT_LENGTH = 1000;
    const CHAT_CLIENT_TIMEOUT_MS = 30000;
    const CHAT_HISTORY_STORAGE_KEY = "tp_assistant_chat_history_v1";
    let activeChatConversationId = null;

    function normalizeChatHistory(history) {
        if (!Array.isArray(history)) return [];
        return history
            .filter(
                (item) =>
                    item &&
                    (item.role === "user" || item.role === "assistant") &&
                    typeof item.content === "string" &&
                    item.content.trim().length > 0
            )
            .slice(-MAX_CHAT_CLIENT_HISTORY)
            .map((item) => ({
                role: item.role,
                content: item.content.trim().slice(0, 2000)
            }));
    }

    function readSessionChatHistory() {
        try {
            if (typeof sessionStorage === "undefined") return [];
            const raw = sessionStorage.getItem(CHAT_HISTORY_STORAGE_KEY);
            if (!raw) return [];
            return normalizeChatHistory(JSON.parse(raw));
        } catch {
            return [];
        }
    }

    function writeSessionChatHistory(history) {
        try {
            if (typeof sessionStorage === "undefined") return;
            sessionStorage.setItem(
                CHAT_HISTORY_STORAGE_KEY,
                JSON.stringify(normalizeChatHistory(history))
            );
        } catch {
            // Ignore storage restrictions
        }
    }

    async function loadTravelAssistantHistory() {
        const localFallback = readSessionChatHistory();
        try {
            const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
            const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
            try {
                const res = await fetch("/api/chat", {
                    method: "GET",
                    headers: { Accept: "application/json" },
                    credentials: "include",
                    signal: controller ? controller.signal : undefined,
                });
                if (!res.ok) {
                    return { messages: localFallback, sessionExpired: false, conversationId: activeChatConversationId };
                }
                const payload = await res.json().catch(() => null);
                const data = payload?.data;
                if (data?.conversationId) {
                    activeChatConversationId = data.conversationId;
                }
                const serverMsgs = normalizeChatHistory(data?.messages || []);
                if (serverMsgs.length > 0) {
                    writeSessionChatHistory(serverMsgs);
                    return {
                        messages: serverMsgs,
                        sessionExpired: Boolean(data?.sessionExpired),
                        conversationId: activeChatConversationId,
                    };
                }
                return {
                    messages: localFallback,
                    sessionExpired: Boolean(data?.sessionExpired),
                    conversationId: activeChatConversationId,
                };
            } finally {
                if (timer) clearTimeout(timer);
            }
        } catch {
            return { messages: localFallback, sessionExpired: false, conversationId: activeChatConversationId };
        }
    }

    async function resolveTravelAssistantReply(rawUserString, history = []) {
        const clean = String(rawUserString || "").trim();
        if (!clean) {
            return {
                ok: false,
                retryable: false,
                code: "EMPTY_INPUT",
                text: "Please enter a travel question before sending.",
                links: []
            };
        }

        if (clean.length > MAX_CHAT_CLIENT_INPUT_LENGTH) {
            return {
                ok: false,
                retryable: false,
                code: "MESSAGE_TOO_LONG",
                text: `Please keep your message under ${MAX_CHAT_CLIENT_INPUT_LENGTH} characters.`,
                links: []
            };
        }

        const safeHistory = normalizeChatHistory(history);
        const selectedDest = getSelectedDestination();
        const requestBody = {
            message: clean,
            history: safeHistory,
        };
        if (activeChatConversationId) {
            requestBody.conversationId = activeChatConversationId;
        }
        if (selectedDest?.displayName) {
            requestBody.destinationContext = selectedDest.displayName;
        }

        const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timeoutId = controller
            ? setTimeout(() => controller.abort(), CHAT_CLIENT_TIMEOUT_MS)
            : null;

        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                signal: controller ? controller.signal : undefined,
                body: JSON.stringify(requestBody)
            });

            let payload = null;
            try {
                payload = await res.json();
            } catch {
                payload = null;
            }

            if (!res.ok || !payload?.success) {
                const errCode = payload?.error?.code || "";
                const errMsg =
                    typeof payload?.error?.message === "string" && payload.error.message.trim()
                        ? payload.error.message.trim()
                        : res.status === 429
                            ? "Too many chat requests. Please wait a moment and try again."
                            : "The AI Travel Assistant is temporarily unavailable. Please try again.";
                const retryable =
                    payload?.error?.details && typeof payload.error.details.retryable === "boolean"
                        ? payload.error.details.retryable
                        : res.status !== 422 && errCode !== "GEMINI_NOT_CONFIGURED";

                return {
                    ok: false,
                    retryable,
                    code: errCode || `HTTP_${res.status}`,
                    text: errMsg,
                    links: []
                };
            }

            const replyText =
                typeof payload?.data?.reply === "string" ? payload.data.reply.trim() : "";

            if (!replyText) {
                return {
                    ok: false,
                    retryable: true,
                    code: "EMPTY_REPLY",
                    text: "The AI Travel Assistant returned an empty response. Please try again.",
                    links: []
                };
            }

            if (payload?.data?.conversationId) {
                activeChatConversationId = payload.data.conversationId;
            }
            if (payload?.data?.sessionExpired) {
                clearAuthCache();
            }

            return {
                ok: true,
                retryable: false,
                code: "OK",
                model: payload?.data?.model || "",
                text: replyText,
                links: Array.isArray(payload?.data?.links) ? payload.data.links : [],
                conversationId: payload?.data?.conversationId || null,
                persisted: Boolean(payload?.data?.persisted),
                sessionExpired: Boolean(payload?.data?.sessionExpired),
            };
        } catch (err) {
            if (err && err.name === "AbortError") {
                return {
                    ok: false,
                    retryable: true,
                    code: "CLIENT_TIMEOUT",
                    text: "The AI Travel Assistant took too long to respond. Please try again.",
                    links: []
                };
            }
            return {
                ok: false,
                retryable: true,
                code: "NETWORK_ERROR",
                text: "Unable to reach the TripPlanner AI service right now. Check your connection and try again.",
                links: []
            };
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
        }
    }

    // Custom minimal TripPlanner Travel Assistant icon (location pin + compass needle + speech tail)
    const TRAVEL_ASSISTANT_SVG = `
        <svg width="26" height="26" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M14 3.2C8.9 3.2 4.8 7.2 4.8 12.1C4.8 16.4 8.2 20.4 13.1 24.3C13.6 24.7 14.4 24.7 14.9 24.3C17.2 22.4 19.3 20.5 20.8 18.4L23.5 19.1L22.4 15.8C22.9 14.6 23.2 13.4 23.2 12.1C23.2 7.2 19.1 3.2 14 3.2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <polygon points="16.9,9.1 15.1,13.6 11.1,15.1 12.9,10.6" fill="#FF7A1A"/>
            <circle cx="14" cy="12.1" r="1.1" fill="#FFFFFF"/>
        </svg>
    `;

    function initFloatingTravelAssistant() {
        if (typeof document === "undefined" || !document.body) return;
        const pathName = (global.location?.pathname || "").toLowerCase();
        // Do not show floating duplicate widget on the dedicated full-screen chatbot.html page
        if (pathName.endsWith("/chatbot.html") || pathName.endsWith("chatbot.html")) return;
        if (document.getElementById("tp-floating-assistant")) return;

        const root = document.createElement("aside");
        root.id = "tp-floating-assistant";
        root.className = "tp-assistant-root";
        root.setAttribute("aria-label", "Travel Assistant");

        // Panel
        const panel = document.createElement("section");
        panel.id = "tp-assistant-panel";
        panel.className = "tp-assistant-panel";
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "TripPlanner Travel Assistant");
        panel.setAttribute("aria-hidden", "true");

        const header = document.createElement("div");
        header.className = "tp-assistant-header";

        const headerId = document.createElement("div");
        headerId.className = "tp-assistant-header-id";
        const badge = document.createElement("div");
        badge.className = "tp-assistant-header-badge";
        badge.innerHTML = TRAVEL_ASSISTANT_SVG;

        const titleWrap = document.createElement("div");
        const titleEl = document.createElement("div");
        titleEl.className = "tp-assistant-title";
        titleEl.textContent = "Travel Assistant";
        const subEl = document.createElement("div");
        subEl.className = "tp-assistant-sub";
        subEl.textContent = "Destinations, hotels & budget help";
        titleWrap.appendChild(titleEl);
        titleWrap.appendChild(subEl);

        headerId.appendChild(badge);
        headerId.appendChild(titleWrap);

        const headerActions = document.createElement("div");
        headerActions.className = "tp-assistant-header-actions";

        const expandLink = document.createElement("a");
        expandLink.href = "chatbot.html";
        expandLink.className = "tp-assistant-icon-btn";
        expandLink.title = "Open full Travel Assistant";
        expandLink.setAttribute("aria-label", "Open full Travel Assistant page");
        expandLink.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';

        const minBtn = document.createElement("button");
        minBtn.type = "button";
        minBtn.className = "tp-assistant-icon-btn";
        minBtn.title = "Minimize";
        minBtn.setAttribute("aria-label", "Minimize Travel Assistant");
        minBtn.textContent = "—";

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "tp-assistant-icon-btn";
        closeBtn.title = "Close";
        closeBtn.setAttribute("aria-label", "Close Travel Assistant");
        closeBtn.textContent = "✕";

        headerActions.appendChild(expandLink);
        headerActions.appendChild(minBtn);
        headerActions.appendChild(closeBtn);
        header.appendChild(headerId);
        header.appendChild(headerActions);

        // Quick suggestions bar
        const chipsBar = document.createElement("div");
        chipsBar.className = "tp-assistant-quick-chips";
        const quickPrompts = [
            { label: "Paris Budget", query: "Paris daily cost breakdown" },
            { label: "Goa Guide", query: "Goa 4-day itinerary" },
            { label: "Find Hotels", query: "How to discover hotels" },
            { label: "Japan Trail", query: "Japan Kyoto Tokyo itinerary" }
        ];

        // Messages viewport
        const stream = document.createElement("div");
        stream.className = "tp-assistant-stream";
        stream.setAttribute("aria-live", "polite");

        const appendWidgetMsg = (text, variant = "is-bot", links = [], retryPrompt = null) => {
            const msg = document.createElement("div");
            msg.className = `tp-assistant-msg ${variant}`;
            const p = document.createElement("div");
            p.textContent = text;
            msg.appendChild(p);

            if (Array.isArray(links) && links.length > 0) {
                const linksRow = document.createElement("div");
                linksRow.className = "tp-assistant-msg-links";
                links.forEach((item) => {
                    const a = document.createElement("a");
                    a.href = item.href;
                    a.className = "tp-assistant-msg-link";
                    a.textContent = item.label;
                    linksRow.appendChild(a);
                });
                msg.appendChild(linksRow);
            }

            if (retryPrompt && variant === "is-error") {
                const retryBtn = document.createElement("button");
                retryBtn.type = "button";
                retryBtn.className = "tp-assistant-retry-btn";
                retryBtn.textContent = "Retry";
                retryBtn.addEventListener("click", () => {
                    if (isResponding) return;
                    msg.remove();
                    submitPrompt(retryPrompt, { isRetry: true });
                });
                msg.appendChild(retryBtn);
            }

            stream.appendChild(msg);
            stream.scrollTop = stream.scrollHeight;
            return msg;
        };

        appendWidgetMsg(
            "Welcome to TripPlanner. Ask about destinations, day-by-day itineraries, hotels, local transport, or trip budgets.",
            "is-bot",
            [
                { label: "Browse Destinations", href: "search.html" },
                { label: "Open Planner", href: "planner.html" }
            ]
        );

        // Input form (supports Enter to send, Shift+Enter for multiline input)
        const form = document.createElement("form");
        form.className = "tp-assistant-form";
        form.noValidate = true;
        const input = document.createElement("textarea");
        input.rows = 1;
        input.className = "tp-assistant-input";
        input.placeholder = "Ask about a city, budget, or hotels...";
        input.setAttribute("aria-label", "Message Travel Assistant (Enter to send, Shift+Enter for new line)");
        input.maxLength = MAX_CHAT_CLIENT_INPUT_LENGTH;
        input.autocomplete = "off";

        const autoResizeWidgetInput = () => {
            input.style.height = "auto";
            input.style.height = `${Math.min(110, Math.max(40, input.scrollHeight))}px`;
        };

        const sendBtn = document.createElement("button");
        sendBtn.type = "submit";
        sendBtn.className = "tp-assistant-send";
        sendBtn.textContent = "Send";

        form.appendChild(input);
        form.appendChild(sendBtn);

        const hintEl = document.createElement("div");
        hintEl.className = "tp-assistant-input-hint";
        hintEl.setAttribute("role", "status");
        hintEl.setAttribute("aria-live", "polite");

        const showWidgetHint = (message) => {
            hintEl.textContent = message;
            hintEl.classList.add("is-visible");
        };
        const clearWidgetHint = () => {
            hintEl.textContent = "";
            hintEl.classList.remove("is-visible");
        };

        input.addEventListener("input", () => {
            clearWidgetHint();
            autoResizeWidgetInput();
        });

        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
                e.preventDefault();
                if (typeof form.requestSubmit === "function") {
                    form.requestSubmit();
                } else {
                    form.dispatchEvent(new Event("submit", { cancelable: true }));
                }
            }
        });

        let isResponding = false;
        let hasLoadedHistory = false;
        const widgetHistory = [];

        const hydrateWidgetHistoryOnce = async () => {
            if (hasLoadedHistory) return;
            hasLoadedHistory = true;
            const loaded = await loadTravelAssistantHistory();
            if (Array.isArray(loaded.messages) && loaded.messages.length > 0 && widgetHistory.length === 0) {
                loaded.messages.forEach((m) => {
                    widgetHistory.push({ role: m.role, content: m.content });
                    appendWidgetMsg(m.content, m.role === "user" ? "is-user" : "is-bot");
                });
            }
        };

        const submitPrompt = async (promptText, options = {}) => {
            const trimmed = String(promptText || "").trim();
            if (isResponding) return;
            if (!trimmed) {
                showWidgetHint("Please enter a travel question first.");
                input.focus();
                return;
            }
            if (trimmed.length > MAX_CHAT_CLIENT_INPUT_LENGTH) {
                showWidgetHint(`Please keep your message under ${MAX_CHAT_CLIENT_INPUT_LENGTH} characters.`);
                input.focus();
                return;
            }

            clearWidgetHint();
            isResponding = true;
            sendBtn.disabled = true;
            input.disabled = true;

            if (!options.isRetry) {
                appendWidgetMsg(trimmed, "is-user");
            }
            const typingEl = appendWidgetMsg("Thinking...", "is-typing");

            try {
                const result = await resolveTravelAssistantReply(trimmed, widgetHistory);
                typingEl.remove();
                if (result.ok) {
                    widgetHistory.push({ role: "user", content: trimmed });
                    widgetHistory.push({ role: "assistant", content: result.text });
                    if (widgetHistory.length > MAX_CHAT_CLIENT_HISTORY) {
                        widgetHistory.splice(0, widgetHistory.length - MAX_CHAT_CLIENT_HISTORY);
                    }
                    writeSessionChatHistory(widgetHistory);
                    appendWidgetMsg(result.text, "is-bot", result.links || []);
                    if (result.sessionExpired) {
                        showWidgetHint("Your sign-in session expired. Sign in again to save chat history to your account.");
                    }
                } else {
                    appendWidgetMsg(
                        result.text,
                        "is-error",
                        result.links || [],
                        result.retryable !== false ? trimmed : null
                    );
                }
            } catch {
                typingEl.remove();
                appendWidgetMsg(
                    "The travel assistant could not complete that request. Please try again.",
                    "is-error",
                    [],
                    trimmed
                );
            } finally {
                isResponding = false;
                sendBtn.disabled = false;
                input.disabled = false;
                autoResizeWidgetInput();
                input.focus();
            }
        };

        quickPrompts.forEach((qp) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "tp-assistant-chip";
            btn.textContent = qp.label;
            btn.addEventListener("click", () => submitPrompt(qp.query));
            chipsBar.appendChild(btn);
        });

        form.addEventListener("submit", (e) => {
            e.preventDefault();
            if (isResponding) return;
            const val = input.value.trim();
            if (!val) {
                showWidgetHint("Please enter a travel question first.");
                input.focus();
                return;
            }
            input.value = "";
            autoResizeWidgetInput();
            submitPrompt(val);
        });

        panel.appendChild(header);
        panel.appendChild(chipsBar);
        panel.appendChild(stream);
        panel.appendChild(hintEl);
        panel.appendChild(form);

        // Launcher button + tooltip
        const launcherWrap = document.createElement("div");
        launcherWrap.className = "tp-assistant-launcher-wrap";

        const launcher = document.createElement("button");
        launcher.type = "button";
        launcher.id = "tp-assistant-launcher";
        launcher.className = "tp-assistant-launcher";
        launcher.setAttribute("aria-label", "Open Travel Assistant");
        launcher.setAttribute("aria-expanded", "false");
        launcher.setAttribute("aria-controls", "tp-assistant-panel");
        launcher.innerHTML = TRAVEL_ASSISTANT_SVG;

        const tooltip = document.createElement("span");
        tooltip.className = "tp-assistant-tooltip";
        tooltip.setAttribute("role", "tooltip");
        tooltip.textContent = "Travel Assistant";

        launcherWrap.appendChild(launcher);
        launcherWrap.appendChild(tooltip);

        const setOpen = (open) => {
            root.classList.toggle("is-open", open);
            launcher.setAttribute("aria-expanded", open ? "true" : "false");
            launcher.setAttribute("aria-label", open ? "Close Travel Assistant" : "Open Travel Assistant");
            panel.setAttribute("aria-hidden", open ? "false" : "true");
            if (open) {
                hydrateWidgetHistoryOnce();
                setTimeout(() => input.focus(), 40);
            }
        };

        launcher.addEventListener("click", () => {
            setOpen(!root.classList.contains("is-open"));
        });
        minBtn.addEventListener("click", () => setOpen(false));
        closeBtn.addEventListener("click", () => {
            setOpen(false);
            launcher.focus();
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && root.classList.contains("is-open")) {
                setOpen(false);
                launcher.focus();
            }
        });

        root.appendChild(panel);
        root.appendChild(launcherWrap);
        document.body.appendChild(root);
    }

    const NAV_SESSION_HINT_KEY = "tp_nav_session_hint_v1";
    const NAV_SESSION_HINT_TTL_MS = 45 * 1000;
    const PROTECTED_AUTH_PAGES = new Set(["/profile.html", "/planner.html", "/budget.html"]);

    let cachedAuthPromise = null;

    function readNavSessionHint() {
        try {
            if (typeof sessionStorage === "undefined") return null;
            const raw = sessionStorage.getItem(NAV_SESSION_HINT_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed.ts !== "number") return null;
            if (Date.now() - parsed.ts > NAV_SESSION_HINT_TTL_MS) {
                sessionStorage.removeItem(NAV_SESSION_HINT_KEY);
                return null;
            }
            return parsed;
        } catch {
            return null;
        }
    }

    function writeNavSessionHint(user) {
        try {
            if (typeof sessionStorage === "undefined") return;
            if (user) {
                sessionStorage.setItem(
                    NAV_SESSION_HINT_KEY,
                    JSON.stringify({
                        ts: Date.now(),
                        authenticated: true,
                        firstName: (user.fullName || user.username || "Explorer").split(" ")[0],
                        avatar: user.profile?.profileImage || "✈️",
                    })
                );
            } else {
                sessionStorage.setItem(
                    NAV_SESSION_HINT_KEY,
                    JSON.stringify({ ts: Date.now(), authenticated: false })
                );
            }
        } catch {
            // Ignore storage restrictions
        }
    }

    function clearAuthCache() {
        cachedAuthPromise = null;
        try {
            if (typeof sessionStorage !== "undefined") {
                sessionStorage.removeItem(NAV_SESSION_HINT_KEY);
            }
        } catch {
            // Ignore storage restrictions
        }
    }

    function renderNavbarUserState(firstName, avatar) {
        const navAuthContainers = document.querySelectorAll(".nav-auth");
        navAuthContainers.forEach((container) => {
            if (container.dataset.skipGlobalSync === "true") return;
            container.innerHTML = "";

            const profileLink = document.createElement("a");
            profileLink.href = "profile.html";
            profileLink.className = "nav-user-pill";

            const avatarSpan = document.createElement("span");
            avatarSpan.textContent = avatar || "✈️";
            const greetingText = document.createTextNode(` ${firstName}`);
            profileLink.appendChild(avatarSpan);
            profileLink.appendChild(greetingText);

            const logoutBtn = document.createElement("button");
            logoutBtn.type = "button";
            logoutBtn.className = "btn-logout-nav";
            logoutBtn.textContent = "Logout";
            logoutBtn.addEventListener("click", (e) => {
                e.preventDefault();
                logoutUser();
            });

            container.appendChild(profileLink);
            container.appendChild(logoutBtn);
        });
    }

    async function logoutUser() {
        try {
            clearAuthCache();
            await fetch("/api/auth/logout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
            });
        } catch (err) {
            console.warn("Logout request error:", err);
        } finally {
            clearAuthCache();
            window.location.href = "index.html";
        }
    }

    async function syncNavbarSession(forceRefresh = false) {
        initMobileNavbar();
        try {
            const currentPath = (global.location?.pathname || "").toLowerCase();
            const isProtectedPage = PROTECTED_AUTH_PAGES.has(currentPath);

            // On public pages only, reuse a fresh (<45s) non-sensitive navbar display hint to avoid
            // redundant /api/auth/me DB roundtrips on every click. Protected pages always verify live.
            if (!forceRefresh && !isProtectedPage) {
                const hint = readNavSessionHint();
                if (hint) {
                    if (hint.authenticated && hint.firstName) {
                        renderNavbarUserState(hint.firstName, hint.avatar);
                        return { fullName: hint.firstName, profile: { profileImage: hint.avatar } };
                    }
                    return null;
                }
            }

            if (forceRefresh) {
                cachedAuthPromise = null;
            }
            if (!cachedAuthPromise) {
                cachedAuthPromise = fetch("/api/auth/me", {
                    method: "GET",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                }).then(async (res) => {
                    if (res.ok) {
                        return await res.json();
                    }
                    cachedAuthPromise = null;
                    if (res.status === 401) {
                        writeNavSessionHint(null);
                    }
                    return null;
                }).catch(() => {
                    cachedAuthPromise = null;
                    return null;
                });
            }

            const result = await cachedAuthPromise;
            const user = result?.data?.user || null;
            if (!user) return null;

            writeNavSessionHint(user);
            const firstName = (user.fullName || user.username || "Explorer").split(" ")[0];
            renderNavbarUserState(firstName, user.profile?.profileImage || "✈️");

            return user;
        } catch {
            return null;
        }
    }

    // -------------------------------------------------------------------------
    // Selective Navigation Prefetching & Lightweight Transition Progress Bar
    // -------------------------------------------------------------------------
    const PREFETCHABLE_NAV_PAGES = new Set([
        "index.html",
        "search.html",
        "budget.html",
        "recommendations.html",
        "map.html",
        "planner.html",
        "chatbot.html",
    ]);
    const prefetchedPages = new Set();

    function prefetchNavPage(href) {
        if (typeof document === "undefined" || !href) return;
        const conn = typeof navigator !== "undefined" ? navigator.connection : null;
        if (conn && (conn.saveData || conn.effectiveType === "2g" || conn.effectiveType === "slow-2g")) {
            return;
        }
        const cleanPage = href.split(/[?#]/)[0].replace(/^\/+/, "");
        if (!PREFETCHABLE_NAV_PAGES.has(cleanPage) || prefetchedPages.has(cleanPage)) {
            return;
        }
        const currentPage = (global.location?.pathname || "").replace(/^\/+/, "") || "index.html";
        if (cleanPage === currentPage) return;

        prefetchedPages.add(cleanPage);
        const link = document.createElement("link");
        link.rel = "prefetch";
        link.as = "document";
        link.href = cleanPage;
        document.head?.appendChild(link);
    }

    function initSpeculationRules() {
        if (typeof document === "undefined" || !document.head) return;
        if (document.getElementById("tp-speculation-rules")) return;
        if (typeof HTMLScriptElement === "undefined" || !HTMLScriptElement.supports || !HTMLScriptElement.supports("speculationrules")) {
            return;
        }
        const conn = typeof navigator !== "undefined" ? navigator.connection : null;
        if (conn && (conn.saveData || conn.effectiveType === "2g" || conn.effectiveType === "slow-2g")) {
            return;
        }
        const script = document.createElement("script");
        script.id = "tp-speculation-rules";
        script.type = "speculationrules";
        script.textContent = JSON.stringify({
            prefetch: [
                {
                    source: "document",
                    where: {
                        and: [
                            { href_matches: "/*.html*" },
                            { not: { href_matches: "/profile.html*" } },
                            { not: { href_matches: "/login.html*" } }
                        ]
                    },
                    eagerness: "moderate"
                }
            ]
        });
        document.head.appendChild(script);
    }

    function initSelectiveNavPrefetch() {
        if (typeof document === "undefined" || !document.body) return;
        if (document.body.dataset.tpNavPrefetchInit === "true") return;
        document.body.dataset.tpNavPrefetchInit = "true";

        initSpeculationRules();

        const navLinks = document.querySelectorAll(".navbar a[href]");
        navLinks.forEach((anchor) => {
            const href = anchor.getAttribute("href") || "";
            const cleanPage = href.split(/[?#]/)[0].replace(/^\/+/, "");
            if (!PREFETCHABLE_NAV_PAGES.has(cleanPage)) return;
            const trigger = () => prefetchNavPage(cleanPage);
            anchor.addEventListener("pointerenter", trigger, { once: true, passive: true });
            anchor.addEventListener("touchstart", trigger, { once: true, passive: true });
            anchor.addEventListener("focus", trigger, { once: true, passive: true });
        });
    }

    function initNavigationProgressIndicator() {
        if (typeof document === "undefined" || !document.body) return;
        if (document.body.dataset.tpNavProgressInit === "true") return;
        document.body.dataset.tpNavProgressInit = "true";
        let bar = document.getElementById("tp-nav-progress");
        if (!bar) {
            bar = document.createElement("div");
            bar.id = "tp-nav-progress";
            bar.className = "tp-nav-progress";
            bar.setAttribute("aria-hidden", "true");
            document.body.appendChild(bar);
        }

        const resetBar = () => bar.classList.remove("is-active");
        global.addEventListener("pageshow", resetBar);

        document.addEventListener("click", (e) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
                return;
            }
            const anchor = e.target?.closest?.("a[href]");
            if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
            const rawHref = anchor.getAttribute("href") || "";
            if (!rawHref || rawHref.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(rawHref)) {
                return;
            }
            try {
                const targetUrl = new URL(rawHref, global.location.href);
                if (
                    targetUrl.origin === global.location.origin &&
                    targetUrl.pathname !== global.location.pathname
                ) {
                    bar.classList.add("is-active");
                    setTimeout(resetBar, 4000);
                }
            } catch {
                // Ignore invalid URLs
            }
        });
    }

    const TRIP_BASKET_KEY = "tp_multi_dest_basket_v1";
    const SELECTED_DEST_KEY = "tp_selected_destination_v1";

    function setSelectedDestination(place) {
        if (!place || !place.name) return null;
        const lat = Number(place.latitude);
        const lng = Number(place.longitude);
        const hasValidCoords = isValidCoordinate(lat, lng) && !(lat === 0 && lng === 0);
        if (!hasValidCoords) return null;

        const clean = {
            placeId: String(place.placeId || `place:${lat.toFixed(5)}_${lng.toFixed(5)}`),
            name: String(place.name).trim(),
            displayName: String(place.displayName || place.formattedAddress || place.name).trim(),
            city: place.city ? String(place.city).trim() : null,
            region: place.region || place.state ? String(place.region || place.state).trim() : null,
            state: place.state || place.region ? String(place.state || place.region).trim() : null,
            country: String(place.country || "").trim(),
            countryCode: String(place.countryCode || "").trim().toUpperCase(),
            formattedAddress: String(place.formattedAddress || place.displayName || place.name).trim(),
            category: String(place.category || "place").trim(),
            placeType: String(place.placeType || place.category || "place").trim().toLowerCase(),
            latitude: lat,
            longitude: lng,
            selectedAt: Date.now(),
        };

        try {
            if (typeof sessionStorage !== "undefined") {
                sessionStorage.setItem(SELECTED_DEST_KEY, JSON.stringify(clean));
            }
        } catch {
            // Ignore quota/privacy errors
        }
        return clean;
    }

    function getSelectedDestination() {
        try {
            if (typeof sessionStorage === "undefined") return null;
            const raw = sessionStorage.getItem(SELECTED_DEST_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.name) return null;
            if (!isValidCoordinate(parsed.latitude, parsed.longitude) || (parsed.latitude === 0 && parsed.longitude === 0)) {
                return null;
            }
            return parsed;
        } catch {
            return null;
        }
    }

    function buildSelectedDestinationUrl(targetPage, place) {
        const clean = setSelectedDestination(place);
        if (!clean) {
            return targetPage;
        }
        const label = [clean.name, clean.region && clean.region.toLowerCase() !== clean.name.toLowerCase() ? clean.region : null, clean.country]
            .filter(Boolean)
            .join(", ");
        const params = new URLSearchParams();
        if (targetPage === "search.html") {
            params.set("query", label || clean.name);
        } else if (targetPage === "recommendations.html" || targetPage === "planner.html") {
            params.set("dest", label || clean.name);
        } else if (targetPage === "map.html") {
            params.set("city", label || clean.name);
        } else {
            params.set("query", label || clean.name);
        }
        params.set("placeId", clean.placeId);
        params.set("lat", clean.latitude.toFixed(6));
        params.set("lng", clean.longitude.toFixed(6));
        if (clean.country) params.set("country", clean.country);
        if (clean.countryCode) params.set("countryCode", clean.countryCode);
        if (clean.region) params.set("region", clean.region);
        if (clean.placeType) params.set("placeType", clean.placeType);
        return `${targetPage}?${params.toString()}`;
    }

    function debounce(fn, delayMs = 280) {
        let timerId = null;
        return function (...args) {
            if (timerId) clearTimeout(timerId);
            timerId = setTimeout(() => fn.apply(this, args), delayMs);
        };
    }

    function parseGeoNotes(raw) {
        const text = typeof raw === "string" ? raw : "";
        const match = text.match(/\[geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\]/);
        if (!match) {
            return { cleanText: text.trim(), latitude: null, longitude: null };
        }
        const lat = Number(match[1]);
        const lng = Number(match[2]);
        const cleanText = text.replace(match[0], "").trim();
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return { cleanText, latitude: null, longitude: null };
        }
        return { cleanText, latitude: lat, longitude: lng };
    }

    function encodeGeoNotes(text, lat, lng) {
        const cleaned = parseGeoNotes(text).cleanText;
        const latNum = Number(lat);
        const lngNum = Number(lng);
        if (!Number.isFinite(latNum) || !Number.isFinite(lngNum) || lat === null || lng === null || lat === "" || lng === "") {
            return cleaned || null;
        }
        const tag = `[geo:${latNum.toFixed(5)},${lngNum.toFixed(5)}]`;
        const combined = cleaned ? `${cleaned} ${tag}` : tag;
        return combined.slice(0, 1990);
    }

    function getTripBasket() {
        try {
            if (typeof sessionStorage === "undefined") return [];
            const raw = sessionStorage.getItem(TRIP_BASKET_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveTripBasket(items) {
        try {
            if (typeof sessionStorage === "undefined") return;
            sessionStorage.setItem(TRIP_BASKET_KEY, JSON.stringify(Array.isArray(items) ? items : []));
        } catch {
            // Ignore quota errors
        }
    }

    function addToTripBasket(place) {
        if (!place || !place.name) return getTripBasket();
        const items = getTripBasket();
        const exists = items.some(
            (item) =>
                (item.placeId && place.placeId && item.placeId === place.placeId) ||
                (item.name.toLowerCase() === place.name.toLowerCase() &&
                    Math.abs(Number(item.latitude || 0) - Number(place.latitude || 0)) < 0.01)
        );
        if (!exists) {
            items.push({
                placeId: place.placeId || `custom:${Date.now()}`,
                name: place.name,
                country: place.country || "",
                countryCode: place.countryCode || "",
                region: place.region || null,
                city: place.city || place.name,
                formattedAddress: place.formattedAddress || place.name,
                latitude: Number(place.latitude),
                longitude: Number(place.longitude),
                category: place.category || "city",
                imageUrl: place.imageUrl || null,
            });
            saveTripBasket(items);
        }
        return items;
    }

    function removeFromTripBasket(index) {
        const items = getTripBasket();
        if (index >= 0 && index < items.length) {
            items.splice(index, 1);
            saveTripBasket(items);
        }
        return items;
    }

    function moveTripBasketItem(index, delta) {
        const items = getTripBasket();
        const target = index + delta;
        if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
            return items;
        }
        const [moved] = items.splice(index, 1);
        items.splice(target, 0, moved);
        saveTripBasket(items);
        return items;
    }

    function clearTripBasket() {
        saveTripBasket([]);
    }

    async function fetchSavedPlaces() {
        const res = await apiFetch("/api/saved-places");
        return res.data?.savedPlaces || [];
    }

    async function savePlaceToServer(place) {
        const allowedCats = new Set(["sight", "tourism", "lodging", "dining", "transit"]);
        const rawCat = String(place.category || "tourism").toLowerCase();
        const mappedCat =
            rawCat === "food" ? "dining" :
            rawCat === "historical" ? "sight" :
            allowedCats.has(rawCat) ? rawCat : "tourism";

        const res = await apiFetch("/api/saved-places", {
            method: "POST",
            body: JSON.stringify({
                placeName: String(place.name || "Place").slice(0, 180),
                location: String(place.formattedAddress || place.city || place.name || "Global").slice(0, 255),
                country: String(place.country || place.countryCode || "World").slice(0, 100),
                latitude: Number(place.latitude),
                longitude: Number(place.longitude),
                category: mappedCat,
            }),
        });
        return res.data?.savedPlace;
    }

    async function deleteSavedPlace(placeId) {
        return await apiFetch(`/api/saved-places/${encodeURIComponent(placeId)}`, {
            method: "DELETE",
        });
    }

    // -------------------------------------------------------------------------
    // Accurate Coordinate Validation, Browser Geolocation & Reverse Geocoding
    // -------------------------------------------------------------------------

    function isValidCoordinate(lat, lng) {
        if (lat === null || lat === undefined || lng === null || lng === undefined || lat === "" || lng === "") {
            return false;
        }
        const latNum = typeof lat === "number" ? lat : Number(lat);
        const lngNum = typeof lng === "number" ? lng : Number(lng);
        if (
            !Number.isFinite(latNum) ||
            !Number.isFinite(lngNum) ||
            latNum < -90 ||
            latNum > 90 ||
            lngNum < -180 ||
            lngNum > 180
        ) {
            return false;
        }
        // Reject Null Island (0, 0) placeholder coordinates returned by broken records
        if (latNum === 0 && lngNum === 0) {
            return false;
        }
        return true;
    }

    /**
     * Converts validated latitude & longitude into Leaflet [lat, lng] order.
     * Returns null when coordinates are invalid or out of range.
     */
    function toLeafletLatLng(lat, lng) {
        const latNum = Number(lat);
        const lngNum = Number(lng);
        if (!isValidCoordinate(latNum, lngNum)) return null;
        return [latNum, lngNum];
    }

    /**
     * Converts GeoJSON [longitude, latitude] into Leaflet [latitude, longitude].
     */
    function geoJsonToLeafletLatLng(coords) {
        if (!Array.isArray(coords) || coords.length < 2) return null;
        const lngNum = Number(coords[0]);
        const latNum = Number(coords[1]);
        if (!isValidCoordinate(latNum, lngNum)) return null;
        return [latNum, lngNum];
    }

    function calculateDistanceKm(lat1, lng1, lat2, lng2) {
        if (!isValidCoordinate(lat1, lng1) || !isValidCoordinate(lat2, lng2)) return null;
        const toRad = (deg) => (deg * Math.PI) / 180;
        const R = 6371;
        const dLat = toRad(Number(lat2) - Number(lat1));
        const dLng = toRad(Number(lng2) - Number(lng1));
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(Number(lat1))) *
                Math.cos(toRad(Number(lat2))) *
                Math.sin(dLng / 2) *
                Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c * 10) / 10;
    }

    function classifyLocationAccuracy(accuracyMeters) {
        const acc = Number(accuracyMeters);
        if (!Number.isFinite(acc) || acc < 0) {
            return {
                tier: "unknown",
                meters: null,
                label: "Accuracy not reported",
                isPoor: true,
                warning: "Your browser did not report an accuracy estimate for this reading.",
            };
        }
        if (acc <= 50) {
            return {
                tier: "high",
                meters: Math.round(acc),
                label: `±${Math.round(acc)} m`,
                isPoor: false,
                warning: null,
            };
        }
        if (acc <= 150) {
            return {
                tier: "moderate",
                meters: Math.round(acc),
                label: `±${Math.round(acc)} m`,
                isPoor: false,
                warning: null,
            };
        }
        if (acc <= 1000) {
            return {
                tier: "low",
                meters: Math.round(acc),
                label: `±${Math.round(acc)} m (approximate)`,
                isPoor: true,
                warning: `Browser reported approximate accuracy (±${Math.round(acc)} m). Positioning may rely on Wi-Fi or network signals rather than GPS.`,
            };
        }
        const km = (acc / 1000).toFixed(1);
        return {
            tier: "poor",
            meters: Math.round(acc),
            label: `±${km} km (coarse)`,
            isPoor: true,
            warning: `Browser reported coarse accuracy (±${km} km). Use manual destination search for a more exact location.`,
        };
    }

    let geolocationInFlightPromise = null;

    /**
     * Explicit user-initiated browser geolocation request.
     * Never silently substitutes IP geolocation; captures lat, lng, accuracy (m), and timestamp.
     */
    function requestBrowserLocation(customOptions = {}) {
        if (geolocationInFlightPromise) {
            return geolocationInFlightPromise;
        }

        const nav = typeof navigator !== "undefined" ? navigator : null;
        if (!nav || !nav.geolocation || typeof nav.geolocation.getCurrentPosition !== "function") {
            const unsupportedErr = new Error(
                "Browser geolocation is not supported on this device. Please enable location services or search manually."
            );
            unsupportedErr.geoCode = "UNSUPPORTED";
            return Promise.reject(unsupportedErr);
        }

        const geoOptions = {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
            ...customOptions,
        };

        geolocationInFlightPromise = new Promise((resolve, reject) => {
            nav.geolocation.getCurrentPosition(
                (position) => {
                    const lat = Number(position?.coords?.latitude);
                    const lng = Number(position?.coords?.longitude);
                    if (!isValidCoordinate(lat, lng)) {
                        const invalidErr = new Error(
                            "Unable to determine your location. Received invalid coordinates from device."
                        );
                        invalidErr.geoCode = "INVALID_COORDINATES";
                        reject(invalidErr);
                        return;
                    }

                    const rawAccuracy = Number(position?.coords?.accuracy);
                    const accuracyMeters =
                        Number.isFinite(rawAccuracy) && rawAccuracy >= 0 ? rawAccuracy : null;
                    const timestampMs =
                        typeof position?.timestamp === "number" && Number.isFinite(position.timestamp)
                            ? position.timestamp
                            : Date.now();

                    resolve({
                        latitude: lat,
                        longitude: lng,
                        accuracy: accuracyMeters,
                        accuracyInfo: classifyLocationAccuracy(accuracyMeters),
                        timestamp: timestampMs,
                        timestampIso: new Date(timestampMs).toISOString(),
                    });
                },
                (geoErr) => {
                    const codeNum = geoErr && typeof geoErr.code === "number" ? geoErr.code : 0;
                    let geoCode = "POSITION_UNAVAILABLE";
                    let message =
                        "Unable to determine your location. Please enable location services or search manually.";

                    if (codeNum === 1) {
                        geoCode = "PERMISSION_DENIED";
                        message =
                            "Location permission denied. Please enable location services or search manually.";
                    } else if (codeNum === 3) {
                        geoCode = "TIMEOUT";
                        message =
                            "Location request timed out. Please enable location services or search manually.";
                    }

                    const wrapped = new Error(message);
                    wrapped.geoCode = geoCode;
                    wrapped.originalCode = codeNum;
                    reject(wrapped);
                },
                geoOptions
            );
        }).finally(() => {
            geolocationInFlightPromise = null;
        });

        return geolocationInFlightPromise;
    }

    async function reverseGeocodeCoordinates(lat, lng) {
        if (!isValidCoordinate(lat, lng)) {
            throw new Error("Invalid coordinates supplied for address lookup.");
        }
        const params = new URLSearchParams({
            lat: String(Number(lat)),
            lng: String(Number(lng)),
        });
        const res = await apiFetch(`/api/geo/reverse?${params.toString()}`);
        return res.data;
    }

    global.TripUI = {
        escapeHtml,
        getCurrencyDecimals,
        getCurrencyMeta,
        resolveCurrencyForCountry,
        ensureCurrencyOption,
        calculateInclusiveTripDays,
        formatMoney,
        formatDate,
        toDateInputValue,
        getSafeRedirect,
        extractApiError,
        apiFetch,
        showBanner,
        clearBanner,
        showToast,
        openModal,
        closeModal,
        initMobileNavbar,
        initScrollReveal,
        initCardAnimations,
        observeAnimatedCards,
        attachImageFallbacks,
        createSafeImageFallbackNode,
        resolveTravelAssistantReply,
        loadTravelAssistantHistory,
        writeSessionChatHistory,
        initFloatingTravelAssistant,
        syncNavbarSession,
        clearAuthCache,
        logoutUser,
        getDestinationPhoto,
        icons: SVG_ICONS,
        debounce,
        parseGeoNotes,
        encodeGeoNotes,
        getTripBasket,
        saveTripBasket,
        addToTripBasket,
        removeFromTripBasket,
        moveTripBasketItem,
        clearTripBasket,
        setSelectedDestination,
        getSelectedDestination,
        buildSelectedDestinationUrl,
        fetchSavedPlaces,
        savePlaceToServer,
        deleteSavedPlace,
        isValidCoordinate,
        toLeafletLatLng,
        geoJsonToLeafletLatLng,
        calculateDistanceKm,
        classifyLocationAccuracy,
        requestBrowserLocation,
        reverseGeocodeCoordinates,
    };

    if (typeof document !== "undefined") {
        document.addEventListener("DOMContentLoaded", () => {
            initMobileNavbar();
            initScrollReveal();
            initCardAnimations();
            attachImageFallbacks(document);
            initFloatingTravelAssistant();
            initSelectiveNavPrefetch();
            initNavigationProgressIndicator();
        });
    }
})(window);
