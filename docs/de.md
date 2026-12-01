# UISP

Bringt dein **Ubiquiti-UISP**-Netzwerk in Gladys: jeden Router, Switch, jedes airMAX- oder
airFiber-Funkgerät und jedes Glasfaser-ONU, das UISP verwaltet, ob sie online sind, ihren Zustand, die
laufenden Ausfälle und einen Neustart-Befehl für deine Szenen.

Keine Verbindung zu Ubiquiti. **Ohne die Hardware entwickelt: Rückmeldungen willkommen** — die
Integration wird gegen einen echten UISP-3.1-Server getestet, der aber kein Gerät verwaltet: Die Werte
der Geräte stammen von einem nachgebauten Server nach den Schemas der UISP-API.

## Überblick

- **UISP-Geräte**: ein Gladys-Gerät pro Gerät, das UISP verwaltet: online, CPU- und
  Speicherauslastung, Betriebszeit, Firmware-Version, die Temperatur, wenn UISP eine meldet, das Signal
  eines Funkgeräts und die Empfangs- und Senderate seines WAN-Ports (oder seiner Funkschnittstelle).
- **UISP-Übersicht**: ein Gerät mit den Geräten online und offline und den laufenden Ausfällen auf den
  überwachten Standorten.
- **Szenenauslöser**: ein UISP-Gerät geht offline, ein UISP-Gerät ist wieder online (mit der Dauer
  seiner Abwesenheit).
- **Befehl** (standardmäßig aus): ein UISP-Gerät neu starten.
- **Dashboard-Widget**: Geräte online und offline, Ausfälle und die Liste der ausgefallenen Geräte.

Die Integration arbeitet auf **Controller**-Ebene: alle Geräte aller Standorte auf einmal, mit den Ausfällen, die
UISP aufzeichnet. Um direkt mit einem airMAX-Funkgerät ohne UISP zu sprechen (Linkstatus, Raten,
Rauschen, Entfernung), nutze stattdessen die Integration **gladys-airos**; beide können nebeneinander
laufen.

## Voraussetzungen

- Ein **UISP**-Server (selbst gehostet, die Docker-Installation von Ubiquiti oder die UISP Console) oder
  **UISP Cloud**, von Gladys aus erreichbar.
- Ein **API-Token**: Öffne in UISP **Settings → Users → API tokens**, lege ein Token an und kopiere es.
  Ein Token nur zum Lesen reicht; der Neustart-Befehl braucht ein Token mit Schreibzugriff.

## Konfiguration

| Feld                                    | Was einzugeben ist                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| UISP-Adresse                            | Die Adresse, mit der du UISP öffnest, z. B. `https://uisp.example.com` (Port, wenn nicht 443).     |
| API-Token                               | Das in UISP angelegte Token.                                                                       |
| Überwachte Standorte                    | Namen oder IDs, durch Kommas getrennt. Leer: alle. Ein Kundenstandort folgt seinem übergeordneten. |
| Selbstsigniertes Zertifikat akzeptieren | Ein selbst gehostetes UISP hat oft ein selbstsigniertes Zertifikat: nur für deinen eigenen Server. |
| Aktualisierungsintervall                | 1 bis 10 Minuten. Eine Aktualisierung kostet UISP drei Anfragen, egal wie viele Geräte.            |
| Neustarts erlauben                      | Standardmäßig aus.                                                                                 |
| Sprache der Funktionsnamen              | Beim Hinzufügen eines Geräts zu Gladys festgelegt; gilt auch für die Meldungen.                    |

Nutze dann **Verbindung testen**: Der Test nennt die UISP-Version, die Zahl der überwachten Geräte, der
Geräte offline und der laufenden Ausfälle — oder den Grund des Fehlers.

## Geräte

Öffne den Tab **Erkennung** der Integration und füge die Geräte hinzu, die du verfolgen willst.

| Funktion           | Einheit | Hinweise                                                               |
| ------------------ | ------- | ---------------------------------------------------------------------- |
| Online             | ja/nein | UISP-Status „active“.                                                  |
| CPU-Auslastung     | %       |                                                                        |
| Speicherauslastung | %       |                                                                        |
| Betriebszeit       | Stunden |                                                                        |
| Temperatur         | °C      | Nur wenn UISP für das Gerät eine meldet.                               |
| Signal (dBm)       | dBm     | Nur Funkgeräte (airMAX, airFiber...).                                  |
| Empfangsrate       | Mbit/s  | WAN-Port eines Routers; Funkschnittstelle eines Funkgeräts als Bridge. |
| Senderate          | Mbit/s  | Dieselbe Schnittstelle.                                                |
| Firmware-Version   | Text    |                                                                        |
| Geräte online      | Zahl    | Übersichtsgerät, nur überwachte Standorte.                             |
| Geräte offline     | Zahl    | Übersichtsgerät; ein Gerät, das auf Übernahme wartet, zählt nicht.     |
| Laufende Ausfälle  | Zahl    | Übersichtsgerät, wie UISP sie aufzeichnet.                             |

Ist ein Gerät offline, ändert sich nur „Online“: UISP behält die letzten Werte eines Geräts, das
offline ist; sie werden nicht als neue Messwerte veröffentlicht.

## Widget

Das Widget **UISP-Netzwerk** zeigt die Geräte online und offline, die laufenden Ausfälle und die Liste
der ausgefallenen Geräte unter dem Namen, den du ihnen in Gladys gegeben hast. Eine Einstellung blendet
diese Liste aus.

## Szenenauslöser

- **UISP-Gerät offline**: jedes Gerät der überwachten Standorte, ob in Gladys hinzugefügt oder nicht.
  Variablen: Gerätename, Modell, Standort, MAC-Adresse.
- **UISP-Gerät wieder online**: dieselben Variablen, dazu die Minuten offline.

Beide lassen sich auf ein Gerät beschränken. Beide lösen nur bei einer Änderung aus: Ein Neustart von
Gladys, der Integration oder von UISP löst sie nie aus.

## Befehle

**UISP-Gerät neu starten**, eine Schaltfläche der Integrationsseite und eine Szenenaktion. Standardmäßig
aus: Schalte „Neustarts erlauben“ ein und gib dem Token Schreibzugriff. Ein Neustart unterbricht das
Netz hinter dem Gerät für ein paar Minuten: Den Router oder das Funkgerät neu zu starten, über das
Gladys UISP erreicht, trennt auch Gladys.

## Szenenbeispiele

- Wenn ein UISP-Gerät offline geht, eine Nachricht senden: „{{device_name}} ({{site}}) ist offline“.
- Wenn die „Laufenden Ausfälle“ der Übersicht über 0 steigen, den Haushalt benachrichtigen.
- Jeden Montag um 4 Uhr ein Funkgerät neu starten, das es braucht.

## Fehlerbehebung

| Meldung                             | Was zu tun ist                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| API-Token abgelehnt                 | Prüfe das Token; lege ein neues an, wenn es gelöscht wurde oder abgelaufen ist.                        |
| Zertifikat abgelehnt                | Schalte „Selbstsigniertes Zertifikat akzeptieren“ ein oder gib UISP ein vertrauenswürdiges Zertifikat. |
| Antwortet nicht wie ein UISP-Server | Prüfe die Adresse: die, mit der du UISP öffnest, ohne `/nms`.                                          |
| Keine Antwort                       | Prüfe Adresse und Port und dass Gladys den UISP-Server erreicht.                                       |
| Das Token darf das nicht            | Der Neustart braucht ein Token mit Schreibzugriff.                                                     |
| Kein Gerät auf den Standorten       | Prüfe die überwachten Standorte: Namen oder IDs wie in UISP, durch Kommas getrennt.                    |

## Grenzen

- **Ohne die Hardware entwickelt**: getestet gegen ein echtes UISP 3.1.73 ohne Geräte und einen
  nachgebauten Server für die Werte der Geräte. Rückmeldungen im Forum willkommen.
- Die Rate ist die einer einzigen Schnittstelle (WAN, sonst Funk): Ein Switch hat keine.
- UISP Cloud sollte wie ein selbst gehostetes UISP funktionieren (dieselbe API), nicht getestet.
- Die Daten kommen von UISP: Ein Gerät, das UISP spät sieht, ist auch in Gladys spät.
