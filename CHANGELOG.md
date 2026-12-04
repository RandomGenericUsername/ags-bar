## 0.9.3 — 2026-12-04

Group the bar's three runtime Network slots under one manifest spot (REQ-159;
`ags-platform v1.9.2`).

- **Spot.** `icon-consumer.yaml` marks `bar-network`,
  `bar-network-wifi-status` and `bar-network-ethernet` with `spot: network`.
  The bar picks one at runtime (`networkSlotId`); the manifest now says they
  are modes of one visual place instead of three unrelated places.
- No other slot changes, and no other slot carries a `spot`.
- **Generated artifacts.** `make consumer` regenerated `icon-consumer.json`;
  `consumer-registry.json` is unchanged (`make consumer-check` is current:
  17 slots, 10 panels, 20 states).
- **Tests.** `tests/ts/consumer-manifest.test.ts` pins the three-slot spot,
  the platform reader accepting it, the non-network slots staying spot-less,
  and the code registry staying spot-free.
- **Pin.** `ags-platform` `v1.9.2`; `contracts` stays `v0.12.0`.

## 0.9.2 — 2026-12-03

Make manifest-declared actions invokable and add the `devLaunch` test action
(REQ-158).

- **Action dispatch.** A manifest-only panel element with `action: <name>` now
  invokes the handler registered in `bar/consumer-registry.ts` on activation,
  with the element's id and literal `text`. The manifest names the action; it
  cannot supply a command, path or argv. Bespoke components keep their existing
  id-based buttons.
- **Runtime safety.** A missing handler is a no-op with one warning instead of
  a thrown error; the build/test path still fails because the manifest is
  linted against `consumer-registry.json` (`actions`).
- **`devLaunch`.** A documented dev/test action: it opens kitty at
  `/usr/bin/kitty` with the fixed
  `--hold -e sh -c 'printf "%s\n" "$1"; sleep 5' sh <text>` argv. The element's
  `text` (fallback: its id) is ONE argument, never interpolated into the shell
  script. A missing kitty warns once and does nothing.
- **Registry.** `consumer-registry.json` now carries `"actions":
  ["devLaunch"]`.
- **Tests.** `tests/ts/manifest-actions.test.ts` covers a manifest-only button
  invoking the handler, the missing-handler no-op/warning and lint failure, the
  registry entry, the exact non-interpolated argv, and the id fallback.
- **Pin.** `ags-platform` `v1.9.1`; `contracts` stays `v0.12.0`.

## 0.9.1 — 2026-12-03

Load the bar's consumer manifest from the runtime projection (REQ-157;
`ags-platform v1.9.1`).

- **Runtime manifest.** `bar/consumer.ts` asks
  `ags-platform/adapters/consumer-runtime` for
  `<XDG_DATA_HOME>/dotfiles/icon-consumers/bar.json` and falls back to the
  bundled `icon-consumer.json`. A missing projection is silent; an invalid one
  falls back with one warning.
- **Registry guard.** The loaded manifest's state/value/condition/action names
  are checked against `consumer-registry.json` (`lintConsumerNames`). A runtime
  manifest naming code the bar does not register falls back to the bundled
  manifest with a warning, so a bad projection cannot half-render the bar.
- **Tests.** `tests/ts/consumer-runtime.test.ts` covers runtime-preferred,
  missing → bundled, invalid → bundled with a warning, unregistered names →
  bundled with a warning, and slot resolution from the selected manifest.
- **Pin.** `ags-platform` `v1.9.1`; `contracts` stays `v0.12.0`.

## 0.9.0 — 2026-12-02

Render the bar's panels from the consumer manifest (REQ-156; doc 118 §4.5).

- **Generic manifest panel host.** `bar/manifest-panel-host.tsx` renders a
  panel that exists only in `icon-consumer.yaml` through the platform kit's
  `renderDesktopPanel`, inside the same `PopupHost`/`PopupCatcher` chrome the
  other overlays use. A manifest-only panel's open flag is derived from its id
  (`<panelId>Open`) and owned by the host (`bar/manifest-panel-state.ts`);
  existing panels keep their registered flags.
- **No-code new panel.** A new panel built only from standard elements + a
  static (`variant`) slot needs no code: `bar/manifest-panels.ts` finds the
  trigger slot, `bar/bindings.ts` + `bar/desktop.tsx` draw its bar item, the
  overlay coordinator registers it, and the descriptor emits the panel and its
  state. `bar/Bar.tsx` appends manifest-only trigger slots to the end cluster.
- **Manifest lint.** `make consumer` validates open flags (`<panelId>Open` for
  manifest-only panels) and the generated registry includes the host-managed
  flags. A dynamic (`state`) slot with an unregistered function still fails
  `lintConsumerNames`; a typo'd open flag fails the build.
- **Settings/battery read the manifest.** The settings main view derives its
  row model from `panel-settings` (`bar/settings-rows.ts`), and the battery
  body reads its hero/section/variant/footer labels from
  `panel-battery-popup`. `PANEL_LAYOUT_TABLE` is retired; the bespoke islands
  stay `component` elements rendered by their app components.
- **Descriptor.** `bar/manifest-descriptor.ts` includes manifest-only bar
  slots in `bar`/sections and accepts the host open flags as extra descriptor
  state, so the bench sees the same panel and trigger the bar draws.
- **Tests.** `tests/ts/manifest-panel-host.test.ts` proves the new
  static-slot panel renders/opens/is emitted, the bespoke component routing,
  the settings-row derivation, and the unregistered-state/open-flag lint.
- **Pin.** The composition installs `bar: v0.9.0`.

## 0.8.0 — 2026-12-02

Make the bar's structure and icon bindings ONE authored `icon-consumer.yaml`
(REQ-155; doc 118 §4; `ags-platform v1.9.0`, `dotfiles-assets v1.5.0`).

- **Authored manifest.** The root `icon-consumer.yaml` (`version: 1`, `id:
  bar`) declares 17 bar-strip slots and 10 panels (settings, the two settings
  pages, the Wi-Fi/Bluetooth popups, battery, sound, tray, sound settings,
  speed-test settings) with `trigger {slot, open}`, `parent`, `visibleWhen`
  and catalog elements (`row`/`slider`/`switch`/`button`/`hero`/`segmented`/
  `empty`/`footer-row`/`disclosure`/`icon`) plus `component` for bespoke UI
  (transport deck, device lists, power-mode rail).
- **Build bridge.** `make consumer` converts the YAML to `icon-consumer.json`
  with the host `python3` + PyYAML (no YAML parser in the app) and derives
  `consumer-registry.json` from the pure code maps in
  `bar/consumer-registry.ts`. The app imports the JSON and validates it with
  `readConsumerManifest`/`lintConsumerManifest`; the tests run
  `lintConsumerNames`. `make consumer-check` (alias `make icons-check`) fails
  on any drift.
- **Bindings from the manifest.** `widgetIconByStateKey`/`widgetIconByVariant`
  and the table's `iconGroup`/`surface`/`stateKey` fields are gone: widgets
  resolve `manifestSlotIcon(id, stateFn)` / `manifestSlotSize(id)`. The bar
  strip keeps its state functions (the manifest names them in the registry).
- **Descriptor from the manifest.** `bar/manifest-descriptor.ts` emits
  `bar-layout.json` v1 (`bar`, `panel`, `panels`, `state`) from the manifest +
  live values; the tests pin the regen-equals gate (every emitted slot/group/
  surface/variant is the manifest's). `PANEL_TABLE` and the table-driven
  descriptor emission are deleted; `PANEL_LAYOUT_TABLE` stays only as the live
  settings render list until phase 2.
- **v1.5.0 families.** `network`/`settings-panel`/`media-controls`/
  `media-transport`/`media-transport-panel` are retired. The bar network
  position is three declared slots (`wifi`, `wifi-status`, `ethernet`) chosen
  by the reading; Wi-Fi signal uses the one 75/50/25 ladder; Wi-Fi radio and
  Bluetooth signal are their own families; transport is the `media` family
  (the panel play button uses `play-filled`/`pause-filled`); the settings tile
  uses `wifi-radio`/`bluetooth` badge rows; `info`, `password` and `hyprmod`
  replace the `settings-panel` odds and ends.
- **Pins.** `AGS_PLATFORM_VERSION := v1.9.0`; bundled `icons.json` replaced
  with the v1.5.0 projection (28,173 bytes, sha256
  `fb91d5890e72ac1ed852445dba2526149ac7feb55827735128c66cc21506d76a`).
  `icon-consumers.yaml` and `bar/bar-manifest.generated.ts` are deleted.

## 0.7.0 — 2026-12-01

Adopt the shared runtime icon source and make the bar's icon inventory
derivable (REQ-154; `ags-platform v1.8.1`).

- `lib/icons.ts` is now a thin binding over
  `ags-platform/adapters/icon-runtime`: `resolveIcon` = `runtimeResolveIcon`,
  `resolveVariant` = `runtimeResolveVariant`. The local live-manifest reader
  `bar/icon-provider.ts` and its suite are deleted; tests use the platform's
  `ports/icon-provider`. `BAR_ICON_SURFACE`/`PANEL_ICON_SURFACE` moved to the
  pure `lib/icon-surfaces.ts`.
- Source defects fixed: the phantom `media` group in the sound/tray panel rows
  is replaced by the real media slots (`app-icons`, `media-transport`,
  `media-transport-panel`, `media-controls`) with state keys read from the
  active player; the `app-icons` fallback is the corpus's `generic`; the
  `capture-tool` capability no longer claims an icon group (the recording
  widget draws nothing and that group is dark-glass-only); the dead
  `settings-panel` `signal-low|medium|good|high` variants stay corpus-only and
  are excluded from the bar input set by derivation.
- Panel triggers now name the emitted descriptor slot ids
  (`bar-settings`, `bar-network`, `bar-bluetooth`, `bar-battery`, `bar-audio`,
  `bar-media`); consumers no longer need a trigger→slot alias.
- `bar/capabilities.ts` is the capability source. `bar/bar-manifest.generated.ts`
  (groups + `bar_mappings.states`) and `icon-consumers.yaml` (`version: 1`,
  `id: bar`, `Bar`/`Panels` categories) are generated by
  `node scripts/gen-bar-manifest.mjs` from the capability declarations, the
  layout/panel tables and the bundled `icons.json`; `make icons-check` gates
  drift. The validator now also fails a drawn group missing from the artifact
  (`missing-icon-group`).
- Descriptor completeness: the workspace count/active, the clock date, the
  media strip's glyph slots, the media/tray rows, the battery popup's
  `power-mode` glyphs, the `panel-settings` visibility and the settings
  sub-page `activeView` are emitted.

## 0.6.44

Display slider min 0.

The settings-panel Display slider declared `min: 1` while the lazy brightness
reading starts at 0, so the emitted descriptor carried an out-of-range value
and the workbench rejected it. Brightness can be 0; the slider min is now 0.

## v0.6.43 — 2026-11-30

- Render the bar's panels from the shared desktop kit (`ags-platform v1.6.0`,
  REQ-031), exactly like the bar items. `bar/layout-table.ts` now owns ONE panel
  inventory (`PANEL_TABLE`): every settings page and popup the bar can open,
  with its trigger `nodeId`, open-state key, parent, width, visibility, header,
  sections/rows/controls/slots and footer. The settings main view's rows are
  the existing `PANEL_LAYOUT_TABLE` projected into it — no second list.
- `buildDescriptor` (workbench JSON) and `buildKitDescriptor` (platform
  descriptor) both emit `panels` + `state` from that table. The descriptor
  validates, round-trips through JSON, and the workbench can render all ten
  panels inert through `renderDesktopPanels`.
- The settings main stack, the settings subview header, the battery popup and
  the two in-panel popovers (sound settings, speed-test settings) now render
  through the kit's `PanelFrame`/`PanelHeader`/`PanelSection`/`CapabilityTile`/
  `Hero`/`SectionHeader`/`Divider`/`SegmentedControl`/`FooterRow`/`SliderControl`/
  `SwitchRow`/`SwitchControl` components with the bar's live accessors and
  handlers. The bar keeps data/IPC plus the domain content the kit does not
  model (signal ladders, connect/pair rows, password entry, speed-test result
  grid, battery mode rail, sound-panel transport/mixer).
- Deleted the duplicated presentational code: `settings-panel/primitives.tsx`,
  `settings-panel/controls/*`, `components/primitives/{IconToggle,LevelSlider,
  WifiSwitch}.tsx`, `components/sliders/*`, the battery popup's header/hero/
  variant/footer markup and the two popover bodies' bespoke rows. Brightness
  and the Sound slider are now data-only modules (`settings-panel/brightness.ts`,
  `settings-panel/volume.ts`) rendered by the kit's one slider.
- `style.css` drops 43 panel declarations the kit stylesheet now owns
  (identical rules only: card/tile/mini/switch/detail/section-label/divider/
  chip/battery-hero/variant/head/empty chrome).
- `tests/ts/panel-inventory.test.ts` is the no-duplication proof: table ==
  descriptor == kit render, every trigger resolves, the settings stack is the
  row table, conditionals resolve against `state`, and the live adapters import
  the kit with no local panel chrome markup or retired copies.
- Pin: `ags-platform v1.6.0` (Makefile/CI/test assertions). No composition pin
  edited; `apps.yaml` still names the bar at `v0.6.42` and the program tuple
  still names `ags-platform v1.5.0` (reported in the ticket).

## v0.6.42 — 2026-11-30

- Render the bar from the shared desktop kit (`ags-platform v1.5.0`, REQ-030).
  `bar/desktop.tsx` builds every kit-modeled row from `BAR_LAYOUT_TABLE` with
  the kit's `WorkspaceIndicator` / `Clock` / `IconSlot` / `PanelOpener` views
  and mounts them through the kit's one host adapter (`DesktopNodeView`); live
  values arrive as accessor props, so icons, tooltips, visibility and classes
  stay reactive.
- The bar keeps only data/IPC. `bar/bindings.ts` assembles the live bindings;
  `bar/widgets/{battery,bluetooth,network,audio,launchers,workspaces}.ts` and
  `bar/clock.ts` hold read models, state-key addresses, tooltips and handlers.
  Deleted: `bar/registry.ts`, the ten per-item presentational widgets, and the
  local descriptor/collection renderers in `kit/widget.tsx` (including
  `applyIconSource`, replaced by the kit's `applyDesktopIcon`).
- App content the descriptor cannot model keeps its renderer: the media strip,
  the SNI tray, the capture-process recording slot and the mic live dot (rich/
  foreign shell). `APP_CONTENT_IDS`/`isKitModeledRow` declare the partition.
- The kit stylesheet is shipped: `app.tsx` applies
  `ags-platform/kit/desktop/style.css` before the app sheet, and `style.css`
  drops the 45 declarations the kit now owns (zero kit-identical rules remain).
  The visible chrome is unchanged (same classes, metrics and order).
- Right-click/wheel are app policy the kit's activation API does not model; one
  window-level pointer bridge dispatches them by the `bar-item-<id>` tag the
  adapter adds to each kit item. Overlay anchors read the same surface pointer
  x, so follower placement is unchanged (battery 36px; every other bar glyph
  28px; panel rows unchanged).
- `tests/ts/desktop-kit-usage.test.ts` proves it: the table projects into the
  platform descriptor, `renderDesktopBar` renders it in table order at the
  table's addresses/sizes, rendered ids == kit descriptor == workbench
  descriptor, and the adapter/binding sources contain no local bar-item markup.
- Pin: `ags-platform v1.5.0` (Makefile/CI/test assertions). `icons.json` is
  byte-identical in v1.5.0 (`sha256 4f58b985…`), so the artifact did not move.
  No composition pin edited; `apps.yaml` still names `v0.6.40` and the program
  tuple still names `ags-platform v1.4.1` (reported in the ticket).

## v0.6.41 — 2026-11-30

- Bar layout descriptor for the Icon Workbench (REQ-029). Apps may not depend on
  apps, so the bar declares its REAL layout as DATA at
  `$XDG_STATE_HOME/ags/bar-layout.json` (`version: 1`) for the workbench to
  consume.
- ONE table: `bar/layout-table.ts` owns placement, the icon `(group, surface)`
  address, icon sizes, conditional rules and current state keys.
  `bar/layout.default.ts` derives `DEFAULT_LAYOUT` from it, and every widget
  takes its icon ref and pixel size from the same rows — the rendered bar and
  the descriptor cannot drift into two lists.
- The descriptor is the "as-is now" view: real order (workspaces; clock;
  media strip, tray, recording, audio, mic, battery, bluetooth, network, btop,
  thunderbird, settings panel-opener, power menu), conditional widgets present
  only while shown, current clock text and current icon state keys.
- The panel section is the real settings-panel MainView order and groups:
  Wi-Fi, Bluetooth, Hyprmod, Display, Sound (dark-glass, 20px row glyphs).
- Atomic write: mkdir → sibling temp → rename, refreshed on change with a
  one-minute clock heartbeat. A write failure logs and leaves the previous
  document untouched; it never takes the bar down.
- Tests: wire shape, one-table derivation/order, conditional rules, current
  state keys, real panel rows, atomic-write order/cleanup. No bar runtime look,
  order or gesture changed.

## v0.6.40 — 2026-11-29

- Distribution refresh (`ags-platform v1.4.1`, AD-37). `icons.json` is now the
  `v1.4.1` artifact byte for byte (`sha256 4f58b985…`, 32,514 bytes), so the
  installer's byte-equality check passes and the pre-converge fallback ships
  the same corpus the runtime emits. `brightness` and the `media-*` transport
  groups now declare both `wallpaper` and `dark-glass`, and the lockstep "still
  one surface" note in `v0.6.39` is closed.
- `tests/ts/icon-surface-migration.test.ts` resolves the BUG-001 call sites
  against the committed manifest directly instead of projecting `serves`; a
  regression to a single-surface artifact fails the suite.
- Pin parity: `AGS_PLATFORM_VERSION := v1.4.1` (Makefile tuple comment + help),
  CI checks out `v1.4.1` (was still `v1.2.0`), and the conformance/validation
  suites assert `v1.4.1`. No bar runtime code, CSS, layout token, handler or
  lane change.

## v0.6.39 — 2026-11-29

- Brightness glyph on the dark-glass panel (BUG-001). The settings panel's
  brightness slider declared the `brightness` group's `wallpaper` default
  while it paints on `.settings-surface` (`alpha(@surface,.94)`); it now names
  `dark-glass`. `dotfiles-assets v1.2.0` serves both surfaces for the group, so
  the panel gets its own surface ink instead of the bar's.
- Media strip glyphs on the wallpaper (BUG-001). `TransportRow` resolved
  `media-controls` / `media-transport` / `media-transport-panel` on the
  `icon()` default (`dark-glass`) even when the bar strip rendered it. The row
  now derives its icon surface from the container
  (`transportIconSurface(surface)`): strip -> `wallpaper`, panel/tray ->
  `dark-glass`; all five glyph calls name it explicitly.
- Pinned by `tests/ts/transport-zones.test.ts` (the container -> surface map is
  total; the strip never inherits the panel default) and
  `tests/ts/icon-surface-migration.test.ts` (call-site source gate plus
  artifact resolution against a corpus that serves both surfaces).
- Dependency (reported, not patched here): the committed `icons.json` is still
  the `ags-platform v1.4.0` artifact, which declares one surface for these
  groups. The runtime-emitted manifest from `dotfiles-assets v1.2.0` is the live
  source; a platform artifact refresh keeps the pre-converge fallback in step
  with the call sites.

## v0.6.38 — 2026-11-29

- Surface-aware icons (REQ-149 slice 7.1; `ags-platform v1.4.0`,
  `dotfiles-assets v1.1.1`). Every icon call site names its surface:
  `wallpaper` on the bar and status bar, `dark-glass` in the panels. The
  `iconByStateKey`/`iconByVariant` refs take the surface argument and every
  direct-variant lookup goes through one `resolveVariant(group, surface,
  variant)` primitive. `bar_mappings.states` is unchanged.
- The `system-*` convention is gone: no `system-` manifest rows, no
  `"system-" + variant()` or `` `system-${...}` `` string surgery, no
  per-panel variant-name hack. The bluetooth panel battery glyph now asks for
  `battery-<level>`; the volume/microphone panel glyphs ask for their bare row
  name on `dark-glass`, which the runtime bakes with that surface's ink.
- Icon source is the runtime-emitted consumer manifest
  (`$XDG_STATE_HOME/dotfiles/current/icons/icons.json`, `schemaVersion: 2`),
  loaded through the platform's pure gate (`readIconManifest`/`readIconGroup`)
  in `lib/icons.ts`; the platform's bundled manifest stays as the startup
  fallback while no manifest has been emitted. `icons.json` is now the
  `ags-platform v1.4.0` artifact byte for byte (AD-37) and
  `EXPECTED_SCHEMA_VERSION` is 2.
- Known corpus gap (reported, not patched here): `brightness` and the
  `media-*` transport groups publish only their default drawing, so the
  settings brightness glyph and the bar media strip keep that surface's
  artifact until `dotfiles-assets` serves `wallpaper`/`dark-glass` for them.

## v0.6.34 (candidate, not deployed) — 2026-11-17

- Transport row pinned into three fixed zones: shuffle left, previous /
  play-pause / next center, repeat right. Capability hiding only hides the
  icon; every slot keeps its width, so the center controls no longer shift when
  shuffle/repeat appears/disappears or when switching players. Center slots are
  fixed too, keeping play-pause centered for players without previous/next.
- Surface widths match the existing compact/full buttons: panel 24/34, tray
  30/36, strip 26/30 (side/play). Panel, tray and strip pass their surface.
- First-click dispatch, transport actions, app-level Mixer, selection, progress
  clock and skin are untouched. Staged only at `apps/bar/v0.6.34`; live v0.6.33
  is unchanged.

## v0.6.33 (candidate, not deployed) — 2026-11-17

- Panel/tray long-name truncation ported onto the display-clock candidate:
  Playing app name (22), title (30) and artist (30); tray source name (18),
  title (26), artist (26), Players name (18) and track (20) use maxWidthChars +
  ELLIPSIZE_END at the widget level. Fixed 352/300 widths; full title tooltip
  retained; no skin/CSS width rule.
- Display-only position clock from v0.6.32 is preserved: no periodic MPRIS
  reads, local 250 ms render tick, immediate extrapolated position on page
  switch, pause static, seek rebases.
- No per-channel/Mixer change. Staged only at `apps/bar/v0.6.33`; live v0.6.16
  is unchanged.

## v0.6.32 (candidate, not deployed) — 2026-11-17

- Position display is a local clock, not an MPRIS poll. The adapter's
  authoritative snapshot (`positionUs` + monotonic `positionSyncedAtMs` +
  playback) is extrapolated by `SeekLine` while playing on a 250 ms render
  tick; no D-Bus read, no `refreshPosition` timer.
- Firefox progress advances from that clock. A page switch immediately shows
  the newly selected player's current position (base + elapsed since its
  snapshot), removing the stale 0:34 -> 0:39 frame. Paused freezes; drag/seek
  rebases the clock; `Seeked`/playback events remain authoritative.
- A PlaybackStatus transition extrapolates the stored position to the event
  instant (local) so pause/play resumes from the correct time.
- Staged only at `apps/bar/v0.6.32`; live v0.6.16 is unchanged. No per-channel
  Mixer, selection, transport or skin change.

## v0.6.16 — 2026-11-12

- Remove the panel footer (`Changes apply immediately.`, `Esc closes`) and
  the settings footer (`Changes save immediately.`); the element and skin
  selectors are gone, and the panel/settings content collapses cleanly.
- Output and Input share `.audio-section-label` (same size, weight, ink,
  casing, start alignment).
- The settings switch is fixed to the existing compact 42x24 track / 20px
  knob; the skin pill paint cannot inflate it.
- Assets v0.21.2 supplies the shared label and footer-selector cleanup.

## v0.6.15 — 2026-11-12

- Shuffle-off resolves the assets v0.21.1 50%-opacity art; shuffle-active stays
  full. State logic unchanged.
- The bar strip now uses a 340px slot and horizontally centers the
  art/title/controls group; 32px transparent art, no tile, title bounded for
  the slot. Mock updated to the same centered slot and hash
  `7628aae2…`.

## v0.6.14 — 2026-11-12

- Input collapse: force the layer-shell window to re-ask for its natural
  height when the scroller target changes (`set_default_size(width, -1)` +
  queue_resize), and expose the last measurements through the existing
  `audio-panel-debug` request for live diagnosis.

## v0.6.13 — 2026-11-12

- Input collapse, third pass: the Input body is conditionally mounted through
  `With value={inputOpen}` instead of hidden; the body measure can no longer
  retain the expanded 659 px cache. The delayed fit still runs after layout.

## v0.6.12 — 2026-11-12

- Input collapse, second pass: fit on the Input body's `notify::visible` and
  a 250 ms post-layout fit. The collapsed panel returns from the expanded
  659 px to the 509 px content height (reopen already did).

## v0.6.11 — 2026-11-12

- Fix the v0.6.10 Input regression: a `Gtk.Revealer` retained the expanded
  natural height in the initial/collapsed panel. The Input body is
  visibility-bound again, with an immediate idle fit and an 80 ms post-layout
  fit; the collapsed panel returns to its content height.

## v0.6.10 — 2026-11-12

Owner feedback round 2:

- Input collapse now refits the panel after the revealer settles (an 80 ms
  layout pass plus the revealer's child-revealed signal); no dead bottom.
- Shuffle/repeat and the Output gear resolve the new assets
  `media-controls`/`settings-panel` art; the text glyphs (`⇄`, `↻`, `⚙`) are
  gone. Active/inactive and repeat once/off are icon variants; capability
  hiding is unchanged.
- The bar strip uses a 32 px transparent track thumbnail and lets the title
  use the available width; the tray transport is centered and larger.
- Requires assets v0.21.0, platform v1.2.0, engine v0.1.71.

## v0.6.9 — 2026-11-12

- Add a debug-only `ags request -i ags tray-open` door beside
  `audio-panel-open` so the tray radius can be measured when the bar strip's
  pointer gesture cannot be driven by an automation harness. The strip remains
  the shipped entry point; no user-facing behavior changes.

## v0.6.8 — 2026-11-12

Owner feedback round 1:

- **Muted big value.** The hero carries `is-output-muted` and
  `.audio-big-value` drops to `opacity: .42`; the value, unit and slider keep
  their exact layout. The small Muted pill remains the only label.
- **Spawned windows leave radius to the skin.** `window.audio-popup`,
  `window.tray-popup`, the settings popover node and its contents are
  transparent, borderless, square and shadowless; `.audio-settings` and
  `.tray-surface` own `surface.panel` radius/border/shadow. No hard-coded
  outer radius.
- Mixer row artwork and the measured 361 px width are unchanged (accepted).
- Requires assets v0.20.2, which removes the dead `.audio-hero-note` selector.

## v0.6.7 — 2026-11-12

- **Playing pages receive resolved artwork.** The composition overlaid the
  solved `artworkPath` onto the Mixer rows only; the Playing deck renders
  `playingRows`, so its 40 px frame stayed on the app icon even after the
  thumbnail cache succeeded. The overlay now maps both arrays (the app icon
  remains the corner badge/fallback only).

## v0.6.6 — 2026-11-12

Live follow-ups from the v0.6.5 install:

- **Thumbnail cache writes succeed.** Gio's `make_directory_with_parents()`
  throws `File exists` on the already-prepared cache directory, so every
  resolution in v0.6.5 failed silently and the panel kept the app icon. The
  cache now creates the directory only when `query_exists()` says it is absent
  (prepare/async/sync paths); Chromium's `/tmp` thumbnail and Tidal's HTTPS
  cover both resolve.
- **Header actions are right-aligned like the mock.** The Output caption row
  expands, so the gear and mute sit at the right edge instead of immediately
  after the caption.

## v0.6.5 — 2026-11-12

Owner QA on the REQ-005 sound panel. No skin retune; the configured skin still
paints the surface.

### Fixed

- **Settings popover is one skin surface.** The native `Gtk.Popover` node and
  its contents are reset to transparent/no border/padding/shadow; only the
  `.audio-settings` panel-role box paints. It stays a sibling popover, not a
  nested box in the audio panel.
- **Output header matches the mock.** The gear is the mock gear glyph (the
  icon artifact's settings variant is a sliders glyph), followed by mute, the
  device row and the 28 px value/slider; the muted state is the small pill.
- **Removed the `Muted — the level is kept.` note** from the shipped code and
  the mock.
- **Mixer is levels/routing only.** Per-row play/pause was removed from the
  code, mock and ticket; the row keeps the playing dot but no playback/seek.
- **Track artwork.** Playing/tray/strip frames show the MPRIS thumbnail; the
  app icon is a small corner badge or the fallback. `file:`/`data:` artwork is
  read/cached synchronously (Chromium's `/tmp` thumbnails disappear), and a
  merged row resolves any player's artwork URI. Shuffle/Loop stay
  capability-gated; on a playback tie the row prefers the player that exposes
  them (native Tidal over its Chromium mirror); YouTube/Chromium hides them.
- **Live progress.** While the panel is visible it polls MPRIS `Position`
  once a second for the selected playing page; the seek line and elapsed time
  update without interaction. Dragging still seeks on commit.
- **No dead bottom.** The deck body is measured and the scroller is sized to
  its content (capped by the monitor), so the panel ends under the footer.
- **Bare icon-only buttons.** The assets `ags` target gives gear/mute/
  transport/carousel/level controls transparent fill/border; only hover/active
  state paints. Device/route fields, sliders and the switch keep role paint.

# Changelog

## v0.6.4 — 2026-11-12

### Changed

- Bump the local program tuple from `ags-platform` v1.0.1 / `contracts`
  v0.8.0 to `ags-platform` v1.1.0 / `contracts` v0.12.0. The v1.1.0 release
  adds the required `surface.window` outer-toplevel role; this bar's overlays
  stay on `surface.panel` (doc 113 W-10), so the role is unused here. The
  Makefile, CI workflow and conformance/validation pin tests name the same
  tuple.

### Unchanged

- No bar runtime code, `style.css`, layout token, handler/lane policy or
  behaviour change. The bar remains a `restart` app with no
  `appearance-refresh`/`palette-refresh` handler.

## v0.6.3 — 2026-11-11 — REQ-005 sound panel

### Added

- Replace the tall sound drawer with the frozen 352 px anchored popover: a
  persistent Output header, a `Playing | Mixer` deck (one page per current
  player; every app with audio in Mixer), a collapsed Input section and the
  footer. The read-only Playing level opens Mixer focused on that app.
- Add MPRIS `Shuffle` and `LoopStatus` to `PlayerCapabilities`/`AudioPlayer`,
  the MPRIS adapter, the action layer and the panel; each control is hidden
  when the player does not publish the optional property.
- Add the always-visible now-playing strip to the bar's end cluster
  (`media-strip` layout id, before the tray and the status icons): artwork,
  title/artist, capability-gated transport, wheel-to-cycle players and an
  inline `n/N · App` cue.
- Add the 300 px tray dropdown (`TrayPopup`/catcher) with the active track,
  transport/seek, a `Players` list when more than one player exists and an
  `Open sound panel` footer. It shares the overlay budget with the panel.
- Add the Output-gear settings popover with the live `Bar media widget`
  switch, persisted in the app-owned `$XDG_CONFIG_HOME/ags-bar/config.json`
  (`settings/`: pure domain, port, GLib adapter, save-on-change state) —
  never the AGS config link, never `bar.json`, never the clipboard config.
- Tests: `audio-controls.test.mjs` (MPRIS shuffle/loop, page projection),
  `settings-domain.test.ts` (merge/defaults/write shape/path), and expanded
  `audio-panel-render.test.mjs` checks for the surface roles, the tray/strip
  wiring, the app-owned settings path and the no-literal-colour rule.

### Changed

- Move the sound paint/geometry into the app-owned skin target
  (`dotfiles-assets` `skins/templates/ags.gtk.css.j2`, req-028): `surface.panel`
  for the popover/dropdown/settings/menus, `surface.card` for a Playing page,
  `surface.cell` for list rows, `surface.control` for buttons/fields,
  `surface.pill` for badges, plus state and ink/type. All five built-in skins
  paint it; `audio/audio-panel.css` is structural only (dimensions, spacing,
  layout, content art, the semantic live green). No `surface.window` (doc 113
  W-10: AGS overlays stay `surface.panel`).
- Delete the retired drawer's dead `.audio-*` rules from `style.css`, keeping
  only the bar microphone wrapper and the live dot.
- The bar's default layout gains `media-strip` as the first end-cluster item;
  the SNI tray keeps its slot (the mock's two placeholder dots stand in for
  the real tray icons).

### Notes

- Tuple unchanged on purpose: the composition program tuple is still
  `ags-platform` v1.0.1 / `contracts` v0.11.0 / `dotfiles-assets` v0.18.1.
  The v1.1.0/v0.12.0/v0.19.0 layer (required `surface.window`) is a
  program-wide cutover; this app uses only the five live roles and is
  forward-compatible.
- `dotfiles-assets` req-028 carries the sound classes in
  `skins/templates/ags.gtk.css.j2`; its release is a separate assets tag and
  the program tuple moves in a program-wide cutover.

## v0.6.2 — 2026-11-11

### Added

- Add `lib/scopedApp.ts`, a pure scoped-launch core, and
  `lib/scopedLauncher.ts`, its live AGS/Notifier wiring. Long-lived GUI apps
  now launch through `systemd-run --user --scope --collect --quiet`, giving
  them their own transient scope instead of living in
  `dotfiles-ags-bar.service`'s cgroup. This fixes apps such as `hyprmod` and
  `power-options-gtk` being SIGKILLed by `KillMode=mixed` when AGS restarts.
- Forward `WAYLAND_DISPLAY`, `XDG_RUNTIME_DIR` and
  `DBUS_SESSION_BUS_ADDRESS` with `--setenv` when present, and surface launch
  failures through the journal and a session notification.
- Add `tests/ts/scoped-app.test.ts` for argv construction, environment
  forwarding, allowlist rejection, success and failure/toast handling.

### Changed

- Route `hyprmod`, `power-options-gtk`, `pavucontrol`, `thunderbird`,
  `kitty -- btop`, `kitty -- wifitui tui`, `blueman-manager` and
  `nm-connection-editor` through the shared scoped launcher.
- Short-lived commands (`brightnessctl`, `wpctl`, `pw-dump`, MPRIS/speedtest
  helpers, capture-cluster requests) and the transient `wlogout` overlay keep
  their direct launches and still die with AGS.

## v0.6.1 — 2026-11-07

### Changed

- Bump the local `ags-platform` dev pin from v1.0.0 to v1.0.1 (appearance CSS
  hex-literal validation, ags-platform `BUG-002`); `contracts` stays v0.8.0.
  The Makefile, CI workflow and the conformance/validation pin tests name the
  same tuple.

### Unchanged

- No bar runtime code, `style.css`, layout token, handler/lane policy or
  behaviour change. The v1.0.1 patch only affects the live-refresh CSS
  validation path, which this restart-mode bar does not use.

## v0.6.0 — 2026-11-07

### Changed

- Bump the local program tuple to Generations v3: `ags-platform` v1.0.0 /
  `contracts` v0.8.0 (`dotfiles-assets` v0.12.0 / `dotfiles-runtime` v1.0.0).
  The Makefile, CI workflow and conformance pin test name the same tuple.
- Keep the bar's ONE shared `createAppearance({ configDir: "ags" })` instance
  and its single `appearance.apply()` at startup. The platform now resolves
  `$XDG_STATE_HOME/dotfiles/current` (manifest/appearance/tokens); the bar
  hardcodes no state path and reads no `$XDG_CONFIG_HOME` appearance link.

### Tests

- `tests/validation/skin-plane.test.mjs` asserts the v1.0.0/v0.8.0 pins, the
  platform v3 adapter import, no hardcoded current-state path, no
  `appearance-refresh` handler and the unchanged `layout.ags.*` reads.
- `tests/app-contract.test.mjs` asserts the contracts v0.8.0 manifest schema
  and rejects the v3 live refresh command alongside `palette-refresh`.

### Unchanged

- `style.css` stays the bundled glass fallback; the bar remains `restart` with
  no request handler for appearance changes. `layout.ags.*` tokens and their
  `312` / `4` fallbacks are unchanged.

## v0.5.0 — 2026-11-06

### Added

- Migrate the bar to the v2 Appearance plane: one
  `createAppearance({ configDir: "ags" })` instance in `lib/appearance.ts`,
  applied once by `appearance.apply()` in `main()`. It installs the composed
  palette + skin generation from `$XDG_STATE_HOME/dotfiles/current/appearance`
  as one last-installed USER-priority provider.
- Read namespaced layout tokens: the settings surface reads
  `appearance.value("layout.ags.panel-width", 312)` and both Bluetooth list
  boxes read `appearance.value("layout.ags.bt-list-spacing", 4)`.
- Update `tests/validation/skin-plane.test.mjs` to assert the shared
  Appearance instance, the namespaced token reads, the restart lane (no
  request handler) and the retained bundled glass fallback.

### Changed

- Remove the split `theme.apply()` / `skin.apply()` startup path and the
  `ags-platform/adapters/theme` / `adapters/skin` imports.
- Program tuple is `ags-platform` v0.9.0 / `contracts` v0.7.0 /
  `dotfiles-assets` v0.12.0 / `dotfiles-runtime` v0.9.1. `style.css` is
  unchanged and keeps the glass fallback.

## v0.4.0 — 2026-11-05

### Added

- Apply the frozen skin plane at startup: `skin.apply()` runs immediately
  after `theme.apply()`, installing the composed provider (palette roles +
  runtime-expanded `skin.css`) last at USER priority. Missing skin artifacts
  are a no-op, so the bundled `style.css` glass fallback keeps today's
  rendering.
- Consume two TSX-owned layout tokens with their fallbacks: the settings
  surface reads `skinValue("layout.panel-width", 312)` and both Bluetooth list
  boxes read `skinValue("layout.bt-list-spacing", 4)`.
- Add `tests/validation/skin-plane.test.mjs`: startup order, restart lane (no
  new request handler / refresh path), token reads and the retained glass
  fallback.

### Changed

- Program tuple is `ags-platform` v0.7.0 / `contracts` v0.6.0 /
  `dotfiles-assets` v0.10.0 / `dotfiles-runtime` v0.8.1; the manifest schema
  and template gates agree.
- Migrate `style.css` and `audio/audio-panel.css` from legacy CSG `@color_*`
  carrier names to the semantic `palette.v1` roles the platform Theme provider
  projects (`@surface`, `@on_surface`, `@primary`, `@on_primary`,
  `@primary_container`, `@tertiary`, …). Geometry, spacing, alpha values,
  selectors and behavior are unchanged; solid fills use their matching ink
  (`on_primary` / `on_primary_container`) instead of the page background.

## v0.3.0 — 2026-11-04

### Added

- The bar reserves a recording slot and asks capture (via the AGS request
  channel) to draw the cluster at that slot; the bar itself no longer carries
  the timer, popover or action controls.
- The bar reads `recording_controls` from the capture-tool config and only
  reserves a slot in `top-bar` mode. `hover`/`always` hide the slot and use the
  capture tool's native bar.
- A 15 s liveness update recovers the capture-drawn cluster after a capture
  restart.

### Changed

- Platform pin is `v0.5.0` (new `capture-cluster` port). Compact/full controls
  remain governed by `bar_compact_controls`.

## v0.1.3 — 2026-10-28

- Fix the stale conformance test and docs that rejected the committed
  `colors.css` runtime-pointer symlink shipped in v0.1.2. The test now asserts
  the link target (`<state>/dotfiles/current/colors.gtk.css`) and that it stays
  outside the immutable tag, matching the engine's `barPalettePointer` contract.
- Document the committed symlink in `AGENTS.md` and `README.md`; the app still
  never writes it.

## v0.1.2 — 2026-10-28

- Ship `colors.css` as the stable runtime-pointer symlink the AGS app-role
  verifies (`barPalettePointer`). The target lives under the runtime's current
  state dir, outside the immutable tag.

## v0.1.1 — 2026-10-28

- Move the speed-test service's writable state out of the installed tag (AD-37):
  settings and last measurement now live at
  `$XDG_STATE_HOME/ags/wifi-speedtest.json` and
  `$XDG_STATE_HOME/ags/wifi-speedtest-last.json`.
- Add a one-time migration from the old `$XDG_CONFIG_HOME/ags/` files. Existing
  state always wins, the legacy source is never written or deleted, and a
  corrupt source is retried instead of adopted.
- Add the pure `services/speedtest-state.ts` path/migration core and
  `tests/ts/speedtest-state.test.ts`, including the tag-bump persistence proof
  for interval, server mode and last measurement.
- Keep `wifi-speedtest.json` as an explicit provisioning-owned seed default and
  document that it is never the read/write target after cutover.

## v0.1.0 — 2026-10-27

- Extract the bar from `ags-apps` v0.5.0 into the standalone `ags-bar` repo
  (repo root is the app package; the inner `bar/` widget directory is kept).
- Identity stays `app=bar`, `instance=ags`, `configDir=ags`, with the explicit
  `mode=restart` and `holdsUnsavedState=false` manifest.
- Keep the bar's complete `requestHandler`/popup surface: `popup-close`,
  `settings-close`, `audio-panel-open` and `audio-panel-debug`.
- No `palette-refresh` handler: appearance changes restart the bar through the
  runtime's serialized restart lane.
- Carry `icons.json`, the vendored generated contract, the pure/validation test
  suites and the install-gate validators.
- Add the standalone dev flow (`AGENTS.md`, tickets, worktree guard, Makefile,
  CI, tests) and the manifest/restart conformance gate.
- Pin the local-only v0.3.0 `ags-platform`/`contracts` tuple via `.dev/`.
