// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys, from the `config_schema` of
// `gladys-assistant-integration.json`. This module provides the defaults (they
// MUST match the manifest `default` values, test/manifest.test.js checks it)
// and normalizes the received object, so the rest of the code never deals with
// `undefined` nor with a boolean typed as a string.
// -----------------------------------------------------------------------------

/** Languages of the feature names and of the texts the container produces. */
export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** Refresh intervals offered, in seconds (select values are strings). */
export const POLL_INTERVALS = ['60', '120', '300', '600'];

export const DEFAULT_CONFIG = {
  uisp_url: '',
  api_token: '',
  sites: '',
  accept_self_signed: false,
  poll_interval: '60',
  allow_reboot: false,
  language: 'fr',
};

/** The config keys that hold a secret: never logged, never shown. */
export const SECRET_KEYS = ['api_token'];

const bool = (value, fallback) =>
  typeof value === 'boolean'
    ? value
    : value === 'true'
      ? true
      : value === 'false'
        ? false
        : fallback;

/**
 * Merge the user config with the defaults, with the right types.
 * @param {Record<string, unknown>} [raw] config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const config = { ...DEFAULT_CONFIG };
  for (const key of ['uisp_url', 'sites']) {
    config[key] = typeof raw[key] === 'string' ? raw[key].trim() : DEFAULT_CONFIG[key];
  }
  // A token is pasted: spaces around it are a copy accident, never part of it.
  config.api_token = typeof raw.api_token === 'string' ? raw.api_token.trim() : '';
  config.poll_interval = POLL_INTERVALS.includes(String(raw.poll_interval))
    ? String(raw.poll_interval)
    : DEFAULT_CONFIG.poll_interval;
  config.language = LANGUAGES.includes(raw.language) ? raw.language : DEFAULT_CONFIG.language;
  for (const key of ['accept_self_signed', 'allow_reboot']) {
    config[key] = bool(raw[key], DEFAULT_CONFIG[key]);
  }
  return config;
}

/** Whether the config holds what is needed to connect. */
export function isConfigured(config) {
  return Boolean(config.uisp_url && config.api_token);
}

/** Milliseconds between two reads of UISP. */
export function pollIntervalMs(config) {
  return Number(config.poll_interval) * 1000;
}

/**
 * The sites to follow, as typed by the user: names or ids, separated by
 * commas or semicolons, compared without case. Empty: every site.
 * @param {{ sites: string }} config
 * @returns {string[]}
 */
export function siteFilter(config) {
  return config.sites
    .split(/[,;]/)
    .map((site) => site.trim().toLowerCase())
    .filter(Boolean);
}
