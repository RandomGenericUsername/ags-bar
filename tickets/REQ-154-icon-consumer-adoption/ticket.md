---
id: REQ-154
title: "Adopt the shared runtime icon provider, derive the bar manifest/consumer declaration, and unify trigger ids"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-154/
branch: ticket/REQ-154-icon-consumer-adoption
---

# Adopt the shared runtime icon provider, derive the bar manifest/consumer declaration, and unify trigger ids

Base: `1ee8581` (main, `v0.6.44`); platform tuple `v1.8.1`.

## Requirement

`ags-bar` still duplicated the live-manifest reader ported into
`ags-platform v1.8.0`, carried a hand-maintained `ICON_GROUPS` list, emitted a
phantom `media` group from two panel rows, and handed consumers a trigger id /
slot id mismatch. This ticket adopts the shared provider, fixes the verified
source defects, unifies the id seam at the source, and makes the bar's icon
usage derivable and checked.

## Acceptance

- [x] `make test`, `make typecheck`, and `node scripts/gen-bar-manifest.mjs --check` are green.
- [x] `bar/icon-provider.ts` is gone; every test imports the platform port.
- [x] Trigger ids are the emitted slot ids; no runtime path uses the old ids.
- [x] `bar/bar-manifest.generated.ts` and `icon-consumers.yaml` regenerate
      without diff; `readIconConsumerDeclaration` accepts the declaration.
- [x] Annotated `v0.7.0`, merged/pushed; composition pin reported, not edited.

## Evidence / verify

Run from `.worktrees/REQ-154/`, branch
`ticket/REQ-154-icon-consumer-adoption`, base `1ee8581` (main, `v0.6.44`).

| Claim | Command | Result |
| --- | --- | --- |
| Pure + validation suites | `make test` | `tests/ts 270/270 pass`; `validation 47/47 pass`; symbol check OK; test-program tsc `0 errors` |
| Desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-bar tree`; 29 tolerated `/usr/share/ags/js` errors, 0 platform errors |
| Bundle | `make bundle` | `OK: build/ags-bar.js (4069396 bytes)` |
| Conformance | `CONTRACTS_ROOT=.../contracts make conformance` | 14/14 pass |
| Drift | `CONTRACTS_ROOT=.../contracts make drift` | `all checks passed` |
| Generated artifacts | `make icons-check` | `ok: generated icon artifacts are current (17 groups, 17 declared)` |
| All local gates | `CONTRACTS_ROOT=.../contracts make gates` | exit 0 |
| New derivation suite | `node --import ./tests/ts/resolve-hooks.mjs --test tests/ts/icon-inventory.test.ts` | 8/8 pass |

## Commits

| Commit | Subject |
| --- | --- |
| `4586253` | `tickets: file REQ-154 icon consumer adoption` |
| `02adbbd` | `feat(REQ-154): adopt runtime icons and derive the bar manifest` |
| this closeout commit | `docs(REQ-154): close out the icon consumer adoption` (tagged `v0.7.0`) |

## Trigger id mapping (before → after)

| Layout id | Old trigger `nodeId` | New trigger `nodeId` (emitted slot) |
| --- | --- | --- |
| `settings` | `settings` | `bar-settings` |
| `network` | `network` | `bar-network` |
| `bluetooth` | `bluetooth` | `bar-bluetooth` |
| `battery` | `battery` | `bar-battery` |
| `audio-output` | `audio-output` | `bar-audio` |
| `media-strip` | `media-strip` | `bar-media` |

In-panel popovers keep control-local triggers (`panel-wifi`,
`panel-bluetooth`, `panel-audio-gear`, `panel-wifi-popup-gear`). No runtime
(non-descriptor) path reads `trigger.nodeId`: only `panelDefinition()` and the
descriptor tests do; the live bar mounts rows by layout id and opens overlays
by overlay id.

## Deferred descriptor gaps

- **Per-player app-icon variant.** The descriptor names the honest corpus
  fallback (`app-icons/generic`); the live tile still resolves the player's
  `iconName`. Carrying every row's icon name would make the descriptor a
  per-player inventory rather than a panel shape; deferred.
- **Bluetooth list signal per device / Wi-Fi nearby rows.** The descriptor
  declares the live surfaces' static slots and counts; per-device rows are live
  service data, not table shape. Deferred.
- **Speed-test result grid fields.** The panel table emits the controls, not the
  measured values; those are a result-card presentation the kit does not model.
  Deferred.
- **`settingsView` transitions inside one window.** The state key and the two
  sub-page `visibleWhen`s are emitted, but the workbench still renders the
  sub-pages as siblings; the recent-page stack is app policy. Deferred.

## Deviations

- The manifest group set is derived from the capability declarations + the
  layout/panel-table walk; the per-group state vocabulary is the artifact's
  `bar_mappings.states` for those groups. This keeps the validator's install
  value (a stale artifact missing a group/key fails) while making the gate a
  pure regeneration check. The generator also hard-fails when a drawn group is
  absent from `icons.json`.
- `bar/capabilities.ts` was split out of `bar/bar-manifest.ts` so the generator
  can read the capabilities before the generated icon table exists (first-run
  bootstrap). `bar-manifest.ts` still has no `gi://`/`ags` import and loads
  under plain `node`.
- `icon-consumers.yaml` is block YAML emitted without a parser dependency; the
  test compares it byte-for-byte with the renderer and validates the same
  derived object through `readIconConsumerDeclaration`.

## Downstream (reported, not edited)

- `ags-icme/lib/workbench/descriptor.ts` `BAR_TRIGGER_SLOT_ALIASES` is now the
  identity set for the six bar triggers; its trigger→slot lookup can be dropped
  in a follow-up (this worktree is `ags-bar` only).
- Composition pin: `dotfiles-v3/dotfiles/provisioning/apps.yaml` should move
  `bar: v0.6.44` → `bar: v0.7.0`; no composition file was edited here.
