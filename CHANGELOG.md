# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-01

### Added

- One Gladys device per device UISP manages (router, switch, airMAX, airFiber,
  ONU...): online, CPU and memory usage, uptime, firmware version, temperature
  when UISP reports one, signal of a radio, received and sent throughput of the
  WAN port or of the radio interface.
- A UISP summary device: devices online and offline, outages in progress.
- Followed sites (names or ids), a self-signed certificate accepted on option,
  a refresh interval of 1 to 10 minutes.
- Scene triggers: a UISP device goes offline, a UISP device is back online
  (with the minutes it was offline).
- Restart a UISP device, as a button and a scene action, off by default.
- The "UISP network" dashboard widget: devices online and offline, outages, and
  the devices that are down.
- Feature names and messages in English, French, German and Spanish; user
  documentation in the four languages.

[Unreleased]: https://github.com/guim31/gladys-uisp/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-uisp/releases/tag/v1.0.0
