// -----------------------------------------------------------------------------
// Scene triggers, from the difference between two successive reads.
//
// - device_offline: a UISP device goes offline. Unlike its "Online" feature,
//   it covers every device of the followed sites without adding them all to
//   Gladys, and carries the name, model and site for the notification text.
// - device_back_online: the same device answers UISP again, with how long it
//   was away when this container saw it go.
//
// Only transitions fire: the first read after a (re)connection only sets the
// reference, so a restart of the container or of UISP never fires.
// -----------------------------------------------------------------------------

import { DEVICE } from './devices.js';
import { macDisplay } from './uisp/model.js';

export const TRIGGER = {
  DEVICE_OFFLINE: 'device_offline',
  DEVICE_BACK_ONLINE: 'device_back_online',
};

const data = (gladys, device) => ({
  device: gladys.externalIds(DEVICE, device.key).device,
  device_name: device.name,
  model: device.model,
  role: device.role,
  site: device.siteName,
  mac: macDisplay(device.key),
});

/**
 * Events between two reads.
 * @param {object} gladys
 * @param {import('./uisp/model.js').Snapshot | null} previous
 * @param {import('./uisp/model.js').Snapshot} current
 * @param {Map<string, number>} wentOffline key -> time it was seen offline
 * @param {number} now
 * @returns {Array<{ key: string, data: Record<string, string|number|boolean|null> }>}
 */
export function transitionEvents(gladys, previous, current, wentOffline, now) {
  if (!previous) {
    return [];
  }
  const events = [];
  const before = new Map(previous.devices.map((device) => [device.key, device]));
  for (const device of current.devices) {
    const old = before.get(device.key);
    if (!old) continue;
    if (old.online && !device.online) {
      events.push({ key: TRIGGER.DEVICE_OFFLINE, data: data(gladys, device) });
    } else if (!old.online && device.online) {
      const since = wentOffline.get(device.key);
      events.push({
        key: TRIGGER.DEVICE_BACK_ONLINE,
        data: {
          ...data(gladys, device),
          offline_minutes: since === undefined ? null : Math.round((now - since) / 60000),
        },
      });
    }
  }
  return events;
}
