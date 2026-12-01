// -----------------------------------------------------------------------------
// The Gladys devices built from a read of UISP.
//
// - One device per UISP device ("device": router, switch, airMAX, airFiber,
//   ONU...), keyed on its MAC: online, CPU, memory, uptime, firmware, plus the
//   temperature when UISP gives one, the signal of a radio, and the received
//   and sent throughput of its WAN port (or of its radio interface).
// - One summary device ("server"): devices online and offline, outages in
//   progress, on the followed sites.
//
// External ids are forever: `ext:<selector>:device:<mac>` (12 lowercase hex
// digits; the UISP id without dashes when UISP knows no MAC) and
// `ext:<selector>:server:uisp`. A feature never moves from one device to
// another (CLAUDE.md, the UniFi lesson).
//
// Everything is read-only: the restart is an action, behind its own option,
// never a switch a voice assistant or a misclick could flip.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { NAMES } from './i18n.js';
import { macDisplay } from './uisp/model.js';

export const DEVICE = 'device';
export const SERVER = 'server';
export const SERVER_KEY = 'uisp';

export const FEATURE = {
  ONLINE: 'online',
  CPU: 'cpu',
  RAM: 'ram',
  TEMPERATURE: 'temperature',
  UPTIME: 'uptime',
  SIGNAL: 'signal',
  RX: 'rx',
  TX: 'tx',
  FIRMWARE: 'firmware',
  DEVICES_ONLINE: 'devices_online',
  DEVICES_OFFLINE: 'devices_offline',
  OUTAGES: 'outages',
};

// Gladys schedules the fallback onPoll once a minute; the container's own
// timer does the work (src/app.js).
const POLLING = { should_poll: true, poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES };

const sensor = (externalId, name, category, type, { unit, min = 0, max, history = true } = {}) => ({
  name,
  external_id: externalId,
  category,
  type,
  ...(unit ? { unit } : {}),
  min,
  max,
  read_only: true,
  has_feedback: false,
  keep_history: history,
});

const percent = (id, name) =>
  sensor(id, name, DEVICE_FEATURE_CATEGORIES.UNKNOWN, DEVICE_FEATURE_TYPES.UNKNOWN.UNKNOWN, {
    unit: DEVICE_FEATURE_UNITS.PERCENT,
    max: 100,
  });

const rate = (id, name) =>
  sensor(id, name, DEVICE_FEATURE_CATEGORIES.DATARATE, DEVICE_FEATURE_TYPES.DATARATE.RATE, {
    unit: DEVICE_FEATURE_UNITS.MEGABITS_PER_SECOND,
    max: 100000,
  });

const counter = (id, name) =>
  sensor(id, name, DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR, DEVICE_FEATURE_TYPES.SENSOR.INTEGER, {
    max: 100000,
  });

const names = (config) => NAMES[config.language] ?? NAMES.en;

/**
 * @param {object} gladys GladysIntegration
 * @param {import('./uisp/model.js').Equipment} equipment
 * @param {object} config normalized config
 * @param {Set<string>} [sticky] feature external ids published once: they stay,
 *   so a value UISP misses for a while never changes the structure
 */
export function buildEquipmentDevice(gladys, equipment, config, sticky = new Set()) {
  const ids = gladys.externalIds(DEVICE, equipment.key);
  const n = names(config);
  const features = [
    sensor(
      ids.feature(FEATURE.ONLINE),
      n.online,
      DEVICE_FEATURE_CATEGORIES.INPUT,
      DEVICE_FEATURE_TYPES.SENSOR.BINARY,
      { max: 1 },
    ),
    percent(ids.feature(FEATURE.CPU), n.cpu),
    percent(ids.feature(FEATURE.RAM), n.ram),
    sensor(
      ids.feature(FEATURE.UPTIME),
      n.uptime,
      DEVICE_FEATURE_CATEGORIES.DURATION,
      DEVICE_FEATURE_TYPES.DURATION.INTEGER,
      // Hours: the value changes once an hour, not at every reading.
      { unit: DEVICE_FEATURE_UNITS.HOURS, max: 1000000 },
    ),
  ];
  if (equipment.temperature !== null || sticky.has(ids.feature(FEATURE.TEMPERATURE))) {
    features.push(
      sensor(
        ids.feature(FEATURE.TEMPERATURE),
        n.temperature,
        DEVICE_FEATURE_CATEGORIES.DEVICE_TEMPERATURE_SENSOR,
        DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        { unit: DEVICE_FEATURE_UNITS.CELSIUS, min: -40, max: 150 },
      ),
    );
  }
  if (equipment.wireless) {
    features.push(
      sensor(
        ids.feature(FEATURE.SIGNAL),
        n.signal,
        DEVICE_FEATURE_CATEGORIES.SIGNAL,
        DEVICE_FEATURE_TYPES.SIGNAL.QUALITY,
        // dBm: Gladys has no such unit, the name says it.
        { min: -120, max: 0 },
      ),
    );
  }
  if (equipment.traffic || sticky.has(ids.feature(FEATURE.RX))) {
    features.push(rate(ids.feature(FEATURE.RX), n.rx), rate(ids.feature(FEATURE.TX), n.tx));
  }
  features.push(
    sensor(
      ids.feature(FEATURE.FIRMWARE),
      n.firmware,
      DEVICE_FEATURE_CATEGORIES.TEXT,
      DEVICE_FEATURE_TYPES.TEXT.TEXT,
      { min: 0, max: 0, history: false },
    ),
  );
  const params = [];
  const mac = macDisplay(equipment.key);
  if (mac) params.push({ name: 'MAC_ADDRESS', value: mac });
  if (equipment.ip) params.push({ name: 'IP_ADDRESS', value: equipment.ip });
  if (equipment.siteName) params.push({ name: 'UISP_SITE', value: equipment.siteName });
  return {
    name: equipment.name,
    external_id: ids.device,
    model: equipment.model ?? 'UISP',
    ...POLLING,
    params,
    features,
  };
}

/**
 * @param {object} gladys
 * @param {object} config
 */
export function buildServerDevice(gladys, config) {
  const ids = gladys.externalIds(SERVER, SERVER_KEY);
  const n = names(config);
  return {
    name: 'UISP',
    external_id: ids.device,
    model: 'UISP',
    ...POLLING,
    params: [],
    features: [
      counter(ids.feature(FEATURE.DEVICES_ONLINE), n.devicesOnline),
      counter(ids.feature(FEATURE.DEVICES_OFFLINE), n.devicesOffline),
      counter(ids.feature(FEATURE.OUTAGES), n.outages),
    ],
  };
}

/**
 * Parse one of our device external ids.
 * @param {object} gladys
 * @param {string} externalId
 * @returns {{ kind: string, key: string } | null}
 */
export function parseDeviceId(gladys, externalId) {
  const prefix = gladys.externalId('');
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return null;
  }
  const [kind, key, rest] = externalId.slice(prefix.length).split(':');
  if (rest !== undefined) return null;
  if (kind === SERVER && key === SERVER_KEY) return { kind, key };
  if (kind === DEVICE && /^([0-9a-f]{12}|[0-9a-f]{32})$/.test(key ?? '')) return { kind, key };
  return null;
}

/**
 * The devices of the Discovery tab: the summary, then every UISP device of
 * the followed sites.
 * @param {object} gladys
 * @param {import('./uisp/model.js').Snapshot} snapshot
 * @param {object} config
 * @param {Set<string>} [sticky] see buildEquipmentDevice
 */
export function buildDiscoveredDevices(gladys, snapshot, config, sticky = new Set()) {
  return [
    buildServerDevice(gladys, config),
    ...snapshot.devices.map((equipment) => buildEquipmentDevice(gladys, equipment, config, sticky)),
  ];
}

const mbps = (bitsPerSecond) => Math.round((bitsPerSecond / 1e6) * 10) / 10;

/**
 * Every value the snapshot gives, by feature external id. Values that are
 * not known (an offline device's CPU) are absent, never invented.
 * @param {object} gladys
 * @param {import('./uisp/model.js').Snapshot} snapshot
 * @returns {Map<string, number|string>}
 */
export function featureValues(gladys, snapshot) {
  const values = new Map();
  const server = gladys.externalIds(SERVER, SERVER_KEY);
  const online = snapshot.devices.filter((device) => device.online).length;
  values.set(server.feature(FEATURE.DEVICES_ONLINE), online);
  values.set(server.feature(FEATURE.DEVICES_OFFLINE), snapshot.devices.length - online);
  values.set(server.feature(FEATURE.OUTAGES), snapshot.outages.length);

  for (const equipment of snapshot.devices) {
    const ids = gladys.externalIds(DEVICE, equipment.key);
    const set = (key, value) => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        values.set(ids.feature(key), value);
      } else if (typeof value === 'string' && value !== '') {
        values.set(ids.feature(key), value);
      }
    };
    set(FEATURE.ONLINE, equipment.online ? 1 : 0);
    set(FEATURE.FIRMWARE, equipment.firmware);
    if (!equipment.online) {
      // UISP keeps the last figures of an offline device: not a measure.
      continue;
    }
    set(FEATURE.CPU, equipment.cpu);
    set(FEATURE.RAM, equipment.ram);
    set(FEATURE.UPTIME, equipment.uptime === null ? null : Math.floor(equipment.uptime / 3600));
    set(FEATURE.TEMPERATURE, equipment.temperature);
    set(FEATURE.SIGNAL, equipment.signal === null ? null : Math.round(equipment.signal));
    if (equipment.rx !== null) set(FEATURE.RX, mbps(equipment.rx));
    if (equipment.tx !== null) set(FEATURE.TX, mbps(equipment.tx));
  }
  return values;
}
