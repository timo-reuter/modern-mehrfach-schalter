# Modern Mehrfach-Schalter

Eine moderne Home-Assistant-Schalterkarte für **1 bis 6 Geräte** (`switch`, `input_boolean`, `light`, `fan`). Das Raster passt sich automatisch an die Anzahl der eingetragenen Schalter an – so kannst du für einen Raum mit nur einem Schalter und einen anderen Raum mit sechs Geräten exakt dieselbe Karte verwenden.

## Highlights

- **1 bis 6 Schalter in einer Karte:** Automatisches Raster (`1`, `2`, `3`, `2×2`, `3×2`) oder Listen-Ansicht.
- **Hero-Zeile mit KPI-Kacheln:** Aktiv-Anzeige, Status-Pill und die drei Kennzahlen **Aktiv**, **Aus** und **Letzte** (mit „seit HH:MM" aus `last_changed`).
- **Master-Steuerung:** Blendet ab 2 Schaltern automatisch **Alle aus / Alle an** im Header ein.
- **Ambient-Glow, Dark- & Light-Mode:** Passt sich nahtlos deinem Home-Assistant-Theme an.
- **Live-Konfigurator & UI-Editor:** Akzentfarbe, Layout und Sichtbarkeit von Kopf, Hero und Fußzeile lassen sich live anpassen und als YAML exportieren.

## Beispiel-Konfiguration

```yaml
type: custom:modern-mehrfach-schalter
title: "Wohnzimmer"
accent_color: "#f97316"
layout: grid
show_master: true
show_header: true
show_hero: true
show_footer: true
compact: false
entities:
  - entity: switch.fernseher
    name: "TV"
    icon: "mdi:television"
  - entity: switch.soundbar
    name: "Soundbar"
    icon: "mdi:soundbar"
  - entity: switch.stehlampe
    name: "Stehlampe"
    icon: "mdi:floor-lamp"
  - entity: switch.ladestation
    name: "Ladestation"
    icon: "mdi:ev-plug-type2"
```

## Screenshots

![Modern Mehrfach-Schalter hell](mehrfach-schalter-hell.png)

![Modern Mehrfach-Schalter dunkel](mehrfach-schalter-dunkel.png)
