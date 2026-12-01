# UISP for Gladys Assistant

A [Gladys Assistant](https://gladysassistant.com) external integration for the
**Ubiquiti UISP** controller (self-hosted or UISP Cloud), through the UISP NMS
API v2.1.

- One Gladys device per device UISP manages (router, switch, airMAX, airFiber,
  ONU...): online, CPU and memory usage, uptime, firmware version, temperature
  when UISP reports one, signal of a radio, received and sent throughput of the
  WAN port (or of the radio interface).
- A summary device: devices online and offline, outages in progress.
- Scene triggers: a device goes offline, a device is back online.
- Restart a device, as a button and a scene action, **off by default**.
- A dashboard widget: devices online and offline, outages, the devices down.
- Followed sites, refresh from 1 to 10 minutes (three requests per refresh).

It works at the controller level: every device of every site at once. To talk
directly to an airMAX radio without UISP, see
[gladys-airos](https://github.com/LM1LC3N7/gladys-airos); the two do not
overlap.

**Developed without the hardware: feedback welcome.** Tested against a real
UISP 3.1.73 server (Docker), which manages no device: the device figures come
from a fake UISP built after the API schemas of that same server.

Not affiliated with Ubiquiti. UISP, airMAX, airFiber and UFiber are trademarks
of Ubiquiti Inc.

## Requirements

- Gladys Assistant 5.1.0 or later.
- A UISP server reachable from Gladys, and an API token (UISP → Settings →
  Users → API tokens). A read-only token is enough unless restarts are allowed.

## Installation

In Gladys, open **Integrations → Install from GitHub** and enter
`https://github.com/guim31/gladys-uisp`. Then fill in the UISP address and the
token, and use **Test the connection**.

User documentation: [English](docs/en.md), [français](docs/fr.md),
[Deutsch](docs/de.md), [español](docs/es.md).

## Limits

- The throughput is the one of a single interface (WAN, else radio): a switch
  has none.
- UISP Cloud uses the same API but was not tested.
- The restart is refused when the device is offline in UISP, or when the token
  has no write access.

## Development

```bash
npm ci
npm run format:check
npm run lint
npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
```

Rules for contributors and coding assistants: [CLAUDE.md](CLAUDE.md).

## Credits

- Started from the official
  [integration template](https://github.com/GladysAssistant/integration-template-js)
  and built on the
  [Gladys integration SDK](https://github.com/GladysAssistant/integration-sdk-js).
- The architecture follows [gladys-omada](https://github.com/guim31/gladys-omada).
- Cover: the UISP logo, © Ubiquiti Inc., as shipped by UISP itself
  (`public/uispLogo.svg`), used to name the product.

## License

Apache-2.0, see [LICENSE](LICENSE).
