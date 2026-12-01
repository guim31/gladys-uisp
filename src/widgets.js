// -----------------------------------------------------------------------------
// The "network" dashboard widget: devices online and offline, outages in
// progress, and the list of the devices that are down.
//
// Built from the latest read of UISP, never from a request of its own:
// opening a dashboard costs UISP nothing. Pre-localized from the `language`
// of the request (the core caches per language). The device names are the
// ones given in Gladys when the device was added (CLAUDE.md, IRVE 1.0.1).
// Budget of the core: 8 components, 2 texts at most.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { WIDGET_TEXT, pick } from './i18n.js';

export const WIDGET = { NETWORK: 'network' };

const MAX_STATUS_ROWS = 10;

const tile = (label, value, icon) => ({ type: 'value', label, value, icon });

/**
 * @param {object} options
 * @param {import('./uisp/model.js').Snapshot | null} options.snapshot
 * @param {string} options.language
 * @param {boolean} options.configured
 * @param {object | null} [options.error] the reason of the last failed read (multi-language)
 * @param {(key: string) => string | null} [options.nameOf] name given in Gladys, by device key
 * @param {{ show_offline_list?: boolean }} [options.settings]
 */
export function buildNetworkContent({
  snapshot,
  language,
  configured,
  error = null,
  nameOf = () => null,
  settings = {},
}) {
  const t = (key) => pick(WIDGET_TEXT[key], language);
  if (!configured) {
    return { ttl_seconds: 60, components: [{ type: 'text', text: t('notConfigured') }] };
  }
  if (error) {
    return { ttl_seconds: 30, components: [{ type: 'text', text: error[language] ?? error.en }] };
  }
  if (!snapshot) {
    return {
      ttl_seconds: 30,
      components: [{ type: 'text', variant: 'caption', text: t('waiting') }],
    };
  }
  if (snapshot.devices.length === 0) {
    return { ttl_seconds: 60, components: [{ type: 'text', text: t('noDevice') }] };
  }

  const down = snapshot.devices.filter((device) => !device.online);
  const components = [
    tile(t('online'), snapshot.devices.length - down.length, 'check-circle'),
    tile(t('offline'), down.length, 'alert-triangle'),
    tile(t('outages'), snapshot.outages.length, 'zap-off'),
  ];
  if (settings.show_offline_list !== false) {
    const items = down.slice(0, MAX_STATUS_ROWS).map((device) => ({
      label: (nameOf(device.key) ?? device.name).slice(0, 40),
      value: (device.siteName ?? t('offline')).slice(0, 40),
      color: WIDGET_COLORS.DANGER,
      icon: 'alert-triangle',
    }));
    if (items.length === 0) {
      items.push({
        label: t('allOnline'),
        value: `${snapshot.devices.length}/${snapshot.devices.length}`,
        color: WIDGET_COLORS.SUCCESS,
        icon: 'check-circle',
      });
    }
    components.push({ type: 'status', items });
  }
  return { ttl_seconds: 60, components };
}
