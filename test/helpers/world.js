// -----------------------------------------------------------------------------
// A complete test world: the fake UISP server, the SDK's fake Gladys and the
// integration, wired like index.js does, without timers (the tests drive the
// reads) and with a logger that records every line.
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createApp } from '../../src/app.js';
import { API_TOKEN, createUispState, startFakeUisp } from './fakeUisp.js';

export function createRecordingLogger() {
  const lines = [];
  const at =
    (level) =>
    (...args) => {
      lines.push({
        level,
        text: args.map((a) => (a instanceof Error ? a.message : String(a))).join(' '),
      });
    };
  return {
    lines,
    debug: at('debug'),
    info: at('info'),
    warn: at('warn'),
    error: at('error'),
    child: () => createRecordingLogger(),
    /** The lines of a level and above. */
    at(level) {
      const order = ['debug', 'info', 'warn', 'error'];
      return lines.filter((l) => order.indexOf(l.level) >= order.indexOf(level));
    },
  };
}

/**
 * @param {object} [options]
 * @param {object} [options.config] overrides of the integration config
 * @param {object[]} [options.devices] devices "created by the user" in Gladys
 * @param {ReturnType<typeof createUispState>} [options.state]
 * @param {() => number} [options.now]
 * @param {boolean} [options.timers] run the refresh timer
 * @param {boolean} [options.connect] connect Gladys at once
 */
export async function createWorld({
  config = {},
  devices = [],
  state,
  now,
  timers = false,
  connect = true,
} = {}) {
  const uisp = await startFakeUisp({ state: state ?? createUispState() });
  const fullConfig = { uisp_url: uisp.url, api_token: API_TOKEN, ...config };
  const gladys = createFakeGladys({ config: fullConfig, devices });
  const logger = createRecordingLogger();
  const app = createApp({ gladys, timers, logger, ...(now ? { now } : {}) });
  app.register();
  if (connect) {
    await gladys.connect();
  }
  return {
    uisp,
    gladys,
    app,
    logger,
    config: fullConfig,
    /** The devices of the Discovery tab, "added to Gladys" (all, or the filtered ones). */
    async addDevices(filter = () => true) {
      const chosen = gladys.fake.discoveredDevices.filter(filter);
      for (const device of chosen) {
        await gladys.fake.deviceCreated(structuredClone(device));
      }
      return chosen;
    },
    async close() {
      app.stop();
      await gladys.disconnect();
      await uisp.close();
    },
  };
}
