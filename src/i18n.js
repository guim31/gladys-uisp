// -----------------------------------------------------------------------------
// Every text the container produces, in the four languages of the Gladys
// interface. German says "du", Spanish says "usted" (maintainer's choice).
// Brands and protocol names (UISP, Ubiquiti, airMAX, CPU, RAM) are not
// translated.
//
// The feature names are frozen by Gladys when the user adds the device: they
// follow the `language` of the configuration at that moment.
// Placeholders are written {name} and filled by format().
// -----------------------------------------------------------------------------

/** Feature names, by language. */
export const NAMES = {
  en: {
    online: 'Online',
    cpu: 'CPU usage',
    ram: 'Memory usage',
    temperature: 'Temperature',
    uptime: 'Uptime',
    signal: 'Signal (dBm)',
    rx: 'Received throughput',
    tx: 'Sent throughput',
    firmware: 'Firmware version',
    devicesOnline: 'Devices online',
    devicesOffline: 'Devices offline',
    outages: 'Outages in progress',
  },
  fr: {
    online: 'En ligne',
    cpu: 'Utilisation du processeur',
    ram: 'Utilisation de la mémoire',
    temperature: 'Température',
    uptime: 'Temps de fonctionnement',
    signal: 'Signal (dBm)',
    rx: 'Débit reçu',
    tx: 'Débit émis',
    firmware: 'Version du firmware',
    devicesOnline: 'Équipements en ligne',
    devicesOffline: 'Équipements hors ligne',
    outages: 'Coupures en cours',
  },
  de: {
    online: 'Online',
    cpu: 'CPU-Auslastung',
    ram: 'Speicherauslastung',
    temperature: 'Temperatur',
    uptime: 'Betriebszeit',
    signal: 'Signal (dBm)',
    rx: 'Empfangsrate',
    tx: 'Senderate',
    firmware: 'Firmware-Version',
    devicesOnline: 'Geräte online',
    devicesOffline: 'Geräte offline',
    outages: 'Laufende Ausfälle',
  },
  es: {
    online: 'En línea',
    cpu: 'Uso de CPU',
    ram: 'Uso de memoria',
    temperature: 'Temperatura',
    uptime: 'Tiempo de actividad',
    signal: 'Señal (dBm)',
    rx: 'Caudal recibido',
    tx: 'Caudal enviado',
    firmware: 'Versión del firmware',
    devicesOnline: 'Equipos en línea',
    devicesOffline: 'Equipos fuera de línea',
    outages: 'Cortes en curso',
  },
};

/** Messages: connection status, action results, errors. */
export const TEXT = {
  notConfigured: {
    en: 'Fill in the UISP address and the API token.',
    fr: "Renseignez l'adresse de UISP et le jeton d'API.",
    de: 'Gib die UISP-Adresse und das API-Token ein.',
    es: 'Introduzca la dirección de UISP y el token de API.',
  },
  unreachable: {
    en: 'UISP unreachable: {reason}',
    fr: 'UISP injoignable : {reason}',
    de: 'UISP nicht erreichbar: {reason}',
    es: 'UISP inaccesible: {reason}',
  },
  initFailed: {
    en: 'Initialization failed, check the integration logs.',
    fr: "L'initialisation a échoué, consultez les journaux de l'intégration.",
    de: 'Die Initialisierung ist fehlgeschlagen, sieh in den Protokollen der Integration nach.',
    es: 'La inicialización ha fallado, consulte los registros de la integración.',
  },
  testOk: {
    en: 'Connected to UISP {version}: {devices} devices followed, {offline} offline, {outages} outage(s) in progress.',
    fr: 'Connecté à UISP {version} : {devices} équipements suivis, {offline} hors ligne, {outages} coupure(s) en cours.',
    de: 'Mit UISP {version} verbunden: {devices} Geräte überwacht, {offline} offline, {outages} laufende(r) Ausfall/Ausfälle.',
    es: 'Conectado a UISP {version}: {devices} equipos supervisados, {offline} fuera de línea, {outages} corte(s) en curso.',
  },
  rebootDisabled: {
    en: 'Restarting devices is off: turn on "Allow restarts" in the configuration.',
    fr: 'Le redémarrage des équipements est désactivé : activez « Autoriser les redémarrages » dans la configuration.',
    de: 'Neustarts sind ausgeschaltet: Schalte „Neustarts erlauben“ in der Konfiguration ein.',
    es: 'El reinicio de equipos está desactivado: active «Permitir los reinicios» en la configuración.',
  },
  notReady: {
    en: 'UISP has not been read yet: try again in a minute.',
    fr: "UISP n'a pas encore été lu : réessayez dans une minute.",
    de: 'UISP wurde noch nicht gelesen: Versuche es in einer Minute erneut.',
    es: 'UISP aún no se ha leído: vuelva a intentarlo en un minuto.',
  },
  noDevice: {
    en: 'Choose the UISP device to restart.',
    fr: "Choisissez l'équipement UISP à redémarrer.",
    de: 'Wähle das UISP-Gerät, das neu gestartet werden soll.',
    es: 'Elija el equipo UISP que desea reiniciar.',
  },
  notEquipment: {
    en: 'Choose a UISP device, not the UISP summary.',
    fr: "Choisissez un équipement UISP, pas l'appareil de synthèse UISP.",
    de: 'Wähle ein UISP-Gerät, nicht die UISP-Übersicht.',
    es: 'Elija un equipo UISP, no el resumen de UISP.',
  },
  unknownDevice: {
    en: 'This device is not in UISP any more, or not on a followed site.',
    fr: "Cet équipement n'est plus dans UISP, ou pas sur un site suivi.",
    de: 'Dieses Gerät ist nicht mehr in UISP oder auf keinem überwachten Standort.',
    es: 'Este equipo ya no está en UISP o no está en un sitio supervisado.',
  },
  offline: {
    en: '{device} is offline: UISP cannot reach it.',
    fr: '{device} est hors ligne : UISP ne peut pas le joindre.',
    de: '{device} ist offline: UISP erreicht es nicht.',
    es: '{device} está fuera de línea: UISP no puede alcanzarlo.',
  },
  rebootDone: {
    en: '{device} is restarting: it is offline for a few minutes.',
    fr: '{device} redémarre : il est hors ligne pendant quelques minutes.',
    de: '{device} startet neu: Es ist ein paar Minuten offline.',
    es: '{device} se está reiniciando: estará fuera de línea unos minutos.',
  },
  commandFailed: {
    en: 'UISP refused the command: {reason}',
    fr: 'UISP a refusé la commande : {reason}',
    de: 'UISP hat den Befehl abgelehnt: {reason}',
    es: 'UISP ha rechazado la orden: {reason}',
  },
};

/** Why UISP could not be read, by kind of failure (src/uisp/errors.js). */
export const REASONS = {
  auth: {
    en: 'API token refused, check it in the configuration.',
    fr: "jeton d'API refusé, vérifiez-le dans la configuration.",
    de: 'API-Token abgelehnt, prüfe es in der Konfiguration.',
    es: 'token de API rechazado, compruébelo en la configuración.',
  },
  forbidden: {
    en: 'the API token may not do this: give it write access.',
    fr: "le jeton d'API n'a pas ce droit : donnez-lui l'accès en écriture.",
    de: 'das API-Token darf das nicht: Gib ihm Schreibzugriff.',
    es: 'el token de API no tiene este permiso: concédale acceso de escritura.',
  },
  not_uisp: {
    en: 'this address does not answer like a UISP server.',
    fr: 'cette adresse ne répond pas comme un serveur UISP.',
    de: 'diese Adresse antwortet nicht wie ein UISP-Server.',
    es: 'esta dirección no responde como un servidor UISP.',
  },
  not_found: {
    en: 'UISP does not know this device any more.',
    fr: 'UISP ne connaît plus cet équipement.',
    de: 'UISP kennt dieses Gerät nicht mehr.',
    es: 'UISP ya no conoce este equipo.',
  },
  certificate: {
    en: 'certificate refused: turn on "Accept a self-signed certificate".',
    fr: 'certificat refusé : activez « Accepter un certificat auto-signé ».',
    de: 'Zertifikat abgelehnt: Schalte „Selbstsigniertes Zertifikat akzeptieren“ ein.',
    es: 'certificado rechazado: active «Aceptar un certificado autofirmado».',
  },
  network: {
    en: 'no answer, check the address and the port.',
    fr: "pas de réponse, vérifiez l'adresse et le port.",
    de: 'keine Antwort, prüfe Adresse und Port.',
    es: 'sin respuesta, compruebe la dirección y el puerto.',
  },
  refused: {
    en: 'unexpected answer ({detail}).',
    fr: 'réponse inattendue ({detail}).',
    de: 'unerwartete Antwort ({detail}).',
    es: 'respuesta inesperada ({detail}).',
  },
};

/** Short texts of the dashboard widget. */
export const WIDGET_TEXT = {
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Fuera de línea' },
  outages: { en: 'Outages', fr: 'Coupures', de: 'Ausfälle', es: 'Cortes' },
  allOnline: {
    en: 'Every device is online',
    fr: 'Tous les équipements sont en ligne',
    de: 'Alle Geräte sind online',
    es: 'Todos los equipos están en línea',
  },
  noDevice: {
    en: 'No UISP device on the followed sites.',
    fr: 'Aucun équipement UISP sur les sites suivis.',
    de: 'Kein UISP-Gerät auf den überwachten Standorten.',
    es: 'Ningún equipo UISP en los sitios supervisados.',
  },
  notConfigured: {
    en: 'Configure the integration first.',
    fr: "Configurez d'abord l'intégration.",
    de: 'Konfiguriere zuerst die Integration.',
    es: 'Configure primero la integración.',
  },
  waiting: {
    en: 'Waiting for the first reading of UISP.',
    fr: 'En attente de la première lecture de UISP.',
    de: 'Warte auf das erste Auslesen von UISP.',
    es: 'Esperando la primera lectura de UISP.',
  },
};

/**
 * Fill the {placeholders} of a text.
 * @param {string} template
 * @param {Record<string, string|number>} [vars]
 */
export function format(template, vars = {}) {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    vars[key] === undefined ? match : String(vars[key]),
  );
}

/**
 * One text of a table in one language (English when the language is unknown).
 * @param {Record<string, string>} entry
 * @param {string} language
 * @param {Record<string, string|number>} [vars]
 */
export function pick(entry, language, vars) {
  return format(entry[language] ?? entry.en, vars);
}

/**
 * A multi-language object from a table entry, placeholders filled.
 * @param {Record<string, string>} entry
 * @param {Record<string, string|number> | ((lang: string) => Record<string, string|number>)} [vars]
 */
export function localized(entry, vars = {}) {
  return Object.fromEntries(
    Object.entries(entry).map(([lang, template]) => [
      lang,
      format(template, typeof vars === 'function' ? vars(lang) : vars),
    ]),
  );
}

/**
 * The reason of a failure, as a multi-language object.
 * @param {Error & { kind?: string, certificate?: boolean, detail?: string }} err
 */
export function reasonOf(err) {
  const kind = err?.certificate
    ? 'certificate'
    : err?.name === 'UispTransportError'
      ? 'network'
      : (err?.kind ?? 'refused');
  const entry = REASONS[kind] ?? REASONS.refused;
  return localized(entry, { detail: err?.detail ?? err?.message ?? '-' });
}

/**
 * A message with a {reason} placeholder, as a multi-language object.
 * @param {Record<string, string>} entry
 * @param {Error} err
 */
export function withReason(entry, err) {
  const reason = reasonOf(err);
  return localized(entry, (lang) => ({ reason: reason[lang] }));
}
