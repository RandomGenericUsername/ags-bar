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

## Outcome

Complete on `ticket/REQ-031-desktop-panels-kit`, worktree `.worktrees/REQ-031/`,
base `v0.6.42` (`14a7bc7`). Annotated tag `v0.6.43`; merged to `main`. No
other-repo edit and no composition pin edit.

### Files changed

| Path | Change |
| --- | --- |
| `bar/layout-table.ts` | `LayoutState` panel/state fields; `PANEL_TABLE` (10 panels), `settingsMainSections`, `buildPanelInventory`, `panelState`, `panelDefinition`, `panelTableRow`; `buildDescriptor` emits `panels` + `state` |
| `bar/kit-descriptor.ts` | `buildKitDescriptor` emits `panels` + `state`; legacy connectivity ids prefixed |
| `bar/descriptor.ts` | live snapshot fills the panel open/state/power/speedtest/brightness readings |
| `settings-panel/views/MainView.tsx` | kit-rendered card stack from `PANEL_LAYOUT_TABLE` (live tiles/sliders/mini) |
| `settings-panel/views/SubviewHeader.tsx` | kit `PanelHeader` + `SwitchControl`; echo policy guarded |
| `settings-panel/brightness.ts`, `settings-panel/volume.ts` | new data-only modules (poll/read/write) |
| `components/battery/BatteryContent.tsx` | kit header/hero/divider/section/variant/footer; mode rail stays content |
| `audio/AudioPopup.tsx` | sound settings popover = kit `PanelFrame`/`PanelSection`/`SwitchRow` |
| `components/wifi/WifiSpeedTestSettings.tsx`, `components/wifi/WifiContent.tsx` | speed-test rows = kit `SwitchRow` (`stc`) |
| `components/wifi/WifiPanelContent.tsx`, `components/bluetooth/BluetoothPanelContent.tsx` | header power switch = kit `SwitchControl` |
| `style.css` | 43 kit-owned panel declarations removed (identical rules only) |
| `audio/audio-panel.css` | dead `.audio-switch` rules removed |
| `tests/ts/panel-inventory.test.ts` | new: table -> descriptor -> kit render, triggers, state, no local markup |
| `tests/**` fixtures/validation | `LayoutState` fields, pin v1.6.0, kit switch/row assertions |

Deleted: `settings-panel/primitives.tsx`, `settings-panel/controls/{wifi,bluetooth,hyprmod,brightness,volume}.tsx`,
`components/primitives/{IconToggle,LevelSlider,WifiSwitch}.tsx`, `components/sliders/{BrightnessSlider,VolumeSlider}.tsx`.

### Evidence

| Claim | Command | Observed |
| --- | --- | --- |
| Pure + validation suite | `AGS_PLATFORM_DEV=../ags-platform make gates` | `tests 262 / pass 262 / fail 0`; validation `47 / 47`; `SYMBOL CHECK OK`; test tsc 0 errors |
| Conformance | same | `tests 14 / pass 14 / fail 0` |
| Contract drift | same | `all checks passed` |
| Bundle | same | `OK: build/ags-bar.js (4028624 bytes)` |
| Desktop typecheck | same | `OK: 0 errors in the ags-bar tree` (29 tolerated runtime errors) |
| Descriptor sample | `node --import ./tests/ts/resolve-hooks.mjs` over `buildDescriptor(sampleLayoutState())` | 10 panels: `panel-settings`(settings/main, trigger `settings`), `panel-settings-wifi`(settings/page, `panel-wifi`), `panel-settings-bluetooth`(settings/page, `panel-bluetooth`), `panel-wifi-popup`(wifi/popover, `network`), `panel-bluetooth-popup`(bluetooth/popover, `bluetooth`), `panel-battery-popup`(battery/popover, `battery`), `panel-audio`(audio/popover, `audio-output`), `panel-tray`(tray/popover, `media-strip`), `panel-audio-settings`(audio/popover, `panel-audio-gear`), `panel-wifi-speedtest`(wifi/popover, `panel-wifi-popup-gear`) |
| Visibility | `tests/ts/panel-inventory.test.ts` | `audioSettingsOpen`/`wifiSpeedtestOpen` false => frame `visible: false`; true => `visible: true`; absent battery => popup condition false |
| No local chrome markup | same | live adapters import the kit; `settings-card`/`nav-header`/`section-label`/`icon-toggle`/`slider`/`tile`/`mini`/`battery-hero`/`settings-wifi-settings-row` absent; ten retired files missing |

### Pin values (reported, not edited)

```text
dotfiles/provisioning/apps.yaml            bar tag: v0.6.42
dotfiles/provisioning/program-tuple.yaml   ags-platform: v1.5.0
                                           contracts: v0.14.0
                                           dotfiles-assets: v1.2.1
```

This slice needs `ags-platform: v1.6.0` and `bar: v0.6.43`. The tuple bump is a
program-wide revalidation event and stays in the composition repo.

### Deviations

1. Domain content stays app-owned: Wi-Fi/Bluetooth list rows (signal ladders,
   connect/pair actions, unpair confirm), the Wi-Fi password prompt, the
   speed-test result grid/clock, the battery mode glyph rail, the sound panel's
   transport/seek/artwork/mixer widgets, and the Wi-Fi/Bluetooth popup heads
   (skin-coloured generated glyph). The kit models their containers and rows;
   descriptor rows for these are representative (from the current reading).
2. The gear buttons keep their `Gtk.Popover` anchor (a popover needs a widget;
   the kit node tree does not expose one), so only the popover BODY is
   kit-rendered.
3. The settings Wi-Fi/Bluetooth sub-pages' content bodies keep their domain
   renderers; their header, however, is the kit's `PanelHeader` and their
   switches are the kit's `SwitchControl`/`SwitchRow`.
4. The kit's `SegmentedControl`/`IconToggle`/`CapabilityTile` take static
   `value`/`active`/`subtitle` props, so live tiles and the battery variant rail
   are rebuilt through `<With>` when that one value changes. Interaction inside
   those nodes is click-only (no typed input), so rebuilding is
   behaviour-neutral; sliders stay live through accessor props and never
   remount mid-drag.
