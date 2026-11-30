---
id: REQ-030
title: "Render the bar from the shared desktop kit"
kind: requirement
status: done
lane: direct
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-030/
branch: ticket/REQ-030-desktop-kit-render
---

# Render the bar from the shared desktop kit

## Requirement

`ags-platform v1.5.0` ships the desktop kit (`kit/desktop/{descriptor,views,
render,style.css}`, REQ-022). The bar must render from it instead of keeping its
own presentational bar-item implementations:

- one table stays the source: `BAR_LAYOUT_TABLE` / `PANEL_LAYOUT_TABLE` in
  `bar/layout-table.ts` (unchanged placement, conditions, sizes, addresses);
- kit-modeled rows render through the kit components (`WorkspaceIndicator`,
  `Clock`, `IconSlot`, `PanelOpener`) mounted by the kit's one host adapter
  (`DesktopNodeView`);
- the bar keeps only the data/IPC half (read models, tooltips, visibility,
  handlers, app policy) and the app stylesheet keeps only what the kit does not
  own;
- the descriptor emission (`$XDG_STATE_HOME/ags/bar-layout.json`) is unchanged
  and still derives from the same table;
- the real bar behaviour is identical: order, conditionals, battery 36px /
  others 28px, hover text, right-click and wheel gestures, follower anchors,
  panel rows.

## Acceptance

- [x] `bar/layout-table.ts` remains the ONE table (no second list).
- [x] Every kit-modeled row is a kit view component; no local button/image/
      label/slider markup for a bar item remains.
- [x] App-only content (media strip, SNI tray, recording slot, mic live dot)
      keeps its content renderer; it is declared exhaustively.
- [x] The kit stylesheet is imported and the duplicated declarations are gone
      from `style.css` (zero remaining kit-identical rules).
- [x] Descriptor emission, order, sizes, tooltips and handlers are unchanged.
- [x] A test proves the bar renders the kit components and that rendered
      layout == table == descriptor.
- [x] `make test`, `make conformance`, `make drift`, `make bundle`,
      `make typecheck` green.
- [x] Annotated tag `v0.6.42` (never moves `v0.6.41`).

## Closeout (2026-11-30)

Tag `v0.6.42`. `make gates` PASS: 253 pure TS tests, 47 validation checks, 14
conformance checks, drift green, bundle 3,792,160 bytes, typecheck 0 errors in
the bar tree.

### Why the views, not `renderDesktopBar` at runtime

`renderDesktopBar(descriptor, options)` takes a JSON descriptor by design: the
icon workbench must round-trip it through a file, so its values are static.
The live bar needs live values. It composes the same kit view functions with
accessor props, which the kit host reads in `createEffect`/`createComputed`;
the markup, classes and metrics are the kit's. `renderDesktopBar` still proves
the mapping (see below), and the workbench keeps using it with `inert: true`.

### No duplication (proof)

`tests/ts/desktop-kit-usage.test.ts`:

- `buildKitDescriptor(sampleLayoutState())` projects the one table into the
  platform's `DesktopBarDescriptor`; it validates and JSON round-trips;
- `renderDesktopBar(descriptor, { icons })` renders every kit-modeled row in
  table order at the table's `(group, surface, stateKey)` addresses, at 36px
  for battery and 28px for every other bar glyph;
- the rendered ids, the kit descriptor and the workbench descriptor's
  kit-modeled rows are the same sequence, and the panel rows are the same
  table order;
- every table row is either kit-modeled or in `APP_CONTENT_IDS`
  (media-strip / tray / recording) — the partition is exhaustive;
- a source assertion proves `bar/desktop.tsx` imports the kit views + host,
  contains no `<button|image|label|slider`, and every kit binding file has no
  markup/pixel-size/class literals; the retired files must not exist.

### Files changed

| Path | Lines | Change |
| --- | --- | --- |
| `bar/desktop.tsx` | 1–132 | live adapter: table row → kit view → `DesktopNodeView`; app content via the rich/foreign shell |
| `bar/bindings.ts` | 1–109 | per-bar data/IPC assembly (workspaces, clock, kit items, app content) |
| `bar/items.ts` | 1–48 | the pure binding vocabulary (icon/tooltip/visibility/handlers) |
| `bar/kit-descriptor.ts` | 1–132 | the table projected into the platform descriptor (proof/workbench) |
| `bar/pointer.ts` | 1–30 | pure `bar-item-<id>` tag/decode for the gesture bridge |
| `bar/Bar.tsx` | 1–124 | window/centerbox, layout chain, pointer bridge (right-click/wheel) |
| `bar/layout-table.ts` | 59–70, 403–411 | `date`/`workspaces` in `LayoutState`; `APP_CONTENT_IDS` + `isKitModeledRow` |
| `bar/clock.ts` | 1–36 | clock data + formatters (no JSX) |
| `bar/widgets/workspaces.ts` | 1–27 | Hyprland data/count/focus dispatch (no JSX) |
| `bar/widgets/battery.ts` | 1–64 | battery glyph/tooltip/visibility + panel/GTK gestures |
| `bar/widgets/bluetooth.ts` | 1–40 | glyph/read model/open highlight |
| `bar/widgets/network.ts` | 1–51 | glyph/label/highlight + wifi-tui |
| `bar/widgets/audio.tsx` | 1–108 | output binding + the mic dot content |
| `bar/widgets/launchers.ts` | 1–77 | btop/thunderbird/settings/power-menu bindings |
| `kit/widget.tsx` | 1–184 | rich/foreign shell only; descriptor + collection renderers deleted |
| `app.tsx` | 5, 44–49 | import + apply the kit stylesheet before the app sheet |
| `style.css` | 1–1463 | kit-owned declarations removed (45 rules); app-only surfaces kept |
| `tests/ts/desktop-kit-usage.test.ts` | 1–290 | the kit-usage/no-duplication proof |
| `tests/ts/fixtures/layout-state.ts` | 1–54 | one populated `LayoutState` fixture |
| `Makefile`, `.github/workflows/ci.yml`, tests | — | `ags-platform v1.5.0` pin |

Deleted duplicates:

- `bar/registry.ts` — id → widget-spec map (superseded by `bar/bindings.ts`);
- `bar/widgets/workspaces.tsx` — `CollectionSpec` with per-workspace buttons;
- `bar/widgets/clock.tsx` — `RichWidgetSpec` clock markup (data kept in `bar/clock.ts`);
- `bar/widgets/battery.tsx` — descriptor widget;
- `bar/widgets/bluetooth.tsx` — descriptor widget;
- `bar/widgets/network-descriptor.tsx` — descriptor widget;
- `bar/widgets/btop.tsx`, `thunderbird.tsx`, `settings.tsx`, `power-menu.tsx` — descriptor widgets;
- `kit/widget.tsx` `BarWidgetButton`, `Collection`, `renderLeaf`/`isWidgetSpec` — the duplicated icon+label renderer and collection renderer;
- `kit/widget.tsx` `applyIconSource` — replaced by the kit's `applyDesktopIcon`
  (also in `components/battery/BatteryContent.tsx`).

### Evidence / verify

| Claim | Command | Observed |
| --- | --- | --- |
| Full gates | `AGS_PLATFORM_DEV=../ags-platform make gates` | exit 0; 253 TS tests, 47 validation checks, 14 conformance, drift "all checks passed", bundle 3,792,160 bytes, `OK: 0 errors in the ags-bar tree` |
| Kit stylesheet ships | decode `build/ags-bar.js` | `.is-inert`, `.panel-row`, `.workspace-indicator`, `.settings-surface` and the kit CSS are inlined |
| No kit declaration duplicated | selector/body comparison against `ags-platform/kit/desktop/style.css` | 0 identical rules remain in `style.css` |
| icons.json unchanged | `git -C ../ags-platform show v1.5.0:icons.json \| cmp - icons.json` | identical (`sha256 4f58b985…`) |

### Deviations

1. **Right-click and wheel use an app pointer bridge.** The kit's handler API
   models one activation per item. The bar tags each kit item's root with
   `bar-item-<id>` and dispatches secondary-click/wheel from one window-level
   controller by hit-testing that class (`bar/pointer.ts` + `bar/Bar.tsx`).
   Behaviour (pavucontrol, power-options-gtk, wifi-tui, volume wheel) is
   unchanged; the gesture plumbing is app policy, not presentation.
2. **Media strip, SNI tray, recording slot and the mic live dot keep app
   renderers.** The descriptor has no kind for foreign/rich content; forcing
   them through `renderDesktopBar` would lose real behaviour. They mount via
   `kit/widget.tsx`'s rich/foreign shell, which now contains no bar-item
   renderer.
3. **Workspaces and clock re-render their small subtree on change.** The kit's
   `WorkspaceIndicator.active` and `Clock.date/time` are static descriptor
   fields (by design). The live adapter supplies them through gnim `With`, so
   the five workspace buttons / two clock labels are rebuilt on focus/tick —
   the same visible result, no whole-bar rebuild.
4. **The window/centerbox chrome stays in `Bar.tsx`.** The kit's `BarShell`
   takes `DesktopNode[]` only and the bar's media/tray/recording children are
   JSX content, so the 5-line window+centerbox remains app-owned; every bar
   ITEM is kit-owned.

## Pin values (reported, not edited)

- `dotfiles-v3/dotfiles/provisioning/apps.yaml` bar entry: `tag: v0.6.40`
  (needs `v0.6.42`).
- `dotfiles-v3/dotfiles/provisioning/program-tuple.yaml`: `ags-platform:
  v1.4.1` (needs `v1.5.0` for this bar), `contracts: v0.14.0`,
  `dotfiles-assets: v1.2.1`. No composition file was edited.
