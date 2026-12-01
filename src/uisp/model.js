// -----------------------------------------------------------------------------
// The UISP answers, reduced to what the integration uses.
//
// A device is kept only when UISP manages it (`authorized`): a device waiting
// for adoption has no site and no data yet. Every number UISP may leave out
// (an offline device has no CPU) becomes null, never 0.
// -----------------------------------------------------------------------------

/**
 * @typedef {object} Equipment
 * @property {string} id UISP device id (UUID), for the restart command
 * @property {string} key stable key of the Gladys device: the MAC (12 hex
 *   digits), or the UUID without dashes when UISP knows no MAC
 * @property {string} name
 * @property {string|null} model model name ("LiteBeam 5AC Gen2")
 * @property {string|null} role router, switch, station, ap, ptp, gpon...
 * @property {boolean} wireless a radio (category "wireless"): has a signal
 * @property {boolean} traffic a WAN or radio interface gives rx/tx
 * @property {string|null} siteId
 * @property {string|null} siteName
 * @property {string} status active, disconnected, inactive...
 * @property {boolean} online
 * @property {number|null} cpu percent
 * @property {number|null} ram percent
 * @property {number|null} temperature °C
 * @property {number|null} uptime seconds
 * @property {number|null} signal dBm, radios only
 * @property {string|null} firmware
 * @property {number|null} rx received, bit/s (WAN port, else radio interface)
 * @property {number|null} tx sent, bit/s
 * @property {string|null} ip
 */

/**
 * @typedef {object} Outage
 * @property {string} id
 * @property {string|null} deviceId
 * @property {string|null} siteId
 * @property {string} type outage or unreachable
 * @property {string|null} start ISO date
 */

/**
 * @typedef {object} Snapshot
 * @property {{ id: string, name: string, parent: string|null }[]} sites
 * @property {Equipment[]} devices
 * @property {Outage[]} outages in progress
 */

const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const str = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);

/** 12 lowercase hex digits, or null. */
export function normalizeMac(value) {
  const hex = String(value ?? '')
    .toLowerCase()
    .replace(/[^0-9a-f]/g, '');
  return hex.length === 12 ? hex : null;
}

/** "fcecda000001" -> "FC:EC:DA:00:00:01", as UISP shows it. */
export const macDisplay = (key) =>
  /^[0-9a-f]{12}$/.test(key) ? key.match(/../g).join(':').toUpperCase() : null;

/** The interface whose rates stand for the device's traffic. */
function trafficInterface(identification, interfaces) {
  if (!Array.isArray(interfaces)) return null;
  const byName = (name) => interfaces.find((i) => i?.identification?.name === name);
  const wan = str(identification.wanInterfaceId) && byName(identification.wanInterfaceId);
  if (wan) return wan;
  // A radio in bridge mode has no WAN: its wireless interface is the link.
  return interfaces.find((i) => i?.identification?.type === 'wlan') ?? null;
}

/**
 * @param {any} raw one item of GET /devices
 * @returns {Equipment | null}
 */
export function toEquipment(raw) {
  const identification = raw?.identification;
  const id = str(identification?.id);
  if (!id || identification.authorized === false) {
    return null;
  }
  const overview = raw.overview ?? {};
  const status = str(overview.status) ?? str(identification.status) ?? 'unknown';
  const traffic = trafficInterface(identification, raw.interfaces);
  const online = status === 'active';
  return {
    id,
    key: normalizeMac(identification.mac) ?? id.toLowerCase().replace(/[^0-9a-f]/g, ''),
    name:
      str(identification.displayName) ??
      str(identification.name) ??
      str(identification.hostname) ??
      id,
    model: str(identification.modelName) ?? str(identification.model),
    role: str(identification.role),
    wireless: identification.category === 'wireless',
    traffic: traffic !== null,
    siteId: str(identification.site?.id),
    siteName: str(identification.site?.name),
    status,
    online,
    cpu: num(overview.cpu),
    ram: num(overview.ram),
    temperature: num(overview.temperature),
    uptime: num(overview.uptime),
    signal: num(overview.signal),
    firmware: str(identification.firmwareVersion) ?? str(raw.firmware?.current),
    rx: traffic ? num(traffic.statistics?.rxrate) : null,
    tx: traffic ? num(traffic.statistics?.txrate) : null,
    ip: str(raw.ipAddress)?.split('/')[0] ?? str(identification.ip),
  };
}

/**
 * @param {any} raw one item of GET /outages
 * @returns {Outage | null}
 */
export function toOutage(raw) {
  const id = str(raw?.id);
  if (!id || raw.inProgress === false) return null;
  return {
    id,
    deviceId: str(raw.device?.id),
    siteId: str(raw.site?.id) ?? str(raw.device?.site?.id),
    type: str(raw.type) ?? 'outage',
    start: str(raw.startTimestamp),
  };
}

/**
 * The part of a snapshot on the followed sites: a device matches by the id or
 * the name of its site, or of the parent of its site (a client site, in UISP
 * CRM terms, hangs under a site). An empty filter keeps everything.
 * @param {Snapshot} snapshot
 * @param {string[]} filter lowercase site names or ids
 * @returns {Snapshot}
 */
export function filterSites(snapshot, filter) {
  if (filter.length === 0) return snapshot;
  const byId = new Map(snapshot.sites.map((site) => [site.id, site]));
  const matches = (siteId) => {
    for (let site = byId.get(siteId), depth = 0; site && depth < 4; depth += 1) {
      if (filter.includes(site.id.toLowerCase()) || filter.includes(site.name.toLowerCase())) {
        return true;
      }
      site = site.parent ? byId.get(site.parent) : null;
    }
    return false;
  };
  return {
    ...snapshot,
    devices: snapshot.devices.filter((device) => matches(device.siteId)),
    outages: snapshot.outages.filter((outage) => matches(outage.siteId)),
  };
}
