# Modern Mehrfach-Schalter

Eine moderne Home-Assistant-Karte zum Schalten von 1 bis 6 Geräten (`switch`, `input_boolean`, `light`, `fan`). Im selben Design wie die Modern Temperature Chart Card und der Modern Mehrfach-Dimm-Schalter.

## Screenshots

Hell:

![Modern Mehrfach-Schalter hell](mehrfach-schalter-hell.png)

Dunkel:

![Modern Mehrfach-Schalter dunkel](mehrfach-schalter-dunkel.png)

## Funktionen

- Dynamisches Layout (1–6 Schalter): 1 Schalter volle Breite, 2 oder 4 Schalter 2-spaltiges Raster, 3, 5 oder 6 Schalter 3-spaltiges Raster, alternativ Listen-Ansicht (`layout: list`)
- Master-Schalter: steuert ab 2 Geräten alle Schalter gemeinsam (Alle aus / Alle an), auch domainübergreifend
- Dark & Light Mode: nutzt die Theme-Variablen von Home Assistant und passt Kontrast sowie Ambient-Glow automatisch an
- Visueller UI-Editor: Entitäten, Namen, MDI-Icons, Farben und Layout direkt im Dashboard-Editor einrichten
- Live-Konfigurator: Zahnrad-Menü für schnelle Farb- und Layout-Tests inklusive 1-Klick-YAML-Export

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
accent_color: "#10b981"
layout: grid
show_master: true
show_header: true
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

## Lizenz

MIT
