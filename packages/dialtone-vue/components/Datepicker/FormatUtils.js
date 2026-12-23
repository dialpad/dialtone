import { DialtoneLocalization } from '@/localization';

/**
 * Formats a date into a long format using the specified locale.
 *
 * @param {Date} date - The date to format.
 * @param {string} [locale] - The locale to use for formatting. Defaults to the user's preferred locale.
 * @returns {string} The formatted date string.
 */
export function formatLong (date, locale = null) {
  return new Intl.DateTimeFormat(locale || DialtoneLocalization.getPreferredLocale(), { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(date);
}

/**
 * Formats the given date in medium format.
 *
 * @param {Date} date - The date to be formatted.
 * @param {string} [locale] - The locale to be used for formatting. Defaults to the user's preferred locale.
 * @returns {string} The formatted date string in medium format.
 */
export function formatMedium (date, locale = null) {
  return new Intl.DateTimeFormat(locale || DialtoneLocalization.getPreferredLocale(), { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
}

/**
 * Formats a date into a short string representation.
 * @param {Date} date - The date to format.
 * @param {string} [locale] - The locale to use for formatting. Defaults to the user's preferred locale.
 * @param {boolean} [showWeekday=true] - Whether to include the weekday in the formatted string. Defaults to true.
 * @returns {string} The formatted date string.
 */
export function formatShort (date, locale = null, showWeekday = true) {
  const options = showWeekday ? { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' };
  return new Intl.DateTimeFormat(locale || DialtoneLocalization.getPreferredLocale(), options).format(date);
}

/**
 * Formats a date without the year.
 *
 * @param {Date} date - The date to format.
 * @param {string} [locale] - The locale to use for formatting. Defaults to the user's preferred locale.
 * @param {boolean} [abbreviated=false] - Whether to use abbreviated month names. Defaults to false.
 * @returns {string} The formatted date without the year.
 */
export function formatNoYear (date, locale = null, abbreviated = false) {
  const monthFormat = abbreviated ? 'short' : 'long';
  return new Intl.DateTimeFormat(locale || DialtoneLocalization.getPreferredLocale(), { month: monthFormat, day: 'numeric' }).format(date);
}

/**
 * Formats a date into a numerical string representation.
 *
 * @param {Date} date - The date to format.
 * @param {string} [locale] - The locale to use for formatting. Defaults to the user's preferred locale.
 * @returns {string} The formatted numerical date string.
 */
export function formatNumerical (date, locale = null) {
  return new Intl.DateTimeFormat(locale || DialtoneLocalization.getPreferredLocale(), { year: '2-digit', month: '2-digit', day: '2-digit' }).format(date);
}

export default {
  formatLong,
  formatMedium,
  formatShort,
  formatNoYear,
  formatNumerical,
};
