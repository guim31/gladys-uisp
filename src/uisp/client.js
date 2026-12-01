// -----------------------------------------------------------------------------
// The UISP NMS API v2.1 (`/nms/api/v2.1`, header `x-auth-token`), read-only
// but for the restart of a device.
//
// One read ("snapshot") costs three requests whatever the number of devices:
//   GET /sites                        names of the sites (and parent sites)
//   GET /devices?withInterfaces=true  every device, its overview, its ports
//   GET /outages?count=100&page=1&inProgress=true   outages in progress
// The connection test adds GET /nms/version. Shapes: the Joi schemas of
// UISP 3.1 (DeviceStatusOverview, Outage, SiteIdentification), checked on a
// real UISP 3.1.73 for what an instance without hardware answers.
// -----------------------------------------------------------------------------

import { normalizeBaseUrl, requestJson } from './http.js';
import { ERROR_KINDS, UispApiError } from './errors.js';
import { toEquipment, toOutage } from './model.js';

export const API_PATH = '/nms/api/v2.1';

/** Outages read per request: a home network never has that many at once. */
const OUTAGE_PAGE = 100;

/**
 * @param {object} config normalized config
 * @param {object} [options]
 * @param {typeof requestJson} [options.send] the transport (tests may replace it)
 */
export function createUispClient(config, { send = requestJson } = {}) {
  const origin = normalizeBaseUrl(config.uisp_url);
  const base = `${origin}${API_PATH}`;

  async function call(method, path) {
    if (!origin) {
      throw new UispApiError('the UISP address cannot be read', { kind: ERROR_KINDS.NOT_UISP });
    }
    const answer = await send({
      url: `${base}${path}`,
      method,
      headers: { 'x-auth-token': config.api_token },
      insecure: config.accept_self_signed,
    });
    const { status, json } = answer;
    if (status === 401) {
      throw new UispApiError('API token refused', { kind: ERROR_KINDS.AUTH, status });
    }
    if (status === 403) {
      throw new UispApiError('the API token may not do this', {
        kind: ERROR_KINDS.FORBIDDEN,
        status,
      });
    }
    if (status >= 500 && json === undefined) {
      // UISP restarting or updating behind its proxy: unreachable for now.
      throw new UispApiError(`HTTP ${status}`, { status });
    }
    if (status >= 200 && status < 300 && json === undefined && method !== 'GET') {
      // A command UISP accepted without a body.
      return null;
    }
    if (json === undefined || (status === 404 && typeof json?.statusCode !== 'number')) {
      // A web page, nothing at all: not the UISP API.
      throw new UispApiError(`not the UISP API (HTTP ${status})`, {
        kind: ERROR_KINDS.NOT_UISP,
        status,
      });
    }
    if (status === 404) {
      throw new UispApiError('not found', { kind: ERROR_KINDS.NOT_FOUND, status });
    }
    if (status < 200 || status >= 300) {
      const message = typeof json?.message === 'string' ? json.message.slice(0, 80) : '';
      throw new UispApiError(`HTTP ${status}${message ? ` ${message}` : ''}`, { status });
    }
    return json;
  }

  const list = (value, what) => {
    if (!Array.isArray(value)) {
      throw new UispApiError(`unexpected ${what} answer`, { kind: ERROR_KINDS.NOT_UISP });
    }
    return value;
  };

  return {
    /** The UISP version, e.g. "3.1.73" (also proves the address and the token). */
    async version() {
      const json = await call('GET', '/nms/version');
      // /nms/version answers without a token: check the token too.
      await call('GET', '/sites');
      return typeof json?.version === 'string' ? json.version : null;
    },

    /**
     * One read of UISP.
     * @returns {Promise<import('./model.js').Snapshot>}
     */
    async snapshot() {
      const sites = list(await call('GET', '/sites'), 'sites');
      const devices = list(await call('GET', '/devices?withInterfaces=true'), 'devices');
      const outages = await call('GET', `/outages?count=${OUTAGE_PAGE}&page=1&inProgress=true`);
      const siteNames = new Map(
        sites
          .map((site) => [site?.identification?.id ?? site?.id, site?.identification?.name])
          .filter(([id, name]) => typeof id === 'string' && typeof name === 'string'),
      );
      const siteParents = new Map(
        sites
          .map((site) => [site?.identification?.id ?? site?.id, site?.identification?.parent?.id])
          .filter(([id, parent]) => typeof id === 'string' && typeof parent === 'string'),
      );
      return {
        sites: [...siteNames].map(([id, name]) => ({
          id,
          name,
          parent: siteParents.get(id) ?? null,
        })),
        devices: devices.map(toEquipment).filter(Boolean),
        outages: list(outages?.items, 'outages').map(toOutage).filter(Boolean),
      };
    },

    /** @param {string} id UISP device id */
    async restart(id) {
      await call('POST', `/devices/${encodeURIComponent(id)}/restart`);
    },
  };
}
