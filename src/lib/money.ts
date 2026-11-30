/**
 * Precision monetary arithmetic utilities using integer minor units (e.g. cents)
 * to eliminate IEEE-754 floating-point precision drift across budget calculations.
 */

const ZERO_DECIMAL_CURRENCIES = new Set([
  "BIF",
  "CLP",
  "DJF",
  "GNF",
  "ISK",
  "JPY",
  "KMF",
  "KRW",
  "PYG",
  "RWF",
  "UGX",
  "VND",
  "VUV",
  "XAF",
  "XOF",
  "XPF",
]);

const THREE_DECIMAL_CURRENCIES = new Set([
  "BHD",
  "IQD",
  "JOD",
  "KWD",
  "LYD",
  "OMR",
  "TND",
]);

/**
 * Returns standard ISO-4217 decimal precision for a 3-letter currency code.
 */
export function getCurrencyDecimals(currency: string): number {
  const code = (currency || "USD").toUpperCase();
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
  return 2;
}

/**
 * Checks whether a numeric amount conforms to the allowed decimal places of the currency.
 */
export function hasValidCurrencyPrecision(
  amount: number,
  currency: string
): boolean {
  if (!Number.isFinite(amount)) return false;
  const decimals = getCurrencyDecimals(currency);
  const factor = Math.pow(10, decimals);
  const scaled = amount * factor;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

/**
 * Converts a major-unit monetary value (e.g., 12.34 USD) into integer minor units (1234).
 */
export function toMinorUnits(amount: number, currency: string): number {
  const decimals = getCurrencyDecimals(currency);
  const factor = Math.pow(10, decimals);
  return Math.round((amount + Number.EPSILON) * factor);
}

/**
 * Converts integer minor units back to a properly rounded major-unit number.
 */
export function fromMinorUnits(minorUnits: number, currency: string): number {
  const decimals = getCurrencyDecimals(currency);
  const factor = Math.pow(10, decimals);
  return Number((minorUnits / factor).toFixed(decimals));
}

/**
 * Rounds a monetary value to its currency's exact decimal precision.
 */
export function roundMoney(amount: number, currency: string): number {
  return fromMinorUnits(toMinorUnits(amount, currency), currency);
}

/**
 * Sums an array of monetary amounts in exact integer minor units.
 */
export function sumMoney(amounts: number[], currency: string): number {
  const totalMinor = amounts.reduce(
    (acc, val) => acc + toMinorUnits(val || 0, currency),
    0
  );
  return fromMinorUnits(totalMinor, currency);
}

/**
 * Subtracts b from a in exact integer minor units.
 */
export function subtractMoney(
  a: number,
  b: number,
  currency: string
): number {
  const diffMinor = toMinorUnits(a, currency) - toMinorUnits(b, currency);
  return fromMinorUnits(diffMinor, currency);
}

/**
 * Safely computes budget utilization percentage (2 decimal places), handling 0 budgets cleanly.
 */
export function calculateUtilizationPercentage(
  spent: number,
  budget: number,
  currency: string
): number {
  const budgetMinor = toMinorUnits(budget, currency);
  if (budgetMinor <= 0) {
    return 0;
  }
  const spentMinor = toMinorUnits(spent, currency);
  return Number(((spentMinor / budgetMinor) * 100).toFixed(2));
}
