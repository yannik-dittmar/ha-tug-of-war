# HA Tug of War

A Home Assistant custom Lovelace card that displays two numeric entities as a split "versus" progress bar.

```
┌──────────────────────────────────────────────┐
│  Team A vs Team B                            │
│                                              │
│  💧 Team A                       Team B 🔥  │
│  ████████████████ VS ░░░░░░░░░░░░░░░░░░░░░  │
│       42 kWh                      58 kWh    │
└──────────────────────────────────────────────┘
```

Entity 1 grows from the **left**, Entity 2 grows from the **right**, and a circular **VS** badge floats at the split point. The split animates with a 0.5 s CSS transition whenever the values change.

---

## Features

- Split progress bar — two entities, one pill-shaped bar
- Smooth 0.5 s CSS transition on every value update
- Optional `max` mode: show each side as a fraction of a fixed scale
- Configurable bar height and colours
- Uses HA CSS custom properties — blends with any theme automatically
- Shows entity icons via `<ha-icon>` (toggleable)
- Graceful warning row for unavailable, unknown, or non-numeric states
- Single vanilla JS file — no build step, no external dependencies
- HACS-compatible

---

## Installation

### Via HACS (recommended)

1. Open HACS in your Home Assistant sidebar.
2. Click the three-dot menu (⋮) in the top-right corner and choose **Custom repositories**.
3. Paste your GitHub repository URL and select **Dashboard** as the category, then click **Add**.
4. Search for **HA Tug of War** and click **Install**.
5. If the resource is not added automatically, go to **Settings → Dashboards → Resources** and add:
   - **URL:** `/hacsfiles/ha-tug-of-war/ha-tug-of-war.js`
   - **Type:** `JavaScript module`
6. Reload your browser.

### Manual

1. Download `ha-tug-of-war.js` from the [latest release](../../releases/latest).
2. Copy it to `/config/www/ha-tug-of-war.js` on your Home Assistant instance.
3. Go to **Settings → Dashboards → Resources** and add:
   - **URL:** `/local/ha-tug-of-war.js`
   - **Type:** `JavaScript module`
4. Reload your browser.

---

## Configuration

| Option | Type | Default | Description |
|---|---|---|---|
| `type` | string | **required** | Must be `custom:ha-tug-of-war` |
| `entity_1` | string | **required** | Entity ID for the left side |
| `entity_2` | string | **required** | Entity ID for the right side |
| `name_1` | string | `friendly_name` | Label shown above the left side |
| `name_2` | string | `friendly_name` | Label shown above the right side |
| `title` | string | — | Optional card title |
| `height` | number | `20` | Bar height in pixels |
| `color_1` | string | `var(--primary-color)` | CSS colour for the left fill |
| `color_2` | string | `var(--error-color)` | CSS colour for the right fill |
| `max` | number | — | When set, each entity is expressed as `value / max`. Without `max`, the split is `val1 / (val1 + val2)`. |
| `show_icons` | boolean | `true` | Show entity icons from `attributes.icon` |

---

## Example configurations

### Minimal

```yaml
type: custom:ha-tug-of-war
entity_1: sensor.solar_production
entity_2: sensor.grid_consumption
```

### Fully configured

```yaml
type: custom:ha-tug-of-war
entity_1: sensor.team_a_score
entity_2: sensor.team_b_score
name_1: "Team A"
name_2: "Team B"
title: "Team A vs Team B"
height: 28
color_1: "var(--primary-color)"
color_2: "var(--error-color)"
max: 100
show_icons: true
```

---

## License

MIT — see [LICENSE](LICENSE) for details.
