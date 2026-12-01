// -----------------------------------------------------------------------------
// The integration: connects to UISP, reads it at the configured pace, and
// turns each read into device states, scene events, the Discovery list and
// the widget content.
//
// Refresh: the container reads UISP by itself, on its own timer. Gladys 5.2
// does not reliably poll external devices (GladysAssistant/Gladys #3198, not
// fixed in 5.2.1), so the core's onPoll is only a fallback: it reads UISP when
// the timer has not done it for 90 % of a period. One read covers every device
// of every site (3 requests).
//
// Logs: info is the lifecycle only (start, connection, UISP or a device lost
// and back, one line per command); a failure that repeats is written once,
// and once when it ends. The rest is debug (LOG_LEVEL=debug).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { isConfigured, normalizeConfig, pollIntervalMs, siteFilter } from './config.js';
import { createUispClient } from './uisp/client.js';
import { ERROR_KINDS } from './uisp/errors.js';
import { filterSites } from './uisp/model.js';
import { DEVICE, buildDiscoveredDevices, featureValues, parseDeviceId } from './devices.js';
import { transitionEvents } from './events.js';
import { WIDGET, buildNetworkContent } from './widgets.js';
import { ActionFailure, createCommands } from './commands.js';
import { createIssueLog } from './issues.js';
import { TEXT, localized, pick, reasonOf, withReason } from './i18n.js';

/** A value that does not change is published again at least this often. */
export const HEARTBEAT_MS = 6 * 60 * 60 * 1000;

/**
 * @param {object} options
 * @param {object} options.gladys GladysIntegration, or the SDK's fake Gladys
 * @param {boolean} [options.timers] run the refresh timer (tests turn it off)
 * @param {() => number} [options.now]
 * @param {object} [options.logger]
 * @param {(config: object) => object} [options.createClient]
 */
export function createApp({
  gladys,
  timers = true,
  now = () => Date.now(),
  logger = createLogger({ name: 'uisp' }),
  createClient = (config) => createUispClient(config),
}) {
  const issues = createIssueLog(logger);

  let config = normalizeConfig();
  /** @type {{ client: object, version: string|null } | null} */
  let connection = null;
  let snapshot = null;
  let lastError = null;
  let lastReadAt = 0;
  let inFlight = null;
  let timer = null;
  let stopped = true;
  let statusKey = null;
  let discoveredFingerprint = null;
  let widgetFingerprint = null;
  // Optional features once published: they stay in the structure (no "Update"
  // offered in Discovery because UISP missed a temperature for one read).
  const sticky = new Set();
  // Device key -> when this container saw it go offline (logs, back-online event).
  const offline = new Map();

  // --- Gladys side ----------------------------------------------------------

  async function setStatus(key, connected, message) {
    if (statusKey === key) return;
    statusKey = key;
    await gladys.setConnectionStatus(connected, message).catch((err) => {
      statusKey = null;
      logger.debug(`setConnectionStatus failed (${err.message})`);
    });
  }

  /** Our devices the user added to Gladys. */
  function createdDevices() {
    return (gladys.devices ?? []).filter((device) => parseDeviceId(gladys, device.external_id));
  }

  /** The name given in Gladys to a UISP device, by key. */
  function nameOf(key) {
    const externalId = gladys.externalIds(DEVICE, key).device;
    return (gladys.devices ?? []).find((d) => d.external_id === externalId)?.name ?? null;
  }

  /**
   * Publish the states of the devices added to Gladys, changed values only
   * (plus the heartbeat). `onlyDevice` limits it to one device.
   */
  async function publishStates(onlyDevice = null) {
    if (!snapshot) return;
    const created = createdDevices().filter(
      (device) => !onlyDevice || device.external_id === onlyDevice,
    );
    if (created.length === 0) return;
    const values = featureValues(gladys, snapshot);
    const states = [];
    for (const device of created) {
      for (const feature of device.features ?? []) {
        const value = values.get(feature.external_id);
        if (typeof value === 'number') {
          states.push({ device_feature_external_id: feature.external_id, state: value });
        } else if (typeof value === 'string') {
          states.push({ device_feature_external_id: feature.external_id, text: value });
        }
      }
    }
    if (states.length === 0) return;
    try {
      const { count } = await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
      logger.debug(`${count} state(s) published`);
      issues.ok('states', 'States are accepted by Gladys again');
    } catch (err) {
      issues.fail('states', `Publishing the states failed (${err.message})`);
    }
  }

  async function publishDiscovered({ force = false } = {}) {
    if (!snapshot) return;
    for (const device of gladys.devices ?? []) {
      for (const feature of device.features ?? []) sticky.add(feature.external_id);
    }
    const devices = buildDiscoveredDevices(gladys, snapshot, config, sticky);
    for (const device of devices) {
      for (const feature of device.features) sticky.add(feature.external_id);
    }
    const fingerprint = JSON.stringify(devices);
    if (!force && fingerprint === discoveredFingerprint) return;
    try {
      await gladys.publishDiscoveredDevices(devices);
      discoveredFingerprint = fingerprint;
      issues.ok('discovery', 'Discovered devices accepted by Gladys again');
    } catch (err) {
      issues.fail('discovery', `Publishing the discovered devices failed (${err.message})`);
    }
  }

  function widgetContent(language, settings = {}) {
    return buildNetworkContent({
      snapshot,
      language,
      configured: isConfigured(config),
      error: lastError,
      nameOf,
      settings,
    });
  }

  function refreshWidget({ force = false } = {}) {
    const fingerprint = JSON.stringify(widgetContent('en'));
    if (!force && fingerprint === widgetFingerprint) return;
    widgetFingerprint = fingerprint;
    Promise.resolve(gladys.requestWidgetRefresh(WIDGET.NETWORK)).catch(() => {});
  }

  async function fireEvents(previous) {
    for (const event of transitionEvents(gladys, previous, snapshot, offline, now())) {
      try {
        await gladys.publishSceneEvent(event.key, event.data);
        logger.debug(`Scene event ${event.key}`);
        issues.ok('scene-events', 'Scene events accepted by Gladys again');
      } catch (err) {
        issues.fail('scene-events', `Scene event ${event.key} refused (${err.message})`);
      }
    }
  }

  function trackOffline(previous) {
    for (const device of snapshot.devices) {
      if (!device.online && !offline.has(device.key)) {
        offline.set(device.key, now());
        // At the first read, an offline device is a state, not news.
        if (previous) logger.info(`${device.name} is offline (UISP status ${device.status})`);
      } else if (device.online && offline.has(device.key)) {
        offline.delete(device.key);
        logger.info(`${device.name} is back online`);
      }
    }
  }

  // --- UISP side ------------------------------------------------------------

  async function ensureConnection() {
    if (connection) return connection;
    const client = createClient(config);
    const version = await client.version();
    connection = { client, version };
    logger.info(`Connected to UISP${version ? ` ${version}` : ''}`);
    return connection;
  }

  /** One read of UISP, and everything that follows from it. */
  async function read() {
    if (!isConfigured(config)) {
      lastError = null;
      await setStatus('not-configured', false, localized(TEXT.notConfigured));
      refreshWidget();
      return;
    }
    if (gladys.connected === false) {
      logger.debug('Gladys unreachable: read skipped');
      return;
    }
    lastReadAt = now();
    let fresh;
    try {
      const { client } = await ensureConnection();
      fresh = await client.snapshot();
    } catch (err) {
      // Token or address refused: connect again next time (a fixed config).
      if ([ERROR_KINDS.AUTH, ERROR_KINDS.NOT_UISP].includes(err.kind)) {
        connection = null;
      }
      lastError = withReason(TEXT.unreachable, err);
      issues.fail('uisp', `UISP unreachable: ${pick(reasonOf(err), 'en')}`);
      logger.debug(`Read failed: ${err.message}`);
      await setStatus(`error:${JSON.stringify(lastError)}`, false, lastError);
      refreshWidget();
      return;
    }
    issues.ok('uisp', 'UISP reachable again');
    lastError = null;
    await setStatus('ok', true);

    const previous = snapshot;
    snapshot = filterSites(fresh, siteFilter(config));
    if (snapshot.devices.length === 0 && fresh.devices.length > 0) {
      issues.fail(
        'sites',
        `No device on the followed sites (${fresh.sites.length} site(s) in UISP)`,
      );
    } else {
      issues.ok('sites', 'Devices found on the followed sites');
    }
    logger.debug(
      `Read: ${snapshot.devices.length} devices, ${snapshot.outages.length} outage(s) in progress`,
    );
    await publishDiscovered();
    await publishStates();
    // Events first: they read when a device that is back went offline.
    await fireEvents(previous);
    trackOffline(previous);
    refreshWidget();
  }

  /** Read now, or join the read in progress. */
  function readNow() {
    if (!inFlight) {
      inFlight = read()
        .catch((err) => logger.error(`Read cycle failed (${err.message})`))
        .finally(() => {
          inFlight = null;
        });
    }
    return inFlight;
  }

  function schedule() {
    clearTimeout(timer);
    timer = null;
    if (!timers || stopped) return;
    timer = setTimeout(async () => {
      timer = null;
      // The core's onPoll may just have read UISP: no second read.
      if (now() - lastReadAt >= pollIntervalMs(config) / 2) {
        await readNow();
      }
      schedule();
    }, pollIntervalMs(config));
    timer.unref?.();
  }

  /** A new config, a (re)connection to Gladys: start over. */
  async function restart(newConfig) {
    // A read in progress uses the previous config: let it end, then start over.
    if (inFlight) {
      await inFlight;
    }
    config = normalizeConfig(newConfig);
    connection = null;
    snapshot = null;
    lastError = null;
    offline.clear();
    discoveredFingerprint = null;
    statusKey = null;
    stopped = false;
    schedule();
    await readNow();
  }

  const commands = createCommands({
    gladys,
    getConfig: () => config,
    session: async () => {
      const { client } = await ensureConnection();
      return { client, snapshot };
    },
    refresh: () => {
      // Let UISP see the device go before reading it again.
      if (timers) setTimeout(() => readNow(), 15000).unref?.();
    },
    logger,
  });

  // --- Handlers -------------------------------------------------------------

  function register() {
    gladys.onScanRequest(async () => {
      logger.debug('Scan requested');
      await readNow();
      await publishDiscovered({ force: true });
    });

    gladys.onPoll(async (device) => {
      // Fallback of the timer: one read covers every device.
      if (now() - lastReadAt >= pollIntervalMs(config) * 0.9) {
        await readNow();
      } else {
        logger.debug(
          `onPoll skipped (read ${now() - lastReadAt} ms ago) for ${device.external_id}`,
        );
      }
    });

    const onAdded = async (device) => {
      // The SDK forgot what it had published for this device: send it now.
      await publishStates(device.external_id);
      refreshWidget({ force: true });
    };
    gladys.onDeviceCreated(onAdded);
    gladys.onDeviceUpdated(onAdded);
    gladys.onDeviceDeleted(async () => {
      refreshWidget({ force: true });
    });

    gladys.onConfigUpdated(async (newConfig) => {
      logger.info('Configuration updated');
      await restart(newConfig);
    });

    gladys.onAction('test_connection', async () => {
      logger.info('Action: connection test');
      if (inFlight) {
        await inFlight;
      }
      // A fresh connection: the version and the token are checked again.
      connection = null;
      await readNow();
      if (!isConfigured(config)) {
        throw new ActionFailure(localized(TEXT.notConfigured));
      }
      if (!snapshot || lastError) {
        throw new ActionFailure(lastError ?? localized(TEXT.notReady));
      }
      return localized(TEXT.testOk, {
        version: connection?.version ?? '?',
        devices: snapshot.devices.length,
        offline: snapshot.devices.filter((d) => !d.online).length,
        outages: snapshot.outages.length,
      });
    });
    gladys.onAction('restart_device', (fields) => commands.restart(fields));
    gladys.onSceneAction('restart_device', async (fields) => {
      await commands.restart(fields);
    });

    gladys.onWidgetGet(WIDGET.NETWORK, async ({ language, settings }) =>
      widgetContent(language, settings ?? {}),
    );

    gladys.on('connected', async () => {
      try {
        await restart(await gladys.getConfig());
      } catch (err) {
        logger.error(`Post-connection initialization failed (${err.message})`);
        await gladys.setConnectionStatus(false, localized(TEXT.initFailed)).catch(() => {});
      }
    });
  }

  return {
    register,
    restart,
    readNow,
    stop() {
      stopped = true;
      clearTimeout(timer);
      timer = null;
    },
    /** For the tests. */
    get snapshot() {
      return snapshot;
    },
    get config() {
      return config;
    },
  };
}
