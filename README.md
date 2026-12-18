# Modern Mehrfach-Schalter

Eine moderne Home-Assistant-Karte zum Schalten von 1 bis 6 Geräten (`switch`, `input_boolean`, `light`, `fan`). Im selben Design wie die Modern Temperature Chart Card und der Modern Mehrfach-Dimm-Schalter.

## Screenshots

Hell:

![Modern Mehrfach-Schalter hell](mehrfach-schalter-hell.png)

Dunkel:

![Modern Mehrfach-Schalter dunkel](mehrfach-schalter-dunkel.png)

## Funktionen

- **1 bis 6 Geräte in einer Karte:** dynamisches Raster (1 volle Breite, 2 und 4 im 2er-Raster, 3, 5 und 6 im 3er-Raster) oder Listen-Ansicht (`layout: list`)
- **Hero-Zeile:** großer Kartenkopf mit Aktiv-Anzeige, Status-Pill und Titel/Untertitel
- **KPI-Kacheln:** drei Kennzahlen auf einen Blick – **Aktiv**, **Aus** und **Letzte** (letzte Änderung mit „seit HH:MM" aus `last_changed`)
- **Master-Schalter:** steuert ab 2 Geräten alle Schalter gemeinsam (Alle aus / Alle an), auch domainübergreifend
- **Ambient-Glow und Dark/Light:** nutzt die Theme-Variablen von Home Assistant, passt Kontrast und Leuchtschein automatisch an
- **Live-Konfigurator:** Zahnrad-Menü für Farb-, Layout- und Ansichtstests inklusive 1-Klick-YAML-Export
- **Visueller UI-Editor:** Entitäten, Namen, MDI-Icons, Farben und Layout direkt im Dashboard-Editor einrichten
- **Akzentfarben:** Orange (Standard), Smaragd, Blau, Bernstein, Violett, Cyan

## Installation

### Über HACS (empfohlen)

1. HACS öffnen, oben rechts Drei-Punkte-Menü → Benutzerdefinierte Repositories
2. Repository-URL eintragen: `https://github.com/timo-reuter/modern-mehrfach-schalter`
3. Kategorie Dashboard wählen und hinzufügen
4. Nach Modern Mehrfach-Schalter suchen, installieren und Browser neu laden

### Manuelle Installation

1. `modern-mehrfach-schalter.js` aus dem neuesten Release herunterladen
2. Datei unter `/config/www/modern-mehrfach-schalter.js` ablegen
3. Einstellungen → Dashboards → Ressourcen: URL `/local/modern-mehrfach-schalter.js?v=1`, Typ JavaScript-Modul
4. Seite mit Strg + F5 neu laden

## Konfiguration

```yaml
type: custom:modern-mehrfach-schalter
title: Wohnzimmer
subtitle: ""
accent_color: "#f97316"
layout: grid
show_master: true
show_header: true
show_hero: true
show_footer: true
compact: false
entities:
  - entity: switch.fernseher
    name: TV
    icon: mdi:television
  - entity: switch.soundbar
    name: Soundbar
    icon: mdi:soundbar
  - entity: switch.stehlampe
    name: Stehlampe
    icon: mdi:floor-lamp
  - entity: switch.ladestation
    name: Ladestation
    icon: mdi:ev-plug-type2
```

| Option | Standard | Beschreibung |
|---|---|---|
| `title` | `Schalter` | Kartentitel im Kopf |
| `subtitle` | leer | Untertitel unter dem Titel |
| `accent_color` | `#f97316` | Akzentfarbe der Karte |
| `layout` | `grid` | `grid` oder `list` |
| `show_master` | `true` | Master-Schalter ab 2 Geräten |
| `show_header` | `true` | Kopfzeile anzeigen |
| `show_hero` | `true` | Hero-Zeile mit Status anzeigen |
| `show_footer` | `true` | Fußzeile anzeigen |
| `compact` | `false` | kompakte Darstellung |
| `entities` | – | 1 bis 6 Einträge mit `entity`, `name`, `icon` |

## Lizenz

MIT
