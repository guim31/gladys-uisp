// -----------------------------------------------------------------------------
// The one command: restart a UISP device.
//
// Off by default (its own option in the configuration), and an action — a
// button of the Configuration screen or a scene action — never a device
// switch: a restart cuts the network behind the device for minutes. One info
// line per command, never a secret.
//
// Gladys shows in green what a handler returns and in red what it throws:
// every failure throws an ActionFailure whose message is the multi-language
// object.
// -----------------------------------------------------------------------------

import { TEXT, localized, withReason } from './i18n.js';
import { DEVICE, parseDeviceId } from './devices.js';

/** A refused command: `message` is `{ en, fr, de, es }`. */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.name = 'ActionFailure';
    this.message = text;
  }
}

/**
 * @param {object} options
 * @param {object} options.gladys
 * @param {() => object} options.getConfig
 * @param {() => Promise<{ client: object, snapshot: object | null }>} options.session
 *   the UISP client and the latest read (filtered on the followed sites)
 * @param {() => void} options.refresh read UISP again soon
 * @param {{ info: Function }} options.logger
 */
export function createCommands({ gladys, getConfig, session, refresh, logger }) {
  const fail = (entry, vars) => {
    throw new ActionFailure(localized(entry, vars));
  };

  return {
    /** @param {{ device?: string }} fields */
    async restart(fields = {}) {
      if (!getConfig().allow_reboot) {
        fail(TEXT.rebootDisabled);
      }
      if (!fields.device) {
        fail(TEXT.noDevice);
      }
      const parsed = parseDeviceId(gladys, fields.device);
      if (!parsed || parsed.kind !== DEVICE) {
        fail(TEXT.notEquipment);
      }
      let state;
      try {
        state = await session();
      } catch (err) {
        throw new ActionFailure(withReason(TEXT.unreachable, err));
      }
      if (!state.snapshot) {
        fail(TEXT.notReady);
      }
      const equipment = state.snapshot.devices.find((device) => device.key === parsed.key);
      if (!equipment) {
        fail(TEXT.unknownDevice);
      }
      if (!equipment.online) {
        fail(TEXT.offline, { device: equipment.name });
      }
      try {
        await state.client.restart(equipment.id);
      } catch (err) {
        throw new ActionFailure(withReason(TEXT.commandFailed, err));
      }
      logger.info(`Command: restart of ${equipment.name}`);
      refresh();
      return localized(TEXT.rebootDone, { device: equipment.name });
    },
  };
}
