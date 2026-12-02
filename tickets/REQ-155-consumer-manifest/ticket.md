---
id: REQ-155
title: "Author icon-consumer.yaml, derive the registry, bind the bar and emit the descriptor"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
  design: dotfiles-v3/docs/118-icon-consumer-manifest.md (§4, §4.5)
worktree: .worktrees/REQ-155/
branch: ticket/REQ-155-consumer-manifest
---

# Author `icon-consumer.yaml`, derive the registry, bind the bar and emit the descriptor

Base: `657f84c` (top, `v0.7.1`); tuple `ags-platform v1.9.0` /
`dotfiles-assets v1.5.0` / `contracts v0.12.0`.

## Requirement

The bar's structure and icon bindings were written three times: the component
call sites (the real binding), `BAR_LAYOUT_TABLE`/`PANEL_TABLE` (the emitted
descriptor) and `icon-consumers.yaml` (a declaration nothing rendered from).
Doc 118 makes the consumer manifest the ONE authored source. This ticket
authors it, makes the app read it, derives the registry and emits
`bar-layout.json` from it.

## Acceptance

- [x] `icon-consumer.yaml` declares the bar-strip slots and all 10 panels with
      `trigger {slot, open}`, `parent`, `visibleWhen` and catalog elements;
      bespoke UI is a `component` element.
- [x] `make consumer` builds `icon-consumer.json` (YAML → JSON, no app YAML
      dependency) and `consumer-registry.json`; `make consumer-check` gates drift.
- [x] The app validates the JSON with `readConsumerManifest` +
      `lintConsumerManifest`; the tests run `lintConsumerNames`.
- [x] Live bindings read manifest slots (`manifestSlotIcon`/`manifestSlotSize`);
      `widgetIconByStateKey`/`widgetIconByVariant` are deleted.
- [x] `bar-layout.json` is emitted from the manifest + live values; the
      regen-equals gate compares it against the manifest.
- [x] `icon-consumers.yaml`, `bar/bar-manifest.generated.ts`, `PANEL_TABLE` and
      the table-driven descriptor emission are removed.
- [x] `icons.json` is the v1.5.0 projection (28,173 bytes, sha256
      `fb91d589…d76a`); `AGS_PLATFORM_VERSION := v1.9.0`.
- [x] `make gates` green; annotated `v0.8.0`.

Tag: `v0.8.0` (annotated, after this commit).

## Evidence / verify

Run from `.worktrees/REQ-155/`, branch `ticket/REQ-155-consumer-manifest`,
base `657f84c` (top, `v0.7.1`).

| Claim | Command | Result |
| --- | --- | --- |
| Pure + validation suites | `make test` | `tests/ts 277/277`, `validation 47/47`, symbol check OK, test-program tsc 0 errors |
| Consumer artifacts | `make consumer-check` | `ok: consumer artifacts are current (17 slots, 10 panels, 20 states)` |
| Conformance | `CONTRACTS_ROOT=…/contracts/v0.12.0 make conformance` | 14/14 |
| Drift | `CONTRACTS_ROOT=… make drift` | `all checks passed` |
| Bundle | `make bundle` | `OK: build/ags-bar.js` |
| Typecheck | `make typecheck` | `OK: 0 errors in the ags-bar tree` |
| All local gates | `CONTRACTS_ROOT=… make gates` | exit 0 |
| Manifest | `sha256sum icons.json` | `fb91d5890e72ac1ed852445dba2526149ac7feb55827735128c66cc21506d76a` |

## Deferred (phase 2)

- Standard panel elements still render from their components; the manifest
  already declares them (`component` for bespoke UI).
- Panel headers/footers are not yet manifest data; the descriptor's panel
  inventory carries body elements only.
- Actions are an empty registry bucket until the panels render from the manifest.
- A slider's muted subtitle (`Muted`) has no catalog field; the descriptor emits
  the numeric level.
