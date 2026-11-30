---
id: REQ-028
title: "Migrate the bar to the surface-aware icon API and the runtime-emitted manifest"
kind: requirement
status: done
lane: direct
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-028/
branch: ticket/REQ-028-icon-surface-migration
---

# Migrate the bar to the surface-aware icon API and the runtime-emitted manifest

Slice 7.1 of the `dotfiles-v3` change `add-icon-workbench` (REQ-149): the bar's
half of the consumer call-site migration. The platform is `ags-platform v1.4.0`
(surface-aware `IconRef`, schema_major 2 gate, `surface_styles`); the producer is
`dotfiles-runtime v1.7.1`, which renders per-surface artifacts
(`<stem>@<surface>.svg` for multi-surface groups) and emits the consumer manifest
at `$XDG_STATE_HOME/dotfiles/current/icons/icons.json`; the corpus is
`dotfiles-assets v1.1.1` (23 groups, 132 rows).

## Requirement

1. Every icon call site names its `(group, surface)` through the platform
   constructors (`iconByStateKey`/`iconByVariant` gain the `surface` argument)
   or through one bar-local `resolveVariant(group, surface, variant)` primitive
   for direct-variant lookups. No `"system-"` prefix, no string surgery, no
   per-panel variant-name hack survives.
2. State keys keep resolving through `bar_mappings.states` unchanged (the state
   vocabulary is resolution data, not an editing surface).
3. The bar's icon SOURCE is the runtime-emitted manifest
   (`current/icons/icons.json`, `schemaVersion: 2`), loaded through the
   platform's pure loader seam (`readIconManifest` + `readIconGroup`) and
   resolved through `explainIconSource`. The platform's bundled
   `registryProvider` stays as the startup fallback for a state dir with no
   emitted manifest (fresh install / pre-converge), so a missing artifact
   degrades to today's rendering instead of a crash.
4. The repo `icons.json` remains the single-produced install artifact: it is
   byte-identical to the pinned platform's `icons.json` (AD-37), which the
   composition's verify role asserts.

## Inventory (evidence: `grep`, HEAD `ca80770`)

| Kind | Sites |
| --- | --- |
| `IconRef` declarations (`iconByStateKey`/`iconByVariant`) | 11 |
| `registry.resolve(...)` direct-variant lookups (incl. the `icon()` helper definition) | 25 |
| `icon(group, variant)` helper call sites in `audio/` | 15 |
| **Total** | **51** |

The ticket text in `dotfiles-v3` says "32 call sites"; the current tree has 51
declaration/lookup lines (11 refs + 25 direct lookups + 15 helper calls). The
extra sites landed after the slice was estimated (REQ-027 transport zones,
REQ-013 tray popup). All are migrated.

## Surface map

| Surface | Call sites |
| --- | --- |
| `wallpaper` (bar / status bar) | `bar/widgets/{audio,battery,bluetooth,btop,network-descriptor,power-menu,settings,thunderbird}.tsx`, `bar/widgets/tray.tsx` |
| `dark-glass` (panels) | `components/battery/BatteryContent.tsx`, `components/bluetooth/{BluetoothContent,BluetoothSections,BluetoothPanelContent}.tsx`, `components/wifi/{WifiContent,WifiPanelContent}.tsx`, `components/sliders/{VolumeSlider,BrightnessSlider}.tsx`, `settings-panel/controls/{wifi,bluetooth,hyprmod}.tsx`, `audio/**`, `services/bluetooth-service.ts`, `lib/scopedLauncher.ts` |

Corpus gaps found (cross-repo, `dotfiles-assets`, reported not patched here):

- `brightness` declares `surface: wallpaper` with no `serves`; its only call
  site is the settings panel's brightness slider (dark glass). The ref declares
  the group's only published surface (`wallpaper`), which keeps today's
  `brightness.svg` rendering; the corpus needs `serves: [wallpaper, dark-glass]`
  before the ref can honestly say `dark-glass`.
- `media-controls` / `media-transport` / `media-transport-panel` declare
  `surface: dark-glass` with no `serves`; the bar's media strip
  (`bar/widgets/media.tsx` → `TransportRow surface="strip"`) draws them on the
  wallpaper. The refs keep the only published drawing, which is the same
  unprefixed artifact the strip renders today.

## Acceptance

- [x] `lib/icons.ts` (host binding) reads `current/icons/icons.json` through
      `readIconManifest`/`readIconGroup`, falls back to the platform
      `registryProvider`, and exposes `resolveIcon(ref, state)` +
      `resolveVariant(group, surface, variant)`.
- [x] `bar/icon-provider.ts` (pure) builds the manifest-backed `IconProvider`
      with an injectable artifact-existence check; added to the test program.
- [x] All 51 sites migrated; no `system-` name surgery survives in app code
      (pinned by `tests/ts/icon-surface-migration.test.ts`).
- [x] `icons.json` is the byte-identical `ags-platform v1.4.0` artifact
      (`schemaVersion: 2`, `sha256 febcbe9f…b415`); `EXPECTED_SCHEMA_VERSION`
      is 2.
- [x] `make gates` green (evidence below).
- [x] Annotated tag after the gates; never move an existing tag. — `v0.6.38`

## Gates

`make gates AGS_PLATFORM_DEV=…/ags-platform CONTRACTS_ROOT=…/contracts/v0.12.0`
exit 0:

| Gate | Evidence |
| --- | --- |
| `make test` (pure ts) | 224 tests, 224 pass |
| `make test` (validation) | 47 tests, 47 pass |
| `make test` (symbol check) | `SYMBOL CHECK OK` |
| `make test` (test tsc) | 0 type errors in the pure-module test program |
| `make conformance` | 14 tests, 14 pass |
| `make drift` | `all checks passed` |
| `make bundle` | `build/ags-bar.js` 3,614,448 bytes |
| `make typecheck` | 0 errors in the ags-bar tree (29 tolerated third-party) |

Loader evidence: the bundle's decoded payload contains
`dotfiles/current` (4), `icons.json` (2), the fallback warning (1) and
`surface_styles` (11) — the runtime manifest is the source, the platform
fallback stays wired.

Corpus/runtime evidence: the runtime's own `expected_manifest()` projection of
`dotfiles-assets v1.1.1` is `schemaVersion 2`, 23 groups, 132 rows, 156
per-surface artifacts; all 62 bar icon addresses resolve to published
artifact names (the only 2 "misses" are the dynamic
`bluetooth-signal-<level>` prefix, whose four full names are published).
