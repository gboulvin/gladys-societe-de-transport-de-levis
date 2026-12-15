# Société de transport de Lévis

Nächste Busabfahrten des Verkehrsnetzes von Lévis (STLévis) aus dem öffentlichen Fahrplan.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Société de transport de Lévis** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und füllen Sie aus:

- **Haltestellennummer**: die Nummer auf dem Haltestellenschild, mehrere durch Kommas getrennt (höchstens 10);
- **Linien beibehalten** (optional): nur diese Liniennummern werden angezeigt;
- **Warnzeit**: Der Auslöser _Bus nähert sich_ wird ausgelöst, wenn ein Bus innerhalb dieser Minuten kommt;
- **Aktualisierungsintervall**: wie oft die Abfahrten neu berechnet werden (mindestens eine Minute).

Die Schaltfläche **Fahrplan testen** lädt den Fahrplan herunter und prüft, ob jede Haltestelle existiert. Weder Konto noch API-Schlüssel nötig; die Integration nutzt die Cloud (den öffentlichen STLévis-Fahrplan) und ist für das Netz von Lévis in Kanada gedacht.

## Verwendung

Jede Haltestelle wird zu einem Gerät mit zwei Sensoren: Minuten bis zur **nächsten** und zur **folgenden** Abfahrt. Fügen Sie sie Ihren Dashboards und Szenen hinzu.

**Einschränkungen:** STLévis veröffentlicht nur den planmäßigen Fahrplan, keine Echtzeitpositionen. Die Zeiten sind also planmäßig, Verspätungen werden nicht angezeigt. Ist in den nächsten 24 Stunden kein Bus geplant, behalten die Sensoren ihren letzten Wert.

## Szenen und Dashboards

- **Auslöser _Bus nähert sich_**: wird einmal pro Bus ausgelöst, wenn er innerhalb der Warnzeit kommt. Optionale Filter: Haltestellennummer und Linie. Variablen: `stop_code`, `stop_name`, `route`, `headsign`, `minutes`, `departure_time`.
- **Aktion _Nächsten Bus finden_**: sucht den nächsten planmäßigen Bus einer Haltestelle (standardmäßig die erste konfigurierte), optional auf einer Linie. Ausgaben: `found`, `route`, `headsign`, `minutes`, `departure_time`.
- **Widget _Nächste Busse_**: die nächsten fünf Abfahrten einer Haltestelle mit einer Schaltfläche zum Neuladen des Fahrplans. Die Einstellung _Haltestellennummer_ ist optional.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-societe-de-transport-de-levis/issues).
