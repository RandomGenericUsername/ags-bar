---
id: REQ-156
title: "Render the bar's panels from the consumer manifest (phase 2: generic panel host)"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
  design: dotfiles-v3/docs/118-icon-consumer-manifest.md (§4.5)
worktree: .worktrees/REQ-156/
branch: ticket/REQ-156-manifest-panel-host
---

# Render the bar's panels from the consumer manifest

Base: `818b515` (top, `v0.8.0`); tuple `ags-platform v1.9.0` /
`dotfiles-assets v1.5.0` / `contracts v0.12.0`.

## Requirement

Phase 1 (`REQ-155`) authored `icon-consumer.yaml` and moved the bar strip and
descriptor emission onto it. The panels still rendered from their components.
This ticket adds the generic manifest panel host: a panel declared with standard
elements renders from the manifest, its `trigger {slot, open}` opens it, and a
manifest-only panel needs no code.

## Acceptance

- [x] A generic host renders a manifest panel with standard elements through
      `ags-platform/kit/desktop/panels`, using the standard element catalog.
- [x] A manifest-only panel's open flag is derived from the panel id
      (`<panelId>Open`) and managed by the host; existing panels keep their
      registered open flags.
- [x] A new panel with only standard elements + static (`variant`) slots works
      end-to-end without code: appears in the manifest, renders, its trigger
      slot opens it, and the descriptor emits it.
- [x] A dynamic (`state`) slot whose function is unregistered fails the
      manifest lint.
- [x] Bespoke panels (audio transport, Wi-Fi/Bluetooth device lists, tray)
      stay app components declared as `component` elements; their slot ids come
      from the manifest.
- [x] `bar-layout.json` still emits from the manifest + live values, and the
      regen-equals gate holds for the new-panel fixture.
- [x] `make gates`, conformance, drift and consumer-check are green; annotated
      `v0.9.0`.

Tag: `v0.9.0` (annotated).

## Evidence / verify

Run from `.worktrees/REQ-156/`, branch `ticket/REQ-156-manifest-panel-host`,
base `818b515` (top, `v0.8.0`).

| Claim | Command | Result |
| --- | --- | --- |
| Pure + validation suites | `make test` | `tests/ts 285/285`, `validation 47/47`, symbol check OK, test-program tsc 0 errors |
| Consumer artifacts | `make consumer-check` | `ok: consumer artifacts are current (17 slots, 10 panels, 20 states)` |
| Conformance | `CONTRACTS_ROOT=…/v0.12.0 make conformance` | 14/14 |
| Drift | `CONTRACTS_ROOT=… make drift` | `all checks passed` |
| Bundle | `make bundle` | `OK: build/ags-bar.js (4,451,064 bytes)` |
| Typecheck | `make typecheck` | `OK: 0 errors in the ags-bar tree` |
| All local gates | `CONTRACTS_ROOT=… make gates` | exit 0 |

## Deferred

- Panel headers/footers remain app chrome (the manifest schema carries body
  elements only).
- Bespoke component internals (transport/mixer, device lists, mode rail) still
  resolve some glyphs directly; their standard rows/slots come from the
  manifest and they remain declared `component` elements.
- The bench UI is out of scope; this ticket makes the bar side of the flow real.
