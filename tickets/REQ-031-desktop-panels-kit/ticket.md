---
id: REQ-031
title: "Render the bar's panels from the shared desktop kit and emit them in the descriptor"
kind: requirement
status: in-progress
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-031/
branch: ticket/REQ-031-desktop-panels-kit
---

# Render the bar's panels from the shared desktop kit and emit them in the descriptor

## Requirement

`ags-platform` v1.6.0 lifted every bar panel/popup into `kit/desktop/panels`
(`PanelFrame`, `PanelHeader`, `PanelSection`, `CapabilityTile`, the row/control
set and the one `renderDesktopPanel(s)` path) and added
`DesktopBarDescriptor.panels`. The bar must now be the consumer: the panels it
opens render from the kit, its descriptor carries the panel inventory, and the
bar keeps only data/IPC plus the domain content the kit deliberately does not
model (REQ-151 deviations 2/6).

Owner scope: the workbench is the desktop; no duplication. The bar's panel
chrome lives in the platform, the bar's tables describe it once.

## Acceptance

- [ ] `bar/panel-table.ts` is the ONE panel inventory: every panel the bar can
  open, with id, family, role, trigger `nodeId`, open-state key, parent,
  width, visibleWhen, header, sections/rows/controls/slots and footer. The
  settings main section list derives from `PANEL_LAYOUT_TABLE` — no second
  settings-row list.
- [ ] `buildDescriptor` (workbench JSON) and `buildKitDescriptor` (platform
  descriptor) both emit `panels` + `state` from that table; the descriptor
  validates and round-trips through JSON.
- [ ] The settings main panel, settings subview header, battery popup, sound
  settings popover and speed-test settings popover render from the kit's panel
  components with the bar's live handlers/data.
- [ ] The duplicated presentational files (settings primitives/controls/sliders,
  `IconToggle`, `LevelSlider`, the battery chrome, the two popover bodies) are
  deleted; the bar keeps data/IPC and domain content widgets.
- [ ] A test pins `PANEL_TABLE` -> descriptor -> `renderDesktopPanels` and the
  absence of local panel markup.
- [ ] `make test`, `make conformance`, `make drift`, `make bundle`,
  `make typecheck` green; annotated tag `v0.6.43`; no v0.6.42 move; no other
  repo edited and no composition pin edited (value reported).

## Panel inventory (bar source -> kit)

| # | Panel | Trigger nodeId | Family | Role |
| --- | --- | --- | --- | --- |
| 1 | Settings main (card stack) | `settings` | settings | main |
| 2 | Settings Wi-Fi page | `panel-wifi` | settings | page |
| 3 | Settings Bluetooth page | `panel-bluetooth` | settings | page |
| 4 | Wi-Fi popup | `network` | wifi | popover |
| 5 | Bluetooth popup | `bluetooth` | bluetooth | popover |
| 6 | Battery popup | `battery` | battery | popover |
| 7 | Sound panel | `audio-output` | audio | popover |
| 8 | Now-playing dropdown | `media-strip` | tray | popover |
| 9 | Sound settings popover | `panel-audio-gear` | audio | popover |
| 10 | Speed-test settings popover | `panel-wifi-popup-gear` | wifi | popover |

## Deviations

1. Domain content stays app-owned (REQ-151 deviation 2): Wi-Fi/Bluetooth list
   rows (signal ladders, connect/pair actions, unpair confirm), the Wi-Fi
   password prompt, the speed-test result grid/clock, the battery mode glyph
   rail and the sound panel's transport/seek/artwork/mixer widgets are content,
   not panel chrome. The kit models their containers/rows.
2. The gear buttons keep their `Gtk.Popover` anchor: a popover needs a widget
   to parent to and the kit's node tree does not expose one, so the gear stays
   an app control while the popover *body* is kit-rendered.
3. The Wi-Fi/Bluetooth popup heads keep the app's skin-coloured generated
   glyph (`wifiGlyphSvg`/`btGlyphSvg`): the kit header takes an icon slot, and
   the manifest's status-bar glyph is not the bare panel mark. Reported, not
   hidden.
